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
- **M-9 The neighbours — not yet run when round 1 began.** The files of rows that read the top of
  the viewport are 64 (`rg -l 'viewport-top-get\|viewportTop\|getVisibleViewportTop\|getWrappedViewportTop'
  test/unit --glob '*.test.ts'`): a list of more than twenty test files is heavy (rules/machine.md
  1) and goes through one take of the lock. Their runs and what they said are written under the
  round that follows them.
- **M-10 The diff of the piece against main `9ef7ce59f`** (`git diff --numstat 9ef7ce59f..cb8b99542`):
  six files — `src/editor/editor.ts` (+23 −4), `src/frontend/render/horizontal-scroll.ts` (+22),
  `test/unit/viewport-follow-912.test.ts` (new), and the three files of rows of M-4: `wire-window-449.test.ts`
  (+15 −10), `capture-size-411.test.ts` (+9 −6), `markdown-datatable-851.test.ts` (+8 −3). No file of T-Lisp.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

(not yet: the rounds are to come)
