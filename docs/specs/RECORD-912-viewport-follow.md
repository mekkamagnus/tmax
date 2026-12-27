# RECORD-912 — the record of the run of the view that holds the top a renderer draws from (#912)

The history of the rounds of `SPEC-912-viewport-follow.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-5, C-6 | MAJOR | The rule that holds the top reads every fold of the model, while in a split the renderer of a pane is given no fold: with a fold between the top and the cursor the top held is above the top the pane draws from, and each k moves the page again (measured before the fix: held 2, the pane drawn from 8) | fixed after round 1, closed round 2 |
| F-2 | 1 | C-7, C-10 | MAJOR | The green of the files of rows that read viewport-top-get is in no run at the head: M-9 said they were not run when round 1 began | fixed after round 1; NOT closed round 2 (finding 1 there: F-9); fixed after round 2, closed round 3 |
| F-3 | 1 | C-7 | MINOR | L goes one row under the window with the bar of the tabs (terminal-height-get answers the whole terminal): a cause in T-Lisp, not named under Out of this piece | answered in the spec after round 1 — closed round 2 |
| F-4 | 1 | none | MINOR | M-12 names round-1-near.log, which was not there when the grader read (the run was alive) | a line of the record: corrected after round 1 (M-14) — closed round 2 |
| F-5 | 1 | C-5 | MINOR | The comment of the row under wrap side by side says the first row is the line 17: the gutter numbers the lines from 1; the top held is 16 | fixed after round 1, closed round 2 |
| F-6 | 1 (a member, by the coach) | C-7 | MINOR | In a split L and M count the rows of the whole terminal too (L to the line 24, M to 14 in a pane of eleven rows): the class of F-3 | answered in the spec after round 1 — closed round 2 |
| F-7 | 1 (a member, by the coach) | C-7, C-10 | MAJOR | Six files of rows that read what the piece writes are in no list of neighbours (at-point-popup-807, at-point-popup-client-807, completion-at-point-807, completion-key-905, word-completion-931, render-wrap-highlight): the class of F-2 | fixed after round 1, closed round 2 |
| F-8 | 1 (a member, by the coach) | C-1, C-11 | MINOR | No mutant touches the guard written only on a change | fixed after round 1, closed round 2 |

| F-9 | 2 | C-7, C-10 | MAJOR | Nine files of rows that read viewport-top-get were in no run at the head; run alone, two were red by what they received: seven pins of the top the editor left stale (80) in the two files of rows of the heading picker and of the preview of a list (#690) | fixed after round 2, closed round 3 |
| F-10 | 2 | C-7 | MINOR | The row of a switch of window could not fail for what it named: both panes ended with the cursor on their last row, and the follow wrote the top 2 again whatever the switch kept | fixed after round 2, closed round 3 |
| F-11 | 2 | C-10 | MINOR | The typechecks at the code of the fix of round 1 were in no log that names its head and its exit | fixed after round 2, closed round 3 |
| F-12 | 2 | C-11 | MAJOR | No run of the end at the head: the walk of the mutants, the suite with its compare by name, the sweep and the typechecks | fixed after round 2, closed round 3 |
| F-13 | 2 (a member, by the coach) | C-7 | MINOR | The rows of the buffers of comint (which set the top by T-Lisp) in no list: comint-prompt-client-908, variable-page-425, tlisp-reference-469 | fixed after round 2, closed round 3 |
| F-14 | 2 (a member, by the coach) | C-8 | MINOR | Two pins computed by the rule that wrote the value (wire-window-449 after G; markdown-datatable-851 after End): they stood for any held top in which the rows of the cursor fit | fixed after round 2, closed round 3 |
| F-15 | 2 (a member, by the coach) | C-10 | MINOR | A log cited for the file alone at the head named no head (rows-branch-r2-5.log, written before the commit) | fixed after round 2, closed round 3 |
## Measured before round 1

The piece is the change of the second run through the engine (the workspace `879d078c`, the run
`36f1223e`, from main `9ef7ce59f`), taken on by the tab. The lead saved it under
`~/.cache/tmax-lead/engine-912-handoff/` (`change-of-the-engine.patch`, 193 lines;
`viewport-follow-912.test.ts`, 172 lines; `verify.1.log` and `run.out`). The clock was read at each
measure; every log is under `GRADE/912/logs/`.

- **M-1 What the check of the run saw (read in `verify.1.log` at about 06:00).** Five rows red, each alone.
  By what each received: (1) `#912 … in a plain buffer`: expected the top 7, received 8 — the
  arithmetic of the row was wrong (23 rows of the buffer area: the cursor 30, the top 30 − 23 + 1 =
  8); (2) `#912 … under wrap`: expected the top 10, received 0; (3) `#449 … G on the page of a mode
  (it wraps)`: expected 240, received 230 — both from the code: the rule read the buffer from the
  model alone (`modelToEditorState`), which carries no minor mode of the buffer, so a buffer that
  wraps was read as one that does not; (4) `SPEC-411 … P1-6 (d)`: the taller capture still pinned
  its first row at the line 1 — the top left at 0, the defect itself; (5) `#851 … C-l`: the top
  after the recentre 35, expected under 31 — an assertion the engine added: the recentre puts the
  cursor at the MIDDLE of the window (a top below the one that leaves it on the last row).
- **M-2 What was repaired in the code.** One thing: the state the wrapped rule reads. It is the
  model with the minor modes of the buffer as a frame carries them (`getCurrentModeState`), and the
  view of a terminal when the buffer shown is one; one call of `getWrappedViewportTop`, which
  answers the logical clamp when nothing wraps. The hunks of the engine that stand as it wrote
  them: the follow of the cursor holds the top before and after each key, written on a change;
  `focusedPaneHeight` (new). Nothing of its code was dropped: its three hunks under `src/` are the
  cause. Two comments of it were made true to the code.
- **M-3 The rows of the engine: kept, corrected, added.** Kept: the rows of the plain buffer, of
  the wrap, of the split and of the task list. Corrected: the numbers of the plain buffer (the top
  8, the lines 8 to 30; `24j` to the cursor 31 and the top 9); a frame read in the row of the split
  (its first eleven rows are the lines 3 to 13), so that the row is not read by its own helper
  alone. Added: a switch of window and back (the fourth row of the issue);
  `H`, `L` and `M` on the window the keys left; the bar of the tabs; a prompt of `:`; the view of a terminal,
  where a line takes three rows; the real client in a pseudo-terminal. Then, before round 1, reading what a
  walk of the mutants would leave standing: a row under wrap side by side (the COLUMNS of the pane), and four
  parts in rows there: the lower pane of a split focused (its eleven rows in the frame); a cursor moved by a
  command, then `H`; the prompt of M-x; a bound of two minutes by row (M-11). Eleven rows in all. The file:
  `ffd53c500` (with the code), `cb8b99542` (three rows) and `3b78009e7` (the row and the parts).
  A fault of the row of the switch of window, found there: it made a buffer beside the buffer of the rows
  and put a text "in it" — into the buffer of the rows, by `buffer-insert` (the buffer made was never the one
  shown). The row makes no buffer now and says so by its witness.
- **M-4 The three files of rows of other pieces.** `wire-window-449.test.ts`: its pins moved to the
  top the editor holds (after `40j` the top 18 on the terminal of 23 rows; after `G` 277; under
  wrap the wrapped top) and its header says since when; kept as the engine wrote it.
  `capture-size-411.test.ts`: the top read on the frame after 30 `j` is 8 (the engine), and the
  taller capture begins at the line 9 and shows to the line 57 (the engine left the line 1 and the
  line 49: repaired). `markdown-datatable-851.test.ts`: after `End` the top is the top a renderer
  draws from (the engine), and the witness of the recentre is that the top is no longer that one
  (the assertion of the engine, `recentred < atTheEnd`, was wrong: dropped). None of the three
  changes a behaviour its piece pinned: each pinned the stale top. At the head `cb8b99542`, each
  alone through `scripts/run-bounded.ts` with a private socket, temp folder and home:
  **13 pass, 58 pass and 49 pass, 0 fail** (`head-wire-window-449.log`, 06:44;
  `head-capture-size-411.log`, 06:45; `head-markdown-datatable-851.log`, 06:47); the same three at `3b78009e7`
  (`head2-wire-window-449.log`, `head2-capture-size-411.log`, `head2-markdown-datatable-851.log`, 07:06).
- **M-5 RED ON MAIN, by name.** The file of the piece (11 rows, as it stands at `3b78009e7`) run alone on a
  disposable copy of main `9ef7ce59f` (by `git archive`; the file copied in; the copy's `editor.ts` holds
  neither name of the piece: `GRADE/912/logs/red-on-main-3.log`, 07:01): **0 pass, 11 fail — every row red**,
  each at its first assertion on the top the editor holds; the row under wrap side by side at the top 0 where
  it asks 16. With ten rows the same (`red-on-main-2.log`, 06:32: **0 pass, 10 fail**), and with seven
  (`red-on-main-9ef7ce59f.log`, 06:17: 0 pass, 7 fail). What the ten rows received, read in the second log:
  the rows of the plain buffer, of the wrap, of the split and of the switch of
  window: the top 0 where the row asks 8, 10, 2 and 2; the bar of the tabs: 0 where it asks 9; the
  prompt: 0 where 8; the view of a terminal: 18 where 33; the task list: `Expected: 67, Received:
  0`; `H`, `L` and `M`: the cursor 0 after `H` (the line 1 of the buffer: the top held at 0); the
  row of the real client at its first `k`: `Expected: "line 14", Received: "line 13"` — the page
  moved under the cursor.
- **M-6 The measure through a real client** (`GRADE/912/probe/measure.test.ts`: a daemon of the
  process on a socket of its own, the real client in a pseudo-terminal of 80 by 24, the keys
  written to its terminal; each line of the script names the tree it ran in and whether the code of
  the piece is in its editor). **On the copy of main `9ef7ce59f`** (`measure-main-2.log`, 06:39;
  `the code of the piece is in its editor: false`): a file of 100 lines, the cursor at the line 1;
  after 35 `j` the first row is the line 14 and the top held is 0; then each `k` moves the page:
  the first row goes 13, 12, … to 1 while the cursor goes 35, 34, … to 13. The task list (40 tasks
  of one row): after `End` the first task in the window is 17 and the top held 0; `k` puts the task
  16 in the first row, `k` again the 15. **On the branch `cb8b99542`** (`measure-branch-4.log`,
  06:39; `true`): after 35 `j` the first row is the line 14 and the top held 13; the 22 `k` to the
  line 14 leave the first row at the line 14 and the top at 13; one more `k` (the line 13): the
  first row is the line 13, the top 12. The task list: after `End` the first task 17, the top 19;
  `k` once, twice, three times: the first task 17 and the top 19 each time.
- **M-7 Two frames of different sizes on one daemon** (`GRADE/912/probe/two-frames.test.ts`, a
  probe; `probe-two-frames-branch-4.log`, 06:42): a frame of 24 rows and a frame of 50 rows. After
  35 `j` on the small frame it holds the top 13 and its first line is the line 14; the tall frame
  still holds the top 0 and its first line 1. A frame keeps its own cursor and its own top
  (`syncEditorToFrame` writes the top of the editor into the frame whose key ran). A top by client
  is out of this piece.
- **M-8 The file of the piece on the branch, at the head `3b78009e7`.** Alone: **11 pass, 0 fail**
  (`rows-branch-12.log`, 06:59, 28 s; the load 151). With ten rows at `cb8b99542`: alone **10 pass, 0 fail**
  (`rows-branch-10.log`, 06:31) and under a temp folder of 84 bytes, as long as the one of the wrapper of the
  unit suite, **10 pass, 0 fail** (`head-rows-longtmp.log`, 06:48). The three typechecks at the content of
  each head: `typecheck:src`, `typecheck:test`, `typecheck` — **exit 0 each** (`typecheck-2-*.log` at
  `cb8b99542`; `typecheck-4-test.log` at `3b78009e7`).
- **M-11 The load of the machine while these were measured.** The lock was held from 06:19 by the chain of the
  end of #869 (its suite), and the load went from 150 to 229. Under it, by `GRADE/912/one-here.ts` (the
  environment of the account inherited): the file with ten rows under a temp folder of 133 bytes: **7 pass,
  3 fail — the three by TIME** (`before-round-1-long-by-time.log`, 06:50: `this test timed out after 5000ms`, the rows of
  `H`, `L` and `M`, of the bar of the tabs and of the prompt, 5.6 to 12.1 s); `markdown-datatable-851`:
  **47 pass, 2 fail** (`before-round-1-unit-by-time.log`: its row `Home and End … C-l`, red by the same bound of bun at
  5.2 s, and a row of the real path at a number). Run again by hand with a bound of ten minutes and a private
  trio under the same load: the file **11 pass, 0 fail** once its rows named a bound of two minutes each,
  and the three files of M-4 **13, 58 and 49 pass, 0 fail** (07:06, the load 149). A row red by its own bound
  under a load is no fault (docs/learnings.md). The file of #851 keeps the bound of bun for that row: it is
  not of this piece to move.
- **M-12 The evidence of the live half of round 1, at `3b78009e7`** (the code of `90f80ffac`), by `one-here.ts`
  under the load of M-11: the file of the piece, `wire-window-449`, `capture-size-411` and `markdown-datatable-851`,
  each alone: **11, 13, 58 and 49 pass, 0 fail — 4 of 4 files exit 0** (`round-1-unit-2.log`, 07:09); the file of the
  piece under a temp folder of 133 bytes: **11 pass, 0 fail** (`round-1-long-2.log`, 07:13). The sweep is queued
  behind the lock of the chain of #869 (`GRADE/912/landing/s1-*`); the twenty nearest files of rows run alone
  (`round-1-near.log`, its end written under the round that reads it). The other files of rows that read what the
  piece touches are read by the full suite of the chain of the end (C-11).
- **M-13 The twenty nearest files of rows, each alone** (the list `GRADE/912/near.txt`: the files whose rows read
  the top, its rule, the panes and the renderer of rows; by `one-here.ts round-1-near`, on `90f80ffac`, its log ended
  07:28 — after the grader of round 1 had read): **19 of 20 files exit 0**; by file: `vim-scroll-cursor` 4,
  `vim-window-jumps` 4, `hscroll-497-panes` 8, `hscroll-497-render` 186, `window-viewport` 7, `viewport-scroll-wrap`
  20, `help-scroll-449` 25, `serialize-wrap-window` 2, `frame-terminal-size` 11, `render-split-window` 13,
  `view-of-next-buffer-420` 21, `workspace-serialization` 13, `repaint-decision` 9, `terminal-view-681` 21,
  `terminal-view-tui-681` 1, `visual-line-mode` 23, `window-hygiene` 6, `scrolled-row-block-cursor` 24,
  `status-line` 5 — 0 fail each. The twentieth, `vim-dispatch`: **17 pass, 7 fail, every row by TIME** (its own bounds
  of 5 and 20 seconds; a row took 72 s; the load of the machine 178 to 299 while the file ran). Run alone again at
  once, on the branch and on the copy of main `9ef7ce59f`, under the same load: **24 pass, 0 fail on both**
  (`round-1-vim-dispatch-branch.log`, `round-1-vim-dispatch-main.log`, 07:30). So no row of the twenty is the piece's.
- **M-14 A correction of M-12**, which says the twenty files "run alone (`round-1-near.log`, its end written under the
  round that reads it)": the run was alive when the grader of round 1 read the record and its log was not there; it
  ended at 07:28 and is read in M-13. The same corrects **M-9**, which says the neighbours were not run when round 1
  began: true when it was written; the twenty nearest ran from 07:13 (M-13), and the other files of the list
  (`neighbours.txt`, 79 with the four of the piece) are read by the full suite of the chain of the end (C-11).
- **M-15 The sweep did not run before round 1.** One take was queued at 07:11:57 behind the chain of the end of #869
  (`GRADE/912/sweep-only.sh s1`); the fix of round 1 had to change tracked files, so the take that waited was ended
  by its pid (54667: its label, its start time and its tree read first) at 07:28:47: `SIGTERM ended this run; it left
  the queue` (`GRADE/912/landing/s1-sweep-only.log`); `s1-sweep.log` holds the status of the lock alone. The sweep
  runs under the chain of the end, and once before round 2 when the lock is free.
- **M-16 The evidence of the live half of round 2, at `c04664c35`** (the code of `347eaa836`), by `one-here.ts`
  (07:35 to 07:43; the load 150 falling to 14): the file of the piece **13 pass, 0 fail**; `wire-window-449` 13;
  `markdown-datatable-851` 49; `capture-size-411` **57 pass, 1 fail** — its row `tmax --capture-html --size
  1000x500 gives a page of 500 divisions` (`Expected: 500, Received: 367`), a row of SPEC-411 that is not of this
  piece: the file alone again, on the branch three times (**58 pass, 0 fail** each) and on the copy of main three times
  (**57 pass, 1 fail** by the same row once, then 58 and 58): a row red by chance on both trees
  (`round-2-capture-size-*.log`, 07:43 to 07:46). The file of the piece under a temp folder of 133 bytes: **13 pass,
  0 fail** (`round-2-long.log`). The six files of F-7, each alone: **37, 9, 46, 18, 23 and 25 pass, 0 fail**
  (`round-2-more.log`). The twenty nearest, each alone: **20 of 20 files exit 0** (`round-2-near.log`; `vim-dispatch`
  24 pass). The thirteen rows red on the copy of main `9ef7ce59f`: **0 pass, 13 fail** (`round-2-red-on-main.log`).
  The measure through a real client made again at the head (`round-2-measure-on-branch.log`, 07:46): the same lines
  as M-6 on the branch. The sweep is queued again behind the chain of the end of #869 (`s2`).
- **M-17 The nine files that read `viewport-top-get`, each alone** (`round-3-readers.log`, on `4138b574a`, 07:53 to
  07:57): seven green — `agent-list-811c` 21, `definition-source-426` 42, `find-definition-839` 52,
  `find-definition-client-839` 5, `info-keyboard` 26, `narrow-by-a-level-690` 13, `workspace-keep-saved-text-504` 64 —
  and TWO RED BY WHAT THEY RECEIVED: `pick-a-heading-690` (12 pass, 1 fail) and `preview-of-a-list-690` (7 pass, 6 fail):
  seven pins of a top the editor left STALE (80: a command set it beside a cursor at the line 120, and no key had
  followed) while the screen began where the cursor was (the first row "93 │" in a frame of thirty rows). They are pins
  of the defect this piece removes; their pins were moved to the top the screen draws from (92 in the frame of the
  real client; 98, and 99 under a prompt, in the editor of twenty-four rows), and two titles say what their rows read.
  The first row of the screen is what it was in each. The seven are red BY NAME on the copy of main `9ef7ce59f`
  (`red-on-main-690-pick-a-heading-690.log`: 12 pass, 1 fail; `red-on-main-690-preview-of-a-list-690.log`: 7 pass, 6
  fail) and green on the branch (`round-3-rows-pick-a-heading-690.log`: 13 pass; `round-3-rows3-preview-of-a-list-690.log`:
  13 pass; 0 fail). By the primitive of the top (`rg -l 'viewport-top-(get|set)' test/unit`: 20 files) eighteen had
  run; the two more and the three of F-13 ran alone (`round-3-rest.log`, 08:06 to 08:11): `search-face-422` 23,
  `comint-prompt-client-908` 8, `variable-page-425` 32, `tlisp-reference-469` 30 — 0 fail; `languages`: 36 pass, 1
  fail, its row `SPEC-423 F2-3 … the terminal client` BY TIME (five seconds); on the copy of main the same file gives
  35 pass, 2 fail, the two rows `SPEC-423 F2-3` by time (`round-3-languages-main.log`): a failure main has itself.
- **M-18 The three typechecks at the head** (`round-3-typechecks.txt`): at `4138b574a`, `typecheck:src` exit 0 at
  07:57, `typecheck:test` exit 0 at 07:57, `typecheck` exit 0 at 07:58; `typecheck:test` again with the rows of
  `66f31b669` (exit 0). The three under the chain are in the Evidence.
- **M-19 The sweep once before the runs of the end** (`GRADE/912/landing/s2-sweep.log`, under one take, 07:47 to 07:55,
  on `4138b574a`; the take `s1` had waited and was ended by its pid, M-15): **72 passed, 1 failed** (462 s); the failure is
  `eval-47-tabs-viewport-misc.yaml`: `has-remote NOT found in eval result`, the step of #344 — the failure the chains
  before this piece name.
- **M-20 THE WALK OF THE MUTANTS, `w2`** (ONE take at the top, `walk-912.sh w2`; under the lock 09:51 to 09:58 on
  `66f31b669`; the load 10): the control **13 pass, 0 fail**; **18 of 18 mutants KILLED**, each by a
  row red on what it received in a run that ended whole (`read-walk.ts w2`; the logs `walk-w2-<id>.log`). By mutant:
  `P1`: 12 pass, 1 fail — the bar of the tabs takes a row: the window is the twenty-two rows und
  `P2`: 12 pass, 1 fail — a prompt of `:` takes a row: the window is the smaller one while the p
  `P3`: 12 pass, 1 fail — a prompt of `:` takes a row: the window is the smaller one while the p
  `P4`: 2 pass, 11 fail — in a plain buffer: after j pushed the view down, k walks the cursor up; under wrap, where a line takes two rows: the top as drawn is kept, the; … 11 rows red
  `P5`: 10 pass, 3 fail — with a fold under wrap: the rule reads the folds the focused pane draw; in a split: the rows of the pane of the focused window are the window,; … 3 rows red
  `T1`: 116 pass, 17 fail — in a plain buffer: after j pushed the view down, k walks the cursor up; under wrap, where a line takes two rows: the top as drawn is kept, the; … 17 rows red
  `T10`: 129 pass, 4 fail — under wrap, where a line takes two rows: the top as drawn is kept, the; under wrap, side by side: the rows of a line are counted in the column; … 4 rows red
  `T11`: 12 pass, 1 fail — written only on a change: keys that leave the window where it is apply
  `T12`: 12 pass, 1 fail — with a fold under wrap: the rule reads the folds the focused pane draw
  `T13`: 12 pass, 1 fail — a switch of window and back keeps the first visible row the keys left
  `T2`: 129 pass, 4 fail — under wrap, where a line takes two rows: the top as drawn is kept, the; under wrap, side by side: the rows of a line are counted in the column; … 4 rows red
  `T3`: 12 pass, 1 fail — in the view of a terminal, where a line takes several rows > the top h
  `T4`: 0 pass, 13 fail — in a plain buffer: after j pushed the view down, k walks the cursor up; under wrap, where a line takes two rows: the top as drawn is kept, the; … 13 rows red
  `T5`: 12 pass, 1 fail — under wrap, side by side: the rows of a line are counted in the column
  `T6`: 12 pass, 1 fail — in the view of a terminal, where a line takes several rows > the top h
  `T7`: 9 pass, 4 fail — under wrap, where a line takes two rows: the top as drawn is kept, the; under wrap, side by side: the rows of a line are counted in the column; … 4 rows red
  `T8`: 119 pass, 14 fail — in a plain buffer: after j pushed the view down, k walks the cursor up; under wrap, where a line takes two rows: the top as drawn is kept, the; … 14 rows red
  `T9`: 11 pass, 2 fail — with a fold under wrap: the rule reads the folds the focused pane draw; H, L and M go to the rows of the window the keys left, and the view do
  (`T4` leaves no row green: every row reads the top, and the window of the whole terminal moves it in each.) The tree
  was at HEAD after every mutant ("the tree after the walk: 0 tracked changes"). The list holds eighteen: T1 to T13
  of `editor.ts` and P1 to P5 of `horizontal-scroll.ts` (`GRADE/912/mutants-list.ts`, its `--check` green).
- **M-21 Two sentences of the papers, said by round 3 (its one finding, MINOR).** (1) M-17 names the last run of
  `preview-of-a-list-690` (`round-3-rows3-…`: 13 pass) and not the two before it: `round-3-rows-preview-of-a-list-690.log`
  and `round-3-rows2-preview-of-a-list-690.log` are 12 pass, 1 fail, by what the row received — its last pin, at the
  line 408, read `Expected: "120:5:98", Received: "120:5:99"`: under the prompt (twenty-two rows) the follow before the
  key of C-g moves the view by a row, and after the prompt closed (twenty-three) the view stays there (Q-6, built on
  (a)); the pin was corrected to 99 and the row says why in its comment. (2) The first line of the Evidence says that
  its runs were made on `66f31b669`, "the head that goes to round 3": the head of round 3 is `b8705e320`, which
  differs from `66f31b669` in its two files of docs alone, so the runs stand for the head of the round and for the
  head that lands.
- **M-22 THE REBASE AND THE LIGHTER SET** (after round 3). Main had moved from `9ef7ce59f` to `e936bf670` (fifteen
  commits: the landing of #869, the key Enter in the occur list). Its delta shares NO file with the piece: by
  `git diff --name-only 9ef7ce59f e936bf670`, `src/tlisp/core/commands/occur.tlisp`, six files of rows
  (`description-rules-447`, `key-names-448`, `keymap-local`, `manual-mode-keys-470`, `mode-page-445`,
  `occur-enter-869`), one playbook and the papers of that piece. So the piece lands on the LIGHTER SET and not on the
  whole suite again (the decision of the lead of 2026-12-18, word 28 of MANUALS-ORDER.md, as the order of this tab
  gives it: the tab's without asking when the delta of main shares no file of code with the piece). The branch was
  rebased on `e936bf670` at 11:36: fifteen commits, no conflict; the code of the piece is that of before the rebase
  (`git diff 836582cbc HEAD -- src/editor/editor.ts src/frontend/render/horizontal-scroll.ts` is empty). A rebase
  renames the commits; by the order of the branch, the sha before → the sha after: `ffd53c500` → `8adcdb5dc`, `cb8b99542` → `3416003ca`, `b5ae143bc` → `aebee3c32`, `3b78009e7` → `e60df2f49`, `90f80ffac` → `7b3dc2543`, `fd954a86f` → `e54b02cfb`, `347eaa836` → `c23e83b39`, `46cb0d4f0` → `3dabf224e`, `c04664c35` → `27cfe1750`, `4138b574a` → `d1277a677`, `66f31b669` → `34c550bc4`, `4be428f45` → `73e6ab2d9`, `b8705e320` → `1921025ee`, `162379e11` → `05ede071b`, `836582cbc` → `ae515f1ba`.
  The remote branch, stale after the rebase, was deleted by a lease at its sha read first (`b8705e320`) and pushed
  again under its own name. **The lighter set on the rebased head `ae515f1ba`**, each file ALONE through
  `one-here.ts` (the load of the machine 75 to 170 from 11:38 to 12:47: the chain of another tab held the lock):
  the seven files of rows of the piece (`lighter-piece.log`): **END GREEN: 7 of 7 files exit 0** — viewport-follow-912 0 fail, wire-window-449 0 fail, capture-size-411 0 fail, markdown-datatable-851 0 fail, pick-a-heading-690 0 fail, preview-of-a-list-690 0 fail, terminal-view-681 0 fail;
  the six files of rows the delta of main touched (`lighter-delta.log`): **END GREEN: 6 of 6 files exit 0** —
  description-rules-447 0 fail, key-names-448 0 fail, keymap-local 0 fail, manual-mode-keys-470 0 fail, mode-page-445 0 fail, occur-enter-869 0 fail; the forty files that read what the piece changes (`lighter-readers-1.log`, `-2.log`:
  the twenty nearest, the six of F-7, the nine that read the top, the five of the primitive and of comint):
  **END RED: 17 of 20 files exit 0** and **END RED: 16 of 20 files exit 0** under that load — seven files red, every
  red row BY TIME (`this test timed out after 5000ms`, or a hook of the file): `definition-source-426`,
  `languages`, `preview-of-a-list-690`, `terminal-view-tui-681`, `tlisp-reference-469` (a row of 300 s),
  `vim-dispatch`, `workspace-keep-saved-text-504`. The seven alone AGAIN at 12:50 to 13:08, the load at 11:
  **on the rebased head (`lighter-again-branch.log`): 6 of 7 files exit 0** — definition-source-426 0 fail, languages 1 fail (31236 ms), preview-of-a-list-690 0 fail, terminal-view-tui-681 0 fail, tlisp-reference-469 0 fail, vim-dispatch 0 fail, workspace-keep-saved-text-504 0 fail;
  **on a disposable copy of the new main `e936bf670` (`lighter-again-main.log`: its first line names the tree of
  the run, and the copy's `editor.ts` holds neither name of the piece): 6 of 7 files exit 0** — definition-source-426 0 fail, languages 2 fail (37113 ms), preview-of-a-list-690 0 fail, terminal-view-tui-681 0 fail, tlisp-reference-469 0 fail, vim-dispatch 0 fail, workspace-keep-saved-text-504 0 fail.
  The one red of each is `languages`, its rows `SPEC-423 F2-3` BY TIME (five seconds) — red by time on main and on
  the branch alike, as in M-17 and in the record of #853. So every file that reads what the piece changes is green
  alone on the rebased head but for rows red by time on both trees. The file of the piece under a temp folder of 133
  bytes: **END GREEN: 1 of 1 files exit 0** (`lighter-long.log`). **The three typechecks at `ae515f1ba`: exit 0 each**
  (`lighter-typechecks.txt`: typecheck:src exit 0 at 12:44:11; typecheck:test exit 0 at 12:45:10; typecheck exit 0 at 12:46:12). The sweep once under one take is the line of the Evidence that names it.
- **M-9 The neighbours — not yet run when round 1 began.** The files of rows that read the top of
  the viewport are 64 (`rg -l 'viewport-top-get\|viewportTop\|getVisibleViewportTop\|getWrappedViewportTop'
  test/unit --glob '*.test.ts'`): a list of more than twenty test files is heavy (rules/machine.md
  1) and goes through one take of the lock. Their runs and what they said are written under the
  round that follows them.
- **M-10 The diff of the piece against main `9ef7ce59f`** (`git diff --numstat 9ef7ce59f..cb8b99542`):
  six files — `src/editor/editor.ts` (+23 −4), `src/frontend/render/horizontal-scroll.ts` (+22),
  `test/unit/viewport-follow-912.test.ts` (new), and the three files of rows of M-4: `wire-window-449.test.ts`
  (+15 −10), `capture-size-411.test.ts` (+9 −6), `markdown-datatable-851.test.ts` (+8 −3). No file of T-Lisp.

## Round 1 — 2026-12-27

- **Head:** `fd954a86f`, "docs(specs): the record before round 1 — the evidence of the live half at the head (M-12), and the two logs red by time named for what they are". **Grader:** glm-5.4[1m] (a separate headless read-only session, `GRADE/912/verifier-glm.sh`).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 NOT MET (finding 1); C-6 NOT MET (finding 1); C-7 NOT MET (finding 2; findings 3 and 5 minor); C-8 MET; C-9 MET; C-10 MET; C-11 judged at the end. `GRADE: 7/10` (`GRADE/912/round-1/grade.md`, 07:13 to 07:22; the load of the machine 115 to 150).
- **Coach:** glm-5.4[1m], read-only (`GRADE/912/round-1/COACH.md`, 07:23 to 07:27). One line by finding, and three members the grader had not reported:
  - F-1 (C-5, C-6, MAJOR): the follow holds a top counted by a rule the pane of that frame does not draw from
  - F-2 (C-7, C-10, MAJOR): a green the criterion names, with no run at the head
  - F-3 (C-7, MINOR): a criterion written wider than the piece: a fault of T-Lisp that the Goal keeps out ("nothing of T-Lisp changes")
  - F-4 (C-7, MINOR): a line of the record that names an evidence that is not there
  - F-5 (C-5, MINOR): a sentence of a row read another way than its numbers
  - MEMBER-1 (C-7, MINOR): the class of F-3, in a split: `L` and `M` count the rows of the whole terminal
  - MEMBER-2 (C-7, C-10, MAJOR): the class of F-2: rows that read what the piece writes, in no list of neighbours
  - MEMBER-3 (C-1, C-11, MINOR): a word of a criterion without a mutant (the grader's line under C-11, not numbered)
- **Classes:** (1) a top counted by a rule the pane of that frame does not draw from (F-1); (2) a green the criterion names with no run at the head (F-2, F-7); (3) a criterion written wider than the piece — a fault of T-Lisp (F-3, F-6); (4) a sentence of a record or of a row that names or says another thing than its numbers (F-4, F-5); (5) a word of a criterion without a mutant (F-8).
- **Fix:** by class. (1) `followTheCursor` hands the rule `foldsDrawnOf`: the folds of the frame in one window, none in a split; the row with a fold under wrap, in one window and in a split (the first row of the pane read in the frame). (2) The twenty nearest files ran alone (M-13); the six of F-7 (`GRADE/912/more.txt`) and the twenty run again under the evidence of round 2 (`round-2-near.log`, `round-2-more.log`). (3) The spec: one point under "Out of this piece" for `L` and `M` with the bar and in a split, and C-7 narrowed to a frame of one window without the bar and without a prompt (a commit of its own). (4) M-14 corrects M-12; the comment of the row says that the gutter numbers the lines from 1; the row of `H`, `L` and `M` says what frame it reads. (5) `mutants-list.ts`: T11 (the top applied at every key) and T12 (every fold of the model); each killed by hand under a clean tree before the walk (`read-walk.ts r1hand`: 2 of 2 killed, the file at HEAD after each). The code and the rows: `347eaa836`, "fix(editor): the rule that holds the top reads the folds the focused pane draws; two rows: a fold under wrap, and the top written only on a change". The file of the piece at that head: **13 pass, 0 fail** (`rows-branch-r2-5.log`, 07:33); the thirteen rows red on the copy of main `9ef7ce59f`: **0 pass, 13 fail** (`red-on-main-4.log`, 07:34: the row of the fold at the top 0 and the first row of the pane "8 │" for "9 │" — the page moved; the row of the guard at the top 0 where it asks 8).
- **Tokens (bytes / 4):** prompt 9312, spec 3453, verdict 1726, coach 1487 (its prompt 6237).

## Round 2 — 2026-12-27

- **Head:** `4138b574a`, "docs(specs): the record — M-16, the evidence of the live half of round 2 at the head, and one row of another piece red by chance on both trees". **Grader:** glm-5.4[1m].
- **Verdict:** the rows carried: F-1 closed; F-2 NOT closed (its finding 1); F-3, F-4, F-5, F-6, F-7 and F-8 closed. C-1 to C-6 MET; C-7 NOT MET (findings 1 and 2); C-8 MET; C-9 MET; C-10 MET (finding 3 minor); C-11 NOT MET (finding 4). `GRADE: 7/10` (`GRADE/912/round-2/grade.md`, 07:47 to 07:52; the load 115 falling to 16).
- **Coach:** glm-5.4[1m], read-only (`GRADE/912/round-2/COACH.md`, 07:53 to 07:56). One line by finding, and three members the grader had not reported:
  - F-1 (C-7, MAJOR): a green a criterion names, with no run at the head
  - F-2 (C-7, MINOR): a row that cannot fail for what it names
  - F-3 (C-10, MINOR): a log the record names that names no head and no exit
  - F-4 (C-11, MAJOR): a run of the end not made at the head
  - MEMBER-1 (C-7, MAJOR): a green a criterion names, with no run at the head
  - MEMBER-2 (C-8, MINOR): a row that cannot fail for what it names
  - MEMBER-3 (C-10, MINOR): a log the record names that names no head
- **Classes:** (1) a green a criterion names with no run at the head (finding 1, MEMBER-1: the class of F-2 and F-7); (2) a row that cannot fail for what it names (finding 2, MEMBER-2); (3) a log the record names that names no head and no exit (finding 3, MEMBER-3); (4) a run of the end not made at the head (finding 4).
- **Fix:** by class. (1) The nine files ran alone: two red by what they received — seven pins of the stale top in the rows of #690, moved to the top the screen draws from (M-17); the class closed by the search of the primitive: twenty files, each alone at the head (M-17). (2) The row of a switch of window reads a top only the pane kept, the lower pane its own, and a mutant T13 stands for it; the two pins of other pieces find the top as drawn from the first line. (3) M-18 names the three typechecks with their heads and their exits; the file alone at the head is read in `round-2-unit.log` (its first line names the head). (4) The walk of the mutants (M-20) and the chain of the end (the Evidence) ran on `66f31b669`. The rows: `66f31b669`, "test(editor): three pins that could not fail for what they name are made exact, and seven pins of the rows of the heading picker move to the top the screen draws from". The three files whose pins were made exact, each alone at that head: 13, 13 and 49 pass, 0 fail (`round-3-rows-*.log`).
- **Tokens (bytes / 4):** prompt 14881, spec 3769, verdict 1689, coach 1466 (its prompt 6517).

## Round 3 — 2026-12-27

- **Head:** `b8705e320`, "docs(specs): RECORD — round 2 (grade 7: four findings and three members, their classes and the fix), the rows F-9 to F-15, the Status of F-1 to F-8, M-17 to M-20, and the Evidence". **Grader:** glm-5.4[1m].
- **Verdict:** the rows carried: F-2, F-9, F-10, F-11, F-12, F-13, F-14 and F-15 — closed. Every criterion C-1 to C-11 MET. One finding, MINOR, of the papers (two sentences of the record: M-21). `GRADE: 9/10` (`GRADE/912/round-3/grade.md`, 11:29 to 11:34).
- **Coach:** none (a round at the bar has none).
- **Classes:** none of the code; one of the papers: a sentence that skips what a run received before a pin was corrected, and a head named for a round that was not its own.
- **Fix:** M-21 corrects both sentences; nothing changes in the code or in the rows. The evidence of the live half of the round is under `GRADE/912/round-3/SUMMARY.md`: the seven files of rows of the piece alone at the head (`round-3-unit.log`: 13, 13, 58, 49, 13, 13 and 21 pass), the file under a long folder (`round-3-long.log`: 13 pass), the thirteen rows red on the copy of main (`round-3-red-on-main.log`: 0 pass, 13 fail), the measure made again at the head (`round-3-measure-on-branch.log`), and the runs of the end (the Evidence).
- **Tokens (bytes / 4):** prompt 28200, spec 4078, verdict 931, coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

All the runs below were made on `66f31b669` (the code of `347eaa836`), the head that goes to round 3.

- **Full unit suite:** 10,934 tests across 535 files in 55 min: **10,886 pass, 37 fail, 10 skip, 1 todo**; `# exit 1`. The first line of the log names the head and the tree (`66f31b669 on 01:58:24 UTC`). **Compared by name** with the baseline of `f87d1ea52` (the nearest ancestor of main with one): **24 AS ON MAIN, 13 NEW by name, 8 GONE** (`main-baseline: 24 as on main, 13 new, 8 gone`). The thirteen NEW are in ten files (`GRADE/912/landing/c1-red-names.tsv`): their runs alone are in the next paragraph. Log: `GRADE/912/landing/c1-chain-suite.log`, `c1-compare-f87d1ea5.log`.
- **The thirteen names NEW, each file alone.** On the branch (`c1-new-on-branch.log`, 11:03 to 11:15, on `66f31b669`;
  the first line of the log names the tree of the run): **10 of 10 files exit 0** — `at-point-popup-client-807` 9,
  `definition-source-426-real` 2, `hscroll-497-client` 24, `key-names-448` 14, `markdown-tags-840` 52,
  `reconnect-tui` 19, `repl-completion-client-839` 10, `socket-holders` 26, `tlisp-reference-469` 30,
  `vim-dispatch` 24 — 0 fail. On the clone of main `9ef7ce59f` (`c1-new-on-main.log`, 11:15 to 11:25; its first line
  names the tree of the run): 9 of 10 files exit 0; `at-point-popup-client-807`: 8 pass, 1 fail (its row `the count is
  the last row of the popup … never the row selected`, by what it received, in 1.5 s). **So no failure of the suite is
  the piece's:** every name NEW is green alone on the branch, and the twenty-four AS ON MAIN are the failures the
  baseline of `f87d1ea52` names (among them eight of `#210 confirmation/mediate`, three of `CHORE-44`, two of `#428`).
  The eight GONE are on main and not on the branch (among them five of `#497`, one of `#681`).
- **Sweep:** **72 passed, 1 failed** (422.35 s); the failure is eval-47-tabs-viewport-misc.yaml (7.21 s): the step of #344, the failure the chains before name. Log: `GRADE/912/landing/c1-chain-sweep.log`.
- **Mutations:** **18 of 18 killed** (the walk `w2`, M-20). Log: `GRADE/912/logs/walk-w2-<id>.log`, read by `read-walk.ts w2`.
- **Typechecks:** under the take: `typecheck:src` exit 0, `typecheck:test` exit 0, `typecheck` exit 0 (at 11:00:57, 11:01:17 and 11:01:51). Logs: `GRADE/912/landing/c1-chain-typecheck-*.log`.
- **The chain:** ONE take, from 09:58:24 to 11:01:53; suite start 09:58:24; suite exit 1 at 10:53:48; sweep start 10:53:48; sweep exit 1 at 11:00:51; the compare by name start 11:01:53; the compare exit 1 at 11:01:53. Log: `GRADE/912/landing/c1-chain.log`.
- **The rebase and the lighter set (M-22):** main moved to `e936bf670` after the runs above; the delta shares no file with the piece. On the rebased head `ae515f1ba`: the thirteen files of rows of the piece and of the delta, and the forty that read what the piece changes, each ALONE: every one green but rows red BY TIME (`languages`, `SPEC-423 F2-3`), which are red by time on a copy of the new main too; the three typechecks exit 0 (`lighter-typechecks.txt`). NOT the whole suite again: the decision of the lead of 2026-12-18 for a delta that does not touch the piece, as the order of this tab gives it. The sweep ONCE on the rebased head `cf505faeb` (under one take, 13:17 to 13:25; `GRADE/912/landing/s3-sweep.log`): **72 passed, 1 failed** (489 s) — `eval-47-tabs-viewport-misc.yaml`, the step of #344, as on main. Logs: `GRADE/912/logs/lighter-*.log`.
- **Landing:** by the tab, on main `e936bf670` rebased: the head that lands is named in the comment on the issue.
