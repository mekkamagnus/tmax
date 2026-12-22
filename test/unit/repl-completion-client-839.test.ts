import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #839, piece 3 — completion at the prompt of the REPL through the REAL client: the daemon of the test's own
 * process on a private socket, the real terminal client in a pseudo-terminal, a private HOME made BEFORE the
 * editor. The REPL is opened by its keys (`SPC e z`), and the LIST of the modes is set by nothing: the mode of
 * the REPL is in it as the editor is built (the decision of 2026-12-23, "Popup in the REPL"). Two rows set the
 * TRIGGER off by an eval, to ask the completion by Tab alone, and say so. The rows in the editor of the process
 * are in `repl-completion-839.test.ts`.
 */

const COLS = 100, ROWS = 30;
const BAR = "│";
const POPUP_BG = "\x1b[48;2;26;58;106m";
const ACCENT = "\x1b[38;2;240;136;62m";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const onPopup = (cell: { codes: string[] }): boolean => cell.codes.includes(POPUP_BG);
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").trimEnd());

/** Where the popup is on a screen: the rows that hold its bar, what each of its rows holds from its bar, the column of its bar, and the row selected. */
function popupOn(frame: ScreenFrame): { rows: number[]; texts: string[]; barColumn: number; selected: number } {
  const rows: number[] = [];
  const texts: string[] = [];
  const lines = screenRows(frame);
  frame.cells.forEach((cells, index) => {
    if (!cells.some((cell) => cell.text === BAR && onPopup(cell))) return;
    rows.push(index);
    texts.push((lines[index] ?? "").trimEnd());
  });
  const barColumn = rows.length > 0 ? frame.cells[rows[0]!]!.findIndex((cell) => cell.text === BAR && onPopup(cell)) : -1;
  const selected = rows.findIndex((row) => frame.cells[row]!.some((cell) => cell.text === BAR && cell.codes.includes(ACCENT)));
  return { rows, texts, barColumn, selected };
}
/** The screen column of the first cell whose text is TEXT on or after FROM of the row that holds MARK. */
function columnOf(frame: ScreenFrame, mark: string, text: string, from: number): number {
  const row = screenRows(frame).findIndex((line) => line.includes(mark));
  if (row < 0) return -1;
  return frame.cells[row]!.findIndex((cell, column) => column >= from && cell.text === text);
}
/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "rc839-home-";
const PRIVATE_VAULT = "rc839-vault-";
/**
 * Removes a private folder this file made — after READING its operand (docs/learnings.md: a removal never runs
 * on a path that was computed). The operand must be a folder under the temp folder of the run whose name begins
 * with PREFIX and goes on after it; anything else is kept and said, never removed. Both paths are compared as
 * the folders they name (`/tmp` and `/private/tmp` are one on macOS).
 */
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}

describe("#839 piece 3 — completion at the prompt of the REPL, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";

  beforeEach(async () => {
    // the setup builds a daemon, opens a file and starts a real client: slower at the load of a suite of another
    // tab than on a quiet machine, so the hook carries a limit of its own (its last argument)
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    vault = mkdtempSync(join(tmpdir(), PRIVATE_VAULT));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("repl-completion-839"), true);
    await server.start();
  }, 60_000);

  afterEach(async () => {
    await tui?.stop(); tui = undefined;
    try {
      await (server as unknown as { shutdown?: () => Promise<void> } | undefined)?.shutdown?.();
      server = undefined;
      if (previousCwd) process.chdir(previousCwd);
    } finally {
      restoreClientEnv(envBefore.HOME, envBefore.autosave);
      if (envBefore.shell === undefined) delete process.env.SHELL; else process.env.SHELL = envBefore.shell;
      removePrivate(home, PRIVATE_HOME);
      removePrivate(vault, PRIVATE_VAULT);
      home = undefined;
      vault = undefined;
    }
  });

  /** A file is open, the client is up, and the REPL is opened by its keys. The setup proves itself: the prompt is on the screen, the buffer is the one of the REPL and its major mode is the one of the REPL. */
  async function openRepl(): Promise<void> {
    writeFileSync(join(vault!, "a.tlisp"), "(+ 1 2)\n");
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const send = (m: string, p: Record<string, unknown>): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(m, p);
    /** What the eval of the daemon answers, as plain values: a list is a plain array on the wire (measured, the probe of the census), a hashmap a plain object. */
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
    await evalIn(`(find-file "${join(vault!, "a.tlisp")}")`);
    tui = startTuiInPty(sockPath, home!, COLS, ROWS);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("(+ 1 2)"), "the file on the screen", tui.mark(), 40_000);
    await tui.takeKeys();
    tui.write(" ez");
    await tui.waitForFrame((f) => f.text.includes("TLISP> "), "the prompt of the REPL", tui.mark(), 20_000);
    expect(await evalIn("(buffer-current)")).toBe("*tlisp-repl*");
    expect(await evalIn("(major-mode-get)")).toBe("tlisp-repl-mode");
  }
  const waitPopup = (what: string): Promise<ScreenFrame> => tui!.waitForFrame((f) => popupOn(f).rows.length > 0, what, tui!.mark(), 15_000);
  const waitNoPopup = (what: string): Promise<ScreenFrame> => tui!.waitForFrame((f) => popupOn(f).rows.length === 0 && /--(?:INSERT|NORMAL)--/.test(f.text), what, tui!.mark(), 15_000);
  const lastLine = async (): Promise<string> => String(await evalIn("(buffer-line (- (buffer-line-count) 1))"));
  /** The wait for the last line of the buffer to be TEXT: asked of the editor, which alone knows the draft (the screen keeps the forms evaluated). */
  const waitLastLine = async (text: string): Promise<void> => {
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if ((await lastLine()) === text) return;
      await sleep(30);
    }
    throw new Error(`the last line of the buffer is not ${JSON.stringify(text)} after 15 s: ${JSON.stringify(await evalIn("(buffer-text)"))}`);
  };
  const line = async (n: number): Promise<string> => String(await evalIn(`(buffer-line ${n})`));
  const modeLine = (): string => (screenRows(tui!.frame()).at(-1) ?? "").trimEnd();
  const cursor = async (): Promise<unknown[]> => (await evalIn("(list (cursor-line) (cursor-column))")) as unknown[];
  /** Types TEXT at the prompt, key by key. */
  const type = (text: string): void => { tui!.write(text); };
  /** Enter at the prompt, and the wait for the n-th line of the buffer to be a prompt (the form evaluated). */
  const enter = async (bufferLinesAfter: number): Promise<void> => {
    tui!.write("\r");
    await tui!.waitForFrame(() => true, "Enter taken", tui!.mark(), 15_000);
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      const count = Number(await evalIn("(buffer-line-count)"));
      if (count === bufferLinesAfter && (await lastLine()).startsWith("TLISP> ")) return;
      await sleep(30);
    }
    throw new Error(`after Enter the buffer has not ${bufferLinesAfter} lines with a prompt on the last: ${JSON.stringify(await evalIn("(buffer-text)"))}`);
  };

  test("C-4 the trigger in the REPL: buf typed opens the popup after the pause, under the line of the prompt, its bar at the column of the symbol", async () => {
    await openRepl();
    type("buf");
    await waitPopup("the popup in the REPL");
    const frame = tui!.frame();
    const popup = popupOn(frame);
    const rows = screenRows(frame);
    const promptRow = rows.findIndex((row) => row.includes("TLISP> buf"));
    expect(promptRow).toBeGreaterThanOrEqual(0);
    expect(popup.rows[0]).toBe(promptRow + 1); // the first row of the popup is the row under the line of the prompt
    expect(popup.selected).toBe(0);
    expect(popup.texts[0]).toContain("│ buffer-append"); // the first row is the first name that begins with the word
    expect(await evalIn("(completion-at-point-prefix)")).toEqual([7, "buf", 10]); // the symbol begins after the prompt, in the model
    // the rule of the renderer (placePopup: two leading cells): the bar and a blank stand LEFT of the point, so
    // the text of a row begins UNDER the first character of the symbol (measured on the screen: the bar two cells left)
    const symbolColumn = columnOf(frame, "TLISP> buf", "b", 8);
    expect(symbolColumn).toBeGreaterThan(0);
    expect(popup.barColumn).toBe(symbolColumn - 2);
    expect(frame.cells[popup.rows[0]!]![symbolColumn]!.text).toBe("b"); // the row begins under the symbol: `buffer-append`
  }, 60_000);

  test("C-4 C-n moves the selection to the second row and C-p brings it back; Tab puts the row selected in the prompt line and the cursor stands after it", async () => {
    await openRepl();
    type("buf");
    await waitPopup("the popup in the REPL");
    expect(popupOn(tui!.frame()).selected).toBe(0);
    tui!.write("\x0e");
    await tui!.waitForFrame((f) => popupOn(f).selected === 1, "the second row selected", tui!.mark(), 15_000);
    tui!.write("\x10");
    await tui!.waitForFrame((f) => popupOn(f).selected === 0, "the first row selected again", tui!.mark(), 15_000);
    tui!.write("\x0e");
    await tui!.waitForFrame((f) => popupOn(f).selected === 1, "the second row selected", tui!.mark(), 15_000);
    tui!.write("\x09");
    await waitNoPopup("the popup closed by the accept");
    expect(await line(0)).toBe("TLISP> buffer-append-to");
    expect(await cursor()).toEqual([0, 23]); // after the name: the prompt (7 cells) and buffer-append-to (16)
    expect(modeLine()).toContain("--INSERT--");
  }, 60_000);

  test("C-4 Enter with the popup open closes it and evaluates the form: the value is printed and no popup stands after", async () => {
    await openRepl();
    // A WHOLE NAME: the popup stands on it, and the input is a complete form — the name alone, which
    // evaluates to what it names (a form in parentheses cannot end in a symbol, so the popup never
    // stands on one that is complete).
    type("buffer-line");
    await waitPopup("the popup in the REPL");
    tui!.write("\r");
    await tui!.waitForFrame((f) => f.text.includes("=> #<function buffer-line>"), "the value printed: the function the name stands for", tui!.mark(), 15_000);
    await waitNoPopup("no popup after the print");
    expect(await evalIn("(popup-at-point-open-p)")).toBeFalsy();
    expect(await line(0)).toBe("TLISP> buffer-line");
    expect(await line(1)).toBe("=> #<function buffer-line>");
    expect(await cursor()).toEqual([2, 7]); // the new prompt, at its end
  }, 60_000);

  test("C-4 Up with the popup open closes it and recalls the input before; Down brings the draft back", async () => {
    await openRepl();
    type("(+ 1 2)");
    await enter(3);
    expect(await line(1)).toBe("=> 3"); // the row proves its own setup: one form is in the history
    type("buf");
    await waitPopup("the popup in the REPL");
    tui!.write("\x1b[A");
    await waitNoPopup("the popup closed by Up");
    expect(await lastLine()).toBe("TLISP> (+ 1 2)"); // the input before
    await sleep(700); // longer than the pause: nothing is typed, nothing opens
    expect(popupOn(tui!.frame()).rows.length).toBe(0);
    tui!.write("\x1b[B");
    await waitLastLine("TLISP> buf"); // the draft again (the first line of the buffer holds the form evaluated: it is no mark)
  }, 60_000);

  test("C-4 Escape with the popup open leaves the insert state as before, the draft whole, and A comes back to the end of the prompt", async () => {
    await openRepl();
    type("buf");
    await waitPopup("the popup in the REPL");
    tui!.write("\x1b");
    await tui!.waitForFrame((f) => f.text.includes("--NORMAL--") && popupOn(f).rows.length === 0, "the normal state, no popup", tui!.mark(), 15_000);
    expect(await evalIn("(editor-mode)")).toBe("normal");
    expect(await lastLine()).toBe("TLISP> buf");
    tui!.write("A");
    await tui!.waitForFrame((f) => f.text.includes("--INSERT--"), "the insert state again", tui!.mark(), 15_000);
    expect(await cursor()).toEqual([0, 10]);
  }, 60_000);

  test("C-4 on the second line of a draft the popup stands under that line, at the column of the symbol there", async () => {
    await openRepl();
    type("(+ 1");
    await sleep(600); // the pause of the `1` ends: `1` matches nothing, nothing opens
    tui!.write("\x0a"); // C-j: a line under the cursor
    await sleep(300);
    type("   buf");
    await waitPopup("the popup on the second line");
    const frame = tui!.frame();
    const popup = popupOn(frame);
    const rows = screenRows(frame);
    const draftRow = rows.findIndex((row, index) => row.includes("   buf") && !popup.rows.includes(index)); // a row of the buffer, never one of the popup (a row of the buffer holds the bar of its gutter too)
    expect(draftRow, `the rows of the screen: ${JSON.stringify(rows.slice(0, 8))}; the rows of the popup: ${JSON.stringify(popup.rows)}`).toBe(1); // the second line of the draft is the second row of the buffer
    expect(popup.rows[0]).toBe(draftRow + 1);
    const symbolColumn = columnOf(frame, "   buf", "b", 0);
    expect(symbolColumn).toBeGreaterThan(0);
    expect(popup.barColumn).toBe(symbolColumn - 2); // the same rule as on the first line
    expect(frame.cells[popup.rows[0]!]![symbolColumn]!.text).toBe("b");
    expect(await cursor()).toEqual([1, 6]); // the second line, after its six characters
  }, 60_000);

  test("C-5 with no popup open, Tab opens the completion on the symbol typed (the trigger off), and Tab again puts the first row in the prompt", async () => {
    await openRepl();
    // the TRIGGER is set off BY AN EVAL (the list of the modes is not touched): the completion is asked by Tab alone
    await evalIn("(completion-at-point-trigger-set nil)");
    type("buf");
    await sleep(600); // longer than the pause: the trigger is off, nothing opens
    expect(popupOn(tui!.frame()).rows.length).toBe(0); // the row proves its own setup: no popup stands
    tui!.write("\x09");
    await waitPopup("the popup by Tab");
    expect(popupOn(tui!.frame()).selected).toBe(0);
    expect(popupOn(tui!.frame()).texts[0]).toContain("│ buffer-append");
    tui!.write("\x09");
    await waitNoPopup("the popup closed by the accept");
    expect(await line(0)).toBe("TLISP> buffer-append");
    expect(await cursor()).toEqual([0, 20]);
  }, 60_000);

  test("C-5 Tab on a prompt with no symbol before the cursor: no popup, the status line says so, and no tab character is written", async () => {
    await openRepl();
    // the TRIGGER is set off BY AN EVAL (the list of the modes is not touched): no popup must stand before the Tab
    await evalIn('(progn (completion-at-point-trigger-set nil) (editor-set-status ""))');
    expect(await cursor()).toEqual([0, 7]); // the row proves its own setup: the cursor is right after the prompt
    tui!.write("\x09");
    await tui!.waitForFrame((f) => f.text.includes("no symbol before the cursor"), "the status line", tui!.mark(), 15_000);
    expect(await evalIn("(editor-status)")).toBe("Completion at point: no symbol before the cursor");
    expect(popupOn(tui!.frame()).rows.length).toBe(0);
    expect(await line(0)).toBe("TLISP> ");
    expect(await cursor()).toEqual([0, 7]);
  }, 60_000);

  test("C-6 a variable and a macro typed at the prompt are offered when their prefix is typed; Tab puts the row selected", async () => {
    await openRepl();
    type("(defvar zz-var 7)");
    await enter(3);
    expect(await line(1)).toBe("=> 7"); // the row proves its own setup: the variable is defined
    type("(defmacro zz-mac () 1)");
    await enter(5);
    expect(await evalIn("(zz-mac)")).toBe(1); // … and the macro
    type("zz-");
    await waitPopup("the popup on the prefix of the names of the session");
    const texts = popupOn(tui!.frame()).texts;
    expect(texts[0]).toContain("│ zz-mac"); // alphabetical: the macro first
    expect(texts[1]).toContain("│ zz-var");
    expect(texts.length).toBe(2);
    tui!.write("\x0e");
    await tui!.waitForFrame((f) => popupOn(f).selected === 1, "the variable selected", tui!.mark(), 15_000);
    tui!.write("\x09");
    await waitNoPopup("the popup closed by the accept");
    expect(await line(4)).toBe("TLISP> zz-var");
  }, 60_000);

  test("the removal of the private folders of this file refuses an operand that is not one: the temp folder of the run itself, and a folder of another name — both are kept", () => {
    // the row asserts its own intervention (docs/learnings.md): a guard that removes is read by what it refuses
    expect(() => removePrivate(tmpdir(), PRIVATE_HOME)).toThrow("kept: not a private folder of this file");
    expect(existsSync(tmpdir())).toBe(true);
    const other = mkdtempSync(join(tmpdir(), "rc839-other-"));
    try {
      expect(() => removePrivate(other, PRIVATE_HOME)).toThrow("kept: not a private folder of this file");
      expect(existsSync(other)).toBe(true); // kept
    } finally {
      removePrivate(other, "rc839-other-"); // its own prefix: removed
    }
    expect(existsSync(other)).toBe(false);
  }, 30_000);
});
