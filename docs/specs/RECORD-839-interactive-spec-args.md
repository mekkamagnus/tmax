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
| F-1 | 1 | C-5 | MINOR | The file prompt of code `f` passed `t` for require-match: a command declared `(interactive "fFile: ")` could not be given the name of a file that does not exist yet, where every file prompt of the editor passes `nil` and the `f` of Emacs takes any name | fixed at the bar (round 1): require-match nil; Q-7; a row |
| F-2 | 1 | none | MINOR | The invocation with values called `interpreter.eval` directly, where the path without values goes through `executeCommand`: no `SetLastCommand` (so `(last-command)` and the labels of `*Messages*` named the command before), and no evaluation and scope of its own | fixed at the bar (round 1): `executeForms` in the interpreter; `executeCommand` takes the form as data; a row |
| F-3 | 1 | C-6 | MINOR | The row read `toContain("p")`, which holds for the name of the command itself (`mxi-839-prefix`): the code in the message was not pinned | fixed at the bar (round 1): the row reads the quoted code |
| F-4 | 1 | C-5 | MINOR | `endsWith("target.txt")` holds for the bare name: the row did not pin that the answer is an absolute path | fixed at the bar (round 1): the row reads the whole path |
| F-5 | 1 | C-3, C-4 | MINOR | Only the first prompt of the one-code command was read: the text of the second prompt (`Count: `) and the text of the re-opened number prompt were not pinned | fixed at the bar (round 1): both rows read the prompt at each step |
| F-6 | 1 | none | MINOR | The comment of piece 1 in `command-docstrings-429.test.ts` said "No callable enters" and "with its two" in one breath: the two are of piece 2 | fixed at the bar (round 1) |
| F-7 | 1 | none | MINOR | The summary of the evidence said the suite was compared with the baseline of `10db9d80`; its log names `23e66639` | fixed at the bar (round 1): the sentence is that of the prompt builder (the kit, not committed); the record (M-10) was right |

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

## Round 1 — 2026-12-22

- **Head:** `f5ca5ba8`, `docs(specs): RECORD-839-p2 — M-7 to M-11`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1 to C-7 MET; C-8 DEFERRED. Seven MINOR (F-1 to F-7). `GRADE: 9/10` — the bar, at round 1; the loop stops at the first 9.
- **Coach:** none (a round at the bar).
- **Classes:** three, each read against the code before the fix. (1) A PROMPT that refused what every prompt of its kind takes (F-1): the file prompt asked for an existing file only; it takes any name now, and the point is put to the user (Q-7). (2) A SECOND DOOR beside the one every command walks (F-2): the invocation with values ran by `eval`, without the last command and without an evaluation of its own. The interpreter gets `executeForms` (forms given as data, evaluated as top-level forms: their own evaluation, the scope), and `executeCommand` takes the form as data — one door for a command with or without arguments. The class is that of piece 1 (a door beside the door). (3) ROWS that read less than their criterion says (F-3, F-4, F-5): a code that a name contains, a path matched by its tail, prompts never read. Each row reads the whole fact now.
- **Fix:** the commit after this section. Two rows were added (a file name that does not exist yet; the last command of an invocation with arguments); the rows are 16.
- **M-12 — the walk `w1-p2` left one mutant standing, I2 (20:22, `w1-p2-walk.log`; the logs under
  `GRADE/839/logs/mutations-w1-p2/`).** I2 runs the invocation with values by `eval` beside the door: no row read
  what the door adds. Four probes measured before a row was written (`probe-i2.log` to `probe-i2e.log`): the
  stack of a Left carries frames only for an undefined symbol; `eval` and `executeForms` called from a row
  give the SAME frames (no frame of the caller leaks either way); on the real M-x path the hook
  `debugger-on-error` receives TWO reports of one error — the first with the frames of the command alone
  (`["car"]`), the second when the accept chain lets the error go on up (`invoke-command`,
  `interactive-spec-accept`, `funcall`, `minibuffer-accept`, `minibuffer-dispatch-key`); a bare command
  does the same on main. The row of I2 arms the hook and pins the first report. A first proof was VOID (the
  walk copies HEAD and the row was not committed: the control showed 16 rows); the commit `e9f4b6c9` was made
  on a red `typecheck:test` (two names not imported; `8204f015` repairs it), and on the committed head the
  mutant is killed (`w1-p2-i2-proof-2`: control 17 green, I2 red).
- **Tokens (bytes / 4):** prompt 13807, spec 2291, verdict 890, coach 0.

## Evidence (written once, at the end)

The criterion marked `(record)` in the spec (C-8) is judged from these lines. The piece was REBASED before
the landing (main moved to `202b0631`: the piece 2 of #807 landed; its delta touches the two inventory files
of this piece and adds 22 callables; resolved by main's side plus the two names of this piece, the counts
main's plus two). The head that lands is `e72b9a3c`; the final walk and chain ran on it.

- **Full unit suite:** 9,881 pass, 10 skip, 17 fail, 9,909 rows across 500 files, on `e72b9a3c` (22:26 to
  22:51, under the lock; `e3-p2-suite.log`). By name against the baseline of main `202b0631` (measured
  21:45 to 22:20, `b3-baseline.log`): 15 AS ON MAIN, 2 NEW, 5 GONE (`e3-p2-compare.log`). The two NEW ran
  alone on the tree of main by the compare (0 red) and alone on the BRANCH by the tab
  (`e3-p2-new-alone-branch.log`, 22:55): `#290 … refs/tags precedence` (`stagehand-log.test.ts`) and `#426
  … on the page of a function of TypeScript, s says …` (`definition-source-426-real.test.ts`), 1 pass each:
  rows of git and of a real client under the load of the suite. On the head before the rebase
  (`8204f015`, `e2-p2-suite.log`): 9,822 pass, 16 fail, 2 NEW, green alone on both trees; on `6a2ea8f4`
  (`e1-p2-suite.log`): 9,819 pass, 18 fail, 2 NEW; before the fix of the bar (`bff1f985`, `s2-suite.log`):
  9,813 pass, 22 fail, 7 NEW — two of them MINE (the docstring of the accept: M-10), closed.
- **Sweep:** 64 passed, 1 failed — `eval-47-tabs-viewport-misc.yaml`, the name the sweep of main fails
  (`e3-p2-sweep.log`, 22:20 to 22:26; the same on `e2-p2` and `e1-p2`): as on main.
- **Mutations:** 17 of 17 killed; the control green, each file of rows alone (`w3-p2-walk.log`, on
  `e72b9a3c`; the logs under `GRADE/839/logs/mutations-w3-p2/`). The same on `8204f015` (`w2-p2`); the
  first walk (`w1-p2`, on `6a2ea8f4`) killed 16 of 17: I2 stood, its row came (M-12).
- **Typechecks:** src, test, whole: exit 0, 0, 0 (under the lock, 22:51 to 22:52, `e3-p2-typecheck-*.log`;
  after the rebase as well, `typecheck-*-p2-10.log`).
