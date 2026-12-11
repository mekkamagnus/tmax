/**
 * @file help-no-text-lost-449.test.ts
 * @description #449 / SPEC-449 (RFC-054, piece 3, section 3.5; the measure M5): no text of a help page is lost
 * at the edge of the window. The buffer of the help keeps the whole text of its page and wraps its lines
 * where the window ends; the page of a variable in its line of one piece does not wrap, and is read to its
 * end by scrolling to the side.
 *
 * Three levels, each with its own proof:
 * 1. THE REAL PATH (H-9, H-10): the terminal client in a pseudo-terminal, on a daemon of this process
 *    (`test/helpers/tui-client-pty.ts`). The window changes its width; the page is read again.
 * 2. THE PAGE IN ITS WINDOW (H-2 to H-5): the render a capture of the daemon makes (`captureFrame`), read
 *    by `test/helpers/page-cells-449.ts`: the rows of a window are the lines of the page cut into rows.
 * 3. THE BUFFER AND THE KEYS (H-1, H-6 to H-8): in an editor with the real core bindings.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { PageSeen, groups, plain, reads, readsSideways, sidewaysRow } from "../helpers/page-cells-449.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";
import { sliceFromVisualOffset, sliceToVisualWidth, stringWidth } from "../../src/frontend/render/width.ts";
import { computeLayout } from "../../src/frontend/render/window-layout.ts";
import { wordWrapActive } from "../../src/frontend/render/buffer-lines.ts";

const D = "editor/commands/describe";
/** The widths of the RFC (its records B-page-narrow, B-page-medium, B-page-wide) and the rows of a terminal. */
const WIDTHS = [80, 120, 200] as const;
const ROWS = 24;

/** A T-Lisp form evaluated as a program evaluates it: in the global scope. Its answer as a plain value, or `ERROR …`. */
const ev = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { variant: string; message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.variant}: ${r.left?.message}`;
  const plainValue = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plainValue);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, w]) => [k, plainValue(w)]));
    if (x.type === "nil") return null;
    if ("value" in x) return x.value;
    return v;
  };
  return plainValue(r.right);
};
/** An editor with the real core bindings, on a small buffer. */
const open = async (): Promise<EditorFixture> => createEditorFixture({ initialContent: "one\ntwo\nthree\n", bufferName: "a.txt" });
/** Whether the buffer that is current wraps its lines: the answer of the renderer, which wraps a buffer
 *  that has visual-line or auto-fill. */
const wraps = (ed: Editor): boolean => wordWrapActive(ed.getState());
/** A capture of the daemon: what `tmax --capture --size WIDTHxROWS` shows, of the editor as it stands. The
 *  status line holds no message: a message covers the last row of the buffer. */
const capture = (ed: Editor, width: number, rows = ROWS): string[] => {
  executeTlisp(ed, '(progn (message "") nil)');
  return captureFrame(ed.getState(), width, rows);
};
/** The page as its captures show it, when the window scrolls a line at a time: the cursor goes down line
 *  by line, and each window is kept. Stops when every line is read, or at the end of the page. Returns the
 *  lines that no window reads whole and the number of the windows. */
const scrolled = (ed: Editor, page: string, width: number): { unread: number[]; windows: number } => {
  const seen = new PageSeen(page);
  const count = page.split("\n").length;
  let windows = 0;
  for (let line = 0; line <= count; line++) {
    executeTlisp(ed, `(progn (cursor-move ${line} 0) nil)`);
    seen.add(capture(ed, width), width);
    windows++;
    if (seen.unread().length === 0) break;
  }
  executeTlisp(ed, "(progn (cursor-move 0 0) nil)");
  return { unread: seen.unread(), windows };
};
/** The pages of the help, each with what shows it. */
const PAGES: [string, string][] = [
  ["the page of the mode, in a help buffer", `(progn (${D}/describe-function "help-follow") (${D}/describe-mode))`],
  ["the page of the mode, in a buffer of three lines", `(progn (switch-to-buffer "a.txt") (${D}/describe-mode))`],
  ["the page of a function, with the definition that runs", `(progn (switch-to-buffer "a.txt") (${D}/describe-function "help-follow"))`],
  ["the page of a function of TypeScript, whose docstring is one line", `(${D}/describe-function "cursor-move")`],
  ["the page of a special form", `(${D}/describe-function "if")`],
  ["the page of a macro evaluated live", `(progn (switch-to-buffer "a.txt") (${D}/describe-function "zz449-macro"))`],
  ["the page of a variable, its value broken where the window ends", `(${D}/describe-variable "help-buffer-name")`],
  ["the page of a variable that is not defined", `(${D}/describe-variable "zz449-nowhere")`],
  ["the page of a variable whose docstring is one line", `(${D}/describe-variable "zz449-documented")`],
  ["the page of a key", `(${D}/describe-key "RET")`],
  ["the page of apropos", `(${D}/apropos-run "help")`],
  ["the page of apropos-documentation", `(${D}/apropos-documentation-run "window")`],
  ["the page of helpgrep", `(${D}/helpgrep-run "describe-mode")`],
];

/** A macro and a variable defined for the pages of the test: the docstring of each is one line longer
 *  than a window. */
const defineThePagesOfTheTest = (ed: Editor): void => {
  executeTlisp(ed, '(defmacro zz449-macro (x) "Move the point of this editor to the line LINE and the column COLUMN, and show that line in its window: the page of the cursor is read after the move, and the rows of this description are longer than a window of two hundred cells when they are written on one line, as they are here." (list (quote cursor-move) x))');
  executeTlisp(ed, '(defvar zz449-documented 1 "The docstring of a variable defined for a test of the help: one line of about a hundred and sixty cells, more than a window of a hundred and twenty columns leaves after its gutter.")');
};
/** Forty words: a value that does not fit a window of 200 cells on one line. */
const WORDS = Array.from({ length: 40 }, (_, i) => `"word-number-${i}"`).join(" ");

describe("SPEC-449 H-2: M5, the whole page at 80, 120 and 200 columns", () => {
  for (const [label, form] of PAGES) {
    for (const width of WIDTHS) {
      test(`H-2 ${label} is read whole in a window of ${width} by ${ROWS}`, async () => {
        const fixture = await open();
        try {
          const ed = fixture.editor;
          executeTlisp(ed, `(defvar zz449-long (list ${WORDS}))`);
          defineThePagesOfTheTest(ed);
          ev(ed, form);
          expect(String(ev(ed, "(buffer-current)"))).toBe("*Help*");
          expect(["help", "helpgrep"]).toContain(String(ev(ed, "(major-mode-get)")));
          const page = String(ev(ed, "(buffer-text)"));
          expect({ width, wraps: wraps(ed) }).toEqual({ width, wraps: true });
          const { unread, windows } = scrolled(ed, page, width);
          expect({ width, lines: page.split("\n").length, windows, unread }).toEqual({ width, lines: page.split("\n").length, windows, unread: [] });
        } finally { fixture.dispose(); }
      }, 60_000);
    }
  }
});

describe("SPEC-449 H-2: the measure reads pages that do not fit", () => {
  test("H-2 the measure reads pages that do not fit: four have a line longer than 200 cells, five longer than a window of 120, and all but two longer than a window of 80", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      defineThePagesOfTheTest(ed);
      const longest: Record<string, number> = {};
      for (const [label, form] of PAGES) {
        ev(ed, form);
        longest[label] = Math.max(...String(ev(ed, "(buffer-text)")).split("\n").map((line) => stringWidth(line)));
      }
      const over = (cells: number): number => Object.values(longest).filter((n) => n > cells).length;
      expect({ over200: over(200), over120: over(114), over80: over(74) }).toEqual({ over200: 4, over120: 5, over80: PAGES.length - 2 });
    } finally { fixture.dispose(); }
  }, 60_000);
});

describe("SPEC-449 H-3: after v", () => {
  test("H-3 after v put a value on one line, the next page that is not the page of a variable wraps", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      executeTlisp(ed, `(defvar zz449-long (list ${WORDS}))`);
      executeTlisp(ed, `(${D}/describe-variable "zz449-long")`);
      executeTlisp(ed, `(${D}/help-value-toggle)`);
      expect(wraps(ed)).toBe(false);
      // the state of v stays t after the page is gone: only the page of a variable in its line of one piece does not wrap
      executeTlisp(ed, `(${D}/describe-function "help-follow")`);
      expect(wraps(ed)).toBe(true);
      executeTlisp(ed, `(${D}/describe-function "cursor-move")`);
      expect(wraps(ed)).toBe(true);
      // and a page of a variable opens with its value broken, and wraps, whatever v did before (SPEC-425, V-6)
      executeTlisp(ed, `(${D}/describe-variable "zz449-long")`);
      expect(wraps(ed)).toBe(true);
    } finally { fixture.dispose(); }
  }, 60_000);
});

describe("SPEC-449 H-3: auto-fill", () => {
  test("H-3 with auto-fill on in every buffer, the page of a variable in its line of one piece does not wrap; v again wraps; the other buffers keep auto-fill", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      executeTlisp(ed, '(progn (global-minor-mode-set "auto-fill" t) (switch-to-buffer "a.txt"))');
      expect(wraps(ed)).toBe(true);
      executeTlisp(ed, `(defvar zz449-long (list ${WORDS}))`);
      executeTlisp(ed, `(${D}/describe-variable "zz449-long")`);
      expect({ wraps: wraps(ed), fill: ev(ed, '(minor-mode-active-p "auto-fill")') }).toEqual({ wraps: true, fill: false });
      executeTlisp(ed, `(${D}/help-value-toggle)`);
      expect({ wraps: wraps(ed), fill: ev(ed, '(minor-mode-active-p "auto-fill")') }).toEqual({ wraps: false, fill: false });
      // what the window shows: the value is on one row that goes on past the edge
      const row = groups(capture(ed, 80), 80).find((g) => g.line === 2)!.rows[0]!.replace(/ +$/, "");
      expect({ begins: row.startsWith('zz449-long is ("'), ends: row.slice(-3) }).toEqual({ begins: true, ends: "..." });
      executeTlisp(ed, `(${D}/help-value-toggle)`);
      expect(wraps(ed)).toBe(true);
      // the page of a function does not wrap under auto-fill alone: the help wraps by visual-line only
      executeTlisp(ed, `(${D}/describe-function "help-follow")`);
      expect({ wraps: wraps(ed), fill: ev(ed, '(minor-mode-active-p "auto-fill")'), line: ev(ed, '(minor-mode-active-p "visual-line")') }).toEqual({ wraps: true, fill: false, line: true });
      executeTlisp(ed, '(switch-to-buffer "a.txt")');
      expect(ev(ed, '(minor-mode-active-p "auto-fill")')).toBe(true);
    } finally { fixture.dispose(); }
  }, 60_000);
});

describe("SPEC-449 H-4: the reader of a page", () => {
  // the rules of the reader, on rows written here: a row is a piece of the line and its padding
  test("H-4 a line is read from its rows: broken before a word, cut hard at the edge, a word longer than the row", () => {
    // the rows of a line as the renderer writes them: a break before a word keeps the space at the end of the row
    expect(reads("aaa bbb ccc", ["aaa  ", "bbb  ", "ccc  "], 5)).toBe(true);
    expect(reads("abcdefghij", ["abcd", "efgh", "ij  "], 4)).toBe(true);
    expect(reads("Enter opens [help-follow].", ["Enter opens ", "[help-follow", "].          "], 12)).toBe(true);
    expect(reads("ab cdefghij kl", ["ab  ", "cdef", "ghij", " kl "], 4)).toBe(true);
    expect(reads("one line", ["one line     "], 14)).toBe(true);
    expect(reads("", ["    "], 4)).toBe(true);
    // a row that a terminal wrote without its padding
    expect(reads("aaa bbb ccc", ["aaa", "bbb", "ccc"], 5)).toBe(true);
    // two spaces in the text at a break: the row breaks at its last space, and the next row begins with the other
    expect(reads("aa  bb", ["aa ", " bb"], 3)).toBe(true);
    // a wide character that does not fit the last cell of a row: the row is one cell short, whole characters only
    expect(reads("你好你", ["你好 ", "你   "], 5)).toBe(true);
    expect(reads("a你b你c", ["a你b ", "你c  "], 5)).toBe(true);
  });
  test("H-4 a line is not read when a row is missing, or a word of it is changed, cut or another", () => {
    expect(reads("aaa bbb ccc", ["aaa  ", "ccc  "], 5)).toBe(false); // the row of the middle word
    expect(reads("aaa bbb ccc", ["aaa  ", "bbb  "], 5)).toBe(false); // the last row
    expect(reads("aaa bbb ccc", ["aaa  ", "bbb  ", "ccd  "], 5)).toBe(false); // a word changed
    expect(reads("aaa bbb ccc", ["aaa  ", "bbb  ", "ccc ."], 5)).toBe(false); // a letter more at the end of a row
    expect(reads("abcdefghij", ["abcd", "efg "], 4)).toBe(false); // cut at the edge
    expect(reads("aaa bbb ccc", ["aaa  ", "bbb  ", "ccc  ", "xxx  "], 5)).toBe(false); // a row more
    expect(reads("aa  bb", ["aa ", "bb "], 3)).toBe(false); // the space that begins the second row
    expect(reads("aa  bb", ["aa ", " bbb"], 3)).toBe(false); // a letter more
    expect(reads("Enter opens [help-follow].", ["Enter opens ", "[help-fo    ", "llow].      "], 12)).toBe(false); // a word cut where the row was not full
    expect(reads("Enter opens [help-follow].", ["Enter opens ", "[help-follow", "].     x    "], 12)).toBe(false);
    // a row one cell short whose next character would have fit: the renderer does not break there
    expect(reads("你好你", ["你   ", "你好 "], 5)).toBe(false);
    expect(sidewaysRow("abcdefg", 0, 7).row.endsWith("...")).toBe(false);
  });
  test("H-4 the rows of a capture are grouped by their line, and the row past the end of the buffer is kept apart", () => {
    const frame = [" 1 │Mode: help", " 2 │", " 3 │Read-only navigation", "  ~ for *Help*", "  ~ ~", "  ~ ~", "--NORMAL--"];
    // the gutter of a number of one digit is four cells: a row has 36
    expect(groups(frame, 40)).toEqual([
      { line: 0, cw: 36, rows: ["Mode: help" + " ".repeat(26)] },
      { line: 1, cw: 36, rows: [" ".repeat(36)] },
      { line: 2, cw: 36, rows: ["Read-only navigation" + " ".repeat(16), "for *Help*" + " ".repeat(26)], maybeLast: "~" + " ".repeat(35) },
    ]);
    // a capture that begins in the middle of a line: its first rows have no number and are left out
    expect(groups(["  ~ for *Help*", " 4 │x"], 40).map((g) => g.line)).toEqual([3]);
    // the first row of the page at the edge: `...` where it goes on
    // the row of a window that does not wrap: a mark only where the line goes on past the cells of the row
    expect(sidewaysRow("abcdefghij", 0, 7).row).toBe("abcd...");
    expect(sidewaysRow("abcdefg", 0, 7).row).toBe("abcdefg"); // seven cells: no mark
    expect(sidewaysRow("abcde", 0, 7).row).toBe("abcde  ");
    expect(sidewaysRow("abcdefghijkl", 4, 7).row).toBe("«efghi»");
    expect(sidewaysRow("abcdefghij", 4, 7).row).toBe("«efghij"); // six cells are left: no mark
    expect(sidewaysRow("abcdefghij", 4, 8).row).toBe("«efghij ");
    expect(sidewaysRow("abcdefg", 4, 7).row).toBe("«efg   ");
    expect(sidewaysRow("abc", 0, 7).row).toBe("abc    ");
  });
});

describe("SPEC-449 H-3: the page of a variable in its line of one piece", () => {
  /** The page of `zz449-long`, and its line of one piece: LEFT is where the window begins, in cells. */
  const oneLine = async (ed: Editor): Promise<{ page: string; shots: Map<number, { left: number; row: string }[]>; cw: number }> => {
    const page = String(ev(ed, "(buffer-text)"));
    const shots = new Map<number, { left: number; row: string }[]>();
    let cw = 0;
    for (let left = 0; ; left += 20) {
      executeTlisp(ed, `(progn (viewport-left-set ${left}) (cursor-move 0 0) nil)`);
      for (const g of groups(capture(ed, 80), 80)) { cw = g.cw; shots.set(g.line, [...(shots.get(g.line) ?? []), ...g.rows.map((row) => ({ left, row }))]); }
      if (left >= 800) break;
    }
    executeTlisp(ed, "(progn (viewport-left-set 0) (cursor-move 0 0) nil)");
    return { page, shots, cw };
  };
  test("H-3 v: the value is on one line, the buffer does not wrap, and the window scrolled to the side shows every line to its end", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      executeTlisp(ed, `(defvar zz449-long (list ${WORDS}))`);
      executeTlisp(ed, `(${D}/describe-variable "zz449-long")`);
      expect(wraps(ed)).toBe(true);
      const broken = String(ev(ed, "(buffer-text)"));
      executeTlisp(ed, `(${D}/help-value-toggle)`);
      expect(wraps(ed)).toBe(false);
      const { page, shots, cw } = await oneLine(ed);
      // the value is on one line, however long: the page before it had the value on several lines
      expect(page.split("\n").length).toBeLessThan(broken.split("\n").length);
      const value = page.split("\n")[2]!;
      expect(value.startsWith("zz449-long is (")).toBe(true);
      expect(stringWidth(value)).toBeGreaterThan(600);
      // the first window shows the beginning of the value and says that the row goes on
      expect(shots.get(2)![0]!.row.endsWith("...")).toBe(true);
      const unread = page.split("\n").flatMap((line, n) => (readsSideways(line, shots.get(n)!, cw) ? [] : [n]));
      expect({ cw, unread }).toEqual({ cw, unread: [] });
      // v again: the page is broken where the window ends, and it wraps
      executeTlisp(ed, `(${D}/help-value-toggle)`);
      expect({ wraps: wraps(ed), text: String(ev(ed, "(buffer-text)")) === broken }).toEqual({ wraps: true, text: true });
    } finally { fixture.dispose(); }
  }, 60_000);

  test("H-3 the history gives each page the wrap of its state", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      executeTlisp(ed, `(defvar zz449-long (list ${WORDS}))`);
      executeTlisp(ed, `(${D}/describe-function "help-follow")`);
      expect(wraps(ed)).toBe(true);
      executeTlisp(ed, `(${D}/describe-variable "zz449-long")`);
      executeTlisp(ed, `(${D}/help-value-toggle)`);
      expect(wraps(ed)).toBe(false);
      executeTlisp(ed, `(${D}/help-back)`);
      expect({ page: String(ev(ed, "(buffer-line 0)")), wraps: wraps(ed) }).toEqual({ page: "Function: help-follow", wraps: true });
      executeTlisp(ed, `(${D}/help-forward)`);
      expect({ page: String(ev(ed, "(buffer-line 0)")), wraps: wraps(ed) }).toEqual({ page: "Variable: zz449-long", wraps: false });
      executeTlisp(ed, `(${D}/help-back)`);
      expect(wraps(ed)).toBe(true);
    } finally { fixture.dispose(); }
  }, 60_000);
});

describe("SPEC-449 H-5: the page of a mode after v", () => {
  test("H-5 v shows the keys of the other major modes: the page written again wraps, and the list is read whole at 80 columns", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      executeTlisp(ed, `(progn (${D}/describe-function "help-follow") (${D}/describe-mode))`);
      const hidden = String(ev(ed, "(buffer-text)"));
      executeTlisp(ed, `(${D}/help-value-toggle)`);
      const page = String(ev(ed, "(buffer-text)"));
      expect(page.split("\n").length - hidden.split("\n").length).toBeGreaterThan(50);
      expect({ wraps: wraps(ed), ...scrolled(ed, page, 80) }).toEqual({ wraps: true, unread: [], windows: expect.any(Number) });
      executeTlisp(ed, `(${D}/help-value-toggle)`);
      expect({ wraps: wraps(ed), text: String(ev(ed, "(buffer-text)")) === hidden }).toEqual({ wraps: true, text: true });
    } finally { fixture.dispose(); }
  }, 60_000);
});

describe("SPEC-449 H-1, H-6, H-7: the buffer and the keys", () => {
  test("H-1 a page keeps its whole text: nothing of the page is broken or cut in the buffer", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      executeTlisp(ed, `(progn (${D}/describe-function "help-follow") (${D}/describe-mode))`);
      const page = String(ev(ed, "(buffer-text)"));
      // the text the page is composed of is the text of the buffer: the function that returns the text and the command that shows it are one composition
      expect(page.startsWith("Mode: help\n\n")).toBe(true);
      expect(page).toBe(String(ev(ed, `(${D}/help-mode-text)`)));
      expect(ev(ed, '(buffer-read-only-p "*Help*")')).toBe(true);
      // the longest line is longer than the window and is one line of the buffer
      expect(Math.max(...page.split("\n").map((line) => line.length))).toBeGreaterThan(200);
    } finally { fixture.dispose(); }
  });

  test("H-6 no other buffer wraps, or stops wrapping, after a page of the help was shown", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      const before = String(ev(ed, "(minor-mode-list-active)"));
      expect(before).not.toContain("visual-line");
      executeTlisp(ed, `(${D}/describe-function "help-follow")`);
      expect(wraps(ed)).toBe(true);
      executeTlisp(ed, '(switch-to-buffer "a.txt")');
      expect({ wraps: wraps(ed), modes: String(ev(ed, "(minor-mode-list-active)")) }).toEqual({ wraps: false, modes: before });
      // the person's answer outside the help, truncate-lines everywhere: the other buffers keep it
      executeTlisp(ed, '(progn (global-minor-mode-set "truncate-lines" t) (switch-to-buffer "a.txt"))');
      expect(ev(ed, '(minor-mode-active-p "truncate-lines")')).toBe(true);
      executeTlisp(ed, `(${D}/describe-function "help-follow")`);
      expect({ helpWraps: wraps(ed), helpTruncates: ev(ed, '(minor-mode-active-p "truncate-lines")') }).toEqual({ helpWraps: true, helpTruncates: false });
      executeTlisp(ed, '(switch-to-buffer "a.txt")');
      expect({ wraps: wraps(ed), truncates: ev(ed, '(minor-mode-active-p "truncate-lines")') }).toEqual({ wraps: false, truncates: true });
      // and the person's answer the other way, visual-line and auto-fill everywhere: the other buffers keep them
      executeTlisp(ed, '(progn (global-minor-mode-set "truncate-lines" nil) (global-minor-mode-set "visual-line" t) (global-minor-mode-set "auto-fill" t) (switch-to-buffer "a.txt"))');
      expect({ wraps: wraps(ed), fill: ev(ed, '(minor-mode-active-p "auto-fill")') }).toEqual({ wraps: true, fill: true });
      executeTlisp(ed, `(${D}/describe-variable "help-buffer-name")`);
      executeTlisp(ed, `(${D}/help-value-toggle)`);
      expect(wraps(ed)).toBe(false); // the page of a variable in its line of one piece does not wrap, though every buffer does
      executeTlisp(ed, '(switch-to-buffer "a.txt")');
      expect({ wraps: wraps(ed), fill: ev(ed, '(minor-mode-active-p "auto-fill")') }).toEqual({ wraps: true, fill: true });
    } finally { fixture.dispose(); }
  }, 60_000);

  test("H-6 SPC v turns the wrap of the help buffer off, and the next page shown turns it on", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      executeTlisp(ed, `(${D}/describe-function "help-follow")`);
      await ed.handleKey(" ");
      await ed.handleKey("v");
      expect(wraps(ed)).toBe(false);
      executeTlisp(ed, `(${D}/describe-function "cursor-move")`);
      expect(wraps(ed)).toBe(true);
    } finally { fixture.dispose(); }
  }, 60_000);

  test("H-7 in a window of 80 by 24, Tab puts the cursor inside the first name in brackets of each of sixty lines of the page of the mode; 56 of the sixty lines are below the first window (which ends at its 17th line), and each name is on the screen when the cursor is in it; Enter on the last opens its page", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      executeTlisp(ed, `(progn (${D}/describe-function "help-follow") (${D}/describe-mode))`);
      const count = (ev(ed, `(length (${D}/help-references-list))`)) as number;
      expect(count).toBeGreaterThan(60);
      const references = (ev(ed, `(${D}/help-references-list)`) as [number, string][]).filter((r, i, all) => i === 0 || r[0] !== all[i - 1]![0]);
      expect(references.length).toBeGreaterThanOrEqual(60); // sixty lines that hold a reference: the walk does not come round
      // the first window: its last line, read before a key is pressed
      executeTlisp(ed, "(progn (cursor-move 0 0) nil)");
      const firstWindow = groups(capture(ed, 80), 80);
      const lastLineOfTheFirstWindow = firstWindow.at(-1)!.line;
      const linesOfTheSixty: number[] = [];
      for (let n = 0; n < 60; n++) {
        await ed.handleKey("Tab");
        // Tab walks the references of the page line by line: the first name of each line
        const [line, name] = references[n]!;
        const column = Number(ev(ed, "(cursor-column)"));
        // the cursor is inside the brackets of that name
        const at = String(ev(ed, `(buffer-line ${line})`)).indexOf(`[${name}]`);
        expect({ n, line, cursor: Number(ev(ed, "(cursor-line)")) }).toEqual({ n, line, cursor: line });
        expect({ n, inside: at >= 0 && column > at && column <= at + name.length + 1 }).toEqual({ n, inside: true });
        // the name is on the screen: a row of its line in the window shows it
        const rows = groups(capture(ed, 80), 80).filter((g) => g.line === line).flatMap((g) => g.rows.map((row) => plain(row)));
        expect({ n, onTheScreen: rows.some((row) => row.includes(name)) }).toEqual({ n, onTheScreen: true });
        linesOfTheSixty.push(line);
      }
      // the first window (a window of 24 rows at 80 columns) ends at its 17th line; 56 of the sixty lines are below it
      expect({ lastLineOfTheFirstWindow, below: linesOfTheSixty.filter((l) => l > lastLineOfTheFirstWindow!).length }).toEqual({ lastLineOfTheFirstWindow: 16, below: 56 });
      // Enter on the last one opens the page of that command
      const last = references[(60 - 1) % references.length]![1];
      await ed.handleKey("Enter");
      expect(String(ev(ed, "(buffer-line 0)"))).toBe(String(ev(ed, `(${D}/help-function-text "${last}")`)).split("\n")[0] ?? "");
    } finally { fixture.dispose(); }
  }, 60_000);
});

describe("SPEC-449 H-8: two panes", () => {
  test("H-8 in two panes of different widths, each pane shows the page at the width of the pane", async () => {
    const fixture = await open();
    try {
      const ed = fixture.editor;
      const width = 120;
      executeTlisp(ed, `(progn (${D}/describe-function "help-follow") (${D}/describe-mode) (split-window-right) (window-resize-width 12) nil)`);
      const page = String(ev(ed, "(buffer-text)"));
      const cells = computeLayout(ed.getState().windows!, width, ROWS, ed.getState().windowLayout);
      expect(cells.length).toBe(2);
      expect(cells[0]!.width).not.toBe(cells[1]!.width);
      // each pane is wide enough for the longest line of the page (286 cells) to take fewer rows than the window has
      expect(cells.every((c) => Math.ceil(286 / (c.width - 6)) < ROWS - 1)).toBe(true);
      expect(cells.map((c) => c.width).join(",")).toBe("77,42");
      const read: { pane: number; width: number; unread: number[] }[] = [];
      for (let pane = 0; pane < 2; pane++) {
        // the focus goes to the pane
        for (let tries = 0; Number(ev(ed, "(window-current)")) !== pane && tries < 4; tries++) executeTlisp(ed, "(window-next)");
        expect(Number(ev(ed, "(window-current)"))).toBe(pane);
        const cell = cells[pane]!;
        const seen = new PageSeen(page);
        const count = page.split("\n").length;
        for (let line = 0; line <= count; line++) {
          executeTlisp(ed, `(progn (cursor-move ${line} 0) nil)`);
          // the rows of the screen, cut to the cells of the pane
          seen.add(capture(ed, width).map((row) => sliceToVisualWidth(sliceFromVisualOffset(plain(row), cell.x), cell.width)), cell.width);
          if (seen.unread().length === 0) break;
        }
        read.push({ pane, width: cell.width, unread: seen.unread() });
      }
      expect(read.map((r) => r.width)).toEqual(cells.map((c) => c.width));
      expect(read.filter((r) => r.unread.length > 0)).toEqual([]);
    } finally { fixture.dispose(); }
  }, 60_000);
});

/** The real path (RFC-054-ORDER, step c: "for a key (`v`, `/`, Escape, a change of width) a real client"):
 *  the terminal client in a pseudo-terminal, on a daemon of this process. The terminal has more rows than the
 *  page has, so the whole page is on the screen at once; its width is that of the RFC. (On the wire of a real
 *  client the rows below the first ones are blank once the window has jumped, on any buffer: a limit of main,
 *  left to the user with piece 2 of #423.) */
describe("#449 — the real path: the terminal client in a pseudo-terminal", () => {
  const MODE_LINE = /--(?:[A-Z]+|M-X)--/;
  const rows = (f: ScreenFrame): string[] => f.text.split("\n");
  const lines = (f: ScreenFrame): string[] => rows(f).map((l) => l.replace(/^ *\d+ *│/, "").trimEnd());
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i449-home-"));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("help-no-text-lost-449-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
  });

  afterEach(async () => {
    await client?.stop();
    client = undefined;
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    restoreClientEnv(previousHome, previousAutosave);
    rmSync(isoHome, { recursive: true, force: true });
  });

  /** Start the client on a buffer of three lines, and wait until it takes a key. */
  const start = async (cols: number, rows: number): Promise<PtyTuiClient> => {
    executeTlisp((server as unknown as { editor: Editor }).editor, '(progn (buffer-create "notes.txt") (switch-to-buffer "notes.txt") (buffer-insert-at-position 0 0 "one two\\nthree\\nfour\\n") (cursor-move 0 0) nil)');
    const c = startTuiInPty(sockPath, isoHome, cols, rows);
    await c.waitForFrame(() => true, "the first frame of the client", c.mark());
    await c.takeKeys(); // no key of the test is written before the client takes one
    return c;
  };
  /** Press KEYS on the client and give the first screen they produce that PREDICATE accepts. */
  const press = async (c: PtyTuiClient, keys: string, what: string, predicate: (frame: ScreenFrame) => boolean): Promise<ScreenFrame> => {
    const mark = c.mark();
    c.write(keys);
    return c.waitForFrame(predicate, what, mark, 30_000);
  };
  const pageText = (): string => String(ev((server as unknown as { editor: Editor }).editor, "(buffer-text)"));
  /** What a screen shows of the page: the rows that end with `...` (a row cut at the edge) and the lines no window reads. */
  const read = (f: ScreenFrame, width: number, page: string): { cut: number; unread: number[] } => {
    const seen = new PageSeen(page);
    seen.add(rows(f), width);
    return { cut: rows(f).filter((r) => /\.\.\. *$/.test(r)).length, unread: seen.unread() };
  };

  /** The first row of LINE in a window of CW cells: the rule of the wrap written here once more, apart from the
   *  reader of a page. The longest beginning of the line whose characters fit the row; when it was cut inside
   *  a word, back to the last space of the row, which stays. */
  const firstRowOf = (line: string, cw: number): string => {
    let n = 0;
    while (n < line.length && stringWidth(line.slice(0, n + 1)) <= cw) n++;
    let row = line.slice(0, n);
    if (!/\s$/.test(row)) { const space = row.lastIndexOf(" "); if (space > 0) row = row.slice(0, space + 1); }
    return row.trimEnd();
  };
  /** A long line of the page of the mode of a plain buffer: its row differs at each width of the proof. */
  const LONG_LINE = "  #          [word-under-cursor-previous]";
  /** The cells of the gutter of the line numbers in a frame: the first row that begins with a number. */
  const gutterOf = (f: ScreenFrame): number => {
    const gutter = rows(f).map((l) => /^ *\d+ │/.exec(l)?.[0]).find((g) => g !== undefined);
    return gutter === undefined ? 0 : stringWidth(gutter);
  };
  /** The rows of a screen after the gutter of the line numbers. */
  const contentRows = (f: ScreenFrame): string[] => rows(f).map((l) => l.replace(/^ *\d+ │/, "").replace(/^ *~ /, "").trimEnd());
  /** The first row of a long line of the page in a frame of COLS columns. */
  const firstRowAt = (line: string, cols: number): string => firstRowOf(line, cols - 5);
  test("H-9 THE PROOF: the page of the mode is read whole at 80 columns, and again at 120 and at 200 after the window changes its width", async () => {
    client = await start(80, 420);
    const title = (f: ScreenFrame): boolean => lines(f).includes("Mode: fundamental");
    const first = await press(client, " hm", "the page of the mode on the screen", title);
    const page = pageText();
    const longLine = page.split("\n").find((l) => l.startsWith(LONG_LINE))!;
    // the row of that line at each width, as the wrap makes it: three rows, each another cut of the line
    const cuts = [80, 120, 200].map((cols) => firstRowAt(longLine, cols));
    expect(new Set(cuts).size).toBe(3);
    expect(cuts.map((c) => c.split(" ").at(-1))).toEqual(["plain", "the", "begins"]); // the gutter of the page is five cells in this editor
    expect({ at80: gutterOf(first), longLineCells: stringWidth(longLine) }).toEqual({ at80: 5, longLineCells: 286 });
    /** The frame drawn for the width COLS: the row of the long line of the page is the row the wrap makes at that width. */
    const drawnAt = (cols: number) => (f: ScreenFrame): boolean => title(f) && contentRows(f).includes(firstRowAt(longLine, cols));
    expect(drawnAt(80)(first)).toBe(true);
    expect(first.text).toMatch(/Wrap\)/); // the mode line names the mode that wraps the page
    expect({ at: 80, ...read(first, 80, page) }).toEqual({ at: 80, cut: 0, unread: [] });
    for (const [cols, rowsOfWindow] of [[120, 280], [200, 250], [80, 420]] as const) {
      // the mark is taken before the window changes its size, and the frame that is read is the one drawn for
      // the new width: a frame of the size before does not show the row that width makes
      const mark = client.mark();
      client.resize(cols, rowsOfWindow);
      const again = await client.waitForFrame(drawnAt(cols), `the page on the screen at ${cols} columns`, mark, 30_000);
      expect({ at: cols, ...read(again, cols, page) }).toEqual({ at: cols, cut: 0, unread: [] });
    }
  }, 120_000);

  test("H-9 two clients of different widths on one daemon show the same page, each read whole at its width", async () => {
    client = await start(80, 420);
    const title = (f: ScreenFrame): boolean => lines(f).includes("Mode: fundamental");
    await press(client, " hm", "the page of the mode on the screen", title);
    const page = pageText();
    const longLine = page.split("\n").find((l) => l.startsWith(LONG_LINE))!;
    // the whole page is on the screen (its last line, the line of the count) and the long line has its row at that width
    const drawnAt = (cols: number) => (f: ScreenFrame): boolean => title(f) && /v shows them/.test(f.text) && contentRows(f).includes(firstRowAt(longLine, cols));
    // a second terminal client attaches to the same daemon, in a window of 120 columns
    const second = startTuiInPty(sockPath, isoHome, 120, 280);
    try {
      const wide = await second.waitForFrame(drawnAt(120), "the same page on the second client, at 120 columns", second.mark(), 30_000);
      expect({ at: 120, ...read(wide, 120, page) }).toEqual({ at: 120, cut: 0, unread: [] });
      // the first client still shows the page at 80 columns
      const mark = client.mark();
      client.write("l");
      const narrow = await client.waitForFrame(drawnAt(80), "the page on the first client, at 80 columns", mark, 30_000);
      expect({ at: 80, ...read(narrow, 80, page) }).toEqual({ at: 80, cut: 0, unread: [] });
    } finally { await second.stop(); }
  }, 120_000);

  test("H-10 THE PROOF: on the page of a variable, v puts its value on one row and the window scrolled to the side shows it whole; v again breaks it where the window ends", async () => {
    executeTlisp((server as unknown as { editor: Editor }).editor, `(defvar zz449-long (list ${WORDS}))`);
    client = await start(80, 60);
    const title = (f: ScreenFrame): boolean => lines(f).includes("Variable: zz449-long");
    await press(client, " hvzz449-long\r", "the page of the variable on the screen", title);
    const broken = pageText();
    // the value is the third row of the screen: the title, an empty line, the value
    const valueRow = (f: ScreenFrame): string => rows(f)[2] ?? "";
    const oneLine = await press(client, "v", "the value on one row", (f) => title(f) && /\.\.\. *$/.test(valueRow(f)));
    const page = pageText();
    expect(page.split("\n").length).toBeLessThan(broken.split("\n").length);
    expect(page.split("\n")[2]!.startsWith("zz449-long is (")).toBe(true);
    // the window scrolls to the side: each step keeps the row of every line
    const shots = new Map<number, { left: number; row: string }[]>();
    let cw = 0;
    let left = -1;
    const keep = (f: ScreenFrame, at: number): void => {
      for (const g of groups(rows(f), 80)) { cw = g.cw; shots.set(g.line, [...(shots.get(g.line) ?? []), ...g.rows.map((row) => ({ left: at, row }))]); }
    };
    keep(oneLine, 0);
    const editor = () => (server as unknown as { editor: Editor }).editor;
    const where = (): number => Number(ev(editor(), "(viewport-left-get)"));
    for (let step = 0; step < 30; step++) {
      // zl scrolls the window by half its width. The frame that is kept is the one that shows the row
      // the window draws from where it begins then: the client draws more than one frame for a press.
      const before = where();
      const at = client.mark();
      client.write("zl");
      const f = await client.waitForFrame((frame) => where() > before && groups(rows(frame), 80).some((g) => g.line === 2 && g.rows[0]!.replace(/ +$/, "") === sidewaysRow(page.split("\n")[2]!, where(), g.cw).row.replace(/ +$/, "")), "the window scrolled to the side", at, 30_000);
      left = where();
      keep(f, left);
      if (!/»/.test(valueRow(f))) break;
    }
    const unread = page.split("\n").flatMap((line, n) => (readsSideways(line, shots.get(n)!, cw) ? [] : [n]));
    expect({ cw, left, unread }).toEqual({ cw, left, unread: [] });
    // v again: the page is the page first shown, on several rows, and it wraps
    const again = await press(client, "v", "the value broken where the window ends", (f) => title(f) && /Wrap\)/.test(f.text));
    expect({ cut: read(again, 80, broken).cut, unread: read(again, 80, broken).unread, text: pageText() === broken }).toEqual({ cut: 0, unread: [], text: true });
  }, 120_000);
});
