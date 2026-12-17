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
 * The rows with a tab (`tab-zl`, `tab-zs`, `tab-g$` and the rows #503 added) run here since #503: a tab counts to
 * the next multiple of the width of a tab. On a tab the column Neovim answers is the tab's LAST cell, where no
 * character starts: there the cursor is put by the character Neovim answers (`cursorChar`).
 *
 * The marks setting is read from the modes of the buffer (`edge-marks` in `activeMinorModes`), as every
 * property of the display is that crosses the wire (#334); the row's `edge-marks-set t` means the mode is on.
 */

import { describe, expect, test } from "bun:test";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import { stringWidth } from "../../src/frontend/render/width.ts";
import { followedLeft } from "../../src/frontend/render/horizontal-scroll.ts";
import { answerOf, charactersOf, givenOf, readTable, rowsSay, screenOfState, type Given, type TableRow } from "../helpers/hscroll-497.ts";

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

/** The number a setting of the row was set to by `<name> N` in its settings, undefined when it was not set. */
const settingOf = (settings: string | undefined, name: string): number | undefined => {
  const match = settings?.match(new RegExp(`\\(${name} (-?[0-9]+)\\)`));
  return match ? Number(match[1]) : undefined;
};

/** Whether the marks are on at the END of the settings of a case: the LAST `edge-marks-set` of the row decides
 *  (a row may turn them on and off again). */
const marksOnOf = (c: TableRow["case"]): boolean => /edge-marks-set t\)?\s*$/.test(c.settingsTmax ?? "");

/** Whether the wrap is on at the END of a case: `wrap` turns it on before the keys, `wrapAfter` after them. */
const wrapsOnOf = (c: TableRow["case"]): boolean => Boolean(c.wrap) || Boolean(c.wrapAfter);

/** The state of a frame after the keys of a row: the buffer of the case, the first visible column and the cursor
 *  that the table gives. The cursor is found from its column on the screen (the table's) and the first visible
 *  column. */
const stateOf = (row: TableRow): EditorState => {
  const c = row.case;
  const cursorLine = (row.answer.cursorLine ?? 1) - 1;
  const line = c.lines[cursorLine]!;
  const left = Number(row.answer.firstVisibleCol);
  const onScreen = Number(row.answer.cursorScreenCol);
  // the cursor's character: the one that starts on the column Neovim answers. #503: on a line with a tab a cell is
  // no count of characters (`charAtCell` gives a tab no cell, and the column of a cursor on a tab is its last):
  // the character Neovim answers
  const column = line.includes("\t") ? row.answer.cursorChar : charAtCell(line, left + onScreen - 1);
  if (column === undefined) throw new Error(`${c.id}: no character of the line starts at column ${left + onScreen - 1}`);
  const modes = [
    ...(marksOnOf(c) ? [EDGE_MARKS_MODE] : []),
    ...(wrapsOnOf(c) ? ["visual-line"] : []),
  ];
  return {
    currentBuffer: TextBufferImpl.create(c.lines.join("\n")) as EditorState["currentBuffer"],
    cursorPosition: { line: cursorLine, column },
    mode: "normal",
    statusMessage: "",
    viewportTop: 0,
    viewportLeft: left,
    config: {
      theme: "dark", tabSize: 8, autoSave: false, keyBindings: {}, maxUndoLevels: 100, showLineNumbers: false, relativeLineNumbers: false, wordWrap: false,
      // the two settings of the row, as the keys set them (the renderer reads them in the config)
      sidescroll: settingOf(c.settingsTmax, "sidescroll-set"),
      sidescrolloff: settingOf(c.settingsTmax, "sidescrolloff-set"),
      // #503: the width of a tab, as the row sets it
      tabWidth: settingOf(c.settingsTmax, "tab-width-set"),
    },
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
  + `${marksOnOf(row.case) ? ", the marks on" : ""}${wrapsOnOf(row.case) ? ", wrap on" : ""}`
  + ` — cells [${row.answer.firstCell}] and [${row.answer.lastCell}], the terminal's cursor on that column${rowsSay(row)}`;

describe("#497 — the table of Neovim on the renderer: a frame drawn from a first visible column shows the two edge cells Neovim shows and puts the cursor on its column", () => {
  for (const row of readTable()) {
    // a row whose cursor leaves the first screen row of a wrapped line is read in the editor file, by the place of
    // the cursor in the text (tmax wraps at word boundaries where Neovim wraps at cells)
    const textOnly = row.case.textOnly ? "read in the editor file by the place of the cursor in the text alone (the cursor leaves the first screen row of a wrapped line)" : undefined;
    if (textOnly) {
      test.skip(`${says(row)} [not run: ${textOnly}]`, () => {
        expect(answerOfRow(row)).toEqual(givenOf(row));
      });
      continue;
    }
    test(says(row), () => {
      expect(answerOfRow(row)).toEqual(givenOf(row));
    });
  }
});

/**
 * The renderer finds the first visible column itself when nobody has asked the calculation after a key (a command
 * of the daemon, a timer, a resize): from the first column, with the cursor where the keys of a row put it, it
 * must give Neovim's first column, the cursor's column on the screen and the two cells. Only the rows whose keys
 * are `l` keys alone (the cursor stays on its line) can be built this way. Round 2 of the grading loop found that
 * no row proved the renderer reads the two settings.
 *
 * What the rows tell apart, measured (GRADE/497/mutate-render-settings.ts: the settings left out of the state):
 * six rows are red then — ss0-l-move, ss5-l-move, sso2-l-move, step3-margin1-16l, step3-margin1-25l and
 * noroom-l-move — and they are the proof that the step and the margin are read. The other rows of this describe
 * give the same first column with the default settings (the middle rule or the clamp decides there): they are rows
 * of the direct follow, not of the settings.
 */
describe("#497 — the renderer alone finds Neovim's first visible column from the first column, reading the step and the margin", () => {
  const ONLY_L = /^([0-9]*)l$/;
  for (const row of readTable()) {
    const c = row.case;
    const match = ONLY_L.exec(c.keysTmax);
    // the marks change the cells of a row; those rows are read in the describe above
    if (!match || c.wrap || marksOnOf(c)) continue;
    const n = match[1] ? Number(match[1]) : 1;
    const column = c.cursorCharIdx + n;
    const line = charactersOf(c.lines[0] ?? "");
    test(`${row.id}: the renderer holds the first column 0 and the cursor is on character ${column} of a line of ${line} characters, a text area of ${c.cols} columns${c.settingsTmax ? ` after ${c.settingsTmax}` : ""} — Neovim's first column ${row.answer.firstVisibleCol}, cursor at column ${row.answer.cursorScreenCol}, cells [${row.answer.firstCell}] and [${row.answer.lastCell}]`, () => {
      const state: EditorState = { ...stateOf(row), cursorPosition: { line: 0, column }, viewportLeft: 0 };
      const left = followedLeft(c.lines[0]!, column, 0, c.cols, state.config);
      const screen = screenOfState(state, c.cols, HEIGHT);
      expect(answerOf(screen, 0, c.cols, String(left))).toEqual(givenOf(row));
    });
  }
});

/**
 * A buffer that wraps is drawn from its first column, whatever column the model holds (round 4 of the grading loop,
 * finding 3). Before these rows every frame with the wrap on was drawn from the column Neovim answers, which is 0:
 * no frame was drawn for a buffer that wraps from a model that holds another column — the column of a scroll
 * before the wrap came on. The rows of the table with the wrap on are drawn here from a model that holds 5: their
 * cells and the column of the terminal's cursor must be Neovim's. The rows whose cursor leaves the first screen
 * row of a wrapped line are read in the editor file by the place of the cursor.
 */
describe("#497 — the renderer draws a buffer that wraps from its first column, whatever column the model holds", () => {
  const HELD = 5;
  for (const row of readTable()) {
    const c = row.case;
    if (!wrapsOnOf(c) || c.textOnly) continue;
    test(`${row.id}: the wrap on and the model holding the first column ${HELD} (a scroll before the wrap came on) — Neovim's first column ${row.answer.firstVisibleCol}, cursor at column ${row.answer.cursorScreenCol}, cells [${row.answer.firstCell}] and [${row.answer.lastCell}]`, () => {
      const state: EditorState = { ...stateOf(row), viewportLeft: HELD };
      const screen = screenOfState(state, c.cols, HEIGHT);
      // the column the model holds is not what is compared: Neovim holds 0 from the moment the wrap is on
      const { firstVisibleCol: held, ...drawn } = answerOf(screen, 0, c.cols, String(HELD), c.wholeRows ? c.lines.length : undefined);
      const { firstVisibleCol: zero, ...given } = givenOf(row);
      expect([held, zero]).toEqual([String(HELD), "0"]);
      expect(drawn).toEqual(given);
    });
  }
});
