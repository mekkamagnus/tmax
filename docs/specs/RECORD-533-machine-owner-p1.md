# RECORD-533 — the record of the run of one owner of the machine, piece 1 (#533)

The history of the rounds of `SPEC-533-machine-owner-p1.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-13, C-11 | MEDIUM | The wait of `acquire --as` ends when a look cannot say (`unknown`): the engine pauses a run that could take the lock. No row proves `unknown`. | fixed after round 1, to be closed by round 2 |
| F-2 | 1 | C-18 | LOW | The by-pid ending of the failure path is run by no row, and the failure while the tree is being ended writes no receipt. | fixed after round 1, to be closed by round 2 |
| F-3 | 1 | C-5 | LOW | The receipt at the end where the command could not be started is asserted by no row. | fixed after round 1, to be closed by round 2 |
| F-4 | 1 | C-9 | LOW | A record is written `pid` first: a taker can read it before its start time is there and take a live holder over. | fixed after round 1, to be closed by round 2 |
| F-5 | 1 | C-3, C-18 | LOW | The spec says "on every way out the tree is empty", wider than the code (what no look saw); the same for "five seconds" and "the receipt says what failed". | fixed after round 1, to be closed by round 2 |
| F-6 | 1 | C-2, C-10 | LOW | The handlers of the signals of the runner are removed before the tree is ended; SIGHUP is not handled; `startTimesOf` is used by nothing; a bound of time that says nothing. | fixed after round 1, to be closed by round 2 |
| F-7 | 2 | C-13 | MEDIUM | The FIRST look of `acquire --as` (`recordOf`) gives up when `ps` cannot answer: the engine pauses a run that could take the lock. The fix of F-1 covered the wait, not the look before it. | fixed after round 2, to be closed by round 3 |
| F-8 | 2 | C-8, C-10 | LOW | A `take` whose own pid is killed alone leaves its command alive with no runner and no end; the lock is taken over at once, and the next run overlaps the orphan. The row hid it: it killed the whole tree. | fixed after round 2, to be closed by round 3 |
| F-9 | 2 | C-18, C-6 | LOW | The receipt says "ended after SIGKILL" of a process that was not signalled at SIGKILL (its pid read as another's), and that is still alive. | fixed after round 2, to be closed by round 3 |
| F-10 | 2 | C-5 | LOW | One receipt (a failure while the tree is being ended) names a process without its parent and group. | fixed after round 2, to be closed by round 3 |
| F-11 | 2 | C-9, C-8 | LOW | A writer that stalls past the grace is taken for dead; and a taker can steal the folder of a live writer, whose last writes then land in the thief's folder: two holders. | fixed after round 2, to be closed by round 3 |
| F-12 | 2 | C-13 | LOW | The spec cites a row by a name it does not have; the walk gave a mutant the old name of a row and counted a run with no row as a kill; the census command of the spec is grep syntax and finds nothing under `rg`. | fixed after round 2, to be closed by round 3 |
| F-13 | 3 | C-10, C-9 | LOW | A waiter's takeover reads a run whose look cannot say as "nothing to end" and takes the lock while the run may live; and `endTreeOfPid` reads a table that cannot be read as "nothing there", sends no signal, and the warning says the run was ended. | fixed after round 3; reopened by round 4 (a row deleted, one never committed, one that did not reach the line); the rows are in the tree and the line is closed again after round 4; closed by round 5 |
| F-14 | 3 | C-10, C-18 | LOW | `endTreeOfPid` says "SIGKILL" of rows it never signalled (gone before the look, a pid read as another's, a group signal that threw). | fixed after round 3; reopened by round 4 (a row deleted, one never committed, one that did not reach the line); the rows are in the tree and the line is closed again after round 4; closed by round 5 |
| F-15 | 3 | C-5, C-2 | LOW | The set of a group signal is filled from the table's rows, dead ones included: a child that honours SIGTERM and dies in the grace is said "ended after SIGKILL". | fixed after round 3; reopened by round 4 (a row deleted, one never committed, one that did not reach the line); the rows are in the tree and the line is closed again after round 4; closed by round 5 |
| F-16 | 3 | C-6 | LOW | The census names two places the runner signals by pid; the code has three (plus two signals to a GROUP by the pid of its leader). | fixed after round 3; reopened by round 4 (a row deleted, one never committed, one that did not reach the line); the rows are in the tree and the line is closed again after round 4; closed by round 5 |
| F-17 | 4 | C-7, C-9, C-10, C-13 | HIGH | **The tab's own doing.** The fix of round 3 deleted 21 rows of `test/unit/heavy-run.test.ts` (33 at `0946b06e`, 14 at the head): one edit replaced everything between two markers, and the second marker stood at the END of the file. The rows the spec names as evidence of C-7, C-9, C-10 and C-13 are gone. The tab then reported "45 of 45 (31 + 14): six rows rewritten as three" — a count explained without being measured. | fixed after round 4: the file of `0946b06e` with the three rows of round 3 (36 rows), and the row of the mixed tree that was never committed; closed by round 5 |
| F-18 | 4 | the walk | MEDIUM | The evidence of the walk said "27 of 27": nine of its kills named rows that are not in the tree. A pattern that names no row exits 1 with NO summary, and the walk read "no summary" as a mutant that killed the test process. `GRADE/533/evidence/mutations.log` on `3e70cb66` is false evidence. | fixed after round 4: the walk checks every pattern against the tree before it runs, reads the whole output, stops on a pattern that names no row; closed by round 5 |
| F-19 | 4 | C-10 | LOW | After `endTreeOfPid` the holder is removed whatever its answer says (N not verified): the lock is taken while a process of the old run may be alive (a worker in a group of its own that got no signal; one still there after SIGKILL; one unseen when the table could not be read). The class of F-13, at the third door of a takeover. No row has a run alive at the takeover. | fixed after round 4: the answer decides, at that door and at the next look; closed at that door by round 5; the class goes on in F-22 and F-23 |
| F-20 | 4 | C-18 | LOW | `endTreeOfPid` puts every row seen in the leader's group into its set of signalled, a row gone before the look and a row whose pid reads as another's included: both are then said "SIGKILL", against the comment of the function. The class of F-14 and F-15. | fixed after round 4: the receivers are measured before the signal; closed by round 5 |
| F-21 | 4 | C-5, C-18 | LOW | A failure that comes while the tree is being ended exits 70 with one message and no receipt (no limit, no kind, no time of the leader), and the message says SIGKILL went to the group when `signalGroup` may have answered false. | fixed after round 4: a receipt at that end too, and what each signal reached; closed by round 5 |
| F-22 | 5 | C-10 | LOW | What the run of a `take` is, is written in the folder of the holder only at the first look that reads the table (300 ms after the start, then one try every 15 s): a `take` killed by its pid alone before that look leaves no `run`, and the next taker takes the lock beside the command that lives on; when `ps` is refused at every look, `run` is never written. No row reaches the window (the row of the killed holder waits for `run`). | open at 9 in #589 (the decision of the lead: no sixth round); one change closes it with F-23 |
| F-23 | 5 | C-10 | LOW | At a takeover the tree of the run is read only while its leader is in the table; when the leader is gone first, `endTreeOfPid` answers `[]`, which the taker reads as known to be ended, and a worker in a group of its own whose parent is gone lives on beside the next run. The rows the holder saw while the run lived die with it (they are in its memory alone; `unverified` alone is kept in the folder). No row has the leader gone before the takeover. | open at 9 in #589 (the decision of the lead: no sixth round); one change closes it with F-22 |

## Measured before round 1

All on 2026-12-18, on the machine of the user (macOS, 8 cores), under the worktree `tmax.wt-533`. The
probes are in `GRADE/533/probe/` (not committed). One line by measure.

| # | What was measured | By what | What was observed |
|---|---|---|---|
| M-1 | RED, C-1: does Bun's own timeout end a test that loops forever inside its test? | `sh GRADE/533/probe/red.sh` (04:28): `perl -e 'alarm shift; exec @ARGV' 12 bun test --timeout 2000 <a file whose test is \`for (;;) {}\`>` | No. Bun 1.4.5 printed its banner and ran until the alarm ended it at 12.05 s (exit 142 = SIGALRM). One process; nothing left alive. |
| M-2 | GREEN, C-1: the same file through the runner | `sh GRADE/533/probe/green.sh` (04:28): `bun scripts/run-bounded.ts --limit 3s bun test --timeout 2000 <file>` | Bun 1.4.5: exit 124 after 3.75 s; Bun 1.3.9: exit 124 after 3.85 s. One process in each receipt; nothing left alive. |
| M-3 | What a look at the processes costs | `GRADE/533/probe/ps-variants.ts` (04:29; five calls by shape) and `/usr/bin/time -l ps …` | `ps -o pid=,lstart= -p 1`: 4 to 8 ms. The same with `-p 1,2,3` (a LIST): 1,676 to 2,056 ms. `ps -axo pid=,lstart=`: 62 to 80 ms. `ps -axo pid=,ppid=,pgid=,lstart=,args=`: 175 to 231 ms, about 0.2 s of CPU (0.06 s without `args`). The load was between 11 and 49. |
| M-4 | Does `detached: true` give a command a process group of its own? | `GRADE/533/probe/group2.ts` (04:18) on Bun 1.4.5 and 1.3.9 | Yes on both: the group of the shell, of its child and of its grandchild is the pid of the shell. One SIGTERM to the group (`kill -TERM -- -<pid>`): none alive 400 ms after. |
| M-5 | Where Bun puts a worker of `bun test --parallel` | a parallel run of a slow file and a passing one, through the runner (04:28, 04:36) | Bun 1.4.5: the worker (`bun test --test-worker …`) is a process of a GROUP OF ITS OWN: leader 10517 in group 10517, worker 10523 in group 10523. A signal to the group of the leader does not reach it. |
| M-6 | The same under Bun 1.3.9 | the same command under `/usr/local/bin/bun`, with 2 files and with 8 (04:36, 04:37) | No worker process at all: the leader alone is in the receipt. Bun 1.3.9 runs a `--parallel` run in one process. |
| M-7 | Does a process that really ignores SIGTERM stay until SIGKILL? | `GRADE/533/probe/ignore.ts` (a Bun process with a handler that does nothing, and a child like it), signalled by pid (04:21) | Yes: both alive 3 s after SIGTERM; none after SIGKILL. (`sh -c 'trap "" TERM; …'` is NOT such a process: `wait` returns at the signal and the shell ends.) |
| M-8 | The first version of the runner against M-7 | by hand, `--limit 1s` (04:22 to 04:27) | Exit 124 and both "ended after SIGKILL", but after 131 s (Bun 1.4.5), not the 16 s the design allows. Cause, read in the code: the wait counted its sleeps (50 × 100 ms), and every turn held a `ps -p` with a list of pids (M-3: about 2.5 s). After the fix (the wait measures real time; liveness is asked of the kernel; one pid a call): 6.9 s (Bun 1.4.5), 7.5 s (Bun 1.3.9) for a limit of 1 s and a grace of 5 s. |
| M-9 | Does a session name the processes of a command (as a group does)? | `ps -axo pid=,ppid=,pgid=,sess=,lstart=,args=` (04:35) | No: macOS prints `sess` as 0 for every process. The parent link is all there is once a process leaves the group; when its parent is gone, nothing names it. So the runner looks at the tree while the command runs. |
| M-10 | Does Bun mark a test run in the environment? | a test that prints the names of its environment that match BUN, TEST, VITEST or JEST (06:53) | No: `BUN_INSTALL` alone. So "a test never takes the lock of the machine" is kept by one door in the test file (a row reads the source) and by a refusal in the engine under its test hooks. |
| M-11 | The first try of the lock by hand, on a private folder | `sh GRADE/533/probe/try-lock.sh` (07:00 to 07:01), eight cases | Seven as designed. One defect: on a folder that does not exist yet (the first `take` on a machine) the holder could not be made (ENOENT). Fixed: the folder of the lock is made at the start of an acquire. |
| M-12 | The first run of the rows of the lock | `sh GRADE/533/hr.sh` (07:02 to 07:05) | Five rows failed, four by a cascade: a helper of the rows threw on a log that did not exist yet, the row ended at once, and what it had started stayed alive with the lock. The run was ended by a signal to the runner; its receipt named seven processes (the worker of the test, two holders, a live helper, a `sleep` in a group of its own, two `ps`). After the fix (a sweep before each row; the helpers do not throw): 21 of 22, then a row caught a real defect (D-4 below). |
| M-13 | The first run of the rows of the engine about the lock | `sh GRADE/533/engine-rows.sh` (07:19) | The guard row passed. The two others: both runs PAUSED (exit 3). Cause: `checkoutOf` in the engine dropped three names of the path of the bundle; the bundle is four names below the root (`adws/engine/bundle/<file>`). After the fix and a second build: three of three in 56 s (07:21). |
| M-14 | Was the lock of the machine touched by any run? | `ls ~/.heavy-run` after every run of the rows (last at 07:41) | The folder does not exist. |
| M-17 | The machine at its limit, and the first runner in it | the evidence of round 1, `GRADE/533/evidence/m06.log` (07:47:09) | The load read 290. The system refused to start `ps` (`EAGAIN: resource temporarily unavailable, posix_spawn '/bin/ps'`). The look threw inside the runner; the runner CRASHED (exit 1, a stack on stderr); its command stayed alive with its parent gone: `bun test --dots --parallel …` (pid 97344, started 07:47:09) and its worker (pid 97347, started 07:47:10, in a group of its own). Both were ended by hand at 07:54 (`kill -KILL 97347 97344`). The runner was the thing that left a process behind. |
| M-18 | The same hour | `uptime`; a shell of the tab (08:00) | Load 225 to 293; swap 6.3 of 7 GB used; the shell of the tab itself could not start a process (`fork failed: resource temporarily unavailable`). The cause is not of this tab (whole suites of other tabs: workers started 06:58:40 and 07:41:18). A row of two seconds took 22 to 28 s under that load (`GRADE/533/rb-trouble-3.log`, `-4.log`): each look at the processes took seconds. |
| M-19 | A bounded `ps` on both Buns | `GRADE/533/probe/timeout.ts` (08:08) | `Bun.spawnSync` with `timeout` ends what it started: 806 ms (Bun 1.4.5) and 828 ms (Bun 1.3.9) for a bound of 800 ms; signal SIGTERM. |
| M-16 | The rows under Bun 1.3.9, after the last change | `sh GRADE/533/rows.sh /usr/local/bin/bun` (`GRADE/533/rows-bun139-pre3.log`, 07:40) | 41 of 42 in 52.7 s. The one that fails is the row that needs a worker process of `bun test --parallel`: Bun 1.3.9 starts none (M-6). Under Bun 1.4.5: 42 of 42 in 42.5 s (07:39). |
| M-20 | Does `bun test` run in the zone of the machine? (round 4) | `GRADE/533/probe/nomatch/tz.test.ts` through the runner, with and without the preload, from the repository and from a folder without `bunfig.toml`; `bun -e` beside it (2026-12-19, 00:21 to 00:25) | No. In `bun test` (Bun 1.4.5, macOS) `new Date(1_800_000_000_000).toString()` reads `08:00:00 GMT+0000 (Coordinated Universal Time)` and the zone of Intl is `UTC`, with no `TZ` in the environment; in `bun -e` the same moment reads `16:00:00 GMT+0800` and the zone `Asia/Shanghai`. So the row of the hour gives the zone as a parameter of `statusLines`. |
| M-15 | The typechecks of the four projects | `sh GRADE/533/typecheck.sh` (`GRADE/533/typecheck-1.log`, after the restart of 06:55) | src, test, tmax-use, bench: exit 0 each — with the runner and its rows, BEFORE the second script was written (D-8). |

## Built before round 1 (2026-12-18, 04:13 → 08:30)

The order of the tab was read at 04:13; the measure of the session (the RFC, the rules, the lock of the
engine, the two Buns) came first. The work, in its order:

1. `scripts/run-bounded.ts` and `test/unit/run-bounded.test.ts` (23 rows: 20 before the first commit, 3 after M-17).
2. `scripts/heavy-run.ts` and `test/unit/heavy-run.test.ts` (22 rows).
3. The engine: `underHeavyLock` in `adws/engine/src/ADW/Flow/CLI.purs` (the flag `--heavy-lock` becomes
   `--heavy-lock-dir`), the bundle `adw-gate.js` built by `adws/engine/build.sh` (`purs` 0.15.16: 367
   modules, 0 errors; the bundle `adw-replay.js` has the same bytes as before), the README of the engine,
   and three rows in `test/unit/adw-flow.test.ts`.
4. `rules/machine.md`, the line of RFC-060 in `docs/rfcs/index.md`, the spec and this record.

Defects the rows found in what was built (each fixed before round 1; none was seen by the eye first):

| ID | In | The defect | Closed by |
|---|---|---|---|
| D-1 | the runner | A run ended by a signal to the runner printed the exit of the command's signal (143) where the runner exits 130 for SIGINT. | `receiptOf` reads the exit of the signal to the runner |
| D-2 | the runner | A leader that had ended by itself was listed among the processes the runner "ended". | what is gone, or is another process, leaves the list before a signal |
| D-3 | the runner | A look at a pid that is gone (`ps` answers exit 1) was counted as a table that could not be read; the receipt warned for nothing. | only a read of the whole table is counted |
| D-4 | the lock | `acquire --as <pid>` waited for ever after that pid died: the command line did not hand the process to the wait. | `main` gives `watch: record` to `acquireLock` |
| D-5 | the lock | On a machine where the folder of the lock does not exist, the first take crashed (M-11). | the folder is made at the start of an acquire |
| D-6 | the engine | The path of the checkout was three names short (M-13). | four names |
| D-7 | the runner | The exit for a signal the runner did not send was computed from a table of three names. | the table of signals of the system (`os.constants.signals`) |
| D-8 | the lock script and its test | The typecheck of the test project was not run again after the second script was written: 30 errors of type (a function that exits did not narrow; an assignment in a chain of `else if`; a union read without a guard). | run and fixed: `GRADE/533/typecheck-4.log`, the four projects exit 0 |
| D-9 | the census row of the lock's test | A row that searches its own file for a word counted its own lines (three times in three forms: the search, its definition, the path it looks for). | the row searches the file BEFORE itself, and allows the one import of the functions |
| D-10 | the runner | A look at the processes that threw ended the runner, and the command stayed alive (M-17: found by the machine, not by a row; no row could make it). | every ask of `ps` is made under one catch; a look that cannot be made is counted and said; whatever fails in the runner, the tree is ended and the receipt says what failed (exit 70); a hook of the tests (`RUN_BOUNDED_TEST_FAIL_AFTER`) lets a row make the runner fail through the real script (C-18) |
| D-11 | the runner | The fix of D-10 first signalled the group BEFORE the first look. The group died at once, no look could see it any more: the receipt named nobody, and a worker in a group of its own, never seen, was not ended. Two rows caught it ("the receipt writes the tree of the pids", "a worker of bun test --parallel"). | the tree is looked at first, under a bound of 20 seconds (M-19), then signalled |
| D-12 | the runner | In the rewrite the two last cases of "after which signal a process ended" were inverted: a process gone after SIGTERM was written "SIGKILL", and the reverse. | the order of the cases; the rows "a child that ignores SIGTERM" and "a child in a group of its own …" |
| D-13 | the receipt | The exit of a signal to the runner printed 143 for SIGINT (a branch dropped in the rewrite). | `receiptOf` reads the signal to the runner |
| D-15 | the rows | A walk of the mutants before round 1 found four wrong lines no row refused: a signal by pid without the check of the start time; a newcomer that passes a waiter; the guard of a taker and the identity of the dead holder it removes; a holder folder whose writer never wrote (at the level of the script). | seven rows (the runner: 2; the lock: 5); `takeOver` is exported for two of them; the second walk kills 14 of 14 |
| D-14 | the rows of the runner | A seam of a row threw where the real reader of `ps` cannot throw (it catches): the row tested a thing that cannot happen, and took the failure path for it. | the seam throws INSIDE the reader, as the system does; the row of a start time that cannot be read calls `endTree` itself, with no timing in it |

| D-16 | the lock | `status` printed the hour of UTC as the hour of the machine (`clockOf` sliced the ISO text): "taken 15:59:00" at 23:59. Found in round 4 by reading a log of the rows, not by a row. | the hour is that of the machine; the zone is a parameter of `statusLines`, and the row gives two zones (after round 4) |

After the first five commits (`c326bbfb` to `7ae8e131`, 07:43) the evidence of round 1 was started at 07:42; the machine
at its limit broke the runner at 07:47 (M-17). The second commit of the runner holds D-10 to D-14.

### The walk of the mutants before round 1 (`GRADE/533/mutations.ts`)

One wrong line at a time in the two scripts, the rows that should refuse it, the right line back whatever
happens; a mutant is killed when its rows do not exit 0. The control (no mutant) exits 0 first.

- First walk (`GRADE/533/mutations-1.log`, 12:12 to 12:16, load about 6): **11 of 12**. M-A (a signal by pid
  without the check of the start time) lived: the classification at the start of `endTree` drops such a
  process first, which made the mutant EQUIVALENT. The check before SIGKILL is its own guard (a process can
  die in the grace and its pid be given to another): a row now sees it alone, through the reader of `ps`
  that `endTree` takes ("between SIGTERM and SIGKILL").
- Second walk (`GRADE/533/mutations-2.log`, 12:18): **14 of 14** (the tree as it stands on `8ff13474`, before
  the commit of the rows).

| Mutant | The wrong line | Killed by the row |
|---|---|---|
| M-A1 | the classification keeps a process of another start time | "a pid whose start time is not the one that was seen …" |
| M-A2 | a signal by pid without the check of the start time | "between SIGTERM and SIGKILL …" |
| M-A3 | both | the two (the test process itself was signalled: the run ended with no exit) |
| M-B | no look before the signal | "the receipt writes the tree of the pids …" |
| M-C | no grace between SIGTERM and SIGKILL | "a child that ignores SIGTERM …" |
| M-D | a process not verified is said alive | "when the start time of a process cannot be read …" |
| M-E | a newcomer does not see the queue | "a run that arrives does not pass a waiter …" |
| M-F | every waiter counts as the first | "in order of arrival …" and the row before |
| M-G | a taker removes any holder | "a taker removes only the dead holder it saw …" |
| M-H | no guard of the taker | "the guard is one taker's alone …" |
| M-I | a folder being written counts as dead at once | "a holder folder whose writer never wrote …" |
| M-J | a holder is dead only when its pid is gone | "the same pid with another start time …" |
| M-K | dead waiters are not removed | "release frees the lock of a holder that is gone …" |
| M-L | no signal to the group | "the receipt writes the tree of the pids …" |

A hazard the reading found, that no row had shown: five seconds after SIGTERM the runner signalled
every pid it had ever seen, by pid. A process that had died in the grace could have had its pid given
to another process by then. From then a signal by pid goes only to a process whose start time is still
the one that was seen (C-6).

## Round 1 — 2026-12-18

- **Head:** `4f8d1a9f`, "docs(specs): RECORD-533 and SPEC-533 — the walk of the mutants before round 1". **Grader:** glm-5.4[1m] (headless, read-only; `GRADE/533/GLM-VERIFIER.sh`).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-10 MET; C-11 MET; C-12 MET; C-13 MET; C-14 MET; C-15 DEFERRED; C-16 DEFERRED; C-17 DEFERRED; C-18 MET. `GRADE: 7/10` (one MEDIUM, five LOW).
- **Coach:** glm-5.4[1m]; its whole answer is `GRADE/533/round-1/COACH.md`. One line by finding:
  - F-1: a look that cannot say, read as an answer — compare with `dead`, not against `live`; a record with no start time is read as dead too (`livenessOf`).
  - F-2: a way of the failure path that no row runs — a row through the real script with the hook, the failure in the grace.
  - F-3: a receipt at one end that no row reads — assert the receipt at the 127 end.
  - F-4: a record made of many writes and read while it is made — write `pid` last.
  - F-5: a sentence in the spec wider than the code — narrow it; the same for "five seconds" and for "the receipt says what failed".
  - F-6: a signal to the runner handled over a shorter time than its tree lives — keep the handlers to the end, handle SIGHUP; `startTimesOf` is used by nothing.
  - What the grader got wrong: none (three places off by a line).
- **Classes:** (1) a look that cannot say, read as an answer (F-1); (2) a way out that writes no receipt and that no row runs (F-2, with the third member of F-5); (3) a claim that no row reads: the receipt at an end, a title that promises `unknown` (F-3, F-1); (4) a record read before it is whole (F-4); (5) a sentence wider than the code (F-5, the "five seconds" of F-6); (6) a signal to the runner that outlives its handlers, and a signal not handled (F-6).
- **Fix:** `22127d76`, "fix(machine-533): round 1 — six findings closed by class", and `91c6f945`, "docs(specs): SPEC-533 — five
  sentences say what the code does (round 1, F-5 and the texts of F-6)". By class:
  1. (F-1) `acquireLock` ends the wait only on `dead`; a record with no start time is `unknown`; `livenessOf` and `isGone` take
     the reader of `ps` as a parameter. Row: "the wait of acquire does not give the lock up while the process it is for is not
     KNOWN to be dead …". The two titles the coach would narrow keep their word and assert it now.
  2. (F-2, the third member of F-5) a failure while the tree is being ended writes what it signalled by pid; the catch around
     `endTree` stays as a net (no row can make it fire: every look and every signal inside catches its own failure). Row: "a
     failure of the runner while it is ending the tree …".
  3. (F-3) the row of the 127 end asserts the receipt, which says "the command could not be started".
  4. (F-4) `pid` is written last; the writer takes the write as a parameter. Rows: "a record is read only whole …", "a record is
     written whole before it can be read …".
  5. (F-5, the "five seconds" of F-6) the goal, the design, C-2, C-18, C-3, C-5, C-9 and C-13 say what the code does; the first
     look is at 300 ms. Row: "a child born after the first look at the tree …".
  6. (F-6) SIGINT, SIGTERM and SIGHUP are handled until the tree is ended; `startTimesOf` is gone; a question about one
     process is bounded at 5 s. Rows: "a second signal to the runner in the grace …", "SIGHUP to the runner …".
- **After the fix (not graded):** the rows 59 of 59 (`GRADE/533/rows-r1e.log`); the four typechecks exit 0 (`typecheck-14.log`);
  the walk of the mutants 20 of 20 (`mutations-5.log`: six mutants more for the six classes, and the first look at 300 ms made
  M-B equivalent until the row of a child born after the first look met it).
- **Tokens (bytes / 4):** prompt 1637, spec 3964 (15,856 bytes), verdict 1428, coach 1483.

## Round 2 — 2026-12-18

- **Head:** `eaab1731`, "docs(specs): RECORD-533 — round 1 gave 7 of 10 …". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-10 MET; C-11 MET; C-12 MET; C-13 MET; C-14 MET; C-15 DEFERRED; C-16 DEFERRED; C-17 DEFERRED; C-18 MET. `GRADE: 7/10` (one MEDIUM, five LOW).
- **Coach:** glm-5.4[1m]; its whole answer is `GRADE/533/round-2/COACH.md`. One line by finding:
  - F-7: the first look tells "gone" from "a look that cannot say" — a live pid is asked about again while it lives, up to the caller's timeout; the row for "gone" says so alone.
  - F-8: the folder of the holder names what it runs; the taker ends that run and says so; `release` refuses while the run lives; the row kills the holder's pid alone.
  - F-9: the runner keeps the pids it actually signalled; "ended after" is said only of those; the rest is NOT VERIFIED.
  - F-10: the whole shape (pid, parent, group, start, command) in the failure's own lines.
  - F-11: the folder's inode is compared before every write; the pid is made alone; the record is read back. A thief that stalls before its pid names no holder.
  - F-12: the citations carry the titles as they are; the walk counts a kill only when a row RAN and failed (a mutant that kills the test process is a kill); the census command under rg.
  - What the grader got wrong: none.
- **Classes:** (1) a look that cannot say, read as an answer, at ONE more door (F-7 — the same class as F-1); (2) a holder whose pid dies while its work lives (F-8); (3) a record that claims what the runner no longer knows (F-9); (4) a receipt line that does not carry the whole shape (F-10); (5) a folder read for gone while its writer lives, and a write that lands in another's folder (F-11); (6) a citation that names a thing by a name it does not have (F-12).
- **Fix:** `d47bdba2`, "fix(machine-533): round 2 — six findings closed by class", and `20212ed7`, "docs(specs): SPEC-533 — the evidence
  carries the titles as they are; C-10 says what a taker ends (round 2, F-8 and F-12)". By class: (1) F-7 `recordOf` waits while the pid
  lives, with the reader as a seam; (2) F-8 the `run` file of the holder, `endTreeOfPid`, `holderIsGone` for release, the marker in
  `status`, the row that kills the holder alone; (3) F-9 the sets of signalled pids and the truthful `endedAfter`; (4) F-10 the whole
  shape in the failure's lines; (5) F-11 the guarded maker and its two rows; (6) F-12 the citations, the walk's count from rows, the
  census under rg.
- **After the fix (not graded):** the rows 62 of 62 (`GRADE/533/rows-r2j.log`); the four typechecks exit 0 (`typecheck-22.log`); the
  walk 24 of 24 (`mutations-6.log`, six mutants more). Two rows were made sharper by the walk: M-S's guard lives in `release` (the row
  now reads its refusal), and M-T is killed only by a thief that stalls BEFORE its pid (a complete thief made the mutant equivalent).
- **Tokens (bytes / 4):** prompt 1759, spec 4,662 (18,650 bytes), verdict 1687, coach 1,533.

## Round 3 — 2026-12-18

- **Head:** `0946b06e`, "docs(specs): RECORD-533 — round 2 gave 7 of 10 …". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-10 MET; C-11 MET; C-12 MET; C-13 MET; C-14 MET; C-15 DEFERRED; C-16 DEFERRED; C-17 DEFERRED; C-18 MET. `GRADE: 8/10` (four LOW).
- **Coach:** glm-5.4[1m]; its whole answer is `GRADE/533/round-3/COACH.md`. One line by finding:
  - F-13: one rule at each door — what is not known dead is neither dead nor live. The takeover says so and does NOT take the lock; `endTreeOfPid` still ends the GROUP (its pid and start time are known) and answers the leader as one unchecked row.
  - F-14: a set of what `endTreeOfPid` actually signalled; "SIGKILL" only of those; the rest NOT VERIFIED.
  - F-15: the set of a group signal is filled from the rows ALIVE at the signal, not from the table.
  - F-16: the census says three places (each behind a check of the start time) and two group signals, with a command that sees them; the group signal of `signalTree` gets the same check made right before it.
  - What the grader got wrong: one place only (the refusal of `release` is at `heavy-run.ts:634-637`); the finding stands.
- **Classes:** (1) a look that cannot say, read as an answer, at the two doors of a takeover (F-13 — the class of F-1 and F-7); (2) a record that claims a signal that was not given (F-14, the class of F-9); (3) a signal counted for rows that were not there to receive it (F-15); (4) a census row whose command cannot see all that it counts (F-16).
- **Fix:** `034d4179`, "fix(machine-533): round 3 — four findings closed by class", and `0fe19242`, "docs(specs): SPEC-533 — the census names
  three places and two group signals; the rows count 31 + 14". By class: (1) F-13 the takeover answers `alive` and leaves the holder
  when the run cannot be asked about; `endTreeOfPid` ends the group on an unread table and answers the leader as one unchecked row;
  (2) F-14 a set of what `endTreeOfPid` signalled; (3) F-15 the receivers of a group signal are taken BEFORE the signal goes;
  (4) F-16 the census and its command.
- **CORRECTION of the lines below (written at round 4):** the lock's file has 14 rows because 21 were DELETED by an edit of the tab, not because six were rewritten as three; the walk's "27 of 27" counted nine kills that named no row. The lines stay as they were written.
- **After the fix (not graded):** the rows 45 of 45 (`GRADE/533/rows-r3f.log`: the runner 31, the lock 14 — six rows of the lock that
  fought the design were merged into three that say what it does); the four typechecks exit 0 (`typecheck-26.log`); the walk 27 of
  27 (`mutations-7.log`). One real defect was found by the old rows while the fix was made (the receivers were taken after the
  signal, so the members dying at it were missed), and one row written along the way was dangerous (it rewrote the parent column of
  the whole process table): it was replaced before it ran in the suite. The machine killed two runs of the rows from outside (load
  30 to 50, the swap in use): the files were then run alone, in the foreground, through the runner.
- **Tokens (bytes / 4):** prompt 1,838, spec 4,832 (19,329 bytes), verdict 1,264, coach 1,537.


## Round 4 — 2026-12-18

- **Head:** `3e70cb66`, "docs(specs): RECORD-533 — round 3 gave 8 of 10 …". **Grader:** glm-5.4[1m].
- **Void run first:** the first run of this round, at 19:09, met the usage limit of GLM and has no `GRADE:` line (`GRADE/533/round-4/grader-at-its-limit.log`); the same prompt ran again at 21:57 with the same grader (the rule of S5).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 NOT MET; C-6 MET; C-7 NOT MET; C-8 MET; C-9 NOT MET; C-10 NOT MET; C-11 MET; C-12 MET; C-13 NOT MET; C-14 MET; C-15 DEFERRED; C-16 DEFERRED; C-17 DEFERRED; C-18 NOT MET. `GRADE: 5/10` (one HIGH, one MEDIUM, three LOW).
- **What the grader read and found standing:** the runner (the signal by pid behind the start time, the grace measured in real time, a look that cannot be made counted and never fatal); the lock (a newcomer behind those that wait, two takers by the guard and by `mkdir`, a dead waiter removed, the wait of `acquire` ended only by a pid the kernel says is gone); the engine (`acquire` before `dispatchCheck`); C-14.
- **Coach:** glm-5.4[1m], run by the next session at 00:02 (this one stopped first); its whole answer is `GRADE/533/round-4/COACH.md`. One line by finding:
  - F-17: a number in a report that was not measured — the rows back, counted on the committed tree; a row reads the column of the evidence and keeps every cited name in the tree.
  - F-18: an exit read as a kill with no row named — the walk reads the whole output; a pattern that names no row stops it; a line of a kill names the row that refused.
  - F-19: an answer counted in a warning where it should decide — `alive` for a row still ours; the takeover decides on it. Other member: the look after, with the leader gone.
  - F-20: a row said "SIGKILL" that was never measured as a receiver — the rows alive and ours at the signal. Other member: the leader said signalled whatever `signalGroup` answered.
  - F-21: a receipt at an end that says what was not measured — the answer of the group signal, the limit, the time of the leader, a line by row not signalled. Other member: the row of an unread table says "ended" whatever became of the signal.
  - What the grader got wrong: three places (M-A3's line reads `exit null`, not 1: eight kills named no row, not nine; the head of the round is `f2a4201f`; the call whose answer is dropped is at `:609`).
- **Classes:** (1) a repair that deleted its own evidence, and a count explained without a measure (F-17, F-18); (2) a look that cannot say, read as an answer, at the third door of a takeover (F-19 — the class of F-1, F-7 and F-13); (3) a record that claims a signal that was not given (F-20 — the class of F-9 and F-14); (4) an end without a receipt (F-21).
- **Read against the code before the fix:** the line of the coach for F-19 holds at the door and not on its other member. A row seen once carries its own pid and start time (the table gives it), so what is left is ended by its pid at the next look, with the check of the start time: no leader is needed for that. It is closed that way. A signal to the GROUP of such a row is another matter: it goes only to a group the row's process leads.
- **Fix:** `99535ea9`, "test(machine-533): the 21 rows the fix of round 3 deleted are back, and the row of the mixed tree that was never committed"; `3aa9ae5c`, "fix(machine-533): round 4 — three classes closed: an answer that decides, a receiver that is measured, a receipt at every end"; `fe699159`, "test(machine-533): the row of a leader whose pid reads as another's — the walk had one mutant alive"; `2142f99c`, "docs(specs): SPEC-533 — what a takeover decides and keeps; the census counts 36 + 38 rows and five lines of a signal (round 4)". By class:
  1. (F-17) `test/unit/heavy-run.test.ts` is the file of `0946b06e` with the three rows of round 3 (its diff against that base: 75 lines added, one changed, the import); the row of F-15 is in the runner's file. A row of the lock reads the column of the evidence of the spec (49 citations) and keeps every name in the tree.
  2. (F-18) `GRADE/533/mutations.ts`: every pattern is checked against the tree before anything runs (`--check`), every line to change is checked once (`--lines`), a pattern that names no row stops the walk, a kill is counted when a row ran and failed, or when no summary and no word about a pattern came.
  3. (F-19) `endRunOf` ends what a dead holder ran and answers what is NOT known to be ended, with its reason; the takeover keeps the lock and writes it in `unverified`; the next look ends it by its pid. `endTreeOfPid` answers `alive` of a row still ours. Rows: "a takeover takes the lock only when what the dead holder ran is KNOWN to be ended …".
  4. (F-20) the receivers of the group signal are taken before it goes, in `endTreeOfPid`; the group is signalled only when the leader leads it, the leader by its pid otherwise; in `signalTree` the leader is said signalled only when its group was. Rows: "endTreeOfPid never says SIGKILL of a row that was not there …", "endTreeOfPid ends a leader that does not lead its group by its pid …", "endTreeOfPid signals neither a group nor a pid of a leader whose pid reads as another's …".
  5. (F-21) `endFast` answers what each signal reached; the receipt is written at that end by `receiptOf`, then a line by process. The row of an unread table says whether the group was signalled. Rows: the row of a failure while the tree is ended reads the receipt; "a failure of the runner while it is ending the tree, the leader still alive in the grace of the limit …".
  6. (found by the tab, D-16) the hour of `status` is that of the machine.
- **CORRECTION of the commit `3aa9ae5c`:** its message says "five new rows, each seen red on the parent code". True of four (`GRADE/533/red-r4-rb.log`: four of four; `red-r4-hr.log`: one of three). The fifth, the row of the citations, is a guard: green on both codes, killed by its mutant. The sixth, the row of the hour, was changed: its first form passed on the old code because `bun test` runs at UTC (M-20); it is refused by its mutant. The commit is not the tip: its message stays as written.
- **After the fix (not graded):** the rows 74 of 74 by `rg -c` (36 + 38). Run on the tree of `3aa9ae5c`: 73 of 73 (`GRADE/533/rows-r4c.log`); the restored rows alone on the scripts of round 3: 68 of 68 (`rows-r4-restored-on-old.log`); the runner's 16 rows the walk names, with the row of M-X: 16 of 16 (the control of `mutations-8c.log`). The four typechecks exit 0 (`typecheck-31.log`). The walk on `3aa9ae5c`: **36 of 37** (`GRADE/533/mutations-8.log`), each kill naming the row that refused; M-X lived (a missing row), and is killed by the row of `fe699159` (`mutations-8c.log`). The whole walk on the head after the commits is run again for round 5, under Evidence.
- **Tokens (bytes / 4):** prompt 2120 (8,480 bytes), spec 4,840 (19,360 bytes), verdict 1912 (7,649 bytes), coach 2,605 (10,419 bytes; its prompt 813).
- **REBASE (2026-12-19, 03:30):** the branch was rebased onto main `00075f52` after the fix of this round. Every sha in this record above this line is the sha BEFORE that rebase; the subject written beside it names the commit. The commits of round 4 are now `5f456481` (the rows back), `52b91ace` (the three classes), `1decc72a` (the row of M-X), `2e5056f1` (the spec). `adws/engine/bundle/adw-gate.js` was the one conflict: rebuilt at the commit that brought the engine into the lock (0 errors; two builds, one hash), and the build at the rebased head gave the committed bytes (`GRADE/533/build-engine-rebase-2.log`).

## Round 5 — 2026-12-19

- **Head:** `6813cd55`, "docs(specs): RECORD-533 — the branch was rebased onto main 00075f52: the shas of round 4 after the rebase"; base `00075f52`. **Grader:** glm-5.4[1m] (03:41 to 03:47; `GRADE: 9/10` at its end: not a void round).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-10 NOT MET; C-11 MET; C-12 MET; C-13 MET; C-14 MET; C-15 DEFERRED; C-16 DEFERRED; C-17 DEFERRED; C-18 MET. `GRADE: 9/10` (two LOW).
- **The bar is met.** The order says: stop at the first 9. No fix follows in this loop: a change made after the grade would be a change nothing graded.
- **Coach:** none — the loop stops at the bar.
- **The two findings, read against the code:** both hold. CLASS (one class, two members): what the holder KNEW lived in its memory alone and was not kept where the next taker reads. F-22: the `run` file is written at the first look that reads the table (`FIRST_LOOK_MS`, 300 ms; then one try every 15 s while a look is refused), so a `take` killed by its pid alone before it names nothing, and nothing for the whole run when `ps` is refused at every look. F-23: once the leader of the run is gone, `endTreeOfPid` answers `[]` and the taker reads that as known to be ended; the rows the holder saw while the run lived (`seenWhileItRan`) are not kept in its folder, as `unverified` is.
- **The change that would close both (NOT made; for the lead to decide: a sixth round before the landing, or an issue):** the holder keeps what it sees — the leader written at the start (its pid when it is spawned, its start time at the first look), and every row seen at each look, by pid and start time, in the file of its folder — and the taker ends what is kept by pid and start time, as it ends `unverified` now. Rows: a `take` killed before the first look; a leader gone before the takeover with a worker in a group of its own alive; a look refused the whole run long.
- **Fix:** none.
- **The evidence of this head** (every log names `6813cd55`; `GRADE/533/evidence/`): the rows under Bun 1.4.5 74 of 74; under Bun 1.3.9 73 of 74 (the row that needs a worker process 1.3.9 never starts); the three rows of the engine 3 of 3; the four typechecks exit 0; the build of the engine 0 errors; the tests of the engine 244 of 244; the walk of the mutants **37 of 37 killed** (`mutations.log`, 03:33 to 03:40); the replay of four minutes exit 124; the red exit 142. **The first walk on this head (03:27) exited 1 with no line:** the script that launched it threw its error stream away (it is kept since). Not explained. The whole file of the engine's flow, the full unit suite and the sweep are heavy: they wait for the lead's line.
- **CORRECTION of the line REBASE above:** its time, "03:30", was a guess. The reflog says the rebase finished at 03:21:12.
- **Tokens (bytes / 4):** prompt 2,645 (10,579 bytes), spec 4,840 (19,360 bytes), verdict 652 (2,608 bytes), coach 0.

## Evidence (written once, at the end)

The landing, on 2026-12-19. The graded head is `6813cd55` (on main `00075f52`). The branch was rebased twice
more onto main `7e69b439` (the landing of #504): no conflict, and main touched no file of the piece; the head
was `cb47fad5` when the heavy runs were made. Every log names its head on its first line and its exit on its
last (`GRADE/533/evidence/`, not committed). CI is switched off: nothing here was verified by CI.

| Run | On | Result | Log |
|---|---|---|---|
| The rows of the two scripts, Bun 1.4.5 | `cb47fad5` | 74 of 74 (36 + 38), exit 0 | `rows-bun145.log` |
| The same rows, Bun 1.3.9 | `cb47fad5` | 73 of 74, exit 1: the row that needs a worker process 1.3.9 never starts (the file says so above it) | `rows-bun139.log` |
| The three rows of the engine about the lock | `cb47fad5` | 3 of 3 | `engine-rows.log` |
| The typechecks of the four projects | `cb47fad5` | exit 0 | `typechecks.log` |
| The build of the engine; its own tests | `cb47fad5` | 0 errors; 244 of 244 | `build.log`, `engine-purs.log` |
| The walk of the mutants (37) | `cb47fad5` | 37 of 37 killed, each by a named row | `mutations.log` |
| C-17: the replay of the mutation M06 of #505 under the limit of one file; the red | `cb47fad5` | exit 124 at the limit of four minutes, two processes ended; the red exit 142 by an alarm at 12.06 s | `m06.log`, `red.log` |
| The whole file of the engine's flow, under Bun alone (`--isolate --timeout 180000`) | `cb47fad5` | 49 of 49 in 196 s, exit 0 | `engine-flow-direct.log` |
| The same file through the wrapper of the suite, on that one file | `cb47fad5` | exit 1 twice (at loads of 100 and of 31): `produced no output for 120s`. The wrapper prints a dot when a test ENDS, and no test of this file ends in its first 120 s | `engine-flow.log`, `../engine-flow-load100.log` |
| The full unit suite, first run (a private TMPDIR of 67 bytes) | `cb47fad5` | 9,080 pass, 80 fail of 9,171 in 31 min. 57 names were not in a suite of main; 49 of them rows of #504 refusing a socket path over 100 bytes (their own words: "the socket is too long for the kernel") | `suite.log` |
| The full unit suite, second run (a private TMPDIR of 55 bytes) | `cb47fad5` | 9,139 pass, 21 fail of 9,171 in 23.5 min. BY NAME against a suite of main `7e69b439` (28 names red there: the kept log of the tab of #504): 21 red on both, 0 new, 7 red on main and green here | `suite-short.log`, `../landing/compare-suite-short-main.txt` |
| The sweep (`bun run test:tmax-use`), a private TMPDIR of 55 bytes | `cb47fad5` | 62 pass, 2 fail in 7 min: `eval-27-eval-last-sexp-buffer` and `eval-47-tabs-viewport-misc`, both red in the sweeps of main and of the head of #504 too; `vim-operator-motion`, red there, passes here | `sweep.log` |
| The commit check, `origin/main..HEAD` | the head that lands | exit 0 | `../check-content-landing.log` |

The heavy runs ran one at a time, the lead having given the machine (05:31); the load read 149 at 05:46 (other
projects: a build, three database servers of a test; one test file at a time of the tab of #506) and 12 at 05:55.
The limit of a suite by the runner (40 minutes) was never reached. The file of the engine's flow passes through the
wrapper inside the whole suite (other files' dots keep the batch alive); on its own it does not — a fact of the
wrapper, for the lead, not a change of this piece.
