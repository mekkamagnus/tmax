#!/usr/bin/env bun
// probe-row.ts — asks Neovim 0.11.2 for WHOLE screen rows (every cell of row 1), to
// read rules the four-cell answers of expected-table.json cannot show. The rows
// it asked for on 2026-12-16, and what Neovim answered, are in probe-row.out;
// the measured truths they give are in HSCROLL-HANDOFF.md:
//   - with 'list' on: `<` and `>` REPLACE the cell of the text (the character
//     under them is not drawn);
//   - a wide character cut by an edge draws `<` / `>` with the marks off;
//   - the limit of the scroll is the line of the cursor;
//   - sidescroll rounds the first visible column; the tab.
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

interface Row { cols: string[]; leftcol: number; virtcol: number; wincol: number; len: number }

const probe = async (text: string, cols: number, charIdx: number, keys: string, settings = ""): Promise<Row | string> => {
  const work = mkdtempSync(join(tmpdir(), "hscroll-probe-"));
  try {
    const file = join(work, "case.txt");
    writeFileSync(file, text + "\n");
    const answer = join(work, "answer.json");
    const byteCol = Buffer.byteLength(text.slice(0, charIdx)) + 1;
    const script = [
      `edit! ${file}`,
      `set columns=${cols}`,
      "set nowrap" + (settings ? ` | ${settings}` : ""),
      `call cursor(1, ${byteCol})`,
      `execute "normal! ${keys.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`,
      "redraw!",
      `call writefile([json_encode({'cols': map(range(1, winwidth(0)), 'screenstring(1, v:val)'), 'leftcol': winsaveview().leftcol, 'virtcol': virtcol('.'), 'wincol': wincol(), 'len': strlen(getline(1))})], '${answer}')`,
      "qa!",
    ].map((line) => `+${line}`);
    const proc = Bun.spawn([NVIM, "--headless", "-u", "NONE", ...script], { stdout: "pipe", stderr: "pipe", stdin: "ignore", timeout: 20_000 });
    const [code, err] = await Promise.all([proc.exited, new Response(proc.stderr).text()]);
    if (code !== 0) return `NVIM EXIT ${code}: ${err.trim()}`;
    return JSON.parse(readFileSync(answer, "utf8")) as Row;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
};

const show = (title: string, r: Row | string): void => {
  console.log(`\n${title}`);
  if (typeof r === "string") { console.log(`  ${r}`); return; }
  console.log(`  leftcol ${r.leftcol}  virtcol ${r.virtcol}  wincol ${r.wincol}  strlen ${r.len}`);
  console.log(`  row |${r.cols.join("")}|  (${r.cols.length} cells)`);
  console.log(`  by cell: ${r.cols.map((c, i) => `${i + 1}:${c === "" ? "∅" : c}`).join(" ")}`);
};

const LCS = "set list listchars=extends:>,precedes:<";
const CASES: Array<[string, Parameters<typeof probe>]> = [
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
  ["Z4. 16l then h (cursor 3), sidescroll=1", [LONG, 20, 3, "20lh"]],
  ["Z5. sidescroll=2, 20l then 17h", [LONG, 20, 3, "20l17h", "set sidescroll=2"]],
  ["Z6. marks ON, an UNSCROLLED long line (cursor 3, width 20)", [LONG, 20, 3, "", LCS]],
  ["Z7. marks ON, an unscrolled long line, a count past the end to the left: 999zl then 999zh", [LONG, 20, 3, "999zl999zh", LCS]],
];
for (const [title, args] of CASES) show(title, await probe(...args));
console.log("\nPROBE DONE");
