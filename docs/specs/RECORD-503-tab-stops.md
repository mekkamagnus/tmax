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
| (none: no round has run) | | | | | |

## Measured before round 1

Every measure was taken on `main` `40705f2f` (the first commit of the branch `issue-503`), on 2026-12-17 in the
morning, by a script under `GRADE/503/` (not committed) run through `GRADE/503/private-run.sh` (a private socket, a
private temp folder and a private HOME, typed in the command line). A clock in a log is UTC (`…Z`); the local
time is that plus nine hours. A row that a round measures joins this table and names its round. `TABLINE` is the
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

## Round 1

Not run: the questions for the user are with the lead (the spec, Open), and round 1 begins when the lead has
answered, or twelve hours after the post (the order, step 3).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not make is written
`none`, with its reason in a clause.

- **Full unit suite:** none yet.
- **Sweep:** none yet.
- **Mutations:** none yet.
- **Typechecks:** none yet.
- **Landing:** none yet.
