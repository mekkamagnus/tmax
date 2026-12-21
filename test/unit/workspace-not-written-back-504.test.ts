import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { connect, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { PROTOCOL_VERSION } from "../../src/server/rpc/types.ts";

// SPEC-504 (#504), the LIVE file. The real entry `bin/tmax` (the code of this checkout, through its
// bun) starts a real daemon, and each row gives it a REAL private home folder, a private temp folder
// and a private socket: three folders made for the row, typed into the environment of every call,
// with the `.gitconfig` of the account copied into the home. The timers of the daemon are short
// here (the autosave each second, the debounce after 400 ms), so that every door which writes is
// seen to pass. No call of this file reaches the socket, the home or the temp folder of the account.

const ROOT = resolve(import.meta.dir, "../..");
const ACCOUNT_HOME = process.env.HOME;
/** Read once: every folder of a row is made under the temp folder the run started with. */
const SYSTEM_TMP = tmpdir();
const BUN_DIR = dirname(process.execPath);

interface Places { home: string; tmp: string; sock: string }

/** Three private folders for one row. */
const places = (): Places => {
  const home = mkdtempSync(join(SYSTEM_TMP, "b4h-"));
  const tmp = mkdtempSync(join(SYSTEM_TMP, "b4t-"));
  const sock = mkdtempSync(join(SYSTEM_TMP, "b4s-"));
  const gitconfig = join(ACCOUNT_HOME ?? "/", ".gitconfig");
  if (existsSync(gitconfig)) copyFileSync(gitconfig, join(home, ".gitconfig"));
  if (`${sock}/s`.length > 100) throw new Error(`the socket would be too long for the kernel: ${sock}/s`);
  return { home, tmp, sock };
};

/** The environment of one call: the three settings typed here, and the two timers of the daemon. */
const envOf = (p: Places): Record<string, string> => ({
  PATH: `${BUN_DIR}:/usr/bin:/bin`,
  BUN_INSTALL: BUN_DIR,
  USER: process.env.USER ?? "unknown",
  LOGNAME: process.env.LOGNAME ?? process.env.USER ?? "unknown",
  HOME: p.home,
  TMPDIR: p.tmp,
  TMAX_SOCKET: `${p.sock}/s`,
  TMAX_WORKSPACE_AUTOSAVE_MS: "1000",
  TMAX_WORKSPACE_DEBOUNCE_MS: "400",
});

/** One call of the source entry. */
const tmax = (p: Places, args: string[]): { code: number; out: string } => {
  const ran = spawnSync("/bin/bash", [join(ROOT, "bin/tmax"), ...args], { cwd: ROOT, env: envOf(p), encoding: "utf8", timeout: 90_000 });
  return { code: ran.status ?? -1, out: `${ran.stdout ?? ""}${ran.stderr ?? ""}` };
};

interface SeededBuffer { name: string; disk?: string; content: string; modified?: boolean }

/**
 * The home of a person with a saved workspace, in the shape a workspace saved before this piece has
 * (no date for its files): the files under the home, the workspace, and two older versions.
 */
const seed = (p: Places, buffers: SeededBuffer[]): { dir: string; file: string } => {
  const dir = join(p.home, ".config/tmax/workspaces");
  mkdirSync(dir, { recursive: true });
  const now = new Date().toISOString();
  for (const b of buffers) if (b.disk !== undefined) writeFileSync(join(p.home, b.name), b.disk);
  const file = join(dir, "default.json");
  writeFileSync(file, JSON.stringify({
    metadata: { id: "11111111-1111-4111-8111-111111111111", name: "default", createdAt: now, lastAccessed: now, formatVersion: 1 },
    buffers: buffers.map((b) => ({ name: b.name, filename: b.disk === undefined ? undefined : join(p.home, b.name), content: b.content, modified: b.modified ?? false, majorMode: "text-mode", cursorLine: 0, cursorColumn: 0 })),
    windows: [{ id: "window-main", bufferName: buffers[0]?.name ?? "*scratch*", cursorLine: 0, cursorColumn: 0, viewportTop: 0, viewportLeft: 0 }],
    tabs: [],
    cursorState: { line: 0, column: 0 },
    viewportState: { top: 0 },
    currentBufferName: buffers[0]?.name ?? "*scratch*",
  }, null, 2));
  writeFileSync(`${file}~`, "the previous version, written by hand\n");
  writeFileSync(`${file}.1`, "an older version, written by hand\n");
  return { dir, file };
};

const bytesOf = (dir: string): Record<string, string> =>
  Object.fromEntries(readdirSync(dir).sort().map((name) => [name, readFileSync(join(dir, name), "utf8")]));
const contentOf = (text: string, name: string): string | undefined =>
  (JSON.parse(text) as { buffers: Array<{ name: string; content: string }> }).buffers.find((b) => b.name === name)?.content;
const sleep = (ms: number): Promise<void> => new Promise((resolve_) => setTimeout(resolve_, ms));

/** Wait until the socket of the daemon is gone (after `--stop`), five seconds at most. */
const waitStopped = async (p: Places): Promise<boolean> => {
  for (let tries = 0; tries < 50; tries++) {
    if (!existsSync(`${p.sock}/s`)) return true;
    await sleep(100);
  }
  return false;
};

/**
 * Start a daemon on the three private folders (a call which evaluates starts one), run the row, stop it.
 * The daemon is stopped on every way out of the row. The three folders are removed ONLY when it is
 * gone: a daemon which survives `--stop` keeps its socket and its home, and the row fails with a
 * sentence which names them (SPEC-504, round 1: a daemon left on folders which are no more cannot
 * be found).
 */
const withDaemon = async (buffers: SeededBuffer[], run: (p: Places, seeded: { dir: string; file: string }) => Promise<void>, label: string): Promise<void> => {
  const p = places();
  const seeded = seed(p, buffers);
  let failure: unknown;
  try {
    const first = tmax(p, ["-e", "(+ 1 2)"]);
    if (first.code !== 0 || !first.out.includes("3")) throw new Error(`${label}: the daemon did not answer: exit ${first.code}: ${first.out.slice(0, 300)}`);
    await run(p, seeded);
  } catch (error) {
    failure = error;
  }
  let stopped = await waitStopped(p);
  for (let attempt = 0; attempt < 2 && !stopped; attempt++) {
    const stop = tmax(p, ["--stop"]);
    stopped = stop.code === 0 && await waitStopped(p);
  }
  if (!stopped) {
    failure = new Error(`${label}: the daemon is STILL ALIVE on ${p.sock}/s (home ${p.home}, temp ${p.tmp}): the three folders were kept; stop that daemon by its socket, then remove the folders by these names`);
  }
  if (stopped) {
    rmSync(p.home, { recursive: true, force: true });
    rmSync(p.tmp, { recursive: true, force: true });
    rmSync(p.sock, { recursive: true, force: true });
  }
  if (failure !== undefined) throw failure;
};

/** One connection to the daemon: requests one after the other, each answered before the next. */
class Session {
  private readonly socket: Socket;
  private buffer = "";
  private id = 0;
  private waiting: { id: number; resolve: (value: unknown) => void; reject: (error: Error) => void } | undefined;
  private ended = false;

  private constructor(socket: Socket) {
    this.socket = socket;
    socket.on("data", (chunk) => {
      this.buffer += chunk.toString();
      for (let at = this.buffer.indexOf("\n"); at >= 0; at = this.buffer.indexOf("\n")) {
        const line = this.buffer.slice(0, at);
        this.buffer = this.buffer.slice(at + 1);
        const reply = JSON.parse(line) as { id?: number; result?: unknown; error?: { message: string } };
        if (this.waiting && reply.id === this.waiting.id) {
          const { resolve: done, reject } = this.waiting;
          this.waiting = undefined;
          if (reply.error) reject(new Error(reply.error.message));
          else done(reply.result);
        }
      }
    });
  }

  static async open(p: Places): Promise<Session> {
    const socket = connect(`${p.sock}/s`);
    await new Promise<void>((resolve_, reject) => { socket.once("connect", () => resolve_()); socket.once("error", reject); });
    return new Session(socket);
  }

  request(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    return new Promise((resolve_, reject) => {
      const id = ++this.id;
      this.waiting = { id, resolve: resolve_, reject };
      this.socket.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params, protocolVersion: PROTOCOL_VERSION })}\n`);
    });
  }

  /** Connect a frame of the terminal to this connection, as the TUI does. */
  async frame(): Promise<string> {
    const reply = (await this.request("connect-frame", { clientType: "tui", clientName: "tmax-tui" })) as { frameId: string };
    return reply.frameId;
  }

  close(): void {
    if (this.ended) return;
    this.ended = true;
    this.socket.end();
  }
}

const A_SAVED = "SAVED ONLY IN THE WORKSPACE A\n";
const B_SAVED = "SAVED ONLY IN THE WORKSPACE B\n";
/** In the line of a buffer in *Messages* and in the sentence of the status line. */
const TOLD = "the text saved in the workspace";

describe("SPEC-504: a daemon through the real entry, with a real private home", () => {
  test("C-7 a daemon started by a call and never with a frame writes nothing: after the call, the debounce, the timer of the autosave, an insert and --stop, the file of the workspace and every older version hold the same bytes", async () => {
    await withDaemon([
      { name: "a.txt", disk: "DISK A\n", content: A_SAVED, modified: false },
      { name: "b.txt", disk: "DISK B\n", content: B_SAVED, modified: true },
      { name: "*scratch*", content: "" },
    ], async (p, seeded) => {
      const before = bytesOf(seeded.dir);
      expect(Object.keys(before)).toEqual(["default.json", "default.json.1", "default.json~"]);
      // The call which started the daemon asked the debounce; two seconds let it and two passages of the timer pass.
      await sleep(2_000);
      // A call which changes a buffer (it asks the debounce) and one which changes the buffer shown.
      const typed = tmax(p, ["-e", '(progn (buffer-switch "*scratch*") (buffer-insert "typed by a call") (+ 1 2))']);
      expect([typed.code, typed.out.trim()]).toEqual([0, "3"]);
      await sleep(1_500);
      const switched = tmax(p, ["-e", '(progn (buffer-switch "b.txt") (+ 1 2))']);
      expect([switched.code, switched.out.trim()]).toEqual([0, "3"]);
      await sleep(1_500);
      expect(bytesOf(seeded.dir)).toEqual(before);
      expect(tmax(p, ["--stop"]).code).toBe(0);
      expect(await waitStopped(p)).toBe(true);
      expect(bytesOf(seeded.dir)).toEqual(before);
      expect(existsSync(join(p.home, ".config/tmax/last-workspace"))).toBe(false);
      expect(readdirSync(seeded.dir).sort()).toEqual(["default.json", "default.json.1", "default.json~"]);
    }, "C-7");
  }, 60_000);

  test("C-9 without a frame the calls which ask in words write nothing: workspace-save and workspace-switch go through -e, and workspace-move-window answers through -e that it was not made (no frame came); the marker is not written", async () => {
    await withDaemon([{ name: "a.txt", disk: "DISK A\n", content: A_SAVED, modified: false }, { name: "*scratch*", content: "" }], async (p, seeded) => {
      const before = bytesOf(seeded.dir);
      const saved = tmax(p, ["-e", "(workspace-save)"]);
      expect(saved.code).toBe(0);
      expect(saved.out).toContain("false");
      // A file is opened in `other` (a workspace made by workspace-new holds *scratch* only, and a target which has the buffer refuses it); the move to `third` is asked apart.
      writeFileSync(join(p.home, "moved.txt"), "TO BE MOVED\n");
      const made = tmax(p, ["-e", `(progn (workspace-new "other") (workspace-switch "other") (find-file-open "${join(p.home, "moved.txt")}") (workspace-new "third") (workspace-switch "default") (+ 1 2))`]);
      expect([made.code, made.out.trim()]).toEqual([0, "3"]);
      // The move asked in words, by the door of T-Lisp: the answer says it was not made, and why.
      const moved = tmax(p, ["-e", '(workspace-move-window "third")']);
      expect([moved.code, moved.out.includes("false"), moved.out.includes("no frame")]).toEqual([0, true, true]);
      const names = readdirSync(seeded.dir).sort();
      expect(names.filter((name) => !(name in before))).toEqual(["other.json", "third.json"]);
      const third = readFileSync(join(seeded.dir, "third.json"), "utf8");
      expect(tmax(p, ["--stop"]).code).toBe(0);
      expect(await waitStopped(p)).toBe(true);
      // The file of `third` is what `workspace-new` wrote: neither the move nor the exit wrote it again.
      expect(readFileSync(join(seeded.dir, "third.json"), "utf8")).toBe(third);
      expect(Object.fromEntries(Object.entries(bytesOf(seeded.dir)).filter(([name]) => name in before))).toEqual(before);
      expect(existsSync(join(p.home, ".config/tmax/last-workspace"))).toBe(false);
    }, "C-9");
  }, 60_000);

  test("C-8 from its first frame the daemon writes as before: a change made through the frame is in the file after --stop, beside the saved text of the other buffers; C-13 the status line of the first frame names the buffer that is told; C-2 the line is in *Messages*", async () => {
    await withDaemon([
      { name: "a.txt", disk: "DISK A\n", content: A_SAVED, modified: false },
      { name: "b.txt", disk: "DISK B\n", content: B_SAVED, modified: true },
      { name: "c.txt", disk: "SAME C\n", content: "SAME C\n", modified: false },
      { name: "*scratch*", content: "" },
    ], async (p, seeded) => {
      const session = await Session.open(p);
      try {
        const frameId = await session.frame();
        const state = (await session.request("render-state", { frameId })) as { statusMessage: string };
        expect(state.statusMessage).toContain('"a.txt"');
        expect(state.statusMessage).toContain(TOLD);
        expect(state.statusMessage).not.toContain("c.txt");
        const messages = (await session.request("eval", { code: '(progn (buffer-switch "*Messages*") (buffer-text))', frameId })) as string;
        expect(messages).toContain(TOLD);
        expect(messages).toContain(join(p.home, "a.txt"));
        await session.request("eval", { code: '(progn (buffer-switch "*scratch*") (buffer-insert "TYPED IN THE FRAME"))', frameId });
      } finally { session.close(); }
      expect(tmax(p, ["--stop"]).code).toBe(0);
      expect(await waitStopped(p)).toBe(true);
      const after = readFileSync(seeded.file, "utf8");
      expect([contentOf(after, "a.txt"), contentOf(after, "b.txt"), contentOf(after, "c.txt")]).toEqual([A_SAVED, B_SAVED, "SAME C\n"]);
      // #805: the text of *scratch* is not saved at exit (the word of the user); what is typed there
      // lives in the frame and is gone at the stop
      expect(contentOf(after, "*scratch*")).toBeUndefined();
      // A previous version holds the file the daemon started from: its saved text is not lost for good. (How many writes
      // came before the exit is a matter of the debounce: one write or two, the copy `~` or the version `.1` holds it.)
      const previous = [readFileSync(`${seeded.file}~`, "utf8"), readFileSync(`${seeded.file}.1`, "utf8")];
      expect(previous.some((text) => contentOf(text, "a.txt") === A_SAVED)).toBe(true);
    }, "C-8");
  }, 60_000);

  test("C-13 a workspace with no buffer to tell gives its first frame no such sentence", async () => {
    await withDaemon([{ name: "c.txt", disk: "SAME C\n", content: "SAME C\n", modified: false }, { name: "*scratch*", content: "" }], async (p) => {
      const session = await Session.open(p);
      try {
        const frameId = await session.frame();
        const state = (await session.request("render-state", { frameId })) as { statusMessage: string };
        expect(state.statusMessage ?? "").not.toContain(TOLD);
      } finally { session.close(); }
    }, "C-13");
  }, 60_000);
});

// ── Round 9: the sentence of a kept open follows its workspace, through the socket of a real daemon (F-49). The
// door which makes a frame for a person (`connect-frame`) lives in the handling of a connection: a row in a process
// cannot reach it. ──

describe("SPEC-504 round 9: a kept open and the frames of two workspaces", () => {
  const sentenceOf = (name: string, file: string): string =>
    `Buffer "${name}" keeps a text which is not in its file ${file} on disk (revert-buffer reads the disk).`;
  /** A buffer which keeps a text, made in the daemon by a call, as a text typed would be; its file holds another text. */
  const typeInto = async (session: Session, name: string, file: string, text: string): Promise<void> => {
    writeFileSync(file, "ANOTHER TEXT\n");
    await session.request("eval", { code: `(progn (buffer-create "${name}") (buffer-switch "${name}") (set-buffer-filename "${file}") (buffer-insert ${JSON.stringify(text)}))` });
  };
  const statusOf = async (session: Session, frameId: string): Promise<string> => ((await session.request("render-state", { frameId })) as { statusMessage: string }).statusMessage;
  /** A TUI attaches to a workspace: the door which makes a frame for a person. */
  const attach = async (session: Session, workspaceId: string): Promise<string> =>
    ((await session.request("connect-frame", { clientType: "tui", clientName: "tmax-tui", workspaceId })) as { frameId: string }).frameId;

  test("C-13 live: a kept open on a running daemon, then a TUI which attaches to ANOTHER workspace and one which attaches to the workspace of the open: the first frame of the other carries no sentence, and the first frame of the workspace of the open carries the sentence of the open", async () => {
    await withDaemon([{ name: "plain.txt", disk: "PLAIN\n", content: "PLAIN\n" }], async (p) => {
      const session = await Session.open(p);
      try {
        const file = join(p.home, "kept.txt");
        await typeInto(session, "kept.txt", file, "TYPED IN THE DAEMON, NEVER SAVED TO ITS FILE\n");
        // What the client of `tmax kept.txt` sends before its TUI attaches.
        expect(await session.request("open", { filepath: file })).toMatchObject({ kept: true, buffer: "kept.txt" });
        expect(await session.request("workspace-new", { name: "other" })).toMatchObject({ success: true });
        expect(await statusOf(session, await attach(session, "other"))).toBe("");
        expect(await statusOf(session, await attach(session, "default"))).toBe(sentenceOf("kept.txt", file));
      } finally {
        session.close();
      }
    }, "the sentence of a kept open follows its workspace");
  }, 60_000);

  test("C-13 live: the same, when the file of the buffer was made its text before the TUI of its workspace attached: no sentence comes back", async () => {
    await withDaemon([{ name: "plain.txt", disk: "PLAIN\n", content: "PLAIN\n" }], async (p) => {
      const session = await Session.open(p);
      try {
        const file = join(p.home, "kept.txt");
        await typeInto(session, "kept.txt", file, "TYPED IN THE DAEMON, NEVER SAVED TO ITS FILE\n");
        expect(await session.request("open", { filepath: file })).toMatchObject({ kept: true, buffer: "kept.txt" });
        expect(await session.request("workspace-new", { name: "other" })).toMatchObject({ success: true });
        expect(await statusOf(session, await attach(session, "other"))).toBe("");
        // The buffer no longer keeps a text which is not in its file.
        writeFileSync(file, "TYPED IN THE DAEMON, NEVER SAVED TO ITS FILE\n");
        expect(await statusOf(session, await attach(session, "default"))).toBe("");
      } finally {
        session.close();
      }
    }, "a sentence grown stale is not given back");
  }, 60_000);

  test("C-13 live: a kept open, then a switch WITH ITS FRAME to a workspace already framed: that frame carries no word of the sentence between the switch and what comes next; back with the same frame, it carries the sentence", async () => {
    await withDaemon([{ name: "plain.txt", disk: "PLAIN\n", content: "PLAIN\n" }], async (p) => {
      const session = await Session.open(p);
      try {
        expect(await session.request("workspace-new", { name: "other" })).toMatchObject({ success: true });
        const other = await attach(session, "other");
        const file = join(p.home, "kept.txt");
        await typeInto(session, "kept.txt", file, "TYPED IN THE DAEMON, NEVER SAVED TO ITS FILE\n");
        // What the client of `tmax kept.txt` sends before its TUI attaches, behind the frame already there.
        expect(await session.request("open", { filepath: file, frameId: other })).toMatchObject({ kept: true, buffer: "kept.txt" });
        expect(await statusOf(session, other)).toBe(sentenceOf("kept.txt", file));
        expect(await session.request("workspace-new", { name: "third" })).toMatchObject({ success: true });
        expect(await session.request("workspace-switch", { name: "third", frameId: other })).toMatchObject({ success: true });
        expect(await statusOf(session, other)).toBe("");
        expect(await session.request("workspace-switch", { name: "other", frameId: other })).toMatchObject({ success: true });
        expect(await statusOf(session, other)).toBe(sentenceOf("kept.txt", file));
      } finally {
        session.close();
      }
    }, "the line is empty between a switch and the next frame");
  }, 60_000);
});
