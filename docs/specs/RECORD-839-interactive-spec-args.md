# RECORD-839-p2 — the record of the run of the argument string of `(interactive)` (#839, piece 2)

The history of the rounds of `SPEC-839-interactive-spec-args.md`. A section is added after each
round, and a line by finding in the table; nothing that is written is reworded, but for the Status
of a finding, which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the round
before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| (none before round 1) | | | | | |

## Measured before round 1

Every line was measured on 2026-12-22, by the tab `work-839-lisp-environment` (LISPENV839), on main
`4d2c9960` unless another tree is named (`4d2c9960` = `23e66639` + two commits of docs only: the
tree of main for the runs alone is the clone at `23e66639`, and the compare of the suite uses the
baseline of `23e66639` with `--sha`, since only the two docs commits stand between them). The logs
are under `GRADE/839/logs/`; a test ran through `GRADE/839/one.ts`.

- **M-1 — the spec today is dropped, and nothing in the sources carries one.** `isInteractiveForm`
  (`form-shapes.ts`) answers true for the bare form and for the form with a spec; `parseFunctionDef`
  records only the boolean. 316 forms of `(interactive)` in `src/`, all bare; a spec string stands
  in exactly two places in the repository, a comment and a test row that pins the candidate flag
  (`interactive.test.ts:69`, code `P`). Read on the branch's base (the census of piece 1, M-1 and
  M-3, re-checked 17:40).
- **M-2 — the prompts and the tables that exist.** Two primitives open a prompt: `completing-read`
  (43 calls in 21 files) and `read-from-minibuffer prompt initial history accept` (6 calls). The
  tables: `minibuffer-empty-table` (raw input), `file-completion-table` (a candidate's value is the
  absolute path; `file-table.tlisp:120-129`), `buffer-completion-table` (a candidate's value is the
  buffer name; `buffers.tlisp:17`; the model accept `switch-buffer-accept` receives the name
  alone). No conversion string → number exists as a builtin: the digits are validated by a walk of
  the string, and `read-from-string` + `eval` make the value (safe on validated digits).
- **M-3 — the invocation path and its error semantics.** `execute-extended-command-accept` calls
  `(invoke-command name)`; `invoke-command` (`editor.ts`) validates the name against a regex,
  builds `(name)`, executes it, and THROWS on a Left with its message — the quit signal of
  `editor-quit` crosses the accept boundary by that exact message (BUG-83, #226). The piece keeps
  that semantics: `invoke-command` takes an optional second argument, a list of values, and builds
  the form AS DATA (`interpreter.eval`), never as printed source; the throw is the same.
- **M-4 — where the pieces of the change live.** The capture: `form-shapes.ts` (the spec value is
  kept beside the flag) and `evalDefun` (the flag on the function). The fact: the primitive
  `function-interactive-spec NAME` (a new builtin of the editor; a fact, not a command — it
  declares itself no command). The asking: T-Lisp, in `execute-extended-command.tlisp` (the
  parser of the spec string, the queue of prompts, the shared accept function; modeled on the
  per-item queue of `save-some-buffers`, ADR-0168). The invocation: `invoke-command` with values.
- **M-5 — the askable codes are exactly `s n f b`.** The decision Q-3 (posted 12:45 with the
  recommended option, no separate answer of the user by the start of the piece): `s` a string,
  `n` a number, `f` a file, `b` a buffer; every other code of Emacs's list, and a spec that is a
  form, a clear error at the call. Two further points built on their recommended options: Q-5 (a
  bad number re-opens the same prompt, as Emacs does), Q-6 (the prompt text is taken literally;
  the `%` escapes of Emacs are not read).
- **M-6 — the inventories a new callable turns red.** One new builtin
  (`function-interactive-spec`) enters the full table of callables (it declares itself no
  command, so the commands stay 282). Four inventories take it before the chain: the frozen list
  of the API, `editor-api-registry.test.ts`, `command-docstrings-429.test.ts`,
  `tlisp-repl-393.test.ts` (the lesson of #807, point 40).
