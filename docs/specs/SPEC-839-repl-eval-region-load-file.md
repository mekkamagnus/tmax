# SPEC-839-repl-eval-region-load-file — evaluate a region, and load a file that is not open (#839, piece 3, item 7)

Status: GRADE 7 at round 1 (glm-5.4[1m], 2026-12-26 at 03:02; one MAJOR on C-9 — the buffer of a file known by the spelling of its path — and three MINOR; the fix follows); the piece is BUILT; piece 3, ITEM 7 of the census of the REPL — built on the
decision of the user of 2026-12-23 (Q-C "One by one") and on the recommended options of Q-BA to Q-BJ below (none is decided
by the user at the writing); the branch is `issue-839-p3i7`, from main `34904728`; **the issue STAYS OPEN**: the inspector
and the tracer of the census follow

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-839-repl-eval-region-load-file.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

Piece 3 of three of #839 (`LISPENV839-ORDER.md`), its SEVENTH item. The census of the REPL, posted
2026-12-22 at 23:36, recommended seven items; the user chose that they are built one by one. Item 7 is this
piece: "`eval-region` and the loading of a file not open" (the row of the task file of the user: "Evaluate a
region, and load a file that is not open"). The other items (the inspector, the tracer) are not in it. The
items before landed on main: the completion at the prompt, `1b334cfd`; the search of the history,
`d8a86b2c`; the history kept across sessions, `1dccb184`; the clear, `ce3bf118`; a long value over several
lines, `029398ec`; the definition of a name at point, `34904728`.

## Goal

A person who writes T-Lisp can evaluate PART of a file and can load a file without opening it. Today the
doors are a form (`SPC e e`, `SPC e f`), the whole buffer (`SPC e b`), the module of the buffer (`SPC l r`) and
the primitive `(load FILE)`. A selection of several forms cannot be evaluated: no command reads it. A file
that is not open can be loaded by `(load FILE)` alone — typed at the prompt of the REPL or by `M-:` — and
that door is silent: the answer is `nil`, an error says neither the file nor the line nor the column, a
function it defines is said to be defined in `<string>`, and nothing prompts for the file. After the piece
`Z` in the visual state evaluates what is selected, with the value of its last form on the status line and
the place of an error in the buffer; `SPC l f` asks for a file and loads it from the disk, with its errors
located; and `(load FILE)` says the place of an error and the file of a definition.

## Decisions of the user

- 2026-12-21 (about 14:00): "let's address the gaps as well. The goal is to get a proper lisp
  developing environment less the debugger" (comment 2 on #805): the three points of #839 are
  the piece of this tab, the debugger is left out.
- 2026-12-23, about 00:10 (a dialog of the lead; `LISPENV839-ORDER.md`), the census of
  the REPL: **Q-C: "One by one (Recommended)"** — the items 2 to 7 of the census are built one by one,
  each starting when the one before lands. This piece is the seventh and last built before the inspector
  and the tracer.

No decision of the user was given on this item before round 1. The points Q-BA to Q-BJ under Open are the
points whose answer changes the code; each is built on its recommended option.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | THE REGION AND ITS TEXT. `eval-region` is a command (M-x lists it) and takes no argument. A region is the selection of the VISUAL state (`v`, `V` or `C-v`), in a buffer of any major mode. Its text: in the character-wise selection, from the first end to the last, both INCLUSIVE, whichever of the anchor and the cursor is above — on the first line from its column to the end of the line, the lines between whole, on the last line from its first column to the end column; in the line-wise selection, the whole lines from the first to the last; in the block-wise selection, on each line from the left edge to the right edge inclusive (a line shorter than the left edge gives an empty line). The lines are joined by one newline and no newline ends the text. The text is read, never written: the buffer keeps its text and its flag of modification | `test/unit/eval-region-839.test.ts`: the rows `C-1 …` (the three selections, forward and with the anchor below the cursor; a block over a short line; a column past the end of a line; the text, the flag and the list of the buffers before and after) |
| C-2 | THE EVALUATION. The forms of the region are evaluated in order, as ONE program, in the live interpreter — the one `SPC e f` and the prompt of the REPL use — under the file of the buffer as their source name (as `eval-defun`), with the text placed where it stands in the buffer (the empty lines before it, blanks up to its first column): a definition of the region is live after, and the place of an error is the place in the BUFFER. After the command the selection is as it was, the editor is in the visual state and the cursor has not moved | same file: the rows `C-2 …` (a defun of the region callable after; two forms, in order; the selection, the state and the cursor before and after; the place of an error on the third line of a region that begins on the fifth line of the buffer, in the three selections) |
| C-3 | THE VALUE. When every form is evaluated and the region holds at least one form, the status line says `=> ` and the value of the LAST form, and `*Messages*` holds the same line at the level info — as `SPC e e` and `SPC e f` do. When the region holds NO form (comments, blanks, or nothing), nothing is evaluated and the status line and `*Messages*` say `eval-region: no form in the region`, at the level warn — ONE line, as `SPC e f` says `eval-defun: no-top-level-form-at-point`. Outside the visual state, or in it without a selection, nothing is evaluated and they say `eval-region: no selection` at the level warn. In each case the buffer, the mode and the cursor change only as C-2 says | same file: the rows `C-3 …` (the value of the last of three forms; a region of one form; a region of comments and blanks; from the normal state; from the insert state) |
| C-4 | THE ERROR. When a form fails, the forms before it ran (their effects are live) and the forms after it did not; the status line says `eval-region: ` and the message of the error and, when the evaluator located it, ` at FILE:LINE:COLUMN` (the first character is column 1) — the place in the buffer, not in the text of the region; `*Messages*` holds the same line at the level error. A region that cuts a form (it begins inside one, or ends before its closing parenthesis, or inside a string or a comment that does not end) is said the same way: the message of the reader and its place. The status line is written ONCE (a line of `*Messages*` writes it). The buffer keeps its text | same file: the rows `C-4 …` (an undefined name on the second form: the first ran; a region that begins inside a form; a region that ends before a closing parenthesis; a region that ends inside a string; the buffer that keeps its text; one line in `*Messages*`) |
| C-5 | THE KEY. `Z` is bound to `eval-region` in the VISUAL state of every buffer. Nothing else is bound: `Z` in the normal state and in the insert state is bound to nothing, as before; `C-e` is `vim-scroll-line-down` in the normal state, as before; `SPC e r` is bound to nothing in every state (no sequence of keys can be typed in the visual state: its handler reads one key); `eval-region` is bound in no major mode of its own. The rows of landed pieces that read the keys of the visual state move with the key | same file: the rows `C-5 …` (the key in the visual state; the three keys bound to nothing) |
| C-6 | THROUGH THE REAL CLIENT, THE REGION. In a terminal of 100 columns, `Z` typed: (a) `v j j Z` in a buffer of T-Lisp: the status line says the value of the last form, the selection is the same three lines, the editor is in the visual state; (b) `V j Z` with the cursor put on a form that fails: the status line says the error and ` at FILE:LINE:COLUMN`, the file of the buffer and the line of the form; (c) the same keys in a buffer of `markdown` whose selection holds a form: the value is said | `test/unit/eval-region-client-839.test.ts`: the rows `C-6 …` |
| C-7 | THE COMMAND FOR A FILE. `load-file` is a command (M-x lists it) and takes one optional argument, a path. Without a path it asks in the minibuffer: the prompt `Load file: `, the completion over the file table (as `find-file`), the text already in the prompt is the folder of the current buffer, the history is `load-file-history`, and the accept is `load-file-accept`. A path typed is made absolute against the folder of the current buffer, as `find-file-accept` does. A path given from code is read as it is given (a relative one counts from the folder of the process, as `insert-file-do` reads it) | `test/unit/eval-region-839.test.ts`: the rows `C-7 …` (the call without a path: the prompt, its text, the table and the history read from the machinery of the minibuffer; the accept with a relative path; a path given from code) |
| C-8 | WHAT LOAD-FILE DOES. The file is read from the DISK and its forms are evaluated in order, as ONE program, in the live interpreter, under the path of the file as their source name — what the path denotes (`~` is the home folder, and a link is followed) — the door `eval-buffer` and `eval-defun` use. No buffer is opened, made or shown: the list of the buffers, the buffer that is current and the cursor are as before. On success the status line and `*Messages*` say `load-file: PATH loaded`, at the level info — ONE line, as `SPC e b` names the buffer. When a form fails: the forms before it ran, the status line says `load-file: ` and the message of the error and, when the evaluator located it, ` at FILE:LINE:COLUMN` (FILE the path of the file, as the forms ran under it — AMENDED at round 1 with C-9 and C-17: the first writing said PATH, the path as received, and a path typed as `~/…` named a file that is no path of the disk), and `*Messages*` holds the same line at the level error. A path that is no file: nothing is evaluated, the status line says `load-file: no such file PATH`; a file that is not a text file (a binary one): `load-file: PATH is not a text file`; each is in `*Messages*` at the level warn. In the lines of a file loaded, of a file not there and of a file that is not a text file, PATH is the path as the command received it | same file: the rows `C-8 …` (a defun of the file callable after; two forms in order; the buffers, the buffer and the cursor before and after; the status line and the line of `*Messages*`; an undefined name on the second line: the first ran, ` at PATH:2:2`; a file that does not close; a file that is not there; a binary file) |
| C-9 | A BUFFER OF THAT FILE. When a buffer of the file has changes that are not saved, nothing is read and nothing is evaluated. A buffer is known by the file its name DENOTES, never by the spelling of the path: `~`, a path relative to the folder of the process, `..` and a link are read on both sides (AMENDED at round 1: the sentence says what the criterion meant; the code matched the spelling alone — F-1): the status line says `load-file: the buffer of PATH has changes that are not saved: save it first, then load its file`, and `*Messages*` holds the same line at the level warn — as `SPC l r` refuses. When a buffer of the file is saved, the disk is read and loaded (the same text). A buffer of ANOTHER file with changes not saved changes nothing | same file: the rows `C-9 …` (the buffer of the file, changed: nothing evaluated; saved: loaded; another buffer changed; the buffer under another spelling than the path: `~/…` against the absolute path, and the reverse; a relative path from code; a path through a link) |
| C-10 | THE KEY OF LOAD-FILE. `SPC l f` is bound to `load-file` in the normal state of every buffer (beside `SPC l l`, `SPC l r` and `SPC l m`). Nothing else is bound: `SPC e l` and `SPC l L` are bound to nothing, as before. The rows of landed pieces that count the keys under `SPC l` move with the fourth key (`test/unit/tlisp-repl-393.test.ts`, `test/unit/find-definition-839.test.ts`) | same file: the rows `C-10 …`; `test/unit/tlisp-repl-393.test.ts` |
| C-11 | THROUGH THE REAL CLIENT, THE FILE. In a terminal of 100 columns: (a) `SPC l f` in the normal state: the prompt `Load file: ` is on the screen; a relative path typed and `Enter`: the defun of the file is callable, the status line says `load-file: ` and the path as it was typed was made absolute, and no buffer of the file is in the list; (b) at the prompt of the REPL, `SPC l f` from the normal state of the buffer of the REPL: the prompt, the path, `Enter`: the file is loaded and the buffer of the REPL is shown again; (c) at the prompt of the REPL, `(load "bad.tlisp")` typed, where the file fails on its second line: the transcript says `Error: ` and the message, and on the next line `   at ` and the path of the file, `:2:2` | `test/unit/eval-region-client-839.test.ts`: the rows `C-11 …` |
| C-12 | THE PRIMITIVE `load`. `(load FILE)` keeps what it does on main: it takes one string; a relative name is looked for in the folder of the process, then in the load path, with and without `.tlisp`; `~` is not the home folder; the forms are evaluated as ONE program; the answer is `nil`; `load: file not found 'FILE'` when nothing is found. What changes: the file is evaluated under the path it resolved, as its source name — the ABSOLUTE path, in every branch of the search (AMENDED at round 1: a file found through a folder of the load path added relative was handed on relative — the coach of round 1, MEMBER-2) — so an error carries the file, the line and the column (`editor-eval-tlisp` and the prompt of the REPL say ` at PATH:LINE:COLUMN`), and a function the file defines is defined at its file and its line (`definition-location` answers that path as `source`, as it does for `eval-defun` from the buffer of that file; `M-.` opens it there) | same file: the rows `C-12 …` (the error with its place, through `editor-eval-tlisp`; a function of the file: `definition-location`, then `find-definition`; the search and the answer as before: the folder of the process, the load path, without the extension, `~`, a file not found) |
| C-13 | THE MANUAL. The manual of the editor says `Z` in the table of the keys of the visual state (the section @emph{Visual Mode Key Bindings}: the reader of #470 asks that every key bound in every buffer has there ONE item that names a function of its binding — AMENDED before round 1: the first writing named the node @emph{Visual Mode} alone, and that reader refused the head) and among the operations on a selection of the visual state, `SPC l f` under the keys `SPC l`, what `eval-region` and `load-file` say when nothing can be done, and that a buffer of the file with changes not saved is refused; the section of the REPL says that a file loaded at its prompt says the place of its error. The reference describes `eval-region`, `load-file` and `load` as the code answers them; the examples of the reference are checked; the `.info` files are built from the manuals | `docs/tmax/tmax.texinfo`, `docs/tmax/tlisp.texinfo`, `docs/tmax/*.info`; `test/unit/tlisp-reference-469.test.ts`, `test/unit/manual-keys-470.test.ts`; the diff in the record |
| C-14 | THE INVENTORIES AND THE FILES AROUND. The two counting files are up to date (`command-docstrings-429`: the callables and the commands; `tlisp-repl-393`: the callables). No primitive is added: the frozen list of the API and the count of the registry stay as they are. The docstrings of the piece follow the rules of #447 and #448. No handler of TypeScript changes; the change of TypeScript is in `src/editor/api/load-ops.ts` and its wiring in `src/editor/tlisp-api.ts` alone: the one call of `load` that hands the path on, and `load-path-add` made to write the model (C-17). Every file that evaluates at the prompt of the REPL in the editor of the process, or drives the real client, has a HOME of its own by row | those files; `git diff 34904728..HEAD -- src/editor/handlers` is EMPTY and `git diff 34904728..HEAD -- src` names two files of TypeScript; the lists of the evidence in the record |
| C-15 | The rows of the piece are SEEN red on the tree of main before the code, by name (record) | the record, "Measured before round 1" |
| C-16 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of the main the branch stands on after the rebase — or, when main moved and its delta shares no file of CODE with the piece, the lighter set the order gives this tab (the files that can see both, alone; the three typechecks; the sweep once); the typechecks (record) | the record, "Evidence" |
| C-17 | THE LOAD PATH. `(load-path-add DIR)` adds DIR to the load path of the editor, once: the folder is known by what DIR DENOTES (AMENDED at round 1 with C-9: its real path — a trailing slash, `..`, `~` and a link are read — so that the folder given twice under two spellings is listed once; the first writing said "a second call adds nothing" of the spelling alone — the coach of round 1, MEMBER-1); `(load-path-list)` names the folder of the core, then that folder; and `(load FILE)` finds a file of DIR by its name, `~` in DIR included. On main the call answers `nil` and adds nothing — the name is pushed to a copy of the list — so a file of DIR is never found (M-11) | same file: the rows `C-17 …` (the folder once under three spellings; a folder spelled with `~`; a relative folder, and the file found through it under its absolute path) |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

Measured on 2026-12-26 between 00:06 and 00:21 on main `34904728` (the base of the branch; no file of `src/`
changed), in the editor of the process and in a real daemon of the tree with its real client in a pseudo-terminal of
100 columns and 30 rows, and in the Emacs 30.1 and the SLY of the machine of the user (asked of the Emacs of the
machine itself; nothing sent out). The probes: `GRADE/839/probes-p3i7/` (`probe-a.test.ts`, `probe-d.test.ts`: the
editor of the process; `probe-b.test.ts`, `probe-c.test.ts`: the real client). The logs: `GRADE/839/logs/p3i7-probe-a-1.log`
(red by three names the probe typed wrong), `p3i7-probe-a-2.log` (the patch refused: the probe was not mended),
`p3i7-probe-a-3.log`, `p3i7-probe-b-1.log`, `p3i7-probe-c-1.log`, `p3i7-probe-d-1.log` (a parenthesis of the
probe), `p3i7-probe-d-2.log` (one test at the limit of five seconds of Bun), `p3i7-probe-d-3.log`. The lines M-1 to
M-12 of the record say each measure.

| Class | Count | Where the list comes from |
|---|---|---|
| What a region is | The selection of the visual state alone: `v` (character-wise), `V` (line-wise), `C-v` (block-wise). `visual-get-selection` answers `(start-line start-column end-line end-column mode)`: the anchor first and the cursor second, NOT sorted (`[6 0 5 0 "char"]` with the anchor below); the end column is INCLUSIVE. After `Escape` nothing is kept: the answer is `nil`, and `gv` is bound to nothing. In the normal state and the insert state there is no region (M-1) | the probe A (R1 to R8); `src/editor/api/visual-ops.ts:197` |
| How the text of a region is read | `buffer-get-range SL SC EL EC` (4 numbers): the end column is EXCLUSIVE and a column past the end of a line is the end of that line, without its newline (`(5 0) (5 99)` gives the last line, no newline); a range whose end is before its start is an error (`Invalid substring range: 22-0`). No primitive answers the text of a selection: the commands that read one (`visual-yank`, `vim-visual-paste`, `comment-region-active-p`) normalize the bounds themselves in T-Lisp, in four places (M-1) | the probe A (R9); `src/tlisp/core/commands/edit-commands.tlisp:201`, `:281`; `src/tlisp/core/commands/comment.tlisp:108` |
| The keys of the visual state | Its handler reads ONE key: `SPC` says `Unbound key in visual mode:  ` and the next two keys act alone as motions (`e` moved the cursor). Bound today in the visual state: `h j k l w b e W B E 0 $ _ G } { v V x Escape d y u U c p P o i a < > ~ M-;`. Bound to nothing, each measured in the real client: `SPC`, `;`, `:`, `C-e`, `Z`, `K`, `r`. `SPC e r` and `SPC l f` are bound to nothing in the normal state; `SPC e` and `SPC l` are prefixes there. `C-e` is `vim-scroll-line-down` in the normal state (`motions.tlisp:702`) and Vim scrolls by it; `K` is `v_K` in Vim. `Z` is bound to nothing in ANY state of the core, and the help of Vim 9.0 on the machine names no command of its visual mode on `Z` or on `Q` (M-2) | the probe B (V1 to V21), the probe C (U1 to U11); `src/editor/handlers/visual-handler.ts:51`; `rg -n '"C-e"\|"Z"\|"Q"' src`; `/usr/share/vim/vim90/doc/*.txt` (its tags `v_…`) |
| The door of the evaluation on the text of a region | `editor-eval-tlisp SOURCE [FILE]`: several forms are one program and the value is the LAST (`(+ 40 2) (+ 1 1)` gives `2`); a text with no form is `ok` with the value `nil`; a text that begins inside a form is an error of the reader (`Unexpected closing parenthesis at line 1`, column 2 for `2)`); without FILE the diagnostic has no file, no line and no column; with FILE the place is that of the TEXT (`line 2, column 2` on the second line of the text), and empty lines put before the text move the place with them (`line 5`) (M-3) | the probe A (E1 to E10); `src/editor/api/eval-ops.ts:217` |
| What says whether a text holds a form | `tlisp-form-complete-p TEXT`: `t` when the reader finds a finished form (`()`, `nil`, `foo bar`), `nil` when it finds none (`""`, `; c`, blanks) AND when a form is unfinished (`(+ 1`, `"abc`, `#| c`, `(+ 1 2) (`). So it is asked AFTER a successful evaluation: then no form is unfinished and `nil` means no form. `condition-case` holds an error object that prints as `nil` in every form tried: a command cannot read the place of an error through it (M-3) | the probe A (E8, E9), the probe D (D4, D6) |
| What the siblings say | `SPC e e`: `=> 42` on the status line and `=> 42` in `*Messages*` at info. `SPC e f`: on a failure `eval-defun: ` and the error (the level warn when the reader refuses the buffer), and ` at FILE:LINE:COLUMN` when the diagnostic has a file and a line. `SPC e b`: on a failure `eval-buffer (NAME): ERROR` at the level error — NO place: the buffer is evaluated under no file; on a success `=> (buffer evaluated)` and `eval-buffer: NAME evaluated` (read in the code: the row of the probe was cut by the limit of five seconds of Bun). `log-message` writes the status line too: a status written before it is never seen (M-4) | the probe A (E11 to E14), the probe D (D7 to D9); `src/tlisp/core/commands/eval.tlisp:18`, `:73`, `:99` |
| What `load` does today | The editor's `load` (`load-ops.ts`): the file is read and evaluated by `evalTlisp(content)` UNDER NO NAME. At the prompt of the REPL: `(load "good.tlisp")` prints `=> nil`; a file that fails on its second line prints `Error: Undefined symbol: undefined-name-839` — no file, no line; a file that does not close, `Error: Expected ')' to close list`; a file not there, `Error: load: file not found 'no-such.tlisp'`. A relative name counts from the folder of the process (a file beside the buffer's file is NOT found); the load path follows (`src/tlisp/core`); without the extension the file is found; `~` is not expanded. The forms before a failing one ran. A `defvar` is set again by a second load. No buffer is opened. A function the file defines is defined in `<string>` (origin `string`) (M-5) | the probe A (L0 to L8), the probe C (R1 to R14); `src/editor/api/load-ops.ts:46` |
| The other doors of a file | `read-file-content PATH`: the text of the file, `~` expanded; `nil` for a file not there (measured), and for a file that is not UTF-8 text (read in the code; a promise under an asynchronous evaluation). `module-reload nil PATH`: `ok` with the name and the path for a file that declares a module, loaded or not; `The file '…' declares no module` for another. `find-file-open PATH` opens the buffer. `file-expand-path P D` makes P absolute against D, and leaves `~/x` as it is. `file-prompt-initial` is the folder of the current buffer. `completing-read` takes 7 arguments. `load-path-add DIR` answers `nil` and adds NOTHING: `load-path-list` names the folder of the core alone before and after, and a file of DIR is not found by its name (the name is pushed to a copy of the list, `load-ops.ts:109`; no test of the repository names `load-path-add`) (M-5, M-11) | the probe A (L9 to L15), the probe D (D1, D5, D14), the probe G (G0); `src/editor/api/file-ops.ts:726`; `src/tlisp/core/commands/find-file.tlisp:9`; `src/editor/api/load-ops.ts:109` |
| The buffer of a file, read from the list | `buffer-list-details`: one hashmap by buffer with `name`, `filename` (a path or `nil`), `major-mode`, `modified`, `current` — the flag of THAT buffer (`buffer-modified-p` is one flag of the editor, #406) (M-5) | the probe D (D2, D3); `src/tlisp/core/commands/reload.tlisp:18` |
| The model, in the sources of the machine | Emacs 30.1: `eval-region` — "Execute the region as Lisp code", `(interactive "r")`, "This function does not move point", no value printed by default, bound to no key of `emacs-lisp-mode-map`; `load-file` — "Load the Lisp file named FILE", asks with `read-file-name` under `Load file: `, bound to no key. SLY: `C-c C-r` is `sly-eval-region`, `C-c C-l` is `sly-load-file`. What is taken: the two names, the prompt `Load file: `, the selection that does not move; the value on the status line follows the siblings of tmax (`SPC e e`, `SPC e f`), not Emacs (M-6) | `Emacs --batch`: `documentation` and `interactive-form` of the two functions; `~/.emacs.d/elpa/sly-20230425.2123/sly.el:512`, `:516` |
| The names the piece adds | 2 commands (`eval-region`, `load-file`), 1 function exported (`load-file-accept`), 3 functions not exported (`load-file-do`, `eval-region--source`, `eval--failure-line`), 0 primitives, 0 modules, 2 bindings (`Z` in the visual state, `SPC l f` in the normal state). None of the six names is a callable or a binding today; `load-file-history` is bound to nothing. The list of the callables grows by THREE (the two commands and the exported accept): 1810 → 1813, the commands 299 → 301, measured by the two counting files (M-15) | the probe A (L16); `rg -n 'load-file|eval-region' src` |
| The inventories a new callable turns red | `command-docstrings-429` (the callables 1810 and the commands 299 on main; three lists: the callables after main, the callables whole, the commands in their order) and `tlisp-repl-393` (1810; and the keys under `SPC l`); the table of the keys of each command (`description-rules-447`); the keys of the visual state (`test-core-bindings-split`, `keymap-ops`; `which-key-popup` is named by the search of the keys under `SPC l`, not by that of the visual state — corrected at round 1, F-2) | the two counting files; `rg -l '"visual"\)|visual-keymap' test/unit`; `rg -l 'SPC l' test/unit` |
| The test files around | 14 files under `test/unit` on main name the family of `eval` with the search below (11 were counted at the writing: the count is the search's, read again at round 1 — MEMBER-5; 15 with `eval-expression` in the alternatives); 14 name `SPC l`; 2 name `load` (`files-439`, `fikra-replay`); 10 read the keys of the visual state with the three alternatives of its search (`editor-runtime-delegation` is named by the first, `bindings/visual`: the search was written with two — F-2). The piece adds two files: one in the editor of the process, one through the real client — both with a HOME of their own by row | in a copy of main `34904728` without the two files of the piece, 2026-12-26 at 03:08: `rg -l 'eval-defun\|eval-buffer\|SPC e [ebfjEz]\|editor/commands/eval' test/unit` (a bar between the alternatives, never a backticked bar); `rg -l 'SPC l' test/unit`; `rg -l 'load: file not found\|\(load \|load-ops\|load-path' test/unit`; `rg -l 'bindings/visual\|visual-keymap\|"visual"\)' test/unit` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

The labels Q-A to Q-C are those of the CENSUS; Q-E to Q-AC those of items 1 to 4, Q-AD to Q-AM those of
item 5, Q-AN to Q-AZ those of item 6. The points of this item begin at Q-BA. None is decided by the user at
the writing; each is built on its recommended option and posted to the lead.

- **Q-BA (asks) The key of `eval-region`.** A region lives in the visual state alone, and its handler reads one
  key: `SPC e r` cannot be typed there (M-2). From the normal state the command can never have a region, and
  `SPC ;` (M-x) is bound to nothing in the visual state: without a key in the visual state the command cannot
  be reached by hand at all. (a) [built] `Z` in the visual state, of every buffer: bound to nothing in any
  state of the core (read in the source), and the help of Vim 9.0 on the machine names no command of its
  visual mode on it (M-2); it has no mnemonic. (b) `Q`, the same in every respect. (c) `C-e`: Vim and tmax
  scroll by it in the normal state — not taken. (d) The leader `SPC` taught to the visual state in a piece
  of its own, and then `SPC e r`, the key the family `SPC e` asks for. Recommended: (a) now, and (d) for the
  lead to file; when (d) lands, `Z` can be unbound.
- **Q-BB (asks) After the key.** (a) [built] The selection stays and the editor stays in the visual state, the
  cursor where it was: the selection is grown by a motion and evaluated again. (b) The visual state is left, as
  an operator leaves it. Emacs does not move point. Recommended: (a).
- **Q-BC (asks) Where the value goes.** (a) [built] On the status line and in `*Messages*`, `=> ` and the value
  of the last form, as `SPC e e` and `SPC e f` do; Emacs prints nothing by default. (b) Into the buffer of the
  REPL, as `SPC l l` does for one form. (c) Into the buffer at the cursor, as `SPC e j` does. Recommended: (a).
- **Q-BD The buffers.** In a buffer of any major mode, as `SPC e f` and `SPC e b` are: a region of T-Lisp in a
  buffer of `markdown` is evaluated. The buffer of the REPL is not a case of its own: a selection there is
  evaluated as any other. [built] No option was weighed.
- **Q-BE A region with no form.** `No form in the region`, not `=> nil`: the two are told apart by a reader
  asked after a successful evaluation (M-3). [built]
- **Q-BF (asks) The command for a file.** (a) [built] `load-file`, the name of Emacs, by M-x and on `SPC l f`
  (f for file), beside `SPC l l`, `SPC l r` and `SPC l m`; it asks in the minibuffer with the completion of
  files and a history of its own (`load-file-history`: the file loaded again and again is recalled by `M-p`).
  (b) A key under `SPC e`, as the doors of the evaluation are. Recommended: (a): the family `SPC l` already
  holds the loading of a module from its file.
- **Q-BG (asks) A file that declares a module.** (a) [built] It is loaded as a program, as `load` and `SPC e b`
  do today: its names are defined in the session besides the module. The module itself is loaded again by
  `SPC l r` in its buffer, or by `(module-reload nil "PATH")` for a file that is not open — a door that exists
  on main (M-5). (b) `load-file` reads whether the file declares a module and takes that door then. Recommended:
  (a): one meaning for a door of evaluation, in Emacs too (`load-file` is a program; a feature goes by
  `require`); (b) is under "Out of this piece".
- **Q-BH (asks) A buffer of the file with changes not saved.** (a) [built] Nothing is loaded and the status line
  says to save first, as `SPC l r` refuses: the buffer shows one text and the editor would run another. (b) The
  disk is read whatever the buffer holds, as Emacs does. Recommended: (a).
- **Q-BI (asks) The primitive `load`.** (a) [built] Its search and its answer stay as they are on main (C-12);
  the file is evaluated under the path it resolved, so that an error says its place and a definition says its
  file. (b) `load` is not touched, and only the command says the place: then a file loaded at the prompt keeps
  an error without a place. Recommended: (a).
- **Q-BJ (asks) A relative name at the prompt.** (a) [built] For `load`, as on main: the folder of the process,
  then the load path. For the command, a path typed in the minibuffer is made absolute against the folder of
  the current buffer (as `find-file`), and a path given from code is read as it is given. (b) `load` looks in
  the folder of the current buffer first, as Emacs does against its `default-directory`. Recommended: (a): the
  change of (b) moves every `(load "name")` of an init file whose buffer is elsewhere.

## Out of this piece

- The leader `SPC` in the visual state (Q-BA d): then `SPC e r` is typed where the region is. The handler of
  the visual state reads one key; a sequence needs the mechanism of the normal state (which-key, a prefix kept
  between two presses). For the lead to file.
- A selection that stays after the visual state (the marks `'<` and `'>` of Vim, and `gv`): `M-x eval-region`
  typed by hand never has a region today, and a `SPC e r` of the normal state needs one. For the lead to file.
- `load-file` on a file that declares a module takes the door of the module (Q-BG b); and a program door
  (`load`, `load-file`, `SPC e b`) on such a file defines its names in the session besides the module, as on
  main. For the lead to file.
- `SPC e b` (`eval-buffer`) evaluates the buffer under no file: its errors say no place (M-4). The buffer
  has a file as a rule; a piece of its own.
- A region sent to the REPL (Q-BC b), or printed into the buffer (Q-BC c): other doors, not built.
- The region in the buffer of the REPL is not a case of its own: a selection that holds a prompt or a value
  the REPL printed is evaluated as text, and fails as any text does.
- M-x does not see a command defined by evaluation (the census of item 1): as before.
- The other items of the census of the REPL: the inspector, the tracer.
- The debugger (left out by the user); #835; the gaps #818 to #822.

## Where the rest is

- The record of the run: `RECORD-839-repl-eval-region-load-file.md`.
- The order of the tab: `LISPENV839-ORDER.md` (not committed).
- The evidence (logs, probes, verdicts, coaches): `GRADE/839/` (not committed).
