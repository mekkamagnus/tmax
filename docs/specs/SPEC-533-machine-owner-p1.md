# SPEC-533 — One owner of the machine, piece 1: a runner that ends a run, one lock and one queue for the heavy runs (#533)

Status: landed on 2026-12-19, grade 9 at round 5 (glm-5.4[1m]); F-22 and F-23 are open in #589

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the record file:
`RECORD-533-machine-owner-p1.md` beside this file. This file changes only when the goal, a criterion, a decision, the
census, a point under Open, a point under "Out of this piece" or "Where the rest is" changes, or its Status.
Rule: `rules/specs.md`.

Written 2026-12-18 from the text of RFC-060 (accepted by the user at 04:10) and the order of the tab
(`RFC060-ORDER.md`, not committed), on `main` `b2d85d64` (the branch `issue-533` starts there). The RFC has five
steps; they are built in TWO pieces and this is the first: S1 and S2. The measurements behind the census are in
the record, under "Measured before round 1"; where a number is not measured it says so.

## Goal

A test command that hangs ENDS: every test command, sweep and mutation walk of a tab runs through
`scripts/run-bounded.ts`, which starts the command in a process group of its own and ends the whole tree of
the command at a limit (SIGTERM, SIGKILL five seconds later at the least, exit 124, a receipt that names every process it
ended and says the limit). Who makes a heavy run is decided by ONE lock, one by machine, taken through
`scripts/heavy-run.ts`: the waiters are served in order of arrival, a holder that died is taken over, and the
load of the machine is no longer a signal. The final checks of the ADW engine take the same lock, before the
one request of their final checks (that closes #513). The rule is written in a file of the repository. After
this piece the five pieces at the bar of 9 can land: they wait for a lock that opens, not for a load that
stays.

## Decisions of the user

The labels are quoted; the place is the dialog `/ask-user-question` of the lead, written in the status block of
the RFC and at the end of the order.

- 2026-12-18, 04:10: "Build all of it (Recommended)" — S1 to S5. Decision 1: accept S1, S2, S3 and the end of
  the five gates: yes.
- 2026-12-18, 04:10: decision 2, where the lock lives: one by machine, in a fixed folder of the home.
- 2026-12-18, 04:10: decision 3, the order of the queue: by arrival.
- 2026-12-18, 04:10: decision 6, who builds it: a tab started by the queue rule (this tab, `work-533`).
  (Decisions 4 and 5 — S4 under launchd, S5 one grader by piece — belong to piece 2; the grader of this
  piece is `glm-5.4[1m]` by the order.)
- 2026-12-17, about 13:12: "Recommended options at once" — a question for the user no longer stops a piece.

## The design (the decisions of the user, as the code stands)

**S1, `scripts/run-bounded.ts`.** `bun scripts/run-bounded.ts [--kind file|suite] [--limit <duration>] <command>`.
The command is started `detached`: a process group of its own. The limit of one test file is 4 minutes, of a
suite, a sweep or a mutation walk 40; `--limit` gives another. At the limit SIGTERM goes to the GROUP; five
seconds later at the least SIGKILL goes to what is left (the looks at the processes in between are bounded: 20
seconds for the whole table, 5 by process); the runner exits 124. The runner reads the TREE of the command (the
group and every descendant), because Bun starts every worker of `bun test --parallel` in a process group of its
own (measured: record, M-5). While the command runs the runner looks at its tree a fraction of a second after the
start, then every 15 seconds, and remembers every descendant: a worker that loses its parent before the leader ends can
be found no other way. On every way out the tree is empty when the runner exits, save what no look saw: a
descendant in a group of its own whose parent was gone before a look could see it (the first look is a fraction of
a second after the start, then one every 15 seconds), as the usage text of the script says. A signal by pid goes only to a
process whose start time is still the one that was seen; a process whose start time cannot be read is not
signalled by its pid, and the receipt names it and says it may be alive. The tree is looked at BEFORE any
signal (once the group is signalled its processes are gone, and what no look saw can be neither ended nor
named), and a look is bounded (20 seconds for the whole table, 5 for a question about one process). A look that cannot be made is counted and said; it never ends the
run. Whatever fails in the runner itself, the tree of the command is ended all the same and the receipt says
what failed (exit 70). The signals of the runner (SIGINT, SIGTERM, SIGHUP: a pane closed) are handled until the
tree is ended. The receipt (stderr, at every end) says the limit and its kind, how long the leader ran,
how the run ended, the exit, and every process the runner ended or could not verify.

A hook of the tests: with `RUN_BOUNDED_TEST_FAIL_AFTER=<ms>` in its environment the runner fails by itself once
its command runs; it is how a row proves the paragraph above through the real script.

**S2, `scripts/heavy-run.ts`.** `take --label "…" --timeout 6h -- <command>` waits its turn, runs the command
through the runner, and frees the lock. `status` says the holder and the queue. `release` frees the lock of a
holder that DIED and refuses one that lives (nothing of another process is stopped: stop it by its pid, it
frees the lock as it ends). `acquire --as <pid>` and `release --as <pid>` are the engine's way in. The lock is a
directory made alone (`mkdir`): `~/.heavy-run/holder`, with the pid, the start time, the label, the worktree
and the moment of the holder. A holder is dead when its pid is gone or the same pid has another start time; it
is taken over under a guard (`holder.takeover`) that one taker makes alone, with a warning. The waiters register
under `queue/<number>-<pid>`, in order of arrival; only the first takes a free lock; a newcomer registers behind
those that wait. A waiter that is stopped leaves the queue. A look that cannot say (`ps` does not answer) keeps
the lock where it is. So does what is not KNOWN to be ended: the lock of a dead holder is taken over only when
every process of what it ran is known gone. What a takeover cannot verify (a process still ours after SIGKILL, one
that got no signal) is written in the file `unverified` of the holder's folder and ended by its pid and the start
time that was seen at the next look; `status` says how many are not known to be ended, and `release` refuses while
one is there. A limit that is named: a tree is found by its leader; when the table cannot be read at the look that
ends the leader, only its group is signalled, and a process of the run that was in a group of its own is neither
seen nor ended. The hours of `status` are those of the machine.

**The engine.** `heavyLockOf` (a file in the workspace of the run) is replaced by `underHeavyLock`: the final
checks call `heavy-run.ts acquire --as <pid of the engine>` BEFORE the reservation of `final.1`, run, and call
`release --as`. A run WAITS its turn in the queue of the machine, outside the time of the request (a wait inside
the command would be spent inside the one request of the final checks). A run is paused (exit 3, nothing
launched) only when the lock could not be taken at all. The flag `--heavy-lock` (a file) becomes
`--heavy-lock-dir` (a folder).

**The rule** is `rules/machine.md` (scope `scripts/**`, `test/**`, `adws/**`), and the usage text of both scripts.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | A test file that loops forever inside its own test ends at its limit: exit 124, in the seconds of the limit, and nothing of it is alive (red first: without the runner Bun's own `--timeout` does not end it) | `test/unit/run-bounded.test.ts`, "a test file that loops forever ends at its limit"; the red: record, M-1 |
| C-2 | A child that ignores SIGTERM ends by SIGKILL, five seconds after SIGTERM at the least (the looks in between can make it longer); every process of the tree says so | `run-bounded.test.ts`, "a child that ignores SIGTERM ends by SIGKILL …", "a second signal to the runner in the grace …", "SIGHUP to the runner …" |
| C-3 | A worker of `bun test --parallel`, in a process group of its own, ends with its leader; so does a child that lost its parent before the leader ended | `run-bounded.test.ts`, "a worker of bun test --parallel …" "a child in a group of its own whose parent is gone …" and "a child born after the first look at the tree …" |
| C-4 | The exit: 124 at the limit; the exit of the command when it ends by itself; 128 + the number of a signal; 127 when the command cannot be started; 143 or 130 when a signal ends the runner | `run-bounded.test.ts`, "the other ways out" |
| C-5 | The receipt, at every end, says the limit and its kind (4 minutes a file, 40 a suite); when the runner ended something it names each process with pid, parent, group, start and command | `run-bounded.test.ts`, "the receipt writes the tree of the pids …", "the limit by kind in the receipt …", "the receipt: the limit and the kind …", "a command that cannot be started …", "a failure of the runner while it is ending the tree, the leader still alive …" |
| C-6 | A process is signalled by its pid only when its start time is the one that was seen; a wait is measured in real time; a read of the table that fails is said in the receipt | `run-bounded.test.ts`, "a pid whose start time is not the one that was seen is not signalled …" (this test stands in as the other process), "between SIGTERM and SIGKILL …", "alive and started …", "the receipt: …"; the code `endTree`, `waitGone`; record M-3 |
| C-7 | The lock is a directory made alone that holds the pid, the start time, the label and the worktree of its holder; one by machine in `~/.heavy-run`; another folder by `--lock-dir` or by `TMAX_HEAVY_LOCK_DIR` | `test/unit/heavy-run.test.ts`, "the folder of the lock …", "what a folder holds …", "status: …" |
| C-8 | Two runs started together run one after the other, in order of arrival: at no moment do two overlap (a stand-in under the lock writes its start and its end; the rows read them) | `heavy-run.test.ts`, "at no moment do two heavy runs overlap …", "in order of arrival …", "a run that arrives does not pass a waiter …" |
| C-9 | The lock of a killed holder is taken over, with a warning; the same pid with another start time is dead; a holder that lives holds; `status` marks what is dead; a record is read only whole (its pid is written last) | `heavy-run.test.ts`, "the lock of a killed holder …", "a holder that lives holds …", "the same pid with another start time …", "two takers of one dead lock at once …", "a holder folder whose writer never wrote …", "a taker removes only the dead holder it saw …", "the guard is one taker's alone …", "a record is read only whole …", "a record is written whole before it can be read …", "a writer whose folder is stolen while it is written lands its writes in no folder of another …", "the pid of a record is made alone …" |
| C-10 | `status` says the holder and the queue in order; `release` frees a holder that is gone and refuses one that lives; the holder frees the lock on every way out (by itself, by the limit, by a signal); a holder whose pid was killed alone is taken over, and only the run that `take` started is ended with it | `heavy-run.test.ts`, "the holder frees the lock …" (three rows), "release frees the lock of a holder that is gone …", "the lock of a killed holder is taken over …", "a takeover takes the lock only when what the dead holder ran is KNOWN to be ended …" |
| C-11 | The engine's lock and the script's lock are ONE: a run of the script holds it, the final checks of the engine wait and begin after it; the final checks hold it, a run of the script waits. Two runs of the engine do not overlap and the second waits, not pauses. That closes #513 | `test/unit/adw-flow.test.ts`, "the lock of the engine and the lock of the script are ONE …", "the final checks of two runs do not overlap …" |
| C-12 | A test never takes the lock of the machine: the script is started in one door of its test file, and a row keeps it so; the engine, under its test hooks, pauses a run that names no folder of its own before its final checks | `heavy-run.test.ts`, "a test never takes the lock of the machine …"; `adw-flow.test.ts`, "a test never takes the lock of the machine: …" |
| C-13 | `acquire --as <pid>` holds the lock for another process and gives up only when that process is KNOWN to be dead (a look that cannot say keeps the wait); `release --as` frees it, and removes nothing for another pid | `heavy-run.test.ts`, "acquire and release" (three rows), "the wait of acquire does not give the lock up while the process it is for is not KNOWN to be dead …", "the first look of acquire waits while the pid lives …", "live, dead, unknown …" |
| C-14 | The rule is in a file: one heavy run at a time; a heavy run goes through `heavy-run.ts take`; a test command goes through `run-bounded.ts`; and in the usage text of the two scripts | `rules/machine.md`; the usage text of the two scripts; the README of the engine names the lock of the machine |
| C-15 | The two scripts run under Bun 1.3.9, the Bun of the panes of the engine | record, M-6 `(record)` |
| C-16 | The typechecks of the repository pass with the scripts and their tests; the bundle of the engine is built by `adws/engine/build.sh` with `purs` 0.15.16; the tests of the engine pass | record, Evidence `(record)` |
| C-17 | A replay of the mutation M06 of #505 (a test of `bun test --parallel` that loops, under the limit of one file) ends in four minutes, by the runner | record, M-2 `(record)` |
| C-18 | The runner is never what leaves a process behind: a look at the processes that cannot be made does not end the run (it is counted and said, and the group is ended all the same); when the start time of a process cannot be read it is not signalled by its pid and the receipt names it; when the runner itself fails, the tree of the command is ended and the receipt says what failed (exit 70), also when the failure comes while the tree is being ended | `run-bounded.test.ts`, "when the runner itself is in trouble" (four rows), "endTreeOfPid never says SIGKILL of a row that was not there …", "endTreeOfPid ends a leader that does not lead its group by its pid …"; record, M-17 |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The scripts that start a process for a tab's run (the piece adds two) | 2 new: `scripts/run-bounded.ts`, `scripts/heavy-run.ts` | `ls scripts/*.ts`; both carry the rule in their usage text |
| The places the engine took its own heavy lock | 1, replaced: `launchCheck`, stage `final` (`adws/engine/src/ADW/Flow/CLI.purs`) | `rg -n "heavyLock|underHeavyLock|heavy-lock" adws/engine/src` |
| The tests that name the engine's heavy lock | 3 rows in `test/unit/adw-flow.test.ts` | `rg -n "heavy" test/unit/adw-*.test.ts` |
| The gates of the tabs that read the load (they go when the lead tells the five tabs to take the lock) | 5, outside this piece: `GRADE/500/end/suite-when-quiet.sh`, `GRADE/503/end.sh`, `GRADE/504/gate.sh`, `GRADE/guard2/quiet-then.ts`, the engine's `run-suite.ts` | RFC-060, "Problem", 2; none is a file of this repository |
| The rows of the two test files | 36 + 38 | `rg -c '^\s*test\(' test/unit/run-bounded.test.ts test/unit/heavy-run.test.ts` |
| The places the runner signals a process by its pid | 3 functions, each with a check of the start time right before the signal: `signalTree`, `endFast`, `endTreeOfPid`. A signal to a GROUP goes by the pid of a leader known to lead it: the runner's own unreaped child (`signalTree`, `endFast`), the pid-and-start pair of the holder's record (`endTreeOfPid`: measured when the table can be read, blind when it cannot) | `rg -n "process\\.kill\\(" scripts/run-bounded.ts` gives 5 lines: the question whether a pid lives (signal 0), `signalGroup`, `signalPid`, two in `endTreeOfPid` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the text. Each is
built on its recommended option and goes on ("Recommended options at once").

- **Q-1 (asks)** The folder of the lock in the home. The user decided "a fixed folder of the home"; its name
  was not decided. (a) `~/.heavy-run` — a name of the machine, not of one project, since the other projects of
  the machine can take the same lock; (b) a folder under the configuration of tmax (`~/.config/tmax/…`).
  Recommended: (a). State: open, built on (a).
- **Q-2 (asks)** What the engine does when the lock of the machine is held. (a) it WAITS in the queue, with no
  end to the wait, and is paused only when the lock cannot be taken at all; (b) it waits a bounded time (as
  its old lock waited two seconds) and is paused after. Recommended: (a): who runs is decided by the lock
  alone, and a paused run is a run somebody has to open again (#519). State: open, built on (a).
- **Q-3 (asks)** How long a run may hold the lock when `take` is given no `--timeout`: (a) six hours, the
  example of the RFC; (b) forty minutes, the limit of a suite. Recommended: (a): a mutation walk is longer than
  a suite. State: open, built on (a).
- **Q-4** The rule is in `rules/machine.md`; a line in `CLAUDE.md` and in `docs/learnings.md` is the lead's,
  by the word of the user (the order forbids this tab to edit them). Recommended: leave to the lead. State: open.

## Out of this piece

- `adws/engine/src/ADW/Host.js` (`runObserved`, `child.kill("SIGTERM")`): a deadline of the engine ends the
  LEADER of a command alone; the workers it started in a group of its own stay. The same class as S1, inside
  the engine. For the lead to file.
- `scripts/run-unit-tests.ts` (`child.kill("SIGKILL")` after the summary, and the kill of an inactive batch)
  ends the child alone. Whether workers of the child are alive at that moment was not measured here; a
  worker is in a group of its own when there is one (record, M-5). Under `run-bounded.ts` the runner ends
  what a batch leaves and names it. For the lead to file.
- `ps -o … -p <a list of pids>` costs about two seconds on macOS for three pids (measured: record, M-3). It
  is a fact of the machine, for whoever writes a watcher (piece 2, S4).
- `bun test` (Bun 1.4.5, macOS) runs at UTC whatever the zone of the machine is (record, M-20): a row that compares
  an hour with the hour Bun gives in the test sees UTC. The runner's own rows are at UTC too. For the lead to file.
- The engine's own checks (the ones a run starts under `acquire --as`, not its final checks) are named by no
  holder: no record can name a run its process did not start. They are covered while the engine lives (its
  pid is in the lock), and closed for good when those checks go through `take`. For the lead to file.

## Where the rest is

- The record of the run: `RECORD-533-machine-owner-p1.md`.
- The order of the tab: `RFC060-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/533/` (not committed).
- The RFC: `docs/rfcs/RFC-060-one-owner-of-the-machine.md`. Piece 2 (S3, S4, S5) follows under the same issue.
