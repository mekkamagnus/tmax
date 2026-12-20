import { describe, test, expect, afterEach } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn as spawnPty, type PTYHandle } from "../../src/core/pty.ts";
import type { TerminalManager, TerminalInstance } from "../../src/core/terminal-manager.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import { screenCells } from "../helpers/terminal-screen.ts";

/**
 * #681 — `C-\` leaves a program and the editor is in its normal mode ON a read-only view of that terminal.
 *
 * What is proved, with the captures of `test/fixtures/terminal-681/` and real programs in a real pseudo-terminal
 * (`/bin/sh`, `less`; no agent runs in a row):
 * 1. `C-\` leaves: the view is a buffer of its own, read-only, live; the program keeps running.
 * 2. `i` and `a` in the view return the keys to the SAME program; `C-\` is bound to nothing in the normal state.
 * 3. A line the width wrapped is one line to copy; the colours are in the state of the editor; the copy is the
 *    text of the capture.
 * 4. The follow rule, both ways, with a program that keeps writing.
 * 5. The keys of the scroll: none reaches the program while kept lines remain above; at the first line with
 *    nothing kept above they go to the program (real `less` scrolls).
 * 6. Every command works in the view.
 * 7. THE REAL PATH: the embedded editor in a pseudo-terminal, by the bytes of a terminal.
 */

const REPO = join(import.meta.dir, "../..");
const MAIN = join(REPO, "src/main.ts");
const FIXTURES = join(REPO, "test/fixtures/terminal-681");
const CTRL_BACKSLASH = "\x1c";
const VIEW = "*terminal*";
const fixtures: EditorFixture[] = [];
afterEach(() => { for (const f of fixtures.splice(0)) f.dispose(); });
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor<T>(read: () => T | Promise<T>, ok: (value: T) => boolean, what: string, deadlineMs: number): Promise<T> {
  const start = Date.now();
  for (;;) {
    const value = await read();
    if (ok(value)) return value;
    if (Date.now() - start > deadlineMs) throw new Error(`timed out waiting for ${what}: ${JSON.stringify(value).slice(0, 300)}`);
    await sleep(50);
  }
}
const un = (v: unknown): unknown => {
  if (v === null || v === undefined) return null;
  if (typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map(un);
  const o = v as { type?: string; value?: unknown };
  if (typeof o.type === "string" && "value" in o) return un(o.value);
  return v;
};
const val = (ed: Editor, code: string): unknown => un(executeTlisp(ed, code));
const mode = (ed: Editor): string => String(val(ed, "(editor-mode)"));
const state = (ed: Editor): EditorState => ed.getState();
const bufferName = (ed: Editor): string | undefined => ed.getState().currentBufferName;
/** The text of the view as a frame reads it: the state of the editor is read first — that is what brings the view
 *  up to date with what its program wrote (a live view follows by that door). */
const viewText = (ed: Editor): string => { ed.getState(); return String(val(ed, "(buffer-text)")); };
const viewLines = (ed: Editor): string[] => viewText(ed).split("\n");
const cursorLine = (ed: Editor): number => state(ed).cursorPosition.line;
const alive = (ed: Editor): string[] => ((val(ed, "(shell-list)")) as string[]).filter((id) => val(ed, `(shell-alive-p "${id}")`) === true);
/** The manager of the terminals of an editor, and a terminal by id (the door the tests feed a capture through). */
const managerOf = (ed: Editor): TerminalManager => (ed as unknown as { apiContext?: { terminalManager?: TerminalManager } }).apiContext?.terminalManager!;
const terminalOf = (ed: Editor, id: string): TerminalInstance => managerOf(ed).get(id)!;

interface Started { ed: Editor; id: string }
let shellWas: string | undefined;

/** An editor with a terminal started by the keys (SPC !), its prompt on the screen; BEFORE runs before the keys
 *  (what a person sets, for instance). */
async function editorWithTerminal(content = "a note\nsecond line\n", before?: (ed: Editor) => void): Promise<Started> {
  shellWas = process.env.SHELL;
  process.env.SHELL = "/bin/sh";
  const fixture = await createEditorFixture({ initialContent: content });
  fixtures.push(fixture);
  const ed = fixture.editor;
  before?.(ed);
  await ed.handleKey(" ");
  await ed.handleKey("!");
  const id = await waitFor(() => String(val(ed, "(shell-active-terminal-id)")), (v) => v.startsWith("term-"), "the terminal", 15_000);
  await waitFor(() => managerOf(ed).getVisibleLines(id).join("\n"), (text) => /[%$#] ?$/.test(text.trimEnd()) || text.includes("$ "), "the prompt of the shell", 15_000).catch(() => undefined);
  await sleep(300);
  for (const other of (val(ed, "(shell-list)")) as string[]) if (other !== id) executeTlisp(ed, `(shell-kill "${other}")`);
  return { ed, id };
}

/** COUNT rows written by the program, the first numbered FROM, each its own line, fed to the terminal as its
 *  pseudo-terminal would have given them. */
const feedRows = (s: Started, from: number, count: number): void => {
  terminalOf(s.ed, s.id).feed(Array.from({ length: count }, (_, i) => `row ${from + i}\r\n`).join(""));
};

/** The capture of the shell (100 columns) in the terminal of the editor; the capture's rows on its screen and above it. */
async function shellCaptureIn(s: Started): Promise<void> {
  managerOf(s.ed).resize(s.id, 100, 30);
  terminalOf(s.ed, s.id).feed(readFileSync(join(FIXTURES, "shell-in-order.raw"), "utf8"));
}

/** Leave the terminal mode by the key and wait for the view of the terminal. */
async function leaveToView(s: Started): Promise<void> {
  await s.ed.handleKey(CTRL_BACKSLASH);
  await waitFor(() => bufferName(s.ed), (name) => name === VIEW, "the view after C-\\", 5_000);
}

/** The line of the numbers (1 to 200 joined by a space) in the view: its number and its text. */
const numbersLine = (ed: Editor): { index: number; text: string } => {
  const lines = viewLines(ed);
  const index = lines.findIndex((line) => line.startsWith("1 2 3 4 5 ") && line.endsWith(" 199 200"));
  if (index < 0) throw new Error("the line of the numbers is not in the view");
  return { index, text: lines[index]! };
};

afterEach(async () => {
  if (shellWas === undefined) delete process.env.SHELL;
  else process.env.SHELL = shellWas;
});

describe("#681 — C-\\ leaves the program: the view", () => {
  test("C-\\ leaves: the mode is normal on the view of that terminal, a buffer of its own in the list; the program keeps running", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    await shellCaptureIn(s);
    expect(bufferName(s.ed)).not.toBe(VIEW); // before: the view is not the buffer shown
    await leaveToView(s);
    expect(mode(s.ed)).toBe("normal");
    expect(bufferName(s.ed)).toBe(VIEW);
    expect((val(s.ed, "(buffer-list)") as string[])).toContain(VIEW);
    expect(val(s.ed, "(shell-active-terminal-id)")).toBe(null);
    expect(alive(s.ed)).toEqual([s.id]);
    // what the program wrote is in the view: what is on its screen and what left the screen
    const lines = viewLines(s.ed);
    expect(lines.length).toBeGreaterThan(150);
    expect(lines[1]).toContain("echo 'one line, printed in order'"); // the first line is the marker of the shell for a line without its newline
    expect(lines).toContain("wide: 日本語のテキストと絵文字 🚀🚀 end");
    // the view is live: it is the same terminal
    expect(val(s.ed, "(terminal-view-terminal)")).toBe(s.id);
    expect(String(val(s.ed, "(major-mode-get)"))).toBe("terminal-view-mode");
  });

  test("i and a in the view return the keys to the SAME program, which answers; I and A too", { timeout: 90_000 }, async () => {
    const s = await editorWithTerminal();
    await leaveToView(s);
    for (const key of ["i", "a", "I", "A"]) {
      await s.ed.handleKey(key);
      expect(mode(s.ed)).toBe("terminal");
      expect(val(s.ed, "(shell-active-terminal-id)")).toBe(s.id);
      executeTlisp(s.ed, `(shell-send "${s.id}" "echo answered-after-${key}\\r")`);
      await waitFor(() => managerOf(s.ed).getVisibleLines(s.id).join("\n"), (text) => text.includes(`answered-after-${key}`), `the answer of the program after ${key}`, 15_000);
      await leaveToView(s);
    }
    expect(alive(s.ed)).toEqual([s.id]);
    expect(viewLines(s.ed).join("\n")).toContain("answered-after-A");
  });

  test("in the terminal mode the view is on no screen: it is not brought up to date there, and the primitives of the view answer for no view", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    await leaveToView(s);
    await s.ed.handleKey("i");
    expect(mode(s.ed)).toBe("terminal");
    expect(val(s.ed, "(terminal-view-p)")).toBe(null);
    expect(val(s.ed, "(terminal-view-behind-p)")).toBe(null);
    expect(s.ed.getEditorState().terminalView).toBeUndefined();
    expect(s.ed.terminalViewShown()).toBe(false);
    // the program writes while its keys are ours: the buffer of the view is not made again
    const before = s.ed.getState().currentBuffer;
    executeTlisp(s.ed, `(shell-send "${s.id}" "echo written-in-the-terminal-mode\\r")`);
    await waitFor(() => managerOf(s.ed).getVisibleLines(s.id).join("\n"), (text) => text.includes("written-in-the-terminal-mode"), "the output of the program", 15_000);
    s.ed.getState();
    s.ed.getEditorState();
    expect(s.ed.getState().currentBuffer).toBe(before);
  });

  test("C-\\ is bound to nothing in the normal state: in the view and in another buffer it changes nothing and returns to no terminal", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    await leaveToView(s);
    await s.ed.handleKey(CTRL_BACKSLASH);
    expect(mode(s.ed)).toBe("normal");
    expect(bufferName(s.ed)).toBe(VIEW);
    executeTlisp(s.ed, '(buffer-switch "test")');
    expect(bufferName(s.ed)).toBe("test");
    await s.ed.handleKey(CTRL_BACKSLASH);
    expect(mode(s.ed)).toBe("normal");
    expect(bufferName(s.ed)).toBe("test");
    expect(val(s.ed, "(shell-active-terminal-id)")).toBe(null);
  });

  test("a buffer of its own: one switches away and back while the program runs; the view has what the program wrote meanwhile", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    await shellCaptureIn(s);
    await leaveToView(s);
    await s.ed.handleKey("k");
    const cursor = state(s.ed).cursorPosition;
    const under = viewLines(s.ed)[cursor.line]!;
    executeTlisp(s.ed, '(buffer-switch "test")');
    expect(bufferName(s.ed)).toBe("test");
    expect(val(s.ed, `(shell-alive-p "${s.id}")`)).toBe(true);
    // the program writes while the view is not shown
    executeTlisp(s.ed, `(shell-send "${s.id}" "echo written-while-away\\r")`);
    await waitFor(() => managerOf(s.ed).getVisibleLines(s.id).join("\n"), (text) => text.includes("written-while-away"), "the output written meanwhile", 15_000);
    executeTlisp(s.ed, `(buffer-switch "${VIEW}")`);
    expect(mode(s.ed)).toBe("normal");
    expect(bufferName(s.ed)).toBe(VIEW);
    // the rule of the editor for every switch of buffer (#127): the cursor is on the first line of the buffer one comes to
    expect(cursorLine(s.ed)).toBe(0);
    expect(viewLines(s.ed)).toContain(under);
    expect(viewLines(s.ed).join("\n")).toContain("written-while-away");
  });

  test("when the program has ended the view stays and i says so", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    await leaveToView(s);
    executeTlisp(s.ed, `(shell-kill "${s.id}")`);
    await waitFor(() => val(s.ed, `(shell-alive-p "${s.id}")`), (v) => v === false, "the end of the terminal", 15_000);
    await s.ed.handleKey("i");
    expect(mode(s.ed)).toBe("normal");
    expect(bufferName(s.ed)).toBe(VIEW);
    expect(String(state(s.ed).statusMessage).toLowerCase()).toContain("ended");
  });
});

describe("#681 — the line the program wrote, its colours, and the copy", () => {
  test("a line the width wrapped: ONE line of the view; the copy gives one line, as the program wrote it", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    await shellCaptureIn(s);
    await leaveToView(s);
    const { index, text } = numbersLine(s.ed);
    // the line is one line of 691 characters: seven rows on the terminal
    expect(text.length).toBe(691);
    expect(val(s.ed, "(buffer-line-count)")).toBe(viewLines(s.ed).length);
    // the place where its rows ended is known to the view: six breaks in one line (the state carries the lines of
    // the window a frame shows: the cursor goes to the line first)
    executeTlisp(s.ed, `(cursor-move ${index} 0)`);
    const view = s.ed.getState().terminalView;
    expect(view).toBeDefined();
    const decorated = view!.lines.find((line) => line.text === text);
    expect(decorated!.breaks).toEqual([100, 200, 300, 400, 500, 600]);
    // the copy by linewise yank (yy) and by the visual mode (V, y): one line each
    executeTlisp(s.ed, `(cursor-move ${index} 0)`);
    await s.ed.handleKey("y");
    await s.ed.handleKey("y");
    expect(val(s.ed, "(yank-register-get)")).toBe(`${text}\n`);
    await s.ed.handleKey("V");
    await s.ed.handleKey("y");
    expect(val(s.ed, "(yank-register-get)")).toBe(`${text}\n`);
    // a copy of part of the line, from the fifth drawn row to the sixth: no newline inside
    await s.ed.handleKey("k");
    await s.ed.handleKey("j");
    executeTlisp(s.ed, `(cursor-move ${index} 405)`);
    for (const ch of "y3l") await s.ed.handleKey(ch);
    expect(val(s.ed, "(yank-register-get)")).toBe(text.slice(405, 408));
  });

  test("the copy gives plain text, equal to the lines of the capture; the view keeps its colours in the state", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    await shellCaptureIn(s);
    await leaveToView(s);
    const lines = viewLines(s.ed);
    // the output the program wrote, read from the capture by the screen buffer alone: every line it printed that
    // left the screen, in order, without its trailing blanks
    const view = s.ed.getEditorState().terminalView;
    expect(view).toBeDefined();
    const grepLines = view!.lines.filter((line) => line.spans.length > 0 && /^(11|12|30|95):/.test(line.text));
    expect(grepLines.map((line) => line.text)).toEqual(lines.filter((line) => /^(11|12|30|95):/.test(line)));
    expect(grepLines[0]!.spans).toEqual([{ start: 3, end: 9, style: { bold: true, fg: "#cd0000" } }]);
    // the copy of a coloured line is plain text
    executeTlisp(s.ed, `(cursor-move ${lines.indexOf(grepLines[1]!.text)} 0)`);
    await s.ed.handleKey("y");
    await s.ed.handleKey("y");
    expect(val(s.ed, "(yank-register-get)")).toBe("12:root:*:0:0:System Administrator:/var/root:/bin/sh\n");
  });
});

describe("#681 — the follow rule, with a program that keeps writing", () => {
  test("follows: the cursor on the last line, the view follows the new output", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    executeTlisp(s.ed, `(shell-send "${s.id}" "for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30; do echo tick \\\\$i; sleep 0.12; done\\r")`);
    await leaveToView(s);
    await waitFor(() => viewText(s.ed), (text) => text.includes("tick 6"), "the first ticks in the view", 15_000);
    const lastLine = (): number => viewLines(s.ed).length - 1;
    await waitFor(() => viewText(s.ed), (text) => text.includes("tick 20"), "twenty ticks", 15_000);
    // at every look between the sixth and the twentieth tick the cursor was on the last line (the empty row where
    // the program writes next), and the tick before it is the newest
    expect(cursorLine(s.ed)).toBe(lastLine());
    expect(viewLines(s.ed).at(-2)).toBe("tick 20");
  });

  test("stays: the cursor higher, the view stays where it was put", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    executeTlisp(s.ed, `(shell-send "${s.id}" "for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30; do echo tick \\\\$i; sleep 0.12; done\\r")`);
    await leaveToView(s);
    await waitFor(() => viewText(s.ed), (text) => text.includes("tick 5"), "the first ticks in the view", 15_000);
    await s.ed.handleKey("k");
    await s.ed.handleKey("k");
    const cursor = state(s.ed).cursorPosition.line;
    const under = viewLines(s.ed)[cursor]!;
    const top = state(s.ed).viewportTop;
    await waitFor(() => viewText(s.ed), (text) => text.includes("tick 25"), "twenty-five ticks", 15_000);
    expect(cursorLine(s.ed)).toBe(cursor);
    expect(viewLines(s.ed)[cursor]).toBe(under);
    expect(state(s.ed).viewportTop).toBe(top);
    // and the new output is in the view, below where the cursor is
    expect(viewLines(s.ed).at(-2)).toBe("tick 25");
  });
});

describe("#681 — the keys of the scroll", () => {
  test("no key goes to the program while kept lines remain above: a witness that writes every byte it receives stays empty, and the cursor moves up", { timeout: 90_000 }, async () => {
    const s = await editorWithTerminal();
    const witness = join(mkdtempSync(join(tmpdir(), "t681w-")), "keys.txt");
    executeTlisp(s.ed, `(shell-send "${s.id}" "seq 1 80\\r")`);
    await waitFor(() => managerOf(s.ed).getVisibleLines(s.id).join("\n"), (text) => text.includes("\n80"), "the lines of the program", 15_000);
    // a witness: the terminal in its raw mode (in the cooked mode a byte reaches a program only at a newline), and
    // every byte the program receives from now on is written at once
    executeTlisp(s.ed, `(shell-send "${s.id}" "stty raw -echo; dd of=${witness} bs=1 2>/dev/null\\r")`);
    await sleep(800);
    await leaveToView(s);
    const before = cursorLine(s.ed);
    expect(before).toBeGreaterThan(40); // kept lines are above the screen
    for (let i = 0; i < 10; i++) await s.ed.handleKey("k");
    await sleep(700);
    expect(cursorLine(s.ed)).toBe(before - 10);
    expect(existsSync(witness) ? readFileSync(witness, "utf8") : "").toBe("");
  });

  test("at the first line with nothing kept above, k sends the scroll keys to the program: real less scrolls (its top row changes)", { timeout: 90_000 }, async () => {
    const s = await editorWithTerminal();
    const folder = mkdtempSync(join(tmpdir(), "t681l-"));
    const file = join(folder, "pages.txt");
    writeFileSync(file, Array.from({ length: 200 }, (_, i) => `page line ${String(i + 1).padStart(3, "0")}: lorem ipsum dolor sit amet`).join("\n") + "\n");
    executeTlisp(s.ed, `(shell-send "${s.id}" "/usr/bin/less ${file}\\r")`);
    await waitFor(() => managerOf(s.ed).getVisibleLines(s.id).join("\n"), (text) => text.includes("page line 001"), "less on the screen", 15_000);
    executeTlisp(s.ed, `(shell-send "${s.id}" " ")`);
    const firstShown = async (): Promise<string> => waitFor(() => managerOf(s.ed).getVisibleLines(s.id)[0] ?? "", (row) => /^page line 0\d\d:/.test(row) && !row.startsWith("page line 001"), "less one page down", 15_000);
    const afterPage = await firstShown();
    await leaveToView(s);
    expect(val(s.ed, "(terminal-view-kept-count)")).toBe(0);
    for (let i = 0; i < 40 && cursorLine(s.ed) > 0; i++) await s.ed.handleKey("k");
    expect(cursorLine(s.ed)).toBe(0);
    expect(viewLines(s.ed)[0]).toBe(afterPage.trimEnd());
    // one more k: the key goes to less, which scrolls up one line
    await s.ed.handleKey("k");
    const expected = Number(/page line (\d+)/.exec(afterPage)![1]) - 1;
    await waitFor(() => viewLines(s.ed)[0] ?? "", (row) => row.startsWith(`page line ${String(expected).padStart(3, "0")}`), "less scrolled up by the key", 10_000);
    expect(cursorLine(s.ed)).toBe(0);
    expect(val(s.ed, "editor/commands/shell/terminal-view-scroll-keys")).toBe("Up");
  });

  test("the keys of the scroll are one value: sent as they are", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    const witness = join(mkdtempSync(join(tmpdir(), "t681w-")), "keys.txt");
    executeTlisp(s.ed, `(shell-send "${s.id}" "stty raw -echo; dd of=${witness} bs=1 2>/dev/null\\r")`);
    await sleep(800);
    executeTlisp(s.ed, '(editor/commands/shell/terminal-view-set-scroll-keys "C-u")');
    await leaveToView(s);
    for (let i = 0; i < 40 && cursorLine(s.ed) > 0; i++) await s.ed.handleKey("k");
    expect(cursorLine(s.ed)).toBe(0);
    await s.ed.handleKey("k");
    await waitFor(() => (existsSync(witness) ? readFileSync(witness, "utf8") : ""), (text) => text.length > 0, "the key in the witness", 10_000);
    expect(readFileSync(witness, "utf8")).toBe("\x15"); // the byte of C-u, as a terminal sends it
  });
});

describe("#681 — the limit of the rows kept, as a person sets it", () => {
  test("the function sets the limit; a terminal started after it keeps that many rows, and the view begins with the first row still kept", { timeout: 90_000 }, async () => {
    const s = await editorWithTerminal(undefined, (ed) => executeTlisp(ed, "(editor/commands/shell/terminal-view-set-history-limit 12)"));
    managerOf(s.ed).resize(s.id, 100, 30);
    feedRows(s, 1, 60);
    // 60 lines on a screen of 30 rows: 31 left the top; the terminal keeps the last 12 of them
    expect(val(s.ed, `(terminal-view-kept-count "${s.id}")`)).toBe(12);
    const lines = tmViewLines(s);
    expect(lines.slice(0, 12)).toEqual(Array.from({ length: 12 }, (_, i) => `row ${20 + i}`));
  });

  test("at the limit: lines stop being kept above while the cursor is higher — the cursor stays on its text and the top of the view goes up with it", { timeout: 90_000 }, async () => {
    const s = await editorWithTerminal(undefined, (ed) => executeTlisp(ed, "(editor/commands/shell/terminal-view-set-history-limit 12)"));
    managerOf(s.ed).resize(s.id, 100, 30);
    feedRows(s, 1, 50);
    await leaveToView(s);
    expect(val(s.ed, "(terminal-view-kept-count)")).toBe(12);
    const firstBefore = viewLines(s.ed)[0]!;
    for (let i = 0; i < 3; i++) await s.ed.handleKey("k");
    const cursor = cursorLine(s.ed);
    const under = viewLines(s.ed)[cursor]!;
    const topBefore = state(s.ed).viewportTop;
    // the program writes ten more lines: ten more rows leave the top, and ten rows stop being kept
    feedRows(s, 51, 10);
    s.ed.getState();
    expect(val(s.ed, "(terminal-view-kept-count)")).toBe(12);
    expect(viewLines(s.ed)[0]).not.toBe(firstBefore);
    expect(viewLines(s.ed)[0]).toBe(`row ${Number(/row (\d+)/.exec(firstBefore)![1]) + 10}`);
    expect(cursorLine(s.ed)).toBe(cursor - 10);
    expect(viewLines(s.ed)[cursorLine(s.ed)]).toBe(under);
    expect(state(s.ed).viewportTop).toBe(Math.max(0, topBefore - 10));
  });

  test("the view opens with its top where its last line is the last row of the frame: a motion key then moves the cursor and does not scroll the window", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    await shellCaptureIn(s);
    await leaveToView(s);
    const count = Number(val(s.ed, "(buffer-line-count)"));
    const height = Number(val(s.ed, "(terminal-height-get)"));
    expect(count).toBeGreaterThan(height);
    expect(val(s.ed, "(viewport-top-get)")).toBe(count - height + 1);
    const last = cursorLine(s.ed);
    await s.ed.handleKey("k");
    expect(cursorLine(s.ed)).toBe(last - 1);
    expect(val(s.ed, "(viewport-top-get)")).toBe(count - height + 1);
  });

  test("the state carries the lines of the view that a frame shows: with the cursor on the last of more than four screens of lines, the lines around it are in the window", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    await shellCaptureIn(s);
    await leaveToView(s);
    const state = s.ed.getState();
    const view = state.terminalView!;
    const lines = viewLines(s.ed);
    const cursor = state.cursorPosition.line;
    // the cursor is on the last line of a view longer than four screens of 24 rows
    expect(cursor).toBe(lines.length - 1);
    expect(lines.length).toBeGreaterThan(4 * 24 + 80);
    // the window holds the lines of the last screen and more below the cursor, and the line of the cursor is in it
    expect(view.from).toBeLessThanOrEqual(cursor - 24);
    expect(view.from + view.lines.length).toBeGreaterThanOrEqual(cursor);
    expect(view.lines[cursor - view.from]!.text).toBe(lines[cursor]!);
    expect(view.lines.every((line, i) => line.text === lines[view.from + i])).toBe(true);
  });

  test("the docstring of the refresh says what happens at the limit, as the entry of the reference does", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    const doc = String(val(s.ed, "(documentation 'terminal-view-refresh)"));
    expect(doc).toMatch(/at the limit/);
    expect(doc).toMatch(/first line/);
  });
});

/** The lines of the view of the terminal of S as the editor holds them (without a state read). */
const tmViewLines = (s: Started): string[] => managerOf(s.ed).getViewText(s.id).split("\n");

describe("#681 — read-only, and every command works", () => {
  test("read-only: the view is read-only and x, dd, p, r, c and :w leave its text what the program wrote", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    await shellCaptureIn(s);
    await leaveToView(s);
    const before = viewText(s.ed);
    expect(val(s.ed, "(buffer-read-only-p)")).toBe(true);
    executeTlisp(s.ed, "(cursor-move 30 0)");
    for (const key of ["x", "d", "d", "p", "P", "r", "Z", "c", "w", "C", "r", "a", "b", "c", "d", "~", "J", ">", ">"]) await s.ed.handleKey(key);
    await s.ed.handleKey(":");
    for (const ch of "w") await s.ed.handleKey(ch);
    await s.ed.handleKey("\r");
    await s.ed.handleKey("\x1b");
    expect(mode(s.ed)).toBe("normal");
    expect(bufferName(s.ed)).toBe(VIEW);
    expect(viewText(s.ed)).toBe(before);
  });

  test("every command: motions, a selection of the visual mode and its copy, a search (also across the break of a wrapped line), : and M-x", { timeout: 60_000 }, async () => {
    const s = await editorWithTerminal();
    await shellCaptureIn(s);
    await leaveToView(s);
    const { index, text } = numbersLine(s.ed);
    // motions: k, j, G, gg and a count
    const last = viewLines(s.ed).length - 1;
    expect(cursorLine(s.ed)).toBe(last);
    await s.ed.handleKey("k");
    expect(cursorLine(s.ed)).toBe(last - 1);
    await s.ed.handleKey("j");
    expect(cursorLine(s.ed)).toBe(last);
    await s.ed.handleKey("g");
    await s.ed.handleKey("g");
    expect(cursorLine(s.ed)).toBe(0);
    await s.ed.handleKey("G");
    expect(cursorLine(s.ed)).toBe(last);
    // the visual mode: three lines selected linewise and copied
    executeTlisp(s.ed, `(cursor-move 10 0)`);
    await s.ed.handleKey("V");
    expect(mode(s.ed)).toBe("visual");
    await s.ed.handleKey("j");
    await s.ed.handleKey("j");
    await s.ed.handleKey("y");
    expect(mode(s.ed)).toBe("normal");
    expect(val(s.ed, "(yank-register-get)")).toBe(viewLines(s.ed).slice(10, 13).join("\n") + "\n");
    // a search: the pattern is in the line of the numbers, across the break at its 100th character
    const pattern = text.slice(97, 104);
    expect(pattern).toMatch(/^[0-9 ]+$/);
    await s.ed.handleKey("/");
    for (const ch of pattern) await s.ed.handleKey(ch);
    await s.ed.handleKey("\r");
    expect(cursorLine(s.ed)).toBe(index);
    expect(state(s.ed).cursorPosition.column).toBe(97);
    expect(text.slice(97, 104)).toBe(pattern);
    // `:`: a command of the colon line runs (the numbers of lines of the editor go off)
    await s.ed.handleKey(":");
    for (const ch of "set nonu") await s.ed.handleKey(ch);
    await s.ed.handleKey("\r");
    expect(mode(s.ed)).toBe("normal");
    expect(state(s.ed).activeMinorModes ?? []).not.toContain("line-numbers");
    // M-x: a command by name runs in the view: it returns to the program
    await s.ed.handleKey(" ");
    await s.ed.handleKey(";");
    for (const ch of "shell-resume") await s.ed.handleKey(ch);
    await s.ed.handleKey("\r");
    expect(mode(s.ed)).toBe("terminal");
    expect(val(s.ed, "(shell-active-terminal-id)")).toBe(s.id);
  });
});

/** The rows of a screen as a terminal shows them after the output TEXT: a row is placed by `ESC [ row ; col H`,
 *  `ESC [ K` erases its end; the empty rows are cut. (The reader of test/unit/shell-resume-641.test.ts.) */
const rowsOf = (text: string): string[] => {
  const rows: string[][] = [];
  let row = 0;
  let col = 0;
  for (const token of text.matchAll(/\x1b\[(\d+);(\d+)H|\x1b\[[0-9;?]*[A-Za-z]|[^\x1b]+/g)) {
    if (token[1] !== undefined) {
      row = Number(token[1]) - 1;
      col = Number(token[2]) - 1;
    } else if (token[0] === "\x1b[K") {
      const cells = (rows[row] ??= []);
      cells.length = Math.min(cells.length, col);
    } else if (!token[0]!.startsWith("\x1b")) {
      const cells = (rows[row] ??= []);
      for (const ch of token[0]!) cells[col++] = ch;
    }
  }
  return rows.map((cells) => cells.map((c) => c ?? " ").join("").trimEnd()).filter((cells) => cells !== "");
};
const MODE_LINE = /--(NORMAL|TERMINAL)--/g;

describe("#681 — the real path: the embedded editor in a pseudo-terminal", () => {
  let home: string;
  let editor: PTYHandle | undefined;
  let raw: string;
  let ended: boolean;

  const modeLines = (): string[] => raw.match(MODE_LINE) ?? [];
  const type = async (text: string): Promise<void> => {
    for (const ch of text) { editor!.write(ch); await sleep(25); }
  };
  const screen = (): string[] => rowsOf(raw);

  test("by the bytes of a terminal: a program writes, C-\\ shows the view with what left its screen, gg and G walk it, i returns and the program answers", { timeout: 120_000 }, async () => {
    home = mkdtempSync(join(tmpdir(), "r681-home-"));
    raw = "";
    ended = false;
    writeFileSync(join(home, "note.md"), "# probe\n");
    try {
      editor = spawnPty({
        command: process.execPath,
        args: [MAIN, join(home, "note.md")],
        cwd: REPO,
        env: { TMAX_SOCKET: join(home, "s"), HOME: home, TMPDIR: home, TMAX_WORKSPACE_AUTOSAVE_MS: "2147483647", SHELL: "/bin/sh", TERM: "xterm-256color", PATH: process.env.PATH ?? "/usr/bin:/bin" },
        cols: 100,
        rows: 30,
      });
      editor.onOutput((data: string) => { raw += data; });
      editor.onExit(() => { ended = true; });
      await waitFor(modeLines, (m) => m.includes("--NORMAL--"), "the editor to start", 40_000);
      await sleep(400);
      await type(" !");
      await waitFor(modeLines, (m) => m.includes("--TERMINAL--"), "the terminal mode", 15_000);
      await sleep(1_200);
      // the capture of the shell comes through the pseudo-terminal itself: cat writes its bytes to the terminal
      await type(`cat ${join(FIXTURES, "shell-in-order.raw")}`);
      editor.write("\r");
      await waitFor(screen, (rows) => rows.includes("200") && rows.at(-2) === "sh-3.2$", "the end of the capture on the screen", 20_000);
      await sleep(800);
      const mark = raw.length;
      await type(CTRL_BACKSLASH);
      await waitFor(modeLines, (m) => m.at(-1) === "--NORMAL--", "the normal mode after C-\\", 10_000);
      await waitFor(() => screen().at(-1) ?? "", (row) => row.includes(VIEW), "the view on the status line", 10_000);
      // the view opens on the last line: the end of what the program wrote is on the screen
      await waitFor(screen, (rows) => rows.includes("200"), "the end of the view on the screen", 10_000);
      expect(screen().includes("200")).toBe(true);
      expect(raw.slice(mark)).toContain("--NORMAL--");
      // gg: the first line the program wrote, which had left the screen, is here
      await type("gg");
      await waitFor(screen, (rows) => rows.some((row) => row.includes("one line, printed in order")), "the first lines of the program in the view", 10_000);
      // G: the end again; i: the keys go back; the program answers
      await type("G");
      await waitFor(screen, (rows) => rows.includes("200") && rows.at(-2) === "sh-3.2$", "the end of the view", 10_000);
      await type("i");
      await waitFor(modeLines, (m) => m.at(-1) === "--TERMINAL--", "the terminal mode after i", 10_000);
      await type("echo written-after-the-return");
      editor.write("\r");
      await waitFor(() => (raw.slice(mark).match(/written-after-the-return/g) ?? []).length, (n) => n >= 3, "the answer of the program", 15_000);
      // back to the view: the line the program wrote after the return is in the view, in the normal mode
      const mark2 = raw.length;
      await type(CTRL_BACKSLASH);
      await waitFor(modeLines, (m) => m.at(-1) === "--NORMAL--", "the view again after C-\\", 10_000);
      await waitFor(screen, (rows) => rows.includes("written-after-the-return") && (rows.at(-1) ?? "").includes(VIEW), "the answer of the program in the view", 10_000);
      // a colour of the program on the screen: the match of grep --color is bold and red; the cells beside it carry the
      // background of the search only
      await type("/nobody");
      editor.write("\r");
      await type("zz");
      await waitFor(screen, (rows) => rows.some((row) => row.startsWith("11:nobody:")), "the line of grep in the view", 10_000);
      const grep = screenCells(raw.slice(mark2)).find((row) => row.slice(0, 10).map((c) => c.text).join("") === "11:nobody:");
      expect(grep).toBeDefined();
      // the background of the match of the search goes under the colour of the program (SPEC-421)
      expect(grep!.slice(3, 9).map((c) => c.codes.join(" "))).toEqual(Array(6).fill("\u001b[1m \u001b[38;2;205;0;0m \u001b[48;2;38;79;120m"));
      expect(grep!.slice(9, 20).every((c) => !c.codes.some((code) => code.startsWith("\u001b[38;") || code === "\u001b[1m"))).toBe(true);
    } finally {
      if (editor) {
        try { editor.kill(); } catch { /* already gone */ }
        editor = undefined;
        await waitFor(() => ended, (v) => v, "the editor to exit", 5_000).catch(() => undefined);
      }
      rmSync(home, { recursive: true, force: true });
    }
  });
});
