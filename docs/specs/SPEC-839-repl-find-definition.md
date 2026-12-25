# SPEC-839-repl-find-definition — go to the definition of a name at point, and what a macro becomes (#839, piece 3, item 6)

Status: GRADE 9 at round 2 (glm-5.4[1m], 2026-12-25 at 18:17; round 1 was 6: four MAJOR on a binding in another state than the criterion said, a filter looser than the criterion, the rows not seen red on main and the client's row; the six MINOR of round 2 fixed or said at the bar) and LANDING on main on 2026-12-25: the commit that carries this line, pushed without force (its head and its hour are in the comment on the issue and in the lines of the tab: a time is read from the clock, never typed for a push to come); piece 3, ITEM 6 of the census of the REPL — built on the decision of the user of 2026-12-23 (Q-C "One by one") and on the seven points the lead wrote at 12:27 on 2026-12-25 (they stand by the word of the lead in the pane of the tab, unless the user answers otherwise); main did not move under the piece (its base is `029398ec`): the full unit suite, the sweep and the mutation walk ran once each on the head that lands, compared by name with the baseline of that main; C-8, C-9 (c) and C-10 were AMENDED at round 1 (the key of the REPL is bound in its insert state alone: the reader of the keys of a mode refuses a table whose key is bound in two states of the mode); **the issue STAYS OPEN**: item 7 of the census follows
at the prompt, main `1b334cfd`; the search of the history, main `d8a86b2c`; the history kept across sessions, main `1dccb184`; the
clear, main `ce3bf118`; a long value over several lines, main `029398ec`) — built on the decision of the user of 2026-12-23 (Q-C "One by
one") and on the seven points the lead wrote at 12:27 on 2026-12-25 (they stand by the word of the lead in the pane of the tab, unless
the user answers otherwise); **the issue STAYS OPEN**: item 7 of the census follows

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-839-repl-find-definition.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

Piece 3 of three of #839 (`LISPENV839-ORDER.md`), its SIXTH item. The census of the REPL, posted
2026-12-22 at 23:36, recommended seven items; the user chose that they are built one by one. Item 6 is this
piece: "the definition of a name at point and the expansion of a macro". The other items (`eval-region` and
the loading of a file, the inspector, the tracer) are not in it.

## Goal

A person who reads T-Lisp — in a buffer of T-Lisp, in `*scratch*` or in the buffer of the REPL — puts the cursor on a
name and goes to where it is defined: the file that holds the definition opens in the window, the cursor on the
line of the form that defines the name. Today the page of the help says where a function is defined (`SPC h
f`, then `s` opens the text that was loaded, read-only) and nothing takes the cursor to the definition of a
name seen in a buffer; a variable has a path and an excerpt on its page, read from the disk by a search of the
word. After the piece `M-.` goes to the definition, as it does in Emacs; a name that has no file to open is
named with the reason. And one key shows what a macro call at the cursor becomes: one step on the status line,
the whole expansion in the buffer `*Macroexpand*`. The help keeps its own doors as they are: the piece adds
none of them and changes none.

## Decisions of the user

- 2026-12-21 (about 14:00): "let's address the gaps as well. The goal is to get a proper lisp
  developing environment less the debugger" (comment 2 on #805): the three points of #839 are
  the piece of this tab, the debugger is left out.
- 2026-12-23, about 00:10 (a dialog of the lead; `LISPENV839-ORDER.md`), the census of
  the REPL: **Q-C: "One by one (Recommended)"** — the items 2 to 7 of the census are built one by one,
  each starting when the one before lands. This piece is the sixth.

No decision of the user was given on this item before round 1. The seven points of the lead of 2026-12-25 at 12:27
(`LISPENV839-ORDER.md`, its last block) are proposals, each with its recommended option: they are the points Q-AN,
Q-AO, Q-AQ, Q-AS, Q-AP, Q-AW and Q-AY under Open.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | THE FACT. `(definition-location NAME)` takes ONE argument, a string (anything else is an error). It answers nil when nothing is bound under NAME — neither the session, nor a builtin, nor a loaded module. Else a hashmap with `name` and `kind`: `function`, `macro`, `variable`, `primitive` or `ambiguous`. `ambiguous`: `modules`, the names of the LOADED modules that bind NAME without exporting it, in the order of the registry, and no other key. Otherwise `origin` — `typescript` for a function of the core, which has no other key — and, for a definition of T-Lisp, `source` (where the editor holds the text: a path, `<embedded:…>`, `<string>`, or the name a text was evaluated under) and `module` when a loaded module holds the definition (absent for the library, a builtin and a definition of the session). A function, a macro, and a variable of a module have `line` and `column`, 1-based, where the form that defines NAME begins: for a function and a macro the form the page of the help opens with `s` (the definition that RUNS: RFC-052, 6.1); for a variable the LAST form `(defvar NAME …)` at the top level of the text that was loaded or directly in the form `defmodule` of that text — absent when that text holds no such form. A variable of the session has no line. The order of the lookup is the order of the help: what the resolver of a callable finds first (the global environment of the session, a builtin included), then a public name or the module that exports NAME, then the ONE loaded module that defines it without exporting it. The text of a module that keeps no revision of its own (the files the editor reads another way) is the revision a function of that module keeps. Nothing is read from the disk; the call changes no buffer, no mode and no cursor | `test/unit/find-definition-839.test.ts`: the rows `C-1 …` (every kind and origin; the variable found by the last of two forms; the six variables of `editor/keymaps`, whose record keeps no text; a name of two modules; a public name; the arguments; the buffer, the mode and the cursor before and after) |
| C-2 | THE READER. `(list-around-position TEXT LINE COLUMN)` takes a string and two numbers (0-based; anything else is an error). It answers a hashmap: `ok` and, when a list is found, `text`, `start-line`, `start-column`, `end-line`, `end-column` (0-based in TEXT) — the INNERMOST parenthesized list of TEXT around the position: one whose opening parenthesis stands at or before the position and whose closing parenthesis stands at or after it (the cursor ON the opening parenthesis and the cursor right AFTER the closing one are inside; the cursor before the opening one is not). When a quote, a quasiquote, an unquote or a splicing stands right before the parenthesis, the list begins at that sign (`'(1 2)`, `` `(a ,b) ``). The list is found in the tokens of TEXT as the tokenizer reads them: a parenthesis inside a string or inside a comment is not one, and the text of a comment between the parentheses is kept. With no list it answers `ok` nil and `error`: `no-list-around-position` (an atom alone around the position is no list), `list-does-not-close` (a list opened before the position never closes) or the message of the tokenizer when it refuses TEXT | same file: the rows `C-2 …` |
| C-3 | THE COMMAND AND THE NAME. `find-definition` is a command (M-x lists it). The name is the symbol of T-Lisp under the cursor or the one that ends right before it, read on the line of the cursor with the characters of a name as the tokenizer reads them (a slash, `?`, `!`, `*` included); a name of several modules (`editor/commands/eval/eval-buffer`) is one name. The buffer, the mode and the cursor change only as C-4 says | same file: the rows `C-3 …` (the cursor at each place of a name; a qualified name; a name with `?`, `!` and `*`; no name) |
| C-4 | THE DOOR. A definition whose `source` is a path of a file that is on the disk opens as `Enter` of the datatable opens a file (`find-file-open`, then `jump-to-line`): in the window that is current, a buffer that holds that file under the spelling of its path shown as it is with its changes not saved, else the file opened; the cursor on the line of the form (`line`), at its first column; and that line is the FIRST line of the window (as `s` of the help does: a whole definition is read from its first line). The editor is in the normal state after. A definition of a variable without a line (C-1) opens nothing: the note of C-6 | same file: the rows `C-4 …` (a function, a macro, a variable, the last of two forms; a buffer that keeps a change; the cursor and the top of the window; the mode of the editor from the insert state of the REPL) |
| C-5 | THE OTHER WINDOW. `find-definition-other-window` is a command (M-x lists it) that does what `find-definition` does with the name at the cursor, in the OTHER window: with one window the window is split on the right, as `Tab` of the datatable does, and the cursor goes there; with two or more, in the window after the one that is current. Its notes are those of C-6. It is bound to no key in this piece | same file: the rows `C-5 …` (one window before: two after, the file in the second; two windows before; a note: no window is split) |
| C-6 | THE NOTES. On the status line, and in no buffer, no mode and no cursor (nothing is made, nothing is split): no name at the cursor — `No name at the cursor: put it on a name to go to its definition`; nothing bound — `No definition of X found: it is not a name of this session, nor of the N modules loaded` (N is what `module-list` answers); two modules or more and none exports — `X is defined in N modules and exported by none: a, b`; a function of the core — `X is a primitive of the core: no text of T-Lisp defines it`; a module embedded in the editor — `X is defined in the module M, embedded in this editor: no file holds it`; the library embedded — the same with `the library of T-Lisp`; a definition of the session under no file — `X was defined in this session: no file holds it`; a source that is no file on the disk (a path read, a file a buffer gave its name to) — `X is defined in S, which is not a file on the disk`; a variable of a module without a form — `X is a variable of the module M: no form of its file names it`. In each X is the name as it was read | same file: the rows `C-6 …` (one row by note; the buffer list, the window count, the cursor and the mode before and after) |
| C-7 | WHAT A MACRO BECOMES. `macroexpand-at-point` is a command (M-x lists it). The form at the cursor is what `list-around-position` reads: in a buffer of T-Lisp the text of the buffer and the cursor; in the buffer of the REPL the input of the entry of the transcript whose line holds the cursor, or the draft when the cursor is on it (`tlisp-repl-form-at-point`, a function the module of the REPL exports; nil in another buffer and on a line the REPL printed). When the form is a call of a macro (`expand-macro-call` answers a list): the status line says the expansion of ONE step, as the door of the evaluation writes a value (`macroexpand-1`, ONE line, however long: the window cuts it at its edge as any message), and the buffer `*Macroexpand*` holds the WHOLE expansion (`macroexpand`: every step at the head), written by `format-value` with its two switches for `window-text-width` cells; the buffer is of the major mode `lisp`, read-only, shown in the window that is current, the cursor at its first line and that line the first of the window, the editor in the normal state; it is written again at each call. When the form is not a call of a macro, nothing is written: `Not a macro call: the head of the form, X, is bound to no macro`, or `X is a special form of the language: the evaluator runs it, no macro expands it` (what `describe-form-data` says of the head). When the macro itself fails, the error of the door is said as `eval-defun` says it. When no list is around the cursor: the message of the reader (`no-list-around-position` becomes `No form at the cursor: put the cursor in a list`). In the REPL, on a line the REPL printed: `The cursor is on what the REPL printed, not on a form`. A buffer whose major mode is not `lisp` and not the REPL: `SPC l m expands the macro at the cursor of a T-Lisp buffer: the major mode of this buffer is not lisp`; the cursor, the buffer and the mode do not move | same file: the rows `C-7 …` (`push`, `case`: one step and the whole; a special form; a function; an atom; a form that does not close; a string with a parenthesis; a form after a quote; a macro that fails; from the REPL: the draft, an entry, a line of a value; the buffer `*Macroexpand*` written again, and the key in it on a form of the expansion) |
| C-8 | THE KEYS. `M-.` is bound to `find-definition` in the NORMAL state of the major modes `lisp` and `lisp-interaction`, and in the INSERT state of `tlisp-repl-mode`, where its prompt is typed at (as `M-r` and `C-l`; AMENDED at round 1: the first writing said "the normal state and the insert state", and the reader of the keys of a mode (#470, row 3) refuses ANY table of the manual that holds a key bound in two states of the mode — no table can document such a key — so the key is bound where the prompt is typed at, and the manual says in prose that the normal state binds it to nothing); `SPC l m` is bound to `macroexpand-at-point` in the normal state of every buffer (as `SPC l l`). Nothing else is bound: `M-.` in the insert state of a buffer of `lisp`, in the normal state of the REPL and in every state of a buffer of another major mode is bound to nothing, as before; so are `M-,` and `SPC l d`; `C-.` is not a name the key handler knows (`key-press-name-p` answers nil). The rows of landed pieces that count the keys under `SPC l` move with the third key, in the commit of the keys | same file: the rows `C-8 …`; `test/unit/tlisp-repl-393.test.ts`, `test/unit/description-rules-447.test.ts` |
| C-9 | THROUGH THE REAL CLIENT. In a terminal of 100 columns: (a) `M-.` typed as the two bytes `ESC .` in a buffer of T-Lisp, the cursor on a name that a module of the core defines: the file of the module is the buffer shown, the normal state, the cursor on the line of the form and that line the first row of the window; (b) in the REPL, at the prompt, a name typed and `M-.`: the file opens, the draft stays at the prompt, and `SPC e z` shows the prompt again with the draft; (c) in the REPL after `Escape`, in the normal state, `M-.` is bound to nothing, and the buffer and the cursor stay; (d) `SPC l m` with the cursor in a call of `push`: the buffer `*Macroexpand*` is shown, read-only (an insert says `Buffer is read-only`), and the status line says the step | `test/unit/find-definition-client-839.test.ts`: the rows `C-9 …` |
| C-10 | THE MANUAL. The manual of the editor says `M-.` among the keys of the normal state (its three places: a buffer of `lisp`, `*scratch*`, the REPL at its prompt — AMENDED at round 1, with C-8: the item stands in the table of the insert state of the REPL, and the prose names that the normal state binds the key to nothing), `SPC l m` under the keys `SPC l`, what opens and what is said when nothing can open; the section of the REPL names both keys. The reference describes `definition-location` and `list-around-position` as the code answers them, and the three commands; the examples of the reference are checked; the `.info` files are built from the manuals | `docs/tmax/tmax.texinfo`, `docs/tmax/tlisp.texinfo`, `docs/tmax/*.info`; `test/unit/manual-mode-keys-470.test.ts`, `test/unit/tlisp-reference-469.test.ts`; the diff in the record |
| C-11 | THE INVENTORIES AND THE FILES AROUND. The two counting files are up to date (`command-docstrings-429`: the callables and the commands; `tlisp-repl-393`: the callables); the frozen list of the API and the count of the registry grow by the reader, which goes through the registry as the primitives of the evaluation do, and stay green; `definition-location` goes through `defineBuiltin`, as `help-definition-source` does, and enters neither. The docstrings of the piece follow the rules of #447 and #448. The pages and the references recorded on the source of main change only by what this piece adds (the module of the piece is one more among the references of a name its text mentions): the rows that name the modules to leave out are updated, and say so. No handler of TypeScript changes. Every file that evaluates at the prompt of the REPL in the editor of the process, or drives the real client, has a HOME of its own by row | those files; `git diff 029398ec..HEAD -- src/editor/handlers` is EMPTY; the lists of the evidence in the record |
| C-12 | The rows of the piece are SEEN red on the tree of main before the code, by name (record) | the record, "Measured before round 1" |
| C-13 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of the main the branch stands on after the rebase — or, when main moved and its delta shares no file of CODE with the piece, the lighter set the order gives this tab (the files that can see both, alone; the three typechecks; the sweep once); the typechecks (record) | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

Measured on 2026-12-25 between 12:33 and 12:41 on main `029398ec` (the base of the branch; no file of `src/`
changed), in the editor of the process, in a real daemon of the tree with its real client in a pseudo-terminal of
100 columns and 30 rows, and in the Emacs 30.1 and the SLY of the machine of the user (local sources, nothing sent
out). The probes: `GRADE/839/probes-p3i6/` (`probe-a.test.ts`, `probe-a2.test.ts`: the editor of the process, each
under a private trio; `probe-b.ts`: the real client). The logs: `GRADE/839/logs/p3i6-probe-a-1.log` (red by a
form of the probe), `p3i6-probe-a-2.log`, `p3i6-probe-a2-1.log`, `p3i6-probe-b-1.log` (red by a parenthesis of the
probe), `p3i6-probe-b-2.log` (a log is never written over). The lines M-1 to M-16 of the record say each measure.

| Class | Count | Where the list comes from |
|---|---|---|
| The readers of a definition that exist | 2: `help-definition-source NAME` (a function or a macro: the text that was LOADED, `path` as the page writes it — `commands/describe.tlisp`, not a path to open —, `line`, `column`, `text`, `loaded`; `{origin typescript}` for a builtin; nil for a variable); `help-source-location NAME` (the page of a variable: a search of the WORD on the DISK of every loaded module by a regular expression; `file`, `line`, `excerpt`). The second answers for `help-source-buffer` the defvar `help-source-buffer-ids` (line 1907) where the defun stands at 1958, and for `when` the defun `when-string` (M-1) | the probe A (A2); `src/editor/api/describe-ops.ts:404`; `src/editor/editor.ts:1846` |
| What a loaded module keeps | 184 modules declared under `src/tlisp/core`, 184 loaded in an editor where all were required (149 in a fresh editor); 179 keep the revision of their text, equal to the file on disk, and `sourcePath` is the location of that revision; 5 keep none: `editor/keymaps` and the four `editor/bindings/…`, the files the editor reads another way. Their function values keep the revision; `keymaps.tlisp` has 6 variables (`normal-keymap`, `insert-keymap`, `visual-keymap`, `command-keymap`, `buffer-keymaps`, `named-keymaps`) (M-2) | the probe A (A1), the probe A2 (A2-1); `rg -c "^\s*\(defvar" src/tlisp/core/keymaps.tlisp src/tlisp/core/bindings/` |
| The bindings of the loaded modules | 2,835 functions and macros, every one with a definition location; 506 other bindings (the variables), every one named by a form at the top level of its file or directly in its `defmodule` (M-3) | the probe A (A3) |
| The forms that define a name | the dialect has three: `defun`, `defvar`, `defmacro` (the table of its special forms). In the revisions loaded: 2,837 `defun` (2,834 directly in a defmodule, 3 at the top level of the files the editor reads), 507 `defvar` (506 in a defmodule, ONE inside a `progn` four lists deep), 1 `defmacro`, 24 `define-minor-mode`. `defconst`, `defparameter` and `defalias` are forms of other Lisps: the core holds none and the evaluator knows none (M-3) | the probe A (A3); `rg -n '^\s*"?def[a-z-]*"?:' src/tlisp/evaluator/special-form-dispatch.ts`; `rg -c --no-filename "^\s*\(def(const|parameter|alias)\b" src/tlisp/core` (nothing) |
| A name several modules define | 1 variable is bound by two loaded modules and exported by neither (`fikra-default-runtime-mode`: `fikra/mode`, `fikra/modes`); no function is defined privately by a module while another exports the same name (M-4) | the probe A (A4) |
| A definition made live | a defun evaluated from a buffer that has a file (`eval-defun`): origin `string`, the file of the buffer as its source, the line of the file; at the prompt or by `tmax -e`: the source `<string>`. A defvar makes no place, wherever it was evaluated (M-5) | the probe A2 (A2-2, A2-3); `src/tlisp/core/commands/eval.tlisp:104` |
| The resolver of the help | the global environment first (a builtin included: it is the parent), then a public name, then the module that alone exports the name; a function only its module defines is found when ONE loaded module defines it (`resolveDefined`) (M-6) | `src/editor/editor.ts:2407`, `:2656` |
| The symbol at the cursor | `symbol-at-point` (SPEC-110) reads `[-a-zA-Z0-9]` only: `commands` in `editor/commands/find-file/…`, nothing before the `?` of `buffer-loaded?`, `scratch` for `*scratch*`; it reads nothing before the cursor. The completion of #807 reads the symbol BEFORE the cursor in T-Lisp (`completion-at-point-prefix`), with the characters of the tokenizer (`[a-zA-Z0-9_+*/=<>!?&#:-]`) (M-7) | the probe A (A5); `src/editor/editor.ts:1377`; `src/tlisp/core/completion/at-point.tlisp:117`; `src/tlisp/tokenizer.ts:358` |
| A form around the cursor | no reader gives the innermost list: `buffer-top-level-form-at-point` gives the top-level form (the whole defun); `buffer-sexp-before-point` gives a sexp of the LINE of the cursor (`(when x` for a list of three lines) (M-8) | the probe A (A8) |
| What says whether a form is a macro call | `expand-macro-call`: nil for a special form (`when`), an atom, a head bound to no macro, the empty list and a quoted list; a list of ONE element (the expansion) for `push`, `case`. `describe-form-data` says `special-form` or `macro` of a head (M-9) | the probe A2 (A2-4, A2-9); `src/tlisp/eval-ops.ts:37` |
| What "whole" is | `macroexpand` expands the head of the form, then the head of the result, and stops there: the forms INSIDE are not expanded (`(progn (push 1 a) …)` is given as it is). The dialect has no `macroexpand-all` (M-9) | the probe A2 (A2-8); `src/tlisp/library.ts:40` |
| The model, in the sources of the machine | Emacs 30.1: `M-.` is `xref-find-definitions`; `emacs-lisp-macroexpand` reads the form AFTER point, expands it ONE step and REPLACES it in the buffer, or says `Not a macro call, nothing to expand`. SLY: `sly-macroexpand-1` and `sly-macroexpand-all` show the expansion in a buffer of their own. What is taken: the key of Emacs for the definition, the words of Emacs for a form that is no macro call, the buffer of its own of SLY; one step is kept in one piece of T-Lisp on purpose (a macro can be read only step by step) | `/tmp/l839m/emacs/elisp-mode.el` (252 to 262); `~/.emacs.d/elpa/sly-20230425.2123/sly.el` (5123 to 5142) |
| The keys in the real client | `M-.` reaches the daemon under its name in a buffer of `lisp` (the normal state and the insert state) and in the REPL (the insert state and the normal state of its mode); `SPC l m` reaches it. Bound to nothing today: `M-.`, `M-,`, `SPC l m`, `SPC l d`, `SPC l e`. `C-.` is no name the key handler knows (`key-press-name-p` answers nil) (M-10) | the probe B (B2 to B6), the probe A (A7) |
| The door of the datatable | `find-file-open PATH` then `jump-to-line N`: from the REPL the file is shown, the draft stays at the prompt and `SPC e z` returns to it; `jump-to-line` leaves the line of the cursor near the LAST row of the window (the cursor on line 1718 of `describe.tlisp`, the first row of the window shows line 1690 in a terminal of 30 rows); the same file opened again under another spelling makes no second buffer; a buffer that keeps a change not saved is shown as it is, with the sentence of the kept open. From one window `split-window-right` then `window-next` makes two and the second is current (M-11) | the probe B (B7 to B10, B12); `src/tlisp/core/commands/markdown/datatable.tlisp:920`; `src/tlisp/core/commands/find-file.tlisp:69` |
| A long message | `(message …)` keeps its whole text on the status line (300 characters); the row of the screen holds the 100 cells of the terminal and cuts the rest (M-11) | the probe B (B11) |
| The names the piece adds | 2 primitives of TypeScript (`definition-location`, `list-around-position`), 3 commands of T-Lisp (`find-definition`, `find-definition-other-window`, `macroexpand-at-point`), 1 function of T-Lisp exported (`tlisp-repl-form-at-point`), 1 module (`editor/commands/find-definition`), 4 bindings (`M-.` three times, `SPC l m`). None of the six names is a callable, a binding or an export today (M-12) | the probe A2 (A2-7); `git diff 029398ec..HEAD -- src` |
| The inventories a new callable turns red | `command-docstrings-429` (the callables 1803 and the commands 296 on main; three lists: the callables after main, the callables whole, the commands in their order) and `tlisp-repl-393` (1803); the frozen list of the API and the count of the registry (the reader enters the registry); the table of the keys of each command (`description-rules-447`); the keys under `SPC l` (`tlisp-repl-393`); the pages and the references recorded on the source of main (`help-text-424`, `variable-page-425`), which leave the modules of later pieces out by name | the two counting files; `rg -n "SPC l" test/unit`; `rg -n "editor/commands/reload" test/unit` |
| The test files that open the REPL or name its module | 23 files under `test/unit` name the module; 10 call `(tlisp-repl)`; 4 drive the real client (the census of item 5, read again: the same names). The piece adds one file to each group, both with a HOME of their own | `rg -l 'tlisp-repl' test/unit`; `rg -l '\(tlisp-repl\)' test/unit` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

The labels Q-A to Q-C are those of the CENSUS; Q-E to Q-AC are those of items 1 to 4, Q-AD to Q-AM those
of item 5. The points of this item begin at Q-AN. Q-AN, Q-AO, Q-AQ, Q-AS, Q-AP, Q-AW and Q-AY are the seven
points the lead wrote at 12:27 with their recommended options; none is decided by the user.

- **Q-AN (asks) The door and the keys.** The lead: one command by M-x to go to the definition, one to show
  what a macro becomes, each with ONE key: `M-.` for the definition, in a Lisp buffer and in the buffer of the
  REPL; the keys of the expansion under `SPC l`. (a) [built] `find-definition` on `M-.` — the normal state of
  `lisp` and of `lisp-interaction` (the `*scratch*` of #805 is a Lisp buffer), the insert state of
  `tlisp-repl-mode` (AMENDED at round 1 as C-8 was: the reader of the keys of a mode refuses a table whose key is bound in
  two states of the mode) — and `macroexpand-at-point` on `SPC l m` (m for macro), in the normal state of every
  buffer. A third command, `find-definition-other-window`, does what `Tab` of the datatable does, by M-x alone:
  no key is left for it that the terminal delivers (`C-.` is not a key the handler knows). (b) The other window
  gets a key too (for instance `SPC l .`). Recommended: (a). State: built on (a).
- **Q-AO What a definition is.** The lead: the top-level form of a loaded module that binds the name —
  `defun`, `defmacro`, `defvar`, `defconst`, `defparameter`, `defalias` — found by reading the files of the
  modules the interpreter LOADED. As built: the forms are the three the dialect has (the census); the form is
  read in the TEXT THAT WAS LOADED (the revision the module keeps), not in the file as it is on the disk, so
  the line is where the form was when the module was loaded; a function and a macro are found by the place
  their own value keeps (the definition that runs), a variable by its last form. No option; the three forms
  the dialect lacks are said in "Out of this piece".
- **Q-AP (asks) What opens, and where.** The lead: as `Enter` of the datatable opens a file — in the same
  window, with the buffer of before one buffer away — and in the other window when there are two (as `Tab`
  does there); follow the landed door rather than a new one. (a) [built] The FILE opens, by the two calls the
  datatable makes (`find-file-open`, `jump-to-line`), in the window that is current: the buffer of before
  stays, one command away (`SPC e z` from the file returns to the prompt of the REPL). The cursor is on the
  line of the form AND that line is the first of the window: `jump-to-line` alone leaves the line near the
  last row (the census), and `s` of the help puts the first line of a definition first for the same reason.
  The other window is the third command, `find-definition-other-window`, as `Tab` is beside `Enter` (Q-AN).
  (b) `jump-to-line` alone, the window exactly as the datatable leaves it. (c) `M-.` itself opens in the OTHER
  window when there are two. (d) The text that was LOADED, in a read-only buffer, by the door of `s`
  (`*Source: …*`): exact for a module embedded in the binary, but never the file a person edits.
  Recommended: (a). Of (c): the window that is the other one is often the REPL, which a jump would replace;
  of (d): it is the door of the help, where it stays. State: built on (a).
- **Q-AQ A name of TypeScript.** The lead: when the core knows the file and the line where the primitive is
  registered, open it; otherwise a message; never a guess by a search of the word. Measured: the core keeps
  no place for a builtin (`defineBuiltin(name, fn)` gives the function value its name alone; `help-definition-source`
  answers `{origin typescript}` and nothing else). So: the note, and no file is opened. No option: no place
  is known, and none is guessed.
- **Q-AR (asks) A name defined in a session.** The lead: "a name defined at the prompt or in a session is
  said so". (a) [built] A definition whose text was evaluated under no file (the prompt, `M-:`, `tmax -e`) is
  said so and nothing opens; one evaluated under the file of a buffer (`eval-defun`, the defun of a file a
  person is writing) opens THAT FILE at its line when the file is on the disk. A variable made live has no
  place: it is said so. (b) Every definition of a session is said so, a file of the session included.
  Recommended: (a): the name under which a text was evaluated is a fact the editor keeps, not a guess; the
  limit is said under "Out of this piece" (the line is that of the evaluation). State: built on (a).
- **Q-AS What a macro becomes.** The lead: `macroexpand-1` of the form at point in the echo (one line) and
  the whole expansion in a buffer `*Macroexpand*` of its own, read-only; a form that is not a macro call says
  so. As built: the form AT the cursor is the innermost list around the cursor (a macro call inside a defun is
  the one meant); the echo is the status line and *Messages* (`message`); the whole is `macroexpand`, which
  expands the head only (the census): a macro inside the expansion is read by putting the cursor on it in
  `*Macroexpand*` and pressing the key again. No option; `macroexpand-all` is under "Out of this piece".
- **Q-AT (asks) The buffer `*Macroexpand*`.** (a) [built] Of the major mode `lisp` (the colours of T-Lisp),
  read-only, no file; written again at each call; shown in the window that is current; no key of its own: the
  buffer of before is one command away, as after a page of the help before `q` existed. (b) A major mode of
  its own with `q` bound to return, as `help-source`. Recommended: (a): no new mode to register, to document
  and to count. State: built on (a).
- **Q-AU (asks) No name at the cursor.** (a) [built] A note; the name is typed or the cursor is put on one.
  (b) A prompt in the minibuffer, as Emacs asks `Find definitions of: `. Recommended: (a): in a buffer of
  T-Lisp and at the prompt of the REPL a name is always under the hand, and a prompt needs a table of every
  name that has a definition (the variables of the modules are in no table today). State: built on (a).
- **Q-AV (asks) The insert state of a buffer of T-Lisp.** (a) [built] `M-.` is bound in the normal state
  alone there, as `M-;` is; the terminal delivers the key in the insert state too (measured). (b) Bound in
  both states, as in the REPL. Recommended: (a), the smallest change: in a file one leaves the insert state
  to act. State: built on (a).
- **Q-AW Not found.** The lead: a message that names the symbol and says where it was looked for; the cursor
  does not move. Built as C-6 says, with every other case in which nothing can open. No option.
- **Q-AX (asks) The names.** `find-definition`, `find-definition-other-window`, `macroexpand-at-point`;
  `definition-location`, `list-around-position`; `tlisp-repl-form-at-point`; the module
  `editor/commands/find-definition`. Alternatives: `xref-find-definitions` (the name of Emacs; tmax has no
  xref), `goto-definition`, `symbol-definition`. Recommended: as built: `find-` as `find-file`, `-at-point`
  as the commands of the evaluation, `-location` as `help-source-location`. State: built as named.
- **Q-AY The inventories.** The lead: two new callables and two commands move the two counting files; a
  manual that grows moves every row that counts its lines. Measured: two primitives and three commands; the
  reader enters the registry. Built as C-11 says. No option.
- **Q-AZ A name two modules define and none exports.** Said so, with the names of the modules; nothing
  opens. One name in the core today (the census). The help does the same (`resolveDefined`). No option.

## Out of this piece

- `defconst`, `defparameter` and `defalias`: the dialect has none; a piece that adds one adds it to the
  reader of definitions (`definition-location`).
- The line of a definition is where the form was when its text was loaded or evaluated: a file changed on the
  disk since, or a buffer changed since `eval-defun`, may hold it elsewhere. The help has the same limit;
  `reload-module` (SPC l r) and a new evaluation bring it back in step.
- `help-source-location` (the page of a variable) reads the DISK by a search of the word and answers another
  name for `help-source-buffer` and for `when` (the census): it is not touched here. A piece of the help can
  give the page of a variable the fact this piece adds.
- `macroexpand-all` (every macro inside the result): the dialect has none. `*Macroexpand*` has no key to come
  back by (Q-AT), and `M-,` (back to where `M-.` was pressed, as in Emacs) is bound to nothing: a way back is
  a piece of its own.
- A name bound by two modules and none exports it (one today): no list to choose from.
- The other items of the census of the REPL: `eval-region` and the loading of a file not open, the inspector,
  the tracer.
- `q` in the REPL called by an evaluation while the prompt is in the insert state leaves the buffer shown in
  the insert state (the probe B, B8): as before the piece, and by keys `q` is pressed in the normal state.
- The debugger (left out by the user); #835; the gaps #818 to #822.

## Where the rest is

- The record of the run: `RECORD-839-repl-find-definition.md`.
- The order of the tab: `LISPENV839-ORDER.md` (not committed).
- The evidence (logs, probes, verdicts, coaches): `GRADE/839/` (not committed).
