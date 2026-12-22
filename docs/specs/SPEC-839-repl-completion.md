# SPEC-839-p3 — completion at the prompt of the REPL: the mode of the REPL in the list, the names of the session offered (#839, piece 3)

Status: landed on main `1b334cfd` on 2026-12-23 at 05:45, grade 9 at round 1 (glm-5.4[1m]; the six MINOR of the
round fixed before the landing); piece 3, ITEM 1 of the census of the REPL — built on the decisions of the user of
2026-12-23 (the census: Q-A "Popup in the REPL", Q-C "One by one"; Q-B as built) and on the recommended options of
Q-F and Q-H; **the issue STAYS OPEN**: the items 2 to 7 of the census follow, one by one

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-839-repl-completion.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

Piece 3 of three of #839 (`LISPENV839-ORDER.md`), its FIRST item: the census of the REPL posted
2026-12-22 at 23:36 recommended "completion of a name at the prompt of the REPL" first. Pieces 1
and 2 landed on main `18ce7fca` and `afeda4a4`. The other items of the census (a search of the
history, a history kept across sessions, a clear, a pretty printer, …) are not in this piece.

## Goal

In the buffer `*tlisp-repl*` the completion at point of #807 works as it does in a buffer of
`lisp`: the popup opens by itself after a pause while a symbol is typed, `Tab` puts the row
selected into the prompt line, and it can be asked for by a key. The names offered are every
callable of the editor AND the names defined in the session — a `defun`, a `defvar`, a
`defmacro` typed at the prompt or run by any evaluation at the top level — from the moment of
their definition, with no command to refresh anything. The module of #807 keeps its contract
untouched: T-Lisp decides what the completion offers; TypeScript answers one fact more, the
names bound at the top level of the session's global environment.

## Decisions of the user

- 2026-12-21 (about 14:00): "let's address the gaps as well. The goal is to get a proper lisp
  developing environment less the debugger" (comment 2 on #805): the three points of #839 are
  the piece of this tab, the debugger is left out.
- 2026-12-22, about 16:59 (the order of WHICH713, Q-1 of piece 2 of #807): "3" — the trigger of
  the completion arms in the modes of a SETTABLE list; the default was `lisp` and
  `lisp-interaction`. The decision of 2026-12-23 below adds the mode of the REPL to that default.
- 2026-12-22, about 23:00 (the word of the lead): "FIRST a census … posted as a question with a
  RECOMMENDED order …; THEN build the FIRST item of the recommended order only, graded as the
  others." The first item is this piece. The lead's words for it (2026-12-22, about 23:50):
  "completion in the REPL (add the REPL's mode to the list of the completion modes; the names
  offered = every callable of the editor plus the names defined in the session)".
- 2026-12-23, about 00:10 (a dialog of the lead; `LISPENV839-ORDER.md`, its last block), the census of
  the REPL: **Q-A: "Popup in the REPL (Recommended)"** — the mode of the REPL joins the list of the
  completion modes: Tab completes at the prompt and the popup opens when the typing rests ("The list
  the user set on 2026-12-22 grows by one mode"). **Q-B** was not put to the user apart: it stands on
  its recommended option as built — the names offered are every callable of the editor plus the names
  defined in the session. **Q-C: "One by one (Recommended)"** — the items 2 to 7 of the census are
  built one by one, each starting when the one before lands.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | THE LIST. `(completion-at-point-modes)` answers `("lisp" "lisp-interaction" "tlisp-repl-mode")` as built; the trigger arms in a buffer whose major mode is `tlisp-repl-mode` and the popup opens there after the pause; nothing arms in a mode outside the list (unchanged); the setter replaces the whole list (unchanged: a list set without the mode of the REPL arms nothing in the REPL); `M-/` is not scoped by the list | `test/unit/repl-completion-839.test.ts`: the rows `C-1 …`; `test/unit/repl-completion-client-839.test.ts`: the first row |
| C-2 | THE FACT. `(session-defined-names)` takes no argument and answers a list of hashmaps with the keys `name`, `documentation` and `callable`, alphabetical by name: one for every name bound at the TOP LEVEL of the global environment of the editor's interpreter (what evaluation defined: at the prompt, by `eval-buffer`, `eval-defun`, the init file — not a builtin, not a name private to a module). `callable` is `t` when the table of the callables (`callable-command-details`) already holds the name: its value is a function, or a module exports that name with a function value. `documentation` is the first line of the docstring — the third argument of a `defvar`, the docstring of a macro, else the entry of the hand-written table — and `""` when there is none. A fresh editor answers the names its own start defined and nothing else | same file: the rows `C-2 …` (the list compared with the environment read by the other reader; a function, a variable, a macro; the two ways a name is a callable; the documentation of each kind; the order; a name private to a module is absent) |
| C-3 | THE TABLE, IN ONE ORDER. `completion-at-point-table` offers every callable of the editor and then the names of the session whose `callable` is nil, each name ONCE, the whole in ONE alphabetical order by name; the popup keeps its order (the names that begin with the word first, then the others, alphabetical in each group) with a name of the session between two callables. The table is built once by the generation of the registry and by the names of the session: a name defined by evaluation AFTER the table was read warm — a `defun`, a `defvar`, a `defmacro`, in the REPL or through `editor-eval-tlisp` — is offered at the next ask with no reset; a name defined again with another docstring shows the new line; `completion-at-point-table-reset` forgets the table. The cost is a number of the record, measured before the piece and on its head (a time read under the load of a suite is no time: no row pins it) | same file: the rows `C-3 …` (three names defined after a warm read; one row by name; the order between two callables; a variable named like a function of a module offered once; the redefinition with another docstring; the reset); the record: the cost, M-9 and the evidence of the end |
| C-4 | THE REPL, THROUGH THE REAL CLIENT. In `*tlisp-repl*` (opened by `SPC e z`): `buf` typed opens the popup after the pause, under the line of the prompt, its first row beginning UNDER the first character of the symbol on the screen (the bar and a blank stand left of it: the rule of piece 1 of #807, two leading cells); the symbol is found after the prompt `TLISP> ` (the prefix begins at the column 7 of the model); `C-n` and `C-p` move the selection; `Tab` puts the row selected in the prompt line and the cursor stands after it; `Enter` with the popup open closes it and evaluates the form (the value is printed, no popup stands after); `Up` with the popup open closes it and recalls the input before; `Escape` leaves the insert state as before; on the second line of a draft the popup stands under that line, by the same rule |`test/unit/repl-completion-client-839.test.ts`: the rows `C-4 …` |
| C-5 | TAB IN THE REPL. With the popup of the completion open, `Tab` accepts the row selected (C-4). With NO popup open, `Tab` in a buffer of `tlisp-repl-mode` runs `completion-at-point`: the popup opens on a symbol before the cursor and the first row is selected; on a prompt with no symbol before the cursor the popup does not open, the status line says `Completion at point: no symbol before the cursor`, and NO tab character is written. In a buffer of another major mode `Tab` is as before (`insert-tab` in a buffer of `lisp`). The binding is one line of the module of the REPL; no handler of TypeScript changes | `test/unit/repl-completion-client-839.test.ts`: the rows `C-5 …` (the real client); `test/unit/repl-completion-839.test.ts`: the row of a buffer of `lisp` |
| C-6 | THE REAL PATH OF THE NAMES OF THE SESSION. At the prompt of the real client: `(defvar zz-var …)` then `(defmacro zz-mac …)` typed and evaluated, then `zz-` typed: the popup offers both; `Tab` puts the one selected | `test/unit/repl-completion-client-839.test.ts`: the row `C-6 …` |
| C-7 | THE MANUAL. The section of the REPL tells `Tab` in its table of the keys of the insert state (`@kbd{Tab}`, `completion-at-point`); the section of the completion at point and the reference say the default of `completion-at-point-modes` as it is now (three modes) and that the names offered are the callables and the names defined in the session; the reference describes `session-defined-names` as the code answers it; the `.info` files are built from them | `docs/tmax/tmax.texinfo`, `docs/tmax/tlisp.texinfo`, `docs/tmax/*.info`; `test/unit/manual-mode-keys-470.test.ts`; a row that reads the built reference |
| C-8 | THE INVENTORIES AND THE BOUNDARY. The two counting files are up to date (`command-docstrings-429`, `tlisp-repl-393`); the frozen list of the API and the count of the registry do NOT change (they count the contributions of the API, and the primitive goes through `defineRaw`, as `callable-command-details` and `module-registry-generation` do) and stay green; the docstrings follow the rules of #447 and #448; `git diff 2a4df20a..HEAD -- src/editor/handlers` is EMPTY (no handler names a mode, none changes) | those files; the diff in the record |
| C-9 | The rows of the piece are SEEN red on the tree of main before the code, by name (record) | the record, "Measured before round 1" |
| C-10 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main `2a4df20a`; the typechecks (record) | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

Measured on 2026-12-23 between 00:00 and 00:10 on main `2a4df20a` (the branch's base), in the
editor of the process and through the real client, with the mode of the REPL put in the list BY AN
EVAL and no change to `src/`. The logs: `GRADE/839/logs/p3-probe-1.log`, `p3-probe-2.log`,
`p3-probe-2b.log`, `p3-probe-2c.log`, `p3-probe-3.log`, `p3-probe-3b.log`; the probes:
`GRADE/839/probes-p3/`.

| Class | Count | Where the list comes from |
|---|---|---|
| The modes of the trigger as main has them | 2: `lisp`, `lisp-interaction` | `completion-at-point-modes`; `at-point.tlisp:32` |
| What the REPL does with the completion once its mode is in the list | everything a buffer of `lisp` does: the popup after the pause, at the column of the symbol (also on the second line of a draft); `C-n`, `C-p`, `Tab`, `M-/`; `Enter`, `Up`, `Down`, `Escape` close it and run as before | the probe 1 (E to K), the probe 2 (O to S) |
| What `Tab` does in the REPL on main | writes a tab character into the prompt line (`TLISP> buf<TAB>`), the trigger on or off | the probe 1 (G) |
| The own bindings of the global environment of a fresh editor | 3, all functions (`insert-delete-to-bol`, `clear-leader-indicator`, `debugger-on-error`); the global environment is an empty CHILD of the environment of the builtins | the probe 1 (A); `src/tlisp/evaluator.ts:4577-4578` |
| A form that removes a binding | none in `src/`: no name `makunbound` or `fmakunbound`; the two calls that clear a map of bindings stand on the STAGING environment of the reload of a module (the environment of a module, never the global one); the global environment only grows | `rg -n '"(makunbound|fmakunbound)"' src` (exit 1, nothing; the pattern `undefine` alone answers six lines of the WORD `undefined` in TypeScript and is no search for a form); `rg -n "bindings\.(delete|clear)\(" src` (`module-reload.ts:71`, `:91`) |
| A name defined by evaluation, offered by the completion of main | a `defun`: only after `completion-at-point-table-reset` (the table read warm before the definitions: 1726; after four definitions and no reset: 1726; after a reset: 1727, the hits `("zz-probe-fn")` — so the key of the cache did not move, and the key is the generation of the registry alone); a `defvar`, a `defmacro`: never; a `setq` on a name that is not bound is an error (`ok: false`), it defines nothing | the probe 1 (B, J), the probe 2 (R) |
| The same blindness in M-x | a command typed at the prompt is among the interactive callables and NOT among the candidates of M-x after a refresh, the cache of M-x warm (keyed on the same generation) | the probe 2 (M, `p3-probe-2c.log`); `execute-extended-command.tlisp:45-53` |
| The cost, in the editor of the process (median) | `(callable-command-details)` 6.26 ms; a rebuild of the table (the reset, then the table) 31.02 ms; the table warm 0.02 ms; the hits of `buf` 3.07 ms; the `sort` of 1,730 candidates by their display 11.46 ms (sorted: true) | the probe 2 (L), the probe 3 (W) |
| `equal` on lists | deep: two lists of hashmaps of the same pairs are equal; `(list)` and `nil` are not | the probe 3 (Y) |
| The names the piece adds | 1 primitive of TypeScript (`session-defined-names`, a fact: it declares itself no command), no defun of T-Lisp (the filter of the table takes an inline lambda: a name given to `filter` reaches the exported functions and the builtins alone, the record, M-15), 1 binding (`Tab` in the insert state of `tlisp-repl-mode`) | `git diff 2a4df20a..HEAD -- src` |
| The inventories a new callable turns red | 2 turn red and are updated: `command-docstrings-429.test.ts` (1723 → 1724), `tlisp-repl-393.test.ts` (1726 → 1727). 2 stay green untouched: the frozen list of the API (`.chore44-baseline/api-names-static.txt`) and `editor-api-registry.test.ts` (the 496) — they count the contributions of the API, and a primitive that goes through `defineRaw` enters neither (as `function-interactive-spec` of piece 2 did not: its record, M-9). The census of this piece first counted four (the census of piece 2 copied whole); round 1, F-1, read the two against the head. Beside them the two rows of #807 that pin the default of the list and the four places of the two manuals that say it | the census of piece 2 (M-6); `rg -n "completion-at-point-modes" test docs/tmax/*.texinfo` |
| The keys BOUND by the piece | 1: `Tab` in the insert state of `tlisp-repl-mode` (bound to `insert-tab` by the state alone before: measured, the probe 1 (G); through a mode binding it runs before the handler, measured, the probe 2 (N)) | `git diff 2a4df20a..HEAD -- src` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

The labels Q-A to Q-C are those of the CENSUS (the decisions above). The points of this tab begin at
Q-E (they were posted first as Q-A to Q-D of the tab; renamed, so that no label means two things).

- **Q-E (asks)** The default of the list. (a) Three modes: `lisp`, `lisp-interaction`,
  `tlisp-repl-mode` — the words of the lead for this piece; (b) the default is not touched and the
  REPL adds its own mode each time it opens (a list the init file set would be changed by the
  editor itself). Recommended: (a). DECIDED 2026-12-23 (about 00:10): **"Popup in the REPL
  (Recommended)"**, the Q-A of the census — the list grows by one mode.
- **Q-F (asks)** What "the names defined in the session" are. (a) Every name bound at the top
  level of the global environment by evaluation — at the prompt, by `eval-buffer`, `eval-defun`,
  the init file: the functions were already among the callables once the cache sees them, so what
  joins is the variables and the macros; (b) only what was typed at the prompt in this session (a
  record of the door a form came by: a door taught one by one is the list of doors again).
  Recommended: (a). State: built on (a). The Q-B of the census stands as built and was not put to
  the user apart; this point says what the built option MEANS, and is still open.
- **Q-G** `Tab` in the REPL with no popup open. (a) It runs the completion on the symbol
  before the cursor, as `TAB` does in a shell buffer of Emacs and in the REPL of SLY; (b) it keeps
  writing a tab character. Recommended: (a). DECIDED with Q-E: the label of the Q-A of the census
  says "Tab completes at the prompt". A consequence said here: in the
  REPL the binding of the mode runs BEFORE the ghost text and the snippets of the insert state
  (the handler of the insert state asks the mode first: `insert-handler.ts:82-88`); neither was
  measured in the REPL.
- **Q-H (asks)** M-x does not see a command typed at the prompt (the census of this piece, M-8). (a)
  ANOTHER piece: it is the path of M-x with its own rows and its cache; one line under "Out of this
  piece"; (b) this piece closes it too. Recommended: (a). State: built on (a); for the lead to file.

## Out of this piece

- M-x does not see a command defined by evaluation (the census: keyed on the generation of the
  registry alone). For the lead to file. The same class in the completion is closed here (C-3).
- The other items of the census of the REPL: a search of the history (M-r), a history kept across
  sessions, a command that clears the REPL, a pretty printer, the definition of a name at point and
  the expansion of a macro, `eval-region` and the loading of a file not open, the inspector, the
  tracer.
- A name defined again IN PLACE as another kind (a `defvar` on the name of a `defun` of the
  session): the count of the names does not move and the key compares the names of the session that
  are not callables with their documentation; a function defined again with another docstring keeps
  its old line in the popup until a module loads or a name joins. It is the blindness of M-x, in the
  callables: the point above.
- The sources beyond the callables and the names of the session (the words of the buffer, the index
  of #691): as SPEC-807 says, a piece of their own.
- `Tab` in a buffer of `lisp` (`insert-tab`): the completion on `Tab` is the REPL's alone.
- The ghost text and the snippets in the REPL (Q-G).
- The row `C-4 C-n moves the selection and scrolls the window` of `completion-at-point-807.test.ts` (every hit
  of `buffer`, `C-n` on each): it runs at the edge of the limit of five seconds of Bun on main and ended by
  timeout under the load of another tab (the record, M-17). For #807.
- `helpful-rich-help.test.ts` is red on main by its row `help-source-location is nil for a TS primitive` (the
  record, M-18): not of this piece.
- The debugger (left out by the user); #835 (a form of several lines at the point); the gaps
  #818 to #822.

## Where the rest is

- The record of the run: `RECORD-839-repl-completion.md`.
- The order of the tab: `LISPENV839-ORDER.md` (not committed); the census of the REPL and its
  recommended order: `LISPENV839-HANDOFF.md` (not committed).
- The evidence (logs, probes, verdicts, coaches): `GRADE/839/` (not committed).
