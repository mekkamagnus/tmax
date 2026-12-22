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
- **M-7 — the design proved on the way, and one defect of it found by a row (17:46 to 17:48).** The first
  version of the two `completing-read` calls of the prompts passed nil for the history name: the minibuffer
  looks the history up by name, and a nil name closed the prompt with `hashmap-get second argument must be
  a string`, in silence (found by the probe `probe-c5h.log`; the b and f prompts never opened). Every
  prompt of the piece names its history `interactive-spec-history` since. The parser, the number walk and
  the accept chain were probed at the top level first (`probe-c5f.log`: the parse of a two-code spec, the
  digits walk, the conversion).
- **M-8 — the rows of the piece and their red (17:49, `p2-rows-5.log`, `p2-red-first-final.log`).** The
  file of the rows as it stands (14 rows) ran on the clone of main at `23e66639` (the branch's base
  `4d2c9960` less two commits of docs only): 2 pass, 12 fail — the passes are the two rows that pin what
  main already did (a bare `(interactive)` runs with no prompt; editor-quit through M-x still quits).
  Three defects of the rows themselves were corrected on the way: `(minibuffer-active)` answers false, not
  nil; the candidate rows of a prompt fill only after typing (a row reads them after its keys); the helper
  that takes a key needs the cursor at the origin (at a bare start the cursor stands under the *scratch*
  message since #805). The file table reads the REAL disk (`fs.readdirSync`): the files of the file row are
  written for real, and the buffer of the row carries a file in their folder.
- **M-9 — the inventories (17:51, `p2-neighbours-inv3.log`).** Two callables enter the full table:
  `function-interactive-spec` (a builtin that declares itself no command) and `interactive-spec-accept`
  (the exported accept of the prompts): the callables are the 1701. The two counting files
  (`command-docstrings-429.test.ts`, `tlisp-repl-393.test.ts`) take them and are green; the frozen list of
  the API and `editor-api-registry.test.ts` stay green (they count the contributions of the API, and the new
  primitive goes through `defineRaw`).
- **M-10 — the suite of the branch before round 1, by name (17:55 to 18:25, under the lock, `GRADE/839/landing/`).**
  On `bff1f985`: 9,813 pass, 10 skip, 22 fail, 9,846 rows across 498 files (`s2-suite.log`). The compare by
  name with the baseline of main `23e66639` (`--sha`, the baseline of `4d2c9960` not measured: two commits
  of docs only stand between them) (`s2-compare.log`): 15 AS ON MAIN, 7 NEW, 3 GONE. The seven NEW ran alone
  on the tree of main by the compare, 0 red; the three whose files can be named ran alone on the BRANCH too
  (`s2-new-alone-branch.log`, 18:25): two were MINE and real — the docstring of the M-x accept named this
  piece (`(#839 p2)`, which R2 of #447 forbids in a docstring) and held the word `form`, which added a row
  to the frozen page of apropos-documentation for `form` that SPEC-428's S-8 pins. The docstring was rewritten
  without either (the error message itself names the reason); the three files ran again (`p2-rows-6.log`,
  18:28): my rows 14 pass, description-rules-447 15 pass, special-forms-428 19 pass. The third, the row of
  test-suite contracts, passes alone on the branch. The other four of the seven are the real-client rows of
  the #426/#428 family under the load of the suite (the class SPEC-805 lists). The typechecks under the lock:
  exit 0, 0, 0 (`s2-typecheck-*.log`). The suite of the head that lands runs again at the bar (the chain).
- **M-11 — the neighbours by search, 36 files in two lists (17:56, 18:04, `p2-neighbours-a2.log`,
  `p2-neighbours-b.log`).** The A list (the 20 files of the M-x surface): 19 green; `definition-source-426`
  red by its row D-8, red alone on the tree of main too (`p2-nb426-main.log`). The B list (16 files): 14
  green; `shell-integration` red by its two PTY rows, red alone on the tree of main too; `docstring-reader-448`
  red by three rows in the list under the load of the suite, green alone on the branch AND on the tree of main
  (`p2-nb448-branch.log`, `p2-nb-b-main.log`). Nothing of the piece.
