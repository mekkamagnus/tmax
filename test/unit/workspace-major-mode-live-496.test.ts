import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { PROTOCOL_VERSION } from "../../src/server/rpc/types.ts";
import { tokenizeTerminalInput } from "../../src/frontend/render/input.ts";
import { startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";

// SPEC-496 (#496), the LIVE file. The real entry `bin/tmax` (the code of this checkout, through its bun)
// starts a real daemon, and each row gives it a REAL private home folder, a private temp folder and a
// private socket: three folders made for the row, typed into the environment of every call, with the
// `.gitconfig` of the account copied into the home. The client is a frame through the socket (the
// requests the TUI sends: connect-frame, keypress, render-state) and, in the rows "the real client",
// the TUI of this checkout in a pseudo-terminal, driven by the keys of its terminal.
// The timers of the daemon which write on their own are long here: a file is written at the exit of
// the daemon (`tmax --stop`, as when a person leaves tmax) or by `workspace-save`, and by nothing else.
// No call of this file reaches the socket, the home or the temp folder of the account.

const ROOT = resolve(import.meta.dir, "../..");
const ACCOUNT_HOME = process.env.HOME;
/** Read once: every folder of a row is made under the temp folder the run started with. */
const SYSTEM_TMP = tmpdir();
const BUN_DIR = dirname(process.execPath);
const REPL = "*tlisp-repl*";
const SCRATCH_TEXT = "# Top\n\n## Next\ntext";
/** A buffer without a file, made by a row: `*scratch*` holds the initial message of the interaction mode (#805). */
const DRAFT = "*draft-496*";

interface Places { home: string; tmp: string; sock: string }

/** Three private folders for one row. */
const places = (): Places => {
  const home = mkdtempSync(join(SYSTEM_TMP, "m6h-"));
  const tmp = mkdtempSync(join(SYSTEM_TMP, "m6t-"));
  const sock = mkdtempSync(join(SYSTEM_TMP, "m6s-"));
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
  TMAX_WORKSPACE_AUTOSAVE_MS: "2147483647",
  TMAX_WORKSPACE_DEBOUNCE_MS: "2147483647",
});

/** One call of the source entry. */
const tmax = (p: Places, args: string[]): { code: number; out: string } => {
  const ran = spawnSync("/bin/bash", [join(ROOT, "bin/tmax"), ...args], { cwd: ROOT, env: envOf(p), encoding: "utf8", timeout: 90_000 });
  return { code: ran.status ?? -1, out: `${ran.stdout ?? ""}${ran.stderr ?? ""}` };
};

const sleep = (ms: number): Promise<void> => new Promise((resolve_) => setTimeout(resolve_, ms));

/** Wait until nothing answers on the socket of the daemon (after `--stop`), five seconds at most. */
const gone = async (p: Places): Promise<boolean> => {
  for (let tries = 0; tries < 50; tries++) {
    if (tmax(p, ["--ping"]).code !== 0) return true;
    await sleep(100);
  }
  return false;
};

/** One connection to the daemon: requests one after the other, each answered before the next. */
const OPEN: Set<Session> = new Set();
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
    const session = new Session(socket);
    OPEN.add(session);
    return session;
  }

  request(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    return new Promise((resolve_, reject) => {
      const id = ++this.id;
      this.waiting = { id, resolve: resolve_, reject };
      this.socket.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params, protocolVersion: PROTOCOL_VERSION })}\n`);
    });
  }

  /** Connect a frame of the terminal to this connection, as the TUI does. */
  async frame(workspaceId?: string): Promise<string> {
    const reply = (await this.request("connect-frame", { clientType: "tui", clientName: "tmax-tui", ...(workspaceId === undefined ? {} : { workspaceId }) })) as { frameId: string };
    return reply.frameId;
  }

  close(): void {
    OPEN.delete(this);
    if (this.ended) return;
    this.ended = true;
    this.socket.end();
  }
}

type FrameState = { currentBufferName?: string; currentMajorMode?: string; mode: string; cursorPosition?: { line: number; column: number } };

/** A real daemon on the three private folders of a row. */
class Daemon {
  private constructor(readonly p: Places, readonly session: Session) {}

  /** Start a daemon (a call which evaluates starts one) and prove that it answers. */
  static async start(p: Places, label: string): Promise<Daemon> {
    const first = tmax(p, ["-e", "(+ 1 2)"]);
    if (first.code !== 0 || !first.out.includes("3")) throw new Error(`${label}: the daemon did not answer: exit ${first.code}: ${first.out.slice(0, 400)}`);
    return new Daemon(p, await Session.open(p));
  }

  /** The `eval` REQUEST of the daemon's protocol: it evaluates T-Lisp in the private daemon of the row (no JavaScript is evaluated here). */
  eval(code: string): Promise<unknown> { return this.session.request("eval", { code }); }

  /** Evaluate T-Lisp and read its answer as plain data; with FRAMEID the eval runs for that frame (the active one otherwise). */
  async lisp<T = unknown>(code: string, frameId?: string): Promise<T> { return (await this.session.request("eval", { code, ...(frameId === undefined ? {} : { frameId }) })) as T; }

  async frame(): Promise<string> { return this.session.frame(); }

  async state(frameId: string): Promise<FrameState> { return (await this.session.request("render-state", { frameId })) as FrameState; }

  /** Stop the daemon as a person leaves tmax. It writes the workspace at its exit. Throws when it survives. */
  async stop(): Promise<void> {
    this.session.close();
    tmax(this.p, ["--stop"]);
    if (!(await gone(this.p))) throw new Error(`the daemon is STILL ALIVE on ${this.p.sock}/s (home ${this.p.home}, temp ${this.p.tmp})`);
  }
}

/** Press the keys of a text, as the terminal gives them, through the `keypress` request of a frame. */
async function press(d: Daemon, input: string, frameId: string): Promise<void> {
  for (const key of tokenizeTerminalInput(input).keys) await d.session.request("keypress", { key, frameId });
}

/** Open the REPL by its keys (SPC ; tlisp-repl) and type one form at its prompt. */
async function typeInRepl(d: Daemon, frameId: string): Promise<void> {
  await press(d, " ;", frameId);
  await press(d, "tlisp-repl\r", frameId);
  await press(d, "(* 6 7)\r", frameId);
}

/** What the editor says of the REPL, with no key pressed: its name, its major mode, its fixed lines, how many faces, its text.
 *  An eval syncs a frame to the editor before it runs, and that sync writes the major mode the frame holds into the buffer: so the frame is one made (or synced) AFTER the fact which is read, never one from before. */
const replFacts = (d: Daemon, frameId?: string): Promise<unknown[]> =>
  d.lisp<unknown[]>('(list (buffer-current) (major-mode-get) (buffer-fixed-lines) (length (buffer-faces)) (buffer-text))', frameId);

/** THE KEY OF THE MODE: the editor in the normal mode on the first line of the REPL, then `A`. `[mode of the editor, line, column, buffer]`. */
async function keyA(d: Daemon, frameId: string): Promise<unknown> {
  await press(d, "\x1b", frameId);
  await press(d, "gg", frameId);
  await press(d, "A", frameId);
  const state = await d.state(frameId);
  return [state.mode, state.cursorPosition?.line, state.cursorPosition?.column, state.currentBufferName];
}

/** `[buffer, file, major mode]` of every buffer of the editor, read by `buffer-list-details`, which switches nothing. */
const modesIn = (d: Daemon): Promise<string[][]> =>
  d.lisp('(mapcar (lambda (b) (list (hashmap-get b "name") (hashmap-get b "filename") (hashmap-get b "major-mode"))) (buffer-list-details))');

/** The entry of a buffer in the file of the workspace of the home, or `null` when there is none. */
function savedEntry(p: Places, name: string): Record<string, unknown> | null {
  const file = join(p.home, ".config/tmax/workspaces/default.json");
  if (!existsSync(file)) return null;
  const data = JSON.parse(readFileSync(file, "utf8")) as { buffers: Record<string, unknown>[] };
  return data.buffers.find((b) => b.name === name) ?? null;
}

/**
 * Run a row on three private folders. The daemon is stopped on every way out of the row; the three
 * folders are removed ONLY when nothing answers on the socket: a daemon which survives keeps them,
 * and the row fails with a sentence which names them.
 */
async function withPlaces(label: string, run: (p: Places) => Promise<void>): Promise<void> {
  const p = places();
  let failure: unknown;
  try {
    await run(p);
  } catch (error) {
    failure = error;
  }
  for (const session of [...OPEN]) session.close();
  let stopped = await gone(p);
  for (let attempt = 0; attempt < 2 && !stopped; attempt++) {
    tmax(p, ["--stop"]);
    stopped = await gone(p);
  }
  if (!stopped) failure = new Error(`${label}: the daemon is STILL ALIVE on ${p.sock}/s (home ${p.home}, temp ${p.tmp}): the three folders were kept`);
  if (stopped) {
    // The operand of a removal is READ and compared with what this row made (the rule of the
    // project, CLAUDE.md: a removal never runs on a path that was computed and not looked at):
    // its parent is the temp folder of the run and its name begins with the prefix of its kind.
    // A folder which is not what the row made is kept, and the row fails naming it.
    for (const [folder, prefix] of [[p.home, "m6h-"], [p.tmp, "m6t-"], [p.sock, "m6s-"]] as const) {
      if (dirname(folder) !== SYSTEM_TMP || !basename(folder).startsWith(prefix) || folder === SYSTEM_TMP || !existsSync(folder)) throw new Error(`${label}: refused to remove ${folder}`);
      rmSync(folder, { recursive: true, force: true });
    }
  }
  if (failure !== undefined) throw failure;
}

/** The files of the row C-8 under the home: a folder for the listing, a file whose mode is set by hand, a file of markdown. */
const seedFiles = (p: Places): { notes: string; txt: string; md: string } => {
  const notes = join(p.home, "notes");
  mkdirSync(notes, { recursive: true });
  writeFileSync(join(notes, "a.md"), "# a\n");
  writeFileSync(join(notes, "b.txt"), "b\n");
  const txt = join(p.home, "notes.txt");
  writeFileSync(txt, "(+ 1\n   2)\n");
  return { notes, txt, md: join(notes, "a.md") };
};

/** The modes of the four buffers of the row C-8, as `[buffer, mode]` by name. */
const fourModes = (files: { md: string; txt: string }): unknown => [["*Dired*", "dired"], [DRAFT, "markdown"], [files.txt, "lisp"], [files.md, "markdown"]];

/** The buffers of the row C-8: a buffer without a file in markdown by hand, the listing of a folder, a file buffer in `lisp` by hand, a file of markdown. */
async function makeTheBuffers(d: Daemon, files: { notes: string; txt: string; md: string }): Promise<void> {
  await d.eval(`(progn (buffer-create "${DRAFT}") (buffer-switch "${DRAFT}") (buffer-insert ${JSON.stringify(SCRATCH_TEXT)}) (major-mode-set "markdown"))`);
  await d.eval(`(dired "${files.notes}")`);
  await d.eval(`(progn (find-file-open "${files.txt}") (major-mode-set "lisp"))`);
  await d.eval(`(find-file-open "${files.md}")`);
}

/** `[buffer, major mode]` of every buffer but the three the daemon makes by itself (`*scratch*` and the two logs), by the name of the buffer (the order of the code units of the names). */
const pick = (all: string[][]): unknown => all.filter(([name]) => name !== "*Messages*" && name !== "*daemon*" && name !== "*scratch*").map(([name, , mode]) => [name, mode]).sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : String(a[0]) > String(b[0]) ? 1 : 0));

describe("SPEC-496: the major mode of the buffers of a saved workspace, through a real daemon", () => {
  test("C-5 road A: the REPL is in tlisp-repl-mode; the daemon stops as a person leaves tmax; a NEW daemon brings the workspace back: with no key pressed the frame says tlisp-repl-mode, and A puts the cursor at the end of the prompt exactly as before", async () => {
    await withPlaces("C-5 road A", async (p) => {
      let d = await Daemon.start(p, "the first daemon");
      const frame = await d.frame();
      await typeInRepl(d, frame);
      const before = await replFacts(d);
      // the premise: the REPL is in its mode, with its transcript, its fixed lines and its colour
      expect(before).toEqual([REPL, "tlisp-repl-mode", 2, 3, "TLISP> (* 6 7)\n=> 42\nTLISP> "]);
      const keyBefore = await keyA(d, frame);
      expect(keyBefore).toEqual(["insert", 2, 7, REPL]); // the premise: A is a key of the mode
      await press(d, "\x1b", frame);
      await d.stop();
      // the file the exit wrote holds the mode of the REPL
      expect(savedEntry(p, REPL)?.majorMode).toBe("tlisp-repl-mode");
      d = await Daemon.start(p, "the new daemon");
      const newFrame = await d.frame();
      const state = await d.state(newFrame);
      expect([state.currentBufferName, state.currentMajorMode]).toEqual([REPL, "tlisp-repl-mode"]);
      expect(await replFacts(d)).toEqual(before);
      // the key of the mode, pressed in the buffer as it came back
      expect(await keyA(d, newFrame)).toEqual(keyBefore);
    });
  }, 120_000);

  test("C-6 road B: in ONE daemon, another workspace, then back: with no key of the mode pressed, a NEW frame says tlisp-repl-mode and A goes to the prompt; the same by the frame which stayed connected across the switch", async () => {
    await withPlaces("C-6 road B", async (p) => {
      const d = await Daemon.start(p, "the daemon");
      const frame = await d.frame();
      await typeInRepl(d, frame);
      const before = await replFacts(d);
      expect(before.slice(0, 2)).toEqual([REPL, "tlisp-repl-mode"]);
      const keyBefore = await keyA(d, frame);
      expect(keyBefore).toEqual(["insert", 2, 7, REPL]);
      await press(d, "\x1b", frame);
      // away and back, asked by the stateless door; a NEW frame reads the editor as it came back
      await d.session.request("workspace-new", { name: "away-496" });
      await d.session.request("workspace-switch", { name: "away-496" });
      await d.session.request("workspace-switch", { name: "default" });
      const newFrame = await d.frame();
      const state = await d.state(newFrame);
      expect([state.currentBufferName, state.currentMajorMode]).toEqual([REPL, "tlisp-repl-mode"]);
      // and `major-mode-get` in the buffer, with still no key pressed (the new frame is the active one: it was made after the way back)
      expect(await replFacts(d)).toEqual(before);
      expect(await keyA(d, newFrame)).toEqual(keyBefore);
      // the frame which STAYED: the switch asked for it by name (the door a person at a terminal uses), twice
      await press(d, "\x1b", frame);
      await d.session.request("workspace-switch", { name: "away-496", frameId: frame });
      await d.session.request("workspace-switch", { name: "default", frameId: frame });
      const stayed = await d.state(frame);
      expect([stayed.currentBufferName, stayed.currentMajorMode]).toEqual([REPL, "tlisp-repl-mode"]);
      // `major-mode-get` in the buffer before any key: read for the frame which stayed (the switch synced it from the editor after the way back)
      expect(await replFacts(d, frame)).toEqual(before);
      expect(await keyA(d, frame)).toEqual(keyBefore);
    });
  }, 120_000);

  test("C-8 road A: other buffers whose major mode is not the mode of their file — a buffer in markdown by hand, the listing of dired, a file buffer in lisp by hand, a file of markdown — come back with their mode after a new daemon; ] h in that buffer goes to the next heading; C-4 the file buffer shown keeps the mode set by hand", async () => {
    await withPlaces("C-8 road A", async (p) => {
      const files = seedFiles(p);
      let d = await Daemon.start(p, "the first daemon");
      const frame = await d.frame();
      await makeTheBuffers(d, files);
      const draftText = await d.lisp(`(progn (buffer-switch "${DRAFT}") (buffer-text))`);
      // the buffer shown when the daemon stops is the file buffer whose mode was set by hand
      const shown = await d.lisp(`(progn (buffer-switch "${files.txt}") (buffer-current))`);
      const modesBefore = pick(await modesIn(d));
      // the premises: the four buffers with their modes, the text of the buffer made by hand, the buffer shown
      expect([modesBefore, draftText, shown]).toEqual([fourModes(files), SCRATCH_TEXT, files.txt]);
      await d.stop();
      d = await Daemon.start(p, "the new daemon");
      const newFrame = await d.frame();
      // with no key pressed: every buffer has its mode again
      expect(pick(await modesIn(d))).toEqual(modesBefore);
      expect((await d.state(newFrame)).currentMajorMode).toBe("lisp");
      // a key bound to a major mode: ] h in the buffer in markdown goes to the next heading
      await press(d, "\x1b", newFrame);
      await press(d, " xb", newFrame);
      await press(d, `${DRAFT}\r`, newFrame);
      await press(d, "gg", newFrame);
      await press(d, "]h", newFrame);
      const after = await d.state(newFrame);
      expect([after.currentBufferName, after.currentMajorMode, after.cursorPosition?.line]).toEqual([DRAFT, "markdown", 2]);
    });
  }, 120_000);

  test("C-8 road B: in ONE daemon, away and back, the buffers WITH a file find their mode again right after the way back (the listing of dired, a file of markdown), as the buffers without a file do", async () => {
    await withPlaces("C-8 road B", async (p) => {
      const files = seedFiles(p);
      const d = await Daemon.start(p, "the daemon");
      const frame = await d.frame();
      await makeTheBuffers(d, files);
      const modesBefore = pick(await modesIn(d));
      expect(modesBefore).toEqual(fourModes(files));
      await d.session.request("workspace-new", { name: "away-496" });
      await d.session.request("workspace-switch", { name: "away-496" });
      await d.session.request("workspace-switch", { name: "default" });
      // no key pressed: read by buffer-list-details, which switches nothing
      expect(pick(await modesIn(d))).toEqual(modesBefore);
      // and on the mode line, by a new frame and a switch to the name only
      const fresh = await d.frame();
      await press(d, "\x1b", fresh);
      await press(d, " xb", fresh);
      await press(d, "*Dired*\r", fresh);
      await sleep(900);
      await press(d, "gg", fresh);
      expect((await d.state(fresh)).currentMajorMode).toBe("dired");
      await press(d, "\x1b", fresh);
      await press(d, " xb", fresh);
      await press(d, `${files.md}\r`, fresh);
      await sleep(900);
      await press(d, "gg", fresh);
      expect((await d.state(fresh)).currentMajorMode).toBe("markdown");
    });
  }, 120_000);

  test("C-3 the move of a window: a file buffer whose mode was set by hand is moved to another workspace by workspace-move-window; there it is in its mode in the memory of the daemon, on the mode line of a frame which reaches it by its name, and after a NEW daemon brings that workspace back from its file", async () => {
    await withPlaces("C-3 the move", async (p) => {
      const files = seedFiles(p);
      let d = await Daemon.start(p, "the first daemon");
      const frame = await d.frame();
      await d.eval(`(progn (find-file-open "${files.txt}") (major-mode-set "lisp"))`);
      expect(await d.lisp("(list (buffer-current) (major-mode-get))")).toEqual([files.txt, "lisp"]); // the premise
      await d.session.request("workspace-new", { name: "target-496" });
      expect(await d.session.request("workspace-move-window", { target: "target-496" })).toMatchObject({ success: true, moved: files.txt });
      // in the memory of the daemon: the buffer is in the other workspace now, with its mode
      await d.session.request("workspace-switch", { name: "target-496", frameId: frame });
      expect(await d.lisp(`(progn (buffer-switch "${files.txt}") (list (buffer-current) (major-mode-get)))`)).toEqual([files.txt, "lisp"]);
      await d.stop();
      // a new daemon reads the file of that workspace
      d = await Daemon.start(p, "the new daemon");
      const fresh = await d.frame();
      await d.session.request("workspace-switch", { name: "target-496", frameId: fresh });
      expect(pick(await modesIn(d))).toEqual([[files.txt, "lisp"]]);
      // reached by its name through the keys of a frame: the mode line says lisp
      await press(d, "\x1b", fresh);
      await press(d, " xb", fresh);
      await press(d, `${files.txt}\r`, fresh);
      await sleep(900);
      await press(d, "gg", fresh);
      expect((await d.state(fresh)).currentMajorMode).toBe("lisp");
    });
  }, 120_000);

  test("C-10 a workspace saved BEFORE this piece (no majorMode in any entry) comes back as it does today: at the start of a daemon every buffer is in fundamental (the modes are not registered when the workspace is applied there), its REPL until tlisp-repl is run again; and when the workspace is brought back into a daemon whose modes are registered (away and back), the buffer shown, which has a file, gets the mode of its file", async () => {
    await withPlaces("C-10", async (p) => {
      const files = seedFiles(p);
      const now = new Date().toISOString();
      const dir = join(p.home, ".config/tmax/workspaces");
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "default.json"), JSON.stringify({
        metadata: { id: "33333333-3333-4333-8333-333333333496", name: "default", createdAt: now, lastAccessed: now, formatVersion: 1 },
        buffers: [
          { name: files.md, filename: files.md, content: "# a\n", modified: false, cursorLine: 0, cursorColumn: 0, fixedLines: 0, fixedPrefixColumns: 0 },
          { name: files.txt, filename: files.txt, content: "(+ 1\n   2)\n", modified: false, cursorLine: 0, cursorColumn: 0, fixedLines: 0, fixedPrefixColumns: 0 },
          { name: REPL, content: "TLISP> (* 6 7)\n=> 42\nTLISP> ", modified: false, cursorLine: 2, cursorColumn: 7, fixedLines: 2, fixedPrefixColumns: 7 },
        ],
        windows: [], tabs: [], cursorState: { line: 0, column: 0 }, viewportState: { top: 0 }, currentBufferName: files.md, currentFilename: files.md,
      }, null, 2));
      const d = await Daemon.start(p, "the daemon");
      const frame = await d.frame();
      // as today: at the start of a daemon no buffer has a mode, the buffer shown with its file included
      expect(pick(await modesIn(d))).toEqual([[REPL, "fundamental"], [files.txt, "fundamental"], [files.md, "fundamental"]]);
      expect((await d.state(frame)).currentMajorMode).toBe("fundamental");
      // the command gives the REPL its mode again
      await press(d, " ;", frame);
      await press(d, "tlisp-repl\r", frame);
      expect((await d.state(frame)).currentMajorMode).toBe("tlisp-repl-mode");
      // brought back into a daemon whose modes are registered: no mode was saved for the file buffer shown, the mode of its file is detected
      expect(await d.eval(`(progn (buffer-switch "${files.md}") (buffer-current))`)).toBe(files.md);
      await d.session.request("workspace-new", { name: "away-496" });
      await d.session.request("workspace-switch", { name: "away-496", frameId: frame });
      await d.session.request("workspace-switch", { name: "default", frameId: frame });
      const back = await d.state(frame);
      expect([back.currentBufferName, back.currentMajorMode]).toEqual([files.md, "markdown"]);
      // the other file buffer, which is not shown, is not detected; the REPL keeps the mode the command gave it (the memory of the daemon)
      expect(pick(await modesIn(d))).toEqual([[REPL, "tlisp-repl-mode"], [files.txt, "fundamental"], [files.md, "markdown"]]);
    });
  }, 120_000);
});

// ---- the real client: the TUI in a pseudo-terminal -----------------------------------------------------------------

const modeLine = (frame: ScreenFrame): string => (frame.text.split("\n").find((row) => /--(?:[A-Z]+|M-X)--/.test(row)) ?? "").trim().replace(/ {2,}/g, " ");
const place = (frame: ScreenFrame): [number, number] => {
  const m = frame.text.split("\n").map((row) => / L(\d+) C(\d+) /.exec(row)).find(Boolean);
  return m ? [Number(m[1]), Number(m[2])] : [-1, -1];
};
async function settled(client: PtyTuiClient): Promise<void> {
  for (let attempt = 0; attempt < 500; attempt++) {
    const mark = client.mark();
    await sleep(40);
    if (client.mark() !== mark) continue;
    if (place(client.frame())[0] >= 0) return;
  }
  throw new Error("the client never stopped writing a frame with a mode line");
}
async function newClient(p: Places): Promise<PtyTuiClient> {
  const client = startTuiInPty(`${p.sock}/s`, p.home, 110, 32);
  await client.waitForFrame(() => true, "the first frame", client.mark());
  await settled(client);
  await sleep(300);
  return client;
}
async function pressIn(client: PtyTuiClient, key: string, ms = 700): Promise<void> {
  await settled(client);
  client.write(key);
  await sleep(ms);
  await settled(client);
}
/** SPC ; then the name of the command, then Enter. A key written while the client draws can be dropped: three tries. */
async function mx(client: PtyTuiClient, name: string): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const mark = client.mark();
    client.write(" ;");
    const opened = await client.waitForFrame((frame) => /--M-X--/.test(frame.text), "the prompt of M-x", mark, 4_000).then(() => true, () => false);
    if (opened) {
      await sleep(150);
      const at = client.mark();
      client.write(name);
      await sleep(200);
      client.write("\r");
      await client.waitForFrame((frame) => !/--M-X--/.test(frame.text) && /--(?:INSERT|NORMAL)--/.test(frame.text), "the command run", at, 10_000);
      await settled(client);
      return;
    }
    await sleep(500);
  }
  throw new Error("the prompt of M-x never opened");
}
/** Type TEXT where the cursor is; wait until the mode line says the cursor moved by its length. */
async function typeAt(client: PtyTuiClient, text: string): Promise<void> {
  await settled(client);
  const mark = client.mark();
  const column = place(client.frame())[1];
  client.write(text);
  await client.waitForFrame((frame) => place(frame)[1] === column + text.length, `the prompt with ${JSON.stringify(text)}`, mark, 30_000);
}
/** Enter at the prompt; wait until the mode line says the cursor is two lines lower. */
async function enter(client: PtyTuiClient): Promise<void> {
  await settled(client);
  const mark = client.mark();
  const before = place(client.frame())[0];
  client.write("\r");
  await client.waitForFrame((frame) => place(frame)[0] === before + 2, "the answer of a form", mark, 30_000);
  await sleep(120);
}
/** What the mode line of the client says: `[mode of the editor, buffer, line, column, major mode]`, or `["no mode line"]`. */
const said = (client: PtyTuiClient): unknown => {
  const m = /^(--[A-Z]+--) (\S+) L(\d+) C(\d+) \[([a-z0-9-]+)\]/.exec(modeLine(client.frame()));
  return m ? [m[1], m[2], Number(m[3]), Number(m[4]), m[5]] : ["no mode line", modeLine(client.frame())];
};
/** Switch to the buffer NAME by its keys only: SPC x b, the name, Enter (the editor in the normal mode; Escape first). */
async function switchByName(client: PtyTuiClient, name: string): Promise<void> {
  await pressIn(client, "\x1b", 300);
  const mark = client.mark();
  client.write(" xb");
  await client.waitForFrame((frame) => /Switch to buffer/.test(frame.text), "the prompt of the switch", mark, 10_000);
  await sleep(200);
  client.write(name);
  await sleep(250);
  client.write("\r");
  await sleep(900);
  await settled(client);
  await sleep(200);
}
/** The REPL reached by a switch to its NAME only (from `*scratch*`), the cursor on its first line: what the mode line says. */
async function byNameOnly(client: PtyTuiClient): Promise<unknown> {
  await switchByName(client, "*scratch*");
  await switchByName(client, REPL);
  await pressIn(client, "gg", 400);
  return said(client);
}
/** After the key A, typed in the terminal: what the mode line says. */
const afterA = async (client: PtyTuiClient): Promise<unknown> => {
  await pressIn(client, "A", 800);
  return said(client);
};

/** What the mode line says when the REPL is reached, its cursor on its first line, in its mode. */
const ON_THE_REPL = ["--NORMAL--", REPL, 1, 1, "tlisp-repl"];
/** What the mode line says after the key A acted as `tlisp-repl-resume`: the insert mode, the cursor at the end of the prompt. */
const AT_THE_PROMPT = ["--INSERT--", REPL, 3, 8, "tlisp-repl"];

describe("SPEC-496 C-7: the real client — the TUI in a pseudo-terminal", () => {
  test("C-7 road A: the REPL typed by the keys of a terminal; the daemon stops; a new daemon and a new client: with no key pressed the mode line says tlisp-repl; reached by a switch to its name only, A typed in the terminal gives INSERT at the end of the prompt, as before the save", async () => {
    await withPlaces("C-7 road A", async (p) => {
      let d = await Daemon.start(p, "the first daemon");
      let client = await newClient(p);
      try {
        await mx(client, "tlisp-repl");
        await typeAt(client, "(* 6 7)");
        await enter(client);
        // the premises: the buffer is in its mode when it is reached by its name, and A is a key of the mode
        expect(await byNameOnly(client)).toEqual(ON_THE_REPL);
        expect(await afterA(client)).toEqual(AT_THE_PROMPT);
      } finally {
        await client.stop();
      }
      await d.stop();
      d = await Daemon.start(p, "the new daemon");
      client = await newClient(p);
      try {
        // the first screen of the new client, with no key pressed: the REPL where it was left (the insert mode is not kept), in its mode
        expect(said(client)).toEqual(["--NORMAL--", REPL, 3, 8, "tlisp-repl"]);
        // reached by a switch to its name only: the mode line says tlisp-repl
        expect(await byNameOnly(client)).toEqual(ON_THE_REPL);
        // A typed in the terminal: the insert mode at the end of the prompt, as before the save
        expect(await afterA(client)).toEqual(AT_THE_PROMPT);
      } finally {
        await client.stop();
      }
      await d.stop();
    });
  }, 180_000);

  test("C-7 road B: in ONE daemon, another workspace, then back; the SAME client kept connected: reached by a switch to its name only, the mode line says tlisp-repl and A gives INSERT at the end of the prompt", async () => {
    await withPlaces("C-7 road B", async (p) => {
      const d = await Daemon.start(p, "the daemon");
      const client = await newClient(p);
      try {
        await mx(client, "tlisp-repl");
        await typeAt(client, "(* 6 7)");
        await enter(client);
        expect(await byNameOnly(client)).toEqual(ON_THE_REPL);
        expect(await afterA(client)).toEqual(AT_THE_PROMPT);
        // away and back, asked by the stateless door while the client stays connected
        await d.eval('(progn (workspace-new "away-496") (workspace-switch "away-496") (buffer-current))');
        await d.eval('(progn (workspace-switch "default") (buffer-current))');
        await sleep(500);
        expect(await byNameOnly(client)).toEqual(ON_THE_REPL);
        expect(await afterA(client)).toEqual(AT_THE_PROMPT);
      } finally {
        await client.stop();
        await d.stop();
      }
    });
  }, 180_000);
});
