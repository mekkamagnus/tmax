# SPEC-839 — a command of TypeScript declares `(interactive)` where it is written; the list written by hand is gone (#839, piece 1)

Status: landed on main `18ce7fca` on 2026-12-22 at 17:30, grade 9 at round 1 (glm-5.4[1m]); the piece was rebased on main `23e66639` before the landing

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-839-ts-commands-declared-once.md` beside this file. This file changes only
when the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

Piece 1 of three of #839 (`LISPENV839-ORDER.md`): the list of the commands of TypeScript. Piece 2 is
the argument string of `(interactive)`; piece 3 the polish of the REPL.

## Goal

A command of TypeScript is an M-x command by the same rule as a command of T-Lisp: its function
carries the declaration. A defun declares `(interactive)` in its body; a builtin declares it where
it is written, under the one place where its name is typed (`interactiveCommand`). The interpreter
reads the declaration where every door that defines a builtin ends (`defineBuiltin`,
`defineAsyncBuiltin`) and sets the flag on the function value. `TS_COMMAND_NAMES`, the set of the
editor that named the commands of TypeScript a second time, is gone, and `callable-command-details`
reads the flag alone. A primitive added in TypeScript is an M-x command by its own declaration, and
`delete-other-windows` — a command whose live implementation became a primitive under #261 and whose
name never reached the set — is a command.

## Decisions of the user

- 2026-12-21 (about 14:00): "let's address the gaps as well. The goal is to get a proper lisp
  developing environment less the debugger" (comment 2 on #805): the three points of #839 are the
  piece of this tab, the debugger is left out.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | THE DOOR. One function makes the value a builtin is registered under and reads its declaration: `registeredBuiltin` (`src/tlisp/command.ts`). A builtin that declares itself a command is registered with `interactive` true — the flag a defun's `(interactive)` sets — and a builtin that declares nothing without it. Every door ends there: the two methods of the interpreter (`defineBuiltin`, `defineAsyncBuiltin`); the definer of the standard library in the evaluator (`definerInto`: the standard library and the fifty base builtins are registered before the interpreter exists); and, through the hand-over of C-2, the two doors of the editor that wrap. No door decides by a name | `test/unit/ts-commands-839.test.ts`: the six rows `C-1 …` |
| C-2 | THE DECLARATION. `interactiveCommand(fn)` (`src/tlisp/command.ts`) marks the builtin it is given and returns it. A door that WRAPS an implementation before it defines the builtin hands the declaration over with `carryDeclaration`: a raw primitive (`defineRawPrimitive`, `src/editor/api/raw-primitive.ts`) and the primitives of the keymaps (`defineKeymapOps`, `src/editor/api/keymap-ops.ts`), both called by the editor — and each is run by a row through its own code, with a builtin that declares itself. No name of a command is typed a second time to decide that it is a command: the set `TS_COMMAND_NAMES` is gone — `src/` does not hold the name, and in `test/` it stands only in two comments that say the list was there and in the one row that pins its absence | same file: the three rows `C-2 …`, the rows `C-1 THE DOOR OF A RAW PRIMITIVE …` and `C-1 THE DOOR OF THE KEYMAP OPS …`; M-13 of the record |
| C-3 | THE TABLE. A callable is in the M-x table (`callable-command-details t`) iff its function carries the flag: for a builtin as for a defun. No builtin is in the table without the flag, and none that carries it is left out; a defun is a command by its `(interactive)` as before — and a defun defined under the name of a command of TypeScript is a command by ITS `(interactive)` too: the name alone makes no command (before the piece the set kept the name whatever function was under it) | same file: the four rows `C-3 …` |
| C-4 | THE FIFTEEN. The commands of TypeScript in the table of a started editor are the fourteen of the old list and `delete-other-windows`, each once; ten are declared in the contributions of the API and five in the maps the editor builds itself (windows, tabs) | same file: the rows `C-4 …` and `C-1, C-2 in a started editor …` |
| C-5 | `delete-other-windows` IS A COMMAND: in the table, among the candidates of M-x; `SPC ;` then its name and Enter run it in an editor of the process | same file: the two rows `C-5 …` |
| C-6 | THE CLASS STAYS CLOSED. Every builtin of TypeScript that a key binding calls by its bare name is an M-x command, except the internal plumbing that #249 named (eight names); each name of that list is bound by its bare name and is not a command | same file: the row `C-6 …` |
| C-7 | THE REAL PATH. In the terminal client (a pseudo-terminal, a daemon of the process on a private socket): after `C-w s` drew two windows, `SPC ;`, `delete-other-windows` and Enter leave one window; the prompt never says `No match`; the editor is back in the normal state | same file: the row `C-7 THE REAL PATH …` |
| C-8 | The rows are seen red on the tree of main before the code; the inventories a new command turns red are updated by class (`delete-other-windows` has its entry of the documentation table and its place in the inventory of the commands of TypeScript; the row of the cache of M-x whose function of the user takes the name of `undo` declares `(interactive)`); and the walk of the mutations kills every mutant `(record)` | the record: Measured before round 1, Evidence |

## The census of each class

Measured on main `10db9d80` (the clone `/tmp/l839m/m`); the commands and their output are in
`GRADE/839/census/on-main-10db9d80.txt` and `GRADE/839/census/census-1.txt`.

| Class | Count | Where the list comes from |
|---|---|---|
| Callables of a started editor (the full table) | 1,697 = 724 builtins + 973 defuns | `(callable-command-details)` — `census-1.test.ts` |
| M-x commands of a started editor | 281: 14 builtins (the old list) + 267 defuns | `(callable-command-details t)` — same probe |
| Names a key binding calls by its bare name | 210 | the keymaps of a started editor — same probe |
| Builtins of TypeScript bound to a key by their bare name and NOT commands | 9: `delete-other-windows` and 8 of the internal plumbing of #249 | same probe (the lines `TS     nocr`) |
| Defuns bound to a key by their bare name and NOT commands | 22 (the internal plumbing of #249: `editor-handle-space`, the operators of visual, …) | same probe (the lines `DEFUN  nocr`) |
| `(interactive)` in `src/` | 316, all bare: no form in the sources carries an argument string | `rg -c '\(interactive\)' src`; `rg -n '\(interactive\s+[^)]' --glob '*.tlisp'` answers nothing (piece 2) |
| The doors of the EDITOR into the interpreter (`src/editor/editor.ts` of main) | 7: the loop of the API with the awaited half (769), `defineRaw` (779: 75 primitives), the keymap ops (1084), the window ops (2371), the describe ops (2411), the tab ops (2441), `eval-init-file` (2445) | `rg -n "this\.interpreter\.define(Builtin\|AsyncBuiltin)\(\\|defineRaw\(\"" src/editor/editor.ts` |
| The doors OUTSIDE the editor, on main | the server (2), `documented-builtin.ts`, and the modules of the interpreter itself (`stdlib` 57, `trt/bootstrap` 26, `io-ops` 7, `standalone` 6, `sys-ops` 4). CORRECTED after round 1 (F-1): the first version of this row said all of them ended in the two methods of the interpreter; on main the evaluator ALSO made 52 values of builtins beside the door — the 50 base builtins by `env.define(name, createFunction(fn))` and the standard library through a mock (`src/tlisp/evaluator.ts:4576`). After the piece those 52 end in `registeredBuiltin` too | `rg -n "interpreter\.define(Builtin\|AsyncBuiltin)\(" src`; `rg -c "^  env\.define\(\"[^\"]+\", registeredBuiltin\(" src/tlisp/evaluator.ts` (50) |
| Where the commands are declared after the piece | 15 sites: 10 in the contributions of the API (`api.set`) and 5 in the maps the editor builds itself (`ops.set`: `window-ops.ts`, `tab-ops.ts`) | `rg -n "interactiveCommand\(" src` |
| `TS_COMMAND_NAMES` | on main: `editor.ts` (3 lines), one comment of a test; four documents that are history (`ADR-0275`, `adrs/index.md`, `SPEC-424`, `SPEC-805`) and are not rewritten | `rg -n TS_COMMAND_NAMES src test docs` |
| Files of `test/` and `tmax-use/` that can see the change (the table, the flag, a door, a key of the fifteen, M-x) | 59 | `GRADE/839/census/neighbours-by-search.txt` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** `delete-other-windows` becomes an M-x command by this piece (it declares itself,
  as its neighbours `split-window-below` and `split-window-right` do). Since #261 the primitive is
  the live implementation of the command and `C-w o` binds it directly, but its name was never added
  to the set: `M-x delete-other-windows` says `No match` on main. (a) It is a command, as the other
  commands of the windows; (b) it stays out of M-x (the list of the plumbing of the test names it,
  and it is the only command there). Recommended: (a). State: built on (a), the recommended option;
  the question is posted to the user (`LISPENV839: QUESTIONS FOR THE USER #839`).
- **Q-2 (asks)** A function of the user (a defun) defined under the name of a command of TypeScript —
  `(defun undo () …)` in an init file, without `(interactive)`. Before the piece the name stayed in M-x
  whatever function was under it; now the function is a command by its own `(interactive)`, as every defun
  is (the row S-8 of `command-docstrings-429.test.ts` relied on the name: it declares now). (a) The rule
  of the flag for all: without `(interactive)` the name leaves M-x, as in Emacs; (b) a name that was a
  command stays one whatever function takes it. Recommended: (a). State: built on (a), the recommended
  option; posted with Q-1.

## Out of this piece

- `commandp` (is this function a command?) and `interactive-form` are not functions of T-Lisp today;
  a person who writes T-Lisp cannot ask the table what the editor asks. A point of the Lisp
  environment, to file with the gaps of #805 (#818 to #822).
- A builtin that takes an argument a person gives declares no argument string: `interactiveCommand`
  declares `(interactive)` without a spec. It comes with piece 2 (the argument string of
  `(interactive)`), if a builtin needs one.
- The defuns `split-window-below` and `split-window-right` of `src/tlisp/core/commands/windows.tlisp`
  declare `(interactive)` and are dead: the builtins of the same names shadow them (ADR-0275; the
  builtins declare themselves since this piece). Dead code of before the piece; to remove in a piece
  of its own.
- MEASURED, NOT EXPLAINED: in the client of the tests (a pseudo-terminal of 80 by 24, on main
  `10db9d80`), with two windows the client draws the text of the buffer in NEITHER pane, while the
  daemon holds it — after a split made in the daemon before the client connects, and after `C-w s`
  typed in the client (`GRADE/839/logs/probe-real-3.log`, `probe-real-6.log`; a later key does not
  bring the text back). Not measured in the editor of the user.
- The 22 defuns and the 8 builtins that a key calls by its bare name and that are not commands are
  the internal plumbing by the decision of #249 (ADR-0275); they are not made commands here.
- `ADR-0275`, `adrs/index.md`, `SPEC-424` and `SPEC-805` name `TS_COMMAND_NAMES`: they are history
  and are not rewritten.
- The argument string of `(interactive)` (piece 2) and the polish of the REPL (piece 3): the other
  two pieces of #839. The gaps filed by #805 (#818 to #822), the debugger, and #835: not in #839.

## Where the rest is

- The record of the run: `RECORD-839-ts-commands-declared-once.md`.
- The order of the tab: `LISPENV839-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, the census and the probes): `GRADE/839/` (not committed).
