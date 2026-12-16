/**
 * @file hscroll-497-table.test.ts
 * @description #497 — every row of the table Neovim 0.11.2 answered
 * (`test/fixtures/hscroll-497/expected-table.json`), run in an editor: the same text, the same width of the
 * text area, the cursor on the same character, the same settings, and the keys as a terminal sends them.
 *
 * Neovim is the oracle: nothing here says what the answer should be, the table does. A row is read as Neovim
 * reads it: the first visible column the editor holds, the column of the cursor on the screen, and the
 * characters in the first and the last column of the text area on the row of the cursor.
 *
 * A row that asks for it (`wholeRows`) is also read on every row of the text area: a rule that shows on a
 * row other than the cursor's (a short line under a scrolled one) cannot be read on the cursor's row.
 *
 * The rows with a tab are not in this issue, and are skipped with their reason: a tab has no width of its own
 * in tmax (Neovim counts it to the next multiple of 8), and giving it one is a change of the renderer outside
 * the scroll (measured 2026-12-16, by the lead's rule of 00:57). Their answers are in the table.
 * `TAB_ROWS_IN_SCOPE` turns them on.
 *
 * The `g` keys (`g0`, `g^`, `gm`, `gM`, `g$`) are bound with the Neovim meanings by the word of the user
 * (2026-12-16, "Bind all five").
 *
 * The terminal is as wide as the text area of the row plus its gutter (4 cells with the line numbers on, the
 * default). A row marked `number` in the table gives Neovim its line numbers too, so that its window is as wide as
 * the terminal of tmax: that matters to `zL` and `zH` alone, which move by half of the WHOLE window. A row with
 * `wrapAfter` turns the wrap on after its keys, by the key that turns its mode on (`SPC v`), and runs
 * `thenKeysTmax` after that.
 *
 * A limit of this file: every row runs with the gutter of the line numbers (the terminal is `cols` plus it). The
 * rows without it — a restored workspace, then the mode of the line numbers turned off — are in
 * `hscroll-497-panes.test.ts` (round 6 of the grading loop).
 */

import { describe, expect, test } from "bun:test";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { MockTerminal } from "../mocks/terminal.ts";
import { tokenizeTerminalInput } from "../../src/core/terminal.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import { Either } from "../../src/utils/task-either.ts";
import { gutterConfigFromState, gutterDisplayWidth } from "../../src/frontend/render/gutter.ts";
import { WRAP_KEYS, answerOf, charactersOf, givenOf, nvimColumnsOf, placeOf, readTable, rowsSay, screenOfEditor, tabRowReasonOf, type Answer, type TableRow } from "../helpers/hscroll-497.ts";

/** Whether the rows with a tab are in the issue. They are not (measured 2026-12-16 by the lead's rule of 00:57:
 *  `tabRowReasonOf` in the helper); this turns them on. */
const TAB_ROWS_IN_SCOPE = false;
const ROWS = 24;
/** An editor is started for every row; under the load of the machine that can take more than the default. */
const TIMEOUT = 120_000;

/** A terminal of the fixture whose size the test sets (the fixture's own is 80 by 24). */
class SizedTerminal extends MockTerminal {
  size = { width: 80, height: 24 };
  override getSize(): { width: number; height: number } {
    return this.size;
  }
}

const text = (value: unknown): string => String((value as { value?: unknown }).value);

/** Why a row of the table is not run; undefined when it runs. */
const waitingReasonOf = (row: TableRow): string | undefined => (TAB_ROWS_IN_SCOPE ? undefined : tabRowReasonOf(row));

/** Run one row of the table in an editor and read its answers (the four of every row, and the whole rows a row
 *  asks for). The terminal is as wide as the text area of the row plus the gutter the renderer gives the lines of
 *  the case, so that the text area is exactly `cols`. The gutter is always the one of a fresh editor with the line numbers on
 *  (4 cells): no row of this file runs without it (the header says where those rows are). */
const runRow = async (row: TableRow): Promise<Answer & { place: { line: number; column: number } }> => {
  const c = row.case;
  const terminal = new SizedTerminal();
  const fixture: EditorFixture = await createEditorFixture({ initialContent: c.lines.join("\n"), terminal });
  try {
    const { editor } = fixture;
    const state: EditorState = editor.getState();
    const gutter = gutterDisplayWidth(c.lines.length, gutterConfigFromState(state.activeMinorModes, state.config));
    terminal.size = { width: c.cols + gutter, height: ROWS };
    executeTlisp(editor, `(cursor-move 0 ${c.cursorCharIdx})`);
    if (c.wrap) executeTlisp(editor, "(visual-line-mode)");
    if (c.settingsTmax) executeTlisp(editor, c.settingsTmax);
    for (const key of tokenizeTerminalInput(c.keysTmax)) await editor.handleKey(key);
    // the wrap turned on after a scroll, by the key that turns its mode on (`WRAP_KEYS`), then the keys after it
    for (const key of tokenizeTerminalInput(c.wrapAfter ? WRAP_KEYS : "")) await editor.handleKey(key);
    for (const key of tokenizeTerminalInput(c.thenKeysTmax ?? "")) await editor.handleKey(key);
    const left = text(executeTlisp(editor, "(viewport-left-get)"));
    const answer = answerOf(screenOfEditor(editor, c.cols + gutter, ROWS), gutter, c.cols, left, c.wholeRows ? c.lines.length : undefined);
    // the place of the cursor in the text, read from the editor (the line and the character, both from 0)
    const place = { line: Number(text(executeTlisp(editor, "(cursor-line)"))), column: Number(text(executeTlisp(editor, "(cursor-column)"))) };
    return { ...answer, place };
  } finally {
    fixture.dispose();
  }
};

const settingsOf = (row: TableRow): string => [row.case.wrap ? "wrap on" : "", row.case.settingsTmax ? `after ${row.case.settingsTmax}` : "", row.case.wrapAfter ? "then the wrap on (SPC v)" : ""].filter(Boolean).join(", ");

/** The keys of a row as its title names them: the keys, the keys that turn the wrap on when the row has them, and
 *  the keys that run after those. */
const keysOf = (c: TableRow["case"]): string => [JSON.stringify(c.keysTmax), c.wrapAfter ? JSON.stringify(WRAP_KEYS) : "", c.thenKeysTmax ? JSON.stringify(c.thenKeysTmax) : ""].filter(Boolean).join(" then ");


const titleOf = (row: TableRow): string => {
  const c = row.case;
  const line = charactersOf(c.lines[0] ?? "");
  const settings = settingsOf(row);
  const a = row.answer;
  const text = c.lines.length === 1 ? `a line of ${line} characters` : `a text of ${c.lines.length} lines, the first of ${line} characters`;
  const after = row.case.textOnly
    ? ` — first column ${a.firstVisibleCol}, the cursor on character ${a.cursorChar} of line ${a.cursorLine} (the place in the text alone: the cursor leaves the first screen row of a wrapped line)`
    : ` — first column ${a.firstVisibleCol}, cursor at column ${a.cursorScreenCol}, on character ${a.cursorChar} of line ${a.cursorLine}, cells [${a.firstCell}] and [${a.lastCell}]${rowsSay(row)}`;
  return `${row.id}: ${keysOf(c)} on ${text}, the cursor on character ${c.cursorCharIdx} of the first line, a text area of ${c.cols} columns${settings ? `, ${settings}` : ""}` + after;
};

const rowOf = (id: string): TableRow => {
  const row = readTable().find((r) => r.id === id);
  if (!row) throw new Error(`no row ${id} in the table`);
  return row;
};

/** What one row gives in an editor is what Neovim gives — the four answers (and the whole rows a row asks for), or
 *  the first visible column alone for a row read by the place of the cursor — AND the place of the cursor in the text. */
const expectRow = async (row: TableRow): Promise<void> => {
  const { place, ...answer } = await runRow(row);
  // a row whose cursor leaves the first screen row of a wrapped line (tmax wraps at word boundaries where Neovim
  // wraps at cells): its first visible column alone, then its place
  if (row.case.textOnly) expect(answer.firstVisibleCol).toBe(row.answer.firstVisibleCol);
  else expect(answer).toEqual(givenOf(row));
  expect(place).toEqual(placeOf(row));
};

describe("#497 — the table of Neovim in an editor: the keys of a row give Neovim's first visible column, the cursor's column on the screen, the two edge cells and the cursor's place in the text (a row whose cursor leaves the first screen row of a wrapped line: its first column and its place alone)", () => {
  for (const row of readTable()) {
    const waiting = waitingReasonOf(row);
    if (waiting) {
      test.skip(`${titleOf(row)} [not run: ${waiting}]`, { timeout: TIMEOUT }, async () => {
        await expectRow(row);
      });
      continue;
    }
    test(titleOf(row), { timeout: TIMEOUT }, async () => {
      await expectRow(row);
    });
  }
});

describe("#497 — the two settings refuse what Neovim refuses: a negative number and a fraction are refused, and the setting keeps its value", () => {
  // Neovim 0.11.2: `set sidescroll=-1` answers E487 "Argument must be positive", `set sidescroll=2.5` answers
  // E521 "Number required after =", and the setting keeps its value (GRADE/497/neovim-settings-probe.out).
  const REFUSED: readonly [name: string, set: string, get: string, byDefault: number][] = [
    ["sidescroll", "sidescroll-set", "sidescroll-get", 1],
    ["sidescrolloff", "sidescrolloff-set", "sidescrolloff-get", 0],
  ];
  for (const [name, set, get, byDefault] of REFUSED) {
    for (const [what, value] of [["a negative number", "-1"], ["a fraction", "2.5"]] as const) {
      test(`${name}: ${what} (${value}) is refused, and the setting keeps its value: ${byDefault} by default, and 3 after it was set to 3`, async () => {
        const fixture: EditorFixture = await createEditorFixture({ initialContent: "the quick brown fox jumps over the lazy dog and keeps running far beyond" });
        try {
          const refused = (): boolean => Either.isLeft(fixture.editor.getInterpreter().execute(`(${set} ${value})`));
          expect(refused()).toBe(true);
          expect(text(executeTlisp(fixture.editor, `(${get})`))).toBe(String(byDefault));
          executeTlisp(fixture.editor, `(${set} 3)`);
          expect(refused()).toBe(true);
          expect(text(executeTlisp(fixture.editor, `(${get})`))).toBe("3");
        } finally {
          fixture.dispose();
        }
      }, TIMEOUT);
    }
  }
});

describe("#497 — the table itself: what the editor test names is read from the table", () => {
  test("the rows that are not run are these, each with its reason", () => {
    // Written by hand, the reasons too: when a row is added to the table or a reason changes, this says so.
    expect(readTable().filter((row) => waitingReasonOf(row)).map((row) => [row.id, waitingReasonOf(row)]))
      .toEqual([
        ["tab-zl", "not in this issue: a tab has no width of its own in tmax, and giving it one is a change of the renderer outside the scroll"],
        ["tab-zs", "not in this issue: a tab has no width of its own in tmax, and giving it one is a change of the renderer outside the scroll"],
        ["tab-g$", "not in this issue: a tab has no width of its own in tmax, and giving it one is a change of the renderer outside the scroll"],
      ]);
  });

  test("the table answers Neovim's own width for every row (no row came from a run at another width)", () => {
    // the text area, plus the column of the line numbers of a row that gives Neovim one (`number`)
    expect(readTable().filter((row) => row.answer.width !== nvimColumnsOf(row.case)).map((row) => row.id)).toEqual([]);
  });

  test("every row whose keys hold zL or zH gives Neovim its line numbers (they are measured in the whole window)", () => {
    // Neovim moves by half of its WHOLE window for those two keys, the column of the numbers counted; without it
    // Neovim has no number column where tmax has its gutter, and no row tells the two rules apart
    expect(readTable().filter((row) => /z[ LH]/.test(row.case.keysNvim) && !row.case.number).map((row) => row.id)).toEqual([]);
  });

  test("a row that is read twice answers the same (the reader adds nothing of its own)", async () => {
    const first = await runRow(rowOf("long-zh"));
    const second = await runRow(rowOf("long-zh"));
    expect(second).toEqual(first);
  }, TIMEOUT * 2);
});
