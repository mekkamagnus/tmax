/**
 * @file tab-stops-503.test.ts
 * @description #503 — a tab counts to the next tab stop in the width of a row. One model in the width module gives
 * a tab the cells from the one it starts on to the next multiple of the width of a tab (8 by default), and every
 * place that measures a row reads it: the cells of the row, the column of the cursor on the screen, the first
 * visible column and the cells a highlight paints.
 *
 * The rows of the table of Neovim that hold a tab are in the three files of #497 (they run since #503); this
 * file reads what the table cannot: a highlight, the block cursor, the ghost text, the rows of a buffer that
 * wraps, the setting and its door. Where a number here is Neovim's, the comment says so (the record of #503).
 *
 * THE FIRST OPTION OF EACH OPEN POINT of the spec is what is built (SPEC-503, Open): the setting is
 * `tab-width-set` / `tab-width-get` (8 by default), a tab in a row is blanks, the column of the cursor inside a
 * tab is its LAST cell and the block is one cell there, the rows that wrap follow the same model.
 */

import { describe, expect, test } from "bun:test";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { EditorState, HighlightSpan, Window } from "../../src/core/contracts/editor.ts";
import { Validators } from "../../src/core/contracts/editor.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createStandaloneInterpreter } from "../../src/tlisp/profiles/standalone.ts";
import {
  getCursorScreenOffset, getWrappedCursorColumn, getWrappedCursorRow, getWrappedViewportTop, renderBufferLines,
} from "../../src/frontend/render/buffer-lines.ts";
import { cursorCellsOf, columnAtCell, windowRow } from "../../src/frontend/render/horizontal-scroll.ts";
import { displayLineOf, stringWidth, tabWidthOf } from "../../src/frontend/render/width.ts";
import { bufferText, createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { MockTerminal } from "../mocks/terminal.ts";
import { cells as cellsOf, colour, plainText } from "../helpers/terminal-screen.ts";

const TABLINE = "col1\tcol2\tcol3\tcol4\tcol5\tcol6\tcol7\tcol8";
const TAB4LINE = "ab\tcdef\tghij\tklmn\tmnop\tqrst";
const TABWRAP = "aaaaaaaa\tbbbbbbbbbbbb";
const HEIGHT = 8;
const RED = "#ff0000";
const CURSOR_FG = "\x1b[38;5;16m";
const CURSOR_BG = "\x1b[48;5;231m";
const TIMEOUT = 120_000;

interface Options {
  cursor?: { line: number; column: number };
  modes?: string[];
  viewportLeft?: number;
  tabWidth?: number;
  lineNumbers?: boolean;
  ghost?: string;
  searchMatches?: EditorState["searchMatches"];
}

/** The state of a frame: the lines of a buffer, the cursor, and what a row reads in the config and the modes. */
const stateOf = (lines: string[], options: Options = {}): EditorState => {
  const cursor = options.cursor ?? { line: 0, column: 0 };
  const state: EditorState = {
    currentBuffer: TextBufferImpl.create(lines.join("\n")) as EditorState["currentBuffer"],
    cursorPosition: cursor,
    mode: "normal",
    statusMessage: "",
    viewportTop: 0,
    viewportLeft: options.viewportLeft ?? 0,
    config: {
      theme: "dark", tabSize: 4, autoSave: false, keyBindings: {}, maxUndoLevels: 100,
      showLineNumbers: options.lineNumbers ?? false, relativeLineNumbers: false, wordWrap: false,
      ...(options.tabWidth === undefined ? {} : { tabWidth: options.tabWidth }),
    },
    commandLine: "",
    mxCommand: "",
    currentFilename: "case.txt",
    currentMajorMode: "fundamental",
    activeMinorModes: options.modes ?? [],
  };
  if (options.ghost !== undefined) {
    (state as { ghostText?: string }).ghostText = options.ghost;
    (state as { ghostAnchor?: { line: number; column: number } }).ghostAnchor = cursor;
  }
  if (options.searchMatches) (state as { searchMatches?: EditorState["searchMatches"] }).searchMatches = options.searchMatches;
  return state;
};

/** The rows of the text area of a frame, without their codes and the gutter of the line numbers, padded to the width. */
const textRows = (state: EditorState, width: number, spans?: HighlightSpan[][]): string[] => {
  const rows = renderBufferLines(state, width, HEIGHT, spans);
  // the gutter of the line numbers ends with its `│`; without the mode there is no gutter
  const at = plainText(rows[0]!).indexOf("│");
  const off = at === -1 ? 0 : at + 1;
  return rows.map((row) => plainText(row).slice(off));
};

/** The cells of the text area of a row of a frame, by their CELL (from 0): a wide character takes two and
 *  stands on its first. The gutter of the line numbers is taken off. */
const textCells = (row: string): { cell: number; codes: string[] }[] => {
  const off = plainText(row).indexOf("│") === -1 ? 0 : plainText(row).indexOf("│") + 1;
  const out: { cell: number; codes: string[] }[] = [];
  let cell = 0;
  for (const unit of cellsOf(row)) {
    if (cell >= off) out.push({ cell: cell - off, codes: unit.codes });
    cell += stringWidth(unit.text);
  }
  return out;
};

/** The columns of the text area whose cells carry a FOREGROUND colour (a token, a face): the cursor's block is
 *  not a token. */
const tokenColumns = (state: EditorState, width: number, spans: HighlightSpan[][], row: number): number[] =>
  textCells(renderBufferLines(state, width, HEIGHT, spans)[row]!).filter((unit) => colour({ text: "", codes: unit.codes }) && !unit.codes.includes(CURSOR_FG)).map((unit) => unit.cell);

/** The columns of the text area whose cell is the block of the cursor. */
const blockColumns = (state: EditorState, width: number): number[] =>
  renderBufferLines(state, width, HEIGHT).flatMap((row) => textCells(row).filter((unit) => unit.codes.includes(CURSOR_FG) && unit.codes.includes(CURSOR_BG)).map((unit) => unit.cell));

describe("#503 — a row: a tab covers the cells from the one it starts on to the next multiple of the width of a tab", () => {
  test("a row holds no tab character: a tab is the blanks it covers, and the row is the width of the text area", () => {
    for (const [line, expected] of [
      ["col1\tcol2", "col1    col2"], // the tab starts on cell 4: four cells (Neovim: the row of `tab-rows`)
      ["\tab\tc", "        ab      c"], // cells 0 to 7, then a tab from cell 10: six cells
      ["中\tb", "中      b"], // a wide character before: the tab starts on cell 2
      ["ab\tc", "ab      c"],
    ] as const) {
      const row = textRows(stateOf([line, "x"]), 20)[0]!;
      // padded to the width in CELLS (a wide character is one character and two cells)
      expect(JSON.stringify(row), line).toBe(JSON.stringify(expected + " ".repeat(20 - stringWidth(expected))));
      expect(stringWidth(row)).toBe(20);
    }
  });

  test("the gutter changes nothing: with the line numbers on, the text stands on the same cells as without them", () => {
    const plain = textRows(stateOf([TABLINE, "x"]), 20)[0]!;
    const numbered = textRows(stateOf([TABLINE, "x"], { lineNumbers: true }), 24)[0]!;
    expect(numbered).toBe(plain);
    expect(plainText(renderBufferLines(stateOf([TABLINE, "x"], { lineNumbers: true }), 24, HEIGHT)[0]!).startsWith(" 1 │col1    ")).toBe(true);
  });

  test("a tab in a pane beside another: each pane draws the tab by the width of a tab of the editor (round 1, F-1)", () => {
    // two panes on one buffer, as the test of the selection makes them: the first pane is the focused one
    const panes = (tabWidth: number | undefined): string[] => {
      const one = stateOf([TAB4LINE], tabWidth === undefined ? {} : { tabWidth });
      const buffer = one.currentBuffer!;
      const window = (id: string): Window => ({ id, buffer, cursorLine: 0, cursorColumn: 0, viewportTop: 0, viewportLeft: 0, splitType: "vertical" });
      const split: EditorState = { ...one, windows: [window("w-left"), window("w-right")], currentWindowIndex: 0 };
      return renderBufferLines(split, 40, HEIGHT).map(plainText);
    };
    const row = (rows: string[], width: number): string => `ab${" ".repeat(width - 2)}cdef`;
    // the width of a tab 4: the first tab covers two cells; the default 8: six
    expect(panes(4)[0]!.split(row(panes(4), 4)).length).toBe(3); // twice in the first row of the screen
    expect(panes(undefined)[0]!.split(row(panes(undefined), 8)).length).toBe(3);
    expect(panes(4)[0]!.includes(row(panes(4), 8))).toBe(false);
    expect(panes(4).some((text) => text.includes("\t"))).toBe(false);
    // the same under wrap: the wrapped renderer of a pane that is not the focused one draws the tab by its cells too
    const wrapped = (tabWidth: number): string[] => {
      const one = stateOf([TABWRAP], { tabWidth, modes: ["visual-line"] });
      const buffer = one.currentBuffer!;
      const window = (id: string): Window => ({ id, buffer, cursorLine: 0, cursorColumn: 0, viewportTop: 0, viewportLeft: 0, splitType: "vertical" });
      const split: EditorState = { ...one, windows: [window("w-left"), window("w-right")], currentWindowIndex: 0 };
      return renderBufferLines(split, 26, HEIGHT).map(plainText);
    };
    // a pane of 13 columns: its text area is 12, and the screen shows the two panes on one row, a `│` between
    // them. Under the default the tab covers the cells 8 to 15: the first row is `aaaaaaaa` and four cells of
    // the tab, and the second row begins with the four cells of the tab that are left (as Neovim cuts it, the
    // record N5). With the width 4 the tab covers the cells 8 to 11 and ends with the first row: the second row
    // begins with the b's
    const secondRow = (tabWidth: number): string => wrapped(tabWidth)[1]!;
    expect(secondRow(8).startsWith("    bbbb")).toBe(true);
    expect(secondRow(8).includes("│   bbbb")).toBe(true); // the pane that is not focused, cut one cell shorter
    expect(secondRow(4).startsWith("bbbb")).toBe(true);
    expect(secondRow(4).includes("│bbbb")).toBe(true);
    expect(wrapped(4).some((text) => text.includes("\t"))).toBe(false);
  });

  test("a row of a pipe table with a tab: the cell is measured with the cells of its tab, so the table breaks where its rule says", () => {
    // the first line is 12 cells on the screen (the tab after `a` goes from the cell 2 to the cell 7) and the
    // text area is 11; the second line (5 cells) fits. The rule of the table breaks both rows BEFORE the pipe
    // that opens their second cell (the next row begins with that pipe, SPEC-417): the first piece of the first
    // line is 9 cells (`|a`, six of the tab, `b`), and the next row `|c|`. Measured without the cells of the tab
    // the rule would find the whole first line (7 characters) in the row, and the plain wrap would cut it
    // inside the tab: `|a      ` then `b|c|`
    expect(textRows(stateOf(["|a\tb|c|", "|x|y|"], { modes: ["visual-line"] }), 11).slice(0, 3)).toEqual(["|a      b  ", "|c|        ", "|x         "]);
  });

  test("the edge marks on a row with a tab: a line that is not scrolled ends in `..>` on the cells of its characters", () => {
    // the decision of the user for #497 ("Dots then >"): the last three cells of a row that goes on
    expect(textRows(stateOf([TABLINE, "x"], { modes: ["edge-marks"] }), 20)[0]).toBe("col1    col2    c..>");
  });

  test("a scrolled row: the row is cut at the first visible column, a tab cut by it leaves blanks or nothing", () => {
    for (const left of [0, 1, 4, 6, 12, 15, 19, 31, 59, 60]) {
      const row = windowRow(displayLineOf(TABLINE, 8).text, left, 20, false).text;
      expect(row.includes("\t"), `from ${left}`).toBe(false);
      expect(stringWidth(row), `from ${left}`).toBe(20);
    }
    expect(windowRow(displayLineOf(TABLINE, 8).text, 12, 20, false).text.startsWith("    col3")).toBe(true); // the cell 12 is inside the second tab
    expect(windowRow(displayLineOf(TABLINE, 8).text, 16, 20, false).text.startsWith("col3")).toBe(true);
  });

  test("the width of a tab set to 4: the row changes (Neovim, `set tabstop=4`: the row of `tab-ts4-rows`)", () => {
    expect(textRows(stateOf([TAB4LINE, "x"], { tabWidth: 4 }), 20)[0]).toBe("ab  cdef    ghij    ");
    expect(textRows(stateOf([TAB4LINE, "x"]), 20)[0]).toBe("ab      cdef    ghij");
  });

  test("a line without a tab is its own row: nothing of it changes", () => {
    const line = "the quick brown fox jumps";
    expect(textRows(stateOf([line, "x"]), 20)[0]).toBe("the quick brown fox ");
  });
});

describe("#503 — the cursor's column on the screen: before a tab it is the cell of its character, on a tab the last cell of the tab", () => {
  test("the terminal's cursor before a tab: `tab\\there`, the cursor on the h (column 4) is on cell 8, with and without the gutter", () => {
    expect(getCursorScreenOffset(stateOf(["tab\there"], { cursor: { line: 0, column: 4 } }), HEIGHT, 20).col).toBe(8);
    expect(getCursorScreenOffset(stateOf(["tab\there"], { cursor: { line: 0, column: 4 }, lineNumbers: true }), HEIGHT, 24).col).toBe(4 + 8);
    expect(getCursorScreenOffset(stateOf(["tab\there"], { cursor: { line: 0, column: 5 } }), HEIGHT, 20).col).toBe(9);
  });

  test("the terminal's cursor ON a tab is its last cell (Neovim: virtcol and wincol of a tab; the real TUI puts the cursor there)", () => {
    expect(getCursorScreenOffset(stateOf([TABLINE], { cursor: { line: 0, column: 4 } }), HEIGHT, 24).col).toBe(7);
    expect(getCursorScreenOffset(stateOf([TABLINE], { cursor: { line: 0, column: 9 } }), HEIGHT, 24).col).toBe(15);
    expect(getCursorScreenOffset(stateOf(["ab\tc"], { cursor: { line: 0, column: 2 } }), HEIGHT, 20).col).toBe(7);
  });

  test("the block on a tab is ONE cell, on its last cell; on a character after a tab it is that character", () => {
    expect(blockColumns(stateOf([TABLINE], { cursor: { line: 0, column: 4 } }), 24)).toEqual([7]);
    expect(blockColumns(stateOf([TABLINE], { cursor: { line: 0, column: 9 } }), 24)).toEqual([15]);
    expect(blockColumns(stateOf([TABLINE], { cursor: { line: 0, column: 5 } }), 24)).toEqual([8]);
    expect(blockColumns(stateOf([TABLINE], { cursor: { line: 0, column: 13 } }), 24)).toEqual([19]);
  });

  test("the cells of the cursor's character (the primitive `cursor-display-columns`): a tab gives its first and its last cell", () => {
    expect(cursorCellsOf(TABLINE, 4)).toEqual({ start: 4, end: 7 });
    expect(cursorCellsOf(TABLINE, 9)).toEqual({ start: 12, end: 15 });
    expect(cursorCellsOf(TABLINE, 5)).toEqual({ start: 8, end: 8 }); // a character of one cell
    expect(cursorCellsOf(TABLINE, 13)).toEqual({ start: 19, end: 19 }); // a character of one cell
    // past the end of the line: one empty cell after its last cell (the line is 60 cells)
    expect(cursorCellsOf(TABLINE, 39)).toEqual({ start: 60, end: 60 });
  });

  test("the character at a cell (the primitive `column-at-display-column`): a cell inside a tab is the tab", () => {
    expect(columnAtCell(TABLINE, 5)).toBe(4);
    expect(columnAtCell(TABLINE, 7)).toBe(4);
    expect(columnAtCell(TABLINE, 8)).toBe(5);
    expect(columnAtCell(TABLINE, 31)).toBe(19); // the tab before col5: the cells 28 to 31
    expect(columnAtCell(TABLINE, 60)).toBe(38); // past the end: the last character
  });

  test("in a buffer that wraps: the cursor after a tab that the row cut is on the next row, on the cell of its character", () => {
    // Neovim (the record, N5): `aaaaaaaa`, `    bbbbbbbb`, `bbbb`: the tab is cut across the first two rows
    const state = stateOf([TABWRAP], { cursor: { line: 0, column: 9 }, modes: ["visual-line"] });
    expect(textRows(state, 12).slice(0, 3)).toEqual(["aaaaaaaa    ", "    bbbbbbbb", "bbbb        "]);
    expect(getWrappedCursorRow(state, HEIGHT, 12)).toBe(1);
    expect(getWrappedCursorColumn(state, 12)).toBe(4);
    // the cursor ON the tab: its last cell is the fourth cell of the second row (Neovim: `tab-wrap-cursor-rows`)
    const onTab = stateOf([TABWRAP], { cursor: { line: 0, column: 8 }, modes: ["visual-line"] });
    expect(getWrappedCursorRow(onTab, HEIGHT, 12)).toBe(1);
    expect(getWrappedCursorColumn(onTab, 12)).toBe(3);
    expect(blockColumns(onTab, 12)).toEqual([3]);
  });
});

describe("#503 — a highlight after a tab paints the cells of its own characters", () => {
  test("a span over `col2` (the indexes 5 to 9) paints the cells 8 to 11 and no other", () => {
    const spans: HighlightSpan[][] = [[{ start: 5, end: 9, style: { fg: RED } }]];
    expect(tokenColumns(stateOf([TABLINE, "x"], { cursor: { line: 1, column: 0 } }), 24, spans, 0)).toEqual([8, 9, 10, 11]);
  });

  test("after a wide character and a tab; over a tab itself (its four cells); after two tabs", () => {
    const span = (start: number, end: number): HighlightSpan[][] => [[{ start, end, style: { fg: RED } }]];
    expect(tokenColumns(stateOf(["中\tcol2", "x"], { cursor: { line: 1, column: 0 } }), 24, span(2, 6), 0)).toEqual([8, 9, 10, 11]);
    expect(tokenColumns(stateOf(["col1\tcol2", "x"], { cursor: { line: 1, column: 0 } }), 24, span(4, 5), 0)).toEqual([4, 5, 6, 7]);
    expect(tokenColumns(stateOf(["col1\tcol2\tcol3", "x"], { cursor: { line: 1, column: 0 } }), 24, span(10, 14), 0)).toEqual([16, 17, 18, 19]);
  });

  test("on a scrolled row: the span is cut to the cells the row shows, counted with the cells of the tabs", () => {
    // the cells where each character of TABLINE starts, by its column (Neovim's row of `tab-rows`: every word is
    // four cells and every tab goes to the next multiple of 8): col1 0, col2 8, col3 16, col4 24, col5 32, col6 40
    const START: Record<number, number> = { 0: 0, 5: 8, 10: 16, 15: 24, 20: 32, 25: 40 };
    // the cursor on `col5` (the column 20, the cells 32 to 35): the view follows it to the middle, the first
    // column 32 - 10 = 22. A span over `col4` (the columns 15 to 18) stands on the cells 24 to 27, the cells 2
    // to 5 of the row; one over `col6` (25 to 28) on the cells 40 to 43: the row ends at 41, so 18 and 19 show
    const spans: HighlightSpan[][] = [[{ start: 15, end: 19, style: { fg: RED } }, { start: 25, end: 29, style: { fg: RED } }]];
    expect(tokenColumns(stateOf([TABLINE], { cursor: { line: 0, column: 20 } }), 20, spans, 0))
      .toEqual([...Array(4).keys()].map((i) => START[15]! - 22 + i).concat([START[25]! - 22, START[25]! - 22 + 1]));
  });

  test("a match of the search after a tab: its background is under the cells of its characters", () => {
    const match = { start: { line: 0, column: 5 }, end: { line: 0, column: 9 } };
    const rows = renderBufferLines(stateOf([TABLINE, "x"], { cursor: { line: 1, column: 0 }, searchMatches: [match] }), 24, HEIGHT);
    // the background is one whole code of the cell (`codes` is a list of whole sequences)
    const background = "\x1b[48;2;38;79;120m"; // #264f78
    expect(textCells(rows[0]!).filter((unit) => unit.codes.includes(background)).map((unit) => unit.cell)).toEqual([8, 9, 10, 11]);
  });

  test("the ghost text after a tab is spliced where the cursor's character stands, and the row keeps its width", () => {
    const row = textRows(stateOf(["\tcol2", "x"], { cursor: { line: 0, column: 1 }, ghost: "ZZZ" }), 20)[0]!;
    // the ghost goes before the character of the cursor (`c`, on the cell 8), as on any row
    expect(row).toBe("        ZZZcol2     ");
    expect(stringWidth(row)).toBe(20);
  });

  test("the ghost text with the cursor ON a tab goes after the tab, where the next character starts; the block stays on the tab's last cell (round 3)", () => {
    // the tab covers the cells 4 to 7 and the block is on its last cell; the ghost is the cells 8 to 10 and
    // `col2` follows it
    const row = textRows(stateOf(["col1\tcol2", "x"], { cursor: { line: 0, column: 4 }, ghost: "ZZZ" }), 20)[0]!;
    expect(row).toBe("col1    ZZZcol2     ");
    expect(stringWidth(row)).toBe(20);
    expect(blockColumns(stateOf(["col1\tcol2", "x"], { cursor: { line: 0, column: 4 }, ghost: "ZZZ" }), 20)).toEqual([7]);
  });

  test("in a buffer that wraps: each row paints its own part of the span, on the cells of its characters", () => {
    const line = "aaaaaaaa\tbbbb\tcccc";
    const spans: HighlightSpan[][] = [[{ start: 9, end: 13, style: { fg: RED } }, { start: 14, end: 18, style: { fg: RED } }]];
    const state = stateOf([line], { modes: ["visual-line"] });
    expect(textRows(state, 12).slice(0, 3)).toEqual(["aaaaaaaa    ", "    bbbb    ", "cccc        "]);
    expect(tokenColumns(state, 12, spans, 0)).toEqual([]);
    expect(tokenColumns(state, 12, spans, 1)).toEqual([4, 5, 6, 7]);
    expect(tokenColumns(state, 12, spans, 2)).toEqual([0, 1, 2, 3]);
  });

  test("the top of a wrapped buffer follows the cursor across a tab (the rows are counted with the tab's cells)", () => {
    // four lines of three rows each (Neovim's rows, the record N5), then the cursor's line (one row). In a
    // window of four rows the top is the fourth line (its three rows and the row of the cursor); in one of
    // seven rows the third (three rows more fit above)
    const lines = [TABWRAP, TABWRAP, TABWRAP, TABWRAP, "x"];
    const on = { modes: ["visual-line"] };
    expect(getWrappedViewportTop(stateOf(lines, { ...on, cursor: { line: 4, column: 0 } }), 4, 12)).toBe(3);
    expect(getWrappedViewportTop(stateOf(lines, { ...on, cursor: { line: 4, column: 0 } }), 7, 12)).toBe(2);
  });
});

/** A terminal of the fixture whose size the test sets. */
class SizedTerminal extends MockTerminal {
  size = { width: 80, height: 24 };
  override getSize(): { width: number; height: number } {
    return this.size;
  }
}

const text = (value: unknown): string => String((value as { value?: unknown }).value);
const number = (editor: EditorFixture["editor"], expression: string): number => Number(text(executeTlisp(editor, expression)));

describe("#503 — the first visible column and the setting, in an editor", () => {
  test("the three measures on a line with tabs: `cursor-display-columns`, `column-at-display-column`, `line-display-width`", async () => {
    const fixture: EditorFixture = await createEditorFixture({ initialContent: TABLINE });
    try {
      const { editor } = fixture;
      const cells = (): [number, number] => [number(editor, "(nth 0 (cursor-display-columns))"), number(editor, "(nth 1 (cursor-display-columns))")];
      executeTlisp(editor, "(cursor-move 0 4)");
      expect(cells()).toEqual([4, 7]);
      executeTlisp(editor, "(cursor-move 0 9)");
      expect(cells()).toEqual([12, 15]);
      executeTlisp(editor, "(cursor-move 0 13)");
      expect(cells()).toEqual([19, 19]);
      expect(number(editor, "(column-at-display-column 5)")).toBe(4);
      expect(number(editor, "(column-at-display-column 8)")).toBe(5);
      expect(number(editor, "(column-at-display-column 31)")).toBe(19); // the tab before col5
      expect(number(editor, "(line-display-width)")).toBe(60);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("the view follows the cursor across a tab: on the fifth word (the cell 32) of a text area of 20 columns, the first column is 22 after a key", async () => {
    // `followLeft`: the cursor at 32 in a window of 20 from the first column 0 is outside by 13, more than half
    // the window: it goes to the middle (32 - 10)
    const terminal = new SizedTerminal();
    const fixture: EditorFixture = await createEditorFixture({ initialContent: TABLINE, terminal });
    try {
      const { editor } = fixture;
      terminal.size = { width: 24, height: 24 }; // the gutter is 4 cells: the text area is 20
      executeTlisp(editor, "(cursor-move 0 20)");
      await editor.handleKey("j");
      expect(number(editor, "(viewport-left-get)")).toBe(22);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("`viewport-left-set` past the start of the cursor's tab moves the cursor on to the next character", async () => {
    const fixture: EditorFixture = await createEditorFixture({ initialContent: TABLINE });
    try {
      const { editor } = fixture;
      executeTlisp(editor, "(cursor-move 0 9)"); // the second tab: the cells 12 to 15
      expect(number(editor, "(viewport-left-set 14)")).toBe(14);
      expect(number(editor, "(cursor-column)")).toBe(10); // `col3`: the tab starts before the left edge
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("the setting: 8 by default; written and read by `tab-width-set` / `tab-width-get`; the row follows it", async () => {
    const fixture: EditorFixture = await createEditorFixture({ initialContent: TAB4LINE });
    try {
      const { editor } = fixture;
      expect(number(editor, "(tab-width-get)")).toBe(8);
      expect(text(executeTlisp(editor, "(tab-width-set 4)"))).toBe("4");
      expect(number(editor, "(tab-width-get)")).toBe(4);
      expect((editor.getState().config as { tabWidth?: number }).tabWidth).toBe(4);
      // the terminal is the text area (20) plus the gutter of the line numbers (4)
      const rows = renderBufferLines(editor.getState(), 24, HEIGHT).map(plainText);
      expect(rows[0]!.replace(/^ *\d* *│/, "")).toBe("ab  cdef    ghij    ");
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("the setting refuses what Neovim refuses: zero, a negative number and a fraction are refused and the setting keeps its value", async () => {
    // Neovim 0.11.2: `set tabstop=0` and `-1` answer E487 "Argument must be positive", `2.5` answers E521
    // (GRADE/503/nvim-refuse.out)
    const fixture: EditorFixture = await createEditorFixture({ initialContent: "ab\tcd" });
    try {
      const { editor } = fixture;
      const refused = (value: string): boolean => Either.isLeft(editor.getInterpreter().execute(`(tab-width-set ${value})`));
      for (const value of ["0", "-1", "2.5"]) expect(refused(value), value).toBe(true);
      expect(number(editor, "(tab-width-get)")).toBe(8);
      executeTlisp(editor, "(tab-width-set 3)");
      for (const value of ["0", "-1", "2.5"]) expect(refused(value), value).toBe(true);
      expect(number(editor, "(tab-width-get)")).toBe(3);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("the largest width of a tab is 9999, as in Neovim: 9999 is taken and 10000 is refused; a width of 1 makes a tab one cell (round 1, F-5)", async () => {
    // Neovim 0.11.2: `set tabstop=9999` is taken, `set tabstop=10000` answers E474 "Invalid argument"
    // (GRADE/503/nvim-cap2.out). Above a cap a setting would write a line of any size on the screen.
    const fixture: EditorFixture = await createEditorFixture({ initialContent: "\ta\tb" });
    try {
      const { editor } = fixture;
      expect(text(executeTlisp(editor, "(tab-width-set 9999)"))).toBe("9999");
      expect(Either.isLeft(editor.getInterpreter().execute("(tab-width-set 10000)"))).toBe(true);
      expect(number(editor, "(tab-width-get)")).toBe(9999);
      executeTlisp(editor, "(tab-width-set 1)");
      expect(number(editor, "(tab-width-get)")).toBe(1);
      // a tab of one cell: a blank for each tab of the line (the terminal is the text area of 20 plus the gutter of 4)
      expect(textRows(editor.getState(), 24)[0]).toBe(` a b${" ".repeat(16)}`);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("a config that comes from the wire or from a file of a workspace with a width above the cap, or not a whole number, is read as the default (round 1, F-5)", () => {
    expect(tabWidthOf({ tabWidth: 9999 })).toBe(9999);
    expect(tabWidthOf({ tabWidth: 10000 })).toBe(8);
    expect(tabWidthOf({ tabWidth: 100000000 })).toBe(8);
    expect(tabWidthOf({ tabWidth: 0 })).toBe(8);
    expect(tabWidthOf({ tabWidth: 2.5 })).toBe(8);
  });

  test("`l` crosses a tab as one character, onto it and off it; `h` comes back onto it; the terminal's cursor is on the tab's last cell (round 1, F-2)", async () => {
    const terminal = new SizedTerminal();
    const fixture: EditorFixture = await createEditorFixture({ initialContent: TABLINE, terminal });
    try {
      const { editor } = fixture;
      terminal.size = { width: 24, height: 24 }; // the gutter is 4 cells: the text area is 20
      // the character of the cursor and the column of the terminal's cursor (the gutter counted: 4 + the cell)
      const at = (): [number, number] => [number(editor, "(cursor-column)"), getCursorScreenOffset(editor.getState(), 24, 24).col];
      executeTlisp(editor, "(cursor-move 0 3)"); // the `1` of col1, on the cell 3
      expect(at()).toEqual([3, 4 + 3]);
      await editor.handleKey("l"); // onto the tab (the cells 4 to 7): its last cell
      expect(at()).toEqual([4, 4 + 7]);
      await editor.handleKey("l"); // onto `col2` (the cells 8 to 11)
      expect(at()).toEqual([5, 4 + 8]);
      await editor.handleKey("h"); // back onto the tab
      expect(at()).toEqual([4, 4 + 7]);
      await editor.handleKey("h"); // back onto `col1`
      expect(at()).toEqual([3, 4 + 3]);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("a pipe table of markdown with a tab in a cell: the padding is counted with the cells of the tab, so the pipes of the rows stand on one cell (round 2, F-1)", async () => {
    // the second cell begins at the cell 6 of its row (`| a | `); the tab in it starts on the cell 7 and covers
    // one cell; so `x<TAB>y` takes 3 cells and the column is 3 wide: `pq` takes two spaces of padding
    const fixture: EditorFixture = await createEditorFixture({ initialContent: "| a | x\ty |\n| --- | --- |\n| b | pq |", bufferName: "note.md" });
    try {
      const { editor } = fixture;
      executeTlisp(editor, "(cursor-move 0 0)");
      executeTlisp(editor, "(markdown-align-table)");
      expect(bufferText(editor)).toBe("| a | x\ty |\n| - | --- |\n| b | pq  |");
      const rows = textRows(editor.getState(), 24);
      // on the screen the last pipe of the row with the tab and of the padded row is on the same cell
      expect(rows[0]!.lastIndexOf("|")).toBe(rows[2]!.lastIndexOf("|"));
      expect(rows[0]!.lastIndexOf("|")).toBe(10);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("a pipe table of markdown whose column is aligned on the right, with a tab in a cell: the column takes the width at which the cell can end where the others end (round 3)", async () => {
    // the second column begins at the cell 6. Its widest cell takes 10 cells. The cell `x<TAB>y` takes 3 cells at
    // the cell 6 (the tab covers the cell 7), but behind any pad its tab runs to the next stop (the cell 16):
    // begun at the cell 13 or later it ends on the cell 16, so in a column of 10 it could never end where the
    // column ends. The column takes 11 cells: the cell begins at the cell 14 (a pad of 8), its tab covers the
    // cell 15, and it ends on the cell 16, the last of the column; `abcdefghij` takes a pad of 1. In the text of
    // the rows each cell begins with the blank after its opening pipe
    const fixture: EditorFixture = await createEditorFixture({ initialContent: "| a | x\ty |\n| --- | ---: |\n| b | abcdefghij |", bufferName: "note.md" });
    try {
      const { editor } = fixture;
      executeTlisp(editor, "(cursor-move 0 0)");
      executeTlisp(editor, "(markdown-align-table)");
      expect(bufferText(editor)).toBe("| a |         x\ty |\n| - | ----------: |\n| b |  abcdefghij |");
      const rows = textRows(editor.getState(), 24);
      expect(rows.slice(0, 3).map((row) => row.lastIndexOf("|"))).toEqual([18, 18, 18]);
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("string-display-width counts a tab by its cells, by the width of a tab of the editor; a text that begins on another cell is measured behind as many blanks (round 2, F-1)", async () => {
    // #379 member 9: the answer the renderer gives. `ab` (2 cells), the tab from the cell 2 (to the next
    // multiple of 8: 6 cells), `cd`: 10. Behind 6 blanks the tab starts on the cell 8 and covers 8: the text
    // ends on the cell 18, so it takes 12 from the cell 6 (the way the tables of markdown measure a cell)
    const fixture: EditorFixture = await createEditorFixture({ initialContent: "ab\tcd" });
    try {
      const { editor } = fixture;
      const width = (expression: string): number | string => {
        const result = editor.getInterpreter().execute(expression);
        return Either.isLeft(result) ? "ERROR" : Number((result.right as { value: number }).value);
      };
      expect(width("(string-display-width (buffer-line 0))")).toBe(10);
      expect(width("(- (string-display-width (concat (make-string 6 32) (buffer-line 0))) 6)")).toBe(12);
      executeTlisp(editor, "(tab-width-set 4)");
      expect(width("(string-display-width (buffer-line 0))")).toBe(6); // the tab covers the cells 2 and 3
      // behind 3 blanks (the width 4): `ab` on 3 and 4, the tab from 5 to the next multiple of 4 (8), `cd`: 7
      expect(width("(- (string-display-width (concat (make-string 3 32) (buffer-line 0))) 3)")).toBe(7);
      // what is not exactly one string is the error the manual pins
      expect(width('(string-display-width "ab" "c")')).toBe("ERROR");
      expect(width("(string-display-width 1)")).toBe("ERROR");
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("the interpreter without an editor: string-display-width counts a tab by the default width, 8, and takes one string (round 2, F-1)", () => {
    // the builtin of the stdlib stays for the interpreter alone (in an editor the entry of the API answers, by
    // the width of a tab of the config); a T-Lisp string writes a tab `"\t"` (the tokenizer reads the escape)
    const alone = createStandaloneInterpreter({ allowShell: false });
    const width = (form: string): number | "ERROR" => {
      const result = alone.execute(form) as { _tag: "Left" | "Right"; right?: { value: unknown } };
      return result._tag === "Left" ? "ERROR" : Number(result.right?.value);
    };
    expect(width('(string-display-width "a\\tb")')).toBe(9); // a, the tab (the cells 1 to 7), b
    expect(width('(string-display-width "ab")')).toBe(2);
    expect(width('(string-display-width "ab" "c")')).toBe("ERROR");
    expect(width("(string-display-width 1)")).toBe("ERROR");
  });

  test("a tab cut by the left edge of a scrolled row: the cells it leaves are blanks; with the marks on, `<` on the first and `>` on the last (round 2, F-2)", () => {
    // what Neovim 0.11.2 draws from the column 6 of TABLINE in 20 columns (GRADE/503/nvim-marks-tab.out): with
    // 'list' off `  col2    col3    co` — the tab (the cells 4 to 7) is cut, and its two cells that are left are
    // blanks, no `<`; with the marks on `< col2    col3    c>`
    const shown = displayLineOf(TABLINE, 8).text;
    expect(windowRow(shown, 6, 20, false).text).toBe("  col2    col3    co");
    expect(windowRow(shown, 6, 20, true).text).toBe("< col2    col3    c>");
  });

  test("the cursor past the end of a line with tabs: one cell by one past its last cell, and the block on the padding at that cell (round 2, F-2)", () => {
    // the columns are CHARACTER columns: `ab` (the columns 0 and 1, the cells 0 and 1), the tab (the column 2,
    // the cells 2 to 7), `cd` (the columns 3 and 4, the cells 8 and 9). The line is 5 characters and 10 cells:
    // the cursor at the column 5 is one cell past its last cell, at 7 two
    expect(cursorCellsOf("ab\tcd", 5, 8)).toEqual({ start: 10, end: 10 });
    expect(cursorCellsOf("ab\tcd", 7, 8)).toEqual({ start: 12, end: 12 });
    expect(getCursorScreenOffset(stateOf(["ab\tcd"], { cursor: { line: 0, column: 4 } }), HEIGHT, 20).col).toBe(9);
    expect(getCursorScreenOffset(stateOf(["ab\tcd"], { cursor: { line: 0, column: 5 } }), HEIGHT, 20).col).toBe(10);
    expect(getCursorScreenOffset(stateOf(["ab\tcd"], { cursor: { line: 0, column: 7 } }), HEIGHT, 20).col).toBe(12);
    // past the end the block is on the padding of the row, at the cell of the cursor (the rule 3 of #379: a blank
    // when the row has padding); it is not on the last character
    expect(blockColumns(stateOf(["ab\tcd"], { cursor: { line: 0, column: 5 } }), 20)).toEqual([10]);
    expect(blockColumns(stateOf(["ab\tcd"], { cursor: { line: 0, column: 7 } }), 20)).toEqual([12]);
  });

  test("one door: `set-tab-width` and `:set ts=N` write the setting the screen reads, and `insert-tab` reads it", async () => {
    const fixture: EditorFixture = await createEditorFixture({ initialContent: "ab" });
    try {
      const { editor } = fixture;
      executeTlisp(editor, '(funcall "set-tab-width" 6)');
      expect(number(editor, "(tab-width-get)")).toBe(6);
      executeTlisp(editor, '(editor-dispatch-command-line "set ts=2")');
      expect(number(editor, "(tab-width-get)")).toBe(2);
      // with expand-tabs on, Tab inserts the spaces to the next stop of the SAME width: `ab` is two cells, the
      // next multiple of 2 is 4: two spaces
      executeTlisp(editor, '(editor-dispatch-command-line "set ts=3")');
      executeTlisp(editor, '(funcall "set-expand-tabs" t)');
      executeTlisp(editor, '(cursor-move 0 2)');
      executeTlisp(editor, '(funcall "insert-tab")');
      expect(bufferText(editor)).toBe("ab ");
    } finally {
      fixture.dispose();
    }
  }, TIMEOUT);

  test("the config keeps the width of a tab when it is read again (the workspace, the wire)", () => {
    const read = Validators.editorConfig(JSON.parse(JSON.stringify({ theme: "x", tabWidth: 4 })) as never);
    expect(Either.isRight(read)).toBe(true);
    expect(Either.isRight(read) && read.right.tabWidth).toBe(4);
    // absent in a config written before #503: the default is read by the renderer, the field stays absent
    const old = Validators.editorConfig(JSON.parse(JSON.stringify({ theme: "x" })) as never);
    expect(Either.isRight(old) && old.right.tabWidth).toBeUndefined();
  });
});
