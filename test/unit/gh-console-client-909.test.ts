import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * @file gh-console-client-909.test.ts
 * @description #909 — the GitHub console from the keyboard, through the REAL client: the daemon of the test's own
 * process on a private socket, the real terminal client in a pseudo-terminal, a private HOME made BEFORE the editor.
 * `M-x gh` is typed at the prompt of M-x, a line is typed, `Enter` is pressed, and the output of `gh` is read from the
 * SCREEN. The rows of the editor of the process are in `gh-console-909.test.ts`.
 *
 * NOTHING is set by an eval: every step is a key written to the terminal of the client (save the one row that sends the
 * command `kill-buffer` of the protocol, which is what that row measures). The eval reads the daemon (the lines of the
 * buffer, the cursor, the state) to name what the screen shows.
 *
 * The `gh` of every row is the STAND-IN named `gh`, in a folder the hook puts FIRST on the PATH: the real `gh` is
 * never run. The witness of the stand-in is the DOOR by which the console runs its program (measured on Bun 1.4.5,
 * `Bun.which` reads the PATH of the start of the process): before a key is typed, a console of `gh909-witness` (a
 * program that is ONLY in the folder of the stand-in) is asked for a line through the primitive on the daemon, and its
 * answer must land. The rows of the editor of the process are in `gh-console-909.test.ts`.
 */

const COLS = 100, ROWS = 30;
const NAME = "*gh*";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").replace(/^\s*\d+\s*│/, "").trimEnd());
/** The private folder this file makes under the temp folder of the run, by the prefix of its name. */
const PRIVATE_HOME = "c909-client-home-";
const PATH_BEFORE = process.env.PATH;

/** The stand-in named `gh`: the same file as the rows of the editor of the process (gh-console-909.test.ts). */
const STAND_IN = `#!/bin/sh
# A stand-in named gh (#909). It never reaches GitHub: it prints what its words ask and exits with the code they
# name. Every call is written to the file named by GH909_LOG: its arguments, one by line, then a line of two dashes.
if [ -n "\${GH909_LOG:-}" ]; then
  for a in "$@"; do printf '%s\\n' "$a" >> "$GH909_LOG"; done
  printf -- '--\\n' >> "$GH909_LOG"
fi
case "\${1:-}" in
  args) shift; for a in "$@"; do printf 'arg:%s\\n' "$a"; done ;;
  cwd) pwd -P ;;
  fail) printf 'gh: not found (HTTP 404)\\n' >&2; exit 1 ;;
  tree) sleep 60 & printf 'pid %s\\nchild %s\\n' "$$" "$!"; wait ;;
  *) for a in "$@"; do printf 'arg:%s\\n' "$a"; done ;;
esac
`;

/** The number after WORD at the start of a line of the stand-in (`pid 123`, `child 456`); NaN when the line is not of that shape. */
const numberAfter = (line: string | undefined, word: string): number => Number(new RegExp(`^${word} (\\d+)$`).exec(line ?? "")?.[1]);

/** Is the process of this pid alive? (Signal 0 reaches a process that is not yet reaped.) */
const alive = (pid: number): boolean => {
  try { process.kill(pid, 0); return true; } catch { return false; }
};
/**
 * Removes a private folder this file made — after READING its operand (docs/learnings.md: a removal never runs
 * on a path that was computed). The operand must be a folder under the temp folder of the run whose name begins
 * with PREFIX and goes on after it; anything else is kept and said, never removed.
 */
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}

describe("#909 — the GitHub console over gh from the keyboard, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";
  let command: (name: string, params: Record<string, unknown>) => Promise<unknown> = async () => "";

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    // the stand-in is FIRST on the PATH of the daemon (the process of this test) and of the client it starts
    mkdirSync(join(home, "bin"));
    writeFileSync(join(home, "bin", "gh"), STAND_IN, { mode: 0o755 });
    // the witness: the same file under a name no other folder has
    writeFileSync(join(home, "bin", "gh909-witness"), STAND_IN, { mode: 0o755 });
    process.env.GH909_LOG = join(home, "calls.log");
    process.env.PATH = `${join(home, "bin")}:${PATH_BEFORE}`;
    server = new TmaxServer(testSocketPath("gh-console-909"), true);
    await server.start();
  }, 180_000);

  afterEach(async () => {
    // the programs the rows started are ended by name (the manager of comint ends each by its own handle); a
    // program still running after that is said and fails the hook
    const running = async (): Promise<string> => JSON.stringify(await evalIn('(mapcar (lambda (n) (list n (comint-process-status n))) (comint-list))').catch((e) => `REFUSED: ${e}`));
    const started = await evalIn('(comint-list)').catch(() => []);
    for (const name of (Array.isArray(started) ? started : []) as string[]) await evalIn(`(comint-kill "${name}")`).catch(() => undefined);
    await tui?.stop(); tui = undefined;
    const deadline = Date.now() + 5_000;
    let left = await running();
    while (/running/.test(left) && Date.now() < deadline) { await sleep(50); left = await running(); }
    try {
      await (server as unknown as { shutdown?: () => Promise<void> } | undefined)?.shutdown?.();
      server = undefined;
      if (previousCwd) process.chdir(previousCwd);
    } finally {
      restoreClientEnv(envBefore.HOME, envBefore.autosave);
      if (envBefore.shell === undefined) delete process.env.SHELL; else process.env.SHELL = envBefore.shell;
      delete process.env.GH909_LOG;
      process.env.PATH = PATH_BEFORE;
      removePrivate(home, PRIVATE_HOME);
      home = undefined;
    }
    if (/running/.test(left)) throw new Error(`a program of a row is still running after its end: ${left}`);
  }, 180_000);

  /** What the prompt of M-x holds (null when no row of the prompt is on the screen at this instant): the text typed, without the counter of the list or its "No match". */
  const mxHolds = (): string | null => {
    const row = screenRows(tui!.frame()).find((r) => /^M-x\s/.test(r));
    if (row === undefined) return null;
    return row.replace(/\s+(\d+\/\d+|No match)\s*$/, "").replace(/^M-x\s*/, "");
  };
  /**
   * Types TEXT at the prompt of M-x and waits until the screen shows it there (the way of the rows of #908: under a
   * load a key takes seconds, and the screen shows the name letter by letter; a name that does not arrive is written
   * again, at most three times).
   */
  const typeAtMx = async (text: string): Promise<void> => {
    const start = Date.now();
    let written = 0;
    let lastChange = Date.now();
    let last = mxHolds();
    tui!.write(text);
    written += 1;
    for (;;) {
      await sleep(100);
      const held = mxHolds();
      if (held !== last) { last = held; lastChange = Date.now(); }
      if (held === text) return;
      const since = Date.now() - lastChange;
      if (held !== null && held !== "" && !text.startsWith(held)) throw new Error(`the prompt of M-x holds ${JSON.stringify(held)}, which ${JSON.stringify(text)} does not begin with`);
      if (held !== null && held !== "" && since > 60_000) throw new Error(`the prompt of M-x stopped changing at ${JSON.stringify(held)} for sixty seconds`);
      if (held === "" && since > 30_000) {
        if (written >= 3) throw new Error(`the prompt of M-x holds nothing thirty seconds after the name was written three times`);
        tui!.write(text);
        written += 1;
        lastChange = Date.now();
      }
      if (Date.now() - start > 170_000) throw new Error(`the prompt of M-x does not hold ${JSON.stringify(text)} after 170 seconds: it holds ${JSON.stringify(held)}`);
    }
  };
  /** The socket of the daemon of the test. */
  const sockPath = (): string => (server as unknown as { socketPath: string }).socketPath;
  /** Waits until PREDICATE holds of the lines of the buffer shown in the daemon; fails the row with what it holds when it never does. */
  const waitForBuffer = async (predicate: (lines: string[]) => boolean, what: string): Promise<string[]> => {
    const deadline = Date.now() + 90_000;
    for (;;) {
      const lines = (await evalIn("(buffer-lines)")) as string[];
      if (predicate(lines)) return lines;
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: the buffer holds ${JSON.stringify(lines)}; the status line says ${JSON.stringify(await evalIn("(editor-status)"))}`);
      await sleep(30);
    }
  };
  /**
   * The client is up and takes keys: the observer of the daemon, the real client in its pseudo-terminal. The setup
   * proves itself first: the stand-in is the gh of this PATH, and the bindings of the editor are loaded.
   */
  async function startClient(): Promise<void> {
    expect(process.env.PATH!.split(":")[0]).toBe(join(home!, "bin"));
    const observer = new RemoteEditor(sockPath());
    await observer.start();
    const send = (m: string, p: Record<string, unknown>): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(m, p);
    command = (name, params) => send("command", { command: name, ...params });
    /** What the eval of the daemon answers, as plain values: a list is a plain array on the wire, a hashmap a plain object. */
    const plain = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(plain);
      if (value instanceof Map) return Object.fromEntries([...value.entries()].map(([k, x]) => [k, plain(x)]));
      const v = value as { type?: string; value?: unknown } | null;
      if (!v || typeof v !== "object") return value;
      if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
      if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
      return v.value;
    };
    evalIn = async (code: string): Promise<unknown> => plain(await send("eval", { code }));
    // the daemon loads the bindings of the editor after it answers its first frames (SPEC-427): a key typed before
    // they are there is no command. The row proves its setup before it types.
    const bound = async (): Promise<unknown> => evalIn('(if (describe-function-data "editor-handle-space") t nil)');
    const ready = Date.now() + 90_000;
    while ((await bound()) !== true && Date.now() < ready) await sleep(100);
    expect(await bound()).toBe(true);
    // the witness of the stand-in (the way of gh-console-909.test.ts): where the door exists, the door of a console
    // reaches a program that is ONLY in the folder of the stand-in, or the row ends here, before any key is typed
    if ((await evalIn("(if (fboundp 'comint-console) t nil)")) === true) {
      process.env.GH909_LOG = join(home!, "witness.log");
      await evalIn(`(comint-console "gh909-witness" (list) "*gh909-witness*" "${home}")`);
      await evalIn('(comint-send "*gh909-witness*" "args door\\n")');
      const deadline = Date.now() + 15_000;
      let held: unknown = [];
      while (!(Array.isArray(held) && held.includes("arg:door")) && Date.now() < deadline) {
        await sleep(25);
        // the lines of the buffer that is not shown, read without moving the cursor or the view of the buffer shown
        held = await evalIn('(let ((shown (buffer-name))) (unwind-protect (progn (buffer-switch-silent "*gh909-witness*") (buffer-lines)) (buffer-switch-silent shown)))').catch(() => []);
      }
      await evalIn('(comint-kill "*gh909-witness*")');
      await evalIn('(buffer-kill "*gh909-witness*")');
      expect(held).toEqual(["arg:door", ""]);
      process.env.GH909_LOG = join(home!, "calls.log");
    }
    tui = startTuiInPty(sockPath(), home!, COLS, ROWS);
    await tui!.waitForFrame((f) => f.text.includes("--NORMAL--"), "the client up", tui!.mark(), 60_000);
    // the client attaches its key listener after its first frame: a pause ends before the first key
    await sleep(700);
  }
  /** `M-x NAME` by its keys: SPC ; opens the prompt of M-x, the name is typed there, Enter runs it. */
  const runMx = async (name: string): Promise<void> => {
    tui!.write(" ;");
    await tui!.waitForFrame((f) => /--M-X--/.test(f.text) && screenRows(f).some((row) => /^M-x\s+\d+\/\d+/.test(row)), "the prompt of M-x with its list drawn", tui!.mark(), 120_000);
    await typeAtMx(name);
    tui!.write("\r");
  };
  /**
   * `M-x gh` opens the console from the buffer that is current. The setup proves itself: the buffer is the console,
   * in its major mode, in the insert state, empty, the cursor on its input line.
   */
  async function openConsole(): Promise<void> {
    await startClient();
    await runMx("gh");
    await tui!.waitForFrame((f) => f.text.includes("--INSERT--") && f.text.includes("[comint]"), "the console in the insert state, in its major mode comint-mode", tui!.mark(), 60_000);
    expect(await evalIn("(buffer-current)")).toBe(NAME);
    expect(await evalIn("(major-mode-get)")).toBe("comint-mode");
    expect(await evalIn("(editor-mode)")).toBe("insert");
    expect(await evalIn("(buffer-lines)")).toEqual([""]);
    expect(await evalIn("(list (cursor-line) (cursor-column))")).toEqual([0, 0]);
  }
  /** Waits until a row of the screen of the client C is exactly TEXT; answers with the number of that row (the first row is 0). */
  const rowOf = async (text: string, what: string = `a row of the screen that is ${JSON.stringify(text)}`): Promise<number> => {
    const deadline = Date.now() + 90_000;
    for (;;) {
      const rows = screenRows(tui!.frame());
      const at = rows.findIndex((row) => row === text);
      if (at >= 0) return at;
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: no row of the screen is ${JSON.stringify(text)}; the screen:\n${rows.filter((r) => r).join("\n")}`);
      await sleep(30);
    }
  };
  /**
   * Waits until a row of the screen BEGINS with PREFIX and is the start of TEXT cut where the screen ends it (the
   * screen holds the first cells of a row: under the long private folder of the whole suite a path is cut at the edge
   * of the screen, and the whole of it is never a row — the lesson of #506 round 7, seen again in the suite of c1);
   * answers with the number of that row.
   */
  const rowOfStart = async (text: string, prefix: string, what: string): Promise<number> => {
    const deadline = Date.now() + 90_000;
    for (;;) {
      const rows = screenRows(tui!.frame());
      const at = rows.findIndex((row) => row.startsWith(prefix));
      if (at >= 0) {
        // the row is the start of TEXT as the screen cut it: nothing else
        expect(text.startsWith(rows[at]!)).toBe(true);
        return at;
      }
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: no row of the screen begins with ${JSON.stringify(prefix)}; the screen:\n${rows.filter((r) => r).join("\n")}`);
      await sleep(30);
    }
  };
  const rowsNow = (): string[] => screenRows(tui!.frame());
  /**
   * Waits until the cursor of the terminal of the client is at the row and the column given (the terminal counts from 1).
   * The client ends each frame it draws by moving the cursor of the terminal to the cursor of the editor: a frame is
   * whole when that place is read. The row is the line of the buffer and one; the column is the column of the buffer and
   * five (a gutter of four cells and the bar).
   */
  const cursorAt = async (at: { row: number; col: number }, what: string): Promise<void> => {
    const c = tui!;
    const mark = c.mark();
    const deadline = Date.now() + 15_000;
    for (;;) {
      if (c.outputSince(mark).length > 0 && JSON.stringify(c.cursor()) === JSON.stringify(at)) return;
      if (Date.now() > deadline) {
        const rows = screenRows(c.frame());
        throw new Error(`timed out waiting for ${what} (the cursor of the terminal on the row ${at.row}, at the column ${at.col}): the cursor of the terminal was last put at ${JSON.stringify(c.cursor())}; the mode line: ${rows.at(-1)}; the first rows: ${rows.slice(0, 8).map((r, i) => String(i + 1) + ":" + JSON.stringify(r)).join(" ")}`);
      }
      await sleep(20);
    }
  };

  test("C-2: through the real client: M-x gh, a line, Enter: the output of gh is on the screen under the line, and the cursor of the terminal is on the next input line", { timeout: 180_000 }, async () => {
    await openConsole();
    tui!.write("issue list --assignee @me");
    await tui!.waitForFrame((f) => screenRows(f).includes("issue list --assignee @me"), "the line typed on the screen", tui!.mark(), 60_000);
    expect(await evalIn("(editor-mode)")).toBe("insert");
    tui!.write("\r");
    const last = await rowOf("arg:@me", "the last line of the output of gh under the line");
    expect(rowsNow().slice(last - 4, last + 1)).toEqual(["issue list --assignee @me", "arg:issue", "arg:list", "arg:--assignee", "arg:@me"]);
    expect(await evalIn("(buffer-lines)")).toEqual(["issue list --assignee @me", "arg:issue", "arg:list", "arg:--assignee", "arg:@me", ""]);
    // the cursor is on the next input line: the row under the output, at its first column; the editor is in the insert state
    await cursorAt({ row: last + 2, col: 5 }, "the cursor on the next input line");
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([5, 0, "insert"]);
    expect(rowsNow().at(-1)).toContain("--INSERT--");
  });

  test("C-3: through the real client: the command runs in the folder of the file that was shown when M-x gh ran", { timeout: 180_000 }, async () => {
    // the file is opened by its keys BEFORE the console: the start of what was typed is what is read (under a long
    // private folder the end of the path is cut at the edge of the screen)
    const folder = join(home!, "repo");
    mkdirSync(folder);
    const file = join(folder, "notes.txt");
    writeFileSync(file, "one\ntwo\n");
    await startClient();
    tui!.write(`:e ${file}`);
    await tui!.waitForFrame((f) => f.text.includes(":e ") && f.text.includes(file.slice(0, 40)), "the command typed at the client", tui!.mark(), 60_000);
    tui!.write("\r");
    await tui!.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("two"), "the client on its file", tui!.mark(), 60_000);
    expect(await evalIn("(buffer-filename)")).toBe(file);
    // M-x gh from that buffer
    await runMx("gh");
    await tui!.waitForFrame((f) => f.text.includes("--INSERT--") && f.text.includes("[comint]"), "the console open from the buffer of the file", tui!.mark(), 60_000);
    expect(await evalIn("(buffer-current)")).toBe(NAME);
    tui!.write("cwd\r");
    const lines = await waitForBuffer((ls) => ls.length >= 3 && ls[0] === "cwd", "the answer of gh to cwd");
    expect(lines).toEqual(["cwd", realpathSync(folder), ""]);
    // the folder is on the screen as the screen holds it: its start (the screen cuts a long path at its edge)
    const shown = await rowOfStart(realpathSync(folder), realpathSync(folder).slice(0, 40), "the folder of the file on the screen");
    expect(shown).toBeGreaterThan(0);
  });

  test("C-4: through the real client: a line that fails shows its message and [exit 1] on the screen under the line", { timeout: 180_000 }, async () => {
    await openConsole();
    tui!.write("fail\r");
    await waitForBuffer((ls) => ls.length >= 3 && ls[1] === "gh: not found (HTTP 404)", "the message of the failing command");
    const message = await rowOf("gh: not found (HTTP 404)", "the message on the screen");
    const exitLine = await rowOf("[exit 1]", "the line of exit on the screen");
    expect(exitLine).toBe(message + 1);
    expect(await evalIn("(buffer-lines)")).toEqual(["fail", "gh: not found (HTTP 404)", "[exit 1]", ""]);
    await cursorAt({ row: exitLine + 2, col: 5 }, "the cursor on the input line under the line of exit");
  });

  test("C-7: through the real client: M-p puts the line before on the input line of the screen, and Enter sends it again", { timeout: 180_000 }, async () => {
    await openConsole();
    tui!.write("args one\r");
    await waitForBuffer((ls) => ls.length >= 3 && ls[1] === "arg:one", "the answer of gh");
    await rowOf("arg:one", "the output of gh");
    tui!.write("\x1bp");
    await tui!.waitForFrame((f) => screenRows(f).filter((r) => r === "args one").length === 2, "the line before at the input line on the screen", tui!.mark(), 60_000);
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([2, 8, "insert"]);
    tui!.write("\r");
    await waitForBuffer((ls) => ls.filter((l) => l === "arg:one").length === 2, "the answer to the line sent again");
    expect(await evalIn("(buffer-lines)")).toEqual(["args one", "arg:one", "args one", "arg:one", ""]);
    // the screen shows the two outputs under the two lines
    await tui!.waitForFrame((f) => screenRows(f).filter((r) => r === "arg:one").length === 2 && screenRows(f).filter((r) => r === "args one").length === 2, "the two answers on the screen", tui!.mark(), 60_000);
    await cursorAt({ row: 5, col: 5 }, "the cursor on the input line under the second answer");
    expect(await evalIn("(list (cursor-line) (cursor-column))")).toEqual([4, 0]);
  });

  test("C-9: through the real client: the console closed by the command kill-buffer of the protocol while a command runs: the command and the process it started are ended", { timeout: 180_000 }, async () => {
    await openConsole();
    tui!.write("tree\r");
    const lines = await waitForBuffer((ls) => ls.length >= 4 && /^child \d+$/.test(ls[2] ?? ""), "the two lines of the stand-in: its pid and the pid of its child");
    const own = numberAfter(lines[1], "pid");
    const child = numberAfter(lines[2], "child");
    expect(Number.isInteger(own) && Number.isInteger(child)).toBe(true);
    expect(alive(own) && alive(child)).toBe(true);
    expect(await command("kill-buffer", { bufferName: NAME })).toEqual({ success: true, killed: NAME });
    const deadline = Date.now() + 10_000;
    while ((alive(own) || alive(child)) && Date.now() < deadline) await sleep(25);
    expect(alive(own)).toBe(false);
    expect(alive(child)).toBe(false);
    expect(await evalIn("(comint-list)")).toEqual([]);
  });
});
