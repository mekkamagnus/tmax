import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * @file comint-prompt-client-908.test.ts
 * @description #908 — a buffer of comint used from the keyboard, through the REAL client: the daemon of the test's own
 * process on a private socket, the real terminal client in a pseudo-terminal, a private HOME made BEFORE the editor.
 * `M-x run-python` is typed at the prompt of M-x, the input is typed, `Enter` is pressed, and the answer of Python is read
 * from the SCREEN. The rows of the editor of the process are in `comint-prompt-908.test.ts`.
 *
 * NOTHING is set by an eval: every step is a key written to the terminal of the client. The eval reads the daemon (the
 * lines of the buffer, the cursor, the state) to name what the screen shows.
 */

const COLS = 100, ROWS = 30;
const PYTHON = Bun.which("python3");
const NODE = Bun.which("node");
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").replace(/^\s*\d+\s*│/, "").trimEnd());
/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "c908-client-home-";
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

// #523 (round 3, finding 7): the two rows of SPEC-523 below start Node alone. The block is skipped where neither program is
// installed, and each row that needs Python says so.
describe.skipIf(!PYTHON && !NODE)("#908 — a buffer of comint from the keyboard, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  /** The second client of the row of two clients, stopped with the first. */
  let other: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("comint-prompt-908"), true);
    await server.start();
  }, 180_000);

  afterEach(async () => {
    // the programs the rows started are ended by name (the manager of comint ends each by its own handle); a
    // program still running after that is said and fails the hook
    const running = async (): Promise<string> => JSON.stringify(await evalIn('(mapcar (lambda (n) (list n (comint-process-status n))) (comint-list))').catch((e) => `REFUSED: ${e}`));
    const started = await evalIn('(comint-list)').catch(() => []);
    for (const name of (Array.isArray(started) ? started : []) as string[]) await evalIn(`(comint-kill "${name}")`).catch(() => undefined);
    await tui?.stop(); tui = undefined;
    await other?.stop(); other = undefined;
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
      removePrivate(home, PRIVATE_HOME);
      home = undefined;
    }
    if (/running/.test(left)) throw new Error(`a program of a row is still running after its end: ${left}`);
  }, 180_000);

  /** What the prompt of M-x holds (null when no row of the prompt is on the screen at this instant): the text typed, without the counter of the list or its "No match" (or a text no name begins with when there is no prompt). */
  const mxHolds = (): string | null => {
    const row = screenRows(tui!.frame()).find((r) => /^M-x\s/.test(r));
    if (row === undefined) return null;
    return row.replace(/\s+(\d+\/\d+|No match)\s*$/, "").replace(/^M-x\s*/, "");
  };
  /**
   * Types TEXT at the prompt of M-x and waits until the screen shows it there. The name is written once and the prompt
   * is read until it holds the name: under the load of the full unit suite a key takes seconds, and the screen shows the
   * name letter by letter. When the prompt still holds nothing thirty seconds after the writing, the keys were lost
   * (three rows of eight in the suite waited thirty seconds for a name that never came: c1-chain-suite.log): the name
   * is written again, at most three times. A prompt that stops changing for forty-five seconds, or that holds something
   * the name does not begin with, is refused.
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
      // null: no row of the prompt is on the screen at this instant (a frame is being drawn): nothing is decided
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
  /** The daemon is read through an observer, the bindings of the editor are loaded, and the client is up in the normal state and takes keys. The setup proves itself. */
  async function openClient(): Promise<PtyTuiClient> {
    const observer = new RemoteEditor(sockPath());
    await observer.start();
    const send = (m: string, p: Record<string, unknown>): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(m, p);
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
    tui = startTuiInPty(sockPath(), home!, COLS, ROWS);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--"), "the client up", tui.mark(), 60_000);
    // the client attaches its key listener after its first frame: a pause ends before the first key (the witness
    // keys of the helper move on line 1, which here holds a comment of *scratch*, and need the bindings too)
    await sleep(700);
    return tui;
  }
  /** The client is up and takes keys; `M-x run-python` is typed at the prompt of M-x and Enter opens the REPL of Python (#523: another starter, its buffer and the line of its banner can be named: `run-node`). The setup proves itself. */
  async function openPython(command: string = "run-python", buffer: string = "*python-repl*", banner: (line: string) => boolean = (line) => line.includes("copyright"), prompt: string = ">>> "): Promise<void> {
    tui = await openClient();
    // M-x is SPC ; in every buffer
    tui.write(" ;");
    await tui.waitForFrame((f) => /--M-X--/.test(f.text) && screenRows(f).some((row) => /^M-x\s+\d+\/\d+/.test(row)), "the prompt of M-x with its list drawn", tui.mark(), 120_000);
    await typeAtMx(command);
    tui.write("\r");
    await waitForBuffer((lines) => lines.some(banner), `the banner of ${command}`);
    // the first prompt of the program is a line of the transcript above the input (SPEC-523, piece 2), and comes a short pause after
    // the banner: it is awaited, as a person waits for the prompt before typing — an input sent before it is shown stands above it
    await waitForBuffer((lines) => lines.at(-2) === prompt && lines.at(-1) === "", `the first prompt of ${command} above the input line`);
    // the mode line writes the major mode without its suffix: [comint]
    await tui.waitForFrame((f) => f.text.includes("--INSERT--") && f.text.includes("[comint]"), "the buffer of Python in the insert state, in its major mode", tui.mark(), 60_000);
    // the row proves its own setup: the buffer is that of the program, in its major mode, in the insert state, the cursor on the input line
    expect(await evalIn("(buffer-current)")).toBe(buffer);
    expect(await evalIn("(major-mode-get)")).toBe("comint-mode");
    expect(await evalIn("(editor-mode)")).toBe("insert");
    await waitForBuffer((lines) => lines.length >= 3, "three lines: the banner and the input line");
    const cursor = (await evalIn("(list (cursor-line) (cursor-column))")) as number[];
    expect(cursor[0]).toBe(((await evalIn("(buffer-line-count)")) as number) - 1);
    expect(cursor[1]).toBe(0);
  }
  /** Waits until PREDICATE holds of the lines of the buffer of Python; fails the row with what it holds when it never does. */
  const waitForBuffer = async (predicate: (lines: string[]) => boolean, what: string): Promise<string[]> => {
    const deadline = Date.now() + 90_000;
    for (;;) {
      const lines = (await evalIn("(buffer-lines)")) as string[];
      if (predicate(lines)) return lines;
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: the buffer holds ${JSON.stringify(lines)}; the status line says ${JSON.stringify(await evalIn("(editor-status)"))}`);
      await sleep(30);
    }
  };
  /** Types INPUT at the input line and presses Enter in the same write (no pause of the typing arms the completion); answers with the lines of the buffer once the program wrote what answers it. */
  const sendByKeys = async (input: string): Promise<string[]> => {
    tui!.write(`${input}\r`);
    // the prompt of Python is a line of the transcript above the input (SPEC-523, piece 2): the buffer holds four lines
    // before anything is sent, so what is read is the input itself, become a line of the transcript
    return waitForBuffer((lines) => lines.slice(0, -1).includes(input) && lines[lines.length - 1] === "", "the input sent and an input line under it");
  };
  /** How many lines of the buffer are the prompt of Python (`>>> `): the prompt under an answer comes a short pause after the answer. */
  const prompts = (lines: string[]): number => lines.filter((l) => l === ">>> ").length;
  /** Waits until a row of the screen of the client C is exactly TEXT; answers with the number of that row (the first row is 0). */
  const rowOf = async (text: string, what: string = `a row of the screen that is ${JSON.stringify(text)}`, c: PtyTuiClient = tui!): Promise<number> => {
    const deadline = Date.now() + 90_000;
    for (;;) {
      const rows = screenRows(c.frame());
      const at = rows.findIndex((row) => row === text);
      if (at >= 0) return at;
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: no row of the screen is ${JSON.stringify(text)}; the screen:\n${rows.filter((r) => r).join("\n")}`);
      await sleep(30);
    }
  };
  const rowsNow = (c: PtyTuiClient = tui!): string[] => screenRows(c.frame());
  /**
   * Waits until the cursor of the terminal of the client C is at the row and the column given (the terminal counts from 1).
   * The client ends each frame it draws by moving the cursor of the terminal to the cursor of the editor: a frame is
   * whole when that place is read. The row is the line of the buffer and one; the column is the column of the buffer and
   * five (a gutter of four cells and the bar).
   */
  const cursorAt = async (c: PtyTuiClient, at: { row: number; col: number }, what: string): Promise<void> => {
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

  test.skipIf(!PYTHON)("C-8: M-x run-python, 1+1, Enter: 2 is on the screen under the input, and the cursor is on the next input line", { timeout: 180_000 }, async () => {
    await openPython();
    tui!.write("1+1");
    await tui!.waitForFrame((f) => screenRows(f).includes("1+1"), "the input typed on the screen", tui!.mark(), 60_000);
    expect(await evalIn("(editor-mode)")).toBe("insert");
    tui!.write("\r");
    const line = await rowOf("2", "the answer of Python under the input");
    const answer = await rowOf("1+1", "the input sent, a line of the transcript");
    expect(line).toBe(answer + 1);
    // the prompt is on a line of its own above the first input and under the answer (SPEC-523, piece 2)
    expect(await waitForBuffer((ls) => prompts(ls) === 2, "the prompt under the answer")).toEqual([expect.stringContaining("Python 3."), expect.stringContaining("Type \"help\""), ">>> ", "1+1", "2", ">>> ", ""]);
    // the cursor is on the next input line: under the prompt under the answer, at its first column; the editor is in the insert state
    await cursorAt(tui!, { row: line + 3, col: 5 }, "the cursor on the next input line");
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([6, 0, "insert"]);
    expect(rowsNow().at(-1)).toContain("--INSERT--");
  });

  test.skipIf(!PYTHON)("C-3: through the real client, a cursor of the window on the transcript stays there when a line arrives", { timeout: 180_000 }, async () => {
    await openPython();
    // the program answers this input three seconds after it was sent
    tui!.write("import time; time.sleep(3); print(40+2)\r");
    await waitForBuffer((lines) => lines.length >= 5 && lines[3] === "import time; time.sleep(3); print(40+2)", "the input sent");
    tui!.write("\x1b");
    await tui!.waitForFrame((f) => f.text.includes("--NORMAL--"), "the normal state", tui!.mark(), 60_000);
    // from the input line, the fifth line (the prompt is on the line before it): k three times
    tui!.write("kkk");
    await tui!.waitForFrame((f) => f.text.includes("L2 C1"), "the cursor of the window on the second line, in the normal state", tui!.mark(), 60_000);
    expect(await evalIn("(list (cursor-line) (cursor-column))")).toEqual([1, 0]);
    await rowOf("42", "the answer of Python under the input");
    // the frame that shows the answer ends with the cursor of the terminal where it was
    await tui!.waitForFrame((f) => screenRows(f).includes("42"), "the frame of the answer whole", tui!.mark(), 60_000);
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([1, 0, "normal"]);
  });

  test.skipIf(!PYTHON)("C-3: through the real client, a draft on the input line when a line arrives: the line goes above the draft, and the cursor of the window keeps its column", { timeout: 180_000 }, async () => {
    await openPython();
    // the program answers this input six seconds after it was sent: the draft is typed before the answer
    tui!.write("import time; time.sleep(6); print(40+2)\r");
    await waitForBuffer((lines) => lines.length >= 5 && lines[3] === "import time; time.sleep(6); print(40+2)", "the input sent");
    tui!.write("dra");
    // the input line is the fifth line of the buffer, on the fifth row of the terminal (the prompt is on the line before
    // it); the gutter is four cells and a bar, so three letters end on the eighth column
    await cursorAt(tui!, { row: 5, col: 8 }, "the cursor after the draft on the input line");
    // the row proves its setup: the answer has not come yet
    expect(((await evalIn("(buffer-lines)")) as string[]).includes("42")).toBe(false);
    // the answer and the prompt under it go in above the draft, which stays the input line
    const lines = await waitForBuffer((ls) => ls.includes("42") && prompts(ls) === 2 && ls[ls.length - 1] === "dra", "the answer of Python above the draft");
    // the frame of the answer is whole when the answer, the prompt under it and the draft under the prompt are on the screen
    let answer = -1;
    await tui!.waitForFrame((f) => { const rows = screenRows(f); const draft = rows.indexOf("dra"); answer = draft - 2; return draft >= 2 && rows[draft - 2] === "42" && rows[draft - 1] === ">>>"; }, "the answer, the prompt under it and the draft on the screen", tui!.mark(), 60_000);
    expect(lines.slice(-3)).toEqual(["42", ">>> ", "dra"]);
    await cursorAt(tui!, { row: answer + 3, col: 8 }, "the cursor after the two lines that went in above the draft");
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([6, 3, "insert"]);
  });

  // RETITLED by piece 2 of SPEC-523 (#958): the row said "the input line stays on the screen, the cursor on it", and passed by the
  // coordinates of the cursor of the terminal alone. Measured on main and with the piece: the last row of the window of a client is the
  // row of its message (#449), a buffer of comint always shows one, and the line of the cursor is under it once the transcript is longer
  // than the window — the screen ends with the prompt, then the status line. The row pins what is on the screen and where the cursor of
  // the terminal is put; the input line on the screen is the row that #958 asks for.
  test.skipIf(!PYTHON)("C-3: through the real client, an answer longer than the window: the end of the answer and the prompt under it are on the screen with no empty row before them, and the cursor of the terminal is on the row under the prompt (the row of the input line: #958 says why it is not a row of the screen)", { timeout: 180_000 }, async () => {
    await openPython();
    // the program writes sixty lines at once
    // no quote and no backslash in what is typed: a quote typed meets the electric pair of the insert state
    tui!.write("print(*range(60), sep=chr(10))\r");
    // under the input: the sixty lines, the prompt, the input line
    const lines = await waitForBuffer((ls) => ls.length >= 66 && ls[63] === "59" && ls[64] === ">>> " && ls[65] === "", "the sixty lines of the answer, the prompt and the input line under them");
    expect(lines.slice(4, 64)).toEqual(Array.from({ length: 60 }, (_, i) => String(i)));
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([65, 0, "insert"]);
    // the frame is whole when the end of the answer and the prompt under it are on the screen; no empty row stands before them
    let endRow = -1;
    await tui!.waitForFrame((f) => { const rows = screenRows(f); endRow = rows.indexOf("59"); return endRow >= 0 && rows[endRow + 1] === ">>>"; }, "the end of the answer and the prompt under it on the screen", tui!.mark(), 60_000);
    expect(rowsNow().slice(0, endRow + 2).filter((r) => r === "").length).toBe(0);
    // the cursor of the terminal: one row under the prompt, where the input line is. The row is NOT pinned (round 1, finding 7): what
    // is drawn on it is the affair of #958, and a row of #908 must not go red when #958 lands
    await cursorAt(tui!, { row: endRow + 3, col: 5 }, "the cursor of the terminal on the row under the prompt");
  });

  test.skipIf(!PYTHON)("C-9: with two clients, a line that arrives in the buffer of the program moves the cursor of the window that shows it and no other", { timeout: 180_000 }, async () => {
    // the file the second client shows
    const file = join(home!, "other-908.txt");
    writeFileSync(file, "one\ntwo\nthree\nfour\nfive\nsix\n");
    await openPython();
    const a = tui!;
    // a second client of the same daemon starts from what the editor shows, in the state of the editor too (a new
    // frame takes the state of the editor): it goes to the normal state by Escape, opens another file by its keys,
    // and puts its cursor on its fifth line — under the line of the buffer of the program that the lines go in from,
    // so that a door that forgot the buffer would move it
    const b = other = startTuiInPty(sockPath(), home!, COLS, ROWS);
    await b.waitForFrame((f) => /--\S+--/.test(f.text), "the second client up", b.mark(), 60_000);
    await sleep(700);
    b.write("\x1b");
    await b.waitForFrame((f) => f.text.includes("--NORMAL--"), "the second client in the normal state", b.mark(), 60_000);
    // the screen holds the first hundred cells of the command line: under a private folder as long as the one of the
    // whole suite the end of the name is cut, so the start of what was typed is what is read
    b.write(`:e ${file}`);
    await b.waitForFrame((f) => f.text.includes(":e ") && f.text.includes(file.slice(0, 40)), "the command typed at the second client", b.mark(), 60_000);
    b.write("\r");
    await b.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("three"), "the second client on its file", b.mark(), 60_000);
    b.write("jjjj");
    await b.waitForFrame((f) => f.text.includes("L5 C1"), "the cursor of the second client on line 5", b.mark(), 60_000);
    await cursorAt(b, { row: 5, col: 5 }, "the cursor of the second window on its fifth line");
    const cursorOfB = b.cursor();
    // the program answers three seconds later; the window that shows the buffer of the program has its cursor on its input line
    a.write("import time; time.sleep(3); print(40+2)\r");
    await a.waitForFrame((f) => screenRows(f).includes("import time; time.sleep(3); print(40+2)"), "the input sent", a.mark(), 60_000);
    await cursorAt(a, { row: 5, col: 5 }, "the cursor of the first window on its input line");
    const cursorOfA = a.cursor();
    await rowOf("42", "the answer of Python under the input", a);
    // the answer and the prompt under it went in above the input: the cursor of that window is two rows lower, the same column
    await cursorAt(a, { row: cursorOfA.row + 2, col: cursorOfA.col }, "the cursor of the first window under the lines that went in");
    expect(prompts((await evalIn("(buffer-lines)")) as string[])).toBe(2);
    // the other window is where it was
    expect(b.cursor()).toEqual(cursorOfB);
    expect(rowsNow(b).at(-1)).toContain("other-908.txt");
    expect(rowsNow(b).some((row) => row === "42")).toBe(false);
  });

  test.skipIf(!PYTHON)("C-8: M-p puts the input before on the input line of the screen, and Enter sends it again", { timeout: 180_000 }, async () => {
    await openPython();
    await sendByKeys("1+1");
    await rowOf("2", "the answer of Python");
    await waitForBuffer((ls) => prompts(ls) === 2, "the prompt under the answer");
    // the recall: the input sent stays on the screen as a line of the transcript, and the input line holds its copy
    tui!.write("\x1bp");
    await tui!.waitForFrame((f) => screenRows(f).filter((r) => r === "1+1").length === 2, "the input before at the input line on the screen", tui!.mark(), 60_000);
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([6, 3, "insert"]);
    tui!.write("\r");
    await waitForBuffer((lines) => lines.filter((l) => l === "2").length === 2, "a second answer of Python");
    // the screen shows the two answers under the two inputs, a prompt under each
    await tui!.waitForFrame((f) => screenRows(f).filter((r) => r === "2").length === 2 && screenRows(f).filter((r) => r === "1+1").length === 2, "the two answers on the screen", tui!.mark(), 60_000);
    // the input line: under the second answer and the prompt under it
    await cursorAt(tui!, { row: 10, col: 5 }, "the cursor on the input line under the second answer");
    expect(await evalIn("(list (cursor-line) (cursor-column))")).toEqual([9, 0]);
  });

  test.skipIf(!PYTHON)("C-5: C-c C-c in the insert state interrupts the program: KeyboardInterrupt is on the screen, and the cursor is on the input line", { timeout: 180_000 }, async () => {
    await openPython();
    tui!.write("import time; time.sleep(30)\r");
    await waitForBuffer((lines) => lines.length >= 5 && lines[3] === "import time; time.sleep(30)", "the input sent");
    await sleep(500);
    tui!.write("\x03");
    // the first C-c is a prefix: the frame that follows it ends before the second is written
    await tui!.waitForFrame(() => true, "the first C-c taken", tui!.mark(), 60_000);
    tui!.write("\x03");
    await rowOf("KeyboardInterrupt", "the interrupt of Python on the screen");
    const lines = (await evalIn("(buffer-lines)")) as string[];
    expect(lines.filter((l) => l === "KeyboardInterrupt")).toHaveLength(1);
    expect(await evalIn("(comint-process-status (buffer-current))")).toBe("running");
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([lines.length - 1, 0, "insert"]);
  });

  test.skipIf(!PYTHON)("C-6: in the normal state Enter copies a line of the transcript to the input line on the screen, and Enter again sends it", { timeout: 180_000 }, async () => {
    await openPython();
    await sendByKeys("6*7");
    await rowOf("42", "the answer of Python");
    await waitForBuffer((ls) => prompts(ls) === 2, "the prompt under the answer");
    tui!.write("\x1b");
    await tui!.waitForFrame((f) => f.text.includes("--NORMAL--"), "the normal state", tui!.mark(), 60_000);
    // the cursor is on the input line (the seventh line: two of the banner, a prompt, the input, the answer, a prompt): k three
    // times puts it on the input sent, the fourth line of the buffer
    tui!.write("kkk");
    await tui!.waitForFrame((f) => f.text.includes("L4 C1"), "the cursor on the input sent, in the normal state", tui!.mark(), 60_000);
    expect(await evalIn("(cursor-line)")).toBe(3);
    tui!.write("\r");
    // the copy on the screen: the input line holds the line of the transcript, and no second answer (nothing was sent)
    await tui!.waitForFrame((f) => screenRows(f).filter((r) => r === "6*7").length === 2 && screenRows(f).filter((r) => r === "42").length === 1, "the copy at the input line on the screen", tui!.mark(), 60_000);
    expect(await evalIn("(buffer-lines)")).toEqual([expect.stringContaining("Python 3."), expect.stringContaining("Type \"help\""), ">>> ", "6*7", "42", ">>> ", "6*7"]);
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([6, 2, "normal"]);
    tui!.write("\r");
    await waitForBuffer((lines) => lines.filter((l) => l === "42").length === 2, "the answer to the copied input");
    // the screen shows the copy under the prompt under the first answer, and the second answer under the copy
    await tui!.waitForFrame((f) => screenRows(f).filter((r) => r === "42").length === 2 && screenRows(f).filter((r) => r === "6*7").length === 2, "the second answer on the screen", tui!.mark(), 60_000);
    await waitForBuffer((ls) => prompts(ls) === 3, "the prompt under the second answer");
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([9, 0, "normal"]);
  });

  // The empty line that Enter sends on an empty input line (the rows of the editor of the process are in
  // comint-empty-line-948.test.ts): a block of Python typed key by key at the client runs after it.
  test.skipIf(!PYTHON)("C-9 (#948): a block of Python typed as a user types it runs after Enter on the empty input line: for i in range(3):, Enter, a line indented, Enter, Enter, and 0, 1 and 2 are on the screen under the block, the empty line between them, the cursor of the terminal on the input line under them", { timeout: 180_000 }, async () => {
    await openPython();
    // each line and its Enter go in one write: a pause in the typing arms the completion
    tui!.write("for i in range(3):\r");
    // the prompts of Python are lines of the transcript above the input (SPEC-523, piece 2): the prompt of a block (`... `)
    // is awaited before the next line is typed, so that the lines stand always in the same order
    await waitForBuffer((lines) => lines.length >= 6 && lines[3] === "for i in range(3):" && lines[4] === "... " && lines[5] === "", "the first line of the block sent and the prompt of the block under it");
    tui!.write("    print(i)\r");
    await waitForBuffer((lines) => lines.length >= 8 && lines[5] === "    print(i)" && lines[6] === "... " && lines[7] === "", "the line indented sent and the prompt of the block under it");
    // the row proves its setup: the block waits for a line with nothing on it, the input line is empty, and the cursor of the terminal is on it
    expect((await evalIn("(buffer-lines)"))).toEqual([expect.stringContaining("Python 3."), expect.stringContaining("Type \"help\""), ">>> ", "for i in range(3):", "... ", "    print(i)", "... ", ""]);
    await cursorAt(tui!, { row: 8, col: 5 }, "the cursor of the terminal on the empty input line");
    tui!.write("\r");
    // the block runs, and the prompt of Python comes under its answer
    const lines = await waitForBuffer((ls) => ls.filter((l) => ["0", "1", "2"].includes(l)).length === 3 && prompts(ls) === 2, "the block run by Python and the prompt under it");
    expect(lines.slice(2)).toEqual([">>> ", "for i in range(3):", "... ", "    print(i)", "... ", "", "0", "1", "2", ">>> ", ""]);
    // the screen shows the answer under the block, the empty line that was sent between them
    const zero = await rowOf("0", "the first line of the answer of Python on the screen");
    expect(rowsNow().slice(zero - 6, zero + 3)).toEqual([">>>", "for i in range(3):", "...", "    print(i)", "...", "", "0", "1", "2"]);
    // the cursor of the terminal is on the input line under the answer and the prompt under it, at its first column
    await cursorAt(tui!, { row: zero + 5, col: 5 }, "the cursor on the input line under the answer");
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([12, 0, "insert"]);
  });

  // The REPL of Node and the end of its input from the keyboard (the rows of the editor of the process are in
  // comint-repl-523.test.ts): run-node is a REPL, and C-d ends its input.
  test.skipIf(!NODE)("C-7 (#523): M-x run-node, 1+1, Enter: 2 is on the screen under the input; C-d on the empty input line ends the REPL: the status line of the screen says that the end was sent and the program is exited:0; 2+2, Enter: nothing is sent and the text stays on the input line of the screen", { timeout: 180_000 }, async () => {
    await openPython("run-node", "*node-repl*", (line) => line.includes(".help"), "> ");
    // the prompt of Node (`> `) is on a line of its own above the input (SPEC-523, piece 2); the banner is what stands above it
    const opened = await waitForBuffer((ls) => ls.at(-2) === "> " && ls.at(-1) === "", "the prompt of Node above the input");
    const banner = opened.length - 2;
    expect(banner).toBeGreaterThan(0);
    // the line and its Enter go in one write: a pause in the typing arms the completion
    tui!.write("1+1\r");
    // Node writes the result of an expression after a prefix on a pipe (`> 2` on v24)
    const answered = await waitForBuffer((lines) => lines.slice(banner, -1).some((l) => /^(> )?2$/.test(l)) && lines.filter((l) => l === "> ").length >= 2, "the answer of Node to 1+1 and its prompt under it");
    expect(answered.slice(banner)).toEqual(["> ", "1+1", expect.stringMatching(/^(> )?2$/), "> ", ""]);
    const two = await rowOf(answered[banner + 2]!, "the answer of Node on the screen");
    expect(rowsNow().slice(two - 2, two + 1)).toEqual([">", "1+1", answered[banner + 2]!]);
    // the cursor of the terminal is on the empty input line under the prompt under the answer, at its first column
    await cursorAt(tui!, { row: two + 3, col: 5 }, "the cursor on the input line under the answer");
    tui!.write("\x04"); // C-d
    await tui!.waitForFrame((f) => screenRows(f).some((row) => row.includes("The end of the input is sent to the program of this buffer")), "the status line of the screen saying that the end was sent", tui!.mark(), 60_000);
    const deadline = Date.now() + 60_000;
    while ((await evalIn("(comint-process-status (buffer-name))")) !== "exited:0" && Date.now() < deadline) await sleep(30);
    expect(await evalIn("(comint-process-status (buffer-name))")).toBe("exited:0");
    tui!.write("2+2\r");
    await tui!.waitForFrame((f) => screenRows(f).some((row) => row.includes("2+2")) && screenRows(f).some((row) => row.includes("nothing was sent")), "the text kept on the input line of the screen and the status line saying that nothing was sent", tui!.mark(), 60_000);
    const lines = (await evalIn("(buffer-lines)")) as string[];
    // nothing was sent: the text is the input line still, under a line that is not its answer
    expect(lines[lines.length - 1]).toBe("2+2");
    expect(lines.some((l) => /^(> )?4$/.test(l))).toBe(false);
  });

  // comint-eof is a command of M-x (SPEC-523, piece 1, round 2, finding 1): typed at the prompt of M-x, it sends the end of
  // the input (the rows of the editor of the process are in comint-repl-523.test.ts).
  test.skipIf(!NODE)("C-7 (#523, round 2): M-x comint-eof is typed at the prompt of M-x on the empty input line of the REPL of Node: the prompt takes the name, the program is exited:0, and the status line of the screen says that the end was sent", { timeout: 180_000 }, async () => {
    await openPython("run-node", "*node-repl*", (line) => line.includes(".help"), "> ");
    expect(await evalIn("(comint-process-status (buffer-name))")).toBe("running");
    // M-x is SPC ; in the normal state (in the insert state of a buffer of comint the space bar types a space: the
    // first run of this row typed ` ;` on the input line and waited for a prompt that never opened)
    tui!.write("\x1b");
    await tui!.waitForFrame((f) => f.text.includes("--NORMAL--"), "the normal state", tui!.mark(), 60_000);
    tui!.write(" ;");
    await tui!.waitForFrame((f) => /--M-X--/.test(f.text) && screenRows(f).some((row) => /^M-x\s+\d+\/\d+/.test(row)), "the prompt of M-x with its list drawn", tui!.mark(), 120_000);
    await typeAtMx("comint-eof");
    tui!.write("\r");
    await tui!.waitForFrame((f) => screenRows(f).some((row) => row.includes("The end of the input is sent to the program of this buffer")), "the status line of the screen saying that the end was sent", tui!.mark(), 60_000);
    const deadline = Date.now() + 60_000;
    while ((await evalIn("(comint-process-status (buffer-name))")) !== "exited:0" && Date.now() < deadline) await sleep(30);
    expect(await evalIn("(comint-process-status (buffer-name))")).toBe("exited:0");
    // the buffer shown is still that of the REPL: the command ran where the prompt was opened
    expect(await evalIn("(buffer-current)")).toBe("*node-repl*");
  });

  // The prompt of Python is shown when Python writes it (SPEC-523, piece 2: the rows of the editor of the process are in
  // comint-prompt-525.test.ts). The rows of the screen are trimmed of their blanks by screenRows: the prompt is the row `>>>`.
  test.skipIf(!PYTHON)("C-12 (#525): M-x run-python: the prompt >>> is on the screen on a row of its own under the banner, the cursor of the terminal on the input row under it; 1+1, Enter: 2 is on the screen under the input and >>> again under the 2, the cursor of the terminal on the input row under it", { timeout: 180_000 }, async () => {
    await openPython();
    const promptRow = await rowOf(">>>", "the prompt of Python on the screen, on a row of its own");
    expect(rowsNow().slice(promptRow - 2, promptRow)).toEqual([expect.stringContaining("Python 3."), expect.stringContaining("Type \"help\"")]);
    expect(await evalIn("(buffer-lines)")).toEqual([expect.stringContaining("Python 3."), expect.stringContaining("Type \"help\""), ">>> ", ""]);
    await cursorAt(tui!, { row: promptRow + 2, col: 5 }, "the cursor of the terminal on the input row under the prompt");
    tui!.write("1+1\r");
    const answered = await waitForBuffer((ls) => ls.filter((l) => l === ">>> ").length >= 2 && ls.includes("2"), "the answer of Python and the prompt under it");
    expect(answered).toEqual([expect.stringContaining("Python 3."), expect.stringContaining("Type \"help\""), ">>> ", "1+1", "2", ">>> ", ""]);
    // the frame of the answer is whole when the prompt under the 2 is on the screen too: it is drawn a pause after the answer, and
    // a read at the first frame of the 2 saw the input row under it (p2-final-green-8.log, under a load)
    let two = -1;
    await tui!.waitForFrame((f) => { const rows = screenRows(f); two = rows.indexOf("2"); return two >= 2 && rows[two - 2] === ">>>" && rows[two - 1] === "1+1" && rows[two + 1] === ">>>"; }, "the answer of Python and the prompt under it on the screen", tui!.mark(), 60_000);
    expect(rowsNow().slice(two - 2, two + 2)).toEqual([">>>", "1+1", "2", ">>>"]);
    // the input row is under the prompt under the answer
    await cursorAt(tui!, { row: two + 3, col: 5 }, "the cursor of the terminal on the input row under the prompt");
  });

  /**
   * Opens the prompt of eval (M-:, `eval-expression`) in the normal state, types the FORM there and waits until the row of the
   * prompt holds it. The form is written once and the row is read until it holds the form: under a load a key takes seconds. When
   * the row holds nothing thirty seconds after the writing, the keys were lost (as `typeAtMx` reads it) and the form is written
   * again, at most three times. Nothing is pressed: the caller writes `Enter`.
   */
  const typeAtEval = async (form: string): Promise<void> => {
    tui!.write("\x1b:");
    await tui!.waitForFrame((f) => /--M-X--/.test(f.text) && screenRows(f).some((row) => /^Eval:\s/.test(row)), "the prompt of eval", tui!.mark(), 120_000);
    const heldNow = (): string | null => screenRows(tui!.frame()).find((r) => /^Eval:\s/.test(r))?.replace(/\s+(\d+\/\d+|No match)\s*$/, "").replace(/^Eval:\s*/, "") ?? null;
    const start = Date.now();
    let written = 0;
    tui!.write(form);
    written += 1;
    for (;;) {
      await sleep(100);
      const held = heldNow();
      if (held === form) return;
      if (held !== null && held !== "" && !form.startsWith(held)) throw new Error(`the prompt of eval holds ${JSON.stringify(held)}, which ${JSON.stringify(form)} does not begin with`);
      if (held === "" && Date.now() - start > 30_000 * written) {
        if (written >= 3) throw new Error(`the prompt of eval holds nothing thirty seconds after the form was written three times`);
        tui!.write(form);
        written += 1;
      }
      if (Date.now() - start > 170_000) throw new Error(`the prompt of eval does not hold ${JSON.stringify(form)} after 170 seconds: it holds ${JSON.stringify(held)}`);
    }
  };

  // Two files with one name in two folders get two buffers (SPEC-523, piece 3; the rows of the editor of the process are in
  // comint-buffer-name-528.test.ts). A file is given to run-node by a form at M-: (the prompt of M-x asks for no file). The
  // files are under the private HOME, so the path typed is short: `~/a/x.js` is nine cells on a row of a hundred.
  test.skipIf(!NODE)("C-25 (#528): M-:, the form (run-node \"~/a/x.js\"), Enter: the screen holds started a/x.js and its mode line shows *node:x.js*; Escape, M-:, the form (run-node \"~/b/x.js\"), Enter: the screen holds started b/x.js alone and its mode line shows *node:x.js*<2>", { timeout: 180_000 }, async () => {
    for (const folder of ["a", "b"]) {
      mkdirSync(join(home!, folder), { recursive: true });
      writeFileSync(join(home!, folder, "x.js"), [
        `process.stdout.write("started ${folder}/x.js\\n");`,
        'process.stdin.setEncoding("utf8");',
        `process.stdin.on("data", (d) => process.stdout.write("${folder}/x.js got " + d));`,
        "",
      ].join("\n"));
    }
    tui = await openClient();
    /** The rows of the screen that hold something: the line the program wrote, the row of the message (the answer of the form) and the mode line. The rows of the filler (`~ ~`) are left out. */
    const shown = (): string[] => rowsNow().filter((r) => r !== "" && !/^\s*~ ~\s*$/.test(r));
    const modeLine = (): string => rowsNow().at(-1) ?? "";
    await typeAtEval('(run-node "~/a/x.js")');
    tui!.write("\r");
    await tui!.waitForFrame((f) => { const rows = screenRows(f); return rows.includes("started a/x.js") && /\*node:x\.js\*\s+L/.test(rows.at(-1) ?? ""); }, "the line of a/x.js on the screen and the first name in the mode line", tui!.mark(), 120_000);
    expect(shown()).toEqual(["started a/x.js", '=> "node: *node:x.js*"', modeLine()]);
    expect(modeLine()).toContain("--INSERT--");
    expect(modeLine()).toMatch(/\*node:x\.js\*\s+L2 C1 \[comint\]/);
    expect(await evalIn("(buffer-current)")).toBe("*node:x.js*");
    // back to the normal state, where M-: opens again
    tui!.write("\x1b");
    await tui!.waitForFrame((f) => f.text.includes("--NORMAL--"), "the normal state", tui!.mark(), 60_000);
    await typeAtEval('(run-node "~/b/x.js")');
    tui!.write("\r");
    await tui!.waitForFrame((f) => { const rows = screenRows(f); return rows.includes("started b/x.js") && /\*node:x\.js\*<2>\s+L/.test(rows.at(-1) ?? ""); }, "the line of b/x.js on the screen and the numbered name in the mode line", tui!.mark(), 120_000);
    expect(shown()).toEqual(["started b/x.js", '=> "node: *node:x.js*<2>"', modeLine()]);
    expect(modeLine()).toMatch(/\*node:x\.js\*<2>\s+L2 C1 \[comint\]/);
    expect(await evalIn("(buffer-current)")).toBe("*node:x.js*<2>");
    expect(await evalIn("(comint-list)")).toEqual(["*node:x.js*", "*node:x.js*<2>"]);
    expect(await evalIn('(comint-process-status "*node:x.js*")')).toBe("running");
    expect(await evalIn('(let ((cb (buffer-name))) (unwind-protect (progn (buffer-switch-silent "*node:x.js*") (buffer-lines)) (buffer-switch-silent cb)))')).toEqual(["started a/x.js", ""]);
  });
});
