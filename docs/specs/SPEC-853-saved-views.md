# SPEC-853 — the datatable, piece 3: saved views with blocks (a view defined in the init file is a list of blocks; `M-x markdown-datatable` asks the view and opens it in its own buffer) (#853)

Status: built — in grading (branch `issue-853`, built from main `9f819d8b4`, rebased on `6dc3a200c` and then on `1652d5ebd` — the landing of the prompt of the tags, which shares the module of the datatable and four files of tests; round 1 at 8 and round 2 at 8: their findings fixed or answered in the spec; the runs of the end are made on `3bfa978ef`: 60 mutants killed, the suite once with its 34 rows red compared by name, the sweep once, the typechecks; **round 3 at 9** (four findings MINOR: one of the code, fixed with its row, and the walk and the chain made again on that head; three of the papers) — the landing follows)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-853-saved-views.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

A view of the datatable is a list of BLOCKS, and a block is a header and a match string: the
match string of the filter the view already has (`markdown-datatable-make-matcher`; nothing of it is
copied). A view is defined in the init file with
`(markdown-datatable-define-view "gtd" "GTD" '(("To Refile" "todo") ("Next" "next") ("Waiting For" "waiting")))`
and kept by its name; the editor stores nothing on its own. `M-x markdown-datatable` asks the view
in the minibuffer, with completion over the views defined, and opens it: the view `tasks` (the one
block of every task, the view of pieces 1 and 2) in `*Datatable*`, as today; a view named otherwise
in `*Datatable: <name>*`. With two or more blocks, every block that selects a task draws its header
and its count (`To Refile (12)`); a block that selects nothing is not drawn; with one block no
header is drawn. A task that two blocks select is drawn in each, and every key of the view acts on
the row under the cursor in every block. The default view is the view `tasks` of one block: there is
no special case in the drawing. Several views can be open at once, each in its buffer with its own
state. The logic is T-Lisp; nothing of TypeScript is added.

## Decisions of the user

- 2026-12-22, at about 19:10 to 19:24: "let each piece land separately so that I can use it as
  things land" (a message; RFC-063, section 13 — this piece lands alone).
- 2026-12-22, at about 20:05 and 2026-12-23 at about 00:10: "It seems like it should be a block
  view right?" and "tasks, show done" (a message and a dialog of the lead; RFC-063, section 15:
  every view is a block view; the default view is the saved view `tasks` of one block; one block →
  no header; two or more → every block draws its header and its count).
- 2026-12-22, at about 20:00: "let's go with datatable" (a message; RFC-063, section 14.2: the
  command `M-x markdown-datatable` — "no argument opens the default view; … a view name opens a
  saved view"; the buffer `*Datatable*` for the default view, `*Datatable: gtd*` for a saved view).
- From the pieces before, still holding: 2026-12-25 at 00:55 "Into the open buffer (Recommended)";
  2026-12-25 at 03:09 "Write hidden rows too (Recommended)" (dialogs, said of the edit of the tags,
  SPEC-860; the keys of this piece write as the refile and the edit of the tags write).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | **The definition.** `(markdown-datatable-define-view NAME TITLE BLOCKS)` keeps a view by NAME and answers `t`. NAME is a word a tag can spell (letters, digits, a hyphen or an underscore; the rule the states use); TITLE is a string of one line that is not empty; BLOCKS is a list with at least one block, each a list of two strings: its header (one line, not empty) and its MATCH STRING, which the grammar of the filter takes (`markdown-datatable-parse-matcher`). A view defined again under its name takes the place of the first. REFUSED, each with a message that names the part: a name of another shape, a name that is empty; a title of another shape; no block; a block that is not two strings; a header that is empty or of several lines; a match string the grammar refuses (the refusal of the grammar, with the header named). A refusal keeps every view that stood | `test/unit/markdown-datatable-853.test.ts`: the rows of the definition (each shape taken; each refusal with the part named; the views before a refusal unchanged; a view defined again) |
| C-2 | **The command asks the view.** `markdown-datatable` declares its interactive spec: after Enter on the command in M-x, the minibuffer opens with the prompt `View: ` and the list of the views defined under the input from the start, cut to the room — the view `tasks` first, then the views of the init file in the order they were defined — and no row under the cursor. A name typed narrows the list by the styles of the editor; `Tab` puts the name under the cursor into the input. Enter gives the command the name as a string; Enter on the empty input gives it the empty string, and the DEFAULT view opens: `M-x markdown-datatable` alone opens the default view. `C-g` and `Escape` cancel: nothing opens. A call in code `(markdown-datatable)` opens the default view and asks nothing; `(markdown-datatable "gtd")` opens the view `gtd` | the same unit file: the rows of M-x by keys (the second prompt, its text, its list and its order; a name typed; the empty answer; the cancel), the rows of the two calls in code; the playbook |
| C-3 | **The code `t` of the interactive spec.** The spec string of a command takes a fifth code, `t`: `t<TABLE>:<prompt>` asks with completion over the table the module of the command exports under TABLE, no require-match, and gives the command the answer as a string. The four codes before (`s`, `n`, `f`, `b`) are unchanged; a code tmax cannot ask is still the error at the call. A spec that names a table no module exports is the error at the call too, naming the command and the table: the command does not run, no prompt opens | the same unit file: the rows of the parse (`t` alone; after an `s`; the prompt after the colon; a table that is not bound), the row that a command with `t` is asked its table's candidates and receives the answer, and the rows of `test/unit/interactive-spec-839.test.ts` green (unchanged) |
| C-4 | **A saved view opens in its own buffer.** `M-x markdown-datatable gtd` opens the buffer `*Datatable: gtd*`: the buffer that was current is kept (`q` shows it again), the buffer is in the mode `datatable` with the keymap of the view, read-only, no numbers of lines. Its lines: the first lines of the view as the default view draws them (the line of the marks and the line of the filter when they stand; then the title line; the line of what is not saved; a blank line), then its blocks in the order they were defined, each block's rows in the order of the view (by state, then file, then line). The title line of a view with a title is `<Title>: <the folders as the default view names them>` (Q-14) | the same unit file: the rows of the open by keys (the buffer, the mode, the keymap, the read-only flag, the buffer before it), the rows of the lines against the tables of the fixture; `tmax-use/tests/datatable-853.tmax-use.ts` |
| C-5 | **The header and the count.** A view with TWO OR MORE BLOCKS draws, for every block that selects a task, one line over its rows: `<Header> (<count>)` — the count of the rows the block draws — in the face `help-heading`, the face of a heading of the manual; one blank line parts a block from the block after it; no blank line between a header and its rows. A view with ONE block draws no header and no blank line: the rows stand under the first lines exactly as the default view draws them. The header rule counts the blocks DEFINED (Q-10): a view of three blocks where two select nothing draws the header of the third | the same unit file: the rows of the lines (two blocks; three blocks; one block of a user; the face of the header line; the blank lines), the rows that one block alone is drawn with its header when the others select nothing; the screen read through the capture |
| C-6 | **A block that selects nothing is not drawn**: neither its header nor a blank line stands for it. When the filter of the view stands, the count of a block is the count of the rows it draws under the filter, and a block left with no row is not drawn. When no block draws a row: with a filter standing and tasks in the scan that a block keeps (the filter emptied every block), the line `No task matches the filter.` as today; a filter standing over a view none of whose blocks selects a task keeps the line of the view (`No task in this view: none of its blocks selects a task.`), and its first line counts the rows of the view (`0 of 0 tasks`); with no filter, that same line of the view; a scan with no task keeps the line of pieces 1 and 2 | the same unit file: the rows of each case, the lines compared whole |
| C-7 | **The default view is the view `tasks`.** It is a view of one block whose match string is the list of the state tags in force, joined with `|`; it is built at each build, so it follows `markdown-datatable-state-tags-set` as before; with no state tag it has no block. Its buffer is `*Datatable*` (Q-7). A view named `tasks` that the init file defines takes its place (Q-13). THE GUARD: the lines of the default view on the fixture of the filter and on a copy of the file of the user are equal, line for line, to the lines the view drew on main — `9f819d8b4` at the first head, and `1652d5ebd`, the main the branch lands on, at the head that lands (the record holds the papers) | the same unit file: the rows of the default view under the default list, under another list, under none; the row of the user's view named `tasks`; THE GUARD: the lines of the default view against the lines pinned from main; the record, the same on the copy of the file of the user |
| C-8 | **A task in two blocks; the keys in every block.** A task that two blocks select is drawn in both, and its two rows are two rows to the keys: `Enter` on the second opens its file on its heading; `Tab` and `Space` show it; `t`, `x`, `X` and `R` act on the row under the cursor. `j` and `k` move from row to row and skip a header: the cursor never rests on a header line, before the first row or after the last. `Home`, `End`, `G`, `C-d` and `C-u` land on a row | the same unit file: the rows of each key in the second block (the line of the cursor; the file opened; the mark; the write; the move), the rows of `j` and `k` over a header; the playbook: the keys in the second block |
| C-9 | **The filter inside the blocks.** `/` asks the match string as before and the filter applies INSIDE every block: each block that keeps a row keeps its header and shows its filtered count; a block left with no row is not drawn. The first line is `Filter: <string> (N of M tasks)`: N the rows the view draws, M the rows the view draws with no filter (for the default view, M is every task of the scan, as before). `\` clears the filter and draws from memory; `g` reads the files again and re-applies it; `q` clears it with the view | the same unit file: the rows of the filter in a view of three blocks (the lines; the counts; a block emptied by the filter; the first line), of `\`, of `g`, of `q` |
| C-10 | **After a change the cursor stays in its block.** After `g`, after a write of `t`, after a refile and after the filter, the cursor is on the row of the task it was on, in the block it was in. The row is found as the N-TH row of that task, N its rank among the rows of that task before the build (a task drawn in one block: the first). When the task has no n-th row any more (it left that block), its first row; when it left the view, the row at the same place in the list; else the first row | the same unit file: the rows of the cursor after each (a task in two blocks, the cursor in the second), the playbook |
| C-11 | **Several views, each with its state.** With `*Datatable*` and `*Datatable: gtd*` both open, the keys act on the view of the buffer that is current: the rows, the line → task map, the filter, the marks, the scan and the buffer to go back to are those of THAT view. A filter that stands in one view stands in that view alone; a mark made in one view is a mark of that view (Q-15, Q-16). `q` closes the view of its buffer alone. A buffer of a view with no state behind it — one a saved workspace brought back — opens no file and writes nothing: `j` and `k` stay, the keys of a row say `No task on this line`, `g` builds its view again and `q` closes it | the same unit file: the rows that pass from one buffer to the other by `buffer-switch` and by `q` (the rows of each; `Enter` in each opens the right file; the filter of each; the marks of each), the rows of the buffer without a state |
| C-12 | **A name that is no view.** `(markdown-datatable "nosuch")` — by the prompt or in code — says `No view named "nosuch": the views defined are tasks, gtd` and opens nothing: the buffer current stays, the view open (when one is) keeps its state | the same unit file: the row of the message through the prompt, the row of the call in code, the row that the open view is unchanged |
| C-13 | **The logic is T-Lisp.** Nothing of TypeScript is added: the primitives the module asks are those the editor had. The commands that enter M-x are the twelve there (the spec changes one command; no command is added: `markdown-datatable-define-view` is a function of the init file, as `markdown-datatable-folders-set`). The docstrings name no issue and no RFC | the four inventories green at the head: `test/unit/editor-api-registry.test.ts`, `test/unit/chore44-baseline-inventory.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`; the rows that read every docstring: `test/unit/variable-page-425.test.ts`, `test/unit/description-rules-447.test.ts`, `test/unit/special-forms-428.test.ts` |
| C-14 | **The manual.** The chapter of the datatable gains a section on the saved views: how a view is defined (a block is a list of two strings), that M-x asks the view with completion, the buffers of the views, the header and the count, a block that selects nothing, the filter inside the blocks, several views open; the intro of the chapter says that the command asks the view. Its examples name no path of a user's journal; its `.info` is built from it | the row of the manual in `test/unit/markdown-datatable-853.test.ts`; `test/unit/manual-mode-keys-470.test.ts`, `test/unit/manual-keys-470.test.ts`, `test/unit/major-mode-docs.test.ts` green |
| C-15 | **Measured through the client door of the harness.** `tmax-use/tests/datatable-853.tmax-use.ts`: M-x asks the view with the list on the screen; a view of three blocks opens in `*Datatable: gtd*` with each header and its count on the screen; a block that selects nothing is not on the screen; `j` and `k` step over a header; `Enter` in the second block opens the file on its heading; `t`, `x` and `R` in the second block change the task under the cursor; the default view opens with no header. The six playbooks of the pieces before gain the Enter of the prompt of the view and stay green | `tmax-use/tests/datatable-853.tmax-use.ts` and the six playbooks green |
| C-16 | **The file of the user.** On a COPY of `~/Documents/md-journal/tmax-task.md` (read and copied, never written): the default view draws the lines it drew on main, line for line (the guard of C-7); a view over its tags draws the blocks and the counts read from the copy `(record)` | the record, the measures on the copy |
| C-17 | The rows of the change are SEEN red on the source of main, by name: on `9f819d8b4` for the 38 rows of the first head, and on `1652d5ebd`, the main the branch lands on, for the 46 and the 47 that followed `(record)` | the record, "Measured before round 1" |
| C-18 | At 9: the mutation run once (every mutant killed, or a survivor measured equivalent); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the three typechecks; the content check `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The keys of the view, after this piece

No key is added and none is changed: the twenty-four keys of the view are those of the refile
(SPEC-862, "The keys of the prompt of the destination"), and each acts on the row under the cursor
in every block. The prompt of the view (`View: `) binds no key of its own: those of the door of the
minibuffer (SPEC-900).

## The census of each class

The counts of main are read on `9f819d8b4` (pieces 1, 2, 2b, 2c and the list from the start
landed); the counts of the piece are read again at the head that goes to round 1 and at the head
that lands (the record).

| Class | Count | Where the list comes from |
|---|---|---|
| The functions of the module of the datatable | 222 on main → at the head: the record | `rg -c '^\(defun ' src/tlisp/core/commands/markdown/datatable.tlisp` |
| The variables of the module of the datatable | 26 on main → at the head: the record | `rg -c '^\(defvar ' src/tlisp/core/commands/markdown/datatable.tlisp` |
| The names the module exports | 60 on main → at the head: the record | the `(export …)` of the module, its distinct names |
| The keys the keymap of the view holds | 24 on main → 24: none added, none changed | `rg -o 'keymap-set-key kmap "[^"]*"' src/tlisp/core/commands/markdown/datatable.tlisp` answers 24 |
| The commands that enter M-x | 12 on main → 12: `markdown-datatable` declares a spec, `markdown-datatable-define-view` is no command | the `(interactive)` of the module; `COMMANDS` in `test/unit/command-docstrings-429.test.ts`; the ceiling in `test/unit/interactive.test.ts` (under 400) |
| The commands of the editor that declare a string spec | 0 on main → 1 (`markdown-datatable`): the first command of the editor that uses the spec of M-x landed by #839 p2 | `rg -n '\(interactive "' src/tlisp/core` |
| The codes the interactive spec takes | 4 on main (`s`, `n`, `f`, `b`) → 5 (`t`) | `interactive-spec-parse` in `src/tlisp/core/commands/execute-extended-command.tlisp`; `test/unit/interactive-spec-839.test.ts` |
| The functions and the variables of the module of M-x | 15 and 6 on main → 18 and 6: three functions of the code `t` are added (`interactive-spec-table-bound-p`, `interactive-spec-table-refusal`, `interactive-spec-table-exported-p`); no variable | `rg -c '^\(defun '` and `'^\(defvar '` on that module |
| The places the module asks whether the view is the buffer shown | 16 on main (`string=` against the one name of a buffer) → at the head: the record (one reader, `markdown-datatable-in-view-p`) | `rg -c 'string= \(buffer-current\) markdown-datatable-buffer-name' src/tlisp/core/commands/markdown/datatable.tlisp` |
| The commands of a key that begin with the door `markdown-datatable-enter` (which drops the count) | 24 on main → 24 | `rg -c '\(progn \(markdown-datatable-enter\)' src/tlisp/core/commands/markdown/datatable.tlisp`; the search of the first measure, `rg -c 'markdown-datatable-drop-count\)'` on that file, answers 24 on main and 2 at the head (the docstring of the door and its one call) |
| The histories of the minibuffer | 48 on main → 48: the prompt of the view uses `interactive-spec-history` | `rg -o --no-filename '"[a-z0-9-]+-history"' src/tlisp \| sort -u \| wc -l` |
| The categories that have a list of styles of their own | 5 on main → 5: the category `markdown-datatable-view` takes the styles of the editor | `rg -n 'completion-set-category-styles "' src/tlisp/core` (one line by category) |
| The tables that answer the two keys of the door of SPEC-900 | 3 on main → 4: `markdown-datatable-view-table` | `rg -n '"list-from-start" t' src/tlisp/core/commands` |
| The annotators of the marginalia | 5 on main → 5: none (the title is not an annotation in this piece) | `rg -n 'marginalia-register-annotator "' src/tlisp` |
| The frozen inventory of the markdown functions | 390 names on main, 221 of the datatable → at the head: the record | `wc -l .chore44-baseline/markdown-fns.txt` |
| The rows of the pieces before that the piece rewrites | the six playbooks that open the view by the keys of M-x gain one Enter (`datatable-826`, `851`, `852`, `860`, `862`, `900`); the rows of the unit files: the record | `git diff --name-status 9f819d8b4..HEAD -- tmax-use/tests test/unit` |
| The tags of the file of the user | at the copy of 2026-12-26 at 16:16: 86 headings; their tags `todo` 35, `landed` 34, `tmax` 8, `doing` 4, `parked` 3; no heading with a state tag carries another tag; 39 rows in the default view | the record, M-7 |
| The rows of the piece | in `test/unit/markdown-datatable-853.test.ts`: the record; and one measure in the harness of tmax-use (`tmax-use/tests/datatable-853.tmax-use.ts`) | the log of the file under `GRADE/853/logs/` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece goes on at once on the recommended option
(the rule of the user, 2026-12-17: "Recommended options at once"). Q-1 to Q-8 are the open points
of the order of the tab; Q-9 to Q-17 are points of this tab; Q-18 to Q-20 were put by the
grader and the coach of round 1.

- **Q-1** Where a view is defined: in the init file of the user, by
  `markdown-datatable-define-view`; nothing is stored by the editor on its own. Recommended as the
  issue says. State: open; built so — C-1.
- **Q-2** The keys inside a block: the keys of the mode work on the row under the cursor in every
  block (`Enter`, `Tab`, `Space`, `x`, `t`, `R`, `g`); a header is not a row (the cursor never
  stands on it); `j` and `k` skip the headers. Recommended as the order says. State: open; built
  so — C-8.
- **Q-3 (asks)** A block that selects nothing: (a) not drawn; (b) its header drawn with `(0)`.
  Recommended (a), the word of the design (section 15), as org does. Built on (a) — C-6.
- **Q-4** A heading that two blocks select: drawn in each; the keys act on the task under the
  cursor; the line → task map of each block is its own. Recommended as the order says. State:
  open; built so — C-8.
- **Q-5** The header of a block: its title and its count (`To Refile (12)`), in the face of a
  heading of the manual (`help-heading`); measured on the screen. Recommended as the order says.
  State: open; built so — C-5.
- **Q-6 (asks)** The filter `/` in a view of several blocks: (a) it filters inside every block
  (each block keeps its header and shows its filtered count) and `\` clears it; (b) it replaces
  the blocks by one list. Recommended (a). Built on (a) — C-9.
- **Q-7** The buffer name: `*Datatable*` stays for the default view (the keys and the tests name
  it), a saved view opens `*Datatable: <name>*`. Recommended as the order says. State: open;
  built so — C-4, C-7.
- **Q-8** The name of the command of the definition: `markdown-datatable-define-view`;
  `agenda-define-view` is not bound. Recommended as the issue says. State: open; built so — C-1.
- **Q-9 (asks)** The form of a block in the init file. The issue and the RFC write a dotted pair
  `("To Refile" . "todo")`; THE READER OF T-LISP TAKES NO DOTTED PAIR (the record, M-2: `Unexpected
  character '.'`), so the form of the issue cannot be read. (a) a block is a list of two strings,
  `("To Refile" "todo")`; (b) the reader learns the dotted pair (a piece of the interpreter).
  Recommended (a): it is read today. Built on (a) — C-1.
- **Q-10 (asks)** What "one block → no header" counts. (a) the blocks DEFINED: a view of three
  blocks where two select nothing draws one block WITH its header, so that the screen says which
  block its rows are; (b) the blocks DRAWN: that view draws no header. Recommended (a): under (b)
  the user would not know which block the rows belong to, and the header would come and go with the
  filter. Built on (a) — C-5.
- **Q-11 (asks)** How M-x learns the name. (a) `markdown-datatable` declares the interactive spec:
  after Enter on the command a prompt `View: ` opens with the list of the views; Enter on the
  empty prompt opens the default view — ONE ENTER MORE than today for the default view, and the
  six playbooks of the pieces before gain one key; (b) `markdown-datatable` opens the default view
  with no prompt, as today, and a second command asks the view. Recommended (a): the command of
  section 14.2 with its argument, asked as a command of Emacs asks it, and the order of the tab
  names the interactive spec. Built on (a) — C-2.
- **Q-12 (asks)** A name that is no view: (a) refused with a message that names the views defined;
  nothing opens; (b) the default view opens. Recommended (a): a name that opens another view than
  the one asked for misleads. Built on (a) — C-12.
- **Q-13 (asks)** The default view `tasks`. (a) the module builds it at each build from the state
  tags in force, so it follows `markdown-datatable-state-tags-set` as the view does today; a view
  named `tasks` that the init file defines takes its place; (b) a view fixed at the load of the
  module. Recommended (a): under (b) a user with states of their own would find the default view
  empty. Built on (a) — C-7.
- **Q-14 (asks)** The title of a view (the second argument). (a) it is the title line of its view,
  in the place of `Datatable`: `GTD: <the folders> (44 tasks)`; the default view has none and
  keeps `Datatable: `; (b) it is never drawn. Recommended (a): an argument that is kept and never
  shown would be a dead one. Built on (a) — C-4.
  - **The count in the title line (round 1).** The count after the folders is the count of the SCAN
    of the folder, as the default view names it (`(7 tasks)`), not the count of the rows the view
    draws: a view `waiting` whose block selects nothing says `(7 tasks)` over `No task in this
    view`. (a) the count of the scan; (b) the count of the rows of the view. Recommended (a): the
    line says what the folder holds, as it does in the default view, and it stays the same from one
    view to the next. Built on (a).
- **Q-15 (asks)** Several views open at once. (a) each buffer of a view keeps its own state — its
  scan, its rows, its line → task map, its filter, its marks — and the keys act on the view of the
  buffer that is current; (b) opening a view closes the view that was open. Recommended (a): two
  views in two windows are possible, and a view keeps its filter and its marks when the user comes
  back to it; under (b) a map of rows that is not that of the buffer shown could act on a task the
  user does not see, which (a) makes impossible. Built on (a) — C-11.
- **Q-16 (asks)** The marks across views. (a) a mark is a mark of the view it was made in; (b) a
  marked task is marked in every view. Recommended (a): the marks of a list are those of that
  buffer, as in dired; the decision "Write hidden rows too" holds inside a view. Built on (a) —
  C-11.
- **Q-17 (asks)** Completion in the prompt of the view. (a) the spec of M-x takes a fifth code,
  `t`, a prompt with completion over a table the command's module names; (b) the code `s`, a
  string typed with no list. Recommended (a): the order asks for completion over the views; the
  four codes are unchanged. Built on (a) — C-3.
- **Q-18 (asks)** A run with a hyphen in the match string of a block (`todo-tmax`). The grammar of
  the filter (C-1: the match string of a block is one the filter takes) reads such a run as ONE tag
  while no tag the scan knows spells it; once a heading carries `#todo-tmax` as one tag, the same
  string is that tag. So the meaning of a block of the init file can change with what the files
  hold: `todo-tmax` is `todo` and not `tmax` until then. (a) as the grammar stands, one for the
  filter and for the blocks; a block whose meaning must not move is written `todo -tmax`; (b) in
  the definition of a view a run with a hyphen is always the two terms. Recommended (a): two
  grammars for one string would be the harder thing to explain. Built on (a) — C-1.
- **Q-19 (asks)** A table the code `t` accepts. (a) a function a module exports under the name the
  spec gives: a builtin (`car`) and a function the init file alone defines are refused at the
  call, the message naming the command and the table (C-3); (b) any function bound under the name.
  Recommended (a): the four codes before name tables of modules, and under (b) the error of a
  builtin came from the door of the minibuffer and named neither the command nor the table (round
  1). Built on (a) — C-3.

## Out of this piece

- The dates and the view `agenda` (parked by the user: #854); the live refresh (#855); a key for
  the views (piece 6); the menu `v` of the views; the title of a view as the annotation of its
  name in the list; the notes as one task.
- `todo/FILE=Task_Diary`, the filter of the "To Refile" block in the issue: the grammar of the
  filter refuses `/` and `=` (SPEC-852, C-3), so that block is written with a match string the
  grammar takes (`todo`, or `todo-tmax`) until the properties are a piece (`FILE=`, `LEVEL=`).
- "A match string opens a filtered view" as the argument of `markdown-datatable` (the issue names
  it): the argument is a name of a view in this piece.
- A command invoked by M-x whose spec names a table no module exports is the error at the call
  (C-3); no row of the real client presses that path.

## Where the rest is

- The record of the run: `RECORD-853-saved-views.md`.
- The order of the tab: `DT853-ORDER.md` (not committed).
- The evidence (logs, measures, verdicts, coaches): `GRADE/853/` (not committed).
- The design: `docs/rfcs/RFC-063-markdown-agenda.md`, section 13.4 (part 2), 13.6 (piece 3), 14.2,
  15, 16.
- The issue: #853. The specs of the pieces this one builds on and their records:
  `docs/specs/SPEC-851-*`, `SPEC-852-*`, `SPEC-860-*`, `SPEC-862-*`, `SPEC-900-*`.
