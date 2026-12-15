#!/usr/bin/env bun
// probe-row.ts — asks Neovim 0.11.2 for WHOLE screen rows (every cell of row 1, and of
// the rows under it when the text has several lines), to read rules the four-cell
// answers of expected-table.json cannot show. What Neovim answered on 2026-12-16 is
// in probe-row.out; the measured truths they give are in HSCROLL-HANDOFF.md:
//   - with 'list' on: `<` and `>` REPLACE the cell of the text (the character
//     under them is not drawn);
//   - a wide character cut by an edge draws `<` / `>` with the marks off;
//   - the limit of the scroll is the line of the cursor;
//   - sidescroll rounds the first visible column; the tab;
//   - (second batch) ze on a scrolled view, the margin with zs and ze, moving
//     left with a step, a wide character at the left edge, a short line under
//     a scrolled one.
// The form of the call is that of compare.ts in this folder (`+edit! file`
// first, the file never as an argument: with a file argument the first Neovim
// sat 12 minutes at 0% CPU). Every Neovim is killed after 20 s.
// Run: bun test/fixtures/hscroll-497/probe-row.ts > test/fixtures/hscroll-497/probe-row.out
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const NVIM = "/usr/local/bin/nvim";
const LONG = "the quick brown fox jumps over the lazy dog and keeps running far beyond";
const CJK = "中文文本很宽确实每一行都超过窗口的宽度很多字符";
const TABLINE = "col1\tcol2\tcol3\tcol4\tcol5\tcol6\tcol7\tcol8";

interface Answer { rows: string[][]; leftcol: number; virtcol: number; wincol: number; len: number }

const probe = async (text: string, cols: number, charIdx: number, keys: string, settings = ""): Promise<Answer | string> => {
  const work = mkdtempSync(join(tmpdir(), "hscroll-probe-"));
  try {
    const file = join(work, "case.txt");
    writeFileSync(file, text + "\n");
    const answer = join(work, "answer.json");
    const byteCol = Buffer.byteLength(text.slice(0, charIdx)) + 1;
    const lua = `local t={} for r=1,vim.fn.line('$') do local row={} for c=1,vim.fn.winwidth(0) do row[c]=vim.fn.screenstring(r,c) end t[r]=row end vim.fn.writefile({vim.fn.json_encode({rows=t,leftcol=vim.fn.winsaveview().leftcol,virtcol=vim.fn.virtcol('.'),wincol=vim.fn.wincol(),len=vim.fn.strlen(vim.fn.getline(1))})}, '${answer}')`;
    const script = [
      `edit! ${file}`,
      `set columns=${cols}`,
      "set nowrap" + (settings ? ` | ${settings}` : ""),
      `call cursor(1, ${byteCol})`,
      `execute "normal! ${keys.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`,
      "redraw!",
      `lua ${lua}`,
      "qa!",
    ].map((line) => `+${line}`);
    const proc = Bun.spawn([NVIM, "--headless", "-u", "NONE", ...script], { stdout: "pipe", stderr: "pipe", stdin: "ignore", timeout: 20_000 });
    const [code, err] = await Promise.all([proc.exited, new Response(proc.stderr).text()]);
    if (code !== 0) return `NVIM EXIT ${code}: ${err.trim()}`;
    return JSON.parse(readFileSync(answer, "utf8")) as Answer;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
};

const show = (title: string, r: Answer | string): void => {
  console.log(`\n${title}`);
  if (typeof r === "string") { console.log(`  ${r}`); return; }
  console.log(`  leftcol ${r.leftcol}  virtcol ${r.virtcol}  wincol ${r.wincol}  strlen ${r.len}`);
  for (const [i, cols] of r.rows.entries()) {
    if (i > 0 && cols.every((c) => c === " ") && i >= 2) break;
    console.log(`  row ${i + 1} |${cols.join("")}|  (${cols.length} cells)`);
    if (i === 0) console.log(`  by cell: ${cols.map((c, k) => `${k + 1}:${c === "" ? "∅" : c}`).join(" ")}`);
  }
};

const LCS = "set list listchars=extends:>,precedes:<";
type Args = [text: string, cols: number, charIdx: number, keys: string, settings?: string];
const CASES: Array<[string, Args]> = [
  ["A. marks ON, 5zl on the LONG line (cursor 3, width 20)", [LONG, 20, 3, "5zl", LCS]],
  ["B. marks ON, zl (cursor 3, width 20)", [LONG, 20, 3, "zl", LCS]],
  ["C. marks OFF, 5zl (cursor 3, width 20)", [LONG, 20, 3, "5zl"]],
  ["D. CJK, g$ (cursor 1, width 12), marks off", [CJK, 12, 1, "g$"]],
  ["E. CJK, zs (cursor 4, width 12)", [CJK, 12, 4, "zs"]],
  ["F. CJK, zl (cursor 2, width 12)", [CJK, 12, 2, "zl"]],
  ["G. CJK, width 11, cursor 0, no key", [CJK, 11, 0, ""]],
  ["H. CJK, width 13, cursor 0, no key", [CJK, 13, 0, ""]],
  ["I. CJK, marks ON, width 13, zl from cursor 1", [CJK, 13, 1, "zl", LCS]],
  ["J. 90gM (cursor 3, width 20)", [LONG, 20, 3, "90gM"]],
  ["K. tab line, zs (cursor on the 2nd tab, width 20)", [TABLINE, 20, 9, "zs"]],
  ["L. tab line, 11zl (cursor 4, width 20)", [TABLINE, 20, 4, "11zl"]],
  ["M. tab line, 12zl (cursor 4, width 20)", [TABLINE, 20, 4, "12zl"]],
  ["N. tab line, 13zl (cursor 4, width 20)", [TABLINE, 20, 4, "13zl"]],
  ["O. tab line, 15zl (cursor 4, width 20)", [TABLINE, 20, 4, "15zl"]],
  ["P. tab line, 16zl (cursor 4, width 20)", [TABLINE, 20, 4, "16zl"]],
  ["Q. 999zl (cursor 3, width 20)", [LONG, 20, 3, "999zl"]],
  ["R. two lines, short first and long second; 999zl with the cursor on line 2", ["short\n" + LONG, 20, 0, "j999zl"]],
  ["S. long first, short second; 999zl on line 1", [LONG + "\nshort", 20, 3, "999zl"]],
  ["T. 72-char line 1 and a 100-char line 2; 999zl on line 1", [LONG + "\n" + "y".repeat(100), 20, 3, "999zl"]],
  ["U. cursor at the end (idx 71), 999zl", [LONG, 20, 71, "999zl"]],
  ["V. 60zl then 5zh (cursor 3)", [LONG, 20, 3, "60zl5zh"]],
  ["W. 60zl: where is the cursor?", [LONG, 20, 3, "60zl"]],
  ["X. sidescroll=5, 20l (cursor 3)", [LONG, 20, 3, "20l", "set sidescroll=5"]],
  ["Y. sidescroll=5, 3l (cursor 3)", [LONG, 20, 3, "3l", "set sidescroll=5"]],
  ["Z. sidescroll=5, 17l (cursor 3)", [LONG, 20, 3, "17l", "set sidescroll=5"]],
  ["Z2. sidescroll=5, 16l (cursor 3)", [LONG, 20, 3, "16l", "set sidescroll=5"]],
  ["Z3. sidescroll=5, 21l (cursor 3)", [LONG, 20, 3, "21l", "set sidescroll=5"]],
  ["Z4. 20l then h (cursor 3), sidescroll=1", [LONG, 20, 3, "20lh"]],
  ["Z5. sidescroll=2, 20l then 17h", [LONG, 20, 3, "20l17h", "set sidescroll=2"]],
  ["Z6. marks ON, an UNSCROLLED long line (cursor 3, width 20)", [LONG, 20, 3, "", LCS]],
  ["Z7. marks ON, an unscrolled long line, a count past the end to the left: 999zl then 999zh", [LONG, 20, 3, "999zl999zh", LCS]],

  // ---- the second batch (2026-12-16, before step 6) ----
  ["AA. ze on a view scrolled past the cursor: cursor 25, 10zl, then ze", [LONG, 20, 25, "10zlze"]],
  ["AB. ze when the view is scrolled and the cursor is on screen: cursor 12, 5zl, then ze", [LONG, 20, 12, "5zlze"]],
  ["AC. ze with sidescrolloff=2 (cursor 25)", [LONG, 20, 25, "ze", "set sidescrolloff=2"]],
  ["AD. zs with sidescrolloff=2 (cursor 25)", [LONG, 20, 25, "zs", "set sidescrolloff=2"]],
  ["AE. zl past the cursor: cursor 60, 30zl (does the view follow the cursor back?)", [LONG, 20, 60, "30zl"]],
  ["AF. moving left with sidescroll=5: 40zl from cursor 62, then 43h", [LONG, 20, 62, "40zl43h", "set sidescroll=5"]],
  ["AG. moving left with sidescrolloff=2: 20l (L5), then 18h", [LONG, 20, 3, "20l18h", "set sidescrolloff=2"]],
  ["AH. moving left with sidescroll=5 and sidescrolloff=2: 40zl from cursor 62, then 43h", [LONG, 20, 62, "40zl43h", "set sidescroll=5 sidescrolloff=2"]],
  ["AI. CJK: the left column inside a wide character under the cursor: cursor on 文 (idx 2), 4zl", [CJK, 12, 2, "4zl"]],
  ["AJ. CJK: 3zl (the cut just before the cursor's character)", [CJK, 12, 2, "3zl"]],
  ["AK. CJK: 5zl, the cursor on the first 文 (idx 1)", [CJK, 12, 1, "5zl"]],
  ["AL. a short line and an empty line under a scrolled one, marks OFF: LONG, short, empty; 5zl", [LONG + "\nshort\n", 20, 3, "5zl"]],
  ["AM. the same, marks ON", [LONG + "\nshort\n", 20, 3, "5zl", LCS]],
  ["AN. marks ON, scrolled to the end of the line (67zl)", [LONG, 20, 3, "67zl", LCS]],
  ["AO. marks ON, scrolled past a LONGER line 2 while the cursor is on the short line 1", ["short\n" + LONG, 20, 0, "999zl", LCS]],
  ["AP. 10zL then 3zH (cursor 3)", [LONG, 20, 3, "10zL3zH"]],
  ["AQ. a line that ends exactly at the right edge, marks ON, unscrolled: 19 x", ["x".repeat(19), 20, 3, "", LCS]],
  ["AR. a line of exactly 20 characters, marks ON, unscrolled", ["y".repeat(20), 20, 3, "", LCS]],
  ["AS. g0, g^, gm, g$ on a scrolled view with the margin 2: cursor 30, 5zl, g$", [LONG, 20, 30, "5zlg$", "set sidescrolloff=2"]],
  ["AT. g^ on a scrolled view whose first column is a blank: cursor 3, 3zl, g^", [LONG, 20, 3, "3zlg^"]],
  ["AU. g$ on a line that ends inside the view: cursor 3, 10zl, g$ (LONG ends at 71)", [LONG, 20, 60, "10zlg$"]],
  ["AV. g$ then the cursor's column afterwards: j and k keep it?", ["x".repeat(72) + "\n" + "the quick brown fox", 20, 3, "g$jk"]],
];
for (const [title, args] of CASES) show(title, await probe(...args));
console.log("\nPROBE DONE");
