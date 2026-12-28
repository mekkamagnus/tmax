# SPEC-863 — One row engine, three faces: occur and the search results join the datatable (#863)

Status: pieces 1 and 2 landed on 2026-12-28 (grade 9 at round 1-3 and at round 2-2, the grader glm-5.4[1m]; their rounds are in the record; each was rebased under main before it landed — piece 1 twice, piece 2 three times — and the runs of each landing are in the Evidence of its piece); pieces 3 to 5 are planned on the branch `issue-863`. The piece lands IN PIECES, each one alone at 9; the Status of each piece stands under "The pieces".

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-863-row-engine.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

A list of rows, each tied to a place in a file, is ONE thing in tmax: occur, the search results of
the project and the datatable are three FACES of one row engine. The engine — one module of T-Lisp,
`editor/commands/rows` — holds what the three share: the line format (RFC-063, 13.5), the jump keys
(16.1), the mode of their own (16), the marks, the edit mode and the replace on the marked rows. A
face brings what is its own alone: its query and its acts.

A **record** is a hashmap: `target` (the name of a buffer or the path of a file), `line` (from 0),
`col` (from 0, or nothing) and `text`, with whatever its finder adds. A **finder** makes records and
shares no code with the other finders. The **engine** takes records and nothing else: it draws them
as one list, keeps them beside the buffer of the list (a key never reads a number or a name back
out of the text of the list), binds its keys on that buffer alone, and jumps, steps, marks, writes
back through the record. A task of the datatable is a record whose target stands under `file`, the
key it has had since #826.

When every piece is landed: `SPC s o` still opens occur, with its search as main has it (the pattern is a literal string; a regular expression is a follow-up), the project
search still keeps its pattern, the datatable keeps its match string; and in each of the three
lists the same keys do the same things, every title stands on one column, a row can be marked, the
text of a row can be changed from the list and is written into its file, and the marked rows can
be replaced across many files. Nothing in tmax can act on LINES across many files today.

## Decisions of the user

- 2026-12-22, the issue (the word of the user, filed by the lead): **"do occur and datatable
  concepts converge? … create a better third option"**, then **"can't occur results also be edited
  or acted on across multiple files? Check the code"**, then **"rewrite accordingly"** — the design
  of the issue is accepted: one row engine, three faces.
- 2026-12-23, about 09:20 (a dialog of the lead; the comment on the issue): **"Add them as
  follow-ups (Recommended)"** — the six things the occur of Emacs has and this piece leaves out are
  #874 to #879; this piece stays the row engine, the own mode, the edit mode, the marks and the
  replace.
- 2026-12-17, 13:12 (the word of the user, the rule of the orders): **"Recommended options at
  once"** — a question no longer stops a piece: the tab goes on at once on the recommended option
  and the lead brings the questions to the user.
- 2026-12-27, 16:43 (a dialog of the lead; the block "THE USER DECIDED" at the end of the order of the
  tab): **"Edit its buffer, not saved (Recommended)"** — Q-4 is decided: a file open in the editor with
  changes not saved is edited in its BUFFER by an edit or a replace through the list, never saved behind the
  back of the user; a file not open is written on the disk. The piece was built on that option already:
  nothing changes.

## The pieces

Each piece lands alone on the branch `issue-863`, at 9, and says in a comment on the issue what it
shows. The order is the one the issue names (after #853, landed 2026-12-27 at 05:21). The first
piece of the order (the engine, and occur as a face on it) is sized again here as two landings
(Open, Q-8): the extraction has for its proof the rows of the datatable, untouched.

| Piece | What it builds | What it shows | Status |
|---|---|---|---|
| 1 | **The engine, and the datatable on it.** `src/tlisp/core/commands/rows.tlisp` (`editor/commands/rows`): the line format (the bands, the width of a string, the wrap and the ellipsis, the lines and the faces of a row), the rows under the keys (the row of a line, the record under the cursor, moving by row), the three jumps, the turn to the other window, the take-over of the keys, the marks, the memory of the buffer to go back to — taken out of `markdown/datatable.tlisp`. The datatable calls the engine; its seventeen commands of a key are one step each: its door, then ONE call of the engine. | The datatable shows what it shows on main `e936bf670`, line for line: the same rows, the same faces, the same 24 keys, the commands of the manual, the same messages. `q` gives the buffer before back by its cursor where it was, by its identity (Q-3). A buffer that took the name of a view whose buffer was killed by another way than q has no list: its keys say that no task is on the line and open nothing (on main they jumped by the rows of the killed view; found by the mutation walk of round 1-1, M10). Nothing else changes for the user. | landed 2026-12-28 (grade 9 at round 1-3) |
| 2 | **occur as a face on the engine.** occur keeps its search as main has it (`SPC s o`: the pattern is a literal string; a regular expression is a follow-up); its finder makes records (the buffer, the line, the COLUMN of the match, the text); the buffer `*Occur*` is in the major mode `occur`, with the keymap of the engine built on that buffer alone; each row in the line format: the file as a category with its colon, the number of its line, the text flush on one column. | The keys of a face (Q-2): `Enter`, `Tab`, `Space`, `j`, `k`, `n`, `N`, `q`, `g`, `l`, `x`, `X`, the half pages, the pages right and left, `Home`, `End`, `G`, `?`. A jump lands on the column of the match. No key of the normal state fires in the list; `q` no longer begins a macro. Measured in a real client on a buffer of 500 matching lines. | landed 2026-12-28 (grade 9 at round 2-2; its criteria are C-13 to C-25) |
| 3 | **The search results as the third face.** The project search keeps its pattern (`project-search-cmd`, the door `SPC p s`); its finder makes records from what the primitive `project-search` answers ((the path, the line from 1, the text of the line)); the buffer `*Search Results*` becomes a list of the engine, in a major mode of its own with the keymap of the engine (Q-17 the name of the mode). The buffer `*grep*` of `grep.tlisp` is NOT a face of this piece: it is the hits buffer of the subsystem of #307 (the search by `rg`, its generations), with jumps of its own — a candidate follow-up, not filed. | The loose `path:line: text` of `*Search Results*` gives way to the line format (the band of the file holds the path relative to the root of the project); the jumps, the mode and the marks are those of the engine. Measured in a real client over a journal MADE for the measure (the journal of the user is never scanned by a tab). | planned |
| 4 | **The edit mode** (`e`). The model is `occur-edit-mode` of Emacs: `e` makes the list writable; a change to the text of a row is written at once into its file, the part that changed alone; `C-c C-c` (and `e` again) returns. | A file open in the editor with changes not saved is changed in its BUFFER and not saved (Q-4); a file not open is written on the disk; a read-only file refuses with a message; a newline typed in a row is discarded (Q-5). An edit in the list changes the file on disk. | planned |
| 5 | **The replace across files on the marked rows** (`S`). The model is the query-replace of Emacs over many buffers. | `S` asks for the replacement once, then goes from marked row to marked row: act, skip, act and show, `Y` = all the rest in all the files, quit (Q-6). Each file is written by the rule of piece 4; the list shows the new text. Measured in a real client: a replace over 20 marked rows in 5 files. | planned |

A piece that an earlier piece makes smaller or larger is sized again here, in a commit of its own
that says why; its criteria are added to the table below before its round 1.

## Criteria

The criteria of PIECE 1 are C-1 to C-12; those of PIECE 2 are C-13 to C-25. The criteria of each later
piece are added here before its round 1.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | ONE module holds what the three faces share: `src/tlisp/core/commands/rows.tlisp`, the module `editor/commands/rows`, owns the line format (the indent, the bands of the state and of the file, the margin at the right, the title that wraps under its column, the ellipsis, the star of a mark, the faces of the bands), the rows under the keys (the rows of a list, the map of its lines, the row of a line, the record under the cursor, the moves by row), the three jumps (`Enter`, `Tab`, the space bar) with the turn to the other window, the take-over of every other key, the marks, and the memory of the buffer to go back to; it loads before the datatable and adds no primitive of TypeScript | `test/unit/rows-engine-863.test.ts`; `git diff e936bf670..HEAD --stat -- src`: no file of TypeScript under `src/editor` changes; `src/tlisp/core/bindings/normal.tlisp` (the one line of `require-module`) |
| C-2 | The datatable holds NO copy of what moved: each function that was the layout, the walk by row, a jump, the turn to a window, a mark toggled or the take-over is gone from `markdown/datatable.tlisp` by name (a reader asks `fboundp` of each), and every command of a key of the datatable that moved is ONE step: the door of the datatable (`markdown-datatable-enter`, its guard when it had one) and ONE call of the engine — its body names no primitive of a buffer, of a window or of a keymap | `test/unit/rows-engine-863.test.ts` (its three rows under "the datatable holds no copy": a reader of the source, and an editor asked `fboundp` of each name); the census, "The names that left the datatable" |
| C-3 | The datatable shows what it showed, LINE FOR LINE: on a fixture frozen from main `e936bf670` (the default view with titles that wrap, a file name longer than its band, tags flush right, a marked row, a filter standing, a buffer with changes not saved, a view of two blocks with its headers, the four lines that say there is no task), the lines of the buffer and the ranges with a face are equal, line for line, to the frozen fixture | `test/unit/rows-engine-863.test.ts` (the fixture `test/fixtures/rows-863/datatable-view.txt`, 3,724 lines written from main before the change; 3,716 are those of the branch; the 8 that differ are the snaps after `q`, each named in the file with the lines the branch holds); the eight files of rows of the datatable green (eight in all: seven were amended, and that of #826 has no reader to amend) and the test of the boundaries of the module red by the two rows that are red on main; their amendments limited to the readers of the names that moved (C-8) |
| C-4 | The keys of the datatable are the same twenty-four, each under the name a press gives, each to the same command of the datatable, in the same major mode; the same messages stand (`Not a key of the datatable: ? shows its keys`, `Not in the datatable`, `No task on this line`, `Marked:`, `Unmarked:`, `The task is marked already`); no key of the normal state fires inside the view; the take-over leaves `C-g` and `Escape` to the handler; the count a digit fed is dropped by every command of a key | `test/unit/markdown-datatable-851.test.ts`, `-852`, `-853`, `-860`, `-862`, `-900`, `-907`; `test/unit/rows-engine-863.test.ts` |
| C-5 | `q` closes the list and gives the buffer shown before it back BY ITS IDENTITY, with its cursor where it was when the list opened: a buffer that was killed meanwhile is not replaced by a later buffer of the same name (the window shows `*scratch*`); the buffer of the list is gone, with its rows and its marks; a view open in another buffer stays, with its state. The three steps are those of `bury-buffer-and-switch` (the way of `*Help*` and `*Agents*`); the list is killed, as the datatable closes today, not buried (Q-3, Q-10) | `test/unit/rows-engine-863.test.ts`; `test/unit/markdown-datatable-851.test.ts`, `-853` (the rows of `q`) |
| C-6 | Each buffer of a list keeps its OWN state in the engine, under the name of its buffer: two views of the datatable open at once (`*Datatable*` and `*Datatable: gtd*`) keep their rows and their marks apart, and the same holds for any two lists of any two faces; a key never acts on a record that is not on the screen of its buffer | `test/unit/markdown-datatable-853.test.ts` (the rows of two views); `test/unit/rows-engine-863.test.ts` |
| C-7 | The other two lists are not touched in this piece: `occur.tlisp` and `grep.tlisp` have no diff from main `e936bf670`, `SPC s o` still opens the prompt of occur, `Enter` still jumps in `*Occur*` (as #869 landed it), and the search results keep their buffer and their keys | `git diff e936bf670..HEAD --stat -- src/tlisp/core/commands/occur.tlisp src/tlisp/core/commands/grep.tlisp` (empty); `test/unit/occur-enter-869.test.ts`, `test/unit/grep-buffer.test.ts` green and unchanged |
| C-8 | The readers that pin names and counts follow the piece: the baseline of the public names of markdown (`.chore44-baseline/markdown-fns.txt`) holds the names that stay and no name that left; the count of the callables of the editor, the count of the interactive commands, the lists of the docstrings of #429 and the rules of description of #447 hold the functions of the engine; each amended row is seen RED where it was amended (the file of the branch copied into a tree of main, one run by file) | `test/unit/markdown-module-boundaries.test.ts`, `tlisp-repl-393.test.ts`, `interactive.test.ts`, `command-docstrings-429.test.ts`, `description-rules-447.test.ts`; the record, "Measured before round 1" |
| C-9 | Through the REAL client — the terminal client of the repository in a pseudo-terminal, on a private daemon, real files of a fixture, every key written to the terminal — the datatable under the engine answers `j`, `k`, `Enter`, `Tab`, the space bar, `x`, `X` and `q` as on main: the cursor moves by row, the three jumps land on the heading, a star stands on the marked row, `q` gives the buffer before back on the line and the column it was left on; and the rows of the datatable of the sweep are green `(record)` | `tmax-use/tests/datatable-863.tmax-use.ts` (the keys j, k, x, X, Tab; `q` twice: the buffer before on its line and its column, from the buffer the user was in and from another buffer); `tmax-use/tests/datatable-851.tmax-use.ts`, `-852`, `-853`, `-860`, `-862`, `-900`, `-907` (the rows of the keys), run by the sweep; the record, the measure of the real client |
| C-10 | Every new row of the piece and every row it amends is SEEN red on main `e936bf670`, by name; a row that is green there is a guard or a pin, and the record says which `(record)` | the record, "Measured before round 1" |
| C-11 | The manual of the editor tells `q` as it is now (the buffer before, by its identity, with its cursor); the section of the mode `datatable` still names, for each of its keys, a function of the form the key runs; `docs/tmax/tmax.info` is the build of `docs/tmax/tmax.texinfo` (`makeinfo --no-split`, byte for byte) | `test/unit/manual-mode-keys-470.test.ts`, `test/unit/manual-keys-470.test.ts`; the record (the build compared) |
| C-12 | At 9: the mutation run once (every mutant killed, every mutated file parsed before the walk, a kill read in the log of its run); the full unit suite once and the sweep once under the lock, each failure that is new by name run alone on the branch and on a tree of main before it is called new, compared by name with the baseline of main `f87d1ea52`; the three typechecks; no test takes the lock of the machine, and no sweep TAKES the lock inside a take (the sweep runs under the one take of the chain and asks for no lock of its own) `(record)` | the record, "Evidence" |

The criteria of PIECE 2 (written on 2026-12-28 before its round 2-1, on main `c27dfe93e`, where each row
that can be red is seen red):

| ID | Criterion | Evidence |
|---|---|---|
| C-13 | THE DOOR OF OCCUR is the key `SPC s o`, and it opens the prompt: the minibuffer asks for the pattern, with the last search pattern in it and the history of occur; Enter lists the lines of the buffer that match it. The keys of the normal state are as on main. On main the key ends in an error of the minibuffer (`[TL4001] marginalia-annotate-builtin-candidates requires a category string, a candidate list, and a level number`, #614) and asks for nothing: the table of the prompt answers nothing where the annotator asks a metadata. The table of the prompt answers what the empty table of the minibuffer answers, and the accept of the prompt is a name the minibuffer can call | `test/unit/occur-face-863.test.ts`; `tmax-use/tests/occur-863.tmax-use.ts` (the list opened by the keys `SPC s o`, a pattern, Enter) |
| C-14 | THE FINDER MAKES RECORDS, AND THE ENGINE TAKES THEM. occur keeps its search as main has it: the pattern is a LITERAL STRING (`search-find-all-matches`), not a regular expression (the issue says "regular expression"; on main the pattern was a literal string already: a regular expression is a follow-up, under "Out of this piece"). Its finder makes ONE record by line that holds a match: `target` the name of the buffer searched, `id` its identity (since round 2-2: by it a jump finds the buffer under whatever name it has, and knows when it is gone), `line` from 0, `col` the column of the FIRST match from 0, `text` the line; in the order of the buffer. `*Occur*` is a list of the engine (opened by `rows-open`, drawn by `rows-draw`) and its rows are those records (`rows-rows`). occur holds NO copy of what the engine owns: no function of the module lays out a row, walks by row, jumps, marks or takes keys over (a reader asks `fboundp` of each name main had for them: `occur--matching-lines`, `occur--clear-buffer` are gone; the drawing of a row is `rows-row-lines`); no key reads a number or a name back out of the text of the list (the module holds no `string-match` over a row and no map from a line to a record) | the rows of the file; a reader of the source |
| C-15 | THE LINE FORMAT with the band of the number of the line (RFC-063, 13.5; Q-12, Q-14): each row is the indent of 2 cells, the name of the buffer searched in the band of 15 cells with its colon — by the name of its file, the part after its last slash: a buffer is named by the path it was opened by, and a path cut at its start names no file (measured through the real client); the first line of the list names the buffer whole —, the number of its line right-aligned in the band of 6 cells with its colon, then its text — the blanks at its start kept (the indentation of a line of code), a tab in it one blank and a run of blanks inside one —; every text on ONE column, the 26th. A text longer than its room wraps under its column and is ONE row to the keys (Enter on a line of its wrap goes to its record). The band of the number is the engine's (`rows-line-band`), as the band of the state and the band of the file are; a row of the datatable does not change. The first line of the list names the count, the pattern and the buffer, as on main; the status line says the count, as on main | the rows of the file; the real client at 80 cells |
| C-16 | THE THREE JUMPS LAND ON THE COLUMN OF THE MATCH (on main `occur-jump` lands at the first column): Enter shows the buffer searched with the cursor on the line and on the column of the match, in the same window; Tab shows it in the OTHER window and goes there, the list staying open in its window and drawn again for the width its window has after the split; Space shows it in the other window without going there (the cursor stays in the list). On the first line of the list, which is no row, each says so and opens nothing | the rows of the file; the real client |
| C-17 | A MODE OF ITS OWN (RFC-063, 16; Q-2): `*Occur*` is in the major mode `occur`, with a keymap of its own built once for its buffer. Its keys: `Enter`, `Tab`, `Space`, `j`, `k`, `n`, `N`, `q`, `g`, `l`, `x`, `X`, `C-d`, `C-u`, `C-f`, `C-b`, `H`, `L`, `Home`, `End`, `G`, `?`, each bound to ONE command — the commands of the engine as they stand (Q-9), and `g` and `?`, which are occur's own. Every OTHER key the lookup would hold in the buffer answers that it is no key of the list (the take-over of the engine): no key of the normal state fires there. `i` does not enter the insert state, `d` deletes nothing, and `q` closes the list and begins no macro (#944). A key is named as the key handler names it | the rows of the file (each key pressed by its name; the buffer, the mode and the status line read after it) |
| C-18 | `q` CLOSES THE LIST (Q-3, Q-10, Q-13): the buffer of the list is gone, with its rows and its marks; the window shows the buffer that was current when occur ran — by its identity, never a later buffer that took its name — with the cursor where it was there; when that buffer is gone, `*scratch*` is shown. The status line is cleared | the rows of the file |
| C-19 | `g` RUNS THE SEARCH AGAIN with the pattern of the list, in the buffer it was run in: the list is built again from that buffer as it is now, the cursor stays on its row, and the buffer the list goes back to (`q`) stays the one it was when occur ran. A row gone from the buffer loses its mark; a row still there keeps it. With no pattern kept, `g` says so and nothing is searched | the rows of the file |
| C-20 | THE MARKS ARE THE ENGINE'S (Q-2): `x` marks the row under the cursor (a star in the first cell of its row), `X` unmarks it; after a mark the list is drawn again from the records occur keeps, and no search is made for it | the rows of the file |
| C-21 | `?` shows a page of the help with ONE line by key of the list, and `q` on the page returns to the list. The text of a page of keys is ONE function of the engine (`rows-help-text`): the page of the datatable calls it; the second face copies nothing of the first | the rows of the file; the rows of the help of the datatable |
| C-22 | A COUNT typed before a key of the list is DROPPED, as in the datatable: it leaks into no buffer the user goes to. On main the count stayed after Enter (a row of #869 and the manual say so); the row and the manual are amended, with their reason | the rows of the file; `test/unit/occur-enter-869.test.ts`; the manual |
| C-23 | MEASURED IN A REAL CLIENT on a buffer of 500 matching lines: the list opens by the keys `SPC s o`, a pattern and Enter, and has its first line and 500 rows; every text on one column at 80 cells; Enter on the last row lands on the 500th line, on the column of the match; Tab and Space land the same; `j`, `k`, `G` and `Home` move by row; `x` marks; `g` keeps the row of the cursor and its mark; `q` gives the buffer back with its cursor; and no key of the normal state fires inside the list. The time from the Enter of the prompt to the list drawn is written in the record | `tmax-use/tests/occur-863.tmax-use.ts`; the record |
| C-24 | THE READERS FOLLOW: the callables and the commands of the editor are counted with the names the piece adds; the rule of the descriptions holds them; the page of the mode `occur` names its keys; the manual tells `SPC s o`, the list, its mode and its keys, and `docs/tmax/tmax.info` is its build. The datatable shows what it showed: its freeze is green and its rows stand as they were | the files of readers the record names; `test/unit/rows-engine-863.test.ts` |
| C-25 | At 9: the mutation run once over the modules of the piece (occur, and the engine where it changes), every mutant killed in a run that ended whole and every mutated file parsed before the walk; the full unit suite on the head that lands (the lighter set of the lead when the delta of main shares no file of code with the piece), each failure new by name run alone on the branch and on a tree of main before it is called new, compared by name with the baseline of main; the sweep once; the typechecks; no test takes the lock of the machine, and no sweep TAKES THE LOCK inside a take `(record)` | the record, "Evidence" |

The criteria of PIECE 3 (written on 2026-12-28 before its round 3-1, on main `b8db700a5`, where each row
that can be red is seen red):

| ID | Criterion | Evidence |
|---|---|---|
| C-26 | THE DOOR OF THE SEARCH RESULTS is the key `SPC p s`, and it opens the prompt: the minibuffer asks for the pattern (`read-string`, the prompt `Search: `, the history `project-search-history`), and Enter hands the text typed to `project-search-cmd`, as on main. With matches, the list of the engine is made and shown; with no match, the status line says `No matches for: <the pattern>` and no list is made (as on main); with no root found, the status line says `No project root — cannot search` (as on main). The keys of the normal state are as on main | `test/unit/search-results-face-863.test.ts`; `tmax-use/tests/search-results-863.tmax-use.ts` (the list opened by the keys `SPC p s`, a pattern, Enter) |
| C-27 | THE FINDER MAKES RECORDS, AND THE ENGINE TAKES THEM. The project search keeps its query as main has it: the pattern is a LITERAL STRING over the text of the files (the primitive `project-search`), not a regular expression (a follow-up, under "Out of this piece"). Its finder makes ONE record by match: `target` the path of the file AS THE SYSTEM NAMES IT (`file-canonical-path`: a buffer is asked by the file it DENOTES, never by the spelling of its path — the rule of `rows-buffers-holding`), `line` the line of the match from 0 (the primitive answers it from 1), NO `col` (the primitive gives none), `text` the line as the primitive answers it — the blanks at its start taken off (the primitive trims). The records are in the order of the search: the files in the order of the walk, the lines in the order of the file. `*Search Results*` is a list of the engine (opened by `rows-open`, drawn by `rows-draw`) and its rows are those records (`rows-rows`). The face holds NO copy of what the engine owns: no function of its module lays out a row, walks by row, jumps, marks or takes keys over; no key reads a number or a name back out of the text of the list (the module holds no `string-match` over a row and no map from a line to a record) | the rows of the file; a reader of the source |
| C-28 | THE LINE FORMAT with the band of the number of the line (RFC-063, 13.5; Q-12, Q-18): each row is the indent of 2 cells, the path of the record's file RELATIVE TO THE ROOT OF THE PROJECT in the band of 15 cells with its colon — a path longer than its band is cut from its end, its start kept (the engine's `rows-cut`: the same band the datatable's path shows) —, the number of its line right-aligned in the band of 6 cells with its colon, then its text — the text of the line as the search answers it (the blanks at its start are not in it: the primitive trims; a tab in it one blank and a run of blanks inside one) —; every text on ONE column, the 26th. A text longer than its room wraps under its column and is ONE row to the keys (Enter on a line of its wrap goes to its record). A row of the search results has no band of state. The first line of the list names the count, the pattern and the root of the search. The status line says `Found N matches`, as on main | the rows of the file; the real client at 80 cells |
| C-29 | THE THREE JUMPS LAND ON THE LINE (the record has no column): Enter shows the file of the row with the cursor on its line, at its first character that is no blank — where the text the row shows begins in the file —, in the same window; a buffer that holds the file is shown as it is, with its changes not saved (the engine's `rows-open-record`); a file no buffer holds is opened. Tab shows it in the OTHER window and goes there, the list staying open in its window and drawn again for the width its window has after the split; Space shows it in the other window without going there (the cursor stays in the list). On the first line of the list, which is no row, each says so and opens nothing | the rows of the file; the real client |
| C-30 | A MODE OF ITS OWN (RFC-063, 16; Q-17, Q-19): `*Search Results*` is in the major mode `search-results`, with a keymap of its own built once for its buffer. Its keys: `Enter`, `Tab`, `Space`, `j`, `k`, `n`, `N`, `q`, `g`, `l`, `x`, `X`, `C-d`, `C-u`, `C-f`, `C-b`, `H`, `L`, `Home`, `End`, `G`, `?`, each bound to ONE command — the commands of the engine as they stand (Q-9), and `g` and `?`, which are the face's own. `p` is NO key of the list (the engine steps by `N` and `k`); `i` does not enter the insert state, `d` deletes nothing, and `q` closes the list and begins no macro. Every OTHER key the lookup would hold in the buffer answers that it is no key of the list (the take-over of the engine): no key of the normal state fires there. A COUNT typed before a key of the list is DROPPED: it leaks into no buffer the user goes to. A key is named as the key handler names it | the rows of the file (each key pressed by its name; the buffer, the mode and the status line read after it) |
| C-31 | `q` CLOSES THE LIST (Q-3, Q-10, Q-13): the buffer of the list is gone, with its rows and its marks; the window shows the buffer that was current when the search ran — by its identity, never a later buffer that took its name — with the cursor where it was there; when that buffer is gone, `*scratch*` is shown. The status line is cleared | the rows of the file |
| C-32 | `g` RUNS THE SEARCH AGAIN with the pattern of the list, in the root the list keeps (the root its run searched): the list is built again from the files as they are now, the cursor stays on its row, and the buffer the list goes back to (`q`) stays the one it was when the search ran. A row gone from its file loses its mark; a row still there keeps it. With no pattern kept, `g` says so and nothing is searched | the rows of the file |
| C-33 | THE MARKS ARE THE ENGINE'S (Q-2): `x` marks the row under the cursor (a star in the first cell of its row), `X` unmarks it; after a mark the list is drawn again from the records the face keeps, and no search is made for it. A mark is keyed (its target, its line): a line of a file marked in a list made again is marked again, and a row gone from its file loses its mark (the engine's `rows-marks-kept`) | the rows of the file |
| C-34 | `?` shows a page of the help with ONE line by key of the list, and `q` on the page returns to the list. The text of a page of keys is ONE function of the engine (`rows-help-text`): the pages of the datatable and of occur call it; the third face copies nothing of the first two | the rows of the file; the rows of the help of the datatable and of occur |
| C-35 | THE OTHER LISTS ARE NOT TOUCHED: `rows.tlisp`, `occur.tlisp` and `grep.tlisp` have no diff from main `b8db700a5`; `SPC s o` still opens the prompt of occur and its list is as piece 2 landed it; the datatable shows what it showed (its freeze green); `*grep*` is as main has it. The door `SPC p s` and the command `project-search-cmd` keep their names; with matches the command makes the list by ONE call of the face's run (its door, then ONE call, as the commands of the datatable are) | `git diff b8db700a5..HEAD --stat -- src/tlisp/core/commands/rows.tlisp src/tlisp/core/commands/occur.tlisp src/tlisp/core/commands/grep.tlisp` (empty); `test/unit/grep-buffer.test.ts`, `test/unit/occur-face-863.test.ts` green and unchanged; `test/unit/rows-engine-863.test.ts` (the freeze) |
| C-36 | MEASURED IN A REAL CLIENT over a journal MADE for the measure (the journal of the user is never scanned by a tab: the files of the measure are the test's own, in its private folders), a journal of 5 files and 500 matching lines: the list opens by the keys `SPC p s`, a pattern and Enter, and has its first line and 500 rows; every text on one column at 80 cells; Enter on the last row lands in its file, on the 500th matching line; Tab and Space land the same; `j`, `k`, `G` and `Home` move by row; `x` marks; `g` keeps the row of the cursor and its mark; `q` gives the buffer back with its cursor; and no key of the normal state fires inside the list. The time from the Enter of the prompt to the list drawn is written in the record | `tmax-use/tests/search-results-863.tmax-use.ts`; the record |
| C-37 | THE READERS FOLLOW: the callables and the commands of the editor are counted with the names the piece adds; the rule of the descriptions holds them; the page of the mode `search-results` names its keys; the manual tells `SPC p s`, the list, its mode and its keys, and `docs/tmax/tmax.info` is its build. The datatable shows what it showed: its freeze is green and its rows stand as they were | the files of readers the record names; `test/unit/rows-engine-863.test.ts` |
| C-38 | At 9: the mutation run once over the module of the piece (every mutant killed, every mutated file parsed before the walk, a kill read in the log of its run); the full unit suite on the head that lands (the lighter set of the lead when the delta of main shares no file of code with the piece), each failure new by name run alone on the branch and on a tree of main before it is called new, compared by name with the baseline of main; the sweep once; the typechecks; no test takes the lock of the machine, and no sweep TAKES THE LOCK inside a take `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit of
its own that says why.

## The census of each class

Counted on 2026-12-27, from the code of the branch and of main `e936bf670`.

| Class | Count | Where the list comes from |
|---|---|---|
| The lists on main `e936bf670` that are rows tied to a place, and what each holds | 4 on main `b8db700a5` (counted 2026-12-28; this row said 3 and named `grep.tlisp` under `*Search Results*` — the correction at the head of the census of piece 3): `*Occur*` (`occur.tlisp`, 214 lines on `e936bf670`; a face of the engine since piece 2), `*Search Results*` (`project.tlisp`, 109 lines: the matches of the primitive `project-search` written loose `path:line: text`, read-only, the major mode `fundamental`, NO keymap, NO jump), `*grep*` (`grep.tlisp`, 895 lines: `grep-hits`, records `(file line col text)`, the hits buffer of the subsystem of #307 — the search by `rg` with generations; the major mode `grep`, the keymap `grep-results`, the keys Enter/n/p/g/q; NOT a face of this piece), the datatable (`markdown/datatable.tlisp`: the tasks of its scan; a face since piece 1) | `src/tlisp/core/commands/occur.tlisp`, `project.tlisp`, `grep.tlisp`, `markdown/datatable.tlisp` on main; `GRADE/863/probes/p3-probe.test.ts` (not committed) |
| The names that left the datatable for the engine | 35: 24 functions (pad, cut, pieces, words, packed, title-lines, goto-row, top-line, rank-of-line, place-after, index-of-line, line-map, clear-buffer, window-at, other-window, snap, row-from, row-until, room, widest-line, take-over, mark-key, task-lines, toggle-mark) and 11 variables (rows, lines, marks, return-buffer, ellipsis, handlers-keys, indent, state-width, file-width, right, title-column). The module: 3,346 lines and 255 defuns on main, 2,989 and 237 on the branch (2,994 before piece 2, which took five lines from it: its page of keys is made by the engine) | `git diff e936bf670..HEAD -- src/tlisp/core/commands/markdown/datatable.tlisp`; `test/unit/rows-engine-863.test.ts`, the row under "the datatable holds no copy" |
| The names that entered the datatable | 7 functions: `markdown-datatable-rows` and `-marks` (variables on main, readers of what the engine keeps), `-bands`, `-task-pieces` (private), `-redraw`, `-refit`, `-forget` (the last three are exported because the engine calls them by name through `markdown-datatable-face`). `markdown-datatable-open`, which no caller had after the piece, left with the 24 (round 1-1, F-10). The module: 3,346 lines and 255 defuns on main, 2,989 and 237 on the branch (2,994 before piece 2, which took five lines from it: its page of keys is made by the engine) | `git diff e936bf670..HEAD -- src/tlisp/core/commands/markdown/datatable.tlisp`; `test/unit/rows-engine-863.test.ts`, the row under "the datatable holds no copy" |
| The functions of the engine | 81 defuns and 9 variables in `src/tlisp/core/commands/rows.tlisp` (899 lines); 49 exported (48 functions and the variable `rows-ellipsis`); 17 interactive (73, 8, 814 lines, 44 and 16 before piece 2, which added the band of the number of the line, the text of a page of keys, the marks kept and the key that is no key; 888 lines before the fixes at the bar of round 2-2) (a list binds them on its buffer alone; the datatable binds its own commands) | `grep -c '^(defun' src/tlisp/core/commands/rows.tlisp`; `(export …)` of the module |
| The callables and the commands of the editor | 1895 callables (1846 on main) and 326 commands (310 on main): the piece adds 49 callables (43 functions of the engine, 6 names of the datatable that are functions or exported now) and 16 commands | `test/unit/tlisp-repl-393.test.ts`, `test/unit/command-docstrings-429.test.ts` (`OF_863_P1`, `COMMANDS_OF_863_P1`); the probe `GRADE/863/probes/names.test.ts` on the two trees (not committed) |
| The readers of the rows and of the marks that call a function now | 35 places in 13 files (27 under `test/unit`, 8 under `tmax-use/tests`) | `git diff e936bf670..HEAD --stat -- test tmax-use` |
| The commands of the keys of the datatable | 24 keys, 24 commands, as on main; 11 of the 24 declare `(interactive)` on main and on the branch (Open, Q-13; #947) | `markdown-datatable-keys` and `markdown-datatable-ensure-keymap`; `(callable-command-details t)` |
| The public names of markdown | 405 after the piece (423 on main): 25 left the datatable (the 24 and `markdown-datatable-open`), 7 entered | `.chore44-baseline/markdown-fns.txt`; `test/unit/markdown-module-boundaries.test.ts` (red on main by two rows: 131 against the count, seven modules against ten) and the row MEMBER-1 of `test/unit/rows-engine-863.test.ts`, which compares the inventory with the baseline |
| The files of TypeScript that change under `src/editor` | 0 | `git diff --stat e936bf670..HEAD -- src/editor` (empty) |
| The lines of the freeze | 3,724 in the fixture; 3,716 equal on the branch; 8 differ in three snaps after `q` | `test/unit/rows-engine-863.test.ts`, the table `INTENDED` |

### The census of piece 2

Counted on 2026-12-28, from the code of the branch and of main `c27dfe93e` (where piece 1 is landed).

| Class | Count | Where the list comes from |
|---|---|---|
| occur on main `c27dfe93e` | `src/tlisp/core/commands/occur.tlisp`: 214 lines, 8 defuns, 4 exported. The listing is WRITTEN by occur (each line with its number before it); `occur-jump` reads that number back out of the text of the list by a regular expression and lands at the first column; ONE source buffer, kept by the primitive `occur-set-source`; ONE key (`Enter`) in the keymap of a buffer of no major mode; `SPC s o` ends in the error of the minibuffer (#614) | `git show c27dfe93e:src/tlisp/core/commands/occur.tlisp`; the probe `GRADE/863/probes/occur-probe2.test.ts` (not committed) |
| occur on the branch | 326 lines, 18 defuns, 4 variables (`occur-face`, `occur-pattern`, `occur-kept`, `occur-source-id`); 12 exported (11 functions and the variable `occur-pattern`); 4 interactive (`occur`, `occur-jump`, `occur-prompt`, `occur-refresh`) | `wc -l`; `grep -c '^(defun'`; `(export …)` of the module |
| The names that left occur | 2: `occur--matching-lines` (the finder and its pairs), `occur--clear-buffer` (the clearing of the buffer: `rows-clear-buffer` in the engine) | the reader of the source, the row under C-14 of `test/unit/occur-face-863.test.ts` |
| The names occur gained | 12 functions that main had not: `occur-records` (the finder), `occur-run`, `occur-name-of`, `occur-pieces`, `occur-draw`, `occur-in-list-p`, `occur-own-keys` (private); `occur-refresh`, `occur-help`, `occur-keys`, `occur-redraw`, `occur-forget` (exported). Two that main had are exported now: `occur-ensure-keymap` and `occur-accept` (the prompt calls the accept by its name) | `(export …)` of the module |
| What the engine gained | 8 functions it had not and 1 variable: `rows-align-right`, `rows-record-with-key`, `rows-plain-p` (a title that stands on one line as it is is not walked: the change for speed) and `rows-leading` (the blanks at the start of a title, kept by the wrap) (private); `rows-line-band`, `rows-help-text`, `rows-marks-kept` and `rows-not-a-key` (exported); the variable `rows-line-width`. One function it had is exported since round 2-1: `rows-enter` (the door every key of a list passes, the commands of a face too). At the bar of round 2-2 `rows-open-record` finds by the key `id` the buffer a record keeps the identity of | `rows-line-band` (the band of the number of the line, with `rows-line-width`), `rows-help-text` (the text of a page of keys), `rows-marks-kept` (the marks whose record is still there) and `rows-not-a-key` (a command: every key a list does not bind). 73 defuns and 8 variables became 81 and 9; 44 exports became 49; 814 lines became 899 | the row "The functions of the engine" above |
| What the datatable lost | 5 lines: the text of its page of keys is made by the engine (`markdown-datatable-help-text` calls `rows-help-text`); its page is the same, line for line (the freeze) | `rows-engine-863.test.ts`, the freeze |
| The keys of the face | 22: 20 bound to the commands of the engine as they stand (`Enter`, `Tab`, the space bar, `j`, `k`, `n`, `N`, `q`, `l`, `x`, `X`, `C-d`, `C-u`, `C-f`, `C-b`, `H`, `L`, `Home`, `End`, `G`) and 2 of occur (`g`, `?`); every other key of the lookup answers `rows-not-a-key` | `occur-keys`, `occur-ensure-keymap`; the rows under C-17 |
| The callables and the commands of the editor | 1919 callables (1907 on main `e0a05217f`, where piece 1 is landed with #889, piece 1 of #523 and #872; 1918 on `c27dfe93e` before the rebases) and 333 commands (331): the piece adds 12 callables and 2 commands (`occur-refresh`, `rows-not-a-key`; `rows-enter` since round 2-1) | `test/unit/command-docstrings-429.test.ts` (`COMMANDS_OF_863_P2`, `OF_863_P2`); `test/unit/tlisp-repl-393.test.ts` |
| The rows written | `test/unit/occur-face-863.test.ts`: 39 rows (32 seen red on main `c27dfe93e`, `GRADE/863/logs/main-occur-face-863.log`; four written after round 2-1, each seen red on the head of the round `6eed57247`, `GRADE/863/logs/r21-red-occur-face-863.log`; three written while the face was built: the name of the file in the band of a row and `g` keeping the buffer to go back to — each seen red through the real client before its fix —, and the blanks of a line, seen red on the module of the engine before its change, `GRADE/863/logs/before-blanks-occur-face-863.log`); `tmax-use/tests/occur-863.tmax-use.ts`: 500 rows through the real client | `GRADE/863/logs/main-occur-face-863.log` (not committed); the record |
| The rows amended, with their reason | `occur-enter-869` (9 of its 15 rows: the line format, the command of the engine, the words of the engine, the count dropped, `i` no key, the record of the source), `description-rules-447` (1: the key Enter runs the jump of the engine), `special-forms-428` (1: the row of `occur` on the page of apropos-documentation), `command-docstrings-429` (its lists and four labels), `tlisp-repl-393` (1: the count), `manual-mode-keys-470` (the keymap `occur` is the section of a mode now), `rows-engine-863` (1: the count of the exports of the engine); `test/unit/tmax-use/keys.test.ts` (1 row, round 2-1: the runner names `Home` and `End`, `tmax-use/src/keys.ts`) | the files themselves: each amended row says why |
| The files of TypeScript that change under `src/editor` | 0 | `git diff --stat c27dfe93e..HEAD -- src/editor` |

### The census of piece 3

Written as the piece is built. What was measured BEFORE its criteria, on main `b8db700a5`, 2026-12-28, by the probe
`GRADE/863/probes/p3-probe.test.ts` (not committed; the clock was read in the command that ran it):

- **A correction of the row "The lists on main" above** (it said 3 and named `grep.tlisp` under `*Search Results*`): the tree holds FOUR lists tied to a place. `*Search Results*` is `project.tlisp`'s (the door `SPC p s`); `grep.tlisp`'s buffer has been `*grep*` on `e936bf670` as on `b8db700a5` (the module read on both mains; the manual's section "The Buffer of the Results of a Search" documents `*grep*`, and `manual-mode-keys-470` holds its keymap `grep-results` for the mode `grep`). The third face is the project search's `*Search Results*`; `*grep*` is a candidate follow-up, not filed.
- What the primitive answers: `(project-search root pattern)` answers ((the path AS THE WALK SPELLS IT, the line from 1, the text of the line with the blanks at its start taken off)) — no column; the files in the order of the walk; a file that cannot be read is skipped in silence.
- What the command makes on main: the buffer `*Search Results*` created, shown, read-only, the major mode `fundamental`, NO keymap, the cursor on its first line; one loose line by match, `path:line: text`; the status line `Found N matches`; with no match, `No matches for: <the pattern>` and no list made (the buffer of a list made before stays).
- The engine on a record whose col is none: the jump lands on the line, at its first character that is no blank (`jump-to-line`) — where the shown text begins in the file, since the search trims the blanks at the start of a line.
- The band of the file: 14 cells and the colon (15 in all); a path longer than that is cut from its END, its start kept (`rows-cut`), as the datatable's path shows. `file-canonical-path` answers the path as the system names it (`/tmp/...` there is `/private/tmp/...`): the engine's rule for a buffer that holds a file ("asked by the file it DENOTES, never by the spelling of its path") wants the target canonical.
- The time: `project-search-cmd` over a made project of 275 matches: 12 ms and 53 ms in two runs in the process (the primitive walks and reads; the loose lines are a loop of `buffer-insert`).

### The census of piece 3, counted on the branch

Counted on 2026-12-28 at 15:54, from the code of the branch (the head of the build) and of main `b8db700a5`.

| Class | Count | Where the list comes from |
|---|---|---|
| project.tlisp on main `b8db700a5` | 109 lines, 8 defuns, 6 exports; `project-search-cmd` wrote the loose listing itself (a loop of `buffer-insert`, the buffer shown, read-only, no mode, no keymap) | `git show b8db700a5:src/tlisp/core/commands/project.tlisp` |
| project.tlisp on the branch | 102 lines, 8 defuns, 7 exports (+`project-search-at`, the query of the project search, the one the command and the refresh of the face share); the command keeps its name, its root detection and its messages, and makes the list by ONE call of the face's run | `wc -l`; `(export …)` of the module |
| The face module | `src/tlisp/core/commands/search-results.tlisp`: 238 lines, 14 defuns, 4 variables (`search-results-face`, `-pattern`, `-root`, `-kept`), 8 exported (6 functions and the 2 commands `search-results`, `search-results-refresh`), 2 interactive; the keymap `search-results` built on the buffer alone, the take-over of every other key | `wc -l`; `grep -c '^(defun'`; `(export …)` |
| The callables and the commands of the editor | 1928 callables (1919 on main `b8db700a5`) and 335 commands (333): the piece adds 9 callables (the 8 exports of the face module and `project-search-at`) and 2 commands (`search-results`, `search-results-refresh`) | `test/unit/command-docstrings-429.test.ts` (`OF_863_P3`, `COMMANDS_OF_863_P3`); `test/unit/tlisp-repl-393.test.ts` |
| The rows written | `test/unit/search-results-face-863.test.ts`: 29 rows, each seen RED on a tree of main `b8db700a5` (the standing witness, the file after its rows were strengthened; its head is printed inside the log) but three — the pins of the door (the prompt, the no-match message, Escape: C-26 says "as on main"), green there and said here; `tmax-use/tests/search-results-863.tmax-use.ts`: the 500 rows of the journal made for the measure, through the real client | `GRADE/863/logs/main-search-results-face-863.log` (not committed); the record |
| The rows amended, with their reason | `project-search-564` (2 rows: the loose listing read by the line format, each with its reason), `command-docstrings-429` (its lists and its labels), `tlisp-repl-393` (1: the count), `manual-mode-keys-470` (KEYMAPS_OF_A_SECTION: the keymap `search-results` is the section "The Results of the Project Search"), `special-forms-428` (2 rows of the page of apropos-documentation for `form`) | the files themselves: each amended row says why |
| The manual | the section "The Results of the Project Search" (the mode `search-results`, the line format, the twenty-two keys) in the chapter of the searches, and the entry of `SPC p s` names the list; `docs/tmax/tmax.info` is its build (makeinfo --no-split, compared byte for byte: 356979 bytes) | `docs/tmax/tmax.texinfo`; the comparison at the build |
| The files of TypeScript that change under `src/editor` | 0 | `git diff --stat b8db700a5..HEAD -- src/editor` (empty) |
| The other lists are untouched | `rows.tlisp`, `occur.tlisp`, `grep.tlisp` have no diff from main; the freeze of the datatable is green (21) and `*grep*`'s reader green (36) | `git diff --stat b8db700a5..HEAD -- src/tlisp/core/commands/rows.tlisp src/tlisp/core/commands/occur.tlisp src/tlisp/core/commands/grep.tlisp` (empty); `GRADE/863/logs/rows-engine-863.log`, `grep-buffer.log` |
| The time through the real client | the Enter of the prompt to the list drawn, 500 rows: 7880 ms, at a load of the machine of 130 to 190 (the suite of another tab under the lock); a calm measure is to be written in the record | the artifact `search-500.txt` of the runner |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. Q-1 to Q-7 are the points of the order of the lead with their recommended options (the design
of the issue was accepted by the user on 2026-12-23: "rewrite accordingly"); the piece is built on
each recommended option and goes on at once. Q-8 to Q-12 are the tab's.

- **Q-1 (asks)** The pieces. Recommended: the five of the table above (the four of the order, the
  first one sized again in two, Q-8), each landing alone at 9 on the branch `issue-863`. Built on it.
- **Q-2 (asks)** The keys of a face. Recommended: `Enter` jumps in the same window; `Tab` in the
  other window with the list staying open; `Space` shows the line in the other window; `j` and `k` a
  row at a time; `n` and `N` next and previous; `q` closes; `g` re-runs the search with the same
  pattern; `l` recentres; `x` and `X` mark and unmark; `e` the edit mode; `C-c C-c` leaves it; `S`
  the replace. Every key is bound in the keymap of the buffer alone: no key of the normal state
  fires there. Built on it from piece 2 (C-4 holds the datatable at its twenty-four keys in piece 1).
- **Q-3 (asks)** `q`. Recommended: it closes the list and gives back the buffer shown before it,
  with its cursor where it was (as the buffer `*Agents*` does since #811 piece 5). Today `q` begins
  a macro in `*Occur*` (#944). Built on it (C-5).
- **Q-4 (asks)** A file open in the editor with changes not saved. Recommended: an edit or a replace
  through the list is written in its BUFFER, not saved behind the back of the user (as the refile
  does, #862); a file not open is written on the disk. Built on it in pieces 4 and 5. State: DECIDED
  2026-12-27: "Edit its buffer, not saved (Recommended)".
- **Q-5 (asks)** A newline typed in a row in the edit mode: discarded (the list creates no row).
  Built on it in piece 4.
- **Q-6 (asks)** The replace. Recommended: `S` asks for the replacement once; then from marked row to
  marked row: act, skip, act and show, `Y` = all the rest in all the files, quit. Each file is
  written (by the rule of Q-4); the list shows the new text. Built on it in piece 5.
- **Q-7** The line format in a narrow window (#936) and the six follow-ups (#874 to #879): not this
  piece. Recommended: leave.
- **Q-8 (asks)** The size of the first piece of the order ("the engine as ONE module, and occur as a
  face on it"). (a) TWO landings: piece 1 extracts the engine under the datatable and nothing else
  changes for the user; piece 2 builds occur on it; (b) ONE landing, as the order lists it.
  Recommended: (a). The rows of the datatable — about 9,800 lines in nine files, the sweep aside —
  are the proof that the extraction changed nothing, and they prove it best when the list that
  changes in the same landing is not there to explain a red. Built on it.
- **Q-9 (asks)** The commands of the keys of the datatable after the extraction. (a) The datatable
  KEEPS the names its manual and its `M-x` list name today (`markdown-datatable-jump`,
  `-next-row`, `-quit`, …): each is one step — its door, then ONE call of the engine; occur and the
  search results bind the commands of the engine as they are; (b) every face binds the commands of
  the engine and the seventeen names go (the manual rewritten, about twenty files of rows amended).
  Recommended: (a). The logic is in the engine alone either way (C-2); under (a) the rows of the
  datatable, the manual and the readers of its pages stay as they are, which is what C-3 needs to
  prove; the words of the datatable (`task`, `heading`) are the words of its docstrings. Built on it.
- **Q-10 (asks)** What `q` does to the buffer of the list. (a) It KILLS it, as the datatable closes
  today, and gives the buffer before back by its identity with its cursor — the three steps of
  `bury-buffer-and-switch`; (b) it buries it, as `*Help*` does, and the list keeps its rows and its
  marks. Recommended: (a): a buried list whose marks were cleared with its close would be a list
  the keys can read and not act on; to come back, the user opens the list again. Built on it (C-5).
- **Q-11 (asks)** The keys of a record. Recommended: `target` (a buffer or a path), `line` (from 0),
  `col` (from 0, or nothing), `text`; a task of the datatable is a record whose target stands under
  `file` — the name its scan has given it since #826, which the rows of the datatable and the
  refile read —, so the scan is not rewritten for the engine. Built on it.
- **Q-13 (asks)** The status line after `q`. Recommended: it is cleared (the third step of `bury-buffer-and-switch`): the buffer shown carries no message of the list. Before, `q` left the last message of the view standing. Built on it (C-5; the freeze names the snaps).
- **Q-12 (asks)** The bands of a row that is no task. The line format of the datatable is the state
  and the file; a row of occur has no state and needs the number of its line. Recommended: a band
  that a row does not have vanishes on the row (RFC-063, 13.5: no row carries an empty gap), and the
  engine knows three bands by name: the state (9 cells), the file (15, its colon counted), the number
  of the line (6, its colon counted, right-aligned). Built on it from piece 2.
- **Q-14 (asks; piece 2)** The name of the buffer on a row of occur, where every row is of the same buffer. (a) On
  EVERY row, in the band of the file, as RFC-063 13.5 and the row of piece 2 say: one line format for the three
  faces, the text on the same column (the 26th) in all; (b) the name in the first line of the list alone, and the rows
  sixteen cells wider for the text (`  12: text`, as Emacs does). Recommended: (a). Built on it (C-15).
- **Q-15 (asks; piece 2)** `i` in the list. On main the insert state can be entered in `*Occur*` and changes the
  text of the list, which changes nothing in the buffer searched. (a) `i` is NO key of the list until the edit mode of
  piece 4 (`e`): the list is read-only, as the datatable is; (b) `i` enters the insert state, as today. Recommended:
  (a) (RFC-063, 16: a wrong key in a list must not lose a note). Built on it (C-17).
- **Q-16 (asks; piece 3)** The surface of the third face. (a) The project search's `*Search Results*` (the door
  `SPC p s`, the command `project-search-cmd`): the issue names its query ("the project search keeps its pattern"),
  and the measure the issue asks for is "the project search over a journal"; the buffer `*grep*` of `grep.tlisp` is
  not a face of this piece — it is the hits buffer of the subsystem of #307 (the search by `rg`, its generations),
  with jumps of its own, and a face for it is a candidate follow-up; (b) `*grep*` as the third face, the project
  search staying as it is. Recommended: (a). The census of the spec had named `grep.tlisp` under `*Search Results*`;
  the tree holds the two apart, and the row of the lists says so now. Built on it (C-26, C-35).
- **Q-17 (asks; piece 3)** The mode and keymap of the list. (a) A major mode of its own, `search-results`, with the
  keymap `search-results` built on the buffer alone, as the datatable is `datatable` and occur is `occur`; (b) the
  mode `grep`, which `*grep*` holds: its page of the manual and its mode doc describe the keys of `*grep*` (`p` the
  previous hit among them), which the lists of the engine do not bind (the take-over says `p` is no key), and the
  page would tell two different sets of keys under one mode. Recommended: (a). Built on it (C-30).
- **Q-18 (asks; piece 3)** The band of the file, whose records span many files. (a) The path relative to the root of
  the project; a path longer than its band is cut from its end, its start kept (the engine's band, as the datatable's
  path shows); the first line of the list names the root, the pattern and the count; (b) the name of the file alone,
  as occur's band holds — every row of occur is of ONE buffer and its first line names it whole, but the rows of the
  search results are of many files, and the folder is the information. Recommended: (a). Built on it (C-28).
- **Q-19 (asks; piece 3)** The keys of the list. (a) The keys of the engine as occur binds them (Q-2, Q-9): `g` runs
  the search again in the root the list keeps and keeps the row of the cursor; `p` is NO key of the list (the engine
  steps by `N` and `k`; a user of `*grep*` finds `p` said by the take-over and on the page of the help); (b) `p` bound
  to the row before, as `*grep*`'s `p` is. Recommended: (a) — the same keys do the same things in the three faces,
  which is the design the user accepted on 2026-12-23. Built on it (C-30, C-32).
- **Q-20 (asks; piece 3)** The target of a record. (a) The path as the system names it (`file-canonical-path`): the
  engine's own rule for a buffer that holds a file, so a jump finds the buffer that holds the file under whatever
  spelling it was opened by; (b) the path as the walk answers it, as the datatable's scan paths stand. Recommended:
  (a). Built on it (C-27).

## Out of this piece

- A regular expression for the pattern of occur (on main and on the branch it is a literal string: `search-find-all-matches` is `indexOf`): a follow-up, not filed (round 2-2, at the bar).
- A regular expression for the pattern of the project search (the primitive `project-search` holds a literal string over the text of the files, as occur's search does): a follow-up, not filed.
- `*grep*` as a fourth face (the hits buffer of #307: the line format, the marks and the keys of the engine over its hits; the mode `grep` and its keymap `grep-results` would give way): a follow-up, not filed (Q-16).

- Thirteen of the twenty-four commands of the keys of the datatable declare no `(interactive)` on main `e936bf670`: they are not commands of M-x (`j`, `k`, Home, End, Tab, the space bar, the half pages, the pages, the columns, `C-l`). The piece declares it exactly where main does, so that the extraction changes nothing; `description-rules-447` (D5 R1) holds eleven of their descriptions to a verb of the act first once they declare it. #947.
- Rows of time under a load: `key-names-448` (one row by its own bound of 30 s) and `mode-page-445` (ended by the limit of four minutes) went red under a load of 45 and were green an hour before; `tlisp-reference-469` ended by the limit on the branch and is red on main in the baseline `f87d1ea52`. Not of this piece: the second is #945.
- A free-text term over the title of a task in the match string of the datatable (a `{regexp}` over
  the text, not the tags): asked of the user when the filter was built.
- Renaming the list buffer and copying it (#879); the lines of context (#874), the region alone
  (#875), the matched parts collected (#876), the case rule (#877), occur over many buffers and
  files (#878).
- The live refresh of the datatable (#855): the issue names it in its seventh point; the word of the
  user of 2026-12-23 keeps this piece to the engine, the mode, the edit, the marks and the replace.
  When it lands, the lists will share it as they share the engine.
- The line format in a narrow window (#936); `M-x occur` asking for its pattern (#941); the check
  that refuses a binding under a dead name (#942).

## Where the rest is

- The record of the run: `RECORD-863-row-engine.md`.
- The order of the tab: `ROWS863-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/863/` (not committed).
