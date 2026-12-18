# RECORD-506 — the record of the run of the private HOME for the daemon of the harness (#506)

The history of the rounds of `SPEC-506-private-home-for-the-harness-daemon.md`. A section is added
after each round, and a line by finding in the table; nothing that is written is reworded, but for
the Status of a finding, which each round brings up to date. A correction is a new line that says
what it corrects. This file is never read whole in a round: a round reads the spec, the section of
the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | The finding | Status |
|---|---|---|---|---|---|

## Measured before round 1

All on `main` `200263b4` (the tree before the piece), on 2026-12-18, with a private socket, a
private `TMPDIR` and a private `HOME` standing for the home of the account — typed in the scripts;
the real home of the account is never named to a daemon. One daemon at a time: light runs.

| What | Result | Log |
|---|---|---|
| Does the init file of the home run in the daemon of the harness? | YES. The sentinel file defined a function; the daemon answered 42 to a call of it | `GRADE/guard2/506/measure-1.log`, line 1 |
| What is written under the home by the start of the daemon? | `~/.config/tmax/messages.log` (274 bytes) and 150 files of Bun's cache of transpilation (`~/Library/Caches/bun/@t@/*.pile`) | the same log, line 2 |
| Is the saved workspace of the home read or written? | NO, neither. The harness isolates it since BUG-61: the workspace folder of the instance is `<socket>-ws`; after the close it holds `default.json` and its copy. The sentinel file of the home (not JSON) is as it was: had it been read, an error would have come | the same log, lines 3, 8 and 9 |
| What is written under the home by a file opened and saved, and by the close? | `messages.log` grows (1282, then 1511 bytes); nothing else | the same log, lines 6 and 7 |
| What does a private `HOME` cost the daemon? | Nothing measured: 3.3 to 4.6 seconds to the first answer in all three ways (the same private home again; a new one each time; a new one with `BUN_RUNTIME_TRANSPILER_CACHE_PATH` naming a warm folder), eight fresh daemons by way, under the load of the machine (another tab's suite was running) | `GRADE/guard2/506/measure-2.log` |
| Does the embedded instance run under the home of the caller? | NO. `tmax-use/src/embedded-instance.ts` spawns with `HOME=<an isolated folder>` (read in its source, lines 14 to 99) | — |
| Does the unit suite run the tests of the harness? | NO. `scripts/run-unit-tests.ts` lists `test/unit/*.test.ts` at the TOP level only (493 files, less the `adw-*`: the suite says 458); the 14 files under `test/unit/tmax-use/` are of no suite | — |
| Are those files green? | NOT all: run alone on the tree of `main` `200263b4`, `instance.test.ts` has 3 rows red (a fake spawn never makes the socket; the launch polls 400 × 100 ms; the rows allow 15 s) and `client.test.ts` has 1 (a result not trimmed) | `GRADE/guard2/compare/r506-1/TABLE.md` |
| What else of the harness process reaches the daemon? | Everything in its environment, as before: in a unit test the preload names `TMAX_LOG_PATH` for the process, and the daemon's log goes there | `src/editor/log-persist.ts`; `bunfig.toml` |
| RED, SEEN on the tree before the change | The three rows of the piece failed on what they judge: the marker of the stand-in was found through `~` by the daemon (its HOME was the stand-in); the marker of the private home was not found; the recorder was given the HOME a caller asked for | `GRADE/guard2/506/red-1.log` |
| After the change: the stand-in after a start, a file opened and saved, and a close | UNCHANGED (its 3 files); the init file did not run; the folder of the instance (workspace, private home) was gone after the close | `GRADE/guard2/506/measure-1-after.log` |
| Does any source read `XDG_CONFIG_HOME`? | NO (`rg` over `src`). The init file is `$HOME/.config/tmax/init.tlisp` | — |

**A correction of the text of the issue:** it says the daemon of the harness "writes the workspace
back (the damage of #504)". The measure says the harness's daemon does not read or write the
workspace of the home since BUG-61. What it does under the home of the caller today is the two
lines above: it RUNS the init file of the account, and it WRITES its messages into the log of the
account.

## Rounds

## Round 2 — 2026-12-18

- **Head:** `7ed92f66`, "docs(specs): RECORD-506 — round 1: 5/10 by codex, its coach's 13 lines; the fix by class (a launch keeps what it made only when it succeeds)".
- **Grader:** codex, at its default model.
- **Verdict:** C-1 NOT MET; C-2 MET; C-3 NOT MET; C-4 NOT MET; C-5 DEFERRED; C-6 DEFERRED. `GRADE: 5/10`.
- **Coach:** codex. 18 lines: the five findings of the grader and thirteen members. Its whole answer is `GRADE/guard2/506/round-2/COACH.md`.
- **Classes:** (1) preparation destroys state without establishing that its owner has exited (F-14, F-19, F-20, F-21: HIGH — the sweep-up erased a living daemon's home); (2) an acquisition failure discarded its rollback or its errors (F-15, F-22, F-23); (3) rows that claimed folder guarantees they never asserted (F-16, F-25, F-26); (4) a survival said to nobody (F-17, F-27, F-28); (5) census lines wider than their evidence (F-18, F-29 to F-31).
- **THE RULE of the fix (`26f61292`):** preparation never touches what a living daemon holds. The sweep-up asks the socket itself (connect, then ping); something that answers is a daemon still there — said, and kept. A handle's second close answers the first close's result (the memo holds the run's promise). The launch's rollback removes what it acquired itself. The runner says the survival as its own step. The benchmark removes nothing of the instance.
- **Measured for the fix:** `ping()` without `connect()` answers false on a LIVE daemon (probe-ping5.ts); a plain listener that accepts and says nothing makes the ping time out and answer false in 3 s (probe-listener.ts) — the row plants a protocol-speaking listener; a `tmaxclient --ping` child had exit-code lies on no-listener paths (the probe is the rpc client in process, imported from PROJECT_ROOT: a relative import resolved into the tab's script folder).
- **One daemon left behind by the tab's own probe** (a child the probe abandoned mid-scenario, verified by its command line and start time): killed by pid; its folder removed by its exact name. The rows leave nothing (F-26).
- **Red first:** each new row was run against the tree before its fix in the passes of the day and failed on what it judges (the last pass: 12 pass, 6 fail on the tree of `7ed92f66` plus the first half of the fix; the final pass on the fix: 18 pass, 0 fail).
- **Tokens (bytes / 4):** prompt 4641, spec 5500, verdict 1141, coach prompt 2184, coach 3201.
| F-1 | 1 | C-1 | HIGH | a failed launch had no teardown: a spawn that failed left the private folder behind; a daemon that never answered kept running with no handle; a fixed socket got no cleanup at all | fixed `b4cfa403`, to judge in round 2 (the launch is ONE acquisition: every failure unwinds — the child stopped exactly once, the folders removed, the error kept) |
| F-2 | 1 | C-1 | MEDIUM | the launch ignored a failure to remove the old folders or to make the home, and spawned anyway: a daemon could run over what an old folder holds | fixed `b4cfa403`, to judge in round 2 (only absence is tolerated; everything else fails the launch before anything is spawned; a row with three ways) |
| F-3 | 1 | C-1 | MEDIUM | the teardown removed the folders without the exit of the daemon confirmed | fixed `b4cfa403`, to judge in round 2 (the folders go after the exit; a daemon that does not exit is SAID (`daemonStillRunning`) and its folders are kept; rows with a child double: clean quit, exits on kill, never) |
| F-4 | 1 | C-2 | MEDIUM | the row said the workspace is written but checked only that the folder exists: an implementation that wrote nothing would pass | fixed `b4cfa403`, to judge in round 2 (a `workspace-save` through the real daemon; the file in the folder is read and holds the buffer that was opened) |
| F-5 | 1 | C-4 | LOW | no row gave `TMAX_WORKSPACE_DIR` in an environment: the caller's precedence was not proven | fixed `b4cfa403`, to judge in round 2 (the real-spawn row names it; the workspace is saved in the caller's folder, not in the derived one) |
| F-6 | 1 (coach) | C-1 | HIGH | an asynchronous spawn failure was read as a successful acquisition: the error came forty seconds later as "not responsive"; the old rows could not see it (a recorder that always answers) | fixed `b4cfa403`, to judge in round 2 (the spawn settles on its `spawn` event or on its own typed error; a row through the REAL spawn with a folder that does not exist) |
| F-7 | 1 (coach) | C-1 | HIGH | a failure thrown after the daemon was started (the client cannot be made, the wait throws) bypassed the rollback | fixed `b4cfa403`, to judge in round 2 (the wait and the client are inside the boundary; two rows: a client that throws, a wait that throws; the child stopped exactly once) |
| F-8 | 1 (coach) | C-1 | MEDIUM | a stale socket or a stale folder that could not be removed let a daemon reuse a former instance's state | closed with F-2 |
| F-9 | 1 (coach) | C-1 | MEDIUM | a folder that could not be removed was reported as a successful teardown | fixed `b4cfa403`, to judge in round 2 (the folder that stays is NAMED in the error; the other folder still goes; the row) |
| F-10 | 1 (coach) | C-1 | HIGH | the runner removed the folder of a run whatever the harness answered: over a daemon that is still there, the folder of a living daemon was erased | fixed `b4cfa403`, to judge in round 2 (the four places go through ONE `finishRun`: the folder goes when the daemon is gone and the socket was the sweep's; a row for every case, and a pin that counts the places) |
| F-11 | 1 (coach) | C-2 | LOW | the log of the messages was proven by its existence: an empty log passed | fixed `b4cfa403`, to judge in round 2 (the log is read: it holds the file the daemon opened) |
| F-12 | 1 (coach) | C-2 | MEDIUM | a call that failed on its way satisfied the negative proofs: a transport failure was read as isolation | fixed `b4cfa403`, to judge in round 2 (the two proofs are functions that refuse everything but the exact answer of a daemon that answered; a row of what they accept and refuse) |
| F-13 | 1 (coach) | C-2 | LOW | the snapshot of the stand-in saw neither a change of content at the same size, nor a folder that appeared; the promised log of the account was not planted | fixed `b4cfa403`, judged round 2 (the verdict of round 2 found none of the rows of round 1 again) |
| F-14 | 2 | C-1 | HIGH | the sweep-up of a launch (the teardown without a child) unlinked the socket and removed the folders of a LIVING daemon left on the path by a former instance — a second launch erased a first's home and workspace, and defeated the `daemonStillRunning` mark on the next launch | fixed `26f61292`, to judge in round 3 (the sweep-up PINGS first: connect, then ping; a daemon that answers is said and nothing of it is removed; a path with no listener is swept) |
| F-15 | 2 | C-1 | MEDIUM | the failures of an acquisition discarded their rollback, or its errors: a `mkdir` that made `-env` and failed on `home`; the spawn-failure path that discarded its own cleanup; the readiness path that discarded the stop's error unless a daemon was still running | fixed `26f61292`, to judge in round 3 (the launch's rollback removes what it acquired itself; `combine` keeps the first error and appends every rollback failure with what stayed) |
| F-16 | 2 | C-1 | MEDIUM | two lifecycle rows claimed folder guarantees they never asserted: a `finally` removed what the row was supposed to see judged, and a stop recorder counted calls instead of folders | fixed `26f61292`, to judge in round 3 (the folders are seeded and read back; the assertions stand before any cleanup of the row) |
| F-17 | 2 | C-4 | LOW | the runner swallowed the survival of a daemon when the test had failed already: the caller learned nothing | fixed `26f61292`, to judge in round 3 (the survival is its own failed step, so every reporter carries it) |
| F-18 | 2 | C-3 | LOW | the census overstated its evidence: 150 cache files (153), `measure-2.log` read as eight daemons by way (two rounds of four), the HOME readers without the macros file of the plugin runtime | fixed `26f61292` (the census says what the logs say; the measure script is named beside the log) |
| F-19 | 2 (coach) | C-1 | HIGH | the absence of the socket file was read as the absence of a living owner: the interval between the socket's disappearance and the daemon's exit was unprotected | closed with F-14 (the sweep-up asks the socket itself; nothing is removed while something answers) |
| F-20 | 2 (coach) | C-1 | HIGH | a stale instance handle could tear down a successor on the same path: a second `close` ran the stop again | fixed `26f61292`, to judge in round 3 (the memo holds the run's PROMISE — a TaskEither run twice runs twice; a row: the second close answers the first, B's socket stands, no quit sent) |
| F-21 | 2 (coach) | C-1 | HIGH | the benchmark unlinked the socket and removed the run folder after an unconfirmed exit | fixed `26f61292`, to judge in round 3 (it removes nothing of the instance, reads the close's answer, and keeps the folder over a daemon still there) |
| F-22 | 2 (coach) | C-1 | HIGH | a spawn that THREW escaped the rollback boundary | fixed `26f61292`, to judge in round 3 (the spawn is inside the boundary; thrown or Left, the folders go and the cause is kept; a row) |
| F-23 | 2 (coach) | C-1 | HIGH | a stop that threw escaped without a typed mark that the exit is unconfirmed | fixed `26f61292`, to judge in round 3 (a stop that throws is `daemonLeftBehind`; the launch error is kept beside it) |
| F-24 | 2 (coach) | C-1 | MEDIUM | a folder that could not be removed stopped the cleanup of the other | closed with F-9 of round 1 (each folder is tried independently; the failure names every folder that stayed) |
| F-25 | 2 (coach) | C-1 | MEDIUM | the never-answers row relaunching on the same path could erase the evidence of the failed rollback, and an uncreated workspace folder made its absence vacuous | fixed `26f61292`, to judge in round 3 (the folders are seeded on every spawn and the rollback is read before any relaunch) |
| F-26 | 2 (coach) | C-1 | MEDIUM | the `afterAll` of the rows removed everything unconditionally, including what a daemon still there holds | fixed `26f61292`, to judge in round 3 (the rows track what they planted; the survival is asserted BEFORE any cleanup; no real daemon of the rows is left running — the folder the recovery found was removed by its exact name) |
| F-27 | 2 (coach) | C-4 | MEDIUM | the reporters dropped a test-level teardown failure whenever steps existed | closed with F-17 (the survival is a failed STEP: every reporter carries it) |
| F-28 | 2 (coach) | C-4 | LOW | `removeRunFolder` reported success when it could not remove the folder | OPEN at the end of round 2: the folder is retained by the gate of `finishRun`; a removal failure INSIDE `finishRun` is still best-effort silent — a small issue of its own is the honest place |
| F-29 | 2 (coach) | C-3 | LOW | the census of the suite gave a stale total and omitted the tabled file | fixed `26f61292` (459 at `7ed92f66`: 494 less 34 `adw-*` less the one TABLED) |
| F-30 | 2 (coach) | C-3 | LOW | the cost census called the launch medians "the time to the first answer" and drew an unmeasured conclusion | fixed `26f61292` (launch medians and answer medians named; no conclusion beyond the rounds) |
| F-31 | 2 (coach) | C-3 | LOW | counting source files concealed destinations inside one file: `tlisp-api.ts` holds three HOME destinations, and the plugin repository was unnamed | fixed `26f61292` (three destinations named; the macros file beside them) |

## Round 1 — 2026-12-18

- **Head:** `4a71ad5a`, "docs(specs): SPEC-506 — the file of the rows is test/unit/harness-home-506.test.ts (a name that begins with tmax- is ignored by .gitignore)".
- **Grader:** codex, at its default model (its limit lifted).
- **Verdict:** C-1 NOT MET; C-2 NOT MET; C-3 MET; C-4 NOT MET; C-5 DEFERRED; C-6 DEFERRED. `GRADE: 5/10`.
- **Coach:** codex. 13 lines: the five findings of the grader and eight members. Its whole answer is `GRADE/guard2/506/round-1/COACH.md`.
- **Classes:** (1) a launch that loses what it acquired on any failure (F-1, F-6, F-7: HIGH); (2) a failure of preparation read as success (F-2, F-8); (3) a teardown that acts without the exit of the daemon (F-3, F-9), and a runner that removes a folder over a daemon still there (F-10: HIGH); (4) a row that proves a folder, not a write (F-4, F-11) and one that proves precedence by nothing (F-5); (5) a row whose negative proofs a transport failure satisfies (F-12) and whose snapshot misses a change of content (F-13).
- **THE RULE of the fix (`b4cfa403`):** nothing is removed from under a living daemon, and a launch keeps what it made only when it succeeds. The launch is ONE acquisition; the spawn settles; the teardown waits for the exit; a daemon that does not exit is SAID, and its folders — and the folder of a run — are kept.
- **Red first:** the lifecycle rows were written against the tree BEFORE the fix and were SEEN red on what they judge (`GRADE/guard2/506/files/red-1/`).
- **Not changed, and why:** the rows of `test/unit/tmax-use/instance.test.ts` and `client.test.ts` that are red alone on `main` (Q-3 of the spec: of no suite, and red before this piece).
- **Tokens (bytes / 4):** prompt 3048, spec 5240, verdict 1341, coach prompt 1159, coach 2473.

