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
 * The rows with a tab are not run yet, and are skipped with their reason: a tab has no width of its own in
 * tmax (Neovim counts it to the next multiple of 8) — the lead's question. Their answers are in the table, and
 * the renderer half of every row is pinned by `hscroll-497-render.test.ts`, which needs no key.
 * `TAB_ROWS_IN_SCOPE` turns them on.
 *
 * The `g` keys (`g0`, `g^`, `gm`, `gM`, `g/**
 * @file hscroll-497-table.test.ts
 * @description #497 — every row of the table Neovim 0.11.2 answered
 * (`test/fixtures/hscroll-497/expected-table.json`), run in an editor: the same text, the same width of the
 * text area, the cursor on the same character, the same settings, and the keys as a terminal sends them.
 *
 * Neovim is the oracle: nothing here says what the answer should be, the table does. A row is read as Neovim
 * reads it: the first visible column the editor holds, the column of the cursor on the screen, and the
 * characters in the first and the last column of the text area on the row of the cursor.
 *
) are bound with the Neovim meanings by the word of the user
 * (2026-12-16, "Bind all five").
 */

import { describe, expect, test } from "bun:test";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { MockTerminal } from "../mocks/terminal.ts";
import { tokenizeTerminalInput } from "../../src/core/terminal.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import { gutterConfigFromState, gutterDisplayWidth } from "../../src/frontend/render/gutter.ts";
import { answerOf, givenOf, readTable, screenOfEditor, type Given, type TableRow } from "../helpers/hscroll-497.ts";

/** Whether the rows with a tab are in the issue (the lead's word: a tab has no width of its own in tmax today,
 *  and Neovim counts it to the next multiple of 8). */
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

/** Why a row of the table is not run yet; undefined when it runs. */
const waitingReasonOf = (row: TableRow): string | undefined => {
  if (!TAB_ROWS_IN_SCOPE && row.case.lines.some((line) => line.includes("\t"))) return "waits for the lead's word on tab stops";
  return undefined;
};

/** Run one row of the table in an editor and read its four answers. The terminal is as wide as the text area of
 *  the row plus the gutter the renderer gives a buffer of one line, so that the text area is exactly `cols`. */
const runRow = async (row: TableRow): Promise<Given> => {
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
    const left = text(executeTlisp(editor, "(viewport-left-get)"));
    return answerOf(screenOfEditor(editor, c.cols + gutter, ROWS), gutter, c.cols, left);
  } finally {
    fixture.dispose();
  }
};

const settingsOf = (row: TableRow): string => [row.case.wrap ? "wrap on" : "", row.case.settingsTmax ? `after ${row.case.settingsTmax}` : ""].filter(Boolean).join(", ");

/** The number of characters of a line (a wide character is one). */
const characters = (line: string): number => [...line].length;

const titleOf = (row: TableRow): string => {
  const c = row.case;
  const line = characters(c.lines[0] ?? "");
  const settings = settingsOf(row);
  const a = row.answer;
  return `${row.id}: ${JSON.stringify(c.keysTmax)} on a line of ${line} characters, the cursor on character ${c.cursorCharIdx}, a text area of ${c.cols} columns${settings ? `, ${settings}` : ""}`
    + ` — first column ${a.firstVisibleCol}, cursor at column ${a.cursorScreenCol}, cells [${a.firstCell}] and [${a.lastCell}]`;
};

const rowOf = (id: string): TableRow => {
  const row = readTable().find((r) => r.id === id);
  if (!row) throw new Error(`no row ${id} in the table`);
  return row;
};

describe("#497 — the table of Neovim in an editor: the keys of a row give the first visible column, the cursor's column on the screen and the two edge cells Neovim gives", () => {
  for (const row of readTable()) {
    const waiting = waitingReasonOf(row);
    if (waiting) {
      test.skip(`${titleOf(row)} [not run: ${waiting}]`, { timeout: TIMEOUT }, async () => {
        expect(await runRow(row)).toEqual(givenOf(row));
      });
      continue;
    }
    test(titleOf(row), { timeout: TIMEOUT }, async () => {
      expect(await runRow(row)).toEqual(givenOf(row));
    });
  }
});

describe("#497 — the table itself: what the editor test names is read from the table", () => {
  test("the rows that are not run yet are these, each with its reason", () => {
    // A list written by hand: when a row is added to the table, this says so.
    expect(readTable().filter((row) => waitingReasonOf(row)).map((row) => [row.id, waitingReasonOf(row)]))
      .toEqual([
        ["tab-zl", "waits for the lead's word on tab stops"],
        ["tab-zs", "waits for the lead's word on tab stops"],
        ["tab-g$", "waits for the lead's word on tab stops"],
      ]);
  });

  test("the table answers Neovim's own width for every row (no row came from a run at another width)", () => {
    expect(readTable().filter((row) => row.answer.width !== row.case.cols).map((row) => row.id)).toEqual([]);
  });

  test("a row that is read twice answers the same (the reader adds nothing of its own)", async () => {
    const first = await runRow(rowOf("long-zh"));
    const second = await runRow(rowOf("long-zh"));
    expect(second).toEqual(first);
  }, TIMEOUT * 2);
});
