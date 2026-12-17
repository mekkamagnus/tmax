# SPEC-497 — The side-to-side scrolling of Neovim (<issue #497>)

Status: landed on `main` on 2026-12-17, at 10 — round 7 gave 10 of 10 —; the chain of the end ran on the head that lands, and the record holds its evidence (C-12 and C-13), made again after each of the three rebases of the landing (the record's Evidence says what ran again and what was not made a third time). Branch `issue-497` (on `main` `82a6f857` before its rebases): round 1 gave 5 of 10, round 2 gave 7 of 10, round 3 gave 8 of 10, round 4 gave 6 of 10, round 5 gave 8 of 10, round 6 gave 8 of 10, round 7 gave 10 of 10; the one finding of round 7 is fixed after the grade (the record says so). At the end, after the grade: the view keeps the cursor in the text BEFORE a key too (as Neovim does), and the rows that the mutation run named. The history is in the record file.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the record file:
`RECORD-497-horizontal-scroll.md` beside this file. This file changes only when the goal, a criterion, a
decision or a point under Open changes. Rule: `rules/specs.md`.

Written 2026-12-16, after the change was built (the sharpen method of the order: the reference, the measure,
the comparison tool, the table of Neovim, the rows red first, the least change). The order is
`HSCROLL-ORDER.md`, the record of the work `HSCROLL-HANDOFF.md`. Measured on `main` `9a2ec15e` (the base of
the branch) before the change, and on the branch after it; where each number comes from is in the record.

## Goal

In a buffer whose lines do not wrap, tmax scrolls to the side and moves the cursor as Neovim 0.11.2 does, for
the whole key set of the issue and for the two settings, and it is PROVEN with Neovim itself: one table of
answers, every answer given by Neovim, and tmax compared with it row by row on the renderer, in an editor and
through the real client. The old marks of a cut row (`...`, `«`, `»`) follow one setting with the new ones
(`>`, `<`), off by default.

## Decisions of the user

The labels are quoted; the place is the dialog of the lead (`/ask-user-question`) unless said otherwise.

- 2026-12-15, `zl`/`zh`: "Follow Neovim exactly" — the view moves by ONE cell, or by the count typed in front;
  `zL`/`zH` move it by half the window. (What tmax called `zl`/`zh`, half a window, moves to `zL`/`zH`.)
- 2026-12-15, the edge marks: "> and <, off by default" — a `>` in the last column when the line goes on, a
  `<` in the first column when text is hidden to the left, only while a setting is on. The old `...`/`«`/`»`
  follow the SAME setting.
- 2026-12-15, the defaults: "Neovim's defaults" — the step is 1 cell (`sidescroll` 1), the margin beside the
  cursor is 0 (`sidescrolloff` 0). Both settings exist and can be changed.
- 2026-12-16, about 01:00, the five `g` keys: "Bind all five (Recommended)" — `g0`, `g^`, `gm`, `gM`, `g$`
  with the meanings of Neovim; the tab had measured that none of them was taken.
- 2026-12-16, about 01:00, on the old marks: "Keep, switchable (Recommended)" — the old `...`, `«`, `»` KEEP
  their glyphs and are drawn only when the edge-marks setting is on; the new `>` and `<` are the marks of
  hidden text to the right and to the left, also only when the setting is on. Nothing is replaced. Where an
  old mark and a new one would fall in the same cell, tmax equals Neovim on the rows of the table, and the
  record says which glyph won and why.
- 2026-12-16, 13:15, on the old marks, in the place of the line above: "Dots then > (Recommended)" —
  "Keep, switchable" could not hold by the letter: `«` and `<` want the same cell, and `»` and `>` the same
  cell; only `...` has cells of its own. With the edge-marks setting on, a long line that goes on ends in
  `..>`, and the old `«` and `»` appear nowhere, because the marks of Neovim take their cells. With the
  setting off, nothing is drawn. (Also a comment on the issue, 2026-12-16.)

Words of the lead that rule the piece (not decisions of the user; kept here so a round reads them once):

- 2026-12-16, 00:57, the rows with a tab: try the smallest change kept inside the scroll calculation; IN if
  it touches neither the shared width module nor the renderer outside the scroll, else OUT, the three rows
  stay skipped under Open, and a new issue.
- 2026-12-16, 03:50, the old marks: a question went to the user (Q-1); it was answered at 13:15.
- 2026-12-16, 13:15, the word of the user "No second check": every landing runs the commit check once
  more just before its push (`bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD`) and
  pushes nothing before it exits 0.
- 2026-12-16, 13:22: the branch is rebased on `main` before the evidence of round 1; the marks are built
  on "Dots then >"; then the full loop to 9.
- 2026-12-16, 13:56: Q-5 confirmed (the dots on the rows that are not scrolled only). `docs/tmax/Makefile` is
  NOT changed in this piece: piece 5 of the manuals lands the `--no-split` line; until it is on `main` the `.info`
  is built by hand with the flag, and the record says so; when it is on `main`, the branch is rebased and the
  `.info` is built once with it.

## The design

The rules are Neovim 0.11.2's own, read from its source (`move.c` `curs_columns`, `cursor.c` `set_leftcol`
and `coladvance`, `drawscreen.c` `win_line`, `normal.c` the `z` and `g` commands) and measured against it.
One module holds them: `src/frontend/render/horizontal-scroll.ts`.

1. **ONE calculation of the first visible column** (`followLeft`): the first visible column that keeps the
   cursor's character in the window. The cursor may come `sidescrolloff` cells from either edge. Outside that
   room: far outside (half the window or more), or with `sidescroll` 0, or when there is no room on both
   sides, the cursor goes to the middle of the window; else the window scrolls by the missing cells and never
   less than `sidescroll`.
2. **Two ask it, and nobody else.** The renderer asks it before it draws (`getVisibleViewportLeft`), and the
   editor asks it before every key and after it (`leftAfterKey`, `Editor.followTheCursor`): the column the editor
   holds is the column Neovim holds, so `l` and `h` make the view follow, as in Neovim. It answers 0 when the
   buffer wraps: a wrapped buffer is never scrolled to the side.
3. **A scroll asked by a key** (`scrolledTo`, Neovim's `set_leftcol`): `viewport-left-set` moves the cursor
   into the text the window shows, on to the neighbour of a wide character an edge cuts; a cursor left outside by a command (not by a key) is brought back before the next key, as Neovim validates the cursor before a command; and when the scroll
   passes the LAST character of the cursor's line, the column comes back to it. `viewport-left-get` is
   unchanged.
4. **The keys** (`src/tlisp/core/commands/motions.tlisp`): `zl`, `zh`, `z<Right>`, `z<Left>` one cell or the
   count; `zL`, `zH` half of the pane of the focused window, its gutter counted — half of the WHOLE window, as
   Neovim's `nv_zet` halves `w_width_inner` — or the count; `zs`, `ze` with the margin; the cursor does not move
   in the text for `zs`/`ze`. They do nothing when the buffer wraps. `g0`, `g^`, `gm`, `gM`, `g$` move the
   cursor (leftmost character on the screen, the first one that is not a blank, half the text width to the right,
   half the text of the line, the rightmost character on the screen) and the view follows.
5. **The two settings** live in the config of the editor (`sidescroll`, `sidescrolloff`): `sidescroll-set`,
   `sidescroll-get`, `sidescrolloff-set`, `sidescrolloff-get`. Three primitives give the measures the keys
   need: `cursor-display-columns`, `column-at-display-column`, `line-display-width`. The keys take the width of
   the text from `window-text-width`, the function of RFC-052 (this piece does not add it: its body asks `textWidthOf`, the calculation of this piece, with the modes in force); `zL` and `zH` take
   the width of the whole pane from `window-width` and `window-current`, which were there before this piece.

6. **The marks** (`windowRow`, Neovim's `win_line`): a wide character an edge cuts is not drawn — `<` or `>`
   stands on its cell, ALWAYS, with the setting off too. With the setting on, `<` covers the character at the
   first visible column (each of its cells) when text is hidden to the left, and `>` takes the last cell when
   the line goes on. The setting is the minor mode `edge-marks` (`src/tlisp/core/modes/edge-marks-mode.tlisp`:
   `edge-marks-mode`, `global-edge-marks-mode`, `edge-marks-set`); the renderer reads it from the modes of the buffer each pane shows
   (#334, as the wrap of each pane): `activeMinorModes` for the pane of the focused buffer, and the record
   `windowEdgeMarks` (windowId → its buffer's mode; beside `windowWrap`, through the editor state and the wire)
   for every other pane.
7. **The old marks behind the setting** ("Dots then >"): a line that is NOT scrolled to the side and goes
   on past the window ends in `..>` with the setting on — the `>` of Neovim in the last cell, the two dots of
   the old `...` on the two cells before it, over the text. A scrolled row is Neovim's row: `<` and `>` only.
   The old `«` and `»` are drawn nowhere, with the setting on or off.
   The three cells show the text with the setting off and `..>` with it on; a wide character that does not fit
   before the dots leaves its cell blank.

## Criteria

The rows are in the three files of the issue unless another file is named. Nothing in the three files says
what an answer should be: every answer is Neovim's, from `test/fixtures/hscroll-497/expected-table.json`
(made by `gen-table.ts` from
the cases; the rows added after the first 56 are the last ones). One thing in the table is not Neovim's: the cells a case names in `tmaxCells`,
which are a decision of the user (C-10) where Neovim draws text.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | On the renderer alone (no editor, no key), a frame drawn from the first visible column Neovim holds shows the two edge cells Neovim shows and puts the terminal's cursor on Neovim's column, for every row of the table but the three rows with a tab (Q-3) and the rows whose cursor leaves the first screen row of a wrapped line (C-2: they are read in the editor file, by the place of the cursor). | every row passes in `hscroll-497-render.test.ts` but the rows with a tab and the rows read by the place of the cursor (C-2), each skipped with its reason |
| C-2 | In an editor, the keys of a row — as a terminal sends them, with the count, the cursor and the settings of the row — give Neovim's first visible column, the cursor's column on the screen and the two edge cells, for every row of the table but the three rows with a tab. Every row is also read by the PLACE of the cursor in the text (its line and its character, as Neovim answers it). The rows whose cursor leaves the first screen row of a wrapped line are read by that place and the first visible column alone: tmax wraps a long line at word boundaries where Neovim wraps at fixed cells (the wrapper of tmax, from before this piece), so there the column on the screen is not Neovim's. | every row passes in `hscroll-497-table.test.ts` but the three rows with a tab, skipped with their reason (two assertions by row: the answers, and the place of the cursor; the rows read by the place: `wrap-count2-g$`, `wrap-count3-g$`, `wrap-count99-g$`, `wrap-count3-g$-two-lines`, `wrap-count4-g$-two-lines`, `wrap-count99-g$-two-lines`, `wrap-gM`, `wrap-g0-row-2`, `wrap-cjk-g$`, `wrap-count5-g$-two-lines`) |
| C-3 | Through the real client (a daemon of the process, the client in a pseudo-terminal, the keys written to the terminal), twelve rows of the table give Neovim's answers: `zl` with a count, then `zh` without one; `z` then the real arrow keys Right and Left; the marks off; the marks on at the right edge and at both; a wide character cut by both edges with the marks off; the marks on a line that is not scrolled (`..>`), with the cursor on the cell of `>`; the rows of the text area, read from the frame the client writes; `zL` by half of the whole pane, with the line numbers of Neovim on; the wrap turned on by its key after a scroll, then a key: the first column is 0 after it. | `hscroll-497-client.test.ts`: 12 rows (`long-zh`, `long-zL`, `long-z<Right>`, `long-z<Left>`, `marks-off-long`, `long-ze`, `marks-on-right`, `marks-on-left`, `cjk-zl`, `rows-marks-on-short-line-below`, `dots-g$`, `wrap-after-scroll`) |
| C-4 | One rule of the first visible column: `followLeft` is the only place that decides it; the renderer asks it before it draws and the editor after every key, so a cursor moved by a key (`l`, `h`, `g$`) that leaves the window makes it follow — by the missing cells, never less than the step; by half the window or more, or with `sidescroll` 0, the cursor lands in the middle. With wrap on the first visible column is 0 after every key, from the first key after the wrap was turned on — turned on after a scroll too (Neovim sets its column to 0 the moment 'wrap' is set). The column is measured in the columns of the pane of the FOCUSED window, as the renderer lays the panes out — by the editor after a key, by the keys through `window-text-width`, and by the renderer: in a side-by-side split, after `$` in the focused pane each `h` moves the cursor one cell on the screen and the first column the editor holds stays. | the rows `ss0-l-move`, `ss5-l-move`, `sso2-l-move`, `left-step5`, `left-step1`, `left-step2`, `left-half-window` (exactly half the window to the left: the cursor lands in the middle, as at half the window or more), `left-step5-margin2`, `left-step1-margin2`, `left-step5-margin2-far`, `left-margin2`, `middle-step5-near`, `middle-step5-far`, `middle-step1-far`, `middle-step2-near`, `middle-step2-far`, `step3-margin1-16l`, `step3-margin1-25l`, and for the middle when the margin leaves no room on both sides `noroom-cjk`, `noroom-l-move`, `noroom-1l`, `noroom-wide`, `noroom-left` (C-1, C-2); the third row of `hscroll-497-panes.test.ts` (seen red before the fix of round 2: the editor held 0); the fifth row of `hscroll-497-panes.test.ts` (the width a KEY reads is the width the follow measured with: after `40l` in the focused pane `ze` keeps the first column); the sixth row of `hscroll-497-panes.test.ts` (round 6: the keys and the follow read ONE width after a restored workspace and `set nonu` — `g$` and `gm` put the cursor where Neovim puts it without line numbers: the answers of the rows `nonumber-g$` and `nonumber-gm`); the seventh row of `hscroll-497-panes.test.ts` (round 7: in a frame drawn before any key after a command, in a split, the cell of the block in the focused pane is the cell the place of the terminal's cursor is computed for); with the wrap turned on after `5zl`, then a key: `wrap-after-scroll` (`2l`), `wrap-after-zl` (`10zl`: a `zl` that acted would carry the cursor to another character), `wrap-after-zh`, `wrap-after-zs`, `wrap-after-ze`, `wrap-after-g$` (before the fix of round 4 no row scrolled before the wrap came on); on the renderer alone, every row with the wrap on whose cursor stays on the first screen row, drawn from a model that holds the first column 5 (the describe "the renderer draws a buffer that wraps from its first column, whatever column the model holds"); `followLeft`, `getVisibleViewportLeft`, `leftAfterKey` are the names to read |
| C-5 | The `z` keys with the meanings of Neovim: `zl`/`zh`/`z<Right>`/`z<Left>` move the view by one cell or by the count; `zL`/`zH` by half of the pane of the focused window, its gutter counted — half of the WHOLE window, as Neovim (`nv_zet` halves `w_width_inner`, where tmax counts its column of line numbers) — or by the count; `zs` puts the START of the cursor's character in the first column; `ze` puts its end in the last column, less the margin, and puts the first visible column back to 0 when the end of the cursor's character plus the margin comes before the last column; none of them moves the cursor in the text, except as C-6 says; a count that goes past the end of the line stops where the last character stands in the first column; with wrap on they do nothing. | the rows `long-zl`, `long-zh`, `long-z<Right>`, `long-z<Left>`, `long-zL`, `long-zH`, `long-zs`, `long-ze`, `count1-zl`, `count3-zl`, `count10-zl`, `count3-zh`, `count10-zh`, `count1-zL`, `count3-zL`, `count10-zL`, `pastend-zl`, `pastend-zL`, `pastend-ze-short`, `count-zL-zH`, `ze-scrolled-past-cursor`, `ze-scrolled-cursor-on-screen`, `ze-margin2`, `zs-margin2`, and at the boundary with a margin of 2 `ze-boundary-in`, `ze-boundary-out`, `ze-boundary-out2` (the character of the cursor ends at cell 17, 18, 19: Neovim answers 0, 1, 2), `cjk-ze-odd-cell` (the cursor on a wide character that starts on an odd cell: its END goes in the last column; a `ze` that read its start answers another first column), `wrap-zl`, `wrap-zL`; the rows whose keys hold `zL` or `zH` give Neovim its line numbers (`number` in the table: the ten rows named in the census and `number-2zL`, `number-zL-zH`, `number-3zH`; seen red before the fix of round 4: tmax answered 10 where Neovim answers 12 in a window of 24), and with the line numbers on the other keys still take the text width: `number-zs`, `number-ze`, `number-g$`, `number-g0`, `number-l-move`, `number-left`; the fourth row of `hscroll-497-panes.test.ts` (`zL` in the focused pane of a side-by-side split: half of THAT pane); with the wrap on after a scroll: `wrap-after-zl`, `wrap-after-zh`, `wrap-after-zs`, `wrap-after-ze` (a `zh`, a `zs` or a `ze` that acted there could not be seen: the calculation after a key gives 0 and none of the three moves the cursor when the column falls; the rows hold Neovim's answers) |
| C-6 | A scroll that passes the cursor takes it along into the text the window shows, and never brings it back: `viewport-left-set` puts the cursor `sidescrolloff` cells from the left edge of the window, and when the scroll passes the last character of the CURSOR's line the column comes back to it — a longer line under it does not move the limit. A key that knows where the cursor must end sets it AFTER the scroll: `0` asks the first column of the view first, then goes to the first character of the line, and ends there whatever the margin (the margin of 2 included). | the rows `long-zl`, `pastend-zl`, `pastend-zl-longer-line-below`, `ss5-zl`, `rows-marks-on-scrolled-past-longer-line`; a scroll back that passes the cursor: `zh-pull-margin2` (it is brought in before the right edge, less the margin), `cjk-zh-pull-cut` (to the neighbour of a wide character that does not fit); the cursor left outside by a command, then a key that asks the column the view holds: `cursor-outside-zH` (the primitive moves nothing; the follow before the key has brought the cursor in: Neovim answers the first column 0 and the cursor on the last character); the key `0`: `zero-scrolled`, `zero-past-end`, `zero-scrolled-margin2`, `zero-past-end-margin2`; `scrolledTo` |
| C-7 | The five `g` keys, bound in normal mode with the meanings of Neovim, and the view follows the cursor: `g0` (the leftmost character on the screen, less nothing), `g^` (the first one that is not a blank), `gm` (half the TEXT width to the right: Neovim takes the width of its window less the column of the line numbers, whatever that column), `gM` (half the text of the line; a count from 1 to 100 is a percentage of it, and above 100, as with no count, the cursor goes to half), `g$` (the last cell of the screen line — `g$` takes no margin off, as in Neovim: the margin is kept by the follow after the key, C-4; with a count, count − 1 lines down when the lines do not wrap and count − 1 SCREEN rows when they wrap (Neovim's `nv_screengo`: the last cell of the cursor's screen row; one row down inside the line, else the first row of the next line; it stops on the last line), and no further than the last line); `g0`, `g^` and `gm` take no count, as in Neovim; with wrap on the view does not scroll: `g0`, `g^` and `gm` go to the screen row of the cursor, and `gM` to half the text of the line, on whatever screen row that is (C-2). | the rows `long-g0`, `long-g^`, `long-gm`, `long-gM`, `long-g$`, `count3-gM`, `count90-gM`, `count150-gM` (above 100: half the line, as without a count), `zero-then-gM` (the key `0` before it is no count), `count3-g$`, `count99-g$` (the third line), `count2-g$` (one line down, not two), `count3-g0`, `count3-g^`, `count3-gm` (the first line), `sso2-g$`, `word-g$`, `cjk-g$-cut` (a wide character that does not fit before the right edge: the cursor goes one character back), `wrap-g0`, `wrap-g$`, `wrap-gm`, `cjk-g$`; with the line numbers of Neovim on: `number-gm`, `number-g$`, `number-g0`; with the wrap on, from the first column: `wrap-gM` (read by the place) and `wrap-g^-blanks` (four blanks before the first character: `g^` moves to it); and from the second screen row of a wrapped line, read by the place: `wrap-g0-row-2` (the screen row of the cursor), `wrap-cjk-g$`, `wrap-count5-g$-two-lines` (four rows down is the first row of the second line: its last cell); with a count under wrap, read by the place of the cursor: `wrap-count2-g$`, `wrap-count3-g$`, `wrap-count99-g$`, `wrap-count3-g$-two-lines`, `wrap-count4-g$-two-lines`, `wrap-count99-g$-two-lines`; `g 0`, `g ^`, `g m`, `g M`, `g $` in `motions.tlisp` |
| C-8 | The two settings: `sidescroll-set`, `sidescroll-get`, `sidescrolloff-set`, `sidescrolloff-get` exist; the defaults are 1 and 0; a negative number and a fraction are refused and the setting keeps its value, by default and after it was set (Neovim 0.11.2: `set sidescroll=-1` answers E487, `set sidescroll=2.5` answers E521); the step rounds the first visible column up when the cursor goes right and down when it goes left; `zl` is exact, whatever the step. | the rows named in C-4 and `ss5-zl`; the four rows of the settings in `hscroll-497-table.test.ts` ("the two settings refuse what Neovim refuses"); that the RENDERER reads them: the `l` rows of the second describe of `hscroll-497-render.test.ts` read it alone from the first column with the cursor where the keys put it ("the renderer alone finds Neovim's first visible column"), and with the settings left out six of them are red (`ss0-l-move`, `ss5-l-move`, `sso2-l-move`, `step3-margin1-16l`, `step3-margin1-25l`, `noroom-l-move`; `GRADE/497/mutate-render-settings.out`); the four names in `editor-api-registry.test.ts` and `.chore44-baseline/api-names-static.txt`; the refusal of a negative number, a mutation killed by two rows (`GRADE/497/mutate-settings.out`) |
| C-9 | The marks `>` and `<`. With the setting off: nothing is drawn for a row that goes on past the right edge or that has text to the left, EXCEPT over a wide character that an edge cuts: `<` on the cell it leaves, `>` on the cell it does not fit in. With the setting on: `>` in the last cell when the line goes on (a narrow character makes room for it; a wide character that ends on the last cell does not), `<` over the character at the first visible column, on each of its cells, when text is hidden to the left; no `<` is left when the view is back at the first column; a line that ends before the first visible column shows blanks, whatever the setting. | the rows `marks-off-long`, `marks-on-right`, `marks-on-left`, `marks-on-unscrolled`, `marks-on-back-to-start`, `cjk-cut-right-unscrolled`, `cjk-zl`, `rows-marks-off-short-line-below`, `rows-marks-on-short-line-below`, `rows-marks-on-wide-char-first-column`; the two rows of `hscroll-497-panes.test.ts` (seen red before the fix of round 1); two mutations (a `<` on a line past the first visible column; one `<` instead of two) are killed, one row each; with two side-by-side panes, the buffer of the first with the mode and the buffer of the second without it, each pane draws the marks of ITS buffer, with either pane focused |
| C-10 | The old marks, by the word "Dots then >". With the setting OFF nothing of them is drawn (`...`, `«`, `»` nowhere), also after they were on. With the setting ON: a line that is not scrolled and goes on past the window ends in `..` and `>` — the text under the three cells is not drawn (a wide character that does not fit before them leaves its cell blank); a line that ends before the right edge, or fills it exactly, draws neither; a line scrolled to the side has Neovim's row (no dots); the cursor may stand on the cell of `>` (Neovim draws the mark over the character under the cursor). | the rows `dots-unscrolled`, `dots-narrow`, `dots-wide`, `dots-g$`, `dots-back-to-start`; the pins `dots-none-line-ends`, `dots-none-line-fills`, `dots-off`, `dots-off-after-on`; the scrolled row of `rows-marks-on-short-line-below`; four mutations each killed (the dots with the marks off; the dots when the line ends or fills it; the old `...` without the `>`; `edge-marks-set nil` leaving the marks on); the two rows that say `«` is not drawn (one in `render-block-cursor.test.ts`, one in `viewport-scroll-wrap.test.ts`) pass |
| C-11 | The names: the four of the settings, the three of the measures, `viewport-left-set` (its entry says that the cursor is moved), and the mode's three names (`edge-marks-set`, `edge-marks-mode`, `global-edge-marks-mode`): eleven names, registered in the editor API by this piece (`window-text-width`, the twelfth, is the function of RFC-052: the piece registers it no more, and its entry in the manual is this piece's); `docs/tmax/tlisp.texinfo` has an entry for each of the twelve, and the entry of `edge-marks-set` says what the setting draws (C-10); `tlisp.info` is built again, in one file, and holds the twelve names. | `editor-api-registry.test.ts` (the count), `chore44-baseline-inventory.test.ts` (the primitives: 469 → 476); the entries in `docs/tmax/tlisp.texinfo` ("Editor API --- Terminal & Viewport"); `rg -c -- '^( -- Function| -- Command): <name>( |$)' docs/tmax/tlisp.info` answers 1 for each of the twelve, read as ` -- Function: NAME` or ` -- Command: NAME` (`610c779a`) |
| C-12 | What the change must not break: the files that can see the change pass; those that fail are the failures of `main` by name and no other. `(record)` | the record file, "Evidence": the 140 files of the census, the failures of `main` |
| C-13 | The chain of the end: the three typechecks (`typecheck:src`, `typecheck:test`, plain) exit 0; the full unit suite has the failures of `main` by name and no other; the tmax-use sweep has its known failures and no other; the mutations of the piece are killed (the run is ONCE, at the first 9). `(record)` | the record file, "Evidence" |

## The census of each class

Each member was read in the code on `9a2ec15e` (before) and on the head of the moment (after the change: `59d49c3b`).

| Class | Count | Where the list comes from |
|---|---|---|
| The key set of the issue | 13 keys | The order: `zl`, `zh`, `z<Right>`, `z<Left>`, `zL`, `zH`, `zs`, `ze`, `g0`, `g^`, `gm`, `gM`, `g$`. Before: 4 bound with another meaning (`zl`, `zh` half a window and no count; `zs`; `ze` to the middle), 4 unbound (`zL`, `zH`, `z<Right>`, `z<Left>`), 5 unbound (the `g` keys). After: 13 bound in `motions.tlisp`, one line by key: `rg -n 'key-bind "(z (l|Right|h|Left|L|H|s|e)|g (0|\^|m|M|\$))'` answers 13 lines |
| The other `z` bindings, untouched | 3 + 10 | `rg -n 'key-bind "z ' src/tlisp`: `z t`, `z z`, `z b` (`motions.tlisp`); in markdown mode `z c`, `z o`, `z M`, `z R`, `z 1` to `z 6` (`markdown-mode.tlisp`). The search answers 21 lines on the branch: these 12 and the 13 of the key set less the five `g` keys. None shares its second key with the set |
| The other `g` bindings, untouched | 17 keys, 24 lines | `rg -n '\(key-bind "g ' src/tlisp`: `g g`, `g t`, `g T`, `g h`, `g O`, `g x`, `g b`, `g e`, `g E`, `g _` (`motions.tlisp`), `g X` (`normal.tlisp`), `g i` (`marks.tlisp`), `g ~ ~`, `g u u`, `g U U` (`indent-ops.tlisp`), `g =` in four modes (`lisp`, `go`, `python`, `typescript`), and in markdown mode `g r` and `g h`, `g O`, `g x`, `g b` once more (`markdown-mode.tlisp`). The search answers 24 lines before the change and 29 on the branch (the five `g` keys of the set). Measured live before the change (`key-binding-resolve` on a private socket): none of the five wanted keys resolved, in fundamental and in markdown mode |
| Primitives added | 7 | `src/editor/api/jump-ops.ts`, after its comment `#497: the side-to-side scroll`: `cursor-display-columns`, `column-at-display-column`, `line-display-width`, `sidescroll-set`, `sidescroll-get`, `sidescrolloff-set`, `sidescrolloff-get`; wired in `src/editor/tlisp-api.ts`; `.chore44-baseline/api-names-static.txt` 469 → 476 |
| Primitives changed | 1 | `viewport-left-set` (`jump-ops.ts`): it moves the cursor into the window now; `viewport-left-get` is unchanged |
| Names of the mode of the marks | 3 | `src/tlisp/core/modes/edge-marks-mode.tlisp`: `edge-marks-mode`, `global-edge-marks-mode`, `edge-marks-set`; the mode `edge-marks`, off by default. The first two are commands (they have `(interactive)`), `edge-marks-set` is a function: the manual says so |
| Fields of the config | 2 | `src/core/contracts/editor.ts`: `sidescroll`, `sidescrolloff` (optional; the config travels whole on the wire) |
| Where the first visible column is measured (rounds 2, 5, 6 and 7) | 3 callers, one calculation | `rg -n 'leftAfterKey|followedLeft|textWidthOf|layoutCells|window-text-width' src` and `rg -n 'textWidthOf' src`: ONE calculation gives the width of the text (`textWidthOf`, `horizontal-scroll.ts`). The editor after a key (`editor.ts`, `leftAfterKey`) and the primitive `viewport-left-set` (`jump-ops.ts`, its `textWidth`) ask it with the width of the focused pane from `focusedPaneWidth` (`computeLayout`, as the renderer lays the panes out); the keys ask it through `window-text-width`, the function of RFC-052 (`api/window-ops.ts`: the cell of the current window in `layoutCells()`, which calls the same `computeLayout`). All of them give it the modes IN FORCE (`getCurrentModeState`), the list the renderer draws the gutter from; the renderer computes its own gutter from that list in its older places (`buffer-lines.ts`), and the place of the terminal's cursor (`getCursorScreenOffset`) asks the calculation with the width of the focused pane too (round 7). The fifth and the sixth rows of `hscroll-497-panes.test.ts` read that the keys and the follow give one column — in a side-by-side split, and after a restored workspace and `set nonu` (round 6: until then the function of RFC-052 read the list of the MODEL, which only a restored workspace writes, and took four cells off a pane without a gutter) |
| Where the marks of each pane travel (round 1, finding 3) | 1 record, 6 places | The pattern of `windowWrap` (`rg -n windowWrap src`, 11 lines): the contract (`src/core/contracts/editor.ts`), the editor (`computeWindowEdgeMarks` beside `computeWindowWrap`, `src/editor/editor.ts`), the record of the wire (`src/server/rpc/types.ts`), the two ends of the serialization (`src/server/serialize.ts`), and the renderer (`windowEdgeMarksActive` beside `windowWrapActive`, asked by the pane that is not focused) |
| The places that drew the old marks before the change | 3, now 1 that draws | On `9a2ec15e`, `src/frontend/render/buffer-lines.ts`: the row of `renderSingleWindow` (`...` in the last three cells; `«` and `»` on a scrolled row), `fitToWidthWithScroll`, `cursorRowText`. After: the row is one call of `windowRow`; the dots are made in `cutRow` (`horizontal-scroll.ts`) when the line is not scrolled, the marks are on and the line goes on; `fitToWidthWithScroll` is called by nobody (it was already unused before the change) and still holds a `«`; `cursorRowText` is gone. The fold indicator `... [N lines]` (twice in the file) is not an edge mark and is not touched |
| Tests that hold the old marks in their text | 6 files | `rg -l '«|»' test/unit`: `help-scroll-449`, `render-block-cursor`, `scrolled-row-block-cursor`, `search-face-422`, `selection-face-421`, `viewport-scroll-wrap`. Two assert that `«` is NOT drawn (one row in `render-block-cursor.test.ts`, one in `viewport-scroll-wrap.test.ts`); the others speak of it in a comment or a title. Before the change seven files held the marks and some expected them |
| The files that can see the change | 141 | `GRADE/497/files-of.ts` (not committed; `files-all.txt`): the list of the first session (77, by the names of the scroll, the marks and the help), every file under `test/unit` that calls an entry of the renderer or names the marks, the scroll or the wrap (64, by `rg`: 27 that the first list did not hold — among them `visual-line-mode.test.ts`, whose three rows took the old `...` for their proof that a pane clips), every file under `test/unit` that reads the manual or its built info (18, by `rg`: the piece changes `docs/tmax/tlisp.texinfo` and `tlisp.info`, and 16 of their readers were in no list before round 4), every test that records the commands, the callables or a rule on the docstrings (36, by `rg`: the piece adds 9 commands and 17 callables), and the four files of the piece. Two files whose red is the red of `main` are run apart (139 files run). The four numbers were 61, 17, 19 and 138 on 2026-12-16; they were measured again on 2026-12-17 after the rebase on `main` `1a91795d` |
| The table of Neovim | 145 rows | `test/fixtures/hscroll-497/expected-table.json`: 56 of steps 3 to 5, 23 added on 2026-12-16 in the morning, 9 for the marks, 5 for the middle when the margin leaves no room on both sides, 10 after round 2 (3 of `ze` at the boundary, 5 of the `g` keys with a count, 2 of a wide character under the dots), 11 after round 3 (4 of the key `0`, 6 of `g$` with a count under wrap, 1 at the boundary of half the window), 18 after round 4 (10 with the line numbers of Neovim on, 6 with the wrap turned on after a scroll, `wrap-gM` and `wrap-g^-blanks`), 6 after round 5 (two branches the grader named and four the coach did: `gM` with a count above 100 and `gM` after the key `0`, `ze` on a wide character, `g$` with a wide character that does not fit, and with the wrap on `g0` and `g$` from the second screen row of a wrapped line), 2 after round 6 (Neovim WITHOUT its column of line numbers on a line of 199 characters in a window of 80: `nonumber-g$`, `nonumber-gm`), 5 at the end (the rows that the mutation run of the first 9 named: `count2-g$`, `zh-pull-margin2`, `cjk-zh-pull-cut`, `cursor-outside-zH`, `wrap-count5-g$-two-lines`). By what they hold (`scratch-hscroll/census-497.ts`, which counts them from the table): 3 with a tab (Q-3), 4 that ask for whole rows and 11 more that ask for them with the marks, 22 with wrap on (6 with it turned on after a scroll), 29 with a step or a margin that is not the default, 20 with the line numbers of Neovim on, 10 read by the place of the cursor alone, 16 with the marks on (the script answers 17: it reads the text of the setting, and one row turns them on and off again; the others have them off by default) |
| Neovim's answers that the four cells of a row cannot show | 4 rows | The rows `rows-*`: a case asks for whole rows (`wholeRows`); the answer then holds every row of the text area |
| The rows that give Neovim its line numbers (round 4, and the end) | 21 rows | `case.number` of the table, counted by `scratch-hscroll/census-497.ts`: the ten rows whose keys hold `zL` or `zH` before round 4, and the ten rows `number-*`. Without it the window of Neovim is the text area alone where the terminal of tmax has its gutter of 4 cells, and no row tells half of the text from half of the whole window: `zL` and `zH` alone are measured in the whole window. A test of the editor file refuses a row whose keys hold one of them without it |
| The rows with the wrap turned on after a scroll (round 4) | 6 rows | `case.wrapAfter` of the table: Neovim by `set wrap` between the two parts of the keys, tmax by the keys `SPC v`: `wrap-after-scroll`, `wrap-after-zl`, `wrap-after-zh`, `wrap-after-zs`, `wrap-after-ze`, `wrap-after-g$` |
| The rows read by the place of the cursor alone (rounds 3 to 5, and the end) | 10 rows | `rg -c 'textOnly: true' test/fixtures/hscroll-497/gen-table.ts`: the cursor leaves the first screen row of a wrapped line, and tmax wraps at word boundaries where Neovim wraps at cells. Neovim's answer carries the cursor's line and character for every row (`cursorLine`, `cursorChar`); the editor file compares them for every row (`wrap-gM` joined them in round 4, `wrap-g0-row-2` and `wrap-cjk-g$` in round 5) |
| The cells of the table that are not Neovim's | 7 rows, 23 cells | The seven rows with the dots (`rg -c tmaxCells test/fixtures/hscroll-497/gen-table.ts` answers 9: the seven rows and two comments that name it): five name 3 cells each (the two dots and `>`: columns 18 to 20, 10 to 12 or 11 to 13) and the two of a blank cell name 4 (the blank, the two dots and `>`); the four pins name none. The answer tmax must give is Neovim's answer with these cells (`expectedOf` in the helper) |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the text: it is
put to the user before round 1.

- **Q-1 The old marks and the new ones in the same cells.** (asked until 2026-12-16 13:15.) Measured: every cell of
  `«` is a cell of `<` (the first cell of a scrolled row with text hidden to the left) and every cell of `»` is a cell
  of `>` (the last cell of a row that goes on); the table says `<` and `>` there (`marks-on-left`, `marks-on-right`).
  `...` has two cells of its own (the third and the second before the last of a long row that is not scrolled; its
  last cell is `>`: `marks-on-unscrolled`), so the only place old and new fit side by side is `..>` on such a row.
  The lead put three choices to the user at about 03:55 on 2026-12-16. State: DECIDED 2026-12-16, 13:15:
  "Dots then > (Recommended)" — built as C-10 (`3fbdb1bc`), in `cutRow` of `horizontal-scroll.ts`, where the marks
  are made.
- **Q-2 The names of the settings.** `sidescroll-set`/`-get`, `sidescrolloff-set`/`-get`, `edge-marks-set`
  (with the mode `edge-marks`, `edge-marks-mode`, `global-edge-marks-mode`). They are what the table calls
  (`settingsTmax` is in every row) since 2026-12-15; the spec can name them otherwise only by making the
  table again, and the tests follow. Recommended: keep. State: the tab's choice; no word against it.
- **Q-3 The rows with a tab (3).** `tab-zl`, `tab-zs`, `tab-g$` need a tab with a width of its own (Neovim
  counts it to the next multiple of 8; in tmax a tab is a character of one cell and the terminal places it
  by its own stops). The trial was applied and measured on 2026-12-16 (`scratch-hscroll/tab-trial.patch`,
  `tab-compare.ts`, `tab-frame.ts`, not committed): the three rows MATCH through the real client, at the
  price of a change of the renderer outside the scroll — a row that is NOT scrolled draws its tabs as
  spaces (before: the tab character), and a highlight after a tab lands three cells to the left of its text
  (the span of `col2` paints `   c`), which needs an index map between the line and the row. State: DECIDED by the lead's
  rule of 00:57 — OUT of this issue, the three rows stay skipped with their reason in the two files
  (`tabRowReasonOf`), and a new issue carries them: the lead accepted OUT on 2026-12-16 at 04:26: the issue is
  #503, which names the patch of the trial (`scratch-hscroll/tab-trial.patch`).
- **Q-4 The two files of the tab on the branch.** (asks until 2026-12-16 04:26.) `HSCROLL-ORDER.md` and `HSCROLL-HANDOFF.md` are
  committed on `issue-497` (`f0364985`, `f1b66f1e`); in #490 the order was not committed. (a) they land on
  `main` with the piece; (b) they are left out at the rebase and kept in the captures of the lead.
  Recommended: (b). State: DECIDED 2026-12-16, 04:26, by the lead: (b) — "an order and a record are the
  papers of a tab, not of the repository"; both files are left out at the rebase before the push and stay in
  the worktree, untracked, from then on.
- **Q-5 The dots stand on the rows that are NOT scrolled only.** The word of the user is "a long line that goes on
  ends in `..>`" (the label "Dots then >", 2026-12-16 13:15). The READING of the lead (2026-12-16, 13:56; not a
  word of the user): the dots stand on the rows that are not scrolled; a scrolled row is the row of Neovim
  (the marks for left and right, no dots), so every row of the table equals Neovim's — and it is how the
  choice was put to the user ("an unscrolled long line ends in `..>`"). Built as that. The other reading — the
  dots on every row that goes on — would put `..` on two cells where Neovim draws text in 5 rows of the table
  (`marks-on-left`, `marks-on-right`, `rows-marks-on-short-line-below`, `rows-marks-on-scrolled-past-longer-line`,
  `rows-marks-on-wide-char-first-column`). State: CONFIRMED by the lead, 2026-12-16, 13:56.

## Out of this piece

- **A tab with a width of its own** (Q-3): a display model of tab stops in the width module, for the rows
  that wrap as well as for those that do not, with an index map for the highlights. for the cursor a tab is one cell and for the width of a line (`line-display-width`) no cell (measured at the end of the loop). SPEC-242 left tab stops
  out.
- **`g<Home>` and `g<End>`**: in Neovim they are `g0` and `g$` for an operator (`:h g<Home>`). They are not in
  the key set of the issue and are not bound.
- **A first visible column for each window**: the column is ONE value for the editor today, as before the change.
  It is measured in the columns of the pane of the focused window (C-4); the other panes draw from their own
  record, as before. A column of each window, kept when the focus moves, is another piece.
- **The wrap of a long line at word boundaries.** tmax breaks a wrapped line at word boundaries; Neovim breaks it
  at fixed cells (and shows the space of a break at the start of the next row). So in a buffer that wraps, a cursor
  beyond the first screen row of its line has another column on the screen and its row other cells than Neovim's.
  The wrapper is from before this piece; the rows whose cursor is there are compared by the place of the cursor in
  the text (C-2).
- **The column held between a command of the daemon and the next key.** Neovim sets its first visible column to 0 the
  moment 'wrap' is set (`option.c`, `did_set_wrap`). tmax holds the column of the scroll until a key asks the
  calculation (C-4): by a key the wrap comes on inside a key, so the column is 0 right after it. When a command of
  the daemon turns the mode on (`tmax -e`), the renderer draws from 0 at once but the editor keeps the old column,
  and a second command that turns the mode off brings it back, where Neovim stays at 0 (measured 2026-12-16 in
  the record of round 4). The modes are changed in place by their own primitives, outside the scroll: not this piece.
- **The edge of the pane in the place of the terminal's cursor.** `getCursorScreenOffset` (`src/frontend/render/buffer-lines.ts`) answers
  a column counted from the start of the terminal and a row from its top: in a split the cursor of the terminal lands in
  another pane, even after a key (measured: column 22 where the block is painted at terminal column 66). It was so before
  this piece, which reads the width of the focused pane for the cell (round 7) and does not add the edge of the pane.
  Outside the scroll; named to the lead, not touched.
- **The gate of the wiki display reads the list of the model.** `src/editor/api/cursor-ops.ts` reads the minor modes of the MODEL
  for the gate of the wiki display, as `window-text-width` did before round 6: in an editor started with a restored
  workspace, after a mode is turned off, the gate reads the old list. It is outside the scroll; named to the lead, not
  touched here.
- **A scroll of the mouse or of the horizontal bar**: no such motion exists in tmax.

## Where the rest is

- The record of the run: `RECORD-497-horizontal-scroll.md`.
- The order of the tab: `HSCROLL-ORDER.md`; the record of the work: `HSCROLL-HANDOFF.md` (both on the
  branch, Q-4).
- The evidence: `scratch-hscroll/` (not committed); `GRADE/497/` when the rounds begin (not committed).
- The probes of Neovim: `test/fixtures/hscroll-497/probe-row.ts` and its `.out`; the source of the three
  files of Neovim under `scratch-hscroll/nvim-src/` (the tag v0.11.2).
