# RECORD-497 — the record of the run of the side-to-side scrolling of Neovim (#497)

The history of the rounds of `SPEC-497-horizontal-scroll.md`. One line is added after each round; nothing
that is written is reworded. A correction is a new line that says what it corrects. This file is never read
whole in a round: a round reads the spec, the section of the round before, and the table of findings.
Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. No round has run.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|

## Measured before round 1

The numbers are from logs under `scratch-hscroll/` and from `HSCROLL-HANDOFF.md` (neither committed); each
line names its head. The work of the sessions is in the handoff, section by section: what is here is what a
round needs to judge the spec.

- **M1, steps 1 and 2 (the reference and the measure), on `main` `9a2ec15e`.** The help of Neovim 0.11.2 read
  by probes (`scroll.txt`, `motion.txt`, `options.txt`), quoted in the handoff ("Step 1"). The census of tmax
  before the change: 4 keys of the set bound with another meaning, 9 unbound; no follow of the cursor (`l`
  never moved the window); the marks `...`, `«`, `»` drawn in every buffer; `viewport-left-get`/`-set` there
  ("Step 2"; the spec, the census).
- **M2, steps 3 and 4 (the comparison tool and the table), `f0364985`.** `test/fixtures/hscroll-497/compare.ts`
  feeds one case to Neovim (`--headless -u NONE`, `redraw!`, `screenstring`) and to the real client of tmax
  in a pseudo-terminal, and prints both answers. The first table had 52 rows, then 56, every answer
  Neovim's. The smoke table of 6 cases: 1 MATCH, 5 FAIL, each the red that was expected
  (`scratch-hscroll/compare-smoke.out`).
- **M3, step 5 (the rows, seen red first), on the source of `main`, 2026-12-16 00:20.** 56 rows.
  `hscroll-497-render`: 48 red, 8 green, 0.7 s. `hscroll-497-table`: 36 rows red, 3 green, 17 skipped with
  their reason, 20 s. `hscroll-497-client`: 6 red, 30 s. The green ones are the pins (a short line at the
  first column; wrapped lines at the first column; `pastend-ze-short`). Committed at `b3ffdcb4`.
- **M4, step 6 (the least change), on `f1b66f1e`, 03:25 to 03:40.** The three files: the renderer 53 pass and
  3 fail (the rows with a tab); the editor 56 pass and 3 skipped; the real client 8 pass (`z<Right>` and
  `z<Left>` with the real arrow keys). The 77 files that can see the change (`set-1.txt` to `set-6.txt`), one
  at a time: all pass but 3 rows in 2 files, `chore44-baseline-inventory` (2 rows) and `helpful-rich-help`
  (1 row), which fail on `f0364985` too, measured in a temporary worktree (`base-chore44-baseline-inventory.out`,
  `base-helpful-rich-help.out`). `typecheck:src` exit 0, `typecheck:test` exit 0. NOT run on the branch:
  `typecheck` plain, `typecheck:tmax-use`, the full unit suite, the sweep.
- **M5, the trial of the tab, 2026-12-16 03:46 to 03:49 (the times of the files), on `f1b66f1e` and with the
  trial applied.** The trial
  (`scratch-hscroll/tab-trial.patch`: 2 files, 36 lines added, 7 removed; a tab counts to the next multiple of
  8 in the scroll's module). The three rows with a tab through the real client, against Neovim in the same run
  (`tab-compare.ts`): before, 0 of 3 MATCH (`tab-zl` tmax L1 C4 against Neovim L1 C7; `tab-zs` L9 C1 against
  L12 C4; `tab-g$` last cell `5` against `3`); with the trial, 3 of 3 MATCH. The renderer file with the trial:
  55 pass, 1 fail (the 1 is `tab-g$`; the diff of that run was not kept, and its cause was not read).
  What the trial does to a row that is NOT scrolled (`tab-frame.ts`, `tab-frame.out`, a real
  frame, 24 columns): the row was `col1\tcol2\tcol3…` and is `col1    col2    col3`; the span of `col2`
  painted `col2` (cells 9 to 12) and paints `   c` now. So the three rows pass only by a change of the renderer
  outside the scroll: OUT, by the lead's rule of 00:57 (the spec, Q-3). The trial was taken back; the tree is
  `f1b66f1e` again after it (`git status`: only `scratch-hscroll/`).
- **M6, the 23 rows and the whole rows, on `b70699d7`, 03:53 to 04:01, load 25 to 36.** Neovim answered the
  23 new rows (`gen-table-2.out`); the 56 old rows have the same case and the same four answers as before
  (`diff-tables.ts`: 56 common rows, 0 that differ, the order kept). On this tree, each file alone: the renderer
  76 pass, 3 skip (`new-rows-render.out`); the editor 79 pass, 3 skip, 54 s (`new-rows-table.out`); the real
  client 9 pass, 33 s (`new-rows-client.out`). Seen red on the source before the change: the three files with
  the new table, in a temporary worktree at `b3ffdcb4` whose `src/` is that commit's (`red-first-*.out`,
  counted by `red-first-summary.ts`): the renderer 23 of 23 red (8 pass, 3 skip, 68 fail); the editor 23 of 23
  red (6 pass, 3 skip, 73 fail); the real client red on the one new row it runs (0 pass, 9 fail). Two
  mutations of the two rules only whole rows show (`mutate-rows.ts`): a `<` on a line past the first visible
  column with the marks on, killed by `rows-marks-on-short-line-below`; one `<` instead of two on a wide
  character at the first visible column, killed by `rows-marks-on-wide-char-first-column`. `typecheck:test`
  exit 0 (`tc-test-2.out`).
- **M7, what is not done on `b70699d7`.** C-10 (the old marks): nothing built, no row; waits for Q-1. C-11:
  `docs/tmax/tlisp.info` holds none of the nine names (`rg -c 'sidescroll-set|edge-marks-set'` answers
  nothing in `tlisp.info` and in `tmax.info`): the `.info` was not built again after the entries were
  written; it is built after the entries change for Q-1. The editor file was run once more at 04:09, after
  two edits of a comment in it (the header and the constant `TAB_ROWS_IN_SCOPE`): 79 pass, 3 skip, 62 s, on
  the tree of `b70699d7` with the two spec files not yet committed (`new-rows-table-2.out`). The mutations
  of the piece (the run is ONCE, at the first 9), the full unit suite, the sweep, `typecheck` plain: not run.

- **M8, the branch on `main` `82a6f857`, 13:19.** `git fetch` and a rebase without a conflict: the seven
  commits of the branch on the six of `main` (RFC-057: scripts, the check of a commit, CI, docs and tests;
  nothing under `src/`). The shas before the rebase (`f0364985`, `b3ffdcb4`, `f1b66f1e`, `b70699d7`,
  `c854922d`, `281ceb1e`, `ce2573ce`) are those of the lines above; after it they are `3cace82b`,
  `04f55b1f`, `cdb0fb2a`, `b922024c`, `a3d0e8ff`, `174b4105`, `ba4680b0`.
- **M9, what Neovim does with the marks on (`scratch-hscroll/probe6.out`, 13:20).** It draws the `>` OVER
  the text and lets the cursor stand on that cell: `g$` gives column 20, `17l` gives L1 with the cursor on
  column 20, `ze` L6 column 20, `zs` L25 column 1, `gm` column 11 — the same first visible columns and
  columns of the cursor as with the marks off. So the dots of C-10 change how a row that is not scrolled is
  drawn, and nothing in the scroll.
- **M10, C-10 built (`3fbdb1bc`), 13:22 to 13:28, load 6.** The table has 88 rows: Neovim answered the 9 of
  the marks (`gen-table-3.out`), the 79 old rows are identical (`diff-tables.ts`). A case can name cells that
  are a decision of the user (`tmaxCells`): the answer tmax must give is Neovim's with these cells
  (`expectedOf`). Seen red first with the dots not built (the source of `cdb0fb2a` in place of the change, a
  copy of the change kept beside): the renderer 5 of 5 red and the 4 pins green (80 pass, 3 skip, 5 fail,
  `dots-red-render.out`); the editor the same (83, 3, 5, `dots-red-table.out`); the real client red on its
  one new row (9 pass, 1 fail, `dots-red-client.out`). The pins take their red from four mutations
  (`mutate-dots.out`): the dots with the marks off, 11 rows red; the dots when the line ends before the right
  edge or fills it exactly, 2; the old `...` without the `>`, 7; `edge-marks-set nil` leaving the marks on,
  1 (in the editor). Green on `3fbdb1bc`, each file alone (`c10-green-*.out`): the renderer 85 pass, 3 skip;
  the editor 88 pass, 3 skip, 22 s; the real client 10 pass, 17 s. `typecheck:src` and `typecheck:test` exit
  0 (`tc-src-c10.out`, `tc-test-c10.out`).
- **M11, the manual and its `.info` (`3fbdb1bc`).** The entry of `edge-marks-set` says what the setting
  draws. `tlisp.info` is built again with `makeinfo --no-split tlisp.texinfo -o tlisp.info`: one file, 6512
  lines; the nine names are in it (none was in the file of `main`); the diff outside the entries is the
  name of the file in its headers (the file of `main` says `built.info`) and the places of the nodes
  (`git diff --stat`: 117 lines added, 58 removed). The command of `docs/tmax/Makefile` on `main` has no
  `--no-split`: run as it is, it writes `tlisp.info` of 79 lines and `tlisp.info-1` and `tlisp.info-2`
  (seen and removed); the Makefile of the manuals tab has the flag and is not on `main`.
- **M12, two slips of this session, told.** A first mutant of "the dots with the marks off" changed nothing
  (the flag of the dots was passed only with the marks on): the redundancy was in the code and is gone, and
  the mutant is real now. A time was written in the message of a commit without reading a clock: corrected
  before any other commit stood on it (`3fbdb1bc` is the corrected one).
- **Correction of M7.** C-11 is met on `3fbdb1bc` (M11). C-10 is built and has its rows (M10). Still not
  run on the branch: `typecheck` plain, the full unit suite, the sweep, the mutation run of the piece.

- **M13, the two settings refuse what Neovim refuses (C-8), 13:37 to 13:41.** Asked of Neovim
  (`GRADE/497/neovim-settings-probe.out`): `set sidescroll=-1` and `set sidescrolloff=-3` answer E487 "Argument
  must be positive"; `set sidescroll=2.5`, `set sidescrolloff=2.9` and a word answer E521 "Number required after
  ="; the setting keeps its value. tmax refused the negative number and took the fraction (2.5 became 2). Four
  rows were written in the editor file: seen red first (`settings-red-table.log`: 90 pass, 3 skip, 2 fail — the
  two of the fraction; the two of the negative number hold by nature). The change: the setter refuses what is
  not a whole number of 0 or more. Green (`settings-green-table.log`: 92 pass, 3 skip, 80 s under the load of
  another tab). The pins take their red from a mutation, the refusal of a negative number removed: the two rows
  red (`mutate-settings.out`). The manual says it in the two entries; `tlisp.info` is built again.
  `typecheck:src` and `typecheck:test` exit 0.

- **M14, the two answers of the lead (13:56).** Q-5 confirmed: the dots on the rows that are not scrolled
  only. `docs/tmax/Makefile` is not changed in this piece (piece 5 of the manuals lands `--no-split`): every
  `.info` of this branch was built BY HAND, `makeinfo --no-split tlisp.texinfo -o tlisp.info` in `docs/tmax/`
  (M11, M13); when that line is on `main`, the branch is rebased and the `.info` is built once more with the
  Makefile before the landing.

## Round 1 — begun 2026-12-16, after 13:30

Round 1 runs on `3fbdb1bc` with the spec of that head. The evidence of the live half is made by the tab
behind its guard (a private socket, a private temp folder, a private home) and given to the grader as logs.

Round 1 waits for the answer of the user to Q-1 (the lead, 03:50 on 2026-12-16): until it comes nothing
changes about the marks, and C-10 has no row.

## Evidence (written once, at the end)

Empty until the chain of the end runs on the head that lands.
