# RECORD-503 — the record of the run of "A tab counts to the next tab stop in the width of a row" (#503)

The history of the rounds of `SPEC-503-tab-stops.md`. A section is added after each round, and a line by finding
in the table; nothing that is written is reworded, but for the Status of a finding, which each round brings up
to date. A correction is a new line that says what it corrects. This file is never read whole in a round: a round
reads the spec, the section of the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status names rounds,
never a sha: the commits of a fix are named, by sha and subject, in the section of their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-2 | MEDIUM | No row draws a tab in a pane beside another: the two renderers of the multi-window path get the width of a tab (`buffer-lines.ts`), but no test proves it. | fixed after round 1, closed round 2 |
| F-2 | 1 | C-6 | LOW | No row of the file the criterion names crosses a tab by `l` or by `h` (`l` onto a tab was proven only by the steps of the cursor in the client rows; `h` off a tab by no row). | fixed after round 1, closed round 2 |
| F-3 | 1 | C-8 | LOW | The manual says more than the code: "insert-tab inserts spaces up to the next multiple" (it counts in characters, not cells); its examples `(defvar tab-width 4)`, `(set! tab-width 2)`, `(setq tab-width 4)` show a variable the piece removed; a comment of `command-line.tlisp` still calls it module-local. | fixed after round 1, closed round 2 |
| F-4 | 1 | C-2, C-3 | LOW | `advanceWrappedTop` without its counter of rows and `makeRowsOfDisplay` without its transform read the RAW line (a tab: no cell); no caller used them so. | fixed after round 1, closed round 2 |
| F-5 | 1 | C-5 | LOW | The setting has no upper bound: `(tab-width-set 100000000)` would write a line of 100 MB by tab; Neovim caps `tabstop`. | fixed after round 1, closed round 2 |
| F-6 | 1 | C-1 (the helper) | LOW | The wait of the client rows is empty for a line that begins with a tab (`head` is the text before the first tab), so it is true on any frame. No row of the table starts with a tab today. | fixed after round 1, closed round 2 |
| F-7 | 2 | C-3, C-2 | MEDIUM | `Ng$` with the wrap on, over a line whose tabs add cells, goes one screen row too far: the T-Lisp walk asks `string-display-width`, where a tab was 0 cells. The two readers of the tables of markdown measure a cell with the same builtin. | fixed after round 2 |
| F-8 | 2 | C-2, C-3 | LOW | Three members of a class that no row reads: the follow by the tab's last cell at the right edge; the edge marks on a scrolled row with a tab; the cursor past the end of a line with tabs (and, by the coach: `g0`, `g^`, `gM`, `g$` on a tab cut by an edge). The row of `g$` found a defect. | fixed after round 2 |
| F-9 | 2 | C-8 | LOW | The title of S-3 of `command-docstrings-429.test.ts` names the two names of the piece among the commands; they are callables only. | fixed after round 2 |
| F-10 | 3 | C-3 | LOW | Under the wrap, the screen row of the cursor is found from the FIRST cell of a tab where the view draws the cursor on its LAST: `g0`, `gm` and `g$` take the row above the one the cursor is drawn on when a tab is cut by the edge of a row (`motions.tlisp`). | fixed after round 3, not graded |
| F-11 | 3 | C-3 | LOW | A cell aligned on the right or in the centre pads on the left without looking at the cells its tab covers there: the padded cell ends before the last cell of its column, and the pipes of its row do not stand under the others (`markdown/tables.tlisp`). | fixed after round 3, not graded |
| F-12 | 3 | C-4 | LOW | The ghost text with the cursor on a tab is spliced at the last cell of the tab, inside its blanks, where the rule of the function puts it after the whole unit (`buffer-lines.ts`, `renderWithGhost`). | fixed after round 3, not graded |

## Measured before round 1

Every measure was taken on `main` `40705f2f` (the first commit of the branch `issue-503`), on 2026-12-17 in the
morning, by a script under `GRADE/503/` (not committed) run through `GRADE/503/private-run.sh` (a private socket, a
private temp folder and a private HOME, typed in the command line). A clock in a log is UTC (`…Z`); the local
time is that plus EIGHT hours (a first writing of this sentence said nine: the head of `measure-before.out`,
01:49:55Z, was read at 09:50 on the clock). A row that a round measures joins this table and names its round. `TABLINE` is the
line of the three rows of the table of #497: `col1<TAB>col2<TAB>…<TAB>col8` (39 characters; Neovim draws it on
60 cells).

**tmax today** — `GRADE/503/measure-before.ts` → `GRADE/503/measure-before.out` (09:50:19, the second run; the
first, `measure-before-run1.out`, 09:49:55, painted nothing in M4: a colour by its NAME in a state without a theme
gives channels NaN — corrected in the script, said in its comment):

- **M1, the width module.** `stringWidth("\t")` is 0; `stringWidth(TABLINE)` is 32 for 39 characters (7 tabs, no
  cell). `cursorCellOf(TABLINE, c)` is `c` for c = 0, 4, 5, 9, 10, 13, 35: for the cursor a tab is ONE cell.
  `cursorCellsOf(TABLINE, c)` answers `{start: c, end: c}` for the same columns. `columnAtCell(TABLINE, c)` is
  `c` for c = 0, 4, 5, 8, 9, 12.
- **M2, a row that does not wrap.** `windowRow(TABLINE, 0, 20)` gives the text `"col1\tcol2\tcol3\tcol4\tcol5"`
  (24 characters, 20 cells for the width module): the tab CHARACTER is in the row. From the first visible column
  1: `"ol1\tcol2\tcol3\tcol4\tcol5\tc"`; from 12: `"l3\tcol4\tcol5\tcol6\tcol7\tco"`.
- **M3, the three rows on the renderer alone** (the cursor where Neovim's answer puts it in the text, the first
  visible column that Neovim answers): 0 of 3 equal Neovim's four answers. `tab-zl`: tmax L1, cursor column 4,
  cells `[o]` and `[c]`; Neovim L1, column 7, `[o]` and `[ ]`. `tab-zs`: tmax L12, column 1, `[c]` and `[7]`;
  Neovim L12, column 4, `[ ]` and `[ ]`. `tab-g$`: tmax L0, column 14, `[c]` and `[5]`; Neovim L0, column 20,
  `[c]` and `[3]`.
- **M4, a highlight after a tab** (a span over `col2`, the indexes 5 to 9, a row of 24 columns, not scrolled): the
  cells painted in the text area are 5, 6, 7 and 8 (the cell 0 is the block of the cursor). The row holds the tab
  character. `followedLeft(TABLINE, 4, 0, 20, {})` is 0 and `followedLeft(TABLINE, 9, 0, 20, {})` is 0.
- **M5, under wrap** (the line `aaaaaaaa<TAB>bbbbbbbbbbbb`, the cursor on the first `b`): the rows are
  `"aaaaaaaa\tbbbb"`, `"bbbbbbbb    "` at 12 columns and `"aaaaaaaa\tbbbbbbbb"`, `"bbbb            "` at 16;
  the column of the terminal's cursor for the `b` is 8 (the tab counted as one cell), and the first row holds the
  tab character.
- **M6, the three rows through the real client** (a daemon of the process, the client in a pseudo-terminal): 0 of
  3 MATCH. `tab-zl`: tmax L1, column 4, `[o]`, `[c]`. `tab-zs`: tmax L9, column 1, `[c]`, `[7]` (the key `zs` put
  the cell of the tab, 9, in the first column: for the scroll the tab starts on cell 9). `tab-g$`: tmax L0, column
  20, `[c]`, `[5]`. The rows the client wrote hold the tab character: `" 1 │ol1\tcol2\tcol3\tcol4\tcol5\tc"`,
  `" 1 │\tcol3\tcol4\tcol5\tcol6\tcol7"`, `" 1 │col1\tcol2\tcol3\tcol4\tcol5"`.
- **M7, where a real terminal puts that row** — `GRADE/503/terminal-tab-probe.sh` →
  `GRADE/503/terminal-tab-probe.out` (about 09:58; tmux as the emulator, a pane of 24 columns): the row
  ` 1 │col1<TAB>col2<TAB>col3<TAB>col4<TAB>col5` shows ` 1 │col1        col2   c` / `ol3     col4    col5`:
  `col2` on the columns 17 to 20 of the terminal, the cells 12 to 15 of the text, where the editor counts it
  (M1, M4) on the cells 5 to 8 and paints its highlight there. Without the gutter, `col1` on the columns 1 to 4
  and `col2` on 9 to 12: the terminal goes to the next multiple of 8 of ITS grid. Three runs of this probe were
  wrong before this one (`…-run1.out`: typed at the prompt of the session; `…-run2.out`: a backslash and a `t`
  printed for the tab; `…-run3.out`: a pane of 5 rows, the row with the gutter gone).

**Neovim 0.11.2** — `GRADE/503/nvim-facts.ts` → `GRADE/503/nvim-facts.out` (09:44:59; the first run,
`nvim-facts-run1-empty-buffer.out`, 09:43:50, asked an EMPTY buffer: `edit!` was missing; its part B is good):

- **N1, 'tabstop'.** The default with `-u NONE` is 8.
- **N2, the cursor on a tab** (TABLINE, byte 5 — the first tab —, a window of 20): `virtcol('.')` is 8 and
  `wincol()` is 8: the LAST cell of the tab (the tab covers the cells 4 to 7). `g$`: the cursor on character 13
  (the `3` of `col3`), `virtcol` 20, `wincol` 20.
- **N3, 'tabstop' 4 on TABLINE gives the same answers as 8** (`nvim-facts.out`, A3; `nvim-ts-probe.out`, P1 to
  P3; `nvim-ts-probe2.out`, Q1 and Q2): `zl` L1 column 7, `zs` L4 column 4, `g$` column 20 on character 13, `gM`
  character 19 column 11, `gm` character 7 column 11 (`col('.')` 8 is 1-based), `g0` character 0. NOT a defect of Neovim: every tab of
  TABLINE starts on a multiple of 8, which is a multiple of 4 too, so the line has the same cells under both. The
  label of the two probes says "a tab of 8 with tabstop 4": the label was wrong (the correction is in the head
  comment of `nvim-ts-probe3.ts`).
- **N4, every 'tabstop' from 1 to 24 moves the cells** — `nvim-ts-probe3.ts` → `nvim-ts-probe3.out` (09:47:54):
  `virtcol` of the cursor on the first tab of TABLINE (it starts on cell 4): 5, 6, 6, 8, 5, 6, 7, 8, 9, 10, …, 24
  for tabstop 1 to 24: the next multiple of the value. With 'vartabstop' set (`"4"`, `"4,4"`, `"2"`, `"16"`,
  `"4,8"`, `"8,4"`, `"3,5"`): 8, 8, 6, 16, 12, 8, 8.
- **N5, a tab is CUT across two rows under 'wrap'** — `nvim-ts-probe.out`, P4 (the first run of that probe, kept
  whole for P4; its P1 to P3 answered nothing there: a field `&nowrap` is no option, E113), with 'list' on and
  `listchars=tab:>-,`: the line `aaaaaaaa<TAB>bbbbbbbbbbbb` in 12 columns shows `aaaaaaaa>---` then
  `----bbbbbbbb` then `bbbb`; in 16 columns `aaaaaaaa>-------` then `bbbbbbbbbbbb` (the tab ends on the last
  cell); `a<TAB>b<TAB>cdefghijklmnop` in 12 columns: `a>------b>--` then `----cdefghij` then `klmnop`. Without
  'list' the cells of a tab are blanks (`nvim-facts.out`, A4: `aaaaaaaa`, `    bbbbbbbb`, `bbbb`).
- **N6, the real TUI in a pseudo-terminal** (24 columns, 8 rows, TABLINE; `nvim-facts.out`, B1, both runs): no tab
  character in what Neovim wrote. The cursor on the first tab (`4l`): the terminal's cursor at column 8 (the tab
  is on the columns 5 to 8); `l` then `h`: column 9, then 8 again — the tab is crossed as one character; on the
  second tab (`9l`): column 16 (the columns 13 to 16); `g$`: column 24.
- **N7, the source of Neovim for N6** (read, not measured: the three files of Neovim under `scratch-hscroll/nvim-src/`
  in the worktree of #497): `setcursor_mayforce` puts the terminal's cursor on `wp->w_wcol` (`drawscreen.c`, line
  853), which is `w_virtcol` less the first visible column (`move.c`, lines 812, 821 and 905).
  **Correction of the place (2026-12-17, 13:25):** the worktree of #497 is removed; the three files are in the
  captures of the lead, `…/tmax-lead-captures/grading-scripts-of-wt-hscroll-2026-12-17/scratch-hscroll/nvim-src/`.
- **N9, the largest 'tabstop' Neovim takes** — `GRADE/503/nvim-cap.ts` and `nvim-cap2.ts` →
  `GRADE/503/nvim-cap.out`, `nvim-cap2.out` (13:36 to 13:39, for the fix of round 1): 1 is taken; 9999 is taken;
  10000, 10001, 100000, 2^31 − 1 and 2^31 answer `E474: Invalid argument` and the option keeps 8. The boundary
  was searched between 1 and 10000 (the largest taken: 9999; 9998 and 9999 taken, 10000 and 10001 refused).
- **N10, the ollama file on a tree of `origin/main` — NOT measured.** `GRADE/503/ollama-main-1.out` (13:18:39 to
  13:33:40): the file `fikra-backend-ollama.test.ts` alone, in a worktree of `origin/main` (`1c4fd690`), under a
  cap of 900 seconds, hit the cap (exit 142) with no line of result. The load of the minute was 60.32 when it
  began: the tab started that run without reading the load (a slip, told: the gate was printed in the same
  command and not read). It says nothing about main. It left one stub server (pid 9412, started 13:18:40):
  stopped by its pid. The measure is to be made again when no test of another tab is alive and the load is
  under 10.
- **N11, the second attempt at the ollama file on a tree of `origin/main` — no line of result either.**
  `GRADE/503/ollama-main-2.out` (18:17:54 to 18:32:54): the same file, alone, in the worktree of `origin/main`
  (`1c4fd690`, clean), behind the gate (the load 6.38, no heavy run of another tab), under a cap of 900
  seconds: exit 142. It left one stub server (pid 37210, started 18:17:54): stopped by its pid. The tab stops the
  measure alone: on the tree of main the file does not end in fifteen minutes here. The comparison BY NAME for
  this file is the full unit suite at the end, on the piece and on main (C-9). The worktree of the measure is
  removed (18:35).
- **N12, the two files of the engine after the peak hours.** `GRADE/503/files-after-peak.log` (18:15 to 18:17,
  behind the gate): `adw-flow.test.ts` 44 pass, 0 fail; `adw-trigger.test.ts` 12 pass, 0 fail. Their red in
  `files-r2.log` (14:06 to 15:18) was the route of the peak hours of the ADW engine and nothing else.
- **N13, what Neovim draws on a row scrolled into a tab, the marks off and on.** `GRADE/503/nvim-marks-tab.ts` →
  `nvim-marks-tab.out` (19:03 to 19:05; the first run, `nvim-marks-tab-run1.out`, forgot 'nowrap': `zl` does
  nothing while the line wraps). TABLINE from the column 6, 20 columns: with 'list' off `  col2    col3    co` —
  the tab (the cells 4 to 7) is cut and the two cells it leaves are blanks, no `<`; the cursor on `col2`, its
  column 3. With 'list' on and the tab as blanks (`:let &lcs`, for `:set listchars=tab:  ` drops the spaces and
  answers E1511): `< col2    col3    c>` — `<` on the first cell only, `>` on the last. With 'list' on and no
  character for a tab, `^I`; with `tab:··`, `<·col2····col3····c>`.
- **N14, where the cursor stands after a scroll by a key that leaves it left of the window.**
  `GRADE/503/nvim-after-zl.ts` → `nvim-after-zl.out` (19:14): TABLINE, `10zl`: the cursor on the character that
  starts at the first visible column, the `l` of col2 (the cell 10: its column 7; the window shows
  `l2    col3    col4  `); `10zl9l`: the `o` of col4 (the column 16); `6zl`: `col2` (the column 5, its column 3);
  `4zl`: the cursor stays on the first tab (the column 4; with 'list' on it is `^I`); `2zl`: the `l` of col1.
  LONG, `10zl`: the column 10. (A first arithmetic of the tab put the `l` of col2 on the column 6: the columns
  of TABLINE are col1 0 to 3, the tab 4, col2 5 to 8, the tab 9, col3 10 to 13, the tab 14, col4 15 to 18, the
  tab 19, col5 20 to 23.)

**The code** — read on `40705f2f` (the spec, "The census of each class"): the list of every place with its line.
The counts are those of the searches named in the table of the spec.

- **C1.** The door the model goes through exists: `transformWikiLine` (`src/frontend/render/wiki-display.ts:195`),
  a display text with a map of the column and of the spans, has 7 call sites — six in `buffer-lines.ts` (137,
  255, 378, 859, 1141, 1183) and one in `src/server/serialize.ts` (251).
- **C2.** Two settings of the width of a tab exist and neither reaches the screen: `tabSize` of the config
  (`src/core/contracts/editor.ts:27`; `src/editor/api/indent-ops.ts:130`) and `tab-width` of T-Lisp
  (`src/tlisp/core/commands/insert-entries.tlisp:12`, read at line 101, written at line 22).
- **C3.** The tests that pin the model of today: 5 rows in 4 files (the spec, the census).

**Not measured before round 1:** the count of the files that can see the change (measured when the list is made,
in round 1); what Neovim answers to `set tabstop=0` and to a fraction (measured with the rows of the setting,
step 4 of the order).

**The first run of each probe is kept** beside the last, and what was wrong in it is said above.

**Corrections and additions of the build (2026-12-17, 11:00 to 12:30).** The lines above are not reworded.

- **N8, what Neovim answers to a 'tabstop' that is not valid** — `GRADE/503/nvim-refuse.ts` →
  `GRADE/503/nvim-refuse.out` (10:26): `set tabstop=0` and `set tabstop=-1` answer `E487: Argument must be
  positive`, `set tabstop=2.5` answers `E521: Number required after =`; in each the option keeps 8. `set tabstop=4`
  and `set tabstop=1000` are taken.
- **The two "not measured" are measured:** the files that can see the change are 161 (`GRADE/503/files-of.ts`,
  11:21: the list of #497 and 20 more); the refusal of Neovim is N8.
- **C3 said five rows in four files; there are six rows in five files** (`expandtab.test.ts`, found at 11:20: the
  default of the T-Lisp `tab-width` was 4 and its row expects four spaces), and two tests COUNT the names of the
  editor (`command-docstrings-429.test.ts`, `tlisp-repl-393.test.ts`: 1643): the two names of the piece make
  1645 (12:14). A census of what pins a model must search for its counts too.

## Built before round 1 (2026-12-17, 10:25 → 12:30)

By the word of the lead at 10:25: steps 4 and 5 on the FIRST option of each point of Open. The clocks here are
local (the wrapper writes UTC in the first line of a log: eight hours less).

- **B1, the table of Neovim** (`cf9a9574`): made again by Neovim (`GRADE/503/gen-table-503.out`, 10:26:33):
  153 rows. The 145 that were there are identical, case and answers, in the same order
  (`GRADE/503/diff-tables.ts`: 145 common, 0 differing, 0 gone, the order kept). The eight new ones: `tab-rows`,
  `tab-wrap-rows`, `tab-wrap-cursor-rows`, `tab-ts4-rows`, `tab-ts4-zl`, `tab-ts4-zs`, `tab-ts4-g$`,
  `tab-ts4-gM`. `wholeRows` answers the LOGICAL rows of Neovim: under wrap it gives one row, so the wrapped rows
  are not compared through the table (they are in the file of the piece, against N5).
- **B2, seen red on the code of main** (`GRADE/503/run-red.sh red`, 10:32:41 to 10:33:20, on the tree of
  `13077417` with the rows uncommitted): the file of the piece 2 pass, 24 fail (`red-tab-stops.log`: the two that
  pass read a line without a tab and the config); the renderer of #497 159 pass, 10 skip, 13 fail; the editor of
  #497 (`-t tab-`) 0 pass, 11 fail; the real client (`-t tab-`) 0 pass, 8 fail. The panes file and the files of
  the pins were green (8; 107): their old assertions are the old model.
- **B3, the change** (`f47ad8c2`), as the design of the spec says: the model (`displayLineOf` in `width.ts`), the
  scroll, the doors of `buffer-lines.ts` and `serialize.ts`, the field of the config, the two primitives, the
  T-Lisp side, the manual and its `.info`, the names.
- **B4, green after the change** (`GRADE/503/run-green.sh green13`, 11:43:57 to 11:45:17): the file of the piece
  26 pass; the renderer of #497 172 pass, 10 skip (the rows of #497 read by the place of the cursor), 0 fail; the
  editor of #497 161 pass; the panes 8; the three files of the pins 107; the real client 19. The typechecks are B10 (the tree of
  the fix differs from that commit by one line under wrap).
- **B5, the six rows that pinned the model of today** (Q-6, first option): red with their OLD assertion on the NEW
  code — `GRADE/503/pins-red-old-assertions-on-new-code.log` (3 fail: two of `render-block-cursor`, V-6 of
  `selection-face-421`), `panes-red-old-assertion-on-new-code.log` (1), `names-expandtab.log` (1) — then
  rewritten (B4 shows them green). `render-width-answers.test.ts` is not touched.
- **B6, what was wrong on the way, told.** (a) The first writing of `test/unit/tab-stops-503.test.ts` held twelve
  wrong EXPECTED values and no defect of the code: cells added by hand (a tab before a word taken for four cells
  or for eight; `col('.')` read as 0-based; the width of a row with its gutter; a padding by characters where a
  wide character takes two cells; `Array.includes` against a string). The scrolled row now takes its cells from a
  table written once (`START`), and the helper `textCells` counts cells. (b) Three faults of the CODE that the
  rows found: the display text of a line WITHOUT a tab gave a column inside a character unit its own index (28
  rows of `render-block-cursor` red, `green4-pins.log`); under wrap the block on a tab was on its first cell
  (`green4-tab-stops.log`); the binary search of the rewritten `displayLineOf` did not reach its last entry
  (`green10-*.log`: 3, 1, 1 and 1 fail). (c) ONE parenthesis too many in `insert-entries.tlisp` after an edit
  made the module unloadable: every editor test went down (`green12-table.log`: 3 pass, 158 fail). (d) The
  helper of the real client waited for the text before the first tab WITH the tab (`green4-client.log`).
- **B7, the names:** the inventory of the editor API is 480 (`editor-api-registry.test.ts` 12 pass with the list,
  `names-registry.log`); the tests that count the callables name the two that came (`files-branch1/*.out`) and
  say 1645 after the change (`a49fccd1`; `GRADE/503/fix1-counts.log`: 47 pass). `tlisp-reference-469` 30 pass,
  `symbols-436` 26, `docstring-reader-448` 10, `description-rules-447` 15, `help-text-424` 28, `interactive` 9,
  `idioms-437` 34 (`names-*.log`).
- **B8, the list of the 161 files on `08d29c0d`** (`GRADE/503/files-branch1.log`, 11:46:40 to 12:14:46, one file
  at a time behind the gate, a cap of 600 seconds by file): 155 pass, 6 fail, 0 not run. The six: (1)
  `render-table-wrap.test.ts`, 36 pass, 1 fail — a defect of the piece: under wrap a cursor past the end of a line
  answered a column past it (three columns past 40 answered 43); fixed in `db71fb36` (the clamp that always was
  is back; `GRADE/503/fix1-tablewrap.log`: 37 pass); (2) `command-docstrings-429.test.ts`, 20 pass, 2 fail, and
  (3) `tlisp-repl-393.test.ts`, 24 pass, 1 fail — the count of the callables (B7; `a49fccd1`); (4)
  `fikra-backend-ollama.test.ts` hit the cap (exit 142, no line of result): alone under a cap of 900 seconds
  (`GRADE/503/ollama-alone-1.out`, 12:18 to 12:27) it ends in 581 seconds: 179 pass, 8 fail, 1 error, in the rows
  of the checkpoints of git (`Command failed: git add -A`) and of the plumbing of the stub — not compared with
  main by name yet (that is made once, at the end); it left one stub server alive (pid 96440, started 11:51:51
  under the temp folder of the run): stopped by its pid; (5) `chore44-baseline-inventory.test.ts`, 5 pass, 2
  fail, and (6) `helpful-rich-help.test.ts`, 9 pass, 1 fail — the two files whose red the record of #497 says is
  the red of main too: not compared by name here either.
- **B9, the list on the head of the fix** (`a49fccd1`; `GRADE/503/files-branch2.log`, 12:29:36 to 12:57:30, as B8
  ran it): 158 pass, 3 fail, 0 not run. The three: `chore44-baseline-inventory.test.ts` (5 pass, 2 fail) and
  `helpful-rich-help.test.ts` (9 pass, 1 fail), the two files of B8 whose red is said to be the red of main; and
  `fikra-backend-ollama.test.ts`, which hit the cap of 600 seconds again (exit 142, no line of result) and left one
  stub server alive (pid 13287, started 12:34:37 under the temp folder of the run): stopped by its pid. The three
  are compared with the failures of `origin/main` BY NAME once, with the full suite at the end (C-9, C-10); until
  then they are NOT called the red of main. The five files B8 named as the piece's own are green here: the list
  was run again whole because a line under `src/` had changed.
- **B10, the typechecks on the tree of `a49fccd1`:** the four exit 0, 0 errors
  (`GRADE/503/typechecks-3.launcher.out`).
- **B11, through the real client a setting written on the daemon draws no new frame until a key comes**
  (`green6-client.log`, the row `tab-ts4-rows`): the row is out of the client file and in the editor file; a
  point under "Out of this piece" of the spec.
- **B12, the slips of the tab in the build:** the private folders of twenty-one runs were left an hour on the
  machine and found again from the logs (all removed by their literal names; the wrapper writes them down since
  10:55); the run of the list was begun twice and stopped twice (a gate that subtracted two different counts;
  then a source file edited while it ran); a script inside a command line, three times. The lessons are in the
  handoff of the tab.

## Round 1 — 2026-12-17

(Before the round this section said: not run, the questions for the user are with the lead. The user answered at
about 13:08 — the six decisions in the spec — and the lead said: round 1 begins now.)

- **Head:** `b30af5b4`, "docs(specs): SPEC-503 — the answers of the user: the default is 8 as Neovim, and the five
  other points are the first options; round 1 begins". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 DEFERRED; C-10
  DEFERRED. `GRADE: 7/10` — one MEDIUM finding (F-1) and five LOW (F-2 to F-6). The
  grader adds a note for C-9, not counted: `GRADE/503/ollama-main-1.out` holds no line of result, so the red of
  `fikra-backend-ollama.test.ts` is not shown to be the red of main (N10 says why). 13:19:32 to 13:34:00.
- **Coach:** glm-5.4[1m], 13:34:28 to 13:42:30. Its lines are the rows of the table above, with these classes:
  - F-1: a place a criterion names that has no row in the file the criterion names. Other members: the spec
    named `tab-ts4-gM` in the client file and its RUN did not hold it (added); it named `tab-ts4-rows` there too,
    which cannot run in it (the line of C-5 is narrowed).
  - F-2: the same class for the clause "`l` and `h` cross a tab as one character". No other member.
  - F-3: two classes — a sentence of the manual or a docstring wider than the code; a text that still speaks of
    the removed variable as a thing to write. Other members: `special-forms-428.test.ts` pins the example of
    `setq` (it follows the manual); the comment of `expandtab.test.ts`.
  - F-4: a door of the design that reads the raw line when an optional argument is absent. Other members:
    `makeRowsOfDisplay` without its transform (closed with it); `pieceRows`, which the spec holds out of the
    piece (it stays there).
  - F-5: a setting whose reader trusts any number the writer, the wire or a file brings. Other members: the two
    settings of #497 have no upper bound, and `Validators.editorConfig` bounds none of the three: out of the
    piece (the spec says so now).
  - F-6: a wait of the client whose text is on any frame. No other member.
  - What the grader got wrong: none. One imprecision: `advanceWrappedTop` is exported, so a row could call it
    without its counter; the fix makes the argument required instead (the typecheck is the proof).
- **Read against the code by the tab before the fix:** each line of the coach holds. One choice differs from
  the coach: F-6 is closed by a wait that has a text for a line that begins with a tab (the first piece between
  tabs, cut to four characters) and throws when there is none, not by the throw alone. The cap of F-5 is 9999:
  the coach left it to the measure (N9).
- **Fix:** `e36b74fa` "fix(tab-stops-503): round 1 — the cap of the width of a tab, two doors that can no longer
  read a raw line, and the manual at the width of the code" and `5047d595` "test(tab-stops-503): the row of a
  pipe table with a tab takes two rows of the table …", by class: F-1 a row of two panes, the rows that do not
  wrap and those that wrap, and `tab-ts4-gM` in the client file; F-2 a row by the keys; F-3 the manual, the
  docstring, the examples, the comment, `tlisp.info`; F-4 two arguments required; F-5 `TAB_WIDTH_MAX` (9999) in
  the reader and in the primitive; F-6 the helper. The spec: the lines of C-5, C-6 and C-8, the design, the note
  of the lead of 13:25, two points out of the piece.
- **Seen red first:** the two rows of the cap on the code before the fix (`GRADE/503/r1fix-red-tab-stops.log`:
  28 pass, 2 fail). The rows of F-1 and F-2 were green on code that was right, so each was proved by a mutation:
  the walk of the mutations on `e36b74fa` (`GRADE/503/mutations-walk1.log`) — 20 killed, 1 survived, 1
  equivalent; the one that survived (M19: a cell of a pipe table measured without the cells of its tab) got its
  row (`5047d595`) and was seen killed (`mutations-walk2.log`). M22 (the rows on the wire) is EQUIVALENT by
  construction: the LINES on the wire are `max(area, i)` and every line takes at least one row.
- **Green after the fix** (`GRADE/503/r1fix-launcher.out`, `r1fix2-client.out`, `r1fix6-tab-stops.out`): the
  file of the piece 31 pass; the renderer of #497 172 pass, 10 skip; the editor 161; the panes 8; the files of
  the pins 107; the forms and the tab 33; the real client 20; `typecheck:src` and `typecheck:test` exit 0.
- **Tokens (bytes / 4):** prompt 1935, spec 6727, verdict 1094, coach 1972; the prompt of the coach 831.
- **A slip of the fix, told:** the first run after the fix had 28 rows of the renderer red: one caller of
  `advanceWrappedTop` still passed the argument that was removed, and Bun ran the file with its arguments
  shifted (Bun does not typecheck: the two typechecks named it). And two expectations of the two rows of the
  walk were wrong on their first writing (cells added by hand: the tab counted with the pipe, the pipe counted
  in the first piece). Lesson 5 again: a cell is computed, or read from what IS and then checked against the rule.

## Round 2 — 2026-12-17

- **A first attempt without a verdict.** 15:23:24 to 15:36:45, on `2f3b8097`: the session of the grader ended on
  the usage limit of its provider (`429`, `[1308]`: five hours); three lines, no `GRADE:` line. Kept apart:
  `GRADE/503/round-2/grade-attempt-1-no-verdict-usage-limit.md`. The prompt was not changed; the round was run
  again after 18:00.
- **Head:** `2f3b8097`, "docs(specs): RECORD-503 — round 1 gave 7 of 10 (one MEDIUM, five LOW): six findings,
  the coach, the fix by class, the walk of the mutations, and two measures …". **Grader:** glm-5.4[1m]. 18:14:13
  to 18:40:34.
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 DEFERRED; C-10
  DEFERRED. `GRADE: 8/10` — one MEDIUM finding (F-7) and two LOW (F-8, F-9). The six findings of round 1 are
  not named again: CLOSED.
- **Coach:** glm-5.4[1m], 18:41:10 to 18:45:47. Its lines, with the classes:
  - F-7: a reader that measures a row of a buffer with a builtin in which a tab is 0 cells — the spec itself
    filed the builtin under the texts that are not a row. Change: the builtin takes a second, optional argument
    START, written where the width of a tab is at hand; the walk reads the width of the line; the two readers of
    the tables pass the cell of the row where each cell begins; a row of a table with a tab. Other members:
    `fitToWidthWithScroll` (`buffer-lines.ts`, no caller); the ghost of fikra reads a line by its characters;
    `describe.tlisp` measures names.
  - F-8: a tab cut by an edge of the window, or a cursor past the end of a line with tabs, that no row reads.
    Change: rows, with the expected cells from Neovim through the table. Other members: `g0` and `g^` onto a tab
    cut by the left edge, `gM` on the same tab, `g$` when the last cell of the window falls inside a tab that
    passes the right edge, the block on a tab cut by the left edge of a scrolled row.
  - F-9: a title that names a piece among the commands where its names are only callables. No other member.
  - What the grader got wrong: none. (One trace of the grader was not Neovim's: it wrote that `2g$` on
    `<TAB>abcdefgh` in 12 columns goes one screen row down inside the line; Neovim answered the next line —
    because the line of the first asking held a backslash and a t. With the tab, Neovim answers one screen row
    down, the character 8: N15 below.)
- **Read against the code by the tab before the fix:** each finding holds. One choice differs from the coach on
  F-7: the builtin keeps ONE argument. The coach's second word breaks the guard of the reference of the
  standalone (`tlisp-reference-469.test.ts`, piece 1 of the manuals: a call without its last word must be an error,
  a call with one word more must not reach the function), seen when the fix was first built that way
  (`GRADE/503/r2fix-counts.log`, 19:11: three rows red); and a tab cannot be written in an example that runs in
  the interpreter alone (`make-string` is no builtin: "Undefined symbol"). The same cells come from measuring the
  text behind as many blanks as the cell where it begins (`md-table-width-at`). The builtin of the stdlib stays
  for the interpreter alone (the tab read the code: the interpreter without an editor has no API), and the entry
  of the API of the same name answers in an editor by the width of a tab of the config. So the inventory of the
  API is 481, and the count of the callables does not move.
- **N15, `2g$` with the wrap on a line with a tab (the oracle, for F-7).** `GRADE/503/gen-table-503-r2f.out`:
  `<TAB>abcdefgh` and `x`, 12 columns, 'wrap': Neovim answers the first column 0, the cursor on line 1, the
  character 8 (`e`), its column 1 — one screen row down inside the line, as the grader had traced.
- **Fix:** `f5ebb261` "fix(tab-stops-503): round 2 — the width of a row read by T-Lisp counts the cells of its
  tab; three members of the class read by rows", by class: F-7 the entry `string-display-width` of the API (by
  the config) and the builtin of the stdlib (by the default width), both on the display text; `md-table-width-at`
  and the widths of the columns computed from the left; F-8 seven rows of the table (Neovim's answers; three
  through the real client) and four rows of the file of the piece; F-9 the title of S-3. The row `tab-g$-cut`
  found a defect of the piece that no round had named: `g$` stepped back one character over a tab whose first
  cell is the last cell of the window; Neovim keeps the cursor on it and the view follows by its last cell
  (`nv_g_dollar`: only `utf_ptr2cells` above 1 is stepped back) — fixed in `vim-g-dollar`.
- **Seen red first:** `tab-wrap-count2-g$` and `tab-g$-cut` in the editor of #497 on the code before the fix
  (`GRADE/503/r2red-render.log`, `r2red-table.log`, 18:55: 20 pass, 1 fail; 15 pass, 3 fail). The rows of the
  table of markdown, of the builtin and of the cursor past the end were green on code already changed when first
  run, so each was proved by a mutation (M23 to M27, below).
- **The walk of the mutations on `f5ebb261`** (`GRADE/503/mutations-walk3.log`, 19:36 to 19:39): 27 mutations,
  26 killed, 0 survived, 1 equivalent (M22, by construction). The five of this round: M23 a cell of a table
  measured from its own first cell; M24 the builtin in an editor with a tab as no cell (killed by the file of the
  piece and by the editor of #497); M25 the builtin ignoring the width of the config; M26 the builtin in the
  interpreter alone with a tab as no cell; M27 `g$` stepping back over a tab.
- **Green after the fix** (`GRADE/503/r2fix3-launcher.out`, `r2fix4-tab-stops.out`): the file of the piece 36
  pass; the renderer of #497 180 pass, 10 skip; the editor 168; the panes 8; the files of the pins 107; the forms
  and the tab 33; the counts 64 (the registry at 481, the reference, the list of the callables); the tables 54;
  the real client 23; `typecheck:src` and `typecheck:test` exit 0.
- **Tokens (bytes / 4):** prompt 2627, spec 7203, verdict 987, coach 1520; the prompt of the coach 1014.
- **The list of the 158 files on `2f3b8097`** (`GRADE/503/files-r2.log`, 14:06:45 to 15:18:51): 156 pass, 2
  fail — `adw-flow.test.ts` and `adw-trigger.test.ts`, red by the route of the peak hours of the ADW engine
  (every red row names a reservation of `glm-5.3-flash` and a receipt of `glm-5.4`), not by the piece: they pass
  again after 18:00 (N12).
- **What was wrong on the way, told.** (a) Four of the seven rows of the table were wrong on their first asking,
  and each was read against what Neovim answered before any of it was used: the line of `tab-wrap-count2-g$`
  held a backslash and a t (`gen-table-503-r2.out`: Neovim answered the next line); `tab-marks-rows` asked the
  whole row with 'list' on (Neovim drew `^I`), then a setting by `:set` that Neovim refuses (E1511), then a
  setting by `:normal` that reads the bar as a key (`gen-table-503-r2.out`, `-r2b.out`, `-r2d.out`);
  `tab-follow-cut` put the cursor on the tab by a command on the daemon, which the next key of the client undoes
  (`r2fix-client.log`), then walked nine steps from a mis-added cell (`-r2g.out`, `-r2h.out`). (b) Five
  expectations of the file of the piece were wrong on their first writing: the width of a text read as its end
  cell (18 for 12); the columns of a line counted with the tab as two; the block past the end of a row read on
  the last character where the rule of #379 puts it on the padding; a row with the marks read with a `<` on
  each cell of the tab where Neovim draws blanks (`r2fix1-tab-stops.out`). (c) One parenthesis miscounted in
  the T-Lisp of the tables ("let binding must have exactly 2 elements"), put right before anything else ran.
  (d) The builtin was first built with the second argument the coach proposed and taken back when the guard of
  the reference refused it.

## Round 3 — 2026-12-17

- **Head:** `d39dc5f1`, "fix(tab-stops-503): two docstrings of the tables of markdown no longer name the issue".
  **Grader:** glm-5.4[1m]. 20:56:57 to 21:18:49.
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 DEFERRED; C-10
  DEFERRED. `GRADE: 9/10` — three LOW findings (F-10, F-11, F-12), no HIGH, no MEDIUM. The findings of rounds 1
  and 2 are not named again: CLOSED. **The bar is 9: the loop stops here, at its first 9.** No coach ran after
  this grade (the order names the coach for a round below the bar); the tab read the three findings against the
  code and fixed them by class.
- **Read against the code by the tab after the grade:** each finding holds.
  - F-10: `hscroll-screen-line-start` and `hscroll-screen-rows-down` took `(nth 0 (cursor-display-columns))`,
    the first cell of a tab; the block is drawn on its last. The class is every reader of the screen row of the
    cursor: the two helpers. Change: `hscroll-cursor-cell`, the cell where the view draws the cursor (the last
    cell of a tab, the first cell of any other character); the two helpers read it.
  - F-11: `md-table-pad-cell` padded a right- or centre-aligned cell on the left by its whole fill, measured at
    the cell where the CELL begins; the text then begins `fill` cells later, where its tab covers other cells.
    The class is the two branches that pad on the left. Change: `md-table-left-pad` (the largest pad not over
    the wanted one behind which the text fits in the column), a right remainder measured behind that pad, and
    `md-table-widths-of` widens a column aligned on the right to `md-table-right-width` (the least width at
    which every cell of the column can end at its last cell). A row of the file of the piece reads it: `x<TAB>y`
    in a column with `abcdefghij`, aligned on the right; the column takes 11 cells, the first cell a pad of 8,
    the second a pad of 1.
  - F-12: `renderWithGhost` spliced the ghost at the cell of the block. On a tab the block is its last cell.
    Change: with the cursor on a tab (`afterUnit`) the ghost goes after the tab, as after a whole wide
    character; the escapes of the cursor, its unit and the reset stay at the head of the row, and the SGR codes
    in force before the cursor are put back behind the ghost (`activeSgrOf`). A row reads it: `col1<TAB>col2`
    with the cursor on the tab and the ghost `ZZZ` gives `col1    ZZZcol2`, the block on the cell 7.
- **N16, `g0`, `gm` and `g$` with the wrap on, the cursor on a tab cut by the edge of a row (the oracle, for
  F-10).** `GRADE/503/gen-table-503-r3b.out`: `aaaaaaaa<TAB>bbbbbbbbbbbb`, 12 columns, 'wrap', the cursor on the
  tab (the character 8; it covers the cells 8 to 15). Neovim answers `g0`: the character 8, the column 4; `gm`:
  the character 11, the column 7; `g$`: the character 16, the column 12, the first column 0. Three rows:
  `tab-wrap-g0`, `tab-wrap-gm`, `tab-wrap-after-g$` (the wrap comes on by its key, `SPC v`, then `g$`; a mode
  comes on by a KEY through the real client, as the rounds of #497 taught). The table has 163 rows.
- **Fix:** `8cd40a8c` "fix(tab-stops-503): after the grade of round 3 — three LOW findings fixed, not graded".
- **Seen red first:** the three fixes were built before their rows were run whole, so no run shows the rows red
  on `d39dc5f1`. Each is proved by a mutation that undoes its fix (M28, M29, M30, below): all three red.
- **The walk of the mutations on `8cd40a8c`** (`GRADE/503/mutations-end.log`, 21:54 to 21:58; M28 alone in
  `mutations-end-m28.log`, 21:58 to 21:59): 30 mutations, 29 killed, 0 survived, 1 equivalent (M22, by
  construction). M28 was REFUSED in the walk: its text, `(nth 1 cells)`, is in the file twice (the same words
  serve `vim-g-dollar`, line 331), and the walk refuses a text that is not found once. Its text was made
  longer and the mutation was run alone: killed by the editor of #497 (168 pass, 3 fail). M29 (the ghost inside
  the tab again) is killed by the file of the piece (37 pass, 1 fail); M30 (a pad on the left that looks at
  nothing) by the file of the piece.
- **Green after the fix** (`GRADE/503/r3fix3-launcher.out`, 21:48 to 21:50): the file of the piece 38 pass; the
  renderer of #497 186 pass, 10 skip; the editor 171; the ghost and the block 83; the tables and the rules of
  the descriptions 32; the real client 24; `typecheck:src` and `typecheck:test` exit 0.
- **Tokens (bytes / 4):** prompt 2767, verdict 983.
- **The list of the 158 files on `241504b8`** (`GRADE/503/files-r3.log`, 19:43:45 to 20:26:22): 156 pass, 2
  fail — `description-rules-447.test.ts` (two docstrings of the tables of markdown named the issue: a defect of
  the piece, fixed in `d39dc5f1`) and `languages.test.ts` (a row of the real client past its 5000 ms: `timed out`; the file passes in the list
  of `d39dc5f1`).
  **On `d39dc5f1`** (`GRADE/503/files-r3b.log`, 20:34:37 to 20:55:11): 158 pass, 0 fail, 0 not run. The three
  files that run apart (`apart-r3b.md`) pass.
- **What was wrong on the way, told.** (a) The row of the table of markdown expected `| a |        x\ty |` on
  its first writing: a pad of 8 written after `| a |` and not after the blank that opens every cell; the editor
  gave `| a |         x\ty |`, which is the same pad behind that blank. The tab took the answer for a defect of
  the fix and looked for it in the widths of the columns before it counted the cells of the expected text against
  the rule (`| a | `, six cells; the text at the cell 14). Lesson 5 a third time. (b) M28 refused by the walk,
  its text not unique (above). (c) The row of `g$` was first `tab-wrap-g$`, with the wrap on by a command; it was
  renamed `tab-wrap-after-g$` and gives Neovim and the editor the wrap by the key. (d) A debug row written in the
  file of the piece to call the functions of the module by other names, then removed; the functions answered the
  expected values (11, 8, `"        x\ty"`), which is what sent the tab back to its own expectation.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not make is written
`none`, with its reason in a clause.

Written 2026-12-18 at 03:45, after the end script `GRADE/503/end.sh` (22:11:37 to 03:39:53). The suite and the
sweep ran on the tree that lands: the rebase came BEFORE them (the order: "the suite once more if [main] did"),
so each ran once. The tree before the rebase (`94c620ea`) and the tree after differ by the gain of main alone
(`git diff --name-only 94c620ea HEAD`: the names of `git diff --name-only 40705f2f baf2591e`, `tlisp.texinfo`
the one in both); no file of the piece under `src/` or `test/` was touched by main, so the walk of the mutations
on `8cd40a8c` is the walk of the piece.

- **Correction after the rebase (22:06, onto `baf2591e`): the shas renamed.** A commit keeps its patch; its sha
  is another. `f47ad8c2` → `126a5010`; `e36b74fa` → `c736ec4c`; `2f3b8097` → `cc0f2efa`; `f5ebb261` →
  `0c6175fb`; `241504b8` → `f9b14650`; `d39dc5f1` → `9b0b7a58` (the head of round 3); `8cd40a8c` → `f3290328`
  (the fix after round 3); `94c620ea` → `39841a5a`. The sections above keep the shas they were written with.
  The one file in conflict was `docs/tmax/tlisp.info`, a built file, at three commits: rebuilt from the merged
  texinfo each time (`GRADE/503/rebase-resolve-info.sh`). Measured first: `makeinfo --no-split` builds a
  committed `tlisp.info` byte for byte, on the branch and on main (the second line, which names its source
  file, excepted).
- **Full unit suite (C-9, C-10): MET.** On `39841a5a` (`GRADE/503/full-unit-end.log`, 23:17:17 to 23:37:39):
  8920 pass, 10 skip, 1 todo, 16 fail; 8947 tests across 455 files (1221.54 s). On the source of main
  `baf2591e`, in a worktree apart (`full-unit-main-end.log`, 00:48:57 to 01:14:44): 8815 pass, 16 skip, 1 todo,
  23 fail; 8855 tests across 454 files (1546.68 s). **The 16 rows red on the branch are 16 of the 23 of main:
  red on the branch and not on main, 0 rows** (`failures-end.txt`, `failures-main-end.txt`,
  `failures-new-unit.txt`). The 16: eight of `#210 confirmation/mediate`; five of CHORE-44 (AC11.1, AC11.2,
  AC12.2, and the two rows of Step 0); `Core Binding Files Loading` (the normal bindings); `Editor.saveFile` to
  a `.md` (BUG-77); `help-source-location is nil for a TS primitive`. Red on main and not on the branch, 7 rows
  (`failures-main-only-unit.txt`), none of the piece: three of `#374`, two of `#428`, one of `#426` (the real
  path, a terminal client in a pseudo-terminal), `BUG-16 file-level exit regression` (150 s guard), `status
  returns daemon metadata and no frames`, `memoryPressure clears the parse cache` — rows of sockets and of
  time, under a load that was 25.12 when the suite of main ended. Of the three files that ran apart in the
  rounds (`files-apart.txt`): `chore44-baseline-inventory` has its two rows of Step 0 among the 16, as on
  main; no row of `fikra-backend-ollama` is red on either tree — and the file cannot skip (a failure of its
  setup fails every row) — so it passes in the suite on both, which closes its comparison by name (B8, B9); no
  row of `helpful-rich-help` is red on either tree.
- **Sweep (C-10): MET.** On `39841a5a` (`sweep-end.log`, 00:42:37 to 00:48:57): 62 passed, 2 failed
  (377.96 s). On main `baf2591e` (`sweep-main-end.log`, 03:31:21 to 03:39:53): 62 passed, 2 failed (509.85 s).
  **The same two playbooks on both** (`failures-end-sweep-names.txt`, `failures-main-end-sweep-names.txt`):
  `eval-27-eval-last-sexp-buffer.yaml` ("status line shows => 3": `3` not found) and
  `eval-47-tabs-viewport-misc.yaml` ("the github remote resolves": `has-remote` not found) — the same step and
  the same reason on both; they are the two of main since #497. Red on the branch and not on main: 0 rows.
- **Mutations (C-10): MET.** The run was once, at the first 9 (`mutations-end.log`, 21:54 to 21:58; M28 alone
  in `mutations-end-m28.log`): 30 mutations, 29 killed, 0 survived, 1 equivalent (M22, by construction: the
  section "Round 1" says why no row can tell it apart).
- **Typechecks (C-10): MET.** `bun run typecheck` on `39841a5a` (`end-typechecks.launcher.out`, 22:12:09):
  `typecheck:src`, `typecheck:test`, `typecheck:tmax-use`, `typecheck:bench`, exit 0. The content check
  (`scripts/git-hooks/check-content.ts --from origin/main --to HEAD`) exits 0 on the rebased tree.
- **The gate.** Each heavy run waited for it inside the script (`gate-end.log`): 3860 seconds before the suite
  (a walk of the mutations of another tab was alive), 3800 seconds before the sweep (the load 13.77), 8020
  seconds before the sweep of main (the load 25.12). Four hours and 28 minutes in all.
- **What the sweep left, removed:** `daily/2026-12-18.md` and `test-markdown-full.tex`, untracked, in the
  worktree of the branch and in that of main (made at 00:47 and at 03:39); removed by their literal names. The
  worktree of main (`tmax.wt-503-main`) is removed.
- **Two slips of the end script, told.** (a) Its comparison of the sweep kept the time of each row in the name
  (`eval-27 … (2.85s)` against `(4.09s)`), so its first answer was "2 rows red on the branch and not on main";
  the names without their times are the same two (`failures-*-sweep-names.txt`). (b) It wrote lines `n=` and
  `l=` in `gate-end.log` at every look of the gate; the cause was not looked for.
- **Landing:** this commit is the last of the branch `issue-503`: `baf2591e` of main and the commits of the
  piece. It is pushed as `issue-503:main` without force, with the content check before; the head of main after
  the push is in the line `TAB503: LANDED` of the tab and in the comment on #503.
