/**
 * @file hscroll-497-client.test.ts
 * @description #497 — the rows of Neovim's table that the order names for the REAL client, on the path a user
 * takes: a daemon of this process on a private socket, the terminal client in a pseudo-terminal, the keys
 * written to the terminal and the screen read from what the client writes (`test/helpers/hscroll-497.ts`).
 *
 * The edge marks, in the three situations the table has them in, and the wide character cut by an edge:
 *   - marks off: nothing is drawn at either edge (`marks-off-long`);
 *   - marks on: `<` over the first cell and `>` over the last (`marks-on-right`, `marks-on-left`);
 *   - a wide character cut by an edge draws `<` and `>` with the marks off (`cjk-zl`);
 *   - a long line that is not scrolled draws no dots at its end (`long-ze`).
 * And one case of `zl` with a count, then `zh` without one (`long-zh`), one row that asks for whole rows
 * (`rows-marks-on-short-line-below`: the rows of the text area are read from the frame the client writes), `zL`
 * by half of the whole pane (`long-zL`: the keys read the width of the pane in the scope of the client's frame),
 * and the wrap turned on by its key after a scroll, then a key (`wrap-after-scroll`: the first column is 0 after
 * the key). #503: the three rows with a tab, the whole row of one, and the width of a tab set to 4 on the daemon
 * before the keys (`tab-ts4-*`).
 *
 * The answers are Neovim's (`test/fixtures/hscroll-497/expected-table.json`); the terminal is as wide as the
 * text area of the row plus the gutter.
 */

import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { WRAP_KEYS, charactersOf, givenOf, readTable, rowsSay, runTmaxCase, startHscrollSession, stopHscrollSession } from "../helpers/hscroll-497.ts";

/** The rows of the table this test runs, and what each is here for. */
const RUN: readonly [id: string, what: string][] = [
  ["long-zh", "5zl, then zh without a count"],
  ["long-zL", "zL by half of the whole pane, the gutter counted: Neovim with its line numbers"],
  ["long-z<Right>", "z then the Right arrow of the terminal"],
  ["long-z<Left>", "5zl, then z and the Left arrow of the terminal"],
  ["marks-off-long", "the marks are off: no mark at either edge"],
  ["long-ze", "the marks are off: a long line not scrolled has no dots at its end"],
  ["marks-on-right", "the marks are on: > over the last cell"],
  ["marks-on-left", "the marks are on: < over the first cell and > over the last"],
  ["cjk-zl", "a wide character cut by both edges: < and > with the marks off"],
  ["rows-marks-on-short-line-below", "a row that asks for whole rows: the short line under the scrolled one draws no <, and the rows are read from what the client writes"],
  ["dots-g$", "the marks on and the line not scrolled: it ends in ..> and the cursor stands on the cell of >"],
  ["wrap-after-scroll", "5zl, then the wrap turned on by its mode, then 2l: the first column is 0 after the key"],
  // #503: a tab counts to the next multiple of the width of a tab — the three rows skipped in #497, the whole
  // row, and the setting written on the daemon before the keys
  ["tab-zl", "a tab: the cursor's column is the last cell of the tab"],
  ["tab-zs", "a tab: zs puts its first cell in the first column"],
  ["tab-g$", "a tab, the row not scrolled: the last cell of the row is the one after the third tab"],
  ["tab-rows", "a tab: the whole row, as Neovim draws it (blanks where the tabs are)"],
  // (`tab-ts4-rows` is not here: no key follows its setting, and a setting written on the daemon draws no new
  // frame until a key comes — as with the two settings of #497; the rows below write it before keys that follow)
  ["tab-ts4-zl", "the width of a tab set to 4 on the daemon before the keys: zl"],
  ["tab-ts4-zs", "the width of a tab set to 4: zs"],
  ["tab-ts4-g$", "the width of a tab set to 4: g$"],
  ["tab-ts4-gM", "the width of a tab set to 4: gM goes to half the line, which is another cell under 4"],
  // #503, round 2: a tab cut by an edge of the window
  ["tab-g$-cut", "a tab whose first cell is the last cell of the window: the cursor stays on it and the view follows"],
  ["tab-marks-cut", "the marks on and the view scrolled into a tab: < on the first cell, > on the last"],
  ["tab-follow-cut", "the cursor put on a tab whose last cell is outside the window, then a key: the view follows by the last cell"],
  ["tab-wrap-after-g$", "the cursor on a tab under wrap, the wrap turned on by its key: g$ reads the screen row where the cursor is drawn"],
];
/** A daemon and a client are started for every row; under the load of the machine that can take a while. */
const TIMEOUT = 180_000;

const rowOf = (id: string) => {
  const row = readTable().find((r) => r.id === id);
  if (!row) throw new Error(`no row ${id} in the table`);
  return row;
};

describe("#497 — the real client: the keys of a row give Neovim's first visible column, cursor column and edge cells", () => {
  for (const [id, what] of RUN) {
    const row = rowOf(id);
    test(`${id} (${what}): ${JSON.stringify(row.case.keysTmax)}${row.case.thenKeysTmax ? ` then ${JSON.stringify(row.case.thenKeysTmax)}` : ""} on a line of ${charactersOf(row.case.lines[0]!)} characters from character ${row.case.cursorCharIdx}, a text area of ${row.case.cols} columns${row.case.settingsTmax ? ` after ${row.case.settingsTmax}` : ""}${row.case.wrapAfter ? ` then ${JSON.stringify(WRAP_KEYS)}` : ""}`
      + ` — first column ${row.answer.firstVisibleCol}, cursor at column ${row.answer.cursorScreenCol}, cells [${row.answer.firstCell}] and [${row.answer.lastCell}]${rowsSay(row)}`, { timeout: TIMEOUT }, async () => {
      const dir = mkdtempSync(join(tmpdir(), "hscroll-497-case-"));
      const caseFile = join(dir, `${id}.txt`);
      writeFileSync(caseFile, row.case.lines.join("\n") + "\n");
      const session = await startHscrollSession(testSocketPath("hscroll-497"), row.case.cols);
      try {
        expect(await runTmaxCase(session, row.case, caseFile)).toEqual(givenOf(row));
      } finally {
        await stopHscrollSession(session).catch(() => undefined);
        rmSync(dir, { recursive: true, force: true });
      }
    });
  }
});
