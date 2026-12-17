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
| F-1 | 1 | C-2 | MEDIUM | No row draws a tab in a pane beside another: the two renderers of the multi-window path get the width of a tab (`buffer-lines.ts`), but no test proves it. | fixed after round 1 |
| F-2 | 1 | C-6 | LOW | No row of the file the criterion names crosses a tab by `l` or by `h` (`l` onto a tab was proven only by the steps of the cursor in the client rows; `h` off a tab by no row). | fixed after round 1 |
| F-3 | 1 | C-8 | LOW | The manual says more than the code: "insert-tab inserts spaces up to the next multiple" (it counts in characters, not cells); its examples `(defvar tab-width 4)`, `(set! tab-width 2)`, `(setq tab-width 4)` show a variable the piece removed; a comment of `command-line.tlisp` still calls it module-local. | fixed after round 1 |
| F-4 | 1 | C-2, C-3 | LOW | `advanceWrappedTop` without its counter of rows and `makeRowsOfDisplay` without its transform read the RAW line (a tab: no cell); no caller used them so. | fixed after round 1 |
| F-5 | 1 | C-5 | LOW | The setting has no upper bound: `(tab-width-set 100000000)` would write a line of 100 MB by tab; Neovim caps `tabstop`. | fixed after round 1 |
| F-6 | 1 | C-1 (the helper) | LOW | The wait of the client rows is empty for a line that begins with a tab (`head` is the text before the first tab), so it is true on any frame. No row of the table starts with a tab today. | fixed after round 1 |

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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not make is written
`none`, with its reason in a clause.

- **Full unit suite:** none yet.
- **Sweep:** none yet.
- **Mutations:** none yet.
- **Typechecks:** none yet.
- **Landing:** none yet.
