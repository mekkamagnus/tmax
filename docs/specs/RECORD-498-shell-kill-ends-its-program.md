# RECORD-498 — the record of the run of shell-kill ends the program of its terminal (#498)

The history of the rounds of `SPEC-498-shell-kill-ends-its-program.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|

## Measured before round 1

All on main `908b33a7` (the head the branch starts from), macOS, Bun 1.4.5, `/bin/zsh`, on
2026-12-19 between 15:10 and 15:21. The scripts and their logs are `GRADE/498/measure/`. Every
call of tmax had its private `TMAX_SOCKET`, `TMPDIR` and `HOME` (55 bytes of socket path) and
`SHELL=/bin/zsh`; every process the runs started was ended by the run, by pid and start time.

| # | What was measured | By what command | What was observed |
|---|---|---|---|
| M-1 | What lives after `shell-kill`, in an editor built as the fixture builds one | `TMAX_SOCKET=<private> TMPDIR=<private> HOME=<private> SHELL=/bin/zsh bun scripts/run-bounded.ts -- bun GRADE/498/measure/measure-in-process.ts` (`measure-in-process.log`) | `shell-alive-p` gives `false` right after the call; 1.5 s later the `zsh` (pid 87572) and the `sleep 311` it started (pid 87624) are the same processes. `instance.alive` of the manager is `false`. `(shell-list)` still names the terminal |
| M-2 | What lives after the `dispose()` of the fixture (it calls `editor.stop()`), same script | same log | 1.5 s after it the `zsh` (pid 87765) and its `sleep 312` (pid 87911) are the same processes; `(shell-list)` names both terminals |
| M-3 | The door of the editor: is there a `dispose()` on an `Editor` | same script; `bash GRADE/498/measure/census.sh` (`census.log`) | `typeof editor.dispose` is `undefined`; `typeof editor.stop` is `function`. `Editor.stop()` (`src/editor/editor.ts:4042`) ends two timers and is called by nothing under `src` (two calls of `.stop()` under `src`, neither on an editor) |
| M-4 | Who calls `TerminalManager.destroyAll` under `src` | `census.sh` | No call: two definitions only (`src/core/terminal-manager.ts:172`, `src/editor/api/comint-ops.ts:163`) |
| M-5 | An interactive `zsh` after `SIGTERM` | same script, part C | Ten looks, one every 200 ms: alive at each (`stat Ss+`); ended by `SIGKILL` |
| M-6 | What lives after `shell-kill` in a REAL daemon reached through `bin/tmax -e` | `bun scripts/run-bounded.ts -- bun GRADE/498/measure/measure-daemon.ts` (`measure-daemon.log`) | The daemon is pid 98052, its shell pid 98201 (`/bin/zsh`, a child of the daemon) with a job `sleep 321` (pid 98333). After the call `shell-alive-p` gives `false`; 1.5 s later the two processes are the same: 2 of 2 |
| M-7 | What lives after `tmax --stop` (the exit of the daemon) | same log | A second shell (pid 98823, with `sleep 322`, pid 99008). After the stop the daemon is gone, and of the 4 processes of the two trees 0 is the same process 1.5 s later |
| M-8 | Does the `shutdown()` of the daemon call `Editor.stop()` or `destroyAll()` | `census.log` | Neither; it ends with `process.exit(0)` (`src/server/server.ts:2401`) |
| M-9 | What each signal does to a shell in a PTY of `src/core/pty.ts` | `bun scripts/run-bounded.ts -- bun GRADE/498/measure/measure-signals.ts` (`measure-signals.log`) | `SIGHUP`: interactive `/bin/zsh`, `/bin/bash` and `/bin/sh` gone after 5, 12 and 5 ms, and the job of the shell (`sleep 401 &`) gone with it; `/bin/zsh -f -c 'sleep 400'` gone after 6 ms. `SIGTERM`: the three interactive shells ALIVE 2 s after the signal (no exit callback), `zsh -f -c` gone after 6 ms, `sleep 400` gone after 6 ms. `SIGINT`: interactive `zsh` alive 2 s later. 0 process of the run left in the table at the end |
| M-10 | Which evaluator each door uses | `census.log` | The `eval` of the daemon uses `interpreter.executeAsync` (`src/server/rpc/handlers/editing.ts:213`), as do the keys and M-x (`Editor.executeCommandAsync`, `editor.ts:2639`); `interpreter.execute` is the tests and the callbacks |
| M-11 | How a builtin gets an awaited half | read in the code | `defineAsyncBuiltin(name, fn, asyncFn)` (`src/tlisp/interpreter.ts:477`) sets `asyncValue`, which the asynchronous evaluator calls (`src/tlisp/evaluator.ts:2208`); the editor registers the map of its primitives with `defineBuiltin` alone (`src/editor/editor.ts:707`). One precedent of a builtin with two halves: `src/server/server.ts:1650` |
| M-12 | The cost of the reads of `ps` | `/usr/bin/time -p ps …`, three and two runs | The whole table (`ps -axo pid=,ppid=,lstart=`, 747 rows): 0.04 s, three times; one pid (`ps -o pid=,lstart= -p <pid>`): 0.00 s, twice |
| M-13 | That the first run of the measure of the daemon named a wrong tree | `measure-daemon.run1-log-with-a-wrong-tree.txt` | The script took every `zsh` under the daemon for the shell B, so the tree shown under B was that of A. The script was corrected to name each shell by its own pid; the log of the second run is `measure-daemon.log`. Not a measure: kept as the record of a correction |

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
