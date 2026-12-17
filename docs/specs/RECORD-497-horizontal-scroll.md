# RECORD-497 — the record of the run of the side-to-side scrolling of Neovim (#497)

The history of the rounds of `SPEC-497-horizontal-scroll.md`. One line is added after each round; nothing
that is written is reworded. A correction is a new line that says what it corrects. This file is never read
whole in a round: a round reads the spec, the section of the round before, and the table of findings.
Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-8 | HIGH | The source of the head (`909a62e5`, from `8cb4d526`) does NOT refuse a negative number: the setters hold the MUTATION of the settings (`if (!Number.isInteger(value))`), because the script of that mutation ended with `process.exit` inside its `try`, so its `finally` never put the source back, and the commit was made from that file. The four rows of the settings are red on the head. The manual says a refusal the code has not. | fixed `5f3af17e`; closed round 2 (none is named again) |
| F-2 | 1 | C-5 | MEDIUM | The criterion says `ze` "does not scroll when the cursor is on the screen"; the code and Neovim's row `ze-scrolled-cursor-on-screen` (`5zlze`: from 5 to 0 with the cursor on screen) say the opposite. The name of the row says it too. | fixed `5f3af17e` (the docstring) and in the spec; closed round 2 (none is named again) |
| F-3 | 1 | the design 6 | MEDIUM | The renderer reads the marks from `state.activeMinorModes`, the modes of the FOCUSED buffer, for every pane (`buffer-lines.ts:1388`): a pane that shows a buffer without the mode draws the marks of the focused buffer. `windowWrapActive` derives wrap for each pane from its own buffer. No row reaches it: the rows have one window. | fixed `5f3af17e` (the code and two rows); closed round 2 (none is named again) |
| F-4 | 1 | C-1, C-2, C-3 | LOW | The evidence of the live half (`rows-r1.log`) holds 75 files and NONE of the three files of the piece: `files.txt` was made from the list of the first session, before they existed. No log under `GRADE/497` with a line of head records a run of the renderer and of the client file; the only green of the editor file (`settings-green-table.log`) was written before the commit it claims. | closed in the scripts of the evidence (`GRADE/497/files-of.ts`); closed round 2 (none is named again) |
| F-5 | 1 | C-3 | LOW | The Evidence of C-3 says 9 rows and lists nine; the file of the real client runs ten (`dots-g$` was added). | fixed in the spec; closed round 2 (none is named again) |
| F-6 | 1 | the design 1 | LOW | "When there is no room on both sides, the cursor goes to the middle": the branch `offRight >= offLeft` of `followLeft` (`horizontal-scroll.ts:99`) is reached by no row of the table (the cases set a margin of 1 or 2 only). | fixed `5f3af17e` (five rows); closed round 2 (none is named again) |
| F-7 | 2 | C-11 | MEDIUM | C-11 says the manual has an entry for each of the mode and its three names. It has one entry, `edge-marks-set`: `global-edge-marks-mode` is in neither the manual nor the built info (`rg -c` answers nothing in both), and `edge-marks-mode` has no entry of its own. | fixed `610c779a` (two entries of the manual and the .info); closed round 3 (none is named again) |
| F-8 | 2 | C-10 | LOW | No row proves "a wide character that does not fit before them leaves its cell blank": in `dots-wide` the wide characters end at cell 10 and fit before the dots at 11 to 13; no case places a wide character at cell 11 of 13. | fixed `610c779a` (two rows); closed round 3 (none is named again) |
| F-9 | 2 | C-5 | LOW | The sentence of C-5 says "less the margin" where the code and Neovim ADD it (`normal.c:2900`: `if (col + siso < n) col = 0; else col = col + siso - n + 1`). No row stands at the boundary (the cursor's character ending at cell 18 or 19 of 20 with a margin of 2). The class of finding 2 of round 1, on the same sentence: the sentence proposed by the coach was taken without reading its sign against the code. | fixed in the spec and `610c779a` (three rows, the docstring); closed round 3 (none is named again) |
| F-10 | 2 | C-7 | LOW | `g$` with a count in Neovim goes down count − 1 lines first (`normal.c:5334`); tmax consumes the count and drops it. No row has a count on a `g` key but `gM`. | fixed `610c779a` (the code and five rows); closed round 3 (none is named again) |
| F-11 | 2 | C-4 | LOW | In a window that is not the only one, the editor asks the calculation with the width of the WHOLE terminal (`editor.ts:2903`, and `window-text-width`, `viewport-left-set`) while the renderer asks it with the width of the pane (`buffer-lines.ts:1367`): read in the code, in a side-by-side split each key makes the text slide under the cursor. No row reaches it; "Out of this piece" does not say it. | fixed `610c779a` (the code and one row); closed round 3 (none is named again) |
| F-12 | 2 | C-8 | LOW | No row proves that the renderer reads the two settings: the renderer file builds every state with a config that has neither, and in the editor file the ask of the renderer changes nothing. A renderer with the step 1 and the margin 0 would pass every row. | fixed `610c779a` (the config of the renderer's state and eleven rows); closed round 3 (none is named again) |
| F-13 | 2 | — | LOW | Two places of the spec keep the text of an earlier state beside the new one: the line of status has a stray line ("the user to Q-1 (the old marks). Not pushed."), and rule 7 of the design tells what the rows drew before the change beside what they draw now. | fixed in the spec; closed round 3 (none is named again) |
| F-14 | 3 | C-6 | MEDIUM | The key `0` (`normal.tlisp:177`: `(progn (line-first-column) (viewport-left-set 0))`) puts the cursor on the first column BEFORE it calls the primitive, and the primitive moves the cursor since the change: with `sidescrolloff` 2 and a scrolled view, `0` ends on the third character where Neovim ends on the first. No row runs `0`, nor any key outside the key set with a margin set. The primitive itself matches `set_leftcol`; the caller is what Neovim does not route through it. | fixed `1a91fe49` (the binding and four rows); closed round 4 (none is named again) |
| F-15 | 3 | C-7 | LOW | `g$` with a count in a buffer that wraps goes down count − 1 LOGICAL lines; Neovim takes another path with 'wrap' on (`normal.c:5329`, `nv_screego`): count − 1 SCREEN lines, then the end of that screen line. No row has a count with wrap on; C-7 does not say what a count does with wrap on. | fixed `1a91fe49` (the code and six rows); closed round 4 (none is named again) |
| F-16 | 3 | C-4 | LOW | Two sentences of `horizontal-scroll.ts` differ from what is: the header says "the table of 88 answers" (it has 103), and the docstring of `followLeft` says "more than half the window" where the code and Neovim say half the window OR MORE. The grader adds that no row of the table has the difference equal to half the window: the rows of the editor move the cursor key by key; the renderer's own describe reads `middle-step5-far` from the first column, where the difference IS half the window (to be seen in the mutation run). | fixed `1a91fe49` (two comments, one row at the boundary); closed round 4 (none is named again) |
| F-17 | 4 | C-1 | MEDIUM | C-1 says that every row but the three rows with a tab passes on the renderer; the fix of round 3 made the renderer file skip six more (`wrap-count2-g$`, `wrap-count3-g$`, `wrap-count99-g$`, `wrap-count3-g$-two-lines`, `wrap-count4-g$-two-lines`, `wrap-count99-g$-two-lines`), read by the place of the cursor alone. The limit is written in C-2 and under "Out of this piece", not in C-1, and its line of evidence ("every row passes … but the three rows with a tab") is false for those six rows. By its letter the criterion cannot be met: tmax wraps at word boundaries there, so the frame does not show the cells of Neovim. | fixed in the spec (C-1 and its evidence name the rows the renderer does not run); closed round 5 (none is named again) |
| F-18 | 4 | C-5 | LOW | `zL`/`zH` with a gutter do not follow the rule of Neovim, and no row can show it. Neovim (`normal.c`, `nv_zet`, the cases `L` and `H`) does `cap->count1 *= curwin->w_width_inner / 2`: half of the WHOLE window, the column of the line numbers counted. tmax takes half of the text width (`hscroll-half-width`, `motions.tlisp:153`), the window less the gutter. With the line numbers on and a gutter of 4 in a terminal of 80, tmax moves 38 cells and Neovim 40. `zs`, `ze` and `gm` use the text width on both sides; only these two keys differ. C-5 says "half the text width": the code meets that sentence, and the sentence is narrower than the decision ("half the window"). No row of the table runs Neovim with `set number`. | fixed `daba5bee` (the code follows Neovim; the tool gives Neovim its line numbers; 20 rows, the pane row, the client row); closed round 5 (none is named again) |
| F-19 | 4 | C-4 | LOW | "With wrap on the first visible column is 0 after every key" is true in the code (`horizontal-scroll.ts:139`) and no row proves it: every row with wrap on starts at the first column (the eleven rows answer 0), and none of their keys scrolls before the wrap is turned on. An implementation that keeps the column when the wrap is turned on passes every row. | fixed `daba5bee` (a door in the tool; six rows with the wrap on after a scroll, two with the wrap on from the first column, the third describe of the renderer file); closed round 5 (none is named again) |
| F-20 | 4 | C-8, the census | LOW | Numbers of an earlier state. C-8 says "eleven rows" of the second describe of the renderer file; it holds fourteen. The comment of `hscroll-497-render.test.ts:132` names the rows that are not red as "the five middle-* rows, noroom-1l": twelve with the six, and `noroom-cjk` and `noroom-wide` are missing. The census says it was read on `1a91fe49` and names the lines of an earlier file: `motions.tlisp:617` to `:630` are `:642` to `:655`, `:614` to `:616` are `:639` to `:641`, `:632` to `:646` are `:657` to `:671`; `jump-ops.ts:707` to `:739` are `:710` to `:743`, and `:682` is `:685`. | fixed in the spec, the comment of the renderer file and the census; three places of the spec made one text each; closed round 5 (none is named again) |
| F-21 | 4 | C-11 | LOW | Two sentences of the entries of the mode in the manual say more than the code (`tlisp.texinfo:6746` and `:6751`). `edge-marks-set` is called a Command and has no `(interactive)`: M-x keeps to the functions that have one (`execute-extended-command.tlisp:32`). The entry of `edge-marks-mode` says that a row of a buffer that does not wrap "ends in `..>` when the line goes on past the window": the dots are drawn on a row that is not scrolled only (`horizontal-scroll.ts:210`, the one branch `left <= 0`); the entry of `edge-marks-set` beside it says it right. | fixed `daba5bee` (three entries of the manual; tlisp.info built again); closed round 5 (none is named again) |
| F-22 | 4 | C-3 | LOW | A title claims more than its row tells apart: `hscroll-497-client.test.ts:28`, `["long-zh", "zl and zh with a count"]`. The keys of the row are `5zlzh`: `zl` carries the count and `zh` carries none. Through the real client no row gives `zh` a count; `3zh` and `10zh` run in the editor file only. | fixed `daba5bee` (the title of the row, C-3, the title of the describe of the editor file); closed round 5 (none is named again) |
| F-23 | 5 | C-7 | LOW | The sentence of C-7 says that `g$` goes to "the rightmost character on the screen, less the margin": wider than the code, and Neovim is on the side of the code. `g$` takes no margin off (`motions.tlisp`: the last cell of the screen line; Neovim `normal.c:5337`: `w_leftcol + w_width_inner - col_off - 1`); the margin comes only from the follow after the key. The row `sso2-g$` shows it: with `sidescrolloff` 2 in a window of 20, Neovim answers the last cell, character 19, not 17. The row proves the code; the sentence is wrong. | fixed in the spec (three sentences of C-7 say what the code and Neovim do); closed round 6 (none is named again) |
| F-24 | 5 | C-7 | LOW | `gM` with a count above 100 goes to half the line in the code, as in Neovim (`nv_g_cmd`, the case `M`: `count0 > 0 && count0 <= 100`, else `i / 2`), and no row reaches that branch: the rows are `long-gM`, `count3-gM` and `count90-gM`. A code that read 150 as 150 percent passes every row. | fixed `d062ff27` (four rows: `count150-gM`, `zero-then-gM`, `cjk-g$-cut`, `wrap-g0-row-2`); closed round 6 (none is named again) |
| F-25 | 5 | C-5 | LOW | "`ze` puts its END in the last column": no row has `ze` with the cursor on a wide character, where the end is one cell right of the start (the rows of `ze` all have a narrow one; `zs` has its row, `cjk-zs`). Neovim measures the end (`normal.c:2897`: `getvcol(..., NULL, NULL, &col)`). A `ze` that read the START of the character would answer the same on every row and pass. | fixed `d062ff27` (the rows `cjk-ze-odd-cell` and `wrap-cjk-g| F-25 | 5 | C-5 | LOW | "`ze` puts its END in the last column": no row has `ze` with the cursor on a wide character, where the end is one cell right of the start (the rows of `ze` all have a narrow one; `zs` has its row, `cjk-zs`). Neovim measures the end (`normal.c:2897`: `getvcol(..., NULL, NULL, &col)`). A `ze` that read the START of the character would answer the same on every row and pass. ); closed round 6 (none is named again) |
| F-26 | 5 | the census | LOW | The row "Where the first visible column is measured" ("3 callers, one width") holds the text of an earlier state: it says that the primitive `window-text-width` is in `jump-ops.ts` beside `textWidth` and takes the width of the focused pane from `focusedPaneWidth`. It is in `window-ops.ts` (RFC-052) and takes its width from `layoutCells()`. Two measures of one width stand behind the same key: `viewport-left-set` reads `focusedPaneWidth`, `ze` reads the other; and no row reads `window-text-width` in a side-by-side split (the split rows of the panes file are `zL`, `h` and the two of the marks). | fixed in the spec (the row of the census written again from the code) and `d062ff27` (the fifth row of the panes file; the docstring of `hscroll-half-width`); closed round 6 (none is named again) |
| F-27 | 6 | C-4, C-7 | MEDIUM | The keys read the width of the text from `window-text-width`, which built its gutter from the list of modes of the MODEL (`api/window-ops.ts`), and the follow after a key and `viewport-left-set` from the list IN FORCE (`getCurrentModeState`, merged with the global modes). The list of the model is written only when a workspace is restored. So in an editor started with a saved workspace, after `set nonu` the renderer draws no gutter and the follow measures the whole pane, while the keys still took four cells off — traced by hand by the grader on a line of 200 characters in 80 columns: `g$` on character 75 where Neovim puts 79, `gm` on 38 for 40. No row reached it: every row of the editor runs with a gutter of 4. Two sentences wider than the code: the census row ("the two measures are two codes that agree by reading") and the entry of `window-text-width` in the manual ("less its gutter, with the line numbers on or off"). | fixed `59d49c3b` (one calculation for the width of the text, asked with the modes in force; two rows without line numbers; the sixth row of the panes file); closed round 7 (none is named again) |
| F-28 | 6 | C-3 | LOW | The title of a row of the client file counts CODE UNITS and calls them characters (`row.case.lines[0]!.length`): `cjk-zl` is titled "a line of 48 characters" and its line has 24 wide characters. The table file counts `[...line].length`. | fixed `59d49c3b` (one function counts the characters for the three titles); closed round 7 (none is named again) |
| F-29 | 7 | C-4 | LOW | `getCursorScreenOffset` (`buffer-lines.ts`) asks the calculation with the width of the WHOLE terminal (`contentWidth`), where the renderer draws the focused pane of a split with the width of ITS text. After every key the column the editor holds is stable for both; in a frame drawn before any key after a change that is not a key (a resize, a command of the daemon) they part. Read by the grader and not run; measured by the tab: the cursor on character 60, the pane drawn from column 42 and the block on its cell 18, the cursor of the terminal computed as 60 (`GRADE/497/cursor-pane.log`, `r7-seventh-row-red.log`). No row read it: the third row of the panes file reads only after keys. | fixed `747582cc` (the calculation is asked with `focusedPaneWidth`; the seventh row of the panes file), AFTER the grade of round 7: not graded again |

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

## Round 1 — 2026-12-16

- **Head:** `909a62e5` (on `main` `82a6f857`). **Grader:** glm-5.4[1m], headless and read-only (13:59:05 to
  14:08:38). The evidence: `GRADE/497/rows-r1.log` (75 files of 75 pass, on `c44bfd34`: `909a62e5` changes
  docs only), `main-red-r1.log` (2 + 1 rows red on main too), `typecheck-r1.log` (the four projects, 0 errors).
- **Verdict:** C-1, C-2, C-3, C-4, C-6, C-7, C-9, C-10, C-11 MET; C-5 and C-8 NOT MET; C-12 and C-13 DEFERRED.
  `GRADE: 5/10`. Six findings (one HIGH, two MEDIUM, three LOW), `GRADE/497/round-1/grade.md`. What it attacked
  and found holding: the cells that are not Neovim's (`tmaxCells`) are only where the user decided; the pins;
  the rows of the table against the rules.
- **Read against the code by the tab before the coach:** F-1 is TRUE (`git show HEAD:src/editor/api/jump-ops.ts`
  holds `if (!Number.isInteger(value))`): the script of the mutation of the settings (`GRADE/497/mutate-settings.ts`)
  called `process.exit` inside its `try`, its `finally` never ran, the file kept the mutation, and the tab
  committed it (`8cb4d526`) without running the rows after the mutation; the one look of the tab after the
  script compared the NUMBER of changed lines, which is the same with and without the refusal.
- **Coach:** glm-5.4[1m], read only, with the answer of the grader (`GRADE/497/round-1/COACH.md`,
  14:09:45 to 14:15:00; its lines, one by finding):
  - F-1, C-8, HIGH, `jump-ops.ts:733`: of one rule the code says less than its rows and its manual; put the check
    back, one line. No other member: the clamp of `sidescrollOf` answers a config written another way, C-8 does not
    ask for it.
  - F-2, C-5, MEDIUM, `SPEC-497:122`: a sentence of the criterion narrower than the code and than Neovim; say what
    the code does. Members: the docstring of `scroll-cursor-end` (`motions.tlisp:208`), which told half.
  - F-3, the design 6, MEDIUM, `buffer-lines.ts:1388`: a property of the display read once from the focused buffer
    and drawn in a pane that shows another buffer. The coach recommended naming the limit and leaving the code
    (it crosses the wire). Members: the comment at `:778`, the comment of the renderer file.
  - F-4, C-1 to C-3, LOW: evidence of another source than the committed one — a log with no head line, written
    before the commit it stands for, or a list that leaves out the files of the piece. Members: three logs without
    a head line (`settings-red-table.log`, `typecheck-src-r1.log`, `typecheck-test-r1.log`), `mutate-settings.out`.
  - F-5, C-3, LOW: a number in the spec that the file left behind. Members: the counts in the Evidence of C-1 and
    C-2, and the count of the table in the introduction.
  - F-6, the design 1, LOW: a rule that states what Neovim does where no case asked Neovim; one case, Neovim
    answers. The coach corrected the grader on one statement: the branch IS reached by the rows that bring the
    cursor back left (`left-margin2`, `left-step1-margin2`); what no case had is "no room on both sides".
- **Classes:** (1) a script that changes a file for a measure and does not put it back on every exit (F-1);
  (2) a sentence wider or narrower than the code, in a criterion and in a docstring (F-2); (3) a property of the
  display read from the focused buffer for every pane (F-3); (4) evidence of another source than the committed
  one (F-4); (5) a number in the spec that a file left behind (F-5); (6) a rule of the design that no case asked
  of Neovim (F-6).
- **Fix:** `5f3af17e` (the code, the rows and one file of another issue) and the commit of the spec that follows it.
  By class: (1) the line back; the script of the mutation puts its file back before anything else and compares
  it (`mutate-settings-r2.out`: the two negative rows red, "as it was"); (2) the sentence of C-5 and the
  docstring; (3) ONE DEPARTURE from the coach: the code is changed, not only the spec — the marks of each pane
  travel beside its wrap (`windowEdgeMarks`: the contract, `computeWindowEdgeMarks`, the wire record, the two
  ends of the serialization, `windowEdgeMarksActive`), and two rows prove it (`hscroll-497-panes.test.ts`:
  seen red before the fix, `GRADE/497/panes-red.log`, green after), because the audit of #334 asks it of every
  pane and a row can prove it; (4) the list of the files is MADE FROM THE CODE now (`GRADE/497/files-of.ts`: 105
  files; the first list had 77 and missed 27), the three files of the piece are in it, and the logs without a
  head line are named here: `settings-red-table.log` (13:38) is the red first on the tree before `8cb4d526`;
  `typecheck-src-r1.log` and `typecheck-test-r1.log` (13:40, empty) are not the evidence; `typecheck-r1.log`
  (13:58, the four projects, 0 errors, on `c44bfd34`) is; (5) the numbers that are not the claim are gone from
  the spec; (6) five cases answered by Neovim (`GRADE/497/gen-table-r1fix.out`): `noroom-cjk` L0 C3,
  `noroom-l-move` L13 C11, `noroom-1l` L0 C5, `noroom-wide` L0 C11, `noroom-left` L2 C11 — the middle; the code
  already held the rule.
- **A regression the fix found on the way, in a file of no list:** `test/unit/visual-line-mode.test.ts` had 3
  rows red on the piece and whole on `main` `82a6f857` (`GRADE/497/main-visual-line-mode.log`: 22 pass). The
  three took the old unconditional `...` for their proof that a pane clips. Each keeps its title and proves it
  by what was decided (nothing with the marks off, `..` and `>` with them on); one row added. 23 pass.
- **Tokens (bytes / 4):** prompt 2143, spec 7002 (as the round read it: 27178 bytes before the lines of 13:56), verdict 1219, coach 4440.


## Round 2 — 2026-12-16

- **Head:** `b4255269` (the fix `5f3af17e`, the spec and the record). **Grader:** glm-5.4[1m], headless and
  read-only (14:38:06 to 14:45:55). The evidence: `GRADE/497/rows-r2.log` (103 files of 103 pass, the four files
  of the piece among them; the list made from the code), `main-red-r2.log` (2 + 1 rows red on main too),
  `typecheck-r2.log` (the four projects, 0 errors).
- **Verdict:** C-1 to C-10 MET; C-11 NOT MET; C-12 and C-13 DEFERRED. `GRADE: 7/10`. Seven findings (one
  MEDIUM, six LOW), `GRADE/497/round-2/grade.md`. The six findings of round 1 are closed by this verdict: none is
  named again. What it attacked and found holding: the refusal of the settings; the marks of each pane; the five
  rows of "no room on both sides".
- **Coach:** glm-5.4[1m], read only (`GRADE/497/round-2/COACH.md`, 14:47:00 to 14:51:26; its lines, one by
  finding):
  - F-7, C-11, MEDIUM: a name the piece registers that the manual does not describe, hidden by a count in the
    evidence that does not count it; two entries in the manual.
  - F-8, C-10, LOW: a door of a rule that no case opens while a comment says a case does; one case.
  - F-9, C-5, LOW: a sentence of a criterion that differs from the code and from Neovim, with no row where the two
    readings differ — the class of finding 2 of round 1; the sentence AND two rows at the boundary this time.
    Member: the docstring of `scroll-cursor-end`.
  - F-10, C-7, LOW: a key bound with the meaning of Neovim whose count is read and not used; the code follows
    Neovim and one row holds it. Members: `g0`, `g^`, `gm` (what Neovim does with a count on them was not
    read: measured by the tab — they stay on their line).
  - F-11, C-4, LOW: a width read from the whole terminal where the pane drawn has another one — the class of
    finding 3 of round 1; the coach recommended a sentence under "Out of this piece" and no code.
  - F-12, C-8, LOW: a test whose state leaves out the thing its rows are named for.
  - F-13, LOW: the text of an earlier state left in a file that was rewritten.
- **Classes:** three are back from round 1 — a sentence of a criterion that differs from the code (F-2 → F-9), a
  property read once from the whole where each pane has its own (F-3 → F-11), stale text or numbers (F-5 → F-13) —
  and four are new: a name without an entry in the manual (F-7), a door of a rule no case opens (F-8), a count
  read and dropped (F-10), a state that leaves out what its rows are named for (F-12).
- **Fix:** `610c779a` (the code, the rows, the manual) and the commit of the spec that follows it. By class:
  (F-7) two entries of the mode in the manual, `tlisp.info` built again, twelve names with an entry;
  (F-8) two rows of a wide character that leaves a blank cell under the dots — the coach's cell was off by one (in
  a window of 20 the ninth wide character ends on the odd last cell of the text, so it cannot fit there either);
  (F-9) the sentence read against the code this time, three rows at the boundary, the docstring;
  (F-10) `g$` goes down count − 1 lines, five rows (`3g$` and `99g$` land on the third line; `g0`, `g^`, `gm`
  stay on the first);
  (F-11) ONE DEPARTURE from the coach: the code is changed — `focusedPaneWidth` (the pane of the focused window as
  the renderer lays the panes out) is asked by the editor after a key and by the primitives; a row seen red before
  the fix (`GRADE/497/split-width-red.log`: the editor held 0 after `$`);
  (F-12) the settings of a row in the config of the renderer's state, and eleven rows that read the renderer alone
  from the first column: with the settings left out six are red (`mutate-render-settings.out`); the six others
  give the same column with the default settings and say so;
  (F-13) the status, the stray line, and the "before the change" of rule 7 (which was also doubled on two lines),
  and the row of C-4 was broken over two lines by the script of the round before: joined.
- **What the fix found on the way:** the comparison tool read the first and the last cell of the FIRST ROW of
  Neovim's screen where the answer of tmax reads the row of the cursor; no row had taken the cursor to another
  line. It reads the cursor's row now, and its answer carries the cursor's line (`cursorLine`), which the renderer
  test uses to put the cursor there. The table has 103 rows; the 93 old ones are identical.
- **Tokens (bytes / 4):** prompt 3850 (with the section of round 1: 1412), spec 7373 (as the round read it), verdict 1483, coach 2675.

## Round 3 — 2026-12-16

- **Head:** `2ca6c693` (the fix `610c779a`, the spec and the record). **Grader:** glm-5.4[1m], headless and
  read-only (15:18:44 to 15:25:52). The evidence: `GRADE/497/rows-r3.log` (103 files of 103 pass),
  `main-red-r3.log` (2 + 1 rows red on main too), `typecheck-r3.log` (the four projects, 0 errors).
- **Verdict:** C-1 to C-11 MET; C-12 and C-13 DEFERRED. `GRADE: 8/10`. Three findings (one MEDIUM, two LOW),
  `GRADE/497/round-3/grade.md`. The seven findings of round 2 are closed by this verdict: none is named again.
  What it attacked and found holding: the twelve names in `tlisp.info`; the two lists of the wrap modes; the five
  rows whose cells are not Neovim's; the three logs on the head.
- **Coach:** glm-5.4[1m], read only (`GRADE/497/round-3/COACH.md`, 15:26:50 to 15:35:19; its lines, one by
  finding):
  - F-14, C-6, MEDIUM: a key that puts the cursor where it must end and THEN asks `viewport-left-set`, a primitive
    whose contract is to move the cursor into the window; swap the two calls, write the rule where every caller
    reads the contract. Members: none (`zs` looks like one and is not: no state reaches its branch).
  - F-15, C-7, LOW: a rule with a count written for lines that do not wrap and applied where they wrap; Neovim's
    step (`nv_screengo`) in T-Lisp, and the criterion says both. Members: the docstring, the comment, the sentence
    of C-7. The coach asked to read three rows again before the code followed them: they answered as a blank row.
  - F-16, LOW, two classes: a number of an earlier state left in a comment (take the number out), and a sentence of
    a limit that differs from the code with no row where the two readings differ (the class of finding 2 of round
    1 and 3 of round 2): "half the window or more", and one row at the boundary (`20zl10h`).
  - The coach corrected the grader on the reach of F-14: rows with a margin and a key outside the key set exist
    (`sso2-l-move`, `left-*`, `noroom-*`); what no row ran is a key that WRITES the first visible column after a
    scroll with a margin set.
- **Classes:** back from the rounds before — a sentence that differs from the code with no row where the two
  readings differ (F-2, F-9 → F-16), the text of an earlier state (F-5, F-13 → F-16) — and two new: a caller that
  sets the cursor before a primitive whose contract is to move it (F-14); a rule with a count applied under wrap
  where Neovim takes another path (F-15).
- **Fix:** `1a91fe49` (the code, the rows, the tool) and the commit of the spec that follows it. (F-14) the binding
  of `0` asks the scroll first; the rule beside the contract; four rows, two seen red before the fix
  (`GRADE/497/r3-red-table.log`: with a margin, `0` ended on the third character). (F-15) `g$` with a count under
  wrap goes by Neovim's own step, read in `normal.c` (`nv_screengo`): six rows, five red before the fix. (F-16)
  the number is out of the header; "half the window or more"; the row at the boundary (`left-half-window`: Neovim
  answers the first column 0, the cursor at 11).
- **What the fix found on the way — three defects of the comparison tool, and a limit of the oracle:**
  1. A case file was named after the id of its row; an id with `$-` (`g$-two-lines`) makes a name that Vim
     mangles in `:edit`: Neovim opened a file that did not exist and answered about an EMPTY buffer (the three
     two-line rows answered a blank row at column 1 — what the coach had asked to read again). No earlier id has
     `$-`: no earlier row was touched.
  2. The guard added for the first defect (Neovim must show the case file) refused ten rows at once: on macOS
     `case-long-zl.txt` and `case-long-zL.txt` are one file. Each row wrote its content just before its run, so no
     answer was wrong. The names carry the row's number now, for the case file and for the answer file.
  3. The two cells of Neovim were read on screen row `line('.')` — the number of the BUFFER line: right only
     while the cursor is on the first screen row of its line. The tool reads the cursor's screen row
     (`winline()`); the 103 old rows answer the same.
  4. The limit: tmax wraps a long line at word boundaries, Neovim at fixed cells (the wrapper of tmax, from before
     this piece; the same function places the terminal's cursor in the client). So the six rows whose cursor
     leaves the first screen row of a wrapped line cannot equal Neovim's column on the screen or cells. What
     Neovim answers exactly is the PLACE of the cursor in the text: its answer carries the cursor's character
     (`cursorChar`), the editor file compares the line and the character for every row (two assertions by row),
     and the six rows are read by that place and the first visible column alone (`textOnly`); the renderer file
     skips them with that reason. Written in C-2 and under "Out of this piece".
- **A slip of the tab, told:** two edit scripts replaced several occurrences with `split(from).join(() => to)`;
  `join` takes a separator STRING, so the text "() => to" was written into two test files. The loader refused
  both; the two files were restored from the last commit and the edits made again through ONE helper
  (`scratch-hscroll/edit-lib.ts`: every occurrence replaced through a function, one at a time).
- **Tokens (bytes / 4):** prompt 3578 (with the section of round 2: 1139), spec 7856 (as the round read it), verdict 984, coach 2411.
- **After the round, told as it happened:** the first run of round 4 (16:04:57 to 16:14:08, on `9cff0a58`, with
  the evidence `GRADE/497/rows-r4.log`: 103 files of 103 pass, the typechecks 0 errors) ended with NO verdict: the
  session of the grader was refused by the usage limit of GLM (`API Error: Request rejected (429)`, in a `grade.md`
  of three lines; that file and its `.done`, `.log`, `.verifier` and `.launcher.log` were removed by their names
  before the second run). Round 4 was started again at 19:38:33 on the same head and the same prompt (sha
  `4f10671dd664`). The scores so far are 5, 7, 8; the cap is ten rounds.

## Round 4 — 2026-12-16

- **Head:** `9cff0a58` (the fix `1a91fe49`, the spec and the record). **Grader:** glm-5.4[1m], headless and
  read-only (19:38:33 to 19:58:25). The grader was told the head `9cff0a58`; during its run the record gained one
  block (`4330d046`: the lines "After the round" of round 3, docs only). The evidence:
  `GRADE/497/rows-r4.log` (103 files of 103 pass), `main-red-r4.log` (2 + 1 rows red on main too),
  `typecheck-r4.log` (the four projects, 0 errors).
- **Verdict:** C-1 NOT MET; C-2 to C-11 MET; C-12 and C-13 DEFERRED. `GRADE: 6/10`. Six findings (one MEDIUM,
  five LOW), `GRADE/497/round-4/grade.md`. The three findings of round 3 are closed by this verdict: none is named
  again. The score went DOWN from 8: one finding is on a criterion that the fix of round 3 made false by its letter
  (C-1: six rows more are skipped on the renderer, and C-1 was not changed with them).
- **Coach:** glm-5.4[1m], read only (`GRADE/497/round-4/COACH.md`, 19:59:39 to 20:08:54; its lines, one by
  finding):
  - F-17, C-1, MEDIUM: a criterion whose letter counts a door that its test does not run; C-1 names the rows the
    renderer does not run. Members: C-3 said "`zl`/`zh` with a count" (the finding 6 of the grader, inside the spec).
  - F-18, C-5, LOW: a rule that is Neovim's only while a setting is off, and no row turns that setting on. The coach put
    the choice to the user (the order says "half the window") and recommended naming a limit and keeping the code; "if
    the user says as Neovim", it wrote, the change is larger than it looks: a new primitive, a thirteenth name in C-11,
    two counts, the manual, and nine rows asked of Neovim again. One of its lines the fix keeps: `gm` shares
    `hscroll-half-width` and takes the text width in Neovim.
  - F-19, C-4, LOW: a sentence true in the code with no row where the two readings differ; one door in the tool (keys
    after the wrap comes on) and two rows, the editor's half and the renderer's (a frame with the wrap on drawn from a
    model that holds the column 5). Members: the branches of `zh`, `zs` and `ze` with the wrap on; `gM` and `g^`.
  - F-20, C-8 and the census, LOW: the text of an earlier state left in a sentence; the numbers go where a search or a
    test gives them. Member: `normal.tlisp:354` was `:355`.
  - F-21, C-11, LOW: a sentence of the manual that says more than the code: two entries. Member: the entry of
    `window-text-width` said "(the width of the whole terminal when there is one window)", which is false — the gutter is
    taken off always.
  - F-22, C-3, LOW: a title that claims more than its assertions tell apart. Members: the describe of the renderer file
    ("reading the step and the margin" over rows of which eight answer the same without the settings) and the describe of
    the editor file ("the two edge cells Neovim gives" over the rows read by the place).
  - The coach found nothing the grader got wrong.
- **Each line read against the code and against Neovim:**
  - The coach was wrong on one point of F-18: a primitive that gives the width of the focused pane EXISTS
    (`window-width` with `window-current`, from RFC-052: the cell of the layout, the gutter counted). No new name is
    needed for `zL` and `zH`.
  - Measured in Neovim before the fix (`scratch-hscroll/probe-number.out`, `probe-number-follow.out`): with the line
    numbers on, `zL` moves by 12 in a window of 24 where tmax moved by 10; `gm`, `zs`, `ze` and the follow move the
    same with the numbers on and off. In the source (`scratch-hscroll/nvim-src/`): the two lines of `nv_zet`
    (`normal.c:2846` and `:2860`) are the only ones of the four files where the scroll measures in `w_width_inner`
    without the column of the numbers; `curs_columns` shifts the end of the cursor by that column first, so its right
    edge is the text width (a first reading of mine said otherwise; the measure corrected it).
  - ONE departure from the coach, on F-18: the code follows Neovim. No limit is named and the user is not asked: the
    decision says "Follow Neovim exactly" and "half the window", and half of the window with its column of line numbers
    is what Neovim does.
  - On F-19 the coach's "by a KEY, not through the interpreter" was right for the real client (below, 1).
  - One line of the coach NOT taken: the describe of the renderer file keeps "reading the step and the margin" in its
    title. A describe title names what its describe proves, and six of its rows tell the settings apart (its comment says
    which).
- **Classes:** back from the rounds before — a sentence that differs from the code with no row where the two readings
  differ (F-2, F-9, F-16 → F-19), the text of an earlier state (F-5, F-13, F-16 → F-20) — and four new: a criterion whose
  letter counts a door its test does not run (F-17); a rule that is Neovim's only while a setting is off and no row turns
  that setting on (F-18); a sentence of the manual that says more than the code (F-21); a title that claims more than its
  assertions tell apart (F-22).
- **Fix:** `daba5bee` (the code, the rows, the tool, the tests, the manual) and the commit of the spec that follows it.
  - F-18: `hscroll-half-window` in `motions.tlisp`, half of `(window-width (window-current))`; `zL` and `zH` use it, and
    `gm` keeps `hscroll-half-width`. The tool: a case gives Neovim its line numbers (`number`): its window is `cols` plus a
    column of 4 cells (`nvimColumnsOf`), the cells are read after that column, and the tool refuses an answer whose column
    is not 4 (`NVIM-NUMBER-COLUMN-`). The ten rows whose keys hold `zL` or `zH` are marked; ten rows `number-*` are the pins
    that the other keys take the text width with the numbers on (`number-2zL`, `number-zL-zH`, `number-3zH`, `number-zs`,
    `number-ze`, `number-gm`, `number-g$`, `number-g0`, `number-l-move`, `number-left`); the fourth row of the panes file
    (`zL` in the focused pane of a split); `long-zL` through the real client; a test of the editor file refuses a row with
    `zL` or `zH` and no `number`. Seen red first on the code of round 3: nine rows (`GRADE/497/r4-red-table.log`: tmax
    answered 10 where Neovim answers 12 in a window of 24; `cjk-zL` 6 for 8; `count-zL-zH` 41 for 35).
  - F-19: a case turns the wrap on after its keys (`wrapAfter`, then `thenKeysNvim` / `thenKeysTmax`): Neovim by `set wrap`,
    tmax by the key `SPC v` (`WRAP_KEYS`). Rows: `wrap-after-scroll`, `wrap-after-zl`, `wrap-after-zh`, `wrap-after-zs`,
    `wrap-after-ze`, `wrap-after-g$`; with the wrap on from the first column `wrap-gM` (read by the place) and
    `wrap-g^-blanks`; `wrap-after-scroll` through the real client; the third describe of the renderer file draws the rows
    with the wrap on from a model that holds the first column 5.
  - F-17: C-1 and its evidence name the rows the renderer does not run; C-2 names seven rows read by the place.
  - F-20: no line number of a file is left in the spec (a file and the search that finds its lines); the comment of the
    renderer file and C-8 name no number of rows.
  - F-21: `edge-marks-set` is a Function in the manual (it has no `(interactive)`); the entry of `edge-marks-mode` says
    that the marks of `edge-marks-set` are drawn, not where; the parenthesis of `window-text-width` is out.
    `tlisp.info` is built again, `makeinfo --no-split tlisp.texinfo -o tlisp.info` in `docs/tmax/`.
  - F-22: the title of the row `long-zh` says "5zl, then zh without a count"; C-3 says it too and counts twelve rows; the
    describe of the editor file names the rows read by their place.
- **What the fix found on the way:**
  1. Through the REAL client, `(visual-line-mode)` run by the helper on the editor of the daemon turned the mode on in
     ANOTHER buffer: a mode is a property of the buffer a session shows, and only a key runs in the scope of the frame of
     that session. The case buffer never wrapped, and `wrap-after-scroll` answered the first column 5
     (seen in the first run of the client file; that log was overwritten by the green run of the same file, so it is not kept). The wrap comes on by its key in the tests now. No row with the
     wrap on had ever run through the real client.
  2. The renderer file drew the rows `wrap-after-*` WITHOUT the wrap on (its state knew `wrap` alone), and they passed.
     `wrapsOnOf` reads `wrapAfter`.
  3. In the spec, three places held the text of an earlier state beside the new one, joined wrong: the two decisions on
     the old marks, the words of the lead, and Q-1. Each is one text now, with the same words. Two searches of the census
     used `\|`, which `rg` reads as a bar: `rg -l '«\|»' test` and the search of the three callers answered NOTHING as
     they were written; and a count of the census was read as what the search answered before the change. Each repaired.
  4. A corner measured and written OUT of the piece: Neovim sets its first visible column to 0 the moment 'wrap' is set
     (`option.c`, `did_set_wrap`). tmax keeps the column of the scroll until a key asks the calculation. By a key the
     wrap comes on inside a key, so the column is 0 right after it; by a command of the daemon a second command that turns
     the mode off brings the old column back, where Neovim stays at 0. The modes are changed in place by their own
     primitives, outside the scroll.
  5. Two rows of `frame-terminal-size.test.ts` pinned the rule of `z L` as it was (half the TEXT of the frame: 47 and
     27): on the fix they are red, and through a REAL client they answer 50 in a frame of 100 columns and 30 in one of
     60 — half of each whole frame, the rule of Neovim (`GRADE/497/r4fix-targeted.log`). The two rows say that rule now.
  6. The list of the files that can see the change (`GRADE/497/files-of.ts`, made from the code since round 1) held
     none of the test files that read the manual or its built info, and the piece changes both: sixteen of them were in
     no list. The list has a third source (the readers of `tlisp.texinfo`, `tlisp.info` and `docs/tmax`): 121 files in
     all, 119 run and 2 apart. The sixteen were run alone, one file at a time (`GRADE/497/manual-readers.log`): fifteen
     pass; the one that was red led to the eighth point.
  7. The candidates of the mutation run, measured by hand before it (`GRADE/497/mutate-r4.log`, `mutate-r4-c05.log`;
     `GRADE/497/mutate-r4.ts`, written on the model of the measure scripts of the rounds before): seven killed, four lived. The four
     that lived were `zl`, `zh`, `zs` and `ze` acting in a buffer that wraps: the calculation after a key gives 0, and
     none of the four moves the cursor when the column falls. m37 (`zl` scrolls a buffer that wraps), a mutation of the
     first session, was one of them: the row `wrap-after-zl` makes it seen (a `zl` with a count after a scroll carries the
     cursor to another character), and it is killed now. For `zh`, `zs` and `ze` no mutation can be seen: none is written,
     and C-5 says so. `mutations.ts` has 55 mutations for the first 9 (m52 to m55 new; m31 and m32 follow the new name).
  8. A PRIMITIVE OF THE PIECE THAT NEVER ANSWERED. One of the sixteen files, `special-forms-428.test.ts`, was red:
     the page of `apropos-run window` is not the record of main any more (`window-text-width` stands first on it).
     Read to the end: the piece registers `window-text-width` in `jump-ops.ts`, and the name was RFC-052's from the
     first base of the branch (`api/window-ops.ts`, with an optional number of lines). The later registration hid the
     piece's: measured in an editor, `(window-text-width 1)` answers 76 and `(window-text-width 1100)` answers 74
     (`GRADE/497/which-wtw.log`), which only the function of RFC-052 does. No round had seen it: the keys always used
     the other function, and the file that shows it was in no list. The registration is out (`jump-ops.ts` keeps a
     comment); the keys change nothing; the count of the names in the inventory of the API is 476; it was 477 with the registration that never answered; the comments of the static list and of
     the registry test say whose function it is; the entry of the manual (the name has none on `main`) says what its
     optional argument is. C-11 counts eleven names of the piece and the census seven primitives. No other name of the
     piece is defined twice (read by `rg`, each primitive and each function of `motions.tlisp`).
- **Slips of the tab, told:** three probes of Neovim written by hand in a row had a defect of the PROBE (more than ten
  `+command` arguments; a dictionary without its closing brace; a list with one bracket too many), and the first did not
  quit Neovim: each answered nothing until it was mended, and no answer of a probe was used — the rows were asked through
  the tool. The first draft of the door had two general fields (`midNvim`, `midTmax`); the real client showed that a mode
  must come on by a key, and one field took their place before anything was committed. A new describe of the renderer
  file gave the case where the helper wanted the row: its tests were not registered, and the file printed "136 pass" with
  the exit code 1. Eight files were passed to Bun through a shell variable, which zsh does not split (a rule of the table
  of the project): no file ran. One run of the client file printed a `write EPIPE` of the server (`server.ts:1325`: a
  response written to a connection that had just closed, in the shutdown of a row with no new key); the file passed, and
  the line is in no other log of the file. And eight test files were run in ONE Bun process: the reference file stopped
  at its cap of 300 seconds under the load, and the rows of the help files after it timed out at 5 seconds each — the
  files of the evidence run ALONE, one at a time, and alone each was green. A script of the shell was handed to Bun
  directly and ran nothing (a `.sh` goes through `run.ts`); a waiter for the gate gave up after nine minutes, and the
  wait is detached now (`GRADE/497/behind-gate.sh`).
- **Tokens (bytes / 4):** prompt 3811 (with the section of round 3: 1366), spec 8527 (as the round read it), verdict 1536, coach 3058.

## Round 5 — 2026-12-16

- **Head:** `304fae82` (the fix `daba5bee`, the spec and the record). **Grader:** glm-5.4[1m], headless and
  read-only (22:05:51 to 22:13:38). The evidence: `GRADE/497/rows-r5.log` (119 files of 119 pass — the list has
  its third source since this round: the sixteen test files that read the manual), `main-red-r5.log` (2 + 1 rows
  red on main too), `typecheck-r5.log` (the four projects, 0 errors).
- **Verdict:** C-1 to C-11 MET; C-12 and C-13 DEFERRED. `GRADE: 8/10`. Four findings (all LOW),
  `GRADE/497/round-5/grade.md`. The six findings of round 4 are closed by this verdict: none is named again. What
  it attacked and found holding: the six rows with the wrap on after a scroll; the rows that give Neovim its line
  numbers; the twelve rows of the real client; the 119 files and the four typechecks on the head.
- **Coach:** glm-5.4[1m], read only (`GRADE/497/round-5/COACH.md`, 22:15:03 to 22:21:36; its lines, one by
  finding):
  - F-23, C-7, LOW: a sentence of a criterion wider than the code — a row of the table holds the answer of the code,
    so the row proves the code and not the sentence. Narrow the sentences; no code, no row. Members: "a count is a
    percentage" of `gM` (from 1 to 100 only); "with wrap on they move inside the screen line" (false for `gM`).
  - F-24, LOW: a branch of the code of a key that no row reaches; one row by branch, nothing under `src/`. Members
    the grader did not name: the count 0 of `gM`; the screen row of the cursor on the second screen row of a wrapped
    line; `g$` with a wide character that does not fit before the right edge. Branches no row can tell apart are
    not members (the guard of the wrap on `zH`, `z<Right>` and `z<Left>`; the else of `zs`).
  - F-25, C-5, LOW: a sentence true in one reading only (the END of a wide character) with no row where the readings
    differ. Member: `hscroll-screen-rows-down` with a wide character under wrap, read by the place ("keep the row only
    if Neovim and tmax agree on it").
  - F-26, the census, LOW: the text of an earlier state; the row is written again from the code, no line number. No
    change under `src/`: the two measures are two functions of two issues that call one `computeLayout`. Member: the
    docstring of `hscroll-half-width` says Neovim measures `ze` so (it was written in round 4).
  - The coach corrected the grader on one sentence of F-26: a row of the panes file reads `window-text-width` in a
    split; what no row did was to run a KEY of the scroll on that width there. The finding stands.
- **Each line read against the code and against Neovim:**
  - One line of the coach is wrong by one cell, and was NOT taken: its row for the split would assert the first column
    after `ze` as 72 less the width plus one; measured, `ze` answers 72 less the width. And after `$` it would have
    compared nothing: the cursor is half the pane outside, so the MIDDLE rule of the follow applies (measured: 53, where
    `ze` gives 36). The row written is `40l`, then `ze`: the follow moved the view by the missing cells, and the key
    answers the same first column — two codes, one number.
  - The four rows of the coach were asked of Neovim and kept (`GRADE/497/gen-table-r5fix.out`): `0gM` goes to half
    the line; `g$` goes one character back when a wide one does not fit (the last cell is `>`); `g0` from the second
    screen row goes to its first character; `g$` on a wide character under wrap stays on it. tmax agrees on both the
    rows read by the place.
  - The coach wrote that the grader titled its finding 2 "C-5": the grader wrote C-7, and the table keeps C-7.
- **Classes:** back from the rounds before — a sentence wider than the code with a row that holds the answer of the
  code (F-2, F-9, F-16 → F-23), the text of an earlier state (F-5, F-13, F-16, F-20 → F-26), a branch that no row
  reaches (F-6, F-10 → F-24), a sentence true in one reading only with no row where the readings differ (F-19 → F-25).
- **Fix:** `d062ff27` (the rows, the panes file, one docstring) and the commit of the spec that follows it.
  - F-24 and F-25: six rows, every answer Neovim's — `count150-gM` (above 100: half the line), `zero-then-gM` (the
    key `0` before `gM` is no count), `cjk-ze-odd-cell` (the END of a wide character goes in the last column),
    `cjk-g$-cut`, `wrap-g0-row-2` and `wrap-cjk-g$` (the last two read by the place). They were green on the code of
    round 4, as rows that prove a rule already held must be: what shows they tell apart is a mutation (below).
  - F-26: the fifth row of the panes file (`ze` after `40l` keeps the first column in the focused pane of a split);
    the census row written again from the code (three callers, one width by two measures); the docstring of
    `hscroll-half-width` says what the code does.
  - F-23: three sentences of C-7 (`g$` takes no margin off; a count of `gM` is a percentage from 1 to 100; with the
    wrap on, where each of the five goes).
- **What the fix found on the way:**
  1. The first row written for the split (`$`, then `ze`) was RED, by the fault of the row: it took two rules of the
     follow (the middle, and the missing cells) for two widths. Read before anything was changed under `src/`.
  2. The candidates, measured by hand (`GRADE/497/mutate-r5.log`, `mutate-r5-old.log`): m56 (`gM` above 100 read as a
     percentage) is killed by `count150-gM` alone, m57 (`ze` reads the start of the character) by `cjk-ze-odd-cell`
     alone. And m42 of the first sessions (`g$` stays on a wide character that does not fit) is killed by NO row
     before `cjk-g$-cut`: the second mutation of the first sessions that would have lived at the first 9 (m37 was the
     first, round 4). m44 is killed for `g0` itself by `wrap-g0-row-2`. `mutations.ts` has 57 mutations.
  3. Every search the spec cites was run as it is written after the change: each answers what the census says.
- **Slips of the tab, told:** the search of the census row was written AGAIN with `\|`, which `rg` reads as a bar —
  the defect repaired in round 4 in two searches of the same file — while my own check of the phrase printed an empty
  answer and I went on; repaired before the commit. Two waiters watched `GRADE/497/evidence-r5.log`, a file nobody
  writes: the script started detached writes its summary to the LAUNCHER log (eighteen minutes lost).
- **Tokens (bytes / 4):** prompt 6209 (with the section of round 4: 3560), spec 9716 (as the round read it), verdict 871, coach 3088.

## Round 6 — 2026-12-16

- **Head:** `a0056e2d` (the fix `d062ff27`, the spec and the record). **Grader:** glm-5.4[1m], headless and
  read-only (22:44:31 to 23:09:36). The evidence: `GRADE/497/rows-r6.log` (119 files of 119 pass),
  `main-red-r6.log` (2 + 1 rows red on main too), `typecheck-r6.log` (the four projects, 0 errors).
- **Verdict:** C-1 to C-11 MET; C-12 and C-13 DEFERRED. `GRADE: 8/10`. Two findings (one MEDIUM, one LOW),
  `GRADE/497/round-6/grade.md`. The four findings of round 5 are closed by this verdict: none is named again.
- **Coach:** glm-5.4[1m], read only (`GRADE/497/round-6/COACH.md`, 23:14:34 to 23:23:41; its lines, one by finding).
  It read the working tree while the fix was being built, and said so where it speaks of it.
  - F-27, C-4 and C-7, MEDIUM: one fact (the width of the text) is read by two codes from two sources, and the row that
    proves they agree runs in one state only. Four parts: ONE code (the body of `window-text-width` was a second copy of
    `textWidthOf`: one call replaces it, asked with the modes in force); one row in the second state (the sixth row of
    the panes file); the sentences (the census row, the docstring, the limit of the editor file); the manual. Members: a
    third copy of the sum in the renderer of several panes (`buffer-lines.ts`), which reads the list in force — to count
    in the census, not to change; three different answers of one missing getter (`jump-ops` reads no mode,
    `window-ops` and `minorModesOf` in `tlisp-api.ts` the list of the model); "138 rows" once two rows are in the table.
    It asked to run the sixth row on the code before the fix and to keep that output: the log of the first measure had
    been overwritten by the second (the slip of round 4, again). Outside the piece, to tell and not to touch:
    `cursor-ops.ts` reads the list of the model for the gate of the wiki display. Closed by reading, so no row: the
    state in the other direction (`set nu` after a restore without the numbers — every turn of the mode writes the
    config, and the config alone turns the gutter on).
  - F-28, C-3, LOW: a title built from a number of another unit than the one it names; one function for the three
    titles. No other member.
  - The coach found nothing the grader got wrong (two line numbers off by one or two).
- **Each line read against the code and against Neovim:**
  - MEASURED first, in an editor (`GRADE/497/two-measures.log` on the fix; `GRADE/497/r6-two-measures-red.log` on the
    code before it): after a restored workspace and `set nonu` the renderer draws no gutter; `window-text-width`
    answered 76 in a pane of 80; `g$` put the cursor on character 75 and `gm` on 38. With the fix: 80, 79 and 40 —
    Neovim's answers for the same keys without line numbers (`nonumber-g$`, `nonumber-gm`). The finding of the grader,
    which it had traced by hand and not run, is right to the character.
  - The coach's "one code" is right, and better than the first fix, which gave the copy the right list and kept the
    copy: the body of the function is one call of `textWidthOf` now.
  - A CORRECTION of a line of round 5: the coach of that round wrote "no change under `src/`: the two measures are two
    functions of two issues that call one `computeLayout`", and it was taken. Round 6 shows the state in which the two
    functions disagreed. The two measures were two codes; they are one calculation now.
- **Classes:** back from the rounds before — a title built from a number of another unit (F-22 → F-28), a row that
    proves an agreement in one state only (F-19, F-25 → F-27) — and one named new: two codes reading one fact from two
    sources (F-27; the "two measures" were named in round 5 and left as they were).
- **Fix:** `59d49c3b` (the code, the rows, the manual) and the commit of the spec that follows it.
  - F-27: `window-text-width` asks `textWidthOf` with the modes IN FORCE (`getMinorModes`, wired in `editor.ts` from
    `getCurrentModeState`); without the getter no mode is read — never the list of the model; `minorModesOf`
    (`tlisp-api.ts`) reads no mode either when its getters are missing. Two rows of the table hold Neovim's answers
    without line numbers (`nonumber-g$`: character 79; `nonumber-gm`: character 40, on a line of 199 characters in a
    window of 80); the sixth row of the panes file builds the state (the list of the model written as a restored
    workspace writes it, then the mode turned off by its command) and reads those answers. Seen red on the code before
    the fix: `GRADE/497/r6-sixth-row-red.log`, and m58 measured by hand (`GRADE/497/mutate-r6.log`). The entry of the
    manual names the gutter it takes off; the editor file names its limit (every row of it runs with the gutter of 4).
  - F-28: one function, `charactersOf` in the helper, counts the characters of a line for the three titles.
- **What the fix found on the way:**
  1. The list of the files that can see the change: every test file that names `window-text-width` is in it (four of
     four). The files of the workspace family — a restore is what writes the list of the model — were not in it; four
     of them were run apart and pass: the path that restores a workspace is not touched.
  2. Outside the piece, named to the lead and written under "Out of this piece": the gate of the wiki display reads
     the list of the model.
- **Slips of the tab, told:** the log of the first (red) measure was overwritten by the second (green) run of the same
  file — the slip of round 4, again; the measure was made again on the code before the fix and kept under a name of
  its own. A pattern and a name twice were given to a run of files (the shell expanded the pattern to three files; the
  one name ran twice). A script was called under the path of another folder (nothing ran). An import path was one
  level off. The doc comment of a function that moved stayed behind in its old file. And a waiter for the evidence was
  pointed at a file that script does not write (the launcher log holds the summary).
- **Tokens (bytes / 4):** prompt 4285 (with the section of round 5: 1636), verdict 821, coach 1986.

## Round 7 — 2026-12-16 → 2026-12-17

- **Head:** `8329c14c` (the fix `59d49c3b`, the spec and the record). **Grader:** glm-5.4[1m], headless and
  read-only (23:45:32 to 00:05:49). The evidence: `GRADE/497/rows-r7.log` (119 files of 119 pass),
  `main-red-r7.log` (2 + 1 rows red on main too), `typecheck-r7.log` (the four projects, 0 errors).
- **Verdict:** C-1 to C-11 MET; C-12 and C-13 DEFERRED. `GRADE: 10/10`. One finding (LOW),
  `GRADE/497/round-7/grade.md`. The four findings of round 6 are closed by this verdict: none is named again.
  What it read against the source of Neovim 0.11.2 and found holding: `followLeft` is `curs_columns` line for
  line; `scrolledTo` is `set_leftcol`; the `z` keys are `nv_zet`; the five `g` keys are `nv_g_home_m_cmd`, the
  case `M` and `nv_g_dollar_cmd`; `g$` with a count under wrap is `nv_screengo`, forward; `get_sidescrolloff_value`
  has no cap in 0.11.2; the table has 140 rows, the sum of the census; the twelve names are in `tlisp.info` once
  each; the 119 files and the typechecks on the head; the tests of other issues that the piece changed (13 files)
  were translated, not weakened.
- **The bar is reached.** The scores of the seven rounds: 5, 7, 8, 6, 8, 8, 10. No coach: the coach is for a round
  below 9.
- **The finding, measured first and fixed after the grade:** F-29 was read by the grader, not run. Measured in the
  setup of the panes file (`GRADE/497/cursor-pane.log`): the cursor on character 60 and no key after it — the pane
  is drawn from column 42, the block sits on its cell 18, and `getCursorScreenOffset` answers a column computed as
  if the pane were drawn from column 0. After a key the two agree on the cell. The fix: the calculation is asked
  with the width of the focused pane (`focusedPaneWidth`), as the rows of that pane are. The row is the one the
  grader proposed — the seventh row of the panes file: the cell of the block in the pane beside the cell the cursor
  of the terminal is computed for. Seen red on the graded head (`GRADE/497/r7-seventh-row-red.log`: 18 for 60),
  green with the fix (`r7-seventh-row-green.log`). m59 is that mutation. The fix is under `src/` and came AFTER
  the grade: it was not graded again (the rule of the user: a part lands at the first 9, and the full suite and the
  sweep run once, on the final code). The lead is told so.
- **What is NOT of this piece, measured on the way and named to the lead:** the same function answers a column
  counted from the start of the terminal and a row from its top. In a split the cursor of the terminal lands in
  another pane even after a key: measured, column 22 where the block is painted at terminal column 66. It was so
  before the piece (both read the column the editor held). Written under "Out of this piece" of the spec.
- **Found on the way:** `GRADE/497/mutations.ts` did not parse — two `const` lines had been written inside its
  array in round 4, and the list is loaded only by the run of the first 9. It parses now, with 59 mutations.
- **Slips of the tab, told:** the memory index of the project was near its read limit (a hook said so at 23:45):
  22 of its lines were moved verbatim into `archive-index-2026-12-17.md` behind one pointer — 14 of states that
  are over, and 8 lesson lines of work landed on or before 2026-12-14.
- **Tokens (bytes / 4):** prompt 4198 (with the section of round 6: 1549), verdict 767, no coach.

## The end — 2026-12-17 (after the grade of round 7; not graded again)

- **The rebase and the papers.** The branch was rebased on `origin/main` `9a564b7a` (59 commits ahead of the base): one
  stop, the built file; `tlisp.info` is built again with the Makefile of main (`947bfc8e` before the commit of the
  end). The two papers of the tab are out of the history of the branch (`git filter-branch` over the commits above
  main; verified: the same 28 subjects, the trees differ by the two files alone) and stay in the worktree, untracked.
  The shas of every commit changed: the fix of round 4 is `cc1d5209`, round 5 `af3782e8`, round 6 `43567cf5`, the fix
  after round 7 `228bad36`.
- **The chain of the end on `947bfc8e`** (`GRADE/497/end-end.launcher.log`, 00:19:04 to 01:26:08, detached): the
  evidence (`rows-end.log`: 119 files of 119 pass; `main-red-end.log`: 2 + 1 rows red on main too; `typecheck-end.log`:
  the four projects, 0 errors); the mutation run ONCE; the full unit suite; the sweep.
- **The mutation run, once** (`GRADE/497/mutations-end.log`, 00:32:04 to 01:01:31): 50 of 59 killed; every file as it
  was. The list had not parsed until then (two `const` lines inside its array, written in round 4; the list is
  loaded only by this run). The nine, each read against the code and measured by hand (`GRADE/497/mutate-end.log`,
  `mutate-end-m23.log`, `mutate-end-m51.log`, `m51-probe.launcher.log`):
  - Killed by rows written for them, every answer Neovim's: m08 by `zh-pull-margin2`; m09 by `cjk-zh-pull-cut`; m46 by
    `count2-g$`; m23 by the row of the panes file on a line with a tab (the cursor's cells and the character at a
    cell: the rows of the table with a tab are out of the issue, #503); m45, stale since round 3, re-pointed and
    killed by nine rows.
  - m13 led further than a row. The row written for it (the cursor on character 25 by a command, no key, then `zH`)
    made Neovim answer the first column 0 and the cursor on character 19, where tmax answered 6 and 25. Read in the
    source of Neovim: the cursor is validated BEFORE a key and after it (`curs_columns`), while `set_leftcol` itself
    returns quickly when the column does not change. In tmax the follow was asked after a key only. So
    `Editor.followTheCursor()` is asked before the key and after it (`edfa50e1`); after any key it changes nothing. The
    row passes; m13 is equivalent now (the cursor is inside the window when a key comes).
  - Equivalent, each for a reason read in the code: m36 (the primitive clamps a negative column to 0: `ze` gives the
    same column with and without its test); m51 (after the step down, `g$` moves the cursor to the last cell of the
    screen row it is on: the cell chosen on the next line decides the row only — found at the fourth probe; the first
    three were wrong: the counts were chained, the terminal was not sized as the rows size it, and a copy of the loop
    had a parenthesis too many).
  - Out of the list: m28. No one line decides that a mode is off at start (the fourth argument of `define-minor-mode`
    says GLOBAL, and `initValue` is written twice and read nowhere); the rows of a fresh editor prove it
    (`marks-off-long`, `dots-off`, `long-ze`, `cjk-zl`).
- **Seen at the end and not changed** (outside the piece, #503): the width of a LINE (`line-display-width`) counts a
  tab as no cell, where the cursor counts one.
- **The table has 145 rows** (5 at the end: the rows the run named and the row of the follow before the key).
- **A slip that cost a run, told:** the first "run of main" for the comparison by name was no run of main: its script
  went back to the worktree of the branch inside its gate (a `cd`), the full unit suite ran on the tree of the branch
  while it was being edited, and its sweep was stopped. Its logs are kept apart under `GRADE/497/wrong-run-of-main/`
  with a README; the list it produced was discarded before any use was made of it. The script opens the gate in a
  subshell now and refuses to run outside the worktree of main.

## Evidence (written once, at the end)

Written 2026-12-17 at 05:59, on the head `9d90646e` (the branch rebased on `origin/main` `9a564b7a`; the commit
that holds this section follows it and changes docs only). Every run behind the gate (`GRADE/497/gate.sh`: one
heavy run at a time), each file alone, through `GRADE/497/private-run.sh` (a private socket, a private temp folder
and a private home in the same command line). No script removed a folder: every private folder was removed by its
literal names, in a command of its own.

**C-12 — what the change must not break.**
- The files that can see the change: 138, from four sources (`GRADE/497/files-of.ts`: the names of the scroll, the
  marks and the help; the callers of the renderer; the readers of the manual and of its built info; the tests that
  record the commands, the callables or a rule on the docstrings). Each alone: 138 of 138 pass (`rows-final.log`,
  04:57:54 to 05:14:31).
- Two files are red on main as well and run apart: `chore44-baseline-inventory` (2 rows) and `helpful-rich-help`
  (1 row) (`main-red-final.log`).
- The full unit suite on the head (`full-unit-final.log`, 05:32:26 to 05:50:07): 8811 pass, 16 skip, 1 todo,
  17 fail (8845 tests, 454 files).
- The full unit suite on main `9a564b7a`, in a worktree apart (`full-unit-main.log`, 02:31:30 to 02:52:25): 8476
  pass, 1 todo, 21 fail (8498 tests, 450 files). The first line of that log names the head of the branch, because the
  wrapper prints the head of this worktree; the folder and the commit of the run are in `main-suite.launcher.log`.
- Compared BY NAME (`failures-final.txt`, `failures-main.txt`): every row that fails on the head fails on main —
  17 of 17 — and no row fails on the head that does not fail on main. Four rows failed in the run of main and not
  in the run of the head (`#290 — checkout > no ref → DETACHED at the sha`, `#426 … THE PROOF (M10)`, and two of
  `#428`): rows through a real client or a checkout, which fail in one run and pass in another under the load (one of
  them had failed in the first run of the branch).
- The first comparison, on the head before the commit of the end (`full-unit-end.log` on `947bfc8e`: 8794 pass,
  24 fail), found four rows red on the branch and not on main, all of this piece: five docstrings began with "To"
  (the rule of #447), and three tests record the count or the list of the commands and of the callables (the piece
  adds 9 commands and 17 callables, measured in an editor of each tree). Translated in `9d90646e`.
- The sweep on the head (`sweep-final.log`, 05:51:08 to 05:57:53): 62 passed, 2 failed —
  `eval-27-eval-last-sexp-buffer`, `eval-47-tabs-viewport-misc`. On main (`sweep-main.log`, 04:41:48 to 04:48:21):
  62 passed, 2 failed — the same two (`failures-final-sweep.txt`, `failures-main-sweep.txt`).

**C-13 — the chain of the end.**
- The typechecks: `typecheck:src`, `typecheck:test`, `typecheck:tmax-use` and `typecheck:bench` exit 0
  (`typecheck-final.log`).
- The mutations, once (`mutations-end.log`, on `947bfc8e`, 00:32:04 to 01:01:31): 50 of 59 killed. The nine that
  were not are settled under "The end": five by rows written for them and measured by hand, three equivalent for a
  reason read in the code, one out of the list. The list has 58 mutations.
- The full suite and the sweep: above, run once on the final code.

**What was not graded again.** Two changes under `src/` came after the grade of round 7: the place of the terminal's
cursor is computed with the width of the focused pane (`228bad36`), and the view keeps the cursor in the text before
a key too (`edfa50e1`); with them five docstrings that begin with an act (`9d90646e`). Each was measured before it
was made and has its row. The rule of the user is that a part lands at the first 9 and that the suite and the sweep
run once, on the final code.

**After the Evidence was written (06:28, by the clock).** `origin/main` had moved again: 15 commits, all the documents
of #483. The branch was rebased on `445cf170` — a pure replay (`9b33a433`: the same 32 subjects; between the head the
chain ran on and this head six files differ, all main's: `CLAUDE.md`, two specs and two templates of #483 and one file of
rules; none is a file this branch changes, none under `src/`, `test/` or the manual). The evidence was made again on this
head: 138 files of 138 pass, the red of main 2 + 1, the four typechecks 0 errors (`rows-final2.log`,
`main-red-final2.log`, `typecheck-final2.log`, 06:08:51 to 06:27:49). The full suite and the sweep were NOT run again on
this head: no file they read changed. The head the chain ran on, with the shas this record names (`9d90646e`, `edfa50e1`,
`228bad36`), is kept on the local branch `issue-497-end-2026-12-17` (`3f33215b`).

**The third cycle (2026-12-17, 07:00 → 09:00, by the clock; ordered by the lead: `HSCROLL-ORDER.md`, "THE LAST REBASE
AND THE LANDING").** `origin/main` had moved to `1a91795d` (64 commits past `445cf170`; 148 files, nine of them files of
this branch). The branch was rebased on it in a fresh session: 32 commits (the same subjects, less the commit that had
built `tlisp.info` again after the rebase before: it had no change left and was skipped); eight stops resolved by hand —
the static list of the API and the test of its registry (twice: at the first commit of the piece and at the fix of round
4), the built file (six times: the version of the branch, then built again with the Makefile), and the two tests that
count the commands and the callables.
- **The names, counted again** in an editor of each tree (`scratch-hscroll/callable-names.test.ts`, the script of the
  second part of the end): `main` `1a91795d` has 260 commands and 1626 callables (the two and the ten of the ADW view,
  #407, came with main); the branch 269 and 1643. The difference of the two lists is the nine commands and the seventeen
  callables of this piece and nothing else: `COMMANDS_OF_497` and `OF_497` are as they were. The inventory of the API has
  478 names (471 on main and the seven of the piece; its head comment says 471 -> 478). So the counts of the second part
  of the end are now 267 -> 269, 1633 -> 1643 and 476 -> 478.
- **Checked with git after the rebase:** the same 45 files; the 36 the branch alone touches are identical to the pushed
  head `2f23632d`, the 139 main alone touches are identical to main; on the four sources the two share (the manual's
  source, `editor.ts`, `tlisp-api.ts`, `normal.tlisp`) the change of the branch is line for line what it was; the four
  files that count differ by the translation alone; the committed `tlisp.info` is identical to a fresh build.
- **The list of the files that can see the change is 139:** `main` brought `test/unit/adw-view.test.ts`, a test that
  records names.
- **C-12, on `285f51e0`** (the head rebased on `1a91795d`; kept on the local branch `issue-497-cycle3-2026-12-17`).
  `GRADE/497/cycle3.sh`, detached, every run behind the gate (`cycle3.launcher.log`):
  - The evidence (`rows-c3.log`, 07:24:27 to 07:40:20): 139 of 139 pass; `main-red-c3.log`: 2 + 1 rows red on main too.
  - The full unit suite on the head (`full-unit-c3.log`, 07:40:46 to 07:56:21): 8818 pass, 16 skip, 1 todo, 18 fail
    (8853 tests, 454 files).
  - The full unit suite on `main` `1a91795d`, in a worktree apart (`full-unit-main-c3.log`, 08:13:35 to 08:28:51):
    8489 pass, 1 todo, 16 fail (8506 tests, 450 files).
  - Compared BY NAME (`failures-c3.txt`, `failures-main-c3.txt`): 16 of the 18 are red on main too, and no row is red on
    main that is green on the head. Three rows were red on the head only, and each ran alone on both sides:
    `#290 — checkout > no ref → DETACHED at the sha` and `#374 … the daily note from a buffer in another folder`
    (`stagehand-log`, `buffer-default-directory`: 21 and 48 rows, all green on the head and on main, 08:37 to 08:38),
    and `embedded-save.tmax-use.ts` of the sweep (green alone on the head and on main, 08:40). The first two alone runs
    of that file RAN NOTHING: the wrapper was given `bin/tmax-use`, a bash file, to start with Bun. They are no proof;
    the second runs went through `tmax-use/test/cli.ts`.
  - The row of #374 is red every day between midnight and eight on this machine (UTC+8): it looks for the note under the
    date in UTC (`toISOString`) and `markdown-daily-note` names it by the shell's `date +%Y-%m-%d`, the local date. Red
    in the four runs made before eight (the first chain and the last chain of the cycle before, on the head and on
    main; the head today at 07:40), green in the runs made after eight. Not of this piece; named to the lead.
  - The sweep on the head (`sweep-c3.log`, 07:56:22 to 08:05:41): 61 passed, 3 failed — `eval-27-eval-last-sexp-buffer`,
    `eval-47-tabs-viewport-misc` and `embedded-save.tmax-use.ts` (a row through a real client that did not reach the
    normal mode in 3000 ms; the sweep took 559 s against 370 s on main). On `main` (`sweep-main-c3.log`, 08:29:48 to
    08:35:59): 62 passed, 2 failed — the same two playbooks (`failures-c3-sweep.txt`, `failures-main-c3-sweep.txt`).
- **C-13:** the typechecks of the four projects, 0 errors (`typecheck-c3.log`). The mutation run was NOT made again: it
  ran once, on `947bfc8e`, on the lines of this piece.
- **Main moved once more between the chain and the push**, by one commit (`719762d3`, 07:45: five files of the ADW
  engine and its test; none of the piece, none of the list). By the word of the lead (point 2 of the order) the branch was
  rebased again, a pure replay (`f79fd9cb`: the same 32 subjects; between `285f51e0` and it, main's five files alone),
  and the evidence was made again on it: 139 of 139 pass, the red of main 2 + 1, the four typechecks 0 errors
  (`rows-c3b.log`, `main-red-c3b.log`, `typecheck-c3b.log`, 08:40:23 to 08:58:28). The whole suite, the sweep and main's
  own run were NOT made a third time.
- **A slip of the session, told:** at 07:07 a run of six files was started in the same command as a read of the gate that
  said CLOSED (load 40, another tab's suite), joined with `;`. It ran 2 minutes 20 seconds beside that suite and was
  stopped by the pid of each of its processes; its log holds no line of a file and nothing was read from it
  (`GRADE/497/c3-targeted.log`). From then every run waits for the gate inside its own script.
