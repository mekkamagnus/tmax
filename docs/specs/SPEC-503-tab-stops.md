# SPEC-503 — A tab counts to the next tab stop in the width of a row (#503)

Status: graded 9 of 10 in round 3 (2026-12-17, 21:18, on `d39dc5f1`; the loop stopped at its first 9), branch
`issue-503`; the three LOW findings of that round are fixed after the grade and not graded (`8cd40a8c`)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the record file:
`RECORD-503-tab-stops.md` beside this file. This file changes only when the goal, a criterion, a decision, the
census, a point under Open, a point under "Out of this piece" or "Where the rest is" changes, or its Status.
Rule: `rules/specs.md`.

Written 2026-12-17 from the text of the issue, on `main` `40705f2f` (the branch `issue-503` starts there). The
measurements behind the census and the Open points are in the record, under "Measured before round 1"; where a
number is not measured it says so. The order of the tab is `TAB503-ORDER.md` (not committed).

## Goal

A tab in a line of a buffer has a width of its own on the screen, as in Neovim 0.11.2: it covers the cells from
the one it starts on to the next multiple of the width of a tab. Every place that measures a row — the cells of
the row, the column of the cursor on the screen, the first visible column, the cells a highlight paints — counts
it so, from one model in the width module that carries the map between the line and the row. The width of a tab
is a setting of the editor, `tab-width`, 8 by default (the decisions of the user). The three rows of the table
of #497 that hold a tab equal Neovim's answers through the real client, and the rows that wrap follow the same
model (Q-5).

## Decisions of the user

The labels are quoted; the place is the dialog of the lead (`/ask-user-question`), written at the end of the order
(`TAB503-ORDER.md`).

- 2026-12-17, about 13:08, the default of the width of a tab: "8, as Neovim" — the option (a) of Q-2.
- 2026-12-17, about 13:08, the five other points: "All first options" — Q-1 one editor setting `tab-width` (the
  Lisp variable of the same name becomes it; the indent number stays separate); Q-3 a tab is drawn as blank cells
  the editor computes; Q-4 the cursor sits on the last cell of a tab, one cell wide; Q-5 the same rule on lines
  that wrap; Q-6 the five old tests are rewritten to the new behaviour (a sixth was found at the build and is
  rewritten like them).
- 2026-12-17, about 13:12, a rule for every piece: "Recommended options at once" — a question for the user no
  longer stops a piece: the questions are posted with their recommended options, each point under Open is written
  as built on the recommended option, and the piece goes on at once on the recommended options (never twelve
  hours of waiting). An answer of the user that differs is a change the lead brings.

Words of the lead that rule the piece (not decisions of the user; kept here so a round reads them once):

- 2026-12-16, 00:57 (in `SPEC-497`, Q-3): the rows with a tab are OUT of #497 — a tab with a width of its own is
  a display model for tab stops in the width module, a change of the renderer outside the scroll — and #503 is
  its issue. The trial of the tab (`tab-trial.patch` in the worktree of #497, never committed) is its head start:
  read, not applied blind.
- 2026-12-17, about 13:08 (the lead, in the pane): the user has answered the six questions (the decisions below):
  round 1 begins now.
- 2026-12-17, 13:25 (the lead, a note at the end of the order): by the word of the user ("remove tabs whose
  work is complete whenever possible") the tab `work-hscroll` is closed and its worktree removed; the trial of
  the tab stops is kept byte for byte in the captures of the lead ("Where the rest is" names the path).
- 2026-12-17, about 10:25 (the lead, in the pane): the user is not there to answer yet; the tab goes on NOW with
  steps 4 and 5 on the FIRST option of each point and pushes the branch under its own name; round 1 waits for the
  answers or begins at the deadline (about 22:10). The tmux server the tab started by accident stays as it is: the
  user decides.
- 2026-12-17, about 09:30 (`TAB503-ORDER.md`): the bar is 9 and the loop stops at the first 9; ten rounds at most;
  the grader is `glm-5.4[1m]`, and below 9 a coach first (`glm-5.4[1m]`, ONE line by finding), read against the
  code; the headless verifier and coach are ALWAYS `glm-5.4[1m]`. The least change that is a display model for tab
  stops in the width module (an index map between the line and the row). The cursor of a split counted from the
  start of the terminal is known and is not this piece.

## The design (the decisions of the user, as the code stands)

1. **ONE model, in the width module** (`src/frontend/render/width.ts`). A tab that starts on cell C covers
   `tabWidth − (C % tabWidth)` cells. The module answers two questions from it: the cells of the characters of a
   text (each character, the cell it starts on, its width), and the DISPLAY TEXT of a line — its tabs as the blanks
   they cover — with the map from a column of the line to an index of the display text and back. A line without a
   tab is its own display text (nothing is built for it). `stringWidth` does not change: a tab is 0 cells there,
   as Bun answers (pinned by `render-width-answers.test.ts`): it is the answer for a character that has no place.
2. **The display text is made at the doors that read a line for the screen**, as the wiki-link transform is
   (`transformWikiLine`: a text, a map of the column, the spans): the wiki transform first, then the tabs. The
   doors are: the row of a buffer that does not wrap (`renderSingleWindow`), the rows of a buffer that wraps
   (`renderSingleWindowWrapped` and the helpers that count rows, advance the top and place the cursor:
   `makeRowsOfDisplay`, `advanceWrappedTop`, `getWrappedViewportTop`, `getWrappedCursorRow`,
   `getWrappedCursorColumn`, `wrappedSegOf`), the place of the terminal's cursor (`getCursorScreenOffset`), the
   first visible column (`getVisibleViewportLeft`) and the count of rows on the wire (`src/server/serialize.ts`).
   Behind a door, the scroll module (`horizontal-scroll.ts`) and the painting (`windowRow`, `cutRow`,
   `spansOfRow`, `applyHighlights`, the block) read the display text: no tab reaches them.
3. **The spans are given in the indexes of the display text**: a span of the line is mapped by the same map
   before the row cuts it. A highlight after a tab paints the cells of its own characters.
4. **The cursor inside a tab** (decided, Q-4): the cells of the cursor's character are the start and the end of the tab
   (`cursorCellsOf`: `{start, end}`, as for a wide character), and the column of the cursor on the screen is its
   END — the rule of Neovim (`virtcol` and `wincol` are the last cell of a tab). The block is one cell there.
5. **The first visible column** asks the same cells: `followLeft` with `{start, end}` of the tab; `zs` puts its
   start in the first column; `viewport-left-set` moves the cursor by `columnAtCell` (a cell inside a tab is the
   tab). `line-display-width` is the width of the line in cells, a tab counted.
6. **The setting** (decided, Q-1): a field of the editor config as the two of #497, whole, from 1 to 9999 (the cap of Neovim) (`sidescroll`, `sidescrolloff`: optional,
   absent in a config written before, the config travels whole on the wire and is saved with the workspace), read
   by one function (`tabWidthOf`), written and read by two primitives (`tab-width-set`, `tab-width-get`). The
   T-Lisp side goes through them: `set-tab-width` (the command `:set ts=N` reaches), `insert-tab`.
7. **What T-Lisp measures of a row** goes through the same model (round 2): `string-display-width` gives the cells a text takes as the renderer draws a line, a tab by its cells (in an editor by the width of a tab of the config; in the interpreter alone by the default). A text that begins on another cell of a row — a cell of a table of markdown — is measured behind as many blanks as that cell, less their width (`md-table-width-at`; the widths of the columns of a table are computed from the left, where the cell of each column is known). The builtin takes one string, as before: the guard of the reference of the standalone holds every name of its piece to one calling form.
8. **Under wrap** (decided, Q-5): the rows of a wrapped line are rows of the display text. A break of the wrap may fall
   inside the blanks of a tab, as Neovim cuts a tab across two rows.

## Criteria

The answers that are compared with Neovim are Neovim's, from `test/fixtures/hscroll-497/expected-table.json`
(made by `gen-table.ts`). Nothing in a test says what such an answer should be.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The three rows of the table of #497 that hold a tab (`tab-zl`, `tab-zs`, `tab-g$`) pass through the REAL client (a daemon of the process, the client in a pseudo-terminal, the keys written to the terminal), and are skipped in none of the files of #497 any more: `tabRowReasonOf` and `TAB_ROWS_IN_SCOPE` are gone from `test/`. | `hscroll-497-client.test.ts` (the three rows in `RUN`), `hscroll-497-render.test.ts`, `hscroll-497-table.test.ts`: 0 rows skipped for a tab (`rg -c -e tabRowReasonOf -e TAB_ROWS_IN_SCOPE test` answers nothing) |
| C-2 | A tab covers the cells from the one it starts on to the next multiple of the width of a tab, in the ROW: the text of a row holds no tab character, the row is exactly the width of the text area in cells, and the characters before and after a tab stand on the cells Neovim puts them — on a row that is not scrolled, on a scrolled row, with the edge marks off and on, in a pane beside another, and in a buffer that wraps (the rows a tab is cut across). | `hscroll-497-render.test.ts` and `hscroll-497-table.test.ts` (the three rows, and the rows added for #503: `tab-rows`, `tab-ts4-rows`, `tab-wrap-rows`); `test/unit/tab-stops-503.test.ts` |
| C-3 | The cursor's column on the screen and the first visible column count a tab to the next multiple of its width: the column of the cursor on a tab is its last cell (Q-4), before a tab it is the cell of its character; the follow keeps the cursor's character in the window by the tab's first and last cell; `viewport-left-set`, `cursor-display-columns`, `column-at-display-column` (a cell inside a tab is the tab) and `line-display-width` count the same cells; in a buffer that wraps too. So does every place where T-Lisp measures a row of a buffer (round 2): the walk that counts the screen rows of a line (`Ng$` under wrap, `hscroll-screen-rows-down`) and the cells of a table of markdown ask `string-display-width`, which gives the answer the renderer gives — a tab is its cells, by the width of a tab of the editor. When the last cell of the window is the first cell of a tab that passes the right edge, `g$` keeps the cursor on the tab and the view follows by its last cell (as Neovim: only a character of two cells is stepped back). | the three rows in `hscroll-497-table.test.ts` and `hscroll-497-client.test.ts`; `tab-ts4-*` in the same files; `test/unit/tab-stops-503.test.ts`; the row of `hscroll-497-panes.test.ts` rewritten (Q-6); the seven rows of round 2 in the same files (`tab-wrap-count2-g$`, `tab-marks-cut`, `tab-g0-cut`, `tab-gm-cut`, `tab-gM-cut`, `tab-g$-cut`, `tab-follow-cut`; the last three but `tab-g0-cut`, `tab-gm-cut` and `tab-gM-cut` through the real client too); in `test/unit/tab-stops-503.test.ts`: "a tab cut by the left edge of a scrolled row", "the cursor past the end of a line with tabs", "a pipe table of markdown with a tab in a cell", the two rows of `string-display-width` |
| C-4 | A highlight after a tab paints its own text: a span over characters after a tab is painted on the cells of those characters and on no other, with the characters of several widths before it; so are the background of the selection, a match of the search and the ghost text; on a row that is not scrolled, on a scrolled row, and on each row of a wrapped line. | `test/unit/tab-stops-503.test.ts`; the row V-6 of `selection-face-421.test.ts` rewritten (Q-6) |
| C-5 | The setting exists under the name chosen (Q-1): `<name>-set` and `<name>-get` are primitives of the editor API; its default is the number chosen (Q-2); the multiple follows it in the row, in the cursor's column and in the first visible column; a negative number, zero, a fraction and a number above 9999 are refused and the setting keeps its value (as Neovim: E487, E521, E474; 9999 is taken); a width brought by the wire or by a file of a workspace outside 1 to 9999 is read as the default; a width of 1 makes a tab one cell; `set-tab-width` and `:set ts=N` write the same setting and `insert-tab` reads it. | the rows `tab-ts4-zl`, `tab-ts4-zs`, `tab-ts4-g$`, `tab-ts4-gM` (Neovim by `set tabstop=4`) in `hscroll-497-render.test.ts`, `hscroll-497-table.test.ts` and `hscroll-497-client.test.ts` (keys follow the setting there: through the real client a setting draws no new frame until a key comes), and `tab-ts4-rows` in the renderer and the editor files alone; the cap, the width 1 and the config from the wire in `test/unit/tab-stops-503.test.ts` ("the largest width of a tab is 9999" and the row after it); `editor-api-registry.test.ts`, `chore44-baseline-inventory.test.ts` (the two names, by a measure) |
| C-6 | The block cursor on a tab is ONE cell, on the last cell of the tab, and the terminal's cursor is on that cell; `l` and `h` cross a tab as one character. | the row "`l` crosses a tab as one character" of `test/unit/tab-stops-503.test.ts` (by the keys, the character of the cursor and the column of the terminal's cursor each time); the block on a tab in the same file; `tab-zl`, `tab-zs` through the real client |
| C-7 | What does not change: `stringWidth("\t")` is 0; a line without a tab is drawn, measured and painted as before (every row of the table of #497 without a tab passes as it did); the text of a buffer keeps its tab (nothing is written to the buffer). | `render-width-answers.test.ts`; the 142 rows without a tab of the table (145 less the 3) in the renderer file; the tests that hold a tab in the text of a buffer (`t2-minor-modes`, `vim-dispatch`, `word-navigation`, `line-navigation`: not touched; the one row of `expandtab` that pinned the default 4 sets it now) |
| C-8 | The names: the two primitives are in the editor API (the count of `editor-api-registry.test.ts` and the list `.chore44-baseline/api-names-static.txt`, both measured in an editor of the tree); `docs/tmax/tlisp.texinfo` has an entry for each and the entry of the setting says what it moves (the row, the cursor, the first visible column), its cap (1 to 9999) and that `insert-tab` counts in characters from the start of the line; no example of the manual shows `tab-width` as a variable to write; `tlisp.info` is built again, in one file, and holds the names. `string-display-width` is an entry of the editor API since round 2 (it was a builtin of the stdlib; in an editor the entry answers by the width of a tab of the config): the count of the API is 481, and its entry in the manual says that a tab covers the cells to the next multiple of the width of a tab. | `editor-api-registry.test.ts` (481), `chore44-baseline-inventory.test.ts`; `rg -c -- '^ -- (Function\|Command): <name>( \|$)' docs/tmax/tlisp.info` answers 1 for each name, read as ` -- Function: NAME` or ` -- Command: NAME` (as `SPEC-497` writes it: the two bars in the search are alternations); `test/unit/tlisp-reference-469.test.ts` (the entry of `string-display-width`: its examples give what it says, in the standalone and in the editor) |
| C-9 | What the change must not break: the files that can see the change pass; those that fail are the failures of `main` by name and no other. `(record)` | the record file, "Evidence": the files of the census, the failures of `main` |
| C-10 | The chain of the end: the three typechecks (`typecheck:src`, `typecheck:test`, plain) exit 0; the full unit suite has the failures of `main` by name and no other; the tmax-use sweep has its known failures and no other; the mutations of the piece are killed (the run is ONCE, at the first 9). `(record)` | the record file, "Evidence" |

Every criterion keeps its ID; a criterion that must change is changed in a commit of its own that says why.

## The census of each class

Read in the code on `main` `40705f2f`, BEFORE the change (a line number is one of that commit). The classes are
those of the order (step 2); the counts come from the searches named beside them.

| Class | Count | Where the list comes from |
|---|---|---|
| The rows of the table of #497 | 145 | `jq length test/fixtures/hscroll-497/expected-table.json`; 3 hold a tab (`jq '[.[]\|select(.case.lines\|join("")\|contains("\\t"))]\|length'`) |
| The places that SKIP the three rows | 3 files, 8 lines | `rg -c tabRowReasonOf test`: `test/helpers/hscroll-497.ts` (1: the definition, line 243), `hscroll-497-render.test.ts` (4: the import, line 112, line 114, line 169), `hscroll-497-table.test.ts` (3: the import, line 60, line 174 to 176 by their strings); and `TAB_ROWS_IN_SCOPE` (`hscroll-497-table.test.ts`, lines 17, 44, 60) |
| A. The width of a ROW of a buffer that does not wrap | 4 places | `horizontal-scroll.ts`: `unitsOf` (line 68: a tab is ONE cell for the scroll, line 73), `windowRow` (line 212: `stringWidth(line)` against the first visible column), `cutRow` (lines 228 to 251: `sliceToVisualWidth`, `stringWidth` — a tab is 0 cells and a character of the row text); `jump-ops.ts` `line-display-width` (line 724: `stringWidth`, a tab 0 cells) |
| A. The width of a ROW of a buffer that wraps | 9 places | `buffer-lines.ts`: `wrapLine` (1040: lines 1053, 1056, 1057, 1082), `pieceRows` (1006), `tableWrapBreaks` (939: line 953), `wrapDisplayLine` (1016), `shownCharsOf` (612), `makeRowsOfDisplay` (147), `advanceWrappedTop` (174: line 187, without its override), `renderSingleWindowWrapped` (1240: `fitToWidth` of a row; 1214: the widths of the rows), and `src/server/serialize.ts` (261: `Bun.stringWidth(text) / cw`, the rows a line takes on the wire) |
| A. The width of a text that is NOT a row of a buffer | 11 files | `rg -c 'stringWidth\(' src`: `which-key-overlay.ts` (7), `status-line.ts` (3), `steep/oolong/table.ts` (2), `tab-bar.ts` (2), `minibuffer.ts` (2), `editor/api/describe-ops.ts` (2), `tlisp/stdlib.ts` (1: `string-display-width`), `steep/oolong/wrap.ts` (1) — and, before round 2, `tlisp/stdlib.ts` (1: `string-display-width`), which the next row takes back into the piece; with `sliceToVisualWidth`: `client/tui-client.ts` (151, 157), `render/capture-frame.ts` (90, 162), `command-input.ts`. Not this piece (O-2) |
| B. The column of the cursor on the screen | 13 places | `width.ts`: `cursorCellOf` (217; `cursorCells`, 227: a tab as one blank), `cursorUnitWidth` (232: one cell), `tokenizeRow` (182: a token of a tab, width 0); `horizontal-scroll.ts`: `cursorCellsOf` (83), `cursorIndexInRow` (255), `columnAtCell` (91); `buffer-lines.ts`: `getCursorScreenOffset` (332: lines 392 and 393), `blockCellOf` (233), `renderWithBlockCursorAnsi` (659: line 671), `renderSingleWindow` (870 and 883), `renderSingleWindowWrapped` (1207 to 1231), `wrappedSegOf` (264), `getWrappedCursorRow` (285), `getWrappedCursorColumn` (312), `renderWithGhost` (749: line 766) with `appendTokensWithin` (716); the frontends that ask: `src/client/tui-client.ts` (182, 184), `src/steep/assam.ts` (75); the primitives: `cursor-display-columns` (`jump-ops.ts` 713), `column-at-display-column` (719) |
| C. The first visible column | 6 places | `horizontal-scroll.ts`: `followLeft` (110), `leftAfterKey` (130), `followedLeft` (144), `scrolledTo` (157); `buffer-lines.ts`: `getVisibleViewportLeft` (221; asked at 330 and 1373; the pane that is not focused reads `win.viewportLeft`, 1374); `src/editor/editor.ts`: `followTheCursor` (2834; asked at 2855 and 2919); the primitives `viewport-left-set` (`jump-ops.ts` 685) and `viewport-left-get` (677); the keys that ask them: `src/tlisp/core/commands/motions.tlisp` (168, 178, 188, 198, 208 to 209, 219 to 220) and `src/tlisp/core/bindings/normal.tlisp` (181) |
| D. A highlight takes a span of a row | 8 places | `horizontal-scroll.ts`: `spansOfRow` (262: by string index, moved by `row.from` and `row.lead`); `buffer-lines.ts`: `clampSpans` (568) with `applyHighlights` (517) and the row (881 to 883), `spansOfWrappedRow` (591) with `rowOffsets` (1195 to 1200) and the row (1247 to 1248), `selectionSpanOf` (408) with `underSpansOf` (446), `appendTokensWithin` (716) and `renderWithGhost` (749: a styled row cut by cells), and the wiki transform that maps a span (`src/frontend/render/wiki-display.ts`, `transformWikiLine`: 195; 7 call sites — `buffer-lines.ts` 137, 255, 378, 859, 1141, 1183 and `src/server/serialize.ts` 251). The makers of the spans write in the indexes of the line: `src/syntax/highlight-buffer.ts`, `src/syntax/faces.ts`, `src/syntax/wiki-link-faces.ts`, `src/render/flash-merge.ts`, `src/core/buffer-faces.ts` |
| The display text with a map of the column that exists (the door the model goes through) | 1 transform, 7 call sites | `transformWikiLine` (`rg -c 'transformWikiLine\(' src`): the list of the line above |
| The settings of the width of a tab that exist today | 2, neither on the screen | (1) `EditorConfig.tabSize` (`src/core/contracts/editor.ts` 27; 4 by default, 1 to 8 by `Validators.editorConfig`, lines 396 to 412; read by `src/editor/api/indent-ops.ts` 130: the column of an indent). (2) `tab-width` of T-Lisp (`src/tlisp/core/commands/insert-entries.tlisp` 12: a module-local `defvar`, 4; read by `insert-tab`, line 101, for the spaces it inserts with `expand-tabs`; written by `set-tab-width`, 22, that `:set ts=N` reaches — `src/tlisp/core/commands/command-line.tlisp` 127 to 128; there is no getter) |
| The settings of #497, the pattern of a setting | 2 | `sidescroll`, `sidescrolloff` (`src/core/contracts/editor.ts` 36 and 38; `jump-ops.ts` 731 to 741: `setSetting`; `horizontal-scroll.ts` 39 and 40: the reader of each) |
| The files of TypeScript under `test/` and `tmax-use/` that hold a tab | 33 files | `rg -l -F '\t' test tmax-use --glob '*.ts'`: `GRADE/503/census-tests-tab-escape.txt` (not committed). They are: the 5 files with the pins, the 24 tests below, the helper `test/helpers/hscroll-497.ts`, the 2 fixtures of `test/fixtures/hscroll-497/` and one file of source, `tmax-use/src/keys.ts`. No such file holds a literal tab character (`rg -l -e $'\t' …`: nothing), and no playbook holds a tab in a line of a buffer (`rg -n -i 'tab\|\\t' tmax-use --glob '*.yaml'`: the key `<Tab>` and the tabs of a tab bar only) |
| … of them, the rows that PIN the model of today (a tab is one cell for the cursor, the character in the row, 4 as the width of a tab) | 6 rows, 5 files | `test/unit/render-block-cursor.test.ts` (the describe "#379 — a tab is one cell for the cursor, as before": 2 rows, lines 406 and 412), `test/unit/selection-face-421.test.ts` (V-6, line 571: "the editor writes the tab as it is"), `test/unit/hscroll-497-panes.test.ts` (line 258: the row that kills a mutation of #497), `test/unit/render-width-answers.test.ts` (line 53: `stringWidth("\t")` is 0), `test/unit/expandtab.test.ts` (line 69, ":set et enables spaces; :set noet reverts to tab": four spaces by the default 4 of the `defvar`; found at the build, 2026-12-17 11:20: seen red with its old assertion on the new code, `GRADE/503/names-expandtab.log`) |
| … of them, the tests that hold a tab in the TEXT of a buffer, a KEY or a TOKEN (not touched) | 24 files | the rest of the list: `t2-minor-modes`, `vim-dispatch`, `major-mode-key-precedence`, `edit-units-typing`, `word-navigation`, `line-navigation`, `key-names-448`, `search-keys-431`, `ansi-parser`, `tokenizer`, `lisp-colours-415`, `mode-page-445`, `format-434`, `variable-page-425`, `steep-input`, `fikra-backend-ollama`, `adw-flow`, `adw-trigger`, `tlisp-reference-469`, `tmax-use/capture`, `tmax-use/keys`, `capture-meta-411`, `capture-size-411`, `help-quit` |
| The names of the editor API | 478 | `test/unit/editor-api-registry.test.ts` line 93 (`live.length`); the list `.chore44-baseline/api-names-static.txt` (476 names and lines of history: `sidescroll-set` to `sidescrolloff-get` are its last four). AFTER the piece: 481 (`tab-width-set`, `tab-width-get`, `string-display-width`) |
| A. The readers of a row of a buffer in T-LISP that the census of the first writing filed as texts (round 2) | 3 readers, 1 builtin | `rg -n 'string-display-width' src`: `src/tlisp/core/commands/motions.tlisp` (`hscroll-screen-rows-down`: the width of a buffer line, for `Ng$` under wrap), `src/tlisp/core/commands/markdown/tables.tlisp` (`md-table-widths-of`, `md-table-pad-cell`: a cell of a table); and the builtin `string-display-width` (`src/tlisp/stdlib.ts`; an entry of the API with the same name since round 2). The other callers measure texts that are not rows: `describe.tlisp` (a name) |
| The files that can see the change | 161 | `GRADE/503/files-of.ts` (not committed): the 141 of the list of #497 (`GRADE/497/files-all.txt` in the captures of the lead), 20 more found by `rg` under `test/unit` and `tmax-use`: 10 that call the width module, the wrap, the wire or a measure of the scroll, or name the setting of a tab and its door (the file of the piece among them), and 13 that hold a tab in their source, 3 of them in both groups. Three of the 161 are run APART (`files-apart.txt`), as #497 ran two apart: `chore44-baseline-inventory.test.ts` and `helpful-rich-help.test.ts`, whose red the record of #497 says is the red of `main` too (compared by name with `origin/main` at the end: until then it is not called main's), and `fikra-backend-ollama.test.ts`, which ends without a line of result under the cap of a file of the list and takes 581 seconds alone (the record, B8, B9); the list itself (`files.txt`) is the other 158 |

## Open (proposals, until the user decides)

A point under Open is not a finding. Q-1 to Q-6 asked and are decided (2026-12-17, about 13:08: "Decisions of the
user"): by `rules/specs.md` a point a decision closes keeps here only its line. What each point proposed and
measured is in the record of the git history of this file (the commit before the answers) and in the record file.

- Q-1 DECIDED 2026-12-17, about 13:08: "All first options" — "Decisions of the user".
- Q-2 DECIDED 2026-12-17, about 13:08: "8, as Neovim" — "Decisions of the user".
- Q-3 DECIDED 2026-12-17, about 13:08: "All first options" — "Decisions of the user".
- Q-4 DECIDED 2026-12-17, about 13:08: "All first options" — "Decisions of the user".
- Q-5 DECIDED 2026-12-17, about 13:08: "All first options" — "Decisions of the user".
- Q-6 DECIDED 2026-12-17, about 13:08: "All first options" — "Decisions of the user".
- **Q-7 `line-display-width` after the change.** Today it counts a tab as no cell; after, the width of the line in
  cells (the issue: "in the width of a row"). `gM` with the wrap on reads it (`motions.tlisp` 276 to 281): its row
  of the table (`wrap-gM`) is on a line without a tab and does not move. Recommended: as the model says. State:
  the tab's choice; no question.
- **Q-8 A tab drawn as a mark.** Neovim has 'list' (`listchars=tab:>-`); tmax has no list mode. Recommended:
  leave; another piece if the user wants it. State: open, asks nothing.
- **Q-9 The width of a tab for ONE buffer.** In Neovim 'tabstop' is local to a buffer; here it would be one
  setting of the editor, as the two of #497. Recommended: leave. State: open, asks nothing.

- Q-7 to Q-9 ask nothing: the tab's choice, under the first option, stands (Q-7 as the model says; Q-8 and Q-9: leave).

## Out of this piece

Found on the way; the lead files the issues. One line by point, with the place.

- **`insert-tab` counts its stop from the COLUMN of the cursor in characters** (`src/tlisp/core/commands/insert-entries.tlisp:101`:
  `(mod col tab-width)` with `col` from `cursor-column`): a wide character or a tab before the cursor makes the
  number of spaces wrong. In Neovim, Tab with 'expandtab' inserts by 'shiftwidth'. The formula is not touched here;
  under Q-1 (a) the setting it reads is the same as the one of the screen.
- **The texts that are not rows of a buffer** — the status line, the echo row, the minibuffer, the tab bar, the
  which-key overlay, the help, the tables and the wrap of Steep: a tab is 0 cells there (the census: "a text
  that is NOT a row of a buffer"; 10 files). (`string-display-width` was named here by the first writing of the
  spec; round 2 found that two of its callers measure rows of a buffer, and it counts a tab by its cells now.)
- **The emulator of a terminal buffer** (`src/core/screen-buffer.ts`): its own grid.
- **A variable tab stop** ('vartabstop' of Neovim 0.11.2: measured, the option exists and moves the cells of a tab).
- **The cursor of a split counted from the start of the terminal** (`getCursorScreenOffset`, `SPEC-497`): known.
- **`fitToWidthWithScroll`** (`src/frontend/render/buffer-lines.ts:46`): called by nobody, holds a `«`.
- **`getWrappedCursorColumn` answers the column of a CHARACTER when the buffer does not wrap**
  (`src/frontend/render/buffer-lines.ts:313`): its callers in `src/` ask it with the wrap on only (`tui-client.ts:184`).
- **The count of rows on the wire is `ceil(width / cw)`** (`src/server/serialize.ts:261`), not the rows of the
  wrapper (which breaks at word boundaries): from before this piece; the piece makes it read the display text. The number of LINES on the wire does not depend on it (they are `max(area, i)`, and every line takes at least one row): the mutation of that line is EQUIVALENT, and the record of round 1 says so.
- **A playbook says "tabSize (default 2)"** where the config says 4 (`tmax-use/playbooks/eval-46-indent-syntax-lsp-ast.yaml:62`;
  `src/core/contracts/editor.ts:399`).
- **A setting written on the daemon draws no new frame on a client until a key comes**: through the real client
  the row `tab-ts4-rows` (a setting, then no key) showed the frame drawn before the setting (`GRADE/503/green6-client.log`).
  So the client file runs the rows of the setting whose keys follow it; the row without keys runs in the editor file.
  The same with the two settings of #497. A change of the config is not an event of repaint (`src/client/`): not this piece.
- **The two settings of #497 have no upper bound** (`sidescroll-set`, `sidescrolloff-set`: `src/editor/api/jump-ops.ts`, `setSetting` without a cap; found by the coach of round 1 as a member of the class of the cap of the width of a tab), and `Validators.editorConfig` (`src/core/contracts/editor.ts`) bounds `tabSize` alone of the settings.
- **A row of a pipe table is measured by the width of its CELLS** (`tableWrapBreaks`): with a tab in a cell the piece
  counts its cells from the start of the line, but a table row wider than its pane is then cut as any text is
  (`pieceRows` → `wrapLine` without the map of the tabs): a table with tabs, in a pane too narrow for it, can break
  elsewhere than the rule of the table chose. Not measured; named to the lead.
- **The status line shows the column of a CHARACTER** (`L1 C5`), as Neovim's ruler shows `col('.')`: not a cell.

## Where the rest is

- The record of the run: `RECORD-503-tab-stops.md`.
- The order of the tab: `TAB503-ORDER.md`; the record of the work: `TAB503-HANDOFF.md` (both not committed).
- The evidence (logs, verdicts, coaches, the probes of Neovim): `GRADE/503/` (not committed).
- The table of Neovim and the tool that asks it: `test/fixtures/hscroll-497/` (`gen-table.ts`, `compare.ts`).
- The trial of the tab: `/Users/mekael/Documents/programming/typescript/tmax-lead-captures/grading-scripts-of-wt-hscroll-2026-12-17/scratch-hscroll/tab-trial.patch` (the captures of the lead; the worktree of #497 is removed), and the three files of Neovim that were read beside it (`scratch-hscroll/nvim-src/`).
