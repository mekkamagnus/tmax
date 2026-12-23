# SPEC-851 — the datatable, piece 1: the default view is the flat list of tasks, in the line format, with the wrap and the keys of the list; the rename from the agenda (RFC-063 §13.2, §13.5, §13.6, §14.3, §15, §16) (#851)

Status: landed on main `7ecefd06` on 2026-12-23 at 21:54, grade 9 at round 1 (glm-5.4[1m]); the code head `5be74a87`, rebased twice (on `e78d84f6`, then on `7e3f8379`), the heavy runs of the end on it (the chain `e3`); the issue is closed; the comment: https://github.com/mekkamagnus/tmax/issues/851#issuecomment-7995251001

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-851-markdown-datatable-tasks-view.md` beside this file. This file changes only
when the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

`M-x markdown-datatable` opens the buffer `*Datatable*`: ONE list of every heading of the Markdown
files of the set of folders that carries a state tag, with no state header. The rows stand by state,
in the order of the list of the state tags, then by file. Each row is the line format of RFC-063
§13.5: the state as a word in a band of 9 cells, the file in a band of 15 with its colon, every
title on column 28, the tags flush right. The title wraps by default, indented under the title
column; a task that wraps is ONE row to the keys. The view is a major mode of its own, `datatable`,
whose keys take over the buffer: `j`, `k`, `Enter`, `Tab`, the space bar, `q`, `g`, `Home`, `End`,
`G`, `C-d`, `C-u`, `C-f`, `C-b`, `H`, `L`, `C-l` and `?`; no other key of the normal state fires
inside it.

What landed as the agenda (#826) is renamed: the command, the buffer, the major mode, every defun,
the tests and the manual. `markdown-agenda` stays as an alias that opens the default view, for one
release of grace.

The state tags come from ONE settable list, `markdown-datatable-state-tags`, read by the scanner,
the sort and the view alike. The logic is T-Lisp; nothing of TypeScript is added.

## Decisions of the user

- 2026-12-22, at about 19:10 to 19:24: "3 but let each piece land separately so that I can use it as
  things land. The minibuffer and global todo view is most valuable right now. Really any view can be
  built just form the tags. Also proper presentation of spacing is important." (message; RFC-063,
  section 13).
- 2026-12-22, at about 19:10: "This looks good for a default. Keep this as the default global todo."
  (message; the flat list with no header, RFC-063, section 13.2).
- 2026-12-22, at about 19:40: "wrap by default. the point is to see the headline fully so that next
  actions can be decided. toggle the ... in order to minimize and see more information" (message;
  RFC-063, section 13.5: the title wraps by default, the ellipsis is the toggle).
- 2026-12-22, at about 20:00: "let's go with datatable" (message; RFC-063, section 14: the name).
- 2026-12-22, at about 20:05 and 2026-12-23 at about 00:10: "It seems like it should be a block view
  right?"; "tasks, show done" (a dialog of the lead; RFC-063, section 15: the default view is the one
  block `tasks`; completed tasks are shown).
- 2026-12-23, at about 02:50: "j/k for going up and down the list. visiting the headline or jumping
  to it" (message; the issue #851).
- 2026-12-23, at about 03:00: "Are there any vital keys I'm missing?" (message; the table of the keys a
  list of tasks cannot do without, the issue #851).
- 2026-12-23, at about 03:02: "Let's have the datatable view take over so that there are no
  collisions. Sort of like a modal. This vital key list is great" (message; RFC-063, section 16: the
  view is a mode).
- 2026-12-23: "`#completed #cancelled` should still be defaults" (the word of the user, quoted by the
  issue #851: the default of the list of the state tags).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | **The rename, whole.** `M-x markdown-datatable` opens `*Datatable*`, in the major mode `datatable`. The module is `editor/commands/markdown/datatable` (`src/tlisp/core/commands/markdown/datatable.tlisp`); every defun of it is named `markdown-datatable` or `markdown-datatable-*`, but the alias. No file of `src`, `test`, `tmax-use`, `docs/tmax` or `.chore44-baseline` names `agenda-*`, `*Agenda*` or the mode `agenda`, and `markdown-agenda` names the alias alone: an interactive command that opens the default view. The module of the colours (#840) reads the word rule of a tag under its new name, never a copy | `rg -l -i -e 'markdown-agenda' -e 'agenda-' -e '\*Agenda\*' -e '"agenda"' src test tmax-use docs/tmax .chore44-baseline` answers 10 files on main; after the piece its lines name the alias alone (the four patterns, read on every text file of those roots); test/unit/markdown-datatable-851.test.ts: the row of the alias, the row of the names |
| C-2 | **The scanner is the landed one**, reused and not copied: the rows of #826 on the rule of a heading, of a tag, of the fences and of the walk of the folders stay, under the names of the rename. The scan reads file by file: one text by file, never the notes joined | `test/unit/markdown-datatable-826.test.ts`, the rows of C-1 to C-7 of SPEC-826; the row of the counter of C-10 of SPEC-826 |
| C-3 | **ONE settable list.** `markdown-datatable-state-tags`, a variable of the module, read by its name; its default is `todo next doing completed cancelled`. The scanner, the sort and the view read it through ONE reader (`markdown-datatable-states`), at each build. The list has ONE door, `markdown-datatable-state-tags-set`, that an init file calls under its bare name: it refuses a name that no tag can spell, a name twice, or no list, and keeps what stood. (A `setq` of a variable of a module is refused by the evaluator, under either name, from an init file too: measured before this was written, the record M-6b — the journal of the editor is set the same way.) A tag that is not in the list is a scope tag, never a state: a heading that carries it is no task until the list names it, and one that names it shows it where the list puts it. The order of the list is the order of the states in the view. A heading with two state tags has the first of the list as its state and shows the other as a tag. The empty list is a set: no heading is a task, and the view says so with the list | test/unit/markdown-datatable-851.test.ts: the rows of the list (the default; outside the list, inside, the order; two states on a heading; the setter under its bare name and under the name of its module; the empty list; what the setter refuses; the `setq` refused under both names) |
| C-4 | **The default view is ONE list.** No state header and no rule between the states. The rows stand by the index of their state in the list, then by the path of their file as the system names it, then by the line of their heading. Completed tasks are shown where the list puts them (last by the default). The first line names the folders and the count as the agenda as landed did, under the word `Datatable:`; the line of what is not saved is there when a scanned file has a buffer with changes not saved (as landed); with no task the line says so, with the names of the list | the same file: the rows of the order (two states, two files, lines out of order in a file), the first lines; the rows of C-8 and C-11 of SPEC-826 kept in `markdown-datatable-826.test.ts` for the lines over the rows |
| C-5 | **The line format** (RFC-063 §13.5). On the first line of a row: 2 blank cells; the state as a word in capitals, in a band of 9 cells; 1 blank cell; the file from the folder of the set that holds it, with its colon, in a band of 15 cells; 1 blank cell; the title from column 28. Every title begins on column 28, whatever its state or its file. A file longer than its band is cut at a character boundary to fill it, with its colon. The other tags of the heading stand flush right as `:tag:tag:`, the group ending 2 cells before the last column of the text of the window; a row without tags has its room to there | the same file: the rows of the bands (a state of 3 letters and one of 9, a file of 5 letters and one of 15, a row without tags, a row with three tags), read from the capture of the daemon |
| C-6 | **The title wraps by default.** A title wider than its room continues on lines of their own, each indented 28 cells, broken at a blank; a word wider than the room is cut at a character boundary, and a character two cells wide is never cut in two. The bands and the tags stand on the first line alone. No line of a row is wider than the text of the window while the tags fit. A tab in a title is drawn as one space. When the group of tags alone leaves no cell for the title, the first line holds the bands and the tags from column 28, and the title wraps on the lines after | the same file: the rows of the wrap (a title that fits, one that wraps at a blank, a word wider than the room, an emoji and a wide character at the edge, a tab, a title of no cell of room) |
| C-7 | **The ellipsis is the toggle, off by default.** `M-x markdown-datatable-ellipsis-toggle` turns it on and off; when the view is the buffer shown, it is drawn again at once with the new setting. On: every title is on ONE line, cut to its room less one cell and ended with `…` (a title that fits has no ellipsis); a row is one line. The setting holds for the session, across the rebuilds of the view | the same file: the rows of the toggle (off by default; on: a long title cut, a short one whole; off again: the wrap is back) |
| C-8 | **A task that wraps is ONE row to the keys.** A map from every line of the buffer to its task is made when the view is drawn; no key reads a file. With the cursor on a continuation line: `Enter`, `Tab` and the space bar act on that task. `j` goes to the first line of the task after the task of the line under the cursor; `k` goes to the first line of the same task (from a continuation line) or of the task before. On a line over the rows, `j` goes to the first task. With no task after (before), the cursor stays | the same file: the rows of the keys on a wrapped task |
| C-9 | **The proof of the list is its rows.** On the fixture, the tasks the view names, each as (its file, the line of its heading), are exactly those the scanner finds with a state in the list: the expected values are written in the row from the tables of the fixture, never read from the code of the view; only the order and the layout differ from the agenda as landed. And every row is paired with ITS heading by the file itself: the title on the row is the text of the heading that stands at that line of that file. The same on the FILE OF THE USER, a copy, with `todo next doing landed parked` set in the init file of the measure: every line the agenda as landed names on that copy, line for line, and in the order of the list `(record)` | test/unit/markdown-datatable-851.test.ts: the row of the list and the row of the pairing; the record, M-7 and M-8 |
| C-10 | **The view is a mode.** The major mode `datatable` is registered with no extension and no syntax language, and has its doc; the buffer is read-only, not modified, in the normal state; the line of the mode on the screen names the mode; the keymap is built once per buffer of the view and attached to it. `gg` is NOT bound: the wait of a prefix has no end in the lookup (M-2), so the first row is `Home` and the last is `End`. The buffer shows no numbers of its lines | test/unit/markdown-datatable-851.test.ts: the row of the mode, the row of the keymap, the two rows of the real path (the line of the mode read on the screen) |
| C-11 | **The keys, each under the name the editor gives it.** `j`: the row after; `k`: the row before; `Enter`: the task under the cursor, in the same window; `Tab`: in the other window; the space bar: shown in the other window, the cursor kept in the list; `q`: the view closed; `g`: built again; `Home`: the first row; `End` and `G`: the last row; `C-d`, `C-u`: half a page down, up; `C-f`, `C-b`: a page right, left; `H`, `L`: the first, the last column; `C-l`: the row under the cursor recentred; `?`: the help of the view. The space bar is bound under the name of ONE space, the name the handler asks a press of it by (measured: M-2); the manual and the page of the help write it `SPC`. Every binding is pressed by a key in a test: by the name the handler gives it in an editor of the process, and by the bytes of a terminal in the real client (in a pseudo-terminal `ESC [ H` arrives as `Home`). None is bound under a name no press gives (`RET`, `TAB`) | test/unit/markdown-datatable-851.test.ts: the rows of each key through `handleKey`, and the two rows of the real path (the terminal client in a pseudo-terminal at 100 and at 80); `tmax-use/tests/datatable-851.tmax-use.ts` (every key but `Home` and `End`, which the headless door of the harness cannot name: the record, M-9) |
| C-12 | **No key of the normal state fires inside the view.** Every key of ONE press the lookup would hold in the view — a key alone, or the first key of a sequence — that the view does not bind is bound in the keymap of the buffer to ONE command that says it is not a key of the datatable and that `?` shows its keys; so no sequence of the normal state can be typed there. `C-g` and `Escape` stay the keys of the handler. Measured: `i`, `a`, `x`, `d`, `v`, `R`, `s`, `:`, `n`, `t`, `/`, `\`, the space leader `SPC x`, `C-w`, `z`, `C-o`, `0` change no buffer, no mode and no cursor; the editor stays in its normal state; in the real client `i`, `x` and `:` too. A digit 1 to 9 is no key of the view in this piece (it is the count of the handler): every key of the view drops that count, so it leaks into no buffer | test/unit/markdown-datatable-851.test.ts: the row over every name of `keymap-all-keys`, the row of the keys named here, and the rows of the real path |
| C-13 | **`Enter`, `Tab`, the space bar, `q`, `g`.** `Enter` opens the file of the task on its heading in the same window, a file being ONE buffer whatever the spelling that opened it (as landed). `Tab`: with one window, the window is split on the right; the file of the task is shown in the OTHER window on its heading and the cursor goes there; the list stays open in its window, with its mode. The space bar does the same without moving the cursor out of the list. `q` closes the view: its buffer is gone and the window shows the buffer the user was in when the view opened; a split that `Tab` made stays. `g` builds the view again from the disk and keeps the cursor on the task it was on (by its file and its line), on the first line of that task; a task that is gone leaves the cursor on the row at the same place in the list, else on the first row | the same file: the rows of each; the rows of C-9 and C-11 of SPEC-826 kept in `markdown-datatable-826.test.ts` for `Enter` and `g` |
| C-14 | **The keys of the scroll.** `Home`, `End`, `G`: the first line of the first, of the last task. `C-d`, `C-u`: the page moves by half the height of the window, and the cursor stands on the first line of a task: the first after the line it lands on, the last before, and the nearest task when that line is past the last row or over the rows (measured in a real client: the record, M-7). `C-f`, `C-b`: the view moves by the width of the text of the window, right and left, never left of column 0 and never past the last column of the widest row; with no row wider than the window, `C-f`, `C-b`, `H` and `L` move nothing. `H`: column 0, the cursor on its column; `L`: the last columns of the widest row. `C-l`: the row under the cursor in the middle of the window | test/unit/markdown-datatable-851.test.ts: a row by key; the rows of the real path |
| C-15 | **`?` is the help of the view**: a page of the help (the `*Help*` buffer, the mode `help`) whose first line names the datatable and that holds one line by key of the view, the key and what it does; `q` on the page returns to the view, which keeps its mode and its cursor | the same file: the rows of the page |
| C-16 | **Measured in a real client, at 100 columns and at 80**: every title on one column, every group of tags ending on the last column but two, a long title wrapped under the title column at 80 and on one line at 100, the line of the mode naming the mode, the cursor on the first task. One capture of each is in the record. The window of the view has no gutter: the numbers of a view are numbers of nothing, and the drawing the user approved has none | the two rows of the real path of test/unit/markdown-datatable-851.test.ts (the terminal client in a pseudo-terminal: its screen is what the client writes); `tmax-use/tests/datatable-851.tmax-use.ts` at the width the daemon gives its window, the columns compared; the record: the captures on the FILE OF THE USER (M-7). The harness of tmax-use has no frame, so its window keeps the width of the daemon and the hundred columns are measured with the real client (the record, M-9) |
| C-17 | **The faces.** The word of the state has the face its tag has in `markdown-tag-faces` (the one list of #840: set it, and the view follows); the band of the file is grey (`help-note`); the title and the tags have no face of the view. A view built again has the faces of its new lines alone | the same file: the rows of the faces read from the capture |
| C-18 | **The logic is T-Lisp.** Nothing of TypeScript is added: the primitives the module asks are those the editor had. The commands that enter M-x are six: `markdown-datatable`, `markdown-datatable-jump`, `markdown-datatable-quit`, `markdown-datatable-refresh`, `markdown-datatable-ellipsis-toggle` and the alias `markdown-agenda`; each has the docstring a command must have. The three inventories of the callables name the functions of the module under their new names and no old one | `test/unit/editor-api-registry.test.ts`, `test/unit/chore44-baseline-inventory.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts` |
| C-19 | **The manual** has the chapter of the datatable, in the place of the chapter of the agenda: the statement of the mode `datatable`, the rule of a task, the list of the state tags and how it is set, the line format, the wrap and the ellipsis, the table of the keys of the view, the settings of the folders, and the alias of one release; its examples name folders of their own, never the path of a user's journal; its `.info` is built from it | the row of the manual in `test/unit/markdown-datatable-851.test.ts`; `test/unit/manual-mode-keys-470.test.ts` (the keymap `datatable` classed); `test/unit/manual-keys-470.test.ts` |
| C-20 | The rows of the change are SEEN red on the source of main `c759c02d`, by name; the rows of #826 that are rewritten for the new view are seen red on the module of main `(record)` | the record, "Measured before round 1" |
| C-21 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the three typechecks; the content check `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The keys of the view

| Key | The command | Does |
|---|---|---|
| `j` | `markdown-datatable-next-row` | the task after, on its first line |
| `k` | `markdown-datatable-previous-row` | the task before, on its first line |
| `Enter` | `markdown-datatable-jump` | the task under the cursor, in the same window |
| `Tab` | `markdown-datatable-display-other-window` | the task in the other window; the cursor goes there |
| the space bar | `markdown-datatable-show` | the task in the other window; the cursor stays |
| `q` | `markdown-datatable-quit` | the view closed |
| `g` | `markdown-datatable-refresh` | built again from the disk |
| `Home` | `markdown-datatable-first-row` | the first task |
| `End`, `G` | `markdown-datatable-last-row` | the last task |
| `C-d`, `C-u` | `markdown-datatable-half-page-down`, `markdown-datatable-half-page-up` | half a page |
| `C-f`, `C-b` | `markdown-datatable-page-right`, `markdown-datatable-page-left` | a page right, left |
| `H`, `L` | `markdown-datatable-first-column`, `markdown-datatable-last-column` | the first, the last column |
| `C-l` | `markdown-datatable-recentre` | the row under the cursor in the middle |
| `?` | `markdown-datatable-help` | the help of the view |
| every other key of one press the lookup holds | `markdown-datatable-not-a-key` | says it is no key of the view |

`x`, `X`, `/`, `\`, `v`, `n`, `N`, `1` to `9`, `t`, `y`, `R`, `s` and `r` are the keys of the pieces
that follow (#852, #853, #855, #860, #862): in this piece they are not keys of the view, and the
take-over of C-12 answers for them.

## The census of each class

The rows that compare the piece with main were read on main `c759c02d` before round 1; the counts of the classes the
piece changes were read again at the head that went to round 1, and are read again at the head that lands (the record,
the Evidence).

| Class | Count | Where the list comes from |
|---|---|---|
| The functions of the module | 97 as landed at the head: 46 renamed (the 8 public and the 38 helpers of the agenda, under the prefix of the datatable) and 51 of the view and of the keys; 33 are exported, and 3 variables with them (the list of the state tags, the rows, the width) | `rg -c '^\(defun ' src/tlisp/core/commands/markdown/datatable.tlisp`; the clause `(export …)` of the module |
| The variables of the module | 17: the 7 of the agenda renamed, and 10 of the piece (the rows of the view, the map of its lines, the buffer the user came from, the ellipsis, the width drawn for, the keys the handler keeps, and the four numbers of the line format); 3 are exported | `rg -c '^\(defvar ' …` on the file of the head |
| The commands that enter M-x | 6: `markdown-datatable`, `markdown-datatable-jump`, `markdown-datatable-quit`, `markdown-datatable-refresh`, `markdown-datatable-ellipsis-toggle` and the alias `markdown-agenda`; the commands of the editor are the 286 and the callables the 1769 at the rebased head (the 1744 of main after #499, and these twenty-five) | the six `(interactive)` of the module; `COMMANDS_OF_826` and `COMMANDS_OF_851` of `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts` |
| The major modes registered by the module | 1: `agenda` as landed, `datatable` after | `rg -n 'major-mode-register "' src/tlisp/core/commands/markdown/` |
| The keys the keymap of the view holds | 18 written in the module, each to ONE command (`j`, `k`, `Enter`, `Tab`, the space bar under the name of one space, `q`, `g`, `Home`, `End`, `G`, `C-d`, `C-u`, `C-f`, `C-b`, `H`, `L`, `C-l`, `?`), and one binding of the take-over by key of ONE press among those the lookup holds and the view does not bind | `rg -o 'keymap-set-key kmap "[^"]*"' …` on the file answers the 18; the row of C-12 counts the take-over over every name of `keymap-all-keys` |
| The calls of `key-bind` in the module | 0 before and after: no key of another buffer opens the view | `rg -c 'key-bind' …` on the file answers 0 |
| The keys of the normal state the take-over covers | 216 bindings: 99 of one key, 117 sequences, with 24 beginnings; `keymap-all-keys` answers 304 names in `*scratch*` with no client window (M-5) | `keymap-bindings-local` of `normal-keymap` in an editor of the process (`normal.tlisp` alone holds 73 `key-bind`: the state holds those of the modes it loads too) |
| The primitives of TypeScript the module asks | those the agenda as landed asked (C-15 of SPEC-826) and, for the view: `window-text-width`, `string-display-width`, `window-count`, `split-window-right`, `window-next`, `window-prev`, `window-current`, `viewport-left-set`, `viewport-left-get`, `half-page-down`, `half-page-up`, `minor-mode-set`, `buffer-set-face-line`, `buffer-face-clear`, `buffer-set-read-only`, `buffer-list`; none added | `rg -n -o -e 'api\.set\("[a-z-]+"' -e 'ops\.set\("[a-z-]+"' src/editor/api` (each of the fourteen names is answered) |
| The rows of #826 the piece keeps | 55 in `test/unit/markdown-datatable-826.test.ts` (56 on main: the row of the manual is read by the rows of #851 now): the rows of the scanner as they were under the new names, and the rows of the view written again for the flat list | `grep -c '^  test(' …` on the file of the head and on the file of main |
| The rows of the piece | 47 in `test/unit/markdown-datatable-851.test.ts` (two of them THE REAL PATH: the terminal client in a pseudo-terminal at 100 columns and at 80), and two measures in the harness of tmax-use (`datatable-851.tmax-use.ts`, `datatable-826.tmax-use.ts`) | `grep -c '^  test(' …` on the file of the head |
| The files that name the agenda on main | 19: the baseline of the functions of the markdown, the module of the agenda, the module of the colours, five files of rows (826, 840, docstrings-429, mode-keys-470, repl-393), the measure e2e of 826, the manual and its `.info`, the RFC, its example and its index, three records (826, 839, 840) and two specs (826, 840) | `git grep -l -i -e 'markdown-agenda' -e 'agenda-' -e '\*Agenda\*' -e '"agenda"' c759c02d` (the aggregator, which loads `markdown/agenda` by the name of its module, makes a twentieth file that the search does not match); the RFC, its example and index, and the specs and records are history and keep their words |
| The files of the change | 16 beside the spec and the record: the module under its new name (the file of the agenda removed), the aggregator, the module of the colours, the two files of rows under their new names and the one of the piece, the two measures of tmax-use, the manual and its `.info`, the baseline of the functions of the markdown, four files of the inventories (docstrings-429, repl-393, mode-keys-470, tags-840) | `git diff --name-status -M c759c02d -- .` on the branch |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece goes on at once on the recommended option.

- **Q-1 (asks)** The first and the last row. Measured (M-2): a key that is a prefix in a keymap
  never fires alone — nothing came at 40 ms, 200 ms, 1 s or 2 s, because the lookup has no timeout; so
  `gg` cannot stand beside a `g` that rebuilds. In a real client `Home` and `End` arrive whole under
  their names (M-4). (a) `Home` is the first row, `End` the last; (b) `Home` the first, `End` AND
  `G` the last (the table of the issue names `G`, and it costs no wait); (c) a timer built for `gg`.
  Recommended: (b). Built on (b).
- **Q-2 (asks)** The toggle of the ellipsis has no menu in this piece (the menu `v` is #853).
  Recommended by the lead: the command `M-x markdown-datatable-ellipsis-toggle` here. Built on it (C-7).
- **Q-3 (asks)** `Tab` and the other window. Measured (M-3, M-4): the editor gives a second pane — a
  split on the right makes two windows of 49 and 50 cells at 100 columns. Recommended by the lead,
  as built (C-13): with one window `Tab` splits on the right and shows the file in the other window,
  the cursor there; the space bar shows without moving; `q` closes the view and shows the buffer the
  user came from, and a split that `Tab` made stays (the keys of the windows close it).
- **Q-4 (asks)** A scanned file that is open with changes not saved: the scanner reads the disk.
  Recommended by the lead: the first lines of the view say so. Built on it (C-4), as landed.
- **Q-5 (asks)** The marks (`x`, `X`) belong with the edit of tags (#860). Recommended by the lead:
  not bound here. Built on it.
- **Q-6 (asks)** The take-over. Measured (M-5): in the agenda as landed, the door of dired lets the
  keys of the normal state fire inside the view — `i` put the editor in insert mode, `x` and `d`
  reached the buffer. (a) every other key the lookup holds answers "not a key of the datatable"
  (C-12): the window keys (`C-w`), the leader (`SPC …`), the command line (`:`) and the jump back
  (`C-o`) do nothing in the view; (b) the keys the view does not bound are those of the normal state,
  as in `*Dired*`. Recommended: (a): the word of the user is "take over… like a modal", and a wrong
  key (`R`, `s`) must not put a list of tasks in a mode of its own. Built on (a).
- **Q-7 (asks)** The gutter. The buffers of the editor show the numbers of their lines (4 cells).
  (a) the buffer of the view shows none: its lines are numbered for nothing, and the drawing the user
  approved has none (measured, M-5: `minor-mode-set "line-numbers" nil` in the buffer alone gives the
  width of the whole window); (b) the gutter stays, as in every special buffer. Recommended: (a). Built on (a).
- **Q-8 (asks)** The colours of the state words (RFC-063 §13.6, piece 1). (a) from the one list of
  #840, `markdown-tag-faces` — the word of a state has the face its tag has there; the band of the
  file is grey; (b) no colour in this piece. Recommended: (a): "ONE list for both" (RFC-063 §13.2).
  Built on (a).
- **Q-9 (asks)** The lines over the rows. (a) the line of the title and, when there is one, the line
  of what is not saved — as landed, under `Datatable:`; no rule, no line of hints (the help is on `?`,
  the status line names the mode); (b) a rule under and over the rows and a line of hints, as on the
  drawing. Recommended: (a): a line at the end of a list scrolls away with it. Built on (a).
- **Q-10 (asks)** The alias. (a) `markdown-agenda` alone keeps its name (C-1); the two setters and the
  two scans are renamed with no alias, as the issue says; (b) an alias for each old name. Recommended:
  (a). Built on (a).
- **Q-11 (asks)** A window made narrower or wider does not draw the view again: its lines keep the
  width they were drawn for, and `g` draws them again. (a) leave to #855 (the live refresh);
  (b) the view draws itself again at a resize in this piece. Recommended: (a). Built on (a).
- **Q-12 (asks)** A file longer than its band of 15 cells. (a) cut at a character boundary, with its
  colon (C-5); (b) the band grows and the titles of the other rows stay on column 28, with the long
  file running into its title. Recommended: (a): every title on one column is the requirement. Built on (a).
- **Q-13 (asks)** The digits 1 to 9 in this piece: the handler reads them as a count before it asks
  the keymaps. (a) no key of the view here; every key of the view drops the count (C-12); #852 binds
  them to a level; (b) `3 j` goes three rows. Recommended: (a). Built on (a).
- **Q-14** `Escape` in the view is not bound: the handler answers as it does with nothing pending.
  Recommended: leave; a later piece may bind it as `q`. State: open.
- **Q-16 (asks)** How an init file sets the list of the state tags. Measured (the record, M-6b): a `setq` of a
  variable of a module is refused by the evaluator, under the bare name and under the name of the module, from an
  init file too; the setter sets it under either name (the journal of the editor is set the same way). (a) with
  `markdown-datatable-state-tags-set`, by its bare name: `(markdown-datatable-state-tags-set '("todo" "next"
  "doing" "landed" "parked"))`; (b) a change of the evaluator so that `setq` reaches an exported variable
  (TypeScript). Recommended: (a). Built on (a).
- **Q-17 (asks)** `Tab` and the cursor of the terminal. Measured in a real client (the record, M-10): while the
  RIGHT window is current, the terminal client draws the cursor of the terminal in the columns of the LEFT window —
  with every split of the editor (`C-w v`, `C-w w`), in a plain file, before this piece. So after `Tab` the keys act
  in the file, and the cursor is drawn on the list. (a) `Tab` stays as the issue says and the defect of the client is
  filed as its own issue; (b) while the defect is there, `Tab` does not split: it shows the file in the place of the
  list, as `Enter` does, and `q` comes back; (c) this piece mends the client. Recommended: (a): the piece adds no
  TypeScript, and the defect reaches every split. Built on (a).
- **Q-18 (asks)** The toggle of the ellipsis and the take-over, together (the grader of round 1, finding 1). M-x is
  `SPC ;`, and inside the view the space bar is a key of the view: the toggle cannot be run while the view is shown.
  (a) the command `M-x markdown-datatable-ellipsis-toggle` stays, run outside the view (press `q` first, then `M-x`,
  then open the view again); the manual and the page of the help say so; a key of the view for the toggle would take
  one of the keys of a later piece (`v` is the menu of #853); (b) bind the toggle to a key of the view now.
  Recommended: (a). Built on (a).
- **Q-19 (asks)** The split that `Tab` makes narrows the window of the list (the grader of round 1, finding 5): the
  rows were drawn for the width the list had before the split, and every title is cut at the edge until `g`. (a) the
  view draws itself again for the width its window has after the split (the drawing the view does at its build, made
  again at the one place where the piece itself narrows the window); (b) leave it to #855 (the live refresh), which
  also draws the view again at a resize. Recommended: (a). Built on (a).
- **Q-15** A buffer `*Agenda*` kept by a saved workspace of an earlier session: its mode `agenda` is
  no more. Recommended: leave; the editor shows it as it shows a buffer whose mode is not known.
  State: open.

## Out of this piece

- The filter in the minibuffer (`/` and `\`): #852.
- The edit of tags and the marks `x` / `X`: #860. The refile: #862.
- The saved views and the menu `v` (the ellipsis goes there): #853.
- The live refresh (a scanned file changed, a window resized): #855.
- A key that opens the view from the normal mode: #856.
- The wrap inside tables: #842. The row engine that joins occur to the datatable: #863.
- The cost of the rule of a heading (about one millisecond a heading): #871.
- The buffer of a view wider than the window: the gutter of 4 cells in every other special buffer,
  and the view drawn again at a resize (#855).
- The points of #826 that stay open there (Q-2 a subtask away from its parent, Q-7 a link not
  followed, Q-8 a hidden folder entered).
- **The cursor of the terminal client with a split** (Q-17): while the right window is current the client draws the
  cursor in the columns of the left window. Measured on 2026-12-23 at 12:26 with the keys of the normal mode alone in a
  plain file (`C-w v`, `C-w w`, `j j l l l`: the editor answers the window 1 current and the cursor at line 2, column 3;
  the client moves the cursor of the terminal to row 3, column 8, where the right window begins at column 51). Read in
  the code: `getCursorScreenOffset` (`src/frontend/render/buffer-lines.ts`) answers the column of the cursor without
  the place of the window that is current. The probe: `GRADE/851/build/probe-split-cursor2.test.ts`, its log
  `GRADE/851/logs/probe-split-2.log`. To file.
- **The harness of tmax-use has no frame** (the record, M-9): `connect-frame` is no method of its door (the frames
  stay none), its keys are frameless, `Home` and `End` are in none of its tables of names, and the window of the
  editor keeps the width of the daemon. A frame in the harness would let a measure of tmax-use press `Home` and give
  its window a width. To file.
- `test/unit/markdown-module-boundaries.test.ts` is red on main `c759c02d` (two rows: AC11.1 and AC11.2). The branch
  adds the names of the datatable to the inventory the first row compares; the two rows stay as on main. Not changed
  here.
- The module of the colours exports one name more for the view: `markdown-tag-face-of` (the face of a state word in
  the datatable: the one list of the faces, #840).
- The file of the user is living: between M-1 (08:33: 50 tasks under the list of the user) and M-7 (about 12:10: 54)
  it changed. A count of it names the hour of its copy; the proof of the list (C-9) compares two views on ONE copy.
- The playbook `tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml` is red on main `7e3f8379` itself, at its step "when
  run inside the tmax repo the github remote resolves" (`"has-remote"` not found): it is the one failure of the sweep in
  each of the three chains of this piece, and it fails the same way alone on a tree of main (the record, Evidence). Its
  cause was not looked for here. To file.

## Where the rest is

- The record of the run: `RECORD-851-markdown-datatable-tasks-view.md`.
- The order of the tab: `DT851-ORDER.md` (not committed).
- The evidence (logs, measures, verdicts, coaches): `GRADE/851/` (not committed).
- The design: `docs/rfcs/RFC-063-markdown-agenda.md`, sections 13 to 16.
- The drawing the user approved: `~/.cache/tmax-ethereal/agenda-columns-2026-12-22/agenda-flat.txt`.
- The measures before round 1 and their scripts: `GRADE/851/measures/` (the kit of a private editor built from the
  code of the worktree, the TUI in a pseudo-terminal), `GRADE/851/build/` (the probes), a copy of the tree of main
  `c759c02d` for the comparison with the agenda as landed (`~/.cache/tmax-tabs/work-851-datatable-tasks-view/main-c759c02d`,
  with the `node_modules` of the worktree linked).
