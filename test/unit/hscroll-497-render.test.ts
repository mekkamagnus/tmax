/**
 * @file hscroll-497-render.test.ts
 * @description #497 — every row of the table Neovim 0.11.2 answered
 * (`test/fixtures/hscroll-497/expected-table.json`), on the RENDERER alone: no editor, no key. The state of a
 * frame is built as an editor would hold it after the keys of the row — the first visible column and the cursor
 * the table gives — and the screen is read as Neovim's is: the characters in the first and the last column of the
 * text area on the row of the cursor, and the column the terminal's cursor is moved to.
 *
 * This is the half of the table that needs no binding, so every row runs here that the editor can run. A row
 * that asks for it (`wholeRows`) is also read on every row of the text area: a rule that shows on a row other
 * than the cursor's (a short line under a scrolled one) cannot be read on the cursor's row.
 *
 * The rows with a tab are not in this issue and are skipped with their reason (`tabRowReasonOf` in the helper:
 * giving a tab a width of its own is a change of the renderer outside the scroll).
 *
 * The marks setting is read from the modes of the buffer (`edge-marks` in `activeMinorModes`), as every
 * property of the display is that crosses the wire (#334); the row's `edge-marks-set t` means the mode is on.
 */

import { describe, expect, test } from "bun:test";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import { stringWidth } from "../../src/frontend/render/width.ts";
import { answerOf, givenOf, readTable, rowsSay, screenOfState, tabRowReasonOf, type Given, type TableRow } from "../helpers/hscroll-497.ts";

const HEIGHT = 24;
/** The minor mode of the marks setting: `>` in the last column and `<` in the first, when they are drawn. */
const EDGE_MARKS_MODE = "edge-marks";

/** The character of LINE that starts at CELL, as its index (a wide character starts on its first cell);
 *  undefined when no character starts there. */
const charAtCell = (line: string, cell: number): number | undefined => {
  let at = 0;
  let index = 0;
  for (const ch of line) {
    if (at === cell) return index;
    at += stringWidth(ch);
    index++;
  }
  return undefined;
};

/** Whether the marks are on at the END of the settings of a case: the LAST `edge-marks-set` of the row decides
 *  (a row may turn them on and off again). */
const marksOnOf = (c: TableRow["case"]): boolean => /edge-marks-set t\)?\s*$/.test(c.settingsTmax ?? "");

/** The state of a frame after the keys of a row: the buffer of the case, the first visible column and the cursor
 *  that the table gives. The cursor is found from its column on the screen (the table's) and the first visible
 *  column. */
const stateOf = (row: TableRow): EditorState => {
  const c = row.case;
  const line = c.lines[0]!;
  const left = Number(row.answer.firstVisibleCol);
  const onScreen = Number(row.answer.cursorScreenCol);
  const column = charAtCell(line, left + onScreen - 1);
  if (column === undefined) throw new Error(`${c.id}: no character of the line starts at column ${left + onScreen - 1}`);
  const modes = [
    ...(marksOnOf(c) ? [EDGE_MARKS_MODE] : []),
    ...(c.wrap ? ["visual-line"] : []),
  ];
  return {
    currentBuffer: TextBufferImpl.create(c.lines.join("\n")) as EditorState["currentBuffer"],
    cursorPosition: { line: 0, column },
    mode: "normal",
    statusMessage: "",
    viewportTop: 0,
    viewportLeft: left,
    config: { theme: "dark", tabSize: 8, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: false },
    commandLine: "",
    mxCommand: "",
    currentFilename: "case.txt",
    currentMajorMode: "fundamental",
    activeMinorModes: modes,
  };
};

/** What the renderer answers for a row: the screen of its state, read at the first visible column it holds (and
 *  on every row of the text area, for a row that asks for them). */
const answerOfRow = (row: TableRow): Given => {
  const screen = screenOfState(stateOf(row), row.case.cols, HEIGHT);
  const whole = answerOf(screen, 0, row.case.cols, row.answer.firstVisibleCol, row.case.wholeRows ? row.case.lines.length : undefined);
  const { firstVisibleCol, cursorScreenCol, firstCell, lastCell } = whole;
  return { firstVisibleCol, cursorScreenCol, firstCell, lastCell, ...(whole?.rows ? { rows: whole.rows } : {}) };
};

const says = (row: TableRow): string =>
  `${row.id}: a text area of ${row.case.cols} columns, the first visible column ${row.answer.firstVisibleCol}, the cursor on screen column ${row.answer.cursorScreenCol}`
  + `${marksOnOf(row.case) ? ", the marks on" : ""}${row.case.wrap ? ", wrap on" : ""}`
  + ` — cells [${row.answer.firstCell}] and [${row.answer.lastCell}], the terminal's cursor on that column${rowsSay(row)}`;

describe("#497 — the table of Neovim on the renderer: a frame drawn from a first visible column shows the two edge cells Neovim shows and puts the cursor on its column", () => {
  for (const row of readTable()) {
    const notInIssue = tabRowReasonOf(row);
    if (notInIssue) {
      test.skip(`${says(row)} [not run: ${notInIssue}]`, () => {
        expect(answerOfRow(row)).toEqual(givenOf(row));
      });
      continue;
    }
    test(says(row), () => {
      expect(answerOfRow(row)).toEqual(givenOf(row));
    });
  }
});
