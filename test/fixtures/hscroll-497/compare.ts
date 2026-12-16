#!/usr/bin/env bun
/**
 * compare.ts — feeds the SAME case to Neovim 0.11.2 and to tmax, prints both
 * answers (issue #497, step 3). A case is: a text, a window width, a start
 * cursor (a character index on line 1), a key sequence, optional settings.
 * The answer is: the first visible column (state), the cursor column on
 * screen, and the characters drawn in the first and last columns of the
 * cursor's text row.
 *
 * Neovim side: `nvim --headless -u NONE` (no configuration), the case text
 * from the SAME private temp file, `normal!` for the keys, `redraw!`, then
 * json_encode of winsaveview().leftcol, virtcol('.'), wincol(),
 * screenstring(1,1) and screenstring(1,winwidth(0)) written to a private
 * answer file. Neovim's minimum `columns` is 12: case widths must be >= 12.
 * The two cells are read on the SCREEN row of the cursor (`winline()`): a key may take the cursor to another
 * line (`3g$` goes down two lines) or to another screen row of a wrapped line.
 *
 * tmax side: the construction of `test/helpers/hscroll-497.ts`, shared with
 * the tests of the issue: an in-process TmaxServer on a PRIVATE socket, the
 * real TUI client in a PTY (the SPEC-422 technique), which opens the SAME
 * case file with `:e` (setup through the client's own session — a buffer
 * switched on the daemon's editor is invisible to a connected client). The
 * cursor is the client's hardware cursor: the last CUP of the frame's
 * output. The text area starts right after the gutter's `│`.
 *
 * Prints a table and exits non-zero on any mismatch.
 */

import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NVIM_NUMBER_COLUMN, expectedOf, nvimColumnsOf, startHscrollSession, runTmaxCase, stopHscrollSession, type Answer, type Case } from "../../helpers/hscroll-497.ts";

/** A case and its answers, as `test/helpers/hscroll-497.ts` defines them. */
export type { Answer, Case };

const NVIM = "/usr/local/bin/nvim";

// ---------- Neovim side ----------

/** The answers a case asks Neovim for, as the fields of a vimscript dictionary. A case that asks for whole rows
 *  (`wholeRows`) also gets every row that shows a line of the text, read cell by cell as `screenstring` answers
 *  them (the cell a wide character covers after its first answers ""). The cells are read in the TEXT area, which
 *  starts after the column of the line numbers when the case gives Neovim one (`number`); `off` is the width of
 *  that column as Neovim holds it. */
const fieldsOf = (c: Case): string => {
  const off = c.number ? NVIM_NUMBER_COLUMN : 0;
  return "'leftcol': winsaveview().leftcol, 'virtcol': virtcol('.'), 'wincol': wincol(), 'width': winwidth(0), 'off': (&number ? &numberwidth : 0),"
    + ` 'first': screenstring(winline(), ${off + 1}), 'last': screenstring(winline(), winwidth(0)),`
    + " 'line': line('.'), 'char': strchars(strpart(getline('.'), 0, col('.') - 1)), 'name': bufname('%')"
    + (c.wholeRows ? `, 'rows': map(range(1, line('$')), {_, r -> join(map(range(${off + 1}, winwidth(0)), {_, c -> screenstring(r, c)}), '')})` : "");
};

/** The name of the file a case is written to: the NUMBER of the case, then its id with every `$` replaced. Two ids
 *  that differ by a capital letter only (`long-zl`, `long-zL`) must not share a file: macOS keeps names without
 *  regard to case. And an id like `g$-two` makes a name that Vim mangles in `:edit` (it opened a file that did not
 *  exist and answered about an empty buffer — round 3 of #497). */
export const caseFileName = (index: number, id: string): string => `case-${String(index).padStart(3, "0")}-${id.replace(/\$/g, "_dollar_")}.txt`;

export const runNvim = (c: Case, work: string, caseFile: string): Answer => {
  const answerFile = join(work, `answer-${caseFile.slice(caseFile.lastIndexOf("/") + 1)}.json`);
  const wrapCmd = c.wrap ? "set wrap" : "set nowrap";
  const settings = c.settingsNvim ? `| ${c.settingsNvim}` : "";
  const number = c.number ? `| set number numberwidth=${NVIM_NUMBER_COLUMN}` : "";
  const byteCol = Buffer.byteLength(c.lines[0]!.slice(0, c.cursorCharIdx)) + 1;
  // the wrap turned on after the keys (`wrapAfter`), and the keys that follow it, on ONE command line: Neovim
  // takes at most ten `+command` arguments
  const mid = c.wrapAfter ? "set wrap" : "";
  const then = c.thenKeysNvim ? `${mid ? " | " : ""}execute "normal! ${c.thenKeysNvim}"` : "";
  const script = [
    `edit! ${caseFile}`,
    `set columns=${nvimColumnsOf(c)}`,
    `${wrapCmd}${settings}${number}`,
    `call cursor(1, ${byteCol})`,
    `execute "normal! ${c.keysNvim}"`,
    ...(mid || then ? [`${mid}${then}`] : []),
    `redraw!`,
    `call writefile([json_encode({${fieldsOf(c)}})], '${answerFile}')`,
    `qa!`,
  ].map((line) => `+${line}`);
  const proc = Bun.spawnSync([NVIM, "--headless", "-u", "NONE", ...script], { stdout: "pipe", stderr: "pipe" });
  if ((proc.exitCode ?? 1) !== 0) return { firstVisibleCol: `NVIM-EXIT-${proc.exitCode}`, cursorScreenCol: "", firstCell: "", lastCell: "", width: 0 };
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(readFileSync(answerFile, "utf8")) as Record<string, unknown>;
  } catch {
    return { firstVisibleCol: "NVIM-NO-ANSWER", cursorScreenCol: "", firstCell: "", lastCell: "", width: 0 };
  }
  // Neovim must be showing the case file when it answers: an edit that failed leaves an empty buffer, and every
  // answer about it is wrong (round 3 of #497)
  if (String(raw.name) !== caseFile) return { firstVisibleCol: `NVIM-NOT-THE-CASE-FILE-${String(raw.name)}`, cursorScreenCol: "", firstCell: "", lastCell: "", width: 0 };
  const width = Number(raw.width);
  const wincol = Number(raw.wincol);
  const cursorLine = Number(raw.line);
  const cursorChar = Number(raw.char);
  const rows = Array.isArray(raw.rows) ? raw.rows.map(String) : undefined;
  if (width !== nvimColumnsOf(c)) return { firstVisibleCol: `NVIM-WIDTH-${width}-NOT-${nvimColumnsOf(c)}`, cursorScreenCol: "", firstCell: "", lastCell: "", width };
  // the column of the line numbers is the one the cells were read after: Neovim's is the default `numberwidth`
  const off = Number(raw.off);
  if (off !== (c.number ? NVIM_NUMBER_COLUMN : 0)) return { firstVisibleCol: `NVIM-NUMBER-COLUMN-${off}-NOT-${c.number ? NVIM_NUMBER_COLUMN : 0}`, cursorScreenCol: "", firstCell: "", lastCell: "", width };
  // the cursor's column in the TEXT area (the column on the screen, less the column of the line numbers)
  const textCol = wincol - off;
  return {
    firstVisibleCol: String(raw.leftcol),
    cursorScreenCol: textCol >= 1 && textCol <= c.cols ? String(textCol) : "offscreen",
    firstCell: String(raw.first),
    lastCell: String(raw.last),
    width,
    cursorLine,
    cursorChar,
    ...(rows ? { rows } : {}),
  };
};

// ---------- tmax side ----------
// The construction of the client, the session and the reading of the answers are those of the tests of the issue:
// `test/helpers/hscroll-497.ts`. The cursor on the screen is the terminal's cursor: the client ends every frame it
// draws by moving it to the cursor of the editor (no block cursor is in the stream of the client).

const sockPathOf = (): string => `/tmp/tmax-hscroll-compare-${process.pid}-${Date.now()}.sock`;

// ---------- the table ----------

const sameRows = (a: Answer, b: Answer): boolean => (a.rows === undefined && b.rows === undefined) || JSON.stringify(a.rows) === JSON.stringify(b.rows);
const same = (a: Answer, b: Answer): boolean =>
  a.firstVisibleCol === b.firstVisibleCol && a.cursorScreenCol === b.cursorScreenCol && a.firstCell === b.firstCell && a.lastCell === b.lastCell && sameRows(a, b);

const show = (a: Answer): string => `L${a.firstVisibleCol} C${a.cursorScreenCol} [${a.firstCell}]..[${a.lastCell}]`
  + (a.rows ? ` rows ${a.rows.map((row) => JSON.stringify(row.trimEnd())).join(" ")}` : "");

export const runComparison = async (cases: readonly Case[]): Promise<boolean> => {
  const work = mkdtempSync(join(tmpdir(), "hscroll-compare-work-"));
  let allMatch = true;
  try {
    for (const [index, c] of cases.entries()) {
      const caseFile = join(work, caseFileName(index, c.id));
      writeFileSync(caseFile, c.lines.join("\n") + "\n");
      const nvim = runNvim(c, work, caseFile);
      const session = await startHscrollSession(sockPathOf(), c.cols);
      let tmax: Answer;
      try {
        tmax = await runTmaxCase(session, c, caseFile);
      } finally {
        await stopHscrollSession(session).catch(() => {});
      }
      // what tmax must answer: Neovim's answer, with the cells a decision of the user puts on a row (`tmaxCells`)
      const expected = expectedOf(nvim, c);
      const ok = same(expected, tmax);
      if (!ok) allMatch = false;
      console.log(`${ok ? "MATCH " : "FAIL  "} ${c.id}`);
      if (!ok) {
        console.log(`        want ${show(expected)}`);
        console.log(`        tmax ${show(tmax)}`);
      }
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  return allMatch;
};

// ---------- the first smoke table (mechanics check) ----------

const SMOKETABLE: readonly Case[] = [
  { id: "short-line-baseline", lines: ["hello"], cursorCharIdx: 2, keysNvim: "0", keysTmax: "0", cols: 20 },
  { id: "zl-one-col", lines: ["abcdefghijklmno"], cursorCharIdx: 9, keysNvim: "zl", keysTmax: "zl", cols: 12 },
  { id: "zh-one-col", lines: ["abcdefghijklmno"], cursorCharIdx: 9, keysNvim: "4zlzh", keysTmax: "4zlzh", cols: 12 },
  { id: "zs-cursor-left", lines: ["abcdefghijklmno"], cursorCharIdx: 8, keysNvim: "zs", keysTmax: "zs", cols: 12 },
  { id: "g-dollar", lines: ["abcdefghijklmno"], cursorCharIdx: 2, keysNvim: "g$", keysTmax: "g$", cols: 12 },
  { id: "cjk-line", lines: ["中文文本很宽确实"], cursorCharIdx: 2, keysNvim: "zl", keysTmax: "zl", cols: 12 },
];


const isMain = import.meta.main;
if (isMain) {
  const ok = await runComparison(SMOKETABLE);
  process.exit(ok ? 0 : 1);
}
