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
| F-1 | 1 | C-6 | HIGH | The second read of the table takes the family from the root alone (`src/core/process-tree.ts`, the second read, with `familyOf`). By then the shell is gone and its children have pid 1 as parent, so a spawner that outlived the shell and began another child during the grace keeps that child. The fake row of the second read keeps the root as the parent of the family, a shape the default shell does not give | open |
| F-2 | 1 | C-6 | MEDIUM | No row on real processes produces "begins its sleep again": the two comments of the rows say the `sleep` does not inherit the ignore and is begun again, and M-14 says the child of a subshell and of `/bin/sh -c` ignores the signals. The `sh` row of the real processes asserts its first tree and the end's `left` only: a `sleep` with another pid, at ppid 1, passes it | open |
| F-3 | 1 | C-8 | MEDIUM | The entry `shell-kill` says "One process can be left": the code can leave more (a child begun during the grace by a job whose shell died; every member whose look cannot be made; the whole family when the table cannot be read, and `shell-kill` gives `nil` then as for a full end) | open |
| F-4 | 1 | C-7 | LOW | The title of the first row of C-7 says "asks nothing of the manager"; its assertion is two calls of `kill` of the manager, and no signal is counted | open |
| F-5 | 1 | C-6 | LOW | The title of a row says "a member gone between the look and the signal"; the row gives a look that says `gone` only. The catch of `send` is pinned by no row | open |
| F-6 | 1 | C-2 | LOW | The end says what is left, and nothing under `src` reads `left`, `unverified`, `familyUnknown` or `rootLeft`: when a tree is left, the user gets `nil` and no word in `*Messages*` | open |
| F-7 | 1 | C-1, C-5 | LOW | The two reads of the table and the looks run `spawnSync` on the awaited half: on the daemon every client waits for that time. Q-4 names the synchronous evaluator only | open |
| F-8 | 1 | C-7 | LOW | A shell that left by itself has `alive` false and no `ending`: `shell-kill` gives `nil` at once and signals nothing, and the jobs it left are ended by nothing. The entry of the reference does not tell the two apart | open |
| F-9 | 1 | C-8 | LOW | The text of the spec under "Out of this piece" says the first red row of the inventory of CHORE-44 is about six `markdown-edit-src-*` names; the log shows that row is the public surface of `Editor` (ten names), and the second row has the six names of the markdown commands | open |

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

| M-14 | Does a process started by a shell that ignores a signal (`trap '' SIGNAL`) ignore it too | `bun scripts/run-bounded.ts -- bun GRADE/498/measure/measure-inherit.ts` (`measure-inherit.log`), the signal to the CHILD alone | `zsh -f -c` (a script): the `sleep` does not inherit: it ended on `SIGHUP`, and the shell ended after it. `zsh -f -c` (a subshell `(trap '' …; sleep 311)`): the child ignores `SIGHUP`, `SIGTERM` and `SIGINT`. `/bin/sh -c` and `/bin/bash -c`: the `sleep` inherits the ignore. So a loop that ignores the signals and begins its `sleep` again begins another each time one ends |
| M-15 | A tree was left by the first green run of the rows | `ps -axo …` after `GRADE/498/green-1-shell-kill.log`; the row "C-2" | A `sleep 302` (pid 49624, ppid 1, started 16:15:31) was left: the row's tree was gone at its look, and a `sleep` begun again by the loop was not. The mechanism is read from the order of the code of that run, not observed: `SIGKILL` was given the deepest first, so the `sleep` ended and the loop was alive until the signal that followed. The order of `SIGKILL` was made the other way round (the spawner first) and a second read of the table was added; the `sleep` was ended by its pid after its start time was read. M-14 says why the `sleep` ended on the polite signal at all |
| M-16 | `ps` for a pid that is gone, for an error, and in another locale | `ps -o pid=,lstart= -p <pid>` on three pids and with `LC_ALL=fr_FR.UTF-8` | A pid that is gone: exit 1, not a word on either stream. A bad keyword: exit 1 with a word on a stream. `fr_FR.UTF-8` writes `Sam 19 déc. 16:01:30 2026`, `C` writes `Sat Dec 19 16:01:30 2026`: the readers of `ps` ask with `LC_ALL=C` |

## Seen red on the code of main (before the fix)

`GRADE/498/red-1-shell-kill.log`: `TMAX_SOCKET=<private> TMPDIR=<private> HOME=<private> SHELL=/bin/zsh bun scripts/run-bounded.ts -- bun test test/unit/shell-kill-498.test.ts` on main `908b33a7` (the code of `src` untouched): 1 pass, 7 fail. Red: C-1 (the shell and its job are the same processes after the call), C-2 (three processes left), C-3 and C-4 (`timed out waiting for the tree of <pid> to be gone`, 5 s), C-5 (two processes left after `shell-kill` through `eval`), C-7 second row (the tree is alive after the awaited call). Green on main: C-7 first row (an id that is not that of a terminal), which pins a behaviour the piece does not change. The net of the file ended the 11 processes the rows left (16 entries in its list: a row writes its shell down twice; the net fails the file on any, and that failure is the eighth). After the run `ps` showed no `sleep 30x`, no `/bin/zsh` of the rows and no `src/server/server.ts`. `test/unit/process-tree-498.test.ts` is a file of a new module: on main it does not load; its rows are seen to fail by the mutation run.

| M-17 (round 1) | In an interactive `zsh` in a PTY: what `SIGHUP` does to the `sleep` of a job when the SLEEP alone gets it, and what becomes of the job when the SHELL alone gets it | `bun scripts/run-bounded.ts -- bun GRADE/498/measure/measure-job.ts` (`measure-job.log`) | A zsh subshell whose loop ignores the signals (`trap ''`): its `sleep` ignores `SIGHUP` too (alive 400 ms later). An `sh` loop that HANDLES them (`trap "true" …`): its `sleep` ENDED on `SIGHUP` and the loop began another (pid 63891, then 63898). An `sh` loop that ignores them: its `sleep` ignores. In all three, `SIGHUP` to the shell ends the shell and leaves the job alive with pid 1 as parent. So M-14's first case (a `zsh` SCRIPT) does not hold for a subshell of an interactive `zsh`, and the comments of the rows that said so were wrong (F-2). The first run of the script named two cases not measured (its marker matched the row of `sh -c` too, and a handle let go closed its PTY): `measure-job.first-run-two-cases-not-measured.txt`; its four processes were ended by their pids |

## Round 1 — 2026-12-19

- **Head:** `076deb33`, `docs(specs): #498 — out of this piece: two rows of the frozen inventory of CHORE-44, red on main by the diff`. **Grader:** glm-5.4[1m] (a separate headless read-only session, 17:24 to 17:30).
- **Verdict:** C-1 MET; C-2 MET (finding 6, LOW); C-3 MET; C-4 MET; C-5 MET (finding 7, LOW); C-6 NOT MET (findings 1, 2); C-7 MET (findings 4, 8, LOW); C-8 NOT MET (findings 3, 9); C-9 DEFERRED. `GRADE: 6/10`. The whole answer is `GRADE/498/round-1/grade.md`.
- **Coach:** pending (below the bar); its lines are the fix that follows.
- **Classes:** the second read of the table looks under the root alone (F-1); the comments and the rows of the real processes say and prove another thing than the measure (F-2, F-5); a text says less than the code (F-3, F-8); a title says another thing than its assertion (F-4); what is left is said to nobody (F-6); a cost not written (F-7); a text of the spec read from the wrong rows of a log (F-9).
- **Fix:** pending.
- **Tokens (bytes / 4):** prompt 9744, spec 2516, verdict 1740, coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
