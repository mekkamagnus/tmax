/**
 * @file terminal-view-draw-681.test.ts
 * @description #681 — the view of a terminal is drawn AS IT WAS DRAWN, by the renderer both frontends share: a line
 * of the view is the line the program wrote; it breaks where its rows ended on the terminal, whatever the width of
 * the frame and whether the editor wraps its lines or not; it has no numbers of lines; its colours are spans of
 * the line; the cursor of the editor is placed on the cell of its row.
 *
 * THE RULES:
 *   - A line with declared breaks is drawn in rows cut there. A row wider than the frame is cut again as any text
 *     is. A row narrower than the frame ends where it ended: the next row starts at the first column.
 *   - The lines of the view carry their own spans: no token of a language is drawn on them, and no number of line.
 *   - The cursor (line, column of the buffer) is on the row and the column its cell has among those rows.
 */

import { describe, test, expect } from "bun:test";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import { renderBufferLines, getCursorScreenOffset, getWrappedCursorRow, getWrappedCursorColumn, wordWrapActive } from "../../src/frontend/render/buffer-lines.ts";
import { cells, colour, has, plainText } from "../helpers/terminal-screen.ts";

/** A line of 150 characters the program wrote over rows of 100 and 50 cells; then two short lines. */
const LONG = Array.from({ length: 150 }, (_, i) => String.fromCharCode(65 + (i % 26))).join("");
const BOLD_RED = "\x1b[1m";
const RED_FG = "\x1b[38;2;205;0;0m";

function viewState(cursor: { line: number; column: number }, options: { wrap?: boolean; lineNumbers?: boolean; viewportTop?: number } = {}): EditorState {
  const lines = [
    { text: LONG, breaks: [100], spans: [{ start: 3, end: 6, style: { bold: true, fg: "#cd0000" } }] },
    { text: "second", breaks: [], spans: [] },
    { text: "third", breaks: [], spans: [] },
    // the styles beyond bold and a colour: an underline, an italic on a background, a reversed cell
    {
      text: "ulitrv", breaks: [],
      spans: [
        { start: 0, end: 2, style: { underline: true } },
        { start: 2, end: 4, style: { italic: true, bg: "#0000ee" } },
        { start: 4, end: 6, style: { fg: "#282c34", bg: "#abb2bf" } },
      ],
    },
  ];
  const text = lines.map((line) => line.text).join("\n");
  const state = {
    currentBuffer: TextBufferImpl.create(text),
    cursorPosition: cursor,
    mode: "normal",
    statusMessage: "",
    viewportTop: options.viewportTop ?? 0,
    config: { theme: "dark", tabSize: 2, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: options.lineNumbers ?? false, relativeLineNumbers: false, wordWrap: options.wrap ?? false },
    commandLine: "", mxCommand: "", currentBufferName: "*terminal*", currentMajorMode: "terminal-view-mode",
    activeMinorModes: [...(options.lineNumbers ? ["line-numbers"] : []), ...(options.wrap ? ["visual-line"] : [])],
    terminalView: { terminalId: "term-00000000", from: 0, lines },
  } as unknown as EditorState;
  return state;
}
const rowsOf = (state: EditorState, width: number, height = 6): string[] => renderBufferLines(state, width, height).map((row) => plainText(row).trimEnd());

describe("#681 — the view is drawn as it was drawn", () => {
  test("a frame as wide as the terminal: the line is on two rows, cut where its rows ended (100 cells, then 50)", () => {
    const rows = rowsOf(viewState({ line: 2, column: 0 }), 100);
    expect(rows.slice(0, 4)).toEqual([LONG.slice(0, 100), LONG.slice(100), "second", "third"]);
  });

  test("a frame WIDER than the rows that were drawn: each row still ends where it ended", () => {
    const rows = rowsOf(viewState({ line: 2, column: 0 }), 130);
    expect(rows.slice(0, 4)).toEqual([LONG.slice(0, 100), LONG.slice(100), "second", "third"]);
  });

  test("a frame NARROWER than the rows that were drawn: each drawn row is cut again at the width of the frame", () => {
    const rows = rowsOf(viewState({ line: 2, column: 0 }), 60);
    expect(rows.slice(0, 5)).toEqual([LONG.slice(0, 60), LONG.slice(60, 100), LONG.slice(100, 150), "second", "third"]);
  });

  test("whether the editor wraps its lines or not, the view is drawn the same", () => {
    const plain = rowsOf(viewState({ line: 2, column: 0 }, { wrap: false }), 60);
    const wrapped = rowsOf(viewState({ line: 2, column: 0 }, { wrap: true }), 60);
    expect(plain).toEqual(wrapped);
    // the cursor of the editor is found on its row by both ways the client uses
    expect(wordWrapActive(viewState({ line: 0, column: 0 }, { wrap: false }))).toBe(true);
  });

  test("the view has no numbers of lines, also when the editor shows them", () => {
    const rows = rowsOf(viewState({ line: 2, column: 0 }, { lineNumbers: true }), 100);
    expect(rows[0]).toBe(LONG.slice(0, 100));
    expect(rows.join("\n")).not.toMatch(/^\s*\d+ \|/m);
  });

  test("the colours are spans of the line: the cells 3 to 6 are bold and red, on the row that holds them", () => {
    const rows = renderBufferLines(viewState({ line: 2, column: 0 }), 100, 6);
    const row = rows[0]!;
    const first = cells(row);
    // the first cells carry no code; the three of the span are bold and red; the cells after it carry none
    expect(first.slice(0, 3).map((cell) => cell.codes)).toEqual([[], [], []]);
    expect(first.slice(3, 6).map((cell) => cell.codes.join(" "))).toEqual(Array(3).fill(`${BOLD_RED} ${RED_FG}`));
    expect(first.slice(6, 20).every((cell) => cell.codes.length === 0)).toBe(true);
    // the second row of the same line (the row that ended at the break) has no code either
    expect(cells(rows[1]!).every((cell) => cell.codes.length === 0)).toBe(true);
  });

  test("in a frame taller than its lines, the rows below the last line of the view are blank, not the ~ of a file", () => {
    const rows = rowsOf(viewState({ line: 2, column: 0 }), 100, 9);
    // five rows of lines (the first line takes two), then three rows that hold no character
    expect(rows).toHaveLength(9);
    expect(rows.slice(5).every((row) => row === "")).toBe(true);
    expect(rows.join("\n")).not.toContain("~");
  });

  test("the other styles of the cells are drawn: an underline, an italic on a background, a reversed cell", () => {
    // the cursor is on the third line: the row of the fourth line carries the codes of the program only
    const rows = renderBufferLines(viewState({ line: 2, column: 0 }), 100, 6);
    const styled = cells(rows[4]!);
    expect(plainText(rows[4]!).trimEnd()).toBe("ulitrv");
    expect(styled.slice(0, 2).map((cell) => cell.codes.join(" "))).toEqual(["\u001b[4m", "\u001b[4m"]);
    expect(styled.slice(2, 4).map((cell) => cell.codes.join(" "))).toEqual(Array(2).fill("\u001b[3m \u001b[48;2;0;0;238m"));
    expect(styled.slice(4, 6).map((cell) => cell.codes.join(" "))).toEqual(Array(2).fill("\u001b[38;2;40;44;52m \u001b[48;2;171;178;191m"));
  });

  test("the cursor is placed on the cell of its row: column 125 of the line is on row 1, column 25", () => {
    const state = viewState({ line: 0, column: 125 });
    expect(getCursorScreenOffset(state, 6, 100)).toEqual({ row: 1, col: 25 });
    expect(getWrappedCursorRow(state, 6, 100)).toBe(1);
    expect(getWrappedCursorColumn(state, 100)).toBe(25);
  });

  test("the cursor on the last cell of a drawn row stays on that row; the first cell of the next line is on the row after", () => {
    expect(getCursorScreenOffset(viewState({ line: 0, column: 99 }), 6, 100)).toEqual({ row: 0, col: 99 });
    expect(getWrappedCursorRow(viewState({ line: 0, column: 100 }), 6, 100)).toBe(1);
    expect(getWrappedCursorRow(viewState({ line: 1, column: 0 }), 6, 100)).toBe(2);
    expect(getWrappedCursorColumn(viewState({ line: 1, column: 2 }), 100)).toBe(2);
  });

  test("the rows the frame shows begin at the line of the top of the view, and the cursor is counted in rows as drawn", () => {
    // the cursor on the second line: the first line takes two rows, so the cursor is on the third
    const below = viewState({ line: 1, column: 2 }, { viewportTop: 0 });
    expect(rowsOf(below, 100).slice(0, 4)).toEqual([LONG.slice(0, 100), LONG.slice(100), "second", "third"]);
    expect(getWrappedCursorRow(below, 6, 100)).toBe(2);
    expect(getCursorScreenOffset(below, 6, 100)).toEqual({ row: 2, col: 2 });
    // a view scrolled by one line does not show the line of two rows at all
    const scrolled = viewState({ line: 2, column: 0 }, { viewportTop: 1 });
    expect(rowsOf(scrolled, 100).slice(0, 2)).toEqual(["second", "third"]);
    expect(getWrappedCursorRow(scrolled, 6, 100)).toBe(1);
  });
});
