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
| none | — | — | — | no round has run | — |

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
