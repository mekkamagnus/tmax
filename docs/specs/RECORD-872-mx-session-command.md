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
| — | — | — | — | No round yet. | — |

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
- **M-13 — the rows seen red on a tree of main.** Not yet: written when the rows exist, before the fix.

## Evidence (written once, at the end)

None yet: written at the end.
