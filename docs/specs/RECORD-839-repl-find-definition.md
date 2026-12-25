# RECORD-839-repl-find-definition — the record of the run of going to the definition of a name at point, and what a macro becomes (#839, piece 3, item 6)

The history of the rounds of `SPEC-839-repl-find-definition.md`. A section is added after each round, and
a line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round before, and the table of
findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-8 | MAJOR | C-8 says "in the normal state and the insert state of `tlisp-repl-mode`"; the code binds the key in the insert state alone, and the rows and the manual pin the unbound normal state | fixed (round 1, by the amendment of C-8 below): the criterion is amended in a commit of its own — the reader of the keys of a mode (#470, row 3) refuses ANY table that holds a key bound in two states of the mode, so no table can document such a key; the key is bound where the prompt is typed at |
| F-2 | 1 | C-9 | MAJOR | The row `C-9 (c)` pins the opposite of the criterion (the unbound key) — the same deviation as F-1, in the row of the real client | fixed (round 1): the row pins the unbound key again, under the amended C-9 (c) |
| F-3 | 1 | C-1 | MAJOR | The branch of the ambiguous reads no export: a bare name two modules EXPORT is answered `ambiguous` with the two exporters, where the criterion says the modules are those that bind NAME WITHOUT exporting it (`resolveDefined` makes that filter, `editor.ts:2410`) | fixed (round 1): the filter `!one.exports.has(name)` is made; two rows pin the two cases (two exporters → nil, by its public name the module's own; one exports, one binds → the one that exports it) |
| F-4 | 1 | C-12 | MAJOR | The rows of the piece were never SEEN red on the tree of main: no line of the record says it and no log of it existed; the first log of the rows is taken with the code already in the tree | fixed (round 1): M-15 names the two logs — the rows as first written (47 + 4 red) and as fixed (50 + 4 red) — each seen red on main `029398ec` in a copy of the tree, with the green rows named |
| F-5 | 1 | C-10 | MINOR | The first example of `list-around-position` writes `"end-column" 16`; the code answers 14 (`"(push 1 lst)"` begins at column 2 and has 12 characters); no row ran the examples of the two entries (`tlisp-reference-469` runs the examples of `PIECE_2`, and `definition-location` is not in `createEditorAPI`, whose names that piece lists) | fixed (round 1): the example says 14; a row of the piece runs every checked line of BOTH entries against the editor (`find-definition-839`, C-10) |
| F-6 | 1 | C-10 | MINOR | The reference gained the two primitives and not the three commands, where the criterion says it describes them (the reference has nine `@deffn Command`) | fixed (round 1): three `@deffn Command` entries in the reference; the row reads the five entries and the `.info` names each command once |
| F-7 | 1 | C-7 | MINOR | Four notes are not the words the criterion quotes: "No list at the cursor: put the cursor in a macro call" (for `No form at the cursor: put the cursor in a list`), "…not on a form or a name" (for `…not on a form`), "SPC l m shows what…" (for `SPC l m expands the macro at the cursor of a T-Lisp buffer…`), "the head of the list" (for `the head of the form`); the rows pinned the words of the code | fixed (round 1): the four notes say the words of the criterion, and the rows pin them |
| F-8 | 1 | none (the summary of the evidence) | MINOR | The list of the neighbours d held three names that are no file (`eval-defun-805`, `eval-region-435`, `occur-rows-common` — typed from memory), counted among the red of the list | corrected (round 1): the searches name no counterpart that did not run elsewhere; the list runs again with the twelve files that exist, 12 of 12 green (`p3i6-neighbours-d2.log`) |
| F-9 | 1 | none (the summary of the evidence) | MINOR | `helpful-rich-help.test.ts` red by `help-source-location is nil for a TS primitive` counted among the red of the list, where the piece touches no line of `help-source-location` | corrected (round 1): the file runs in a copy of main `029398ec` and the SAME row is red there (`p3i6-rich-help-main-2.log`): a red of main |
| F-10 | 2 | C-10 | MINOR | The entry of `find-definition` in the reference says the key runs "in both states" of the REPL: the class of F-1 left in one sentence | fixed at the bar (round 2): the sentence says the prompt, and that the normal state binds the key to nothing (`tlisp.texinfo`, the `.info` built) |
| F-11 | 2 | none (a line of the spec) | MINOR | Q-AN (a) still says "the normal and the insert state of `tlisp-repl-mode`", and the census row says "5 bindings (`M-.` four times…)": the binding the amendment took away | fixed at the bar (round 2): Q-AN says the insert state with the reason of the amendment; the census row says 4 bindings, `M-.` three times |
| F-12 | 2 | C-8 | MINOR | "The rows of landed pieces that count the keys under `SPC l` move with the third key, in the commit of the keys": the keys are bound in `51ae4035` and the row moved in `43c7f420` — by reading, that commit alone holds three keys against a row that expects two | said (round 2): the commit of the keys came before the row was written; the criterion's sentence is true of the head, not of the one commit. A history is not rewritten for it |
| F-13 | 2 | none (the summary of the evidence) | MINOR | The list d of round 2 holds again the three names that are no file: "11 of 15" is 11 of the 12 files that exist — the class of F-8 a second time (the list had been re-run around, the script never mended) | fixed at the bar (round 2): `evidence-i6.sh` drops the three names and says that every file of the evidence is read with `ls` before it runs; every path of the script is read with `-f` at the bar: none missing |
| F-14 | 2 | none (the summary of the evidence) | MINOR | `definition-source-426-real`: its row "on the page of a function of TypeScript, s says that there is no text to open" is green on main and red on the branch in two runs (the keys `key-bind` typed before the client heard them: the screen shows the prompt empty with its candidates) | said (round 2): the grader attributes it to the setup of that file (500 ms after the prompt; the file of this piece sleeps 800 and names the race); in the back-to-back run of the chain the OTHER row of the same file is lost the same way on main (`p3i6-round-2-again-main-definition-source-426-real.log`: 1 pass, 1 fail, ECONNRESET) and the first is green there — the two rows lose the race by turn on both trees. The run the grader asks (one run on both trees under the lock alone) is made before the landing with the full suite compared by name |
| F-15 | 2 | none | MINOR | The comment of two lines ("the module of the definitions references key-bind too…") is written twice in `variable-page-425`, one copy at the indent of the file | fixed at the bar (round 2): one copy |

## Measured before round 1

Every line was measured on 2026-12-25 between 12:33 and 12:41 by the tab `work-839-lisp-environment`
(LISPENV839), on main `029398ec` (the base of the branch): NO file of `src/` was changed. The probes are under
`GRADE/839/probes-p3i6/`: `probe-a.test.ts` and `probe-a2.test.ts` (the editor of the process, each under a
private trio made by `GRADE/839/one.ts`) and `probe-b.ts` (a real daemon of the tree, started from its source
`src/main.ts --daemon`, a private socket, TMPDIR and HOME, and the real client of the tests in a pseudo-terminal
of 100 columns and 30 rows). The piece does not exist on main: every measure is of what the tree holds today, by
its own doors and by bindings made BY EVAL for the time of a measure. The logs are under `GRADE/839/logs/`:
`p3i6-probe-a-1.log` (12:31:43: red), `p3i6-probe-a-2.log` (12:33:10: 1 pass), `p3i6-probe-t2-1.log` (12:33: the
pieces of the form that was red, each alone: green), `p3i6-probe-a2-1.log` (12:38:25: 1 pass), `p3i6-probe-b-1.log`
(12:39: red), `p3i6-probe-b-2.log` (12:40: the daemon started at 12:40:14).

- **M-1 — the two readers of a definition (`p3i6-probe-a-2.log`, A2).** `help-definition-source "help-follow"`
  answers `{origin core, path "commands/describe.tlisp", line 1718, column 1, text, loaded}`: `path` is the path
  as the page writes it, not one a door can open. `"push"`: `{origin embedded, path "<embedded:tlisp-library>"}`.
  `"car"`, `"key-bind"`: `{origin typescript}` alone. `"help-page-function"` (a defvar), `"deftest"` (its module
  not loaded), a name that is not defined: nil. `help-source-location "help-page-function"` answers `file` (the
  absolute path), `line 1368`, `excerpt`; for `"help-source-buffer"` it answers line 1907, the defvar
  `help-source-buffer-ids`, where the defun of that name stands at line 1958 (`help-definition-source`); for
  `"when"` (a special form) it answers line 397, the defun `when-string`. Both readers change no buffer, no mode
  and no cursor (the row D-2 of #426 pins it for the first).
- **M-2 — what a loaded module keeps (A1; `p3i6-probe-a2-1.log`, A2-1).** 184 modules are declared under
  `src/tlisp/core` and the 184 load when each is required; a fresh editor has 149 records, all loaded. 179 records
  keep a revision: origin `core`, its location an absolute path, equal to `sourcePath` and to the file on the disk
  (179 of 179). Five keep none: `editor/keymaps`, `editor/bindings/normal`, `…/insert`, `…/visual`, `…/command`, and
  have no `sourcePath`. `rg -c "^\s*\(defvar" src/tlisp/core/keymaps.tlisp` answers 6 (`normal-keymap`,
  `insert-keymap`, `visual-keymap`, `command-keymap`, `buffer-keymaps`, `named-keymaps`); the four files of
  `bindings/` answer nothing.
- **M-3 — the bindings and the forms of the loaded modules (A3).** A walk of the tokens of every revision: 2,835
  bindings that are functions or macros, 2,835 with a definition location; 506 other bindings (the variables), and
  the 506 are named by a form at the top level of the file or directly in its `defmodule`. The lists whose head
  begins with `def`: `defun` 2,837 (2,834 directly in a defmodule, 3 at the top level), `defvar` 507 (506 in a
  defmodule, one inside a `progn` four lists deep), `defmodule` 179, `define-minor-mode` 24, `defmacro` 1 (in the
  loaded revisions), and three words that are no form of definition (`default`, `definition`). The tokenizer refused
  no file. `rg` over the files of the core: `(defconst`, `(defparameter`, `(defalias`: nothing; the table of the
  special forms knows `defmacro`, `defun`, `defvar` and `defmodule`.
- **M-4 — a name several modules define (A4).** One variable is bound by two loaded modules and exported by
  neither: `fikra-default-runtime-mode` (`fikra/mode`, `fikra/modes`). No function is defined privately by a
  module while another module exports the same name.
- **M-5 — a definition made live (`p3i6-probe-a2-1.log`, A2-2, A2-3).** A defun evaluated by `eval-defun` in a
  buffer whose file is set: its definition location keeps a revision of origin `string` whose source is the file of
  the buffer, and line 1, column 1 for the form (`help-definition-source`); a defvar of the same file is bound in
  the global environment and keeps no place. A defun and a defvar typed at the top level of the session: bound in
  the global environment; the defun keeps the revision `<string>`.
- **M-6 — the resolver of the help (read in the code).** `resolveCallable`: the global environment first (the
  environment of the builtins is its parent), then a public name, then the module that alone exports the name.
  `resolveDefined`: the same, then the ONE loaded module that defines a function of that name without exporting it.
  `src/editor/editor.ts:2407` and `:2656`.
- **M-7 — the symbol at the cursor (A5).** `symbol-at-point` answers `commands` for the cursor at column 11 of
  `(editor/commands/find-file/find-file-open "x")`; nothing at column 15 and at column 16 of `(buffer-loaded?)`;
  `scratch` at column 9 of `(setq *scratch* 1)`; `baz` at column 10 of `(foo-bar baz)` and nothing at column 13, the
  end of the line. The completion reads the symbol before the cursor in T-Lisp with the characters of the tokenizer
  (`at-point.tlisp:117`, `tokenizer.ts:358`).
- **M-8 — a form around the cursor (A8).** With the cursor at (1, 8) of a defun of four lines,
  `buffer-top-level-form-at-point` answers the whole defun (lines 0 to 2) and `buffer-sexp-before-point` answers
  `(when x`, a sexp of the line of the cursor; `ast-definitions` answers nil in the editor of the tests.
- **M-9 — whether a form is a macro call, and what "whole" is (`p3i6-probe-a2-1.log`, A2-4, A2-8, A2-9).**
  `expand-macro-call` answers `object` nil for `(when x 1)`, `zz-atom`, `(zz-unknown-839 1)`, `()`, `(quote (1 2))`
  and `'(1 2)`, and a list of one element for `(push 1 lst)` and `(case x (1 2))`. `macroexpand` of
  `(progn (push 1 a) (push 2 b) (case x …))` answers the form as it was given. `describe-form-data` answers
  `special-form` for `when`, `macro` for `push`, nil for `car`. `format-value` with its two switches writes an
  expansion that fits on one line, for 70 cells.
- **M-10 — the keys in the real client (`p3i6-probe-b-2.log`, B2 to B6; A7).** A binding made by eval and read
  back on the status line: `M-.` (the bytes `ESC .`) reaches the daemon under its name in a buffer of `lisp`, in
  the normal state and in the insert state, and in the buffer of the REPL, in the insert state of its mode (at the
  prompt) and in its normal state. `SPC l m` (the bytes ` l`, `m`) reaches it in the normal state. Bound to nothing
  on main: `M-.`, `M-,`, `SPC l m`, `SPC l d`, `SPC l e`, `C-c C-m`, `C-c C-e`; the keys under `SPC l` are two
  (`SPC l l`, `SPC l r`). `key-press-name-p` answers `t` for `M-.` and `M-,`, nil for `C-.`.
- **M-11 — the door of the datatable, a long message, a split (B7 to B12).** From the REPL,
  `(find-file-open "<describe.tlisp>")` then `(jump-to-line 1718)`: the file is the buffer shown, the cursor at
  (1717, 0), the first row of the window shows line 1690 (a terminal of 30 rows); the status line says
  `Opened <path>`. `SPC e z` shows the prompt again, in the insert state, and the draft typed before is kept. The
  same file opened under a relative path makes no second buffer (5 buffers before, 5 after). A copy of a file
  opened, changed in its buffer and opened again by its own spelling: shown as it is (its first line is the change),
  and the status line says `Buffer "…" keeps a text which is not in its file … on disk (revert-buffer reads the disk).`
  A message of 300 characters: `(editor-status)` keeps 300; the row of the screen has 100 cells. From one window,
  `(split-window-right)` then `(window-next)`: two windows, the second current, `window-text-width` 44 in it. A
  file that is not there: `New file <path>`.
- **M-12 — the names (`p3i6-probe-a2-1.log`, A2-7).** `find-definition`, `find-definition-other-window`,
  `macroexpand-at-point`, `symbol-definition`, `goto-definition`, `list-around-position`: none is among the
  callables, bound in the environment of the builtins or of the session, or exported by a module.
- **M-13 — what the runs before the last taught.** `p3i6-probe-a-1.log`: the probe was red at its line A8, by the
  message of a tokenizer (`Expected ")" but found ";"`) thrown from the reader of the probe, which threw on a Left;
  the pieces of the form ran green alone (`p3i6-probe-t2-1.log`); the reader of the probe answers a LEFT as text
  since (`p3i6-probe-a-2.log`). `p3i6-probe-b-1.log`: the parser refused the file by one parenthesis and one quote
  of the probe. In the run B the sequence ` xp` was sent while the editor was in the INSERT state (the probe had
  called `tlisp-repl-quit` by the socket, which left that state): the keys went into the BUFFER of a file of the
  worktree. Nothing was saved: `git status --short` answered the untracked papers alone and `rg -c " xp"` on the
  file answered nothing; the daemon of the probe (pid 31412, started 12:40:14) was read by its pid and is gone.
  Rule taken: keys by the pseudo-terminal go where the STATE of the editor sends them; the state is read before
  they are sent.
- **M-14 — the model, in the sources of the machine (read, not run).** Emacs 30.1, `progmodes/elisp-mode.el`:
  `emacs-lisp-macroexpand` (lines 252 to 262) reads the form after point, expands it one step and replaces it in
  the buffer, or says `Not a macro call, nothing to expand`. SLY (`sly.el`, lines 5123 to 5142): `sly-macroexpand-1`
  and `sly-macroexpand-all` ask the Lisp of the expansion and show it in a buffer of their own.

- **M-15 — the rows SEEN red on the tree of main (F-4; made after round 1, before the fix was trusted).** The two files
  of the rows run in a copy of main `029398ec` (`git archive` into `/tmp/l839m/m6`, `node_modules` linked, the two files
  of rows copied in), through `one.ts` (`ONE_TREE=/tmp/l839m/m6`). First run (`p3i6-red-first-main-1.log`, 14:32):
  47 + 4 red, 2 green — the two rows that pinned the unbound key in the normal state of the REPL (the deviation F-1).
  Second run, with the rows as fixed (`p3i6-red-first-main-2.log`, 15:07): 50 + 4 red, 1 green — the row C-9 (c) of the
  real client, which pins the unbound key under the amended C-9 (c) and is green on main because main binds the key
  nowhere. Every red row is red by name (`C-1 …` to `C-10 …`): the primitives are not on main.
- **M-16 — a red of main beside the piece (F-9).** `helpful-rich-help.test.ts` runs in the same copy of main
  (`p3i6-rich-help-main-2.log`, 15:09): the same row red there (`help-source-location is nil for a TS primitive`), 9 pass,
  1 fail. The piece touches no line of `help-source-location`.
- **M-17 — the list of the neighbours d runs again with the files that exist (F-8).** Twelve files, 12 of 12 green
  (`p3i6-neighbours-d2.log`, 15:09 to 15:14). The three names of the first run are on no branch; the searches name no
  counterpart that did not run elsewhere in the evidence.
- **M-18 — the word of the reader for a list that does not close (MEMBER-4).** C-7 quotes `no-list-around-position` and
  its note; the reader's other word, `list-does-not-close`, is said as `The list at the cursor does not close` (the
  command's variable `find-definition-unclosed`). The criterion's translation names the one case it names; the row
  `C-7 …` pins the other word as it stands.

## Round 1 — 2026-12-25

- **Head:** `899ab566`, `test: #839 p3 item 6 — the marks of the client typed as the tests write them and the row of the buffer list compared as lists; the three typechecks exit 0 on this head`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1 NOT MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 NOT MET; C-9 NOT MET; C-10 NOT MET; C-11 MET; C-12 NOT MET; C-13 MET; C-14 DEFERRED; C-15 DEFERRED. `GRADE: 6/10`. The answer: `GRADE/839/round-1/grade.md` (73 lines).
- **Coach:** one line by finding, F-1 to F-9 with four members (the class of F-1 in the comment and the manual; the class of F-3 in the comment and the entry of the reference; the cursor on the sign the list begins at; the word of the reader for a list that does not close). Its whole answer: `GRADE/839/round-1/COACH.md`. It is read against the code before the fix: MEMBER-3's claim that column 4 of `(car '(1 2))` reads `no-list-around-position` was probed and is not so — the outer list holds the space — and its row is written for what the code answers (the probe `p3i6-fix1-probe-1.log`: column 4 the outer list, column 5 the quoted list).
- **Classes:** (1) a binding of the piece in another state than the criterion says, with the rows and the manual pinned on the code (F-1, F-2, MEMBER-1) — resolved by amending the criterion, not the code; (2) a filter of the piece written looser than the criterion (F-3, MEMBER-2); (3) a measure of the record not made (F-4); (4) a text of the manual written by hand and never run (F-5, F-6); (5) the words of a note differ from the criterion's (F-7, MEMBER-4); (6) the summary of the evidence counts reds of main and names that are no file (F-8, F-9).
- **Fix:** the criteria amended in a commit of its own (`8325da39`, `docs(specs): #839 p3 item 6 — the criteria C-8, C-9 (c) and C-10 amended at round 1…`); the code (`8dcc3a66`, `feat: #839 p3 item 6 — the fix of round 1: the ambiguous reads the export, and the list begins at the sign the cursor stands on` — the filter, the inside test, the four notes); the rows (`e8da6a9c`, `test: #839 p3 item 6 — the rows of the fix of round 1…`); the reference and the manual (`e181768e`, `docs: #839 p3 item 6 — the reference: the example corrected, the three commands described…`). A rebase renames the shas: the subjects stand beside them.
- **Tokens (bytes / 4):** prompt 79,328 (19,832), spec 8,658, verdict 5,586, coach 46,819 (11,705).

## Round 2 — 2026-12-25

- **Head:** `42989862`, `docs(specs): #839 p3 item 6 — RECORD: the findings of round 1 (four MAJOR, five MINOR, all fixed or corrected), the corrections M-15 to M-18, and the section of the round`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1 to C-13 MET (C-8 and C-10 with one MINOR each); C-14 and C-15 DEFERRED. `GRADE: 9/10`. The answer: `GRADE/839/round-2/grade.md` (46 lines). Six MINOR, none on the code.
- **Coach:** none (a round at the bar).
- **Classes:** (1) the words of the binding the amendment took away, left in three places (the entry of the reference, Q-AN, the census row: F-10, F-11); (2) the invented names in the script of the evidence, a second time (F-13); (3) a row of a landed file that loses a race in the setup of its own client (F-14); (4) a sentence of a criterion true of the head and not of one commit (F-12); (5) a comment written twice (F-15).
- **Fix at the bar:** the spec (`docs(specs): … the bar of round 2: the spec says the key as the amended C-8 binds it`), the reference and the row of the page of a variable (`docs: … the bar of round 2`), the evidence script (untracked). Each row seen red before its fix where a row can see it: the rows of the piece and the file of the page of a variable green after (`p3i6-bar-1.log`: 50 and 32); the three typechecks 0, 0, 0 (`typecheck-*-p3i6-bar.log`).
- **The evidence of the round (16 logs):** the rows 2 of 2 and the inventories 4 of 4 green on the head; the lists of the neighbours red under the baseline another tab held (taken 16:43:03, a bound of three hours) and with the three names that are no file. The chain `again-r2.sh` (the lock free at 17:29:11) ran each red file alone on the branch AND in the copy of main, back to back: `definition-source-426` green on the branch (42), its row D-8 red on main; `repl-completion-client-839` 10 of 10 on both; `preview-of-a-list-690` 13 of 13 on both; `tlisp-reference-469` 30 of 30 on the branch in 23 minutes (ended by the limit of 25 in the first pass); `definition-source-426-real` red on both, by the race of its client (F-14).
- **Tokens (bytes / 4):** prompt 93,449 (23,362), spec 8,815, verdict 2,268, coach 0.

- **M-19 — the mutation walk `i6w1` (on `b5120f7b`, 18:23:19 queued, ended 19:33:12; `GRADE/839/landing/i6w1-walk.log`).** The control GREEN (each file of rows alone: 50, 5, 25, 23). 34 of 37 killed; three survived. Measured before a row was written (`p3i6-survivors-2.log`): **D2 showed a defect of the head** — `definingForm` asked `opensQuote` (does a list OPEN a quote: `(quote x)`, `('x …)`) where the question was whether a quote stands BEFORE the list, so `'(defvar x 2)` after the real defvar was read as the definition of x (line 4 answered). **L2**: the guard `!name.includes("/")` before the definers are searched — the filter looks the WHOLE qualified name up among the bindings and no module binds a name with a slash: equivalent. **C9**: the name read in the line of the buffer in the REPL instead of in the input's text — the line is the prompt and then the input, the input's text is the same text seven cells left, and the key is bound in the insert state alone, where the cursor never stands in the prompt: equivalent.
- **M-20 — the fix of the walk and the trial `i6t1` (on `515e29d6`).** The guard reads the token before the parenthesis (`515e29d6`, `fix-repl: … the walk (i6w1) …`); two rows were written (the quoted defvar after the real one; a qualified name that is no public name answers nil). The trial of L2 and D2 under one take (queued 21:06:15, ended 23:20:03; `landing/i6t1-walk.log`): the control GREEN (52, 5, 25, 23); D2 KILLED (51 pass, 1 fail); L2 SURVIVED with its row green — the measure above says why: it left the list. **35 mutants; every text found once (`mutations-i6.ts --check`).** The three typechecks exit 0 on `515e29d6` (`typecheck-*-p3i6-walk-fix.log`, 19:43 to 19:50).
- **M-21 — a slip of the tab, said.** While the chain `i6l1` stood in the queue and then ran, two tracked files were edited (19:36 to 19:42). Its sweep (19:33:07 to 19:40:38) ran on the clean `b5120f7b`; its suite began at 19:40:38 on a tree that held the uncommitted fix, and its log named `b5120f7b` (the lesson of item 5, 111). The suite's leader was ended by its pid (25763, started 19:40:38); the chain wrote `suite exit 143`, ran its typechecks on the then-clean `515e29d6` (0, 0, 0), and its compare refused as it must. The chain ran AGAIN as `i6l2` on the clean `515e29d6`; nothing tracked was touched from 19:53 to the end of the runs alone.

## Evidence (written once, at the end)

Every line is read from its log by this hand. The head that lands is `515e29d6` and after it the commits of the record and the Status; no file of `src` or of `test` differs between `515e29d6` and the head that lands.

- **Full unit suite:** 10,510 pass, 48 fail, on `515e29d6` (the chain `i6l2`, 20:00:42 to 21:01:22). Log: `GRADE/839/landing/i6l2-suite.log`. The compare by name with the baseline of main `029398ec` (`i6l2-compare.log`): **24 AS ON MAIN, 24 NEW, 8 GONE.** The copy of main the compare runs alone in was a `git archive` (no repository): every NEW says "the run alone was not made". A real clone was made (`/tmp/l839m/c6`, detached at `029398ec`) and the files that hold the failures ran ALONE on the branch and in the clone, back to back, under one take (`p3i6-alone-after-suite.log`, 22:28 to 23:18; the logs `p3i6-alone-branch-<file>` and `p3i6-alone-main-<file>`): **17 files green on both trees** (among them `tlisp-reference-469` 30 of 30 on both in 4.7 minutes, `hscroll-497-client` 24 of 24, `reconnect-tui` 19 of 19, `definition-source-426-real` 2 of 2 on both — the run F-14 of round 2 asks for); **6 red on BOTH trees** (reds of main: `confirmation-mediate` 2/8, `helpful-rich-help` 9/1, `save-as-mode-detect` 4/1, `test-core-bindings-split` 4/1, `markdown-module-boundaries` 3/2, `adw-flow` 107/2 and 105/3 with other rows on each tree); **1 red by TIME** (`read-only-operators`: 84/1 on the branch and 85/0 on main in the first run alone; in a second run under three other chains 83/2 on BOTH trees, the two rows ending at Bun's 5000 ms — `p3i6-ro-branch-2.log`, `p3i6-ro-main-2.log`). The eight other files a search names ran green on the branch in the lists of the evidence (the four inventories, `completion-at-point-807` and `variable-page-425`, the registry, `tlisp-repl-393`). So: of the 24 NEW, none is a red of the branch alone that a run alone confirms; the failures of main are the failures of main.
- **Sweep:** 69 passed, 1 failed: `eval-47-tabs-viewport-misc.yaml`, the failure known on main (the record of item 5 names it). Ran twice: `i6l1-sweep.log` (19:33 to 19:40, on the clean `b5120f7b`) and `i6l2-sweep.log` (19:53 to 20:00, on `515e29d6`): the same count.
- **Mutations:** the walk `i6w1` on `b5120f7b`: 34 of 37 killed; the survivors measured (M-19); the fix of the head and two rows (`515e29d6`); the trial `i6t1` on `515e29d6`: D2 killed, L2 equivalent. **35 mutants in the list, 35 killed or measured equivalent (C9 and L2).** Logs: `GRADE/839/landing/i6w1-walk.log`, `GRADE/839/landing/i6t1-walk.log`, the logs under `GRADE/839/logs/mutations-i6w1/` and `mutations-i6t1/`.
- **Typechecks:** src, test, whole: exit 0 on `515e29d6` (`typecheck-*-p3i6-walk-fix.log`, 19:43 to 19:50; and in the chain `i6l2`, 21:01 to 21:02).
- **The rows of the piece:** 52 (in the process) and 5 (through the real client), green on `515e29d6` (`p3i6-rows-19.log`, the control of the trial).
- **A run this piece does not make:** none. The full suite ran once on the head that lands (`i6l2`); the first chain's suite (`i6l1`) was ended by the tab (M-21) and is not counted.
- **Landing:** main `6839b853`, grade 9 at round 2. The push `0aa3d1a6..6839b853` without force at 23:33:16; the issue OPEN after the push and after the comment. The comment on the issue: https://github.com/mekkamagnus/tmax/issues/839#issuecomment-8070013115.
- **After the rebase (2026-12-25 at 23:30).** Main moved once under the piece: `0aa3d1a6` (RFC-064: two files under `docs/rfcs/`), no file in common with the piece and no file of code. The branch was rebased on it (18 commits; the shas of this record are renamed: `515e29d6` is `b9501173`, the record of the end `e4b9a079`, the Status `c81b83d1`); `git diff 515e29d6..HEAD -- src test` is EMPTY: the head that lands is the head the chain measured, plus the two RFCs of main. The three typechecks exit 0 on the rebased head (`typecheck-*-p3i6-rebased.log`, 23:31 to 23:32). The full chain is not run a second time (the decision of the lead of 2026-12-18, given for this tab: the lighter set when the delta of main shares no file of code).
