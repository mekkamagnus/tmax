import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { connect, type Socket } from "node:net";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { PROTOCOL_VERSION } from "../../src/server/rpc/types.ts";

// SPEC-624 (#624), the LIVE file. The real entry `bin/tmax` and the real client `bin/tmaxclient` of this
// checkout; a daemon started, stopped and read by their code. Every daemon has a REAL private home folder, a
// private temp folder and a private socket: three folders made for it, typed into the environment object of
// every call. No call of this file reaches the socket, the home or the temp folder of the account.

const ROOT = resolve(import.meta.dir, "../..");
const BUN_DIR = dirname(process.execPath);
const SYSTEM_TMP = tmpdir();
const ACCOUNT_HOME = process.env.HOME;

interface Places { home: string; tmp: string; sock: string }
interface SeededBuffer { name: string; disk?: string; content: string; modified?: boolean }

const PREFIX = { home: "s6h-", tmp: "s6t-", sock: "s6s-" } as const;

/** Three private folders with short names (a socket of more than 103 bytes is not seen by `lsof`). */
const places = (): Places => {
  const home = mkdtempSync(join(SYSTEM_TMP, PREFIX.home));
  const tmp = mkdtempSync(join(SYSTEM_TMP, PREFIX.tmp));
  const sock = mkdtempSync(join(SYSTEM_TMP, PREFIX.sock));
  if (`${sock}/s`.length > 100) throw new Error(`the socket would be too long: ${sock}/s`);
  const gitconfig = join(ACCOUNT_HOME ?? "/", ".gitconfig");
  if (existsSync(gitconfig)) copyFileSync(gitconfig, join(home, ".gitconfig"));
  return { home, tmp, sock };
};

/** Whether a path is one of the three folders this file made: absolute, a direct child of the temp folder of the system, its prefix. */
const own = (path: string, kind: keyof typeof PREFIX): boolean =>
  isAbsolute(path) && dirname(path) === SYSTEM_TMP && path !== SYSTEM_TMP && basename(path).startsWith(PREFIX[kind]);

/** The environment of one call: the three settings typed here. */
const envOf = (p: Places): Record<string, string> => ({
  PATH: `${BUN_DIR}:/usr/bin:/bin`,
  BUN_INSTALL: BUN_DIR,
  USER: process.env.USER ?? "unknown",
  LOGNAME: process.env.LOGNAME ?? process.env.USER ?? "unknown",
  HOME: p.home,
  TMPDIR: p.tmp,
  TMAX_SOCKET: `${p.sock}/s`,
});

const run = (entry: "tmax" | "tmaxclient", p: Places, args: string[]): { code: number; out: string } => {
  // `bin/tmax` is a bash script; `bin/tmaxclient` is a bun script.
  const options = { cwd: ROOT, env: envOf(p), encoding: "utf8" as const, timeout: 60_000 };
  const ran = entry === "tmax"
    ? spawnSync("/bin/bash", [join(ROOT, "bin", entry), ...args], options)
    : spawnSync(process.execPath, [join(ROOT, "bin", entry), ...args], options);
  return { code: ran.status ?? -1, out: `${ran.stdout ?? ""}${ran.stderr ?? ""}` };
};
const tmax = (p: Places, args: string[]): { code: number; out: string } => run("tmax", p, args);
const client = (p: Places, args: string[]): { code: number; out: string } => run("tmaxclient", p, args);

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** Wait until the socket of the daemon is gone (after `--stop`), five seconds at most. */
const waitStopped = async (p: Places): Promise<boolean> => {
  for (let tries = 0; tries < 50; tries++) {
    if (!existsSync(`${p.sock}/s`)) return true;
    await sleep(100);
  }
  return false;
};

const removeFolders = (p: Places): void => {
  for (const kind of ["home", "tmp", "sock"] as const) if (own(p[kind], kind)) rmSync(p[kind], { recursive: true, force: true });
};

/** A home with a saved workspace `default` which holds the given buffers; each file buffer carries the date of its file. */
const seed = (p: Places, buffers: SeededBuffer[]): void => {
  const dir = join(p.home, ".config/tmax/workspaces");
  mkdirSync(dir, { recursive: true });
  const now = new Date().toISOString();
  for (const b of buffers) if (b.disk !== undefined) writeFileSync(join(p.home, b.name), b.disk);
  writeFileSync(join(dir, "default.json"), JSON.stringify({
    metadata: { id: "11111111-1111-4111-8111-111111111111", name: "default", createdAt: now, lastAccessed: now, formatVersion: 1 },
    buffers: buffers.map((b) => {
      const file = join(p.home, b.name);
      const stamp = b.disk === undefined ? undefined : statSync(file);
      return {
        name: b.name, filename: b.disk === undefined ? undefined : file, content: b.content, modified: b.modified ?? false, majorMode: "text-mode", cursorLine: 0, cursorColumn: 0,
        ...(stamp === undefined ? {} : { fileStamp: { size: stamp.size, mtimeMs: stamp.mtimeMs, ino: stamp.ino } }),
      };
    }),
    windows: [{ id: "window-main", bufferName: buffers[0]?.name ?? "*scratch*", cursorLine: 0, cursorColumn: 0, viewportTop: 0, viewportLeft: 0 }],
    tabs: [], cursorState: { line: 0, column: 0 }, viewportState: { top: 0 }, currentBufferName: buffers[0]?.name ?? "*scratch*",
  }, null, 2));
};

/**
 * Start a daemon on three private folders (a call which evaluates starts one: `tmax file` with no daemon opens
 * the EMBEDDED editor, which waits on a terminal), run the row, stop it. `seeded` makes a saved workspace before
 * the start and `beforeStart` runs between that and the start. The daemon is stopped on every way out. The
 * three folders are removed ONLY when it is gone and each path is one this file made: a daemon which survives
 * keeps them, and the row fails with a sentence which names them.
 */
const withDaemon = async (run_: (p: Places) => Promise<void>, label: string, seeded?: SeededBuffer[], beforeStart?: (p: Places) => void): Promise<void> => {
  const p = places();
  let failure: unknown;
  let started = false;
  try {
    if (seeded !== undefined) seed(p, seeded);
    beforeStart?.(p);
    started = true;
    const first = tmax(p, ["-e", "(+ 1 2)"]);
    if (first.code !== 0 || !first.out.includes("3")) throw new Error(`the daemon did not answer: exit ${first.code}: ${first.out.slice(0, 300)}`);
    await run_(p);
  } catch (error) {
    failure = error;
  }
  // `gone` starts false: a daemon which was started is stopped before anything is removed.
  let gone = !started;
  if (started) {
    for (let attempt = 0; attempt < 3 && !gone; attempt++) {
      tmax(p, ["--stop"]);
      gone = await waitStopped(p);
    }
  }
  if (gone) removeFolders(p);
  else if (failure === undefined) failure = new Error(`the daemon is STILL ALIVE on ${p.sock}/s (home ${p.home}, temp ${p.tmp}): the three folders were kept; stop that daemon by its socket, then remove the folders by these names`);
  if (failure !== undefined) throw new Error(`${label}: ${failure instanceof Error ? failure.message : String(failure)}`, { cause: failure });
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
    // A daemon which quits (a door which saves and quits, when it did save) closes the connection: a request
    // which waits is answered by a rejection, never left to wait for the timeout of the test.
    socket.on("close", () => {
      if (this.waiting) {
        const { reject } = this.waiting;
        this.waiting = undefined;
        reject(new Error("the connection to the daemon was closed"));
      }
    });
    socket.on("data", (chunk) => {
      this.buffer += chunk.toString();
      for (let at = this.buffer.indexOf("\n"); at >= 0; at = this.buffer.indexOf("\n")) {
        const line = this.buffer.slice(0, at);
        this.buffer = this.buffer.slice(at + 1);
        const reply = JSON.parse(line) as { id?: number; result?: unknown; error?: { message: string } };
        if (this.waiting && reply.id === this.waiting.id) {
          const { resolve, reject } = this.waiting;
          this.waiting = undefined;
          if (reply.error) reject(new Error(reply.error.message));
          else resolve(reply.result);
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
      // A request the daemon never answers is rejected by name (20 seconds): never a wait until the timeout
      // of the test, which would leave the daemon and its folders behind.
      setTimeout(() => {
        if (this.waiting?.id !== id) return;
        this.waiting = undefined;
        reject(new Error(`the request ${method} was not answered in 20 seconds`));
      }, 20_000).unref?.();
      this.socket.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params, protocolVersion: PROTOCOL_VERSION })}\n`);
    });
  }

  /** The RPC `eval` of the DAEMON: it evaluates T-Lisp on the daemon (not a JavaScript function of this file). */
  lisp(code: string): Promise<unknown> { return this.request("eval", { code }); }

  close(): void {
    if (this.ended) return;
    this.ended = true;
    this.socket.end();
  }
}

/** A T-Lisp string literal for a path. */
const str = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
/** Keys, one request by key, each answered before the next (as the terminal client sends them). */
const keys = async (session: Session, sequence: string[]): Promise<void> => {
  for (const key of sequence) await session.request("keypress", { key });
};
/** The keys of `SPC ;`, a command of M-x, and Enter. */
const mx = (command: string): string[] => [" ", ";", ...command.split(""), "\r"];

const ORIGINAL = "ORIGINAL\n";
const OTHER = "WRITTEN BY ANOTHER PROGRAM\n";
const REFUSED = "File changed on disk since open — use :w! to force";

interface Opened { file: string; mtime: number; bufferText: string; modified: boolean }
let count = 0;

/** The buffer of the editor: its name, its file, its modified flag, its text. */
const look = async (session: Session): Promise<[string, string | null, boolean, string]> =>
  (await session.lisp("(list (buffer-current) (buffer-filename) (buffer-modified-p) (buffer-text))")) as [string, string | null, boolean, string];

/** Another program writes a file: its text, and its time put two seconds ahead. */
const anotherProgramWrites = (file: string, text: string): number => {
  writeFileSync(file, text);
  const later = new Date(Date.now() + 2000);
  utimesSync(file, later, later);
  return statSync(file).mtimeMs;
};

/**
 * A file opened in the editor (`ORIGINAL`), `:w` made when `saved` is asked for, `X` typed at the head of
 * the buffer when `typedInto` is asked for; then another program writes `OTHER` into it. The row proves its
 * setup before the door acts.
 */
const opened = async (session: Session, p: Places, options: { saved?: boolean; typedInto?: boolean; by?: "rpc" | "t-lisp" } = {}): Promise<Opened> => {
  const file = join(p.home, `f${++count}.txt`);
  writeFileSync(file, ORIGINAL);
  if ((options.by ?? "rpc") === "rpc") await session.request("open", { filepath: file });
  else await session.lisp(`(find-file-open ${str(file)})`);
  if (options.saved) await keys(session, [":", "w", "\r"]);
  if (options.typedInto) await keys(session, ["i", "X", "\x1b"]);
  else {
    // The RPC `open` does not reset the modified flag of the editor (measured on 2026-12-20: a file opened
    // right after a buffer which stayed modified comes up modified; out of this piece). The row makes its
    // buffer what a plain open makes: not modified.
    await session.lisp("(set-buffer-modified-p false)");
  }
  const [name, filename, modified, text] = await look(session);
  expect([name, filename, modified, text]).toEqual([file, file, options.typedInto === true, options.typedInto ? `X${ORIGINAL}` : ORIGINAL]);
  return { file, mtime: anotherProgramWrites(file, OTHER), bufferText: text, modified };
};

/** The text of *Messages*, read with the buffer shown before shown again (a buffer of a saved workspace is named by its name, not by its path). */
const messages = async (session: Session): Promise<string> => {
  const shown = (await session.lisp("(buffer-current)")) as string;
  const text = (await session.lisp('(progn (buffer-switch "*Messages*") (buffer-text))')) as string;
  await session.lisp(`(buffer-switch ${str(shown)})`);
  return text;
};
let heard = "";
/** Mark what *Messages* holds now; `saidSince` answers what was said after the mark. */
const hearFrom = async (session: Session): Promise<void> => { heard = await messages(session); };
const saidSince = async (session: Session): Promise<string> => (await messages(session)).slice(heard.length);

/** The status line of the editor. */
const line = async (session: Session): Promise<string> => (await session.lisp("(editor-status)")) as string;
/** The line comes to hold WORDS (a door which writes without waiting), three seconds at most; the line is answered. */
const lineHolding = async (session: Session, words: string): Promise<string> => {
  let text = "";
  for (let tries = 0; tries < 120; tries++) {
    text = await line(session);
    if (text.includes(words)) return text;
    await sleep(25);
  }
  return text;
};
/** What a bulk save says when the one buffer it was asked for was refused. */
const REFUSED_SUMMARY = "Saved 0 buffer(s); 1 not saved: its file changed on disk — use :w! to force";

/** The file on the disk is what the other program left: its text and its time. */
const fileUntouched = (file: string, mtime: number): unknown[] => [readFileSync(file, "utf8"), statSync(file).mtimeMs === mtime];

interface Door {
  id: string;
  /** Groups of keys: each group is sent key by key after the group before was answered (a prompt opens between two groups). */
  keyGroups?: string[][];
  code?: (file: string) => string;
  clientArgs?: (file: string) => string[];
  rpc?: (file: string) => [string, Record<string, unknown>];
  /** The answer of the eval is nil: nothing was written. */
  answersNil?: boolean;
  /** The client exits with an error whose words are those of the refusal. */
  clientFails?: boolean;
  /** The raw request is rejected with the words of the refusal. */
  rpcRejects?: boolean;
  /** The raw request answers `success: false` with the words of the refusal. */
  rpcSaysNo?: boolean;
  /** A door which kills the buffer: after a refusal the buffer is still in the editor. */
  keeps?: boolean;
  /** A door which saves modified buffers only: it has no row for a buffer which was not typed into. */
  typedOnly?: boolean;
  /** The sentence the status line holds after the door (the refusal by default): read WHOLE. */
  line?: string;
}

const refusedDoors: Door[] = [
  { id: ":w", keyGroups: [[":", "w", "\r"]] },
  { id: "SPC x s", keyGroups: [[" ", "x", "s"]] },
  { id: ":wa", keyGroups: [[":", "w", "a", "\r"]], typedOnly: true, line: REFUSED_SUMMARY },
  { id: "M-x save-buffer", keyGroups: [mx("save-buffer")] },
  { id: "M-x quick-save", keyGroups: [mx("quick-save")] },
  // The gate is asked by M-x kill-buffer: through keys sent by a client, `:bd` on a modified buffer opens
  // no prompt at all (measured on 2026-12-20; out of this piece).
  { id: "(save-buffer)", code: () => "(save-buffer)", answersNil: true },
  { id: "(quick-save)", code: () => "(quick-save)", answersNil: true },
  { id: "(save-all-buffers)", code: () => "(save-all-buffers)", typedOnly: true, line: REFUSED_SUMMARY },
  { id: '(write-file "<the file of the buffer>")', code: (file) => `(write-file ${str(file)})`, answersNil: true },
  { id: "(file-save)", code: () => "(file-save)" },
  { id: "tmaxclient --save", clientArgs: () => ["--save"], clientFails: true },
  { id: "tmaxclient --save-as <the file of the buffer>", clientArgs: (file) => ["--save-as", file], clientFails: true },
  { id: "tmaxclient --command save-buffer", clientArgs: () => ["--command", "save-buffer"], clientFails: true },
  { id: "the RPC save-file", rpc: (file) => ["save-file", { filename: file }], rpcRejects: true },
  { id: "the RPC command save-buffer", rpc: () => ["command", { command: "save-buffer" }], rpcSaysNo: true },
  // Last, the doors which leave the editor on another buffer when they DO go on after the save (the code
  // before this piece), then the doors which save and quit: when they do save, the editor is gone with the
  // daemon, and the rows which follow cannot be read.
  { id: "M-x save-some-buffers, then yes", keyGroups: [mx("save-some-buffers"), ["y", "e", "s", "\r"]], typedOnly: true, line: REFUSED_SUMMARY },
  { id: "M-x kill-buffer, then yes (the buffer is not killed)", keyGroups: [mx("kill-buffer"), ["y", "e", "s", "\r"]], keeps: true, typedOnly: true },
  { id: ":wq (the editor stays open)", keyGroups: [[":", "w", "q", "\r"]] },
  { id: ":x (the editor stays open)", keyGroups: [[":", "x", "\r"]] },
];

/** Wait until T-Lisp answers true to CODE (25 ms between two asks), three seconds at most. */
const until = async (session: Session, code: string): Promise<boolean> => {
  for (let tries = 0; tries < 120; tries++) {
    if ((await session.lisp(code)) === true) return true;
    await sleep(25);
  }
  return false;
};
/** A prompt a door opened is there before its answer is typed (a prompt of the command line opens after the key which asked for it was answered: measured on 2026-12-20). */
const promptOpen = (session: Session): Promise<boolean> => until(session, "(minibuffer-active)");
/** No prompt is open any more: the answer of a prompt was taken. */
const quiet = (session: Session): Promise<boolean> => until(session, "(not (minibuffer-active))");

/** The door acts. What it answers: the value of an eval, the exit of a client, or the answer of a request (`rejected` when it was rejected). */
const act = async (door: Door, session: Session, p: Places, file: string): Promise<{ answer: unknown; out: string }> => {
  if (door.keyGroups) {
    for (const [index, group] of door.keyGroups.entries()) {
      if (index > 0 && !(await promptOpen(session))) throw new Error("the prompt of the door did not open");
      await keys(session, group);
    }
    return { answer: undefined, out: "" };
  }
  if (door.code) return { answer: await session.lisp(door.code(file)), out: "" };
  if (door.clientArgs) { const ran = client(p, door.clientArgs(file)); return { answer: ran.code, out: ran.out }; }
  const [method, params] = door.rpc!(file);
  try { return { answer: await session.request(method, params), out: "" }; }
  catch (error) { return { answer: { rejected: String(error) }, out: "" }; }
};

const CASES = [{ saved: false, typedInto: true }, { saved: true, typedInto: true }, { saved: false, typedInto: false }];
const name_ = (c: { saved?: boolean; typedInto?: boolean }): string => `${c.saved ? "saved before" : "never saved"}, ${c.typedInto ? "typed into" : "as opened"}`;

describe("SPEC-624: a save over a file changed on the disk, through the real entry and the real client", () => {
  test("C-2, C-3 every door of a save is refused on a file changed on the disk since its buffer knew it: the file of the other program is still there, the buffer is as it was, the person is told", async () => {
    await withDaemon(async (p) => {
      const session = await Session.open(p);
      try {
        // Every row is read, and the rows which fail are named at the end: a row red for a reason of its own
        // (a door which left the editor on another buffer) is told apart from the refusal itself.
        const failed: string[] = [];
        const same = (why: string, what: string, actual: unknown, expected: unknown): void => {
          if (JSON.stringify(actual) !== JSON.stringify(expected)) failed.push(`${why}: ${what}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
        };
        let editorGone = false;
        for (const door of refusedDoors) {
          for (const c of door.typedOnly ? CASES.slice(0, 2) : CASES) {
            const why0 = `${door.id} [${name_(c)}]`;
            let before: Opened;
            try { before = await opened(session, p, c); await hearFrom(session); }
            catch (error) {
              failed.push(`${why0}: the row could not be set up: ${error instanceof Error ? error.message : String(error)}`);
              if (!(await session.request("ping").then(() => true, () => false))) editorGone = true;
              break;
            }
            let answer: unknown;
            let out = "";
            try { ({ answer, out } = await act(door, session, p, before.file)); }
            catch (error) {
              failed.push(`${why0}: the door could not be asked: ${error instanceof Error ? error.message : String(error)}`);
              if (!(await session.request("ping").then(() => true, () => false))) editorGone = true;
              break;
            }
            const why = `${door.id} [${name_(c)}]`;
            // A door with a prompt: its answer was taken before the row is read.
            if (door.keyGroups && door.keyGroups.length > 1) await quiet(session).catch(() => false);
            // The line, read FIRST (before any other buffer is shown) and WHOLE: the sentence of the refusal
            // stays on it after the door; a door which refused and then cleared the line fails here.
            const onLine = await lineHolding(session, door.line ?? REFUSED).catch((error: unknown) => `no line to read: ${String(error)}`);
            same(why, "the line says", onLine, door.line ?? REFUSED);
            // Read before any other buffer is shown: the row reads *Messages* by a switch.
            if (door.keeps) same(why, "the buffer is still in the editor", ((await session.lisp("(buffer-list)").catch(() => []) as string[]).includes(before.file)), true);
            // The disk: the text and the time the other program left.
            same(why, "the file on the disk", fileUntouched(before.file, before.mtime), [OTHER, true]);
            // The editor: the same buffer is shown, with its text and its modified flag; the daemon answers.
            const after = await look(session).catch((error: unknown) => [`no editor to read: ${String(error)}`, null, false, ""]);
            same(why, "the buffer of the editor", after, [before.file, before.file, before.modified, before.bufferText]);
            // The person is told.
            const told = (await messages(session).catch(() => "")).slice(heard.length);
            same(why, "told the refusal", told.includes(REFUSED), true);
            if (door.line !== undefined) same(why, "the summary is in *Messages* too", told.includes(door.line), true);
            if (door.answersNil) same(why, "the answer of the eval", answer, null);
            if (door.clientFails) same(why, "the client exits with the words of the refusal", [typeof answer === "number" && answer !== 0, out.includes(REFUSED)], [true, true]);
            if (door.rpcRejects) same(why, "the request is rejected with the words of the refusal", [JSON.stringify(answer).includes(REFUSED), JSON.stringify(answer).includes("rejected")], [true, true]);
            if (door.rpcSaysNo) same(why, "the answer of the command", answer, { success: false, error: REFUSED });
            // The buffer of the row is left not modified: a door which saves EVERY modified buffer (`:wa`,
            // save-some-buffers) finds the buffer of its own row alone.
            await session.lisp("(set-buffer-modified-p false)").catch(() => undefined);
            const alive = await session.request("ping").then(() => true, () => false);
            if (!alive) {
              // The daemon is gone (a door which saved and quit): the rows which follow cannot be read.
              failed.push(`${why}: the daemon is gone after the door`);
              editorGone = true;
              break;
            }
          }
          if (editorGone) break;
        }
        expect(failed).toEqual([]);
      } finally { session.close(); }
    }, "C-2, C-3");
  }, 240_000);

  test("C-4 a forced save writes over the changed file, and the buffer then knows the file as it was written", async () => {
    await withDaemon(async (p) => {
      const session = await Session.open(p);
      try {
        for (const force of [{ id: ":w!", keyGroups: [[":", "w", "!", "\r"]] }, { id: "(save-buffer nil t)", code: () => "(save-buffer nil t)" }] as Door[]) {
          const before = await opened(session, p, { typedInto: true });
          await act(force, session, p, before.file);
          expect([force.id, readFileSync(before.file, "utf8")]).toEqual([force.id, `X${ORIGINAL}`]);
          expect((await look(session)).slice(1, 3)).toEqual([before.file, false]);
          // Another change of the file: refused again.
          const second = anotherProgramWrites(before.file, OTHER);
          await hearFrom(session);
          await keys(session, [":", "w", "\r"]);
          // The line says the refusal, whole, before *Messages* is read (the reader switches buffers).
          expect(await line(session)).toBe(REFUSED);
          expect([force.id, ...fileUntouched(before.file, second), (await saidSince(session)).includes(REFUSED)]).toEqual([force.id, OTHER, true, true]);
        }
      } finally { session.close(); }
    }, "C-4");
  }, 60_000);

  test("C-4 :wq! and :x! write over the changed file and quit", async () => {
    for (const quit of [{ id: ":wq!", keys: [":", "w", "q", "!", "\r"] }, { id: ":x!", keys: [":", "x", "!", "\r"] }]) {
      await withDaemon(async (p) => {
        const session = await Session.open(p);
        const before = await opened(session, p, { typedInto: true });
        await keys(session, quit.keys);
        session.close();
        expect([quit.id, readFileSync(before.file, "utf8")]).toEqual([quit.id, `X${ORIGINAL}`]);
        expect([quit.id, tmax(p, ["--ping"]).code]).toEqual([quit.id, 1]);
      }, quit.id);
    }
  }, 60_000);

  test("C-1, C-7 the buffer knows its file at the open by T-Lisp, at a revert, and at the open of a file which is not there yet", async () => {
    await withDaemon(async (p) => {
      const session = await Session.open(p);
      try {
        // The open by T-Lisp (:e and its kin).
        const byTLisp = await opened(session, p, { by: "t-lisp" });
        await hearFrom(session);
        await keys(session, [":", "w", "\r"]);
        // The line says the refusal, whole, before *Messages* is read (the reader switches buffers).
        expect(await line(session)).toBe(REFUSED);
        expect([...fileUntouched(byTLisp.file, byTLisp.mtime), (await saidSince(session)).includes(REFUSED)]).toEqual([OTHER, true, true]);
        // The revert: the buffer reads the disk; the disk changes again; :w is refused.
        const reverted = await opened(session, p, { typedInto: true });
        await session.lisp("(revert-buffer)");
        expect((await look(session))[3]).toBe(OTHER);
        const again = anotherProgramWrites(reverted.file, "WRITTEN AGAIN BY ANOTHER PROGRAM\n");
        await hearFrom(session);
        await keys(session, [":", "w", "\r"]);
        // The line says the refusal, whole, before *Messages* is read (the reader switches buffers).
        expect(await line(session)).toBe(REFUSED);
        expect([...fileUntouched(reverted.file, again), (await saidSince(session)).includes(REFUSED)]).toEqual(["WRITTEN AGAIN BY ANOTHER PROGRAM\n", true, true]);
        // A file which was not there at the open and is there at the save: refused.
        const fresh = join(p.home, `f${++count}.txt`);
        await session.lisp(`(find-file-open ${str(fresh)})`);
        await keys(session, ["i", "X", "\x1b"]);
        const made = anotherProgramWrites(fresh, OTHER);
        await hearFrom(session);
        await keys(session, [":", "w", "\r"]);
        // The line says the refusal, whole, before *Messages* is read (the reader switches buffers).
        expect(await line(session)).toBe(REFUSED);
        expect([...fileUntouched(fresh, made), (await saidSince(session)).includes(REFUSED)]).toEqual([OTHER, true, true]);
        // A file which is not there at the open and still not there at the save: written.
        const absent = join(p.home, `f${++count}.txt`);
        await session.lisp(`(find-file-open ${str(absent)})`);
        await keys(session, ["i", "X", "\x1b"]);
        await keys(session, [":", "w", "\r"]);
        expect(readFileSync(absent, "utf8")).toBe("X");
      } finally { session.close(); }
    }, "C-1, C-7");
  }, 60_000);

  test("C-6 what does not change: :w right after a load, a file gone from the disk, a save under another name", async () => {
    await withDaemon(async (p) => {
      const session = await Session.open(p);
      try {
        const file = join(p.home, "a.txt");
        // The file is as the buffer came to know it: written.
        await keys(session, ["i", "X", "\x1b"]);
        await keys(session, [":", "w", "\r"]);
        expect(readFileSync(file, "utf8")).toBe(`X${ORIGINAL}`);
        // A file gone from the disk: written again (the cursor is at the head of the buffer: Escape left it there).
        rmSync(file);
        await keys(session, ["i", "Y", "\x1b"]);
        await keys(session, [":", "w", "\r"]);
        expect(readFileSync(file, "utf8")).toBe(`XY${ORIGINAL}`);
        // A save under another name: written, and the buffer then knows THAT file.
        const other = join(p.home, "other.txt");
        writeFileSync(other, "AN OLD TEXT OF ANOTHER FILE\n");
        await session.lisp(`(save-buffer ${str(other)})`);
        expect(readFileSync(other, "utf8")).toBe(`XY${ORIGINAL}`);
        const changed = anotherProgramWrites(other, OTHER);
        await hearFrom(session);
        await keys(session, [":", "w", "\r"]);
        // The line says the refusal, whole, before *Messages* is read (the reader switches buffers).
        expect(await line(session)).toBe(REFUSED);
        expect([...fileUntouched(other, changed), (await saidSince(session)).includes(REFUSED)]).toEqual([OTHER, true, true]);
      } finally { session.close(); }
    }, "C-6", [{ name: "a.txt", disk: ORIGINAL, content: ORIGINAL, modified: false }]);
  }, 60_000);

  test("C-8 the load: a modified buffer whose file did NOT change while the daemon was down saves (R3); a change of the file after the load is refused", async () => {
    await withDaemon(async (p) => {
      const session = await Session.open(p);
      try {
        const file = join(p.home, "a.txt");
        await keys(session, [":", "w", "\r"]);
        expect(readFileSync(file, "utf8")).toBe("TYPED BEFORE THE STOP\n");
        const changed = anotherProgramWrites(file, OTHER);
        await hearFrom(session);
        await keys(session, [":", "w", "\r"]);
        // The line says the refusal, whole, before *Messages* is read (the reader switches buffers).
        expect(await line(session)).toBe(REFUSED);
        expect([...fileUntouched(file, changed), (await saidSince(session)).includes(REFUSED)]).toEqual([OTHER, true, true]);
      } finally { session.close(); }
    }, "C-8 R3", [{ name: "a.txt", disk: ORIGINAL, content: "TYPED BEFORE THE STOP\n", modified: true }]);
  }, 60_000);

  /** The file of the buffer is written by another program between the save of the workspace and the start of the daemon. */
  const whileDown = (p: Places): void => { anotherProgramWrites(join(p.home, "a.txt"), OTHER); };

  test("C-8 the load: a CLEAN buffer whose file was written by another program while the daemon was down is not written over (R1); revert-buffer reads the disk, and then :w writes", async () => {
    await withDaemon(async (p) => {
      const session = await Session.open(p);
      try {
        const file = join(p.home, "a.txt");
        await keys(session, ["i", "X", "\x1b"]);
        await keys(session, [":", "w", "\r"]);
        expect([readFileSync(file, "utf8"), (await messages(session)).includes(REFUSED)]).toEqual([OTHER, true]);
        await session.lisp("(revert-buffer)");
        await keys(session, [":", "w", "\r"]);
        expect(readFileSync(file, "utf8")).toBe(OTHER);
      } finally { session.close(); }
    }, "C-8 R1", [{ name: "a.txt", disk: ORIGINAL, content: ORIGINAL, modified: false }], whileDown);
  }, 60_000);

  test("C-8 the load: a MODIFIED buffer whose record holds a date and whose file was written by another program while the daemon was down is not written over (R2); :w! writes", async () => {
    await withDaemon(async (p) => {
      const session = await Session.open(p);
      try {
        const file = join(p.home, "a.txt");
        await hearFrom(session);
        await keys(session, [":", "w", "\r"]);
        // The line says the refusal, whole, before *Messages* is read (the reader switches buffers).
        expect(await line(session)).toBe(REFUSED);
        expect([readFileSync(file, "utf8"), (await saidSince(session)).includes(REFUSED)]).toEqual([OTHER, true]);
        await keys(session, [":", "w", "!", "\r"]);
        expect(readFileSync(file, "utf8")).toBe("TYPED BEFORE THE STOP\n");
      } finally { session.close(); }
    }, "C-8 R2", [{ name: "a.txt", disk: ORIGINAL, content: "TYPED BEFORE THE STOP\n", modified: true }], whileDown);
  }, 60_000);

  /** A file opened by the RPC `open` and typed into, its file NOT changed by another program: a bulk save writes it. */
  const toWrite = async (session: Session, p: Places, name: string): Promise<string> => {
    const file = join(p.home, name);
    writeFileSync(file, ORIGINAL);
    await session.request("open", { filepath: file });
    await keys(session, ["i", "X", "\x1b"]);
    return file;
  };
  /** A buffer which has no file, typed into. */
  const withNoFile = async (session: Session): Promise<void> => {
    await session.lisp('(progn (buffer-create "notes") (buffer-switch "notes"))');
    await keys(session, ["i", "X", "\x1b"]);
  };
  const THREE = "Saved 1 buffer(s); 1 not saved: its file changed on disk — use :w! to force; 1 with no file";

  test("C-5 :wa with one buffer to write, one whose file changed and one with no file: the first is written, the second is not, and the line says the whole sentence", async () => {
    await withDaemon(async (p) => {
      const session = await Session.open(p);
      try {
        const written = await toWrite(session, p, "to-write.txt");
        const refused = await opened(session, p, { typedInto: true });
        await withNoFile(session);
        await keys(session, [":", "w", "a", "\r"]);
        expect([readFileSync(written, "utf8"), ...fileUntouched(refused.file, refused.mtime), await line(session)]).toEqual([`X${ORIGINAL}`, OTHER, true, THREE]);
      } finally { session.close(); }
    }, "C-5 :wa, three buffers");
  }, 60_000);

  test("C-5 save-some-buffers asked yes for one buffer to write, one whose file changed and one with no file: the first is written, the second is not, and the line says the whole sentence", async () => {
    await withDaemon(async (p) => {
      const session = await Session.open(p);
      try {
        const written = await toWrite(session, p, "to-write.txt");
        const refused = await opened(session, p, { typedInto: true });
        await withNoFile(session);
        await act({ id: "save-some, yes three times", keyGroups: [mx("save-some-buffers"), ["y", "e", "s", "\r"], ["y", "e", "s", "\r"], ["y", "e", "s", "\r"]] }, session, p, "");
        await quiet(session);
        expect([readFileSync(written, "utf8"), ...fileUntouched(refused.file, refused.mtime), await lineHolding(session, "Saved")]).toEqual([`X${ORIGINAL}`, OTHER, true, THREE]);
      } finally { session.close(); }
    }, "C-5 save-some, three buffers");
  }, 60_000);

  test("C-5 :wq and :x on a buffer with no file: nothing is written, the editor stays open, the buffer keeps its text and the line says why", async () => {
    await withDaemon(async (p) => {
      const session = await Session.open(p);
      try {
        await session.lisp('(progn (buffer-create "notes") (buffer-switch "notes"))');
        let typed = "";
        for (const quit of [[":", "w", "q", "\r"], [":", "x", "\r"]]) {
          await keys(session, ["i", "X", "\x1b"]);
          typed = `X${typed}`;
          await keys(session, quit);
          expect([(await session.request("ping").then(() => true, () => false)), ...(await look(session)), await line(session)]).toEqual([true, "notes", null, true, typed, "Buffer has no associated file"]);
        }
      } finally { session.close(); }
    }, "C-5 :wq, no file");
  }, 60_000);

  test("C-9 a buffer with no file: tmaxclient --command save-buffer and tmaxclient --save exit with an error and its words; tmaxclient --command kill-buffer exits 1; a raw command kill-buffer of a name which is not there answers a failure", async () => {
    await withDaemon(async (p) => {
      const session = await Session.open(p);
      try {
        await session.lisp('(progn (buffer-create "notes") (buffer-switch "notes"))');
        const command = client(p, ["--command", "save-buffer"]);
        expect([command.code !== 0, command.out.includes("No file to save")]).toEqual([true, true]);
        const save = client(p, ["--save"]);
        expect([save.code !== 0, save.out.includes("No filename to save to")]).toEqual([true, true]);
        const kill = client(p, ["--command", "kill-buffer"]);
        expect([kill.code !== 0, kill.out.includes("Buffer name required for kill-buffer")]).toEqual([true, true]);
        expect(await session.request("command", { command: "kill-buffer", bufferName: "no-such-buffer-624" })).toEqual({ success: false, error: "Buffer no-such-buffer-624 not found" });
      } finally { session.close(); }
    }, "C-9, no file");
  }, 60_000);
});
