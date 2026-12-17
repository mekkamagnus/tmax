#!/usr/bin/env bun
/**
 * gen-table.ts — generates the expected-values table for issue #497 (step 4)
 * by ASKING NEOVIM: every case of the table runs through the same probe as
 * compare.ts (same file, same width, same keys) and the answer is written to
 * expected-table.json. tmax's opinion is NOT consulted: Neovim is the oracle.
 *
 * Run: bun test/fixtures/hscroll-497/gen-table.ts
 *   → rewrites test/fixtures/hscroll-497/expected-table.json
 */

import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { caseFileName, runNvim, type Case } from "./compare.ts";

/** The full table: short line; a line longer than the window; each key alone;
 *  each key with counts 1, 3, 10; a count that goes past the end of the line;
 *  wide characters (CJK); tabs; a very long word; wrap on; the settings
 *  non-default (sidescroll 0 and 5, sidescrolloff 2). */
const LONG = "the quick brown fox jumps over the lazy dog and keeps running far beyond";
const WORD = "supercalifragilisticexpialidociousandthensomemorelettersafterthatforever";
const CJK = "中文文本很宽确实每一行都超过窗口的宽度很多字符";
const TABLINE = "col1\tcol2\tcol3\tcol4\tcol5\tcol6\tcol7\tcol8";
/** #503: a line whose tabs do not all start on a multiple of 8, so that 'tabstop' 4 and 8 give it other cells. */
const TAB4LINE = "ab\tcdef\tghij\tklmn\tmnop\tqrst";
/** #503: a tab that covers the cells 8 to 15 in a window of 12 columns, under 'wrap'. */
const TABWRAP = "aaaaaaaa\tbbbbbbbbbbbb";
/** #503: a line of 16 cells under 'wrap' in a window of 12 columns: a tab of 8, then eight characters (the first
 *  screen row is the tab and four characters, the second the four others). */
const TABWRAP2 = "\tabcdefgh";
/** Neovim's marks: the characters at the edges, drawn only while 'list' is on. */
const MARKS_ON = "set list listchars=extends:>,precedes:<";
/** Neovim's marks on a line that holds a tab: with 'list' on Neovim draws a tab as `^I`, or as the first two
 *  characters that 'listchars' names — never as blanks by `:set` (the spaces before the comma are dropped: E1511,
 *  measured in GRADE/503/nvim-marks-tab.out). The setting is written by `:let`, with two spaces by `nr2char`. */
const MARKS_ON_TABS = "set list | execute \"let &lcs = 'tab:' . nr2char(32) . nr2char(32) . ',extends:>,precedes:<'\"";

/** The last three cells of a text area of 20 columns: the dots and the `>` of a long line that is not scrolled. */
const DOTS20: Array<[number, string]> = [[18, "."], [19, "."], [20, ">"]];
/** One line under another: the `g` keys with a count move down (or not) from the first. */
const THRICE = [LONG, `b${LONG.slice(1)}`, `c${LONG.slice(1)}`];
/** A line of 200 characters, without a blank at its end: longer than a window of 80. */
const LONG200 = Array.from({ length: 6 }, () => LONG).join(" ").slice(0, 200).trimEnd();
const TABLE: readonly Case[] = [
  // --- the ground: a short line (all keys are no-ops or harmless) ---
  { id: "short-zl", lines: ["hi"], cursorCharIdx: 0, keysNvim: "zl", keysTmax: "zl", cols: 20 },
  { id: "short-zh", lines: ["hi"], cursorCharIdx: 1, keysNvim: "zh", keysTmax: "zh", cols: 20 },
  { id: "short-g$", lines: ["hi"], cursorCharIdx: 0, keysNvim: "g$", keysTmax: "g$", cols: 20 },

  // --- a line longer than the window, each key ALONE ---
  { id: "long-zl", lines: [LONG], cursorCharIdx: 3, keysNvim: "zl", keysTmax: "zl", cols: 20 },
  { id: "long-zh", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zlzh", keysTmax: "5zlzh", cols: 20 },
  { id: "long-z<Right>", lines: [LONG], cursorCharIdx: 3, keysNvim: "z\\<Right>", keysTmax: "z\x1b[C", cols: 20 },
  { id: "long-z<Left>", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zlz\\<Left>", keysTmax: "5zlz\x1b[D", cols: 20 },
  // `zL` and `zH` are measured in the WHOLE window, the column of the line numbers counted: their rows give
  // Neovim its line numbers (`number`; the block "after round 4" at the end of the table says why)
  { id: "long-zL", lines: [LONG], cursorCharIdx: 3, keysNvim: "zL", keysTmax: "zL", cols: 20, number: true },
  { id: "long-zH", lines: [LONG], cursorCharIdx: 3, keysNvim: "zLzH", keysTmax: "zLzH", cols: 20, number: true },
  { id: "long-zs", lines: [LONG], cursorCharIdx: 10, keysNvim: "zs", keysTmax: "zs", cols: 20 },
  { id: "long-ze", lines: [LONG], cursorCharIdx: 10, keysNvim: "ze", keysTmax: "ze", cols: 20 },
  { id: "long-g0", lines: [LONG], cursorCharIdx: 10, keysNvim: "5zlg0", keysTmax: "5zlg0", cols: 20 },
  { id: "long-g^", lines: [LONG], cursorCharIdx: 10, keysNvim: "5zlg^", keysTmax: "5zlg^", cols: 20 },
  { id: "long-gm", lines: [LONG], cursorCharIdx: 3, keysNvim: "gm", keysTmax: "gm", cols: 20 },
  { id: "long-gM", lines: [LONG], cursorCharIdx: 3, keysNvim: "gM", keysTmax: "gM", cols: 20 },
  { id: "long-g$", lines: [LONG], cursorCharIdx: 3, keysNvim: "g$", keysTmax: "g$", cols: 20 },
  // with a count, `g$` goes down count − 1 lines first (Neovim, `normal.c`: `cursor_down(cap->count1 - 1)`), and
  // no further than the last line; `g0`, `g^` and `gm` stay on their line (measured: `scratch-hscroll/probe8.out`)
  { id: "count3-g$", lines: THRICE, cursorCharIdx: 3, keysNvim: "3g$", keysTmax: "3g$", cols: 20 },
  { id: "count99-g$", lines: THRICE, cursorCharIdx: 3, keysNvim: "99g$", keysTmax: "99g$", cols: 20 },
  { id: "count3-g0", lines: THRICE, cursorCharIdx: 10, keysNvim: "3g0", keysTmax: "3g0", cols: 20 },
  { id: "count3-g^", lines: THRICE, cursorCharIdx: 10, keysNvim: "3g^", keysTmax: "3g^", cols: 20 },
  { id: "count3-gm", lines: THRICE, cursorCharIdx: 3, keysNvim: "3gm", keysTmax: "3gm", cols: 20 },

  // --- each key with counts 1, 3, 10 ---
  { id: "count1-zl", lines: [LONG], cursorCharIdx: 3, keysNvim: "1zl", keysTmax: "1zl", cols: 20 },
  { id: "count3-zl", lines: [LONG], cursorCharIdx: 3, keysNvim: "3zl", keysTmax: "3zl", cols: 20 },
  { id: "count10-zl", lines: [LONG], cursorCharIdx: 3, keysNvim: "10zl", keysTmax: "10zl", cols: 20 },
  { id: "count3-zh", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zl3zh", keysTmax: "5zl3zh", cols: 20 },
  { id: "count10-zh", lines: [LONG], cursorCharIdx: 3, keysNvim: "10zl10zh", keysTmax: "10zl10zh", cols: 20 },
  { id: "count1-zL", lines: [LONG], cursorCharIdx: 3, keysNvim: "1zL", keysTmax: "1zL", cols: 20, number: true },
  { id: "count3-zL", lines: [LONG], cursorCharIdx: 3, keysNvim: "3zL", keysTmax: "3zL", cols: 20, number: true },
  { id: "count10-zL", lines: [LONG], cursorCharIdx: 3, keysNvim: "10zL", keysTmax: "10zL", cols: 20, number: true },
  { id: "count3-gM", lines: [LONG], cursorCharIdx: 3, keysNvim: "3gM", keysTmax: "3gM", cols: 20 },
  { id: "count90-gM", lines: [LONG], cursorCharIdx: 3, keysNvim: "90gM", keysTmax: "90gM", cols: 20 },

  // --- a count that goes past the end of the line ---
  { id: "pastend-zl", lines: [LONG], cursorCharIdx: 3, keysNvim: "999zl", keysTmax: "999zl", cols: 20 },
  { id: "pastend-zL", lines: [LONG], cursorCharIdx: 3, keysNvim: "999zL", keysTmax: "999zL", cols: 20, number: true },
  { id: "pastend-ze-short", lines: ["abc"], cursorCharIdx: 1, keysNvim: "ze", keysTmax: "ze", cols: 20 },
  // the limit is the line of the CURSOR: a line of 100 characters under the cursor's line of 72 does not move it
  { id: "pastend-zl-longer-line-below", lines: [LONG, "y".repeat(100)], cursorCharIdx: 3, keysNvim: "999zl", keysTmax: "999zl", cols: 20 },
  // the key `0` on a scrolled view: the cursor goes to the first character of the line and the view to its first
  // column, whatever the margin (round 3, finding 1: `viewport-left-set` moves the cursor since the change,
  // and the binding put the cursor on the first column BEFORE it called it)
  { id: "zero-scrolled", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zl0", keysTmax: "5zl0", cols: 20 },
  { id: "zero-past-end", lines: [LONG], cursorCharIdx: 3, keysNvim: "999zl0", keysTmax: "999zl0", cols: 20 },
  { id: "zero-scrolled-margin2", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zl0", keysTmax: "5zl0", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },
  { id: "zero-past-end-margin2", lines: [LONG], cursorCharIdx: 3, keysNvim: "999zl0", keysTmax: "999zl0", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },

  // --- wide characters (CJK) ---
  { id: "cjk-zl", lines: [CJK], cursorCharIdx: 2, keysNvim: "zl", keysTmax: "zl", cols: 12 },
  { id: "cjk-zs", lines: [CJK], cursorCharIdx: 4, keysNvim: "zs", keysTmax: "zs", cols: 12 },
  { id: "cjk-g$", lines: [CJK], cursorCharIdx: 1, keysNvim: "g$", keysTmax: "g$", cols: 12 },
  { id: "cjk-zL", lines: [CJK], cursorCharIdx: 1, keysNvim: "zL", keysTmax: "zL", cols: 12, number: true },
  // a wide character cut by the RIGHT edge, the line not scrolled and the marks off: the `>` is drawn anyway
  { id: "cjk-cut-right-unscrolled", lines: [CJK], cursorCharIdx: 0, keysNvim: "", keysTmax: "", cols: 13 },

  // --- tabs ---
  { id: "tab-zl", lines: [TABLINE], cursorCharIdx: 4, keysNvim: "zl", keysTmax: "zl", cols: 20 },
  { id: "tab-zs", lines: [TABLINE], cursorCharIdx: 9, keysNvim: "zs", keysTmax: "zs", cols: 20 },
  { id: "tab-g$", lines: [TABLINE], cursorCharIdx: 4, keysNvim: "g$", keysTmax: "g$", cols: 20 },

  // --- a very long word ---
  { id: "word-g$", lines: [WORD], cursorCharIdx: 5, keysNvim: "g$", keysTmax: "g$", cols: 20 },
  { id: "word-zs", lines: [WORD], cursorCharIdx: 30, keysNvim: "zs", keysTmax: "zs", cols: 20 },
  { id: "word-zL", lines: [WORD], cursorCharIdx: 5, keysNvim: "zL", keysTmax: "zL", cols: 20, number: true },

  // --- wrap ON (measure what Neovim does; do not guess) ---
  { id: "wrap-zl", lines: [LONG], cursorCharIdx: 3, keysNvim: "zl", keysTmax: "zl", cols: 20, wrap: true },
  { id: "wrap-zL", lines: [LONG], cursorCharIdx: 3, keysNvim: "zL", keysTmax: "zL", cols: 20, wrap: true, number: true },
  { id: "wrap-g0", lines: [LONG], cursorCharIdx: 3, keysNvim: "g0", keysTmax: "g0", cols: 20, wrap: true },
  { id: "wrap-g$", lines: [LONG], cursorCharIdx: 3, keysNvim: "g$", keysTmax: "g$", cols: 20, wrap: true },
  { id: "wrap-gm", lines: [LONG], cursorCharIdx: 3, keysNvim: "gm", keysTmax: "gm", cols: 20, wrap: true },
  // `g$` with a count in a buffer that wraps: Neovim goes down count − 1 SCREEN lines, then to the end of that
  // screen line (round 3, finding 2). One line of 72 characters wraps over 4 screen rows of 20 columns. Beyond
  // the first screen row the rows are `textOnly`: tmax wraps at word boundaries where Neovim wraps at cells, so
  // the cursor's column on the screen is compared by its PLACE IN THE TEXT alone
  // (the cursor of `2g$` stands on the space at the end of the first screen row: Neovim shows that space at the start of the next row)
  { id: "wrap-count2-g$", lines: [LONG], cursorCharIdx: 3, keysNvim: "2g$", keysTmax: "2g$", cols: 20, wrap: true, textOnly: true },
  { id: "wrap-count3-g$", lines: [LONG], cursorCharIdx: 3, keysNvim: "3g$", keysTmax: "3g$", cols: 20, wrap: true, textOnly: true },
  { id: "wrap-count99-g$", lines: [LONG], cursorCharIdx: 3, keysNvim: "99g$", keysTmax: "99g$", cols: 20, wrap: true, textOnly: true },
  // and over two lines: the fourth screen row down is the first row of the second line
  { id: "wrap-count3-g$-two-lines", lines: [LONG, THRICE[1]!], cursorCharIdx: 3, keysNvim: "3g$", keysTmax: "3g$", cols: 20, wrap: true, textOnly: true },
  { id: "wrap-count4-g$-two-lines", lines: [LONG, THRICE[1]!], cursorCharIdx: 3, keysNvim: "4g$", keysTmax: "4g$", cols: 20, wrap: true, textOnly: true },
  { id: "wrap-count99-g$-two-lines", lines: [LONG, THRICE[1]!], cursorCharIdx: 3, keysNvim: "99g$", keysTmax: "99g$", cols: 20, wrap: true, textOnly: true },

  // --- the settings non-default ---
  { id: "ss0-l-move", lines: [LONG], cursorCharIdx: 3, keysNvim: "20l", keysTmax: "20l", cols: 20, settingsNvim: "set sidescroll=0", settingsTmax: "(sidescroll-set 0)" },
  { id: "ss5-l-move", lines: [LONG], cursorCharIdx: 3, keysNvim: "20l", keysTmax: "20l", cols: 20, settingsNvim: "set sidescroll=5", settingsTmax: "(sidescroll-set 5)" },
  { id: "ss5-zl", lines: [LONG], cursorCharIdx: 3, keysNvim: "zl", keysTmax: "zl", cols: 20, settingsNvim: "set sidescroll=5", settingsTmax: "(sidescroll-set 5)" },
  { id: "sso2-l-move", lines: [LONG], cursorCharIdx: 3, keysNvim: "19l", keysTmax: "19l", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },
  { id: "sso2-g$", lines: [LONG], cursorCharIdx: 3, keysNvim: "g$", keysTmax: "g$", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },

  // --- the marks setting (Neovim: extends/precedes draw only when 'list' is ON — measured) ---
  { id: "marks-off-long", lines: [LONG], cursorCharIdx: 3, keysNvim: "zl", keysTmax: "zl", cols: 20 },
  { id: "marks-on-right", lines: [LONG], cursorCharIdx: 3, keysNvim: "zl", keysTmax: "zl", cols: 20, settingsNvim: "set list listchars=extends:>,precedes:<", settingsTmax: "(edge-marks-set t)" },
  { id: "marks-on-left", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zl", keysTmax: "5zl", cols: 20, settingsNvim: "set list listchars=extends:>,precedes:<", settingsTmax: "(edge-marks-set t)" },
  // an UNSCROLLED long line: only the right mark is there
  { id: "marks-on-unscrolled", lines: [LONG], cursorCharIdx: 3, keysNvim: "", keysTmax: "", cols: 20, settingsNvim: "set list listchars=extends:>,precedes:<", settingsTmax: "(edge-marks-set t)" },
  // scrolled left of the cursor and back to the first column: no mark is left
  { id: "marks-on-back-to-start", lines: [LONG], cursorCharIdx: 3, keysNvim: "999zl999zh", keysTmax: "999zl999zh", cols: 20, settingsNvim: "set list listchars=extends:>,precedes:<", settingsTmax: "(edge-marks-set t)" },

  // --- the rules of the change the rows above do not reach (added 2026-12-16, after the change was built) ---
  // `ze` on a view that is scrolled
  { id: "ze-scrolled-past-cursor", lines: [LONG], cursorCharIdx: 25, keysNvim: "10zlze", keysTmax: "10zlze", cols: 20 },
  { id: "ze-scrolled-cursor-on-screen", lines: [LONG], cursorCharIdx: 12, keysNvim: "5zlze", keysTmax: "5zlze", cols: 20 },
  { id: "ze-margin2", lines: [LONG], cursorCharIdx: 25, keysNvim: "ze", keysTmax: "ze", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },
  // `ze` with a margin at the boundary: the view goes back to the first column when the end of the cursor's
  // character PLUS the margin comes before the last column (Neovim, `normal.c`: `if (col + siso < n) col = 0`);
  // one cell further right it scrolls so that the end stands `margin` cells before the right edge
  { id: "ze-boundary-in", lines: [LONG], cursorCharIdx: 17, keysNvim: "ze", keysTmax: "ze", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },
  { id: "ze-boundary-out", lines: [LONG], cursorCharIdx: 18, keysNvim: "ze", keysTmax: "ze", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },
  { id: "ze-boundary-out2", lines: [LONG], cursorCharIdx: 19, keysNvim: "ze", keysTmax: "ze", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },
  { id: "zs-margin2", lines: [LONG], cursorCharIdx: 25, keysNvim: "zs", keysTmax: "zs", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },
  // moving LEFT out of the window: it follows by the step, by one cell, or to the middle
  { id: "left-step5", lines: [LONG], cursorCharIdx: 3, keysNvim: "20zl6h", keysTmax: "20zl6h", cols: 20, settingsNvim: "set sidescroll=5", settingsTmax: "(sidescroll-set 5)" },
  { id: "left-step1", lines: [LONG], cursorCharIdx: 3, keysNvim: "20zl3h", keysTmax: "20zl3h", cols: 20 },
  // exactly half the window to the left (from the cell 20 to the cell 10): the cursor lands in the middle, as at
  // half the window or more (round 3: the sentence said "more than half")
  { id: "left-half-window", lines: [LONG], cursorCharIdx: 3, keysNvim: "20zl10h", keysTmax: "20zl10h", cols: 20 },
  { id: "left-step2", lines: [LONG], cursorCharIdx: 3, keysNvim: "20l17h", keysTmax: "20l17h", cols: 20, settingsNvim: "set sidescroll=2", settingsTmax: "(sidescroll-set 2)" },
  { id: "left-step5-margin2", lines: [LONG], cursorCharIdx: 3, keysNvim: "20zl11h", keysTmax: "20zl11h", cols: 20, settingsNvim: "set sidescroll=5 sidescrolloff=2", settingsTmax: "(progn (sidescroll-set 5) (sidescrolloff-set 2))" },
  { id: "left-step1-margin2", lines: [LONG], cursorCharIdx: 3, keysNvim: "20zl5h", keysTmax: "20zl5h", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },
  { id: "left-step5-margin2-far", lines: [LONG], cursorCharIdx: 62, keysNvim: "40zl43h", keysTmax: "40zl43h", cols: 20, settingsNvim: "set sidescroll=5 sidescrolloff=2", settingsTmax: "(progn (sidescroll-set 5) (sidescrolloff-set 2))" },
  { id: "left-margin2", lines: [LONG], cursorCharIdx: 3, keysNvim: "20l18h", keysTmax: "20l18h", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },
  // moving RIGHT out of the window: a cursor that leaves it by less than half the window scrolls by the missing
  // cells (never less than the step); by half the window or more it lands in the middle
  { id: "middle-step5-near", lines: [LONG], cursorCharIdx: 3, keysNvim: "25l", keysTmax: "25l", cols: 20, settingsNvim: "set sidescroll=5", settingsTmax: "(sidescroll-set 5)" },
  { id: "middle-step5-far", lines: [LONG], cursorCharIdx: 3, keysNvim: "26l", keysTmax: "26l", cols: 20, settingsNvim: "set sidescroll=5", settingsTmax: "(sidescroll-set 5)" },
  { id: "middle-step1-far", lines: [LONG], cursorCharIdx: 3, keysNvim: "26l", keysTmax: "26l", cols: 20 },
  { id: "middle-step2-near", lines: [LONG], cursorCharIdx: 3, keysNvim: "25l", keysTmax: "25l", cols: 20, settingsNvim: "set sidescroll=2", settingsTmax: "(sidescroll-set 2)" },
  { id: "middle-step2-far", lines: [LONG], cursorCharIdx: 3, keysNvim: "26l", keysTmax: "26l", cols: 20, settingsNvim: "set sidescroll=2", settingsTmax: "(sidescroll-set 2)" },
  { id: "step3-margin1-16l", lines: [LONG], cursorCharIdx: 3, keysNvim: "16l", keysTmax: "16l", cols: 20, settingsNvim: "set sidescroll=3 sidescrolloff=1", settingsTmax: "(progn (sidescroll-set 3) (sidescrolloff-set 1))" },
  { id: "step3-margin1-25l", lines: [LONG], cursorCharIdx: 3, keysNvim: "25l", keysTmax: "25l", cols: 20, settingsNvim: "set sidescroll=3 sidescrolloff=1", settingsTmax: "(progn (sidescroll-set 3) (sidescrolloff-set 1))" },
  // `zH` with a count after `zL` with one
  { id: "count-zL-zH", lines: [LONG], cursorCharIdx: 3, keysNvim: "10zL3zH", keysTmax: "10zL3zH", cols: 20, number: true },
  // when the margin leaves no room on both sides of the cursor (the margin is half the window or more): the cursor
  // goes to the middle of the window, whatever the step. A wide character needs two cells more than a narrow one,
  // so a margin of 9 is past room for it at 20 columns (round 1 of the grading, finding 6; `scratch-hscroll/probe7.out`)
  { id: "noroom-cjk", lines: [CJK], cursorCharIdx: 0, keysNvim: "l", keysTmax: "l", cols: 12, settingsNvim: "set sidescrolloff=5", settingsTmax: "(sidescrolloff-set 5)" },
  { id: "noroom-l-move", lines: [LONG], cursorCharIdx: 3, keysNvim: "20l", keysTmax: "20l", cols: 20, settingsNvim: "set sidescrolloff=10", settingsTmax: "(sidescrolloff-set 10)" },
  { id: "noroom-1l", lines: [LONG], cursorCharIdx: 3, keysNvim: "1l", keysTmax: "1l", cols: 20, settingsNvim: "set sidescrolloff=12", settingsTmax: "(sidescrolloff-set 12)" },
  { id: "noroom-wide", lines: [CJK], cursorCharIdx: 0, keysNvim: "5l", keysTmax: "5l", cols: 20, settingsNvim: "set sidescrolloff=9", settingsTmax: "(sidescrolloff-set 9)" },
  { id: "noroom-left", lines: [LONG], cursorCharIdx: 3, keysNvim: "10zl9h", keysTmax: "10zl9h", cols: 20, settingsNvim: "set sidescrolloff=11", settingsTmax: "(sidescrolloff-set 11)" },
  // whole rows (`wholeRows`): a rule that shows on a row other than the cursor's, or on a cell that is neither
  // the first nor the last of the text area. A short line under a scrolled one draws no `<`, with the marks off
  // or on; the scroll stops at the end of the CURSOR's short line while a longer line goes on under it; with the
  // marks on, a wide character that starts at the first visible column is covered by `<` on both of its cells
  { id: "rows-marks-off-short-line-below", lines: [LONG, "short", ""], cursorCharIdx: 3, keysNvim: "5zl", keysTmax: "5zl", cols: 20, wholeRows: true },
  { id: "rows-marks-on-short-line-below", lines: [LONG, "short", ""], cursorCharIdx: 3, keysNvim: "5zl", keysTmax: "5zl", cols: 20, settingsNvim: "set list listchars=extends:>,precedes:<", settingsTmax: "(edge-marks-set t)", wholeRows: true },
  { id: "rows-marks-on-scrolled-past-longer-line", lines: ["short", LONG], cursorCharIdx: 0, keysNvim: "999zl", keysTmax: "999zl", cols: 20, settingsNvim: "set list listchars=extends:>,precedes:<", settingsTmax: "(edge-marks-set t)", wholeRows: true },
  { id: "rows-marks-on-wide-char-first-column", lines: [CJK], cursorCharIdx: 0, keysNvim: "2zl", keysTmax: "2zl", cols: 12, settingsNvim: "set list listchars=extends:>,precedes:<", settingsTmax: "(edge-marks-set t)", wholeRows: true },

  // --- the marks of today, by the word "Dots then >" (2026-12-16, 13:15; C-10) ---
  // With the setting on, a long line that is NOT scrolled ends in `..>`: Neovim's `>` in the last cell and the
  // two dots of the old `...` on the two cells before it (the text under them is not drawn). Neovim draws text
  // under the dots, so each row names the cells that are the decision of the user (`tmaxCells`); everything
  // else in the answer is Neovim's. The old `«` and `»` are drawn nowhere: a scrolled row is Neovim's row.
  // With the setting off nothing is drawn.
  { id: "dots-unscrolled", lines: [LONG], cursorCharIdx: 3, keysNvim: "", keysTmax: "", cols: 20, settingsNvim: MARKS_ON, settingsTmax: "(edge-marks-set t)", wholeRows: true, tmaxCells: DOTS20 },
  { id: "dots-narrow", lines: [LONG], cursorCharIdx: 3, keysNvim: "", keysTmax: "", cols: 12, settingsNvim: MARKS_ON, settingsTmax: "(edge-marks-set t)", wholeRows: true, tmaxCells: [[10, "."], [11, "."], [12, ">"]] },
  // a wide character against the dots: Neovim shows it (or cuts it with a `>`); tmax keeps the text of the first
  // `width - 3` cells. In a window of 13 the five wide characters fill the 10 cells exactly (no blank cell)
  { id: "dots-wide", lines: [CJK], cursorCharIdx: 0, keysNvim: "", keysTmax: "", cols: 13, settingsNvim: MARKS_ON, settingsTmax: "(edge-marks-set t)", wholeRows: true, tmaxCells: [[11, "."], [12, "."], [13, ">"]] },
  // a wide character that STARTS on the last cell of the text and does not fit: that cell is left blank, as the
  // old `...` did (round 2, finding 8: no row showed the blank). Neovim draws both characters, with no `>`
  { id: "dots-wide-blank", lines: ["abcdefghi中文文本很宽确实"], cursorCharIdx: 0, keysNvim: "", keysTmax: "", cols: 13, settingsNvim: MARKS_ON, settingsTmax: "(edge-marks-set t)", wholeRows: true, tmaxCells: [[10, " "], [11, "."], [12, "."], [13, ">"]] },
  // the same in a window of 20: the text keeps 17 cells, an odd number, so the ninth wide character (cells 17
  // and 18) cannot fit: cell 17 is blank and Neovim's row has no `>` (its last wide character ends on the last cell)
  { id: "dots-wide-blank20", lines: [CJK], cursorCharIdx: 0, keysNvim: "", keysTmax: "", cols: 20, settingsNvim: MARKS_ON, settingsTmax: "(edge-marks-set t)", wholeRows: true, tmaxCells: [[17, " "], [18, "."], [19, "."], [20, ">"]] },
  // the cursor stands on the cell of `>` (Neovim draws the mark over the character under the cursor)
  { id: "dots-g$", lines: [LONG], cursorCharIdx: 3, keysNvim: "g$", keysTmax: "g$", cols: 20, settingsNvim: MARKS_ON, settingsTmax: "(edge-marks-set t)", wholeRows: true, tmaxCells: DOTS20 },
  // scrolled to the end and back to the first column: no `<` is left, the dots are back
  { id: "dots-back-to-start", lines: [LONG], cursorCharIdx: 3, keysNvim: "999zl999zh", keysTmax: "999zl999zh", cols: 20, settingsNvim: MARKS_ON, settingsTmax: "(edge-marks-set t)", wholeRows: true, tmaxCells: DOTS20 },
  // a line that ends before the right edge: nothing is drawn, with the marks on
  { id: "dots-none-line-ends", lines: ["x".repeat(19)], cursorCharIdx: 3, keysNvim: "", keysTmax: "", cols: 20, settingsNvim: MARKS_ON, settingsTmax: "(edge-marks-set t)", wholeRows: true },
  { id: "dots-none-line-fills", lines: ["y".repeat(20)], cursorCharIdx: 3, keysNvim: "", keysTmax: "", cols: 20, settingsNvim: MARKS_ON, settingsTmax: "(edge-marks-set t)", wholeRows: true },
  // the setting off: nothing is drawn
  { id: "dots-off", lines: [LONG], cursorCharIdx: 3, keysNvim: "", keysTmax: "", cols: 20, wholeRows: true },
  { id: "dots-off-after-on", lines: [LONG], cursorCharIdx: 3, keysNvim: "", keysTmax: "", cols: 20, settingsNvim: "set list listchars=extends:>,precedes:< | set nolist", settingsTmax: "(progn (edge-marks-set t) (edge-marks-set nil))", wholeRows: true },

  // --- after round 4: the line numbers of Neovim on (`number`) ---
  // Its window is then the text area plus its column of 4 cells, as the terminal of tmax in the tests is the text
  // area plus its gutter. `zL` and `zH` are the two keys measured in the WHOLE window (Neovim's `nv_zet` halves
  // `w_width_inner`, the column of the numbers counted: round 4, finding 2), so every row whose keys hold one of
  // them is marked `number`. The rows here read the OTHER rules with the numbers on: they take the text width in
  // both editors, and say so with a number column on the side.
  { id: "number-2zL", lines: [LONG], cursorCharIdx: 3, keysNvim: "2zL", keysTmax: "2zL", cols: 20, number: true },
  { id: "number-zL-zH", lines: [LONG], cursorCharIdx: 3, keysNvim: "zLzH", keysTmax: "zLzH", cols: 20, number: true },
  { id: "number-3zH", lines: [LONG], cursorCharIdx: 3, keysNvim: "3zH", keysTmax: "3zH", cols: 20, number: true },
  { id: "number-zs", lines: [LONG], cursorCharIdx: 25, keysNvim: "zs", keysTmax: "zs", cols: 20, number: true },
  { id: "number-ze", lines: [LONG], cursorCharIdx: 25, keysNvim: "ze", keysTmax: "ze", cols: 20, number: true },
  { id: "number-gm", lines: [LONG], cursorCharIdx: 3, keysNvim: "gm", keysTmax: "gm", cols: 20, number: true },
  { id: "number-g$", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zlg$", keysTmax: "5zlg$", cols: 20, number: true },
  { id: "number-g0", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zlg0", keysTmax: "5zlg0", cols: 20, number: true },
  { id: "number-l-move", lines: [LONG], cursorCharIdx: 3, keysNvim: "20l", keysTmax: "20l", cols: 20, number: true },
  { id: "number-left", lines: [LONG], cursorCharIdx: 3, keysNvim: "24lh", keysTmax: "24lh", cols: 20, number: true },

  // --- after round 4: the wrap turned ON after a scroll (`wrapAfter`; round 4, finding 3) ---
  // Neovim sets its first visible column to 0 the moment 'wrap' is set (`did_set_wrap`), and it stays 0 after
  // every key. Before these rows every row with the wrap on started at the first column: an editor that kept the
  // column of the scroll when the wrap came on passed them all. In tmax the wrap comes on by the key that turns
  // its mode on (`WRAP_KEYS` of the helper), between the two parts of the keys, and the key after it asks the
  // calculation, which answers 0 for a buffer that wraps.
  { id: "wrap-after-scroll", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zl", keysTmax: "5zl", wrapAfter: true, thenKeysNvim: "2l", thenKeysTmax: "2l", cols: 20 },
  // the keys that do nothing in a buffer that wraps, each read after a scroll: `zh`, `zs` and `ze` had no row with
  // the wrap on (`zl` and `zL` have theirs from the first column). `zs` at character 10 and `ze` at character 19
  // would move the first column if they acted
  // `zl` with a count after a scroll: were `zl` to act in a buffer that wraps, its scroll would pass the cursor
  // and carry it to another character (the place of the cursor tells it apart; a `zl` of one cell from the first
  // column does not, the calculation after the key gives 0 again)
  { id: "wrap-after-zl", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zl", keysTmax: "5zl", wrapAfter: true, thenKeysNvim: "10zl", thenKeysTmax: "10zl", cols: 20 },
  { id: "wrap-after-zh", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zl", keysTmax: "5zl", wrapAfter: true, thenKeysNvim: "zh", thenKeysTmax: "zh", cols: 20 },
  { id: "wrap-after-zs", lines: [LONG], cursorCharIdx: 10, keysNvim: "5zl", keysTmax: "5zl", wrapAfter: true, thenKeysNvim: "zs", thenKeysTmax: "zs", cols: 20 },
  { id: "wrap-after-ze", lines: [LONG], cursorCharIdx: 19, keysNvim: "5zl", keysTmax: "5zl", wrapAfter: true, thenKeysNvim: "ze", thenKeysTmax: "ze", cols: 20 },
  { id: "wrap-after-g$", lines: [LONG], cursorCharIdx: 3, keysNvim: "5zl", keysTmax: "5zl", wrapAfter: true, thenKeysNvim: "g$", thenKeysTmax: "g$", cols: 20 },
  // `gM` and `g^` with the wrap on, from the first column: the two `g` keys that had no row with the wrap on.
  // `gM` goes to the middle of the text, beyond the first screen row: read by the place of the cursor alone.
  // `g^` needs blanks before the first character to tell "it moves" from "it does nothing"
  { id: "wrap-gM", lines: [LONG], cursorCharIdx: 3, keysNvim: "gM", keysTmax: "gM", cols: 20, wrap: true, textOnly: true },
  { id: "wrap-g^-blanks", lines: [`   ${LONG.slice(3)}`], cursorCharIdx: 10, keysNvim: "g^", keysTmax: "g^", cols: 20, wrap: true },

  // --- after round 5: branches of the keys that no row reached (the grader named two, the coach four more) ---
  // `gM` with a count above 100 goes to half the line, as without a count (Neovim: a count is a percentage from 1
  // to 100 only)
  { id: "count150-gM", lines: [LONG], cursorCharIdx: 3, keysNvim: "150gM", keysTmax: "150gM", cols: 20 },
  // `gM` after the key `0` (in Neovim the count is 0: half the line; in tmax `0` is a key, not a count)
  { id: "zero-then-gM", lines: [LONG], cursorCharIdx: 3, keysNvim: "0gM", keysTmax: "0gM", cols: 20 },
  // `ze` with the cursor on a WIDE character: its END (the last of its two cells) goes in the last column, not its
  // start. One narrow character before the wide ones puts the sixth of them on cells 11 and 12 of a window of 12
  { id: "cjk-ze-odd-cell", lines: [`a${CJK}`], cursorCharIdx: 6, keysNvim: "ze", keysTmax: "ze", cols: 12 },
  // `g$` when a wide character does not fit before the right edge: the cursor goes one character back (the last
  // cell is the first of the sixth wide character, on cells 11 and 12)
  { id: "cjk-g$-cut", lines: [`a${CJK}`], cursorCharIdx: 1, keysNvim: "g$", keysTmax: "g$", cols: 12 },
  // with the wrap on and the cursor on the SECOND screen row of its line: `g0` goes to the first character of that
  // row (the screen row is found from the cursor's cell), and `g$` on a wide character ends its screen row
  { id: "wrap-g0-row-2", lines: [LONG], cursorCharIdx: 25, keysNvim: "g0", keysTmax: "g0", cols: 20, wrap: true, textOnly: true },
  { id: "wrap-cjk-g$", lines: [CJK], cursorCharIdx: 9, keysNvim: "g$", keysTmax: "g$", cols: 20, wrap: true, textOnly: true },

  // --- after round 6: Neovim WITHOUT its column of line numbers, on a line of 200 characters in a window of 80 ---
  // The answers the sixth row of the panes file reads (round 6, finding 1): after a restored workspace and `set nonu`
  // the keys of tmax must measure the whole pane, as Neovim does with no number column
  { id: "nonumber-g$", lines: [LONG200], cursorCharIdx: 3, keysNvim: "g$", keysTmax: "g$", cols: 80, settingsNvim: "set nonumber" },
  { id: "nonumber-gm", lines: [LONG200], cursorCharIdx: 3, keysNvim: "gm", keysTmax: "gm", cols: 80, settingsNvim: "set nonumber" },

  // --- the end: the rows that the mutation run named (each mutation that lived named a missing row) ---
  // `2g$` on three lines: one line down, not two
  { id: "count2-g$", lines: THRICE, cursorCharIdx: 3, keysNvim: "2g$", keysTmax: "2g$", cols: 20 },
  // a scroll back that passes the cursor with a margin set: the cursor is brought into the window `margin` cells
  // before its right edge (30 cells right, then 25 back)
  { id: "zh-pull-margin2", lines: [LONG], cursorCharIdx: 3, keysNvim: "30zl25zh", keysTmax: "30zl25zh", cols: 20, settingsNvim: "set sidescrolloff=2", settingsTmax: "(sidescrolloff-set 2)" },
  // the same on a line of wide characters: the character at the right edge does not fit, the cursor goes to the
  // one before it
  { id: "cjk-zh-pull-cut", lines: [CJK], cursorCharIdx: 1, keysNvim: "20zl14zh", keysTmax: "20zl14zh", cols: 13 },
  // the cursor outside the window (a command moved it) and a key that asks the column the view already holds:
  // nothing moves in the primitive; the follow after the key brings the cursor back by its middle rule
  { id: "cursor-outside-zH", lines: [LONG], cursorCharIdx: 25, keysNvim: "zH", keysTmax: "zH", cols: 20, number: true },
  // `5g$` on two wrapped lines: four screen rows down is the FIRST row of the second line, and the cursor goes to
  // the last cell of that row (read by the place)
  { id: "wrap-count5-g$-two-lines", lines: [LONG, THRICE[1]!], cursorCharIdx: 3, keysNvim: "5g$", keysTmax: "5g$", cols: 20, wrap: true, textOnly: true },

  // --- #503: a tab has a width of its own (to the next multiple of the width of a tab; Neovim's 'tabstop') ---
  // The three rows above with a tab (`tab-zl`, `tab-zs`, `tab-g$`) run since #503. Every tab of TABLINE starts on a
  // multiple of 8, so that line has the same cells under 'tabstop' 4 and 8 (measured: RECORD-503, N3): the rows of
  // the setting are on TAB4LINE, whose first tab starts on cell 2.
  { id: "tab-rows", lines: [TABLINE], cursorCharIdx: 0, keysNvim: "", keysTmax: "", cols: 20, wholeRows: true },
  // a tab under 'wrap': it covers the cells 8 to 15 and the row is 12 columns — Neovim cuts it across two rows
  { id: "tab-wrap-rows", lines: [TABWRAP], cursorCharIdx: 0, keysNvim: "", keysTmax: "", cols: 12, wrap: true, wholeRows: true },
  { id: "tab-wrap-cursor-rows", lines: [TABWRAP], cursorCharIdx: 8, keysNvim: "", keysTmax: "", cols: 12, wrap: true, wholeRows: true },
  // the width of a tab is 4: the first tab covers the cells 2 and 3, the second the cells 8 to 11
  { id: "tab-ts4-rows", lines: [TAB4LINE], cursorCharIdx: 2, keysNvim: "", keysTmax: "", cols: 20, wholeRows: true, settingsNvim: "set tabstop=4", settingsTmax: "(tab-width-set 4)" },
  { id: "tab-ts4-zl", lines: [TAB4LINE], cursorCharIdx: 2, keysNvim: "zl", keysTmax: "zl", cols: 20, settingsNvim: "set tabstop=4", settingsTmax: "(tab-width-set 4)" },
  { id: "tab-ts4-zs", lines: [TAB4LINE], cursorCharIdx: 2, keysNvim: "zs", keysTmax: "zs", cols: 20, settingsNvim: "set tabstop=4", settingsTmax: "(tab-width-set 4)" },
  { id: "tab-ts4-g$", lines: [TAB4LINE], cursorCharIdx: 2, keysNvim: "g$", keysTmax: "g$", cols: 20, settingsNvim: "set tabstop=4", settingsTmax: "(tab-width-set 4)" },
  { id: "tab-ts4-gM", lines: [TAB4LINE], cursorCharIdx: 2, keysNvim: "gM", keysTmax: "gM", cols: 20, settingsNvim: "set tabstop=4", settingsTmax: "(tab-width-set 4)" },
  // --- #503, round 2: the members of the class "a tab cut by an edge of the window" that no row read ---
  // `2g$` with the wrap on, over a line whose tab adds cells (16 cells in two rows of 12): the screen rows of
  // the line are counted with the cells of its tab
  { id: "tab-wrap-count2-g$", lines: [TABWRAP2, "x"], cursorCharIdx: 0, keysNvim: "2g$", keysTmax: "2g$", cols: 12, wrap: true },
  // the edge marks on and the view scrolled into the first tab (the cells 4 to 7): the tab drawn as blanks in
  // Neovim too, so the whole row is compared (`< col2    col3    c>`: `<` on the first cell only)
  { id: "tab-marks-cut", lines: [TABLINE], cursorCharIdx: 0, keysNvim: "6zl", keysTmax: "6zl", cols: 20, wholeRows: true, settingsNvim: MARKS_ON_TABS, settingsTmax: "(edge-marks-set t)" },
  // `g0`, `gm` and `gM` with the left edge inside the first tab (the character at the first visible cell is the tab)
  { id: "tab-g0-cut", lines: [TABLINE], cursorCharIdx: 0, keysNvim: "6zlg0", keysTmax: "6zlg0", cols: 20 },
  { id: "tab-gm-cut", lines: [TABLINE], cursorCharIdx: 0, keysNvim: "6zlgm", keysTmax: "6zlgm", cols: 20 },
  { id: "tab-gM-cut", lines: [TABLINE], cursorCharIdx: 0, keysNvim: "6zlgM", keysTmax: "6zlgM", cols: 20 },
  // --- #503, round 3: the cursor ON a tab under 'wrap' (the tab covers the cells 8 to 15 in a window of 12: the
  // cursor is drawn on the second screen row, on the tab's last cell): g0, gm and g$ read THAT screen row ---
  { id: "tab-wrap-g0", lines: [TABWRAP], cursorCharIdx: 8, keysNvim: "g0", keysTmax: "g0", cols: 12, wrap: true },
  { id: "tab-wrap-gm", lines: [TABWRAP], cursorCharIdx: 8, keysNvim: "gm", keysTmax: "gm", cols: 12, wrap: true },
  // `g$` after the wrap is turned on BY ITS KEY: the row runs through the real client too, where a mode comes on
  // by a key (a call of the mode on the editor of the daemon turns it on in another buffer)
  { id: "tab-wrap-after-g$", lines: [TABWRAP], cursorCharIdx: 8, keysNvim: "", keysTmax: "", cols: 12, wrapAfter: true, thenKeysNvim: "g$", thenKeysTmax: "g$" },
  // `g$` when the last cell of the window is the first cell of a tab that passes the right edge
  { id: "tab-g$-cut", lines: [TABLINE], cursorCharIdx: 4, keysNvim: "zlg$", keysTmax: "zlg$", cols: 20 },
  // `10zl`, then `12l`: after the scroll the cursor is on the `l` of col2 (the cell 10, where the window begins;
  // measured, GRADE/503/nvim-after-zl.out) and twelve steps right bring it ONTO the tab before col5 (the cells 28
  // to 31: its first cell is inside the window of the cells 10 to 29 and its last cell outside): the view follows
  // by the tab's LAST cell, by the missing cells. By keys only: a cursor put there by a command on the daemon is
  // undone by the next key of the client, which carries the cursor of its own frame (measured,
  // GRADE/503/r2fix-client.log)
  { id: "tab-follow-cut", lines: [TABLINE], cursorCharIdx: 0, keysNvim: "10zl12l", keysTmax: "10zl12l", cols: 20 },
];

const work = mkdtempSync(join(tmpdir(), "hscroll-gentable-"));
try {
  const rows: Array<{ id: string; answer: unknown; case: Case }> = [];
  for (const [index, c] of TABLE.entries()) {
    const caseFile = join(work, caseFileName(index, c.id));
    writeFileSync(caseFile, c.lines.join("\n") + "\n");
    const answer = runNvim(c, work, caseFile);
    rows.push({ id: c.id, answer, case: c });
    console.log(`${c.id}: ${answer.firstVisibleCol} ${answer.cursorScreenCol} [${answer.firstCell}]..[${answer.lastCell}]`
      + (c.number ? ` (Neovim with its line numbers, ${answer.width} columns)` : "")
      + (c.wrapAfter ? ` (then the wrap on${c.thenKeysNvim ? `, then ${JSON.stringify(c.thenKeysNvim)}` : ""})` : "")
      + (answer.rows ? ` rows ${answer.rows.map((row) => JSON.stringify(row.trimEnd())).join(" ")}` : "")
      + (c.tmaxCells ? ` tmax's cells ${c.tmaxCells.map(([column, text]) => `${column}=${JSON.stringify(text)}`).join(" ")}` : ""));
  }
  const out = join(import.meta.dir, "expected-table.json");
  writeFileSync(out, JSON.stringify(rows, null, 1) + "\n");
  console.log(`\nwrote ${out} (${rows.length} rows)`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
