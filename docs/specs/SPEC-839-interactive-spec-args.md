# SPEC-839-p2 — the argument string of `(interactive)` is read: the arguments are asked in the minibuffer (#839, piece 2)

Status: landed on main `afeda4a4` on 2026-12-22 at 22:57, grade 9 at round 1 (glm-5.4[1m]); the piece was rebased on main `202b0631` before the landing

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-839-interactive-spec-args.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

Piece 2 of three of #839 (`LISPENV839-ORDER.md`): the argument string of `(interactive)`.
Piece 1 (the commands of TypeScript declared once) landed on main `18ce7fca`. Piece 3 is the
polish of the REPL.

## Goal

When a command declared `(interactive "spec")` is invoked from M-x, the spec is read: for each
argument code that tmax can ask today — `s` (a string), `n` (a number), `f` (a file), `b` (a
buffer) — a prompt opens in the minibuffer with the prompt text of the spec, one prompt after
the other, and the answers reach the command as its arguments, in order. A spec tmax cannot ask
— another code (`p`, `P`, `r`, `S`, …), or a spec that is a form instead of a string — is a
CLEAR ERROR AT THE CALL, naming the command and the reason; the command does not run. A bare
`(interactive)` behaves exactly as before, and the invocation of every other command is
unchanged. The spec itself is a fact of the function (`form-shapes.ts` keeps it; a primitive
answers it), and the asking is T-Lisp (the state machine of prompts), per the C/Lisp split.

## Decisions of the user

- 2026-12-21 (about 14:00): "let's address the gaps as well. The goal is to get a proper lisp
  developing environment less the debugger" (comment 2 on #805): the three points of #839 are
  the piece of this tab, the debugger is left out.
- Q-3 (this tab, 2026-12-22 about 12:45, through the lead; no separate answer of the user
  arrived by the start of the piece): the codes tmax reads are `s`, `n`, `f`, `b`; any other
  code a clear error at the call. Built on the recommended option.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | THE SPEC IS A FACT. A defun declared `(interactive "spec")` carries the spec string: the flag `interactive` stays true (piece 1) and the string is on the function (`interactiveSpec`, `form-shapes.ts` captures it, `evalDefun` sets it). A bare `(interactive)` records no spec; a builtin records no spec | `test/unit/interactive-spec-839.test.ts`: the rows `C-1 …` |
| C-2 | THE PRIMITIVE. `function-interactive-spec NAME` answers the spec of the function — the string, or nil for a bare defun, a builtin, or a name that resolves to nothing | same file: the rows `C-2 …` |
| C-3 | M-x ASKS. On a command whose spec holds only askable codes, M-x opens one prompt per code, in order, each with the prompt text of the spec; the answer of a prompt reaches the command as its argument at its position; the command runs after the last answer, with all values, and not before. The command runs through the door every command walks (`executeCommand`): the form is built as data, the last command is its form, its evaluation has its own scope | `test/unit/interactive-spec-839.test.ts`: the rows `C-3 …` (a string command; a two-code command, each prompt's text read; the last command) |
| C-4 | A NUMBER. Code `n`: the answer that is all digits (an optional leading `-`) reaches the command as a number; an answer that is not opens THE SAME prompt again, with no value appended | same file: the rows `C-4 …` |
| C-5 | A FILE AND A BUFFER. Code `f` completes over the file table and takes ANY name, as every file prompt of the editor does (a name that matches no candidate comes back as typed); code `b` completes over the buffer table (the answer a buffer name) | same file: the rows `C-5 …` |
| C-6 | THE CLEAR ERROR. A spec with a code tmax cannot ask errors AT THE CALL: the message names the command and the code; no prompt opens; the command does not run. A spec that is a form (`(interactive (read-string …))`) errors at the call the same way. A bare `(interactive)` and every command without a spec behave exactly as before; `editor-quit` through M-x still quits | same file: the rows `C-6 …` |
| C-7 | THE REAL PATH. In the terminal client (a pseudo-terminal, a daemon of the process on a private socket): M-x a command with `(interactive "sName: ")`, the prompt with its text on the screen, the answer typed, Enter, and the effect of the command visible (the value written where the command writes it) | same file: the row `C-7 THE REAL PATH …` |
| C-8 | The rows are seen red on the tree of main before the code; the inventories a new callable turns red are updated by class (the frozen list of the API, the registry count, `command-docstrings-429`, `tlisp-repl-393`); and the walk of the mutations kills every mutant `(record)` | the record: Measured before round 1, Evidence |

## The census of each class

Measured on main `4d2c9960` (the branch's base; = `23e66639` + two commits of docs only) unless
another tree is named; the pieces of evidence live in `GRADE/839/logs/` and the memory of the
census of 12:07–12:45.

| Class | Count | Where the list comes from |
|---|---|---|
| `(interactive)` in `src/` | 316, all bare: no form carries a spec string or a spec form | `rg -c '\(interactive\)' src`; `rg -n '\(interactive\s+[^)]' src` answers nothing (piece 1, M-1) |
| A spec string anywhere in the repository | 2: the comment of `form-shapes.ts` (`(interactive "fFile: ")`) and the row of `interactive.test.ts:69` (`(interactive "P")`, which pins the candidate flag only) | `rg -n '\(interactive\s+[^)]' --glob '*.ts' --glob '*.tlisp' .` |
| The prompts of the minibuffer today | 2 primitives: `completing-read` (43 calls in 21 files) and `read-from-minibuffer` (6 calls: apropos ×2, help-filter, helpgrep, man) | `rg -n "completing-read|read-from-minibuffer" src/tlisp/core --glob '*.tlisp'` |
| The tables a prompt of the piece can ask with | `minibuffer-empty-table` (raw input — `read-from-minibuffer` uses it), `file-completion-table` (a candidate's value is the absolute path), `buffer-completion-table` (a candidate's value is the buffer name) | `minibuffer.tlisp:168`, `file-table.tlisp:120-129`, `buffers.tlisp:17` |
| A conversion string → number | none as a builtin: the walk validates the digits, `read-from-string` + `eval` make the value (safe on validated digits) | the base builtins of the evaluator (no `string-to-number`) |
| The M-x path today | `execute-extended-command-accept` calls `(invoke-command name)`; `invoke-command` builds `(name)` and executes it; a Left is thrown with its message (the quit signal crosses) | `execute-extended-command.tlisp:60-68`, `editor.ts` (`invoke-command`) |
| What main does with a spec today | DROPPED: `isInteractiveForm` answers true for the bare form and for the form with a spec, and `parseFunctionDef` records only the boolean | `form-shapes.ts:352-361`, `:415-423` |
| The inventories a new callable turns red | 4: the frozen list of the API (`.chore44-baseline/api-names-static.txt`), `editor-api-registry.test.ts` (the count), `command-docstrings-429.test.ts` (the callables), `tlisp-repl-393.test.ts` (the count) | the lesson of #807 (which713-lessons 40); the runs of the four before the chain |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-5 (asks)** The answer of an `n` prompt that is not a number. (a) The same prompt opens
  again, with no value appended, as Emacs re-prompts; (b) the call errors, as an unaskable code
  does. Recommended: (a). State: built on (a), the recommended option; posted with the first
  status of the piece.
- **Q-6** A `%` in the text of a prompt. Emacs reads `%b`, `%s`, … as format escapes in
  interactive prompts. (a) The prompt text is taken literally; the escapes are a point of a
  later piece; (b) the escapes are read now. Recommended: (a). State: built on (a), the
  recommended option; posted with Q-5.
- **Q-7 (asks)** The file prompt of code `f`: must the name match a candidate? (a) Any name is taken, as
  every file prompt of the editor does (Emacs's `f` accepts a file that does not exist yet); (b) only an
  existing file. The first version of the piece asked for an existing file only (round 1, F-1). Recommended:
  (a). State: built on (a), the recommended option; posted with the status of round 1.

## Out of this piece

- The codes tmax does not ask (`p` `P` `r` `S` `e` `m` `M` `k` `K` `v` `x` `y` `z` `c` `C` `i`
  `d` `U` `G` `g` `a` `A` `B` `F` `N` `n`-capital and the rest of Emacs's list): a clear error
  at the call, said by C-6; making any of them askable is a decision of the user, one by one.
- A spec that is a form (`(interactive (read-string …))`, the Emacs way to compute arguments):
  a clear error at the call, said by C-6.
- A command invoked from a KEY does not read a spec: a key binding is a form `(name)` with no
  arguments, and the key dispatch is not changed by this piece. No command in `src/` carries a
  spec today (the census), so no key-bound behaviour changes. A command that wants prompted
  arguments from a key is a piece of its own.
- The prompt text is taken literally: the `%` escapes of Emacs are not read (Q-6).
- `interactiveCommand` (piece 1) declares no spec: a builtin that takes arguments stays out of
  this piece.
- The debugger (left out by the user); #835 (a form of several lines at the point); the gaps
  #818 to #822.

## Where the rest is

- The record of the run: `RECORD-839-interactive-spec-args.md`.
- The order of the tab: `LISPENV839-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/839/` (not committed).
