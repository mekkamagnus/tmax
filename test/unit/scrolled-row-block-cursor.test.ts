/**
 * @file scrolled-row-block-cursor.test.ts
 * @description #382 — in a row the editor has scrolled sideways, the block
 *   cursor sits on the cursor's character.
 *
 *   #497 changed that row. A scrolled row carries no mark before its text
 *   while the edge marks are off (it began with `«`); a `<` stands on the cell
 *   a wide character leaves when the cut falls inside it, as before; a `»`
 *   ends a row that goes on only with the marks on. And a cursor outside the
 *   window makes the window follow it (Neovim's curs_columns), so no row here
 *   has its cursor beyond an edge: where the old rows put the block on the
 *   `»`, the window now scrolls until the cursor is in it.
 *
 *   Each case renders the row, finds the cell the block is painted on and
 *   the cell the cursor's character is at (counted from the row's text,
 *   and from the hardware cursor's column), and asks that they are equal.
 */

import { describe, test, expect } from "bun:test";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import { renderBufferLines, getCursorScreenOffset } from "../../src/frontend/render/buffer-lines.ts";

function makeState(content: string, cursor: { line: number; column: number }, viewportLeft: number, showLineNumbers: boolean): EditorState {
  const buf = TextBufferImpl.create(content);
  return {
    currentBuffer: buf as any,
    cursorPosition: cursor,
    mode: "normal",
    statusMessage: "",
    viewportTop: 0,
    viewportLeft,
    config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers, relativeLineNumbers: false, wordWrap: false },
    commandLine: "",
    mxCommand: "",
    currentFilename: "note.md",
    currentMajorMode: "fundamental",
    activeMinorModes: [],
  };
}

const stripAnsi = (s: string): string => s.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
// Cells as the terminal counts them (the gutter's `│` is one cell wide, though its code point is high).
const cells = (t: string): number => Bun.stringWidth(t);

/** Where the block cursor is painted in a rendered row (the cursor face: 48;5;231), in cells. */
function blockCell(row: string): { cell: number; char: string } {
  const m = /\x1b\[48;5;231m([^\x1b]*)\x1b\[0m/.exec(row);
  if (!m) return { cell: -1, char: "" };
  return { cell: cells(stripAnsi(row.slice(0, m.index))), char: m[1]! };
}

describe("#382 — the block cursor in a row the editor has scrolled", () => {
  // The case of the issue: a line of 40 x, the cursor at column 25, the row scrolled by 10.
  const LINE = "x".repeat(40);

  for (const showLineNumbers of [false, true]) {
    for (const cursorColumn of [25, 10, 39]) {
      test(`the block sits on the cursor's character (cursor column ${cursorColumn}, ${showLineNumbers ? "with" : "without"} a gutter)`, () => {
        const state = makeState(LINE, { line: 0, column: cursorColumn }, 10, showLineNumbers);
        const rows = renderBufferLines(state, 80, 5);
        const row = rows[0]!;
        const block = blockCell(row);
        const stripped = stripAnsi(row);
        const gutterWidth = stripped.indexOf(LINE.slice(10, 14));
        // The row is the line from the character at column 10 on; the cursor's character is 10 columns further right.
        expect(gutterWidth).toBe(showLineNumbers ? 4 : 0);
        const expected = cursorColumn - 10;
        expect(block.cell).toBe(gutterWidth + expected);
        expect(block.char).toBe("x");
        // The character under the block is the cursor's: the 25th x of the line.
        expect(stripped.slice(gutterWidth, gutterWidth + expected)).toBe("x".repeat(expected));
        // The hardware cursor (what the terminal is told) is on the same cell.
        const hw = getCursorScreenOffset(state, 5, 80);
        expect(hw.col).toBe(block.cell);
        expect(hw.row).toBe(0);
      });
    }
  }

  test("a scrolled row that ends before the right edge: the block is on the cursor's character, no mark at either edge", () => {
    const state = makeState(LINE, { line: 0, column: 30 }, 30, false);
    const rows = renderBufferLines(state, 80, 5);
    const row = rows[0]!;
    const stripped = stripAnsi(row);
    expect(stripped.startsWith(LINE.slice(30))).toBe(true);
    expect(stripped.includes("<") || stripped.includes(">")).toBe(false);
    expect(blockCell(row)).toEqual({ cell: 0, char: "x" });
    expect(getCursorScreenOffset(state, 5, 80).col).toBe(0);
  });

  test("the cursor at the very first scrolled column: the block is on the first cell of the row", () => {
    const state = makeState(LINE, { line: 0, column: 10 }, 10, false);
    const rows = renderBufferLines(state, 80, 5);
    expect(blockCell(rows[0]!)).toEqual({ cell: 0, char: "x" });
    expect(getCursorScreenOffset(state, 5, 80).col).toBe(0);
  });

  test("an unscrolled row is as before: the block is on the cursor's cell, no mark", () => {
    const state = makeState(LINE, { line: 0, column: 25 }, 0, false);
    const rows = renderBufferLines(state, 80, 5);
    const row = rows[0]!;
    expect(stripAnsi(row).includes("<")).toBe(false);
    expect(blockCell(row)).toEqual({ cell: 25, char: "x" });
    expect(getCursorScreenOffset(state, 5, 80).col).toBe(25);
  });
});

describe("#382 — the same with a highlight", () => {
  const CYAN = { fg: "cyan" } as const;

  test("a highlighted row, scrolled, with the highlight crossing the cut: the block is on the cursor's character and no colour code is printed as text", () => {
    // Columns 0-11 are highlighted ("ab word word"); the cut is at column 4; the cursor is on
    // column 12, the blank right after the highlight.
    const line = "ab word word word word";
    const state = makeState(line, { line: 0, column: 12 }, 4, false);
    const rows = renderBufferLines(state, 80, 5, [[{ start: 0, end: 12, style: CYAN }]]);
    const row = rows[0]!;
    const stripped = stripAnsi(row);
    expect(stripped.startsWith("ord word")).toBe(true);
    // The highlight is really there: the colour code opens the row (the retained highlighted
    // characters are columns 4 to 11) and the run ends right where the block cursor is painted.
    expect(row.startsWith("\x1b[38;5;51m")).toBe(true);
    const run = /\x1b\[38;5;51m([^\x1b]+)\x1b\[0m/.exec(row);
    expect(run, "a coloured run").not.toBeNull();
    expect(run![1]).toBe(line.slice(4, 12));
    // The block is on the cursor's character: column 12 is the 9th cell of the content (4 scrolled away).
    const block = blockCell(row);
    expect(block).toEqual({ cell: 8, char: " " });
    expect(block.char).toBe(line[12]!);
    // No escape sequence was printed as text.
    expect(stripped.includes("[3") || stripped.includes("[4")).toBe(false);
    expect(getCursorScreenOffset(state, 5, 80).col).toBe(block.cell);
    // Without the highlight the same row puts the block on the same cell: the highlight changes nothing for the cursor.
    const plain = renderBufferLines(state, 80, 5)[0]!;
    expect(blockCell(plain)).toEqual(block);
  });

  /** The coloured text of a rendered row: the runs the cyan code opens, in order. */
  const cyanRuns = (row: string): string[] =>
    [...row.replace(/\x1b\[38;5;16m\x1b\[48;5;231m[^\x1b]*\x1b\[0m/, "").matchAll(/\x1b\[38;5;51m([^\x1b]*)/g)].map((m) => m[1]!);

  test("a highlight that lies wholly before the cut, or ends exactly at it, leaves no colour in the scrolled row", () => {
    const line = "abcdefghijklmno";
    for (const end of [3, 4]) {
      const state = makeState(line, { line: 0, column: 9 }, 4, false);
      const row = renderBufferLines(state, 20, 3, [[{ start: 0, end, style: CYAN }]])[0]!;
      expect(stripAnsi(row).startsWith("efgh")).toBe(true);
      expect(cyanRuns(row), `span [0, ${end})`).toEqual([]);
      const block = blockCell(row);
      expect(block).toEqual({ cell: 5, char: "j" });
      expect(getCursorScreenOffset(state, 3, 20).col).toBe(block.cell);
    }
  });

  test("a highlight that starts exactly at the cut colours the shown characters from the first one", () => {
    const line = "abcdefghijklmno";
    const state = makeState(line, { line: 0, column: 9 }, 4, false);
    const row = renderBufferLines(state, 20, 3, [[{ start: 4, end: 8, style: CYAN }]])[0]!;
    expect(stripAnsi(row).startsWith("efgh")).toBe(true);
    expect(cyanRuns(row)).toEqual(["efgh"]);
    expect(getCursorScreenOffset(state, 3, 20).col).toBe(blockCell(row).cell);
  });

  test("a highlight that goes on past the right edge of the row colours the shown characters to the edge", () => {
    const line = "abcdefghijklmnopqrstuvwxyz";
    const state = makeState(line, { line: 0, column: 7 }, 4, false); // the cursor is on `h`
    const row = renderBufferLines(state, 10, 3, [[{ start: 0, end: 20, style: CYAN }]])[0]!;
    const stripped = stripAnsi(row);
    // 10 cells: the characters of columns 4 to 13, no mark (#497: before, `»` in the last cell).
    expect(stripped).toBe("efghijklmn");
    // The coloured text: the characters left of the block and those right of it, up to `n`.
    expect(cyanRuns(row)).toEqual(["efg", "ijklmn"]);
    const block = blockCell(row);
    expect(block).toEqual({ cell: 3, char: "h" });
    expect(getCursorScreenOffset(state, 3, 10).col).toBe(block.cell);
  });

  test("a highlight in a row that holds a wide character before the cut sits on its own characters", () => {
    // Indexes: a 0, b 1, 界 2, c 3, d 4, e 5, f 6, g 7, h 8. Cells: a 0, b 1, 界 2-3, c 4, d 5, e 6, f 7, g 8.
    const line = "ab界cdefghijkl";
    const state = makeState(line, { line: 0, column: 7 }, 4, false);
    const row = renderBufferLines(state, 20, 3, [[{ start: 3, end: 7, style: CYAN }]])[0]!;
    expect(stripAnsi(row).startsWith("cdefg")).toBe(true);
    expect(cyanRuns(row)).toEqual(["cdef"]);
    // The cursor (column 8, `g`) is right after the highlight: cell 4 of the content.
    expect(blockCell(row)).toEqual({ cell: 4, char: "g" });
    expect(getCursorScreenOffset(state, 3, 20).col).toBe(4);
  });
});

describe("#382 — a cut inside a wide character", () => {
  // Cells: a 0, b 1, 界 2-3, c 4, d 5, e 6 ...
  const LINE = "ab界cdefghijklmnop";

  test("the cut drops the wide character, a `<` stands on the cell it leaves, and the block is on the cursor's character", () => {
    for (const showLineNumbers of [false, true]) {
      const state = makeState(LINE, { line: 0, column: 4 }, 3, showLineNumbers); // the cursor is on `d`
      const rows = renderBufferLines(state, 20, 3);
      const row = rows[0]!;
      const stripped = stripAnsi(row);
      const content = stripped.slice(stripped.indexOf("<cd"));
      expect(content.startsWith("<cd")).toBe(true);
      const block = blockCell(row);
      expect(block.char).toBe("d");
      // Cells of the content: `<` 0, `c` 1, `d` 2.
      expect(block.cell).toBe(cells(stripped.slice(0, stripped.indexOf("<cd"))) + 2);
      expect(getCursorScreenOffset(state, 3, 20).col).toBe(block.cell);
    }
  });

  test("the cut at the wide character's first cell keeps it, and the cursor's cell is counted from there", () => {
    const state = makeState(LINE, { line: 0, column: 4 }, 2, false);
    const row = renderBufferLines(state, 20, 3)[0]!;
    expect(stripAnsi(row).startsWith("界")).toBe(true);
    // Cells: `界` 0-1, `c` 2, `d` 3.
    expect(blockCell(row)).toEqual({ cell: 3, char: "d" });
    expect(getCursorScreenOffset(state, 3, 20).col).toBe(3);
  });

  test("the cursor on the wide character the cut would drop: the window comes back one cell and the block is on it", () => {
    // #497: the cursor is on the wide character (column 2, cells 2 and 3) and the first visible column, 3, cuts
    // it: the view follows the cursor by one cell, and the row begins with the wide character. (Before: `«`
    // and `c`, the block on `c`.)
    const state = makeState(LINE, { line: 0, column: 2 }, 3, false);
    const row = renderBufferLines(state, 20, 3)[0]!;
    expect(stripAnsi(row).startsWith("界")).toBe(true);
    expect(blockCell(row)).toEqual({ cell: 0, char: "界" });
    expect(getCursorScreenOffset(state, 3, 20).col).toBe(0);
  });

  test("the cursor on the character after the wide one the cut drops: a `<` stands on the cell it leaves and the block is on the cursor's character", () => {
    // as in Neovim: the first visible column, 3, falls inside the wide character, which is not drawn
    const state = makeState(LINE, { line: 0, column: 3 }, 3, false);
    const row = renderBufferLines(state, 20, 3)[0]!;
    expect(stripAnsi(row).startsWith("<cd")).toBe(true);
    expect(blockCell(row)).toEqual({ cell: 1, char: "c" });
    expect(getCursorScreenOffset(state, 3, 20).col).toBe(1);
  });

  test("a cut at a combining mark drops the base with it: the block is on the cursor's character", () => {
    // Columns: a 0, b 1, e 2, its mark 3, c 4, d 5. Cells: a 0, b 1, e 2, c 3.
    const line = "abe\u0301cdefghijklmnop";
    const state = makeState(line, { line: 0, column: 4 }, 3, false); // the cursor is on `c`
    const row = renderBufferLines(state, 20, 3)[0]!;
    expect(stripAnsi(row).startsWith("cd")).toBe(true);
    expect(blockCell(row)).toEqual({ cell: 0, char: "c" });
    expect(getCursorScreenOffset(state, 3, 20).col).toBe(0);
  });
});

describe("#382 — a narrow screen, and in a split screen", () => {
  const LINE = "x".repeat(40);

  for (const showLineNumbers of [false, true]) {
    test(`a narrow screen: the block is on the cursor's character (${showLineNumbers ? "with" : "without"} a gutter)`, () => {
      const state = makeState(LINE, { line: 0, column: 25 }, 10, showLineNumbers);
      const rows = renderBufferLines(state, 20, 3);
      const row = rows[0]!;
      const stripped = stripAnsi(row);
      const gutter = stripped.indexOf(LINE.slice(10, 14));
      // Without a gutter the row (20 cells) shows the characters of cells 10 to 29; with a gutter it has 16
      // cells and shows those of cells 10 to 25. The cursor's character (cell 25) is the 16th cell of the text:
      // the block is on it in both, and the hardware cursor with it.
      expect(gutter).toBe(showLineNumbers ? 4 : 0);
      expect(blockCell(row)).toEqual({ cell: gutter + 15, char: "x" });
      expect(getCursorScreenOffset(state, 3, 20).col).toBe(gutter + 15);
    });
  }

  test("the cursor beyond the right edge of a scrolled row: the window follows it and the block is on its character", () => {
    // #497: the cursor (cell 39) is ten cells beyond the row of 20 scrolled by 10 — half the window: the view
    // puts it in the middle, at column 29. The row shows the characters of cells 29 to 39 and padding.
    // (Before: the block went on the row's last unit, the `»`.)
    const state = makeState(LINE, { line: 0, column: 39 }, 10, false);
    const row = renderBufferLines(state, 20, 3)[0]!;
    expect(stripAnsi(row)).toBe("x".repeat(11) + " ".repeat(9));
    const block = blockCell(row);
    expect(block).toEqual({ cell: 10, char: "x" });
    expect(getCursorScreenOffset(state, 3, 20).col).toBe(10);
  });

  test("in a split screen the focused pane is scrolled too: its block is on the cursor's character", () => {
    const buffer = TextBufferImpl.create(LINE + "\nsecond");
    const other = TextBufferImpl.create("other pane\n");
    const windows = [
      { id: "w0", buffer, cursorLine: 0, cursorColumn: 12, viewportTop: 0, viewportLeft: 0, splitType: "vertical" as const, width: 19 },
      { id: "w1", buffer: other, cursorLine: 0, cursorColumn: 0, viewportTop: 0, viewportLeft: 0, splitType: "vertical" as const, width: 19 },
    ];
    const base = makeState(LINE, { line: 0, column: 12 }, 10, false);
    const state = { ...base, currentBuffer: buffer, windows, currentWindowIndex: 0, windowWrap: { w0: false, w1: false } } as unknown as EditorState;
    const rows = renderBufferLines(state, 40, 3);
    const row = rows[0]!;
    const stripped = stripAnsi(row);
    // The pane shows the line from the tenth character on, with no mark (#497: before, `«`).
    expect(stripped.startsWith(LINE.slice(10, 13))).toBe(true);
    const block = blockCell(row);
    expect(block.char).toBe("x");
    // The cursor's character is the third cell of the content.
    expect(block.cell).toBe(2);
    // (The hardware cursor is not checked here: `getCursorScreenOffset` places it for a single
    // window only, and the client uses it as it is in a split screen too — a limitation that
    // existed before this change. The block is what this test can check.)
  });
});

describe("#382 — a scroll that lies past the end of the line", () => {
  test("the window comes back for the cursor: more than half a window away, it goes to the first column; the block is on the padding after the line", () => {
    // #497: the cursor (cell 4, one past the line) is sixteen cells left of the first visible column, 20: more
    // than half a window. Neovim's curs_columns puts such a cursor in the MIDDLE of the window, which here is the
    // first column. (Before: the row showed the marker only, the block on it.)
    for (const showLineNumbers of [false, true]) {
      const state = makeState("test", { line: 0, column: 4 }, 20, showLineNumbers);
      const row = renderBufferLines(state, 20, 3)[0]!;
      const stripped = stripAnsi(row);
      const gutter = stripped.slice(0, showLineNumbers ? 4 : 0);
      expect(stripped.slice(gutter.length).trim()).toBe("test");
      const block = blockCell(row);
      expect(block).toEqual({ cell: cells(gutter) + 4, char: " " });
      expect(getCursorScreenOffset(state, 3, 20).col).toBe(block.cell);
    }
  });
});
