# SPEC-498 — shell-kill ends the program of its terminal, and an editor that stops ends its terminals (#498)

Status: in grading, branch `issue-498`

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-498-shell-kill-ends-its-program.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

`shell-kill` ends what the terminal started. After the call on the evaluator of every door of the
editor (keys, M-x, `eval` of the daemon) `shell-alive-p` gives `nil` and no process of the tree of
the shell is the same process: neither the shell nor what it started. An interactive shell
ignores `SIGTERM`, so the end is the signal of a terminal that goes away, then a wait, then
`SIGKILL`, which no program can ignore. A process is signalled only while its pid still has the
start time read for it. An editor that stops (`Editor.stop()`, which the `dispose()` of the test
fixture calls) ends the terminals it started. The entries of the reference say what the code
does.

## Decisions of the user

- 2026-12-16: "The examples of the manual stay, and their entries say that the shell is not ended on this head. The defect is fixed here, in the editor." (the issue #498, section "Decided by the user").
- 2026-12-17: "Recommended options at once" (the rule of the user on questions): the points marked *asks* below were put to the user with their recommended options, and the work went on at once on those options.
- 2026-12-17: "Three, lead starts next" (the rule of the queue): the lead started this tab.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `shell-kill` on the asynchronous evaluator ends the program of the terminal: the call gives `nil`; after it `shell-alive-p` gives `nil`, and the shell and every process it started are gone (each is looked up by pid and start time) | `test/unit/shell-kill-498.test.ts`: rows "C-1" |
| C-2 | A program that ignores the polite signal is ended all the same: `SIGKILL` goes to what is still the same process after the wait, and it is gone | same file: rows "C-2" |
| C-3 | On the synchronous evaluator the call gives `nil` at once and `shell-alive-p` gives `nil`; the same end is started, and the tree is gone within a written bound | same file: rows "C-3" |
| C-4 | `Editor.stop()` ends the terminals of the editor: after the `dispose()` of the fixture the shell and every process it started are gone within a written bound | same file: rows "C-4" |
| C-5 | In a real daemon, a child process reached through a private socket, with a real `zsh`: `shell-kill` through `eval` leaves no process of the tree; the `shutdown` of the daemon leaves none either | same file: rows "C-5" |
| C-6 | A signal goes only to a process named by pid and start time: one whose pid has another start time gets none; a look that cannot be made sends none to it; a process started during the grace is named by a second read of the table and ended; `SIGKILL` goes to the shell first and then to the spawner before what it spawned; signal 0 is passed as a number | `test/unit/process-tree-498.test.ts`: rows "C-6" (the table, the clock, the signals and the sleep are given) |
| C-7 | `shell-kill` for an id that is not that of a terminal, or of a terminal that was ended, gives `nil` and sends nothing | same file: rows "C-7" |
| C-8 | The entries `shell-kill` and `shell-alive-p` of the reference and the sentence that names the defect say what the code does; the examples stay | `test/unit/tlisp-reference-469.test.ts` green; `rg -n "not ended\|#498" docs/tmax/tlisp.texinfo` read in the record |
| C-9 | The regression rows were seen red on the code of main `908b33a7`; the typechecks pass; the mutation run, the full unit suite and the sweep were run once under the lock and compared with `origin/main` by name `(record)` | the record file, judged once at the end |

Every criterion has one ID that no round changes.

## The change (what the code does after the piece)

1. `src/core/process-tree.ts` (new): `endProcessTree`. One read of the whole table of processes
   names the family of the shell (every descendant, by pid and start time). The polite signal goes
   to the family, the deepest first, then to the shell. A wait follows (the grace). The table is
   read once more, for what was started meanwhile. `SIGKILL` goes to the shell first, then to the
   family from the top down (the spawner before what it spawned, so that nothing more is born),
   each after a look of its start time. The end waits until the tree is gone or a second bound
   passes, and says what is left. The limit, written in the module and in the reference: a process
   born after that second read, whose parent ended after it, is not named.
2. `src/core/terminal-manager.ts`: `kill` starts that end and returns its promise; `destroy` and
   `destroyAll` use it.
3. `src/editor/api/shell-ops.ts`: `shell-kill` has an asynchronous half that awaits the end
   (through `defineAsyncBuiltin`, `src/editor/editor.ts`); its synchronous half starts the end and
   gives `nil`.
4. `src/editor/editor.ts`: `stop()` ends the terminals of the editor (`destroyAll()`).
5. `docs/tmax/tlisp.texinfo`: the two entries and the sentence beside them.

Nothing outside the paths the measure named changes. The daemon's `shutdown()` does not change
(Q-2).

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| Callers of `TerminalManager.destroyAll` under `src`, on main `908b33a7` | 0 | `rg -n "destroyAll" src`: two definitions (`comint-ops.ts:163`, `terminal-manager.ts:172`), no call |
| Callers of `Editor.stop()` under `src`, on main `908b33a7` | 0 | `rg -n "\.stop\(\)" src --glob '*.ts'`: two calls, neither on an editor (`repl.ts:142`, `steep/assam.ts:41`) |
| The name `dispose` under `src` | 0 | `rg -c "dispose" src`: no match. The `dispose()` is that of the test fixture (`test/helpers/editor-fixture.ts:250`), and it calls `editor.stop()` |
| Callers of `TerminalManager.kill` | 1 | `rg -n "terminalManager\.(kill\|destroy\|destroyAll)" src`: `shell-ops.ts:97` |
| The doors that evaluate `shell-kill` | 2 evaluators | asynchronous: the `eval` of the daemon (`src/server/rpc/handlers/editing.ts:213`), the keys and M-x (`Editor.executeCommandAsync`, `editor.ts:2639`); synchronous: `interpreter.execute` (tests, callbacks) |
| The sentences of the reference that name the defect | 2 | `rg -n "#498" docs/tmax/tlisp.texinfo`: lines 7188–7190 (the entry `shell`) and lines 7295–7299 (the entry `shell-kill`); the entry `shell-alive-p` (7219–7223) says the name "says whether the terminal was ended, not whether its program is gone" |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** Which is the polite signal, before the wait and `SIGKILL`. Measured
  (`GRADE/498/measure/measure-signals.log`): `SIGHUP` ends an interactive `zsh`, `bash` and `sh`
  in 5 to 12 ms and the job of the shell with them; `SIGTERM` is ignored by all three (alive
  2 s later); it is what the end of a daemon does to its shells today. (a) `SIGHUP`, the signal
  of a terminal that goes away; (b) `SIGTERM`, as on main, which every interactive shell
  ignores, so each end waits the whole grace and the shell is killed hard; (c) both `SIGHUP` and
  `SIGTERM`, then `SIGKILL`. Recommended: (a). State: open.
- **Q-2 (asks)** The end of a daemon. Measured (`GRADE/498/measure/measure-daemon.log`): the
  exit of the daemon ends every process of its shells (4 of 4), by the hangup of the pty; its
  `shutdown()` calls neither `Editor.stop()` nor `destroyAll()`. A program made to survive the
  hangup of its terminal survives it. (a) `shutdown()` does not change: the end of the daemon
  keeps doing what it does today; (b) `shutdown()` ends the terminals of its editor and waits
  for them before it exits, so such a program is ended too (in the tests of the daemon, which
  share one editor between servers, `stop()` would stop an editor that is used again).
  Recommended: (a). State: open.
- **Q-3** The grace before `SIGKILL` is 1000 ms (the sweep gives 3000), and the end waits at
  most 2000 ms after `SIGKILL`. Recommended: leave. State: open.
- **Q-4** On the synchronous evaluator the call returns at once and the end follows: the family
  is read from the table first (40 ms on this machine), then the signals go. A synchronous call
  cannot wait for the end (Bun reaps its children only while the event loop runs).
  Recommended: leave. State: open.

## Out of this piece

- The frozen inventory of CHORE-44 lacks six commands: `test/unit/chore44-baseline-inventory.test.ts`
  has two rows red ("Editor public method surface matches the frozen Step 0 set": six
  `markdown-edit-src-*` names; "Markdown public command inventory matches": the same). The piece
  touches neither that file, nor `.chore44-baseline/`, nor the markdown commands (`git diff
  --quiet 908b33a7..HEAD` on the three: empty), so the rows read main as it is; the file was not
  run on a tree of main (`GRADE/498/logs/quick-neighbours-1.log`).
- `ComintManager.kill` sends `SIGTERM` alone (`src/editor/api/comint-ops.ts:113`) and sets
  `alive` to false at once, and `ComintManager.destroyAll` (`:163`) is called by nothing under
  `src`: the same defect for the programs of comint.
- `shell-exit` (`src/tlisp/core/commands/shell.tlisp:23`) leaves terminal mode and keeps the
  shell: a terminal left that way is ended only by `shell-kill` or by the end of the editor
  (intended by its text; written so that the reader knows).

## Where the rest is

- The record of the run: `RECORD-498-shell-kill-ends-its-program.md`.
- The order of the tab: `SHELL498-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/498/` (not committed).
