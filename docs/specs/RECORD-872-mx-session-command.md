# RECORD-872 — the record of the run of "`M-x` sees a command defined in the session" (#872)

The history of the rounds of `SPEC-872-mx-session-command.md`. A section is added after each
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
| F-1 | 1 | C-2 | MINOR | The criterion ends "and it is read warm again after each": the two rows of a changed entry (a function that becomes a command, a command that is one no longer) stop at "the list is another" and never read warm again; the module load and the name that joins do | fixed at the bar (round 1): both rows keep the list built and read it warm again (the commit `38b57cbe5`, `fix(mx): at the bar of round 1 …`) |
| F-2 | 1 | none | MINOR | "Everything its candidates can change by" is wider than the key: each entry of the interactive table carries the keys bound to the command (`bindings`, shown by the list), `key-bind` and `key-unbind` at the prompt change them and move neither fact of the key; on main too; named in no criterion and under "Out of this piece" of no spec | fixed at the bar (round 1): measured (M-19), named under "Out of this piece" of the spec, and the three sentences narrowed (the comment of the module in `38b57cbe5`; the spec in `0aef42d78`; the ADR and the lesson in `da678380c`) |
| F-3 | 1 | none | MINOR | The title of the row of `command-docstrings-429` says "and a module registered builds the cache again", and its assertion after the `defmodule` is the same `[true]` as before it: it shows no rebuild | fixed at the bar (round 1): the clause is out of the title; the step stays, with its comment (the rebuild by a module load is proven by the rows C-2 of the piece) (`38b57cbe5`) |
| F-4 | 1 | none | MINOR | The ADR says the key costs "about 0.1 ms at the three names" where the record measures 0.55 ms at four names and fifty warm refreshes at 16.77 to 54.97 ms; "The cache in the other direction too:" has no verb; the comment of `bench/completion-helpers.ts` says "keyed on the module registry generation" | fixed at the bar (round 1): the numbers of the record in the ADR, the verb, and the comment of the helpers (`da678380c`, `38b57cbe5`) |

## Measured before round 1

Every measure was made on main `dcf100e97` (the branch `issue-872` at its start: no file of `src/` was changed), on
2026-12-28 between 08:31 and 08:39, by the tab `work-872-mx-session-command` (MX872), under the load of the take of
another tab (the average of one minute 9 to 11: a timing there says an order, not a number). The probes are under
`GRADE/872/probes/` and their logs under `GRADE/872/logs/` (not committed); each ran through `scripts/run-bounded.ts`
in the worktree. In an editor of the process a form is evaluated the way the prompt of the REPL evaluates one
(`editor-eval-tlisp`); "the candidates" are the values of `(command-completion-table "" "")` after a
`command-completion-refresh`.

- **M-1 — the defect of the issue, in an editor of the process (`probe-1.log`, M-1 A to K; 08:32).** A fresh
  editor: the generation of the registry 153. A first refresh: 330 candidates. Then
  `(defun zz-p1-cmd () (interactive) (editor-set-status "ZZ-P1"))`: it answers `ok`. The generation after it: 153.
  The interactive table (`callable-command-details t`) holds `zz-p1-cmd`; after a refresh the candidates are 330 and
  do not hold it. The two other readers see it: the completion at point answers `("zz-p1-cmd")` for `zz-p1`, and the
  names of the session hold it.
- **M-2 — a module load builds the cache again: the line of the probe is VOID, the fact is that of today's key.**
  The probe required four modules to move the generation (`probe-1.log`, M-2 A: 153, then 153): they were loaded
  already, and a module loaded is not loaded again. The fact stands on the code of main
  (`execute-extended-command.tlisp`, `command-completion-refresh`: the cache is built again when the generation
  differs) and on M-10 B, where the candidates of the real client grew from 331 to 335 between two opens of `M-x`
  with the REPL opened in between; the row C-2 pins it.
- **M-3 — no form of the dialect unbinds a name (`probe-1.log`, M-6).** `(fmakunbound 'zz-p1-cmd)`,
  `(fmakunbound "zz-p1-cmd")`, `(makunbound 'zz-p1-var)`, `(undefine 'zz-p1-cmd)` and `(unbound-fn 'zz-p1-cmd)` each
  answers `ok: false` and `Undefined symbol: fmakunbound` (and so for the other names). After the five attempts the
  name is still among the names of the session and `fboundp` answers `t`. A command cannot be removed: it can stop
  declaring itself one.
- **M-4 — the forms that bind a name at the top level (`probe-4.log`, A1 to A14; 08:38).** `defun` with a bare
  `(interactive)`, with a spec (`"sThe word: "`), and without a declaration; `defmacro`; `defvar` — with a number, with
  a lambda, and with the function object of a command (`(defvar zz-a14 (symbol-function 'quick-save))`: the name is
  in the interactive table as a command, `interactive: true`). `defconst`, `defcustom`, `defparameter`, `defalias`,
  `fset` and `set` are not in the dialect (`Undefined symbol`); `setq` on a name not bound is refused
  (`set!: variable 'zz-a13' is not defined`). A variable whose value is a lambda that carries the declaration
  (`zz-a11`) is in the full table with `interactive: false`, and in no table of commands: the table reads the flag
  of the function object, not of a lambda written in the value.
- **M-5 — the hole of the key of the completion alone (`probe-1.log`, M-3 A to F; 08:32).** `(defun zz-p3-flip () 1)`,
  a refresh, then `(defun zz-p3-flip () (interactive) 2)`: the answer of `session-defined-names` before and after is
  the same (compared as text); the interactive table holds the name after the second definition; the candidates do
  not. With a docstring on both definitions (`zz-p3-doc`, `"The doc."`): the same. So the three keys of an entry
  (M-7) cannot tell the key that a function BECAME a command: a cache keyed on them alone would keep the defect of
  the issue for that case (Q-2 of the spec).
- **M-6 — the other direction (`probe-1.log`, M-4 and M-5).** After a refresh (the cache built, `quick-save` among
  its candidates), a session function WITHOUT the declaration was defined under the name of the command of a module:
  `(defun quick-save () "The words of the user." 1)`. The interactive table does not hold `quick-save` any more,
  and the candidates — read warm — still offer it. For `zz-p4-cmd` (a command, then defined again without the
  declaration) the candidates held it at neither step: the cache was older than both definitions. The row of the
  piece will prove its own setup (the cache built between the two definitions).
- **M-7 — the entries (`probe-2.log`, M-7 B to F; 08:32).** An entry of the names of the session has three keys:
  `name`, `documentation`, `callable`. An entry of the interactive table for a name of the session:
  `name`, `documentation`, `bindings` (the empty list), `interactive` — and no `module`. A candidate of `M-x`:
  `value`, `display`, `annotation` (the empty string), `metadata` (the entry of the table). `(function-interactive-spec
  "zz-p2-cmd")` answers `nil` for a bare `(interactive)` and `nil` for a name that declares nothing: the two cannot
  be told apart through it, and no primitive of the dialect says whether a name is a command.
- **M-8 — the cost (`probe-2.log`, M-8; `probe-4.log`, C1; under the load).** `(callable-command-details t)` 8.86 ms
  (the mean of nine: the build of the candidates). A refresh read warm on the key of today: 0.02 to 0.04 ms (twenty
  calls, five pairs). `(session-defined-names)` 0.55 ms at four names; `equal` of its answer with another answer
  0.35 ms (each answer is built again in that measure). The completion at point, its table read warm: 3.46 ms. What
  `session-defined-names` costs at 3, 50, 500 and 2000 names is measured in the record of #839 piece 3 (M-16).
- **M-9 — the modules (`probe-5.log`; 08:38).** 188 modules on disk under `src/tlisp/core`, 153 loaded in a fresh
  editor of the fixture. Not loaded, among others: `editor/commands/messages`, `editor/commands/observability`,
  `editor/modes/which-key`, `editor/trt/assertions`, `std/monads`, the modules of fikra and those of `adw`.
  `require-module` takes a bare symbol or a string (`(require-module (quote editor/adw/ledger))` is refused:
  `require-module name must be a symbol or string`). `(require-module "editor/commands/messages")` moves the
  generation from 153 to 154, and each of the four after it by one more: a row moves the generation with it.
- **M-10 — the defect through the REAL client (`probe-3.log`; 08:36; the daemon of the test's own process on a
  private socket, the real client in a pseudo-terminal of 100 by 30, a private HOME made before the editor).**
  (A) The first order of the probe opened `M-x` on the file, THEN the REPL (the generation was not read in that
  run): the candidates were 331 at the first open and 336 at the second, and `M-x` DID offer the command typed at
  the prompt (`1/336`, the row `zz-typed-cmd`): the REPL was opened between the two, its modules loaded, and the
  cache was built again. That flow proves nothing of the defect. (B) The order kept: the
  REPL is opened by its keys FIRST (` ez`: the generation 158); `M-x` by its keys (`\x1b`, ` ;`): the generation 159
  (a module loads at the first `M-x` of a session), 335 candidates, the screen `M-x` and `335/335` with ten rows
  under it; Escape; `A` (the cursor `[0 7]`, right after the prompt);
  `(defun zz-typed-cmd () (interactive) (editor-set-status "ZZ-TYPED-RAN"))` typed and Enter: the buffer holds
  `TLISP> (defun …)`, `=> zz-typed-cmd`, `TLISP> `; the generation is 159 still; the name is in the interactive
  table and in no candidate; `M-x` again: the generation 159, 335 candidates; `zz-typed-` typed: the screen reads
  `M-x zz-typed-` and `No match`; the whole name typed: `No match`. (C) The shape of a list with one row, for a
  command that is a candidate (`delete-other-windows`): `M-x delete-other-windows` and `1/335` on the row of the
  prompt, and under it `delete-other-windows    [C-w o] Close every window but …`.
- **M-11 — the census of the spec.** Every count of its table comes from a command run on main: `rg -n
  'module-registry-generation' src`; `rg -n 'command-completion-cache' --glob '!docs/**'`; `rg -l
  'command-completion-refresh\|command-completion-table' test bench`; `rg -l 'session-defined-names' src test
  docs/tmax`; `ls test/fixtures/help-42*`; `rg -n '#872'` (nothing); the modules of M-9; and `bench/micro-minibuffer.ts`
  (`N = 50`, `FLOOR_MS = 100`) with `bench/micro-heavy.ts` (`completion-build`).
- **M-12 — what the `minibuffer` benchmark times, on main (`probe-4.log`, C1; 08:38; load 9.70).** Fifty refreshes
  read warm on the command path of the editor (`executeCommandAsync`, after one that warms): five runs gave 12.91,
  6.60, 3.93, 7.73 and 1.79 ms (the first with its JIT). The floor of the benchmark is 100 ms. A key that costs
  about 0.1 ms an ask (`session-defined-names`, the record of #839 piece 3, M-16) adds about 5 ms to the fifty.
- **M-13 — the rows seen red on a tree of main, before the fix (08:59; `red-on-main-process.log`,
  `red-on-main-client.log`; the counts by `GRADE/872/count-red.ts`: `count-red-on-main-*.log`).** The two files of rows
  ran on a disposable copy of `dcf100e97` made by `git archive` (`GRADE/872/one-on-tree.ts`), each with its file
  copied in: **21 rows, 5 pass, 16 fail.** In the editor of the process: 19 rows, 4 pass, 15 fail. Through the real
  client: 2 rows, 1 pass, 1 fail. The five passes pin what main already did and say so in their titles (a module
  load builds the cache again; a macro, a variable and a function without the declaration are no candidates; the
  candidates of a fresh editor are those of the table; the names of the test infrastructure stay out; the guard of
  the removal of the private folders). Each red, by the first line of its error: four rows of C-2 read the SAME
  list after a name joined, after a function became a command, after a command stopped being one (`not.toBe`); C-1
  by keys: the prompt says `No match`; C-1 by the primitives, C-3 and the row of the table of C-3: a name the
  candidates lack or hold (`zz-c1-cmd`, `zz-c3-bare` with `zz-c3-object` and `zz-c3-spec`, `zz-c3-turns`,
  `quick-save`, `zz-c3-a`); the three rows of C-4: the key `interactive` is not there (`Expected: true`, `Expected:
  false`, one key less in the list of the keys); C-7: the sentence is not in the manual; C-8: no file of the ADR
  (`ENOENT`); through the real client, the wait of the prompt of `M-x` with its one candidate ended by its
  deadline: the screen read `M-x zz-typed-` and `No match`. A slip of the tab is named: on the copy of main the
  log of bun holds no line of a passing row (its reporter under the environment the runner inherits), and the
  five are named by the run of the same code in the worktree a minute before (`rows-1-in-worktree.log`,
  `rows-1-client-in-worktree.log`: 4 pass, 15 fail and 1 pass, 1 fail, the same rows).
- **M-14 — the built code (09:03 to 09:09; the working tree, no commit yet).** The two files of rows: 19 pass and
  2 pass (`rows-3-in-worktree.log`); beside them `repl-completion-839` (18 pass; its row of the keys of an entry
  says four since the piece), `mx-completion-cache` (4 pass: the row of BUG-78 keeps its ratio), `mx-interactive-only`
  (6 pass), `ts-commands-839` (19 pass). The three typechecks: exit 0, 0, 0 (`typecheck-build-2.log`; the first run,
  `typecheck-build-1.log`, was red on one line of a row of the piece, a type the compiler could not follow). The
  real client on the built code: 2 pass (`rows-2-client-in-worktree.log`).
- **M-15 — the neighbours on the built code, each file alone (09:09 to 09:21; `neighbours-a-1.log`,
  `readers-2.log`, `client-2.log`).** Twenty files by search (`GRADE/872/one.ts`): 18 green, 2 red by one row each
  — and each red row pinned the limitation the piece removes. (1) `command-docstrings-429`, "the limit of the cache of
  M-x: a function defined again after the prompt was opened keeps the line of the cache in the prompt (until a
  module is registered) …": its assertion was the limit itself. The row is changed, in its title and its assertion:
  the prompt shows the words of the user at the next opening, and a module registered builds the cache again (the
  commit `c6b6efed3`, `fix(mx): the cache of the candidates of M-x …`). Its new assertion is red on the code of main
  by what the old one asserted there (`[true]` for the old description where the new one asks the user's words). (2)
  `description-rules-447`, D2: the phrase `M-x candidate` stood in `R3_SPEAKS_OF` for the old docstring of
  `command-completion-refresh` alone ("Refresh the M-x candidate snapshot …"), and the new docstring does not say
  it; the row says "a phrase of the list that no description holds any more would hide a line that breaks R3: none".
  The phrase is removed from the list (no other description holds it: `rg -n 'M-x candidate' src test` names
  comments of TypeScript alone). The four files of the count of a word (`eval-435`, `symbols-436`, `list-library-438`,
  `special-forms-428`) are green untouched: the entry of the reference kept its two lines that hold the word. After
  the two changes: `command-docstrings-429` 23 pass, `description-rules-447` 15 pass, the rows of the piece 19 pass
  (`readers-2.log`). The file of the real client of the piece: 2 pass, and `repl-completion-client-839`: 10 pass
  (`client-2.log`). `tlisp-reference-469` alone took 405 s.
- **M-16 — the row of the real client under a long temp folder (`l1-client.log`; 09:21; 128 bytes, the folder the
  wrapper of the full suite gives):** 2 pass in 5.9 s (the lesson of #839, 188: a row that waits for the text of a
  prompt on the screen runs once under `LONG_TMP=1`).
- **M-17 — the cost of the key on the built code (`probe-4-built.log`, C1; 09:22; load 11.26).** Fifty refreshes read
  warm on the command path of the editor, five runs: 54.97, 19.20, 24.00, 30.66 and 16.77 ms (the first with its
  JIT) — beside 12.91, 6.60, 3.93, 7.73 and 1.79 ms on main under the same load (M-12). The floor of the
  `minibuffer` benchmark is 100 ms, and `bench/tests/bench-rfc044.test.ts` is 91 pass (`neighbours-a-1.log`). What
  the key costs is `session-defined-names`: at each call it builds the map of all the exports of all the modules
  (`ModuleRegistry.allExports`: a new `Map` over `listExports()`) and scans the table of the documentation by name
  (`getDocumentation`: a `find`) — a fixed cost, whatever the count of names. The numbers under the lock are in the
  Evidence.
- **M-18 — nothing else moved: the candidates of a fresh editor, by name (`GRADE/872/probes/probe-7.test.ts`;
  `m18-fresh-on-main.log`, `m18-fresh-on-branch.log`; 09:30).** The same probe ran on a disposable copy of `dcf100e97`
  and on the branch at `3c9fd4d69`: 330 names on both, sorted, the same digest of the whole list
  (`781b17d10ecc9d01`, sha256 of the names joined), the same first three (`adw`, `adw-add-project-root`,
  `agent-buffer`) and the same last three (`word-under-cursor-previous`, `write-file`, `yank-pop`); the interactive
  table holds 330 names on both (no name of the test infrastructure is in a fresh editor). On the committed head
  (`3c9fd4d69`), for round 1 (`round-1.log`, `round-1-client.log`, `round-1-long-tmp.log`; 09:27 to 09:28): the rows
  of the piece 19 pass and 2 pass; `repl-completion-839` 18 pass; `mx-completion-cache` 4 pass; `mx-interactive-only`
  6 pass; `ts-commands-839` 19 pass; `command-docstrings-429` 23 pass; `description-rules-447` 15 pass;
  `spc-semicolon-mx` 4 pass; `mx-accept-execution` 5 pass; `repl-completion-client-839` 10 pass; the file of the real
  client under a temp folder of 128 bytes: 2 pass. The three typechecks on the same head: exit 0, 0, 0
  (`typecheck-round-1.log`).
- **M-19 — the third fact, measured after finding 2 of round 1 (`GRADE/872/probes/probe-8.test.ts`;
  `m19-third-fact.log`; 09:39; on the branch).** Each entry of the interactive table carries the keys bound to the
  command. In a fresh editor `undo` is bound to `u` and `SPC x u` in the table and in its candidate. After
  `(key-bind "C-z" "(undo)" "normal")` at the prompt (it answers `ok`): the generation and the count of the names of
  the session are the same (153 and 3); the table holds `u`, `SPC x u` and `C-z`; after a refresh the candidate still
  holds `u` and `SPC x u` alone; after a module load and a refresh it holds `C-z` too. So the list of `M-x` shows
  the old keys of a command bound at the prompt until the cache is built again: on main too, and not keyed on here.
  No cheap fact of the keys answers: `key-bindings` builds the whole list of the bindings at each call.
- **M-20 — the rebase on main `a54732f89`, after round 1 and before the chain of the end (09:44 to 09:50).** Main moved
  from `dcf100e97` to `a54732f89` under the piece (the piece 1 of #523: seventeen files). The delta shares with the
  piece the two sources of the manuals and the two built files, and two files of tests (`command-docstrings-429`,
  `description-rules-447`): no file under `src/` of the piece. The chain of the end is the full one in any case (the
  piece changes `src/`), so it runs on the rebased head and no lighter set is needed. The branch was rebased at
  `3f4ed39eb` (eleven commits; `git status --short` clean of tracked changes first): a conflict in the two BUILT files
  alone (`tmax.info`, `tlisp.info`), resolved by building them again from the merged sources with `makeinfo
  --no-split` — a fresh build at the head equals the committed files (`cmp`); the two sources merged by git, and the
  diff of the manuals against the new main is that of the piece alone (`tlisp.texinfo` 14 lines, `tmax.texinfo` 6).
  The delta of the piece against the new main is that before the rebase: 17 files, +1096 −106. **The shas before and
  after the rebase** (the sections above name the shas before; the subjects are the same): `1d01c17f4` → `aaa4e27fc`;
  `c6b6efed3` → `a7c9d64d8`; `ffe3f1bdd` → `590dea442`; `af045c056` → `e3b8043fd`; `ed35bc1f6` → `31589cfcf`;
  `3c9fd4d69` → `13a86fc2c`; `d7a82f8ac` → `43d3aa9e3` (the head of round 1); `38b57cbe5` → `2968c6a1a`;
  `0aef42d78` → `d0618067c`; `da678380c` → `58be737b2`; `3f4ed39eb` → `8d2ec5531`. On the rebased head `8d2ec5531`
  (`rebased-8d2ec5531.log`, `rebased-8d2ec5531-client.log`; 09:46 to 09:48): thirteen files of rows alone, all green —
  the rows of the piece 19 pass, `repl-completion-839` 18, `mx-completion-cache` 4, `mx-interactive-only` 6,
  `ts-commands-839` 19, `command-docstrings-429` 23, `description-rules-447` 15, `tlisp-repl-393` 25,
  `editor-api-registry` 12, `special-forms-428` 19, `symbols-436` 26, `eval-435` 20, `list-library-438` 34 — and
  the three of the real client green (the file of the piece 2 pass, `repl-completion-client-839` 10 pass,
  `comint-prompt-client-908` 11 pass); the three typechecks exit 0, 0, 0 (`typecheck-rebased-8d2ec5531.log`). **The
  rows seen red on a copy of the NEW main** (`red-on-new-main-process.log`, `red-on-new-main-client.log`;
  `count-red-on-new-main-*.log`): on a disposable copy of `a54732f89` the same 21 rows give 4 pass, 15 fail and 1
  pass, 1 fail, each red by the reason it had on `dcf100e97` (M-13).

## Round 1 — 2026-12-28

- **Head:** `d7a82f8ac`, `docs(specs): the record — M-18: the candidates of a fresh editor are the same 330 names by digest on a copy of main and on the branch; …`. **Grader:** glm-5.4[1m] (headless; 09:31 to 09:37).
- **Verdict:** C-1 to C-9 and C-12 MET; C-10 DEFERRED (the walk of the mutants); C-11 DEFERRED (the suite by name; its three typechecks measured at exit 0). Four findings, MINOR (F-1 to F-4). `GRADE: 9/10` — the bar, at round 1; the loop stops at the first 9.
- **Coach:** none (a round at the bar).
- **Classes:** (1) a clause of a criterion without a row for one of its causes (F-1); (2) a sentence wider than its measure, in three papers — the list of the facts a candidate is built from was short by one (F-2); (3) a title that claims more than its assertion shows (F-3); (4) a number under its own measures, a sentence without a verb, a comment of a reader left behind (F-4).
- **Fix:** by class. F-1: the two rows read warm again after the build. F-2: measured (M-19), named under "Out of this piece" of the spec, the three sentences narrowed (the comment of the module, the Goal of the spec, the Decision of the ADR) and the lesson says its list was short by one and how it was found. F-3: the clause is out of the title. F-4: the numbers of the record in the ADR; the verb; the comment of the helpers of the benchmarks. The commits: `38b57cbe5` (`fix(mx): at the bar of round 1 — …`), `0aef42d78` (`docs(specs): SPEC-872 — the Goal says what a definition can change …`), `da678380c` (`docs: the ADR and the lesson narrowed to what they measured …`). On the tree after the fixes: the rows of the piece 19 pass, `command-docstrings-429` 23 pass, `description-rules-447` 15 pass, `repl-completion-839` 18 pass, `mx-completion-cache` 4 pass (`round-1-bar.log`, 09:40 to 09:41; the tree at the start held the changes before their commits); the three typechecks exit 0, 0, 0 (`typecheck-round-1-bar.log`).
- **Tokens (bytes / 4):** prompt 12967, spec 3410, verdict 1210 (4,842 bytes), coach 0.
- **After the rebase (M-20) the shas of this section read:** the head of the round `43d3aa9e3`; the commits of its fixes `2968c6a1a`, `d0618067c`, `58be737b2`. The subjects are the same.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec (C-9, C-10 and C-11) are judged from these lines. The piece was REBASED once
after round 1, before the chain of the end (M-20): main went from `dcf100e97` to `a54732f89`. The head the chain of
the end read is `2c6e56822`; the head that lands is the one this Evidence is committed on, and its code and its rows
are those of `2c6e56822` (`git diff --stat 2c6e56822..HEAD` names the spec and its record alone). Main did not move
again (read before the push: `origin/main` at `a54732f89`). The chain is `c1` (`GRADE/872/landing/c1-chain.log`,
`c1-chain.log.part`): ONE take of the lock, held from 11:03 to 12:15 on 2026-12-28 (the leader ran 1 h 11 min; the
load of one minute 12.13 at the start, 10.48 to 11.35 in the cost).

- **Rows seen red on a tree of main (C-9):** M-13 — the two files of rows on a disposable copy of `dcf100e97` made
  by `git archive`: 21 rows, 5 pass, 16 fail, each red read as the defect's by its reason (`count-red-on-main-*.log`);
  the five passes pin what main did and say so in their titles. After the rebase the same rows ran on a disposable
  copy of `a54732f89`: the same 4 pass, 15 fail and 1 pass, 1 fail, by the same reasons (M-20;
  `red-on-new-main-*.log`). The row of `command-docstrings-429` changed by the piece asserts now what it denied on
  main (M-15).
- **Mutations (C-10):** 13 of 13 killed. The walk under the lock (`logs/walk-c1.log`, 11:03 to 11:06, on
  `2c6e56822`; the logs by mutant `logs/walk-c1-<id>.log`): the control GREEN (the rows of the piece 19 pass, the
  real client 2 pass); twelve mutants KILLED by the rows — X1 (10 rows red in the process and the row of the real
  client: the defect as the issue tells it), X2, X4, X5, X6 (the key of the cache), E1, E2, E3 (the fourth key of an
  entry), E4 (the declaration ignored: 8 rows and 2 rows of `mx-interactive-only`), D1, D2, D3 (the papers) — and
  ONE FAULT: X3, whose text in the list broke the syntax of the module, so the walker refused it before its run (a
  fault of the list, not of the code; the walker wrote a log of one line for it). Its text corrected, X3 was walked
  alone outside the lock (`logs/walk-x3-again.log`, 12:29 to 12:30): the control GREEN, X3 KILLED (14 pass, 5 fail).
  No survivor. The tree held no tracked change before and after each walk.
- **The two files of rows under the lock:** alone, three times, whole (`logs/c1-under-lock-rows-1.log` to `-3.log`,
  11:06 to 11:07): 3 of 3 GREEN — 19 pass and 2 pass each time.
- **Full unit suite (C-11):** 11,111 pass, 10 skip, 36 fail, 11,158 rows across 546 files, on `2c6e56822` (11:07 to
  12:05, 3,467 s; a private temp folder of 58 bytes; `landing/c1-chain-suite.log`). By name against the baseline of
  main `f87d1ea52` (`landing/c1-compare.log`): **20 AS ON MAIN, 16 NEW, 12 GONE.** No row of the piece, and no row
  of the three readers the piece changed, is red in the suite; the two files of the piece ran in it with no failure
  named. The 16 new: 15 are rows of the real client and of time under a load of 12 to 40, and each ran ALONE on the
  tree of the baseline by the compare (green alone on `f87d1ea52`: red only with its file); the sixteenth
  (`#208 … a filter that throws … (attempt 2)`) is the second attempt of the row with a registered retry (ADR-0269),
  whose name the compare could not match; its file alone is 5 pass on a disposable copy of `a54732f89`
  (`logs/alone-on-main-process-ops.log`). **The nine files that hold the sixteen, each whole and alone on the
  branch** (`landing/b1-alone-on-branch.log`, 12:17 to 12:29; the load of one minute 4 to 14): 9 of 9 GREEN —
  `comint-prompt-client-908` 11 pass, `completion-at-point-client-807` 13, `definition-source-426-real` 2,
  `hscroll-497-client` 24, `preview-of-a-list-690` 13, `process-ops` 5, `repl-completion-client-839` 10,
  `scratch-buffer-805` 8, `tlisp-reference-469` 30. So none of the sixteen is a fault of the piece: each is red in
  the suite under its load and green alone on both trees. Two of the 36 reds ended by a time-out of Bun (300 s and
  180 s). A first try of that run wrote a log of one line and ran nothing: a one-line patch had broken the quoting of
  the script; the script was mended and the log removed by its literal name.
- **Sweep:** 73 passed, 1 failed in 430 s (`landing/c1-chain-sweep.log`, 12:05 to 12:12, under the lock, on
  `2c6e56822`): `eval-47-tabs-viewport-misc.yaml`, by its step "when run inside the tmax repo the github remote
  resolves" — `has-remote` NOT found in eval result. It is the name the sweep of main fails (the records of #839,
  piece 2 and piece 3): as on main.
- **Typechecks:** src, test, whole: exit 0, 0, 0 under the lock on `2c6e56822` (`logs/typecheck-c1-chain.log`, 12:12
  to 12:13); and exit 0, 0, 0 on the rebased head before the chain (`logs/typecheck-rebased-8d2ec5531.log`).
- **The cost of the key:** under the lock (`logs/c1-under-lock-cost.log`, 11:07): fifty refreshes read WARM on the
  command path of the editor, five runs 13.94 to 37.91 ms (the floor of the `minibuffer` benchmark is 100 ms);
  `session-defined-names` 0.271 ms a call at four names; a refresh read warm through the interpreter 0.92 ms (a
  mean of twenty with its first calls). Its line of a build is VOID by the fault of the probe (its witness read the
  generation after the module was loaded: "0 builds"). The probe corrected, outside the lock (`logs/cost-2.log`,
  12:30; the load of one minute 11.35): a refresh that BUILDS on the command path 18.80 to 48.70 ms (the least of
  eleven 18.80); fifty read warm 11.13 to 25.63 ms (the least 11.13); `session-defined-names` 0.115 ms; a warm
  refresh 0.194 ms. On main, fifty read warm took 1.79 to 12.91 ms under the same kind of load (M-12), and the
  build is the same work as before (about 8 ms for the table alone, M-8).
- **A run this piece does not make:** none.
- **Landing:** the branch was pushed to main WITHOUT force at 12:32 on 2026-12-28 (`issue-872:main`: `a54732f89..a218ac624`,
  thirteen commits), and `origin/main` was read at `a218ac624` — the head this Evidence was committed on. `bun
  scripts/git-hooks/check-content.ts --from origin/main --to HEAD` answered exit 0 at 12:32:25, just before the
  push; no subject of the branch begins with a closing keyword. Grade 9 at round 1. The comment on the issue is
  written from this record (`GRADE/872/comment-872.md`): https://github.com/mekkamagnus/tmax/issues/872#issuecomment-8139184862
  — one comment, and the issue CLOSED at 12:33. **The clean of the tab** (each operand a literal, read before it
  went; `GRADE/872/clean-commands.txt` names the 88 commands): the 84 private trios of the runners, the two long
  temp folders, the two folders of the sweep, the clone of the compare (`/tmp/a872chain`), the list of the private
  folders, and two files the playbook `markdown.yaml` of the sweep had left in the worktree (`test-markdown-full.tex`,
  `daily/2026-12-28.md`); nothing of the tab is left under `/tmp`, and no process of it runs. The papers are
  outside the worktree: `tmax-lead-captures/grading-scripts-of-wt-872-2026-12-28/`. The binary of the user was not
  rebuilt, and the tab is not closed: both are the lead's.
