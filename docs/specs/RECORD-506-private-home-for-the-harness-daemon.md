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

**A correction of three rows of the table above (round 3, F-52):** the rows are not reworded; a
row is not changed.
- "150 files of Bun's cache": 153 (`rg -c '\.pile' GRADE/guard2/506/measure-1.log`).
- "3.3 to 4.6 seconds to the first answer … eight fresh daemons by way": the MEDIANS of the
  launch were 3.3 to 4.6 s and those of one eval right after it 0.12 to 0.31 s, two rounds of
  four fresh daemons by way (`measure-2.ts`); no conclusion beyond these rounds is drawn.
- "493 files … the suite says 458": 494 files at the top level, less the 34 `adw-*` and the one
  TABLED file: 459 (`scripts/run-unit-tests.ts`).

## Rounds

## Round 4 — 2026-12-18

- **Head:** `4a431a7a`, "docs(specs): RECORD-506 — round 3: 2/10 by codex, its coach's 25 lines; the fix by class (nothing is removed unless the path proves that nothing listens there)".
- **Grader:** codex, at its default model.
- **Verdict:** C-1 NOT MET; C-2 MET; C-3 NOT MET; C-4 NOT MET; C-5 DEFERRED; C-6 DEFERRED. `GRADE: 2/10`.
- **Coach:** codex. 34 lines: the eight findings of the grader and twenty-six members. Its whole answer is `GRADE/guard2/506/round-4/COACH.md`.
- **Classes:** (1) one instance with two identities on the file system (F-58, F-66, F-67, F-68: HIGH — a RELATIVE socket is prepared and removed by the harness against ITS working directory, while the daemon resolves the `HOME`, the `TMPDIR` and the socket it is given against its own: a stale init file in that other folder can run, and the rollback leaves that folder behind; an EMPTY explicit socket passes the guard); (2) work that begins before its result is published (F-59: two closes that start together both see "never closed" and both run the stop); (3) a rollback that keeps ONE failure where it met several (F-60, F-69, F-70, F-71, F-85, F-86: a marked stop loses its cause, an ordinary stop followed by a failed release loses the second, a folder without its cause, an ownership check outside the typed boundary, two releases of one path, an acquisition that throws past its callers); (4) a cleanup that decides a removal without the answer of the lifecycle (F-61, F-72 to F-79: the fixtures of the rows on red — a launch that fails with the mark throws before its handle is kept; the wrapper of the unit suite, which removes its run folder on every exit over a daemon that was kept there; the measurement and probe scripts of the tab); (5) callers that do not act on what the harness typed (F-62, F-63, F-80 to F-84: the benchmark discards both answers of `finishRun`; a failed launch becomes `steps: []` in both entry points of the runner, with no survival step and no folder step; a headed or mode failure lives only in a message; an exception before the body escapes the finalization); (6) a census wider than its measure (F-64, F-65, F-87 to F-91: numbers called MEDIANS that are the third sorted observation of four; "an error would have come had it been read" — the malformed JSON is caught on listing and written to a stderr the harness discards, so an unchanged sentinel proves no rewrite and says nothing about a read).
- **Grades so far:** 5, 5, 2, 2. The bar is 9; the cap is ten (rounds 5 to 10 left).
- **The fix of round 4:** by class, after this record; its rule and its commits are written here as a new line when they are committed.
- **Tokens (bytes / 4):** prompt 9353, spec 3551, verdict 1020, coach prompt 6122, coach 5580.

**A correction of the section of round 3:** its line of tokens says `spec 6700`. Measured on
2026-12-18 at 23:50 (`git show d147927e:docs/specs/SPEC-506-private-home-for-the-harness-daemon.md |
wc -c`): the spec at that head was 10,913 bytes = 2728 tokens. The number was typed by hand, not read.

## Round 3 — 2026-12-18

- **Head:** `d147927e`, "docs(specs): RECORD-506 — round 2: 5/10 by codex, its coach's 18 lines; the fix by class (preparation never touches what a living daemon holds)".
- **Grader:** codex, at its default model.
- **Verdict:** C-1 NOT MET; C-2 MET; C-3 NOT MET; C-4 NOT MET; C-5 DEFERRED; C-6 DEFERRED. `GRADE: 2/10`.
- **Coach:** codex. 25 lines: the seven findings of the grader and eighteen members. Its whole answer is `GRADE/guard2/506/round-3/COACH.md`.
- **Classes:** (1) the absence of an RPC answer taken for the proof of an exit (F-32, F-39, F-40: HIGH — the sweep-up erased a living daemon's home when the daemon said nothing for three seconds); (2) a handle that exercises authority over a path after its ownership changed (F-33, F-41, F-42: HIGH); (3) rows that can acquire a real child they never close (F-34, F-43, F-44 — and the tab's own rows HAD: five real daemons left running); (4) a cleanup that stops at its first failure (F-35, F-45, F-46); (5) a runner that discards what its teardown says (F-36, F-47, F-48, F-49); (6) rows that prove an uncreated folder (F-37, F-50, F-51); (7) a census wider than its evidence (F-38, F-52, F-53, F-54).
- **THE RULE of the fix (`8ee04bec`, `65688259`):** nothing is removed and no quit is sent unless the path PROVES that nothing listens there. Silence is not absence. The proof is a connect refused, or no socket at the path (MEASURED on macOS: ENOENT for no file, ENOTSOCK for a regular file and for a folder, ECONNREFUSED for the stale socket of a process killed -9 and for a path under a regular file). It is asked at each step — the sweep-up, the close of a handle whose daemon is gone, the rollback of a launch — and everything else is `daemonLeftBehind`.
- **What the round cost the machine:** five real daemons of the tab's own rows were found running on the sockets of those rows, the oldest for three hours — the passes in which a refusal did not hold and the second launch spawned a real daemon nobody closed. Each was killed by its pid after its command line (the server of this worktree) and its socket (under a run folder of the tab) were read; the folders were removed by exact names. The rows can no longer do that (F-34).
- **Not closed, and said so (Q-4 of the spec):** a proof is asked and then acted on — a successor can bind in between; two launches on one fixed socket can both pass their sweep-up; a launch whose child died while another daemon answers gets a handle on that daemon. An exclusive claim of the socket closes the class; it is proposed as an issue of its own.
- **Tokens (bytes / 4):** prompt 8968, spec 6700, verdict 934, coach prompt 3707, coach 4202.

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
| F-1 | 1 | C-1 | HIGH | a failed launch had no teardown: a spawn that failed left the private folder behind; a daemon that never answered kept running with no handle; a fixed socket got no cleanup at all | fixed `b4cfa403`; judged in rounds 2 to 4: not found again |
| F-2 | 1 | C-1 | MEDIUM | the launch ignored a failure to remove the old folders or to make the home, and spawned anyway: a daemon could run over what an old folder holds | fixed `b4cfa403`; judged in rounds 2 to 4: not found again |
| F-3 | 1 | C-1 | MEDIUM | the teardown removed the folders without the exit of the daemon confirmed | fixed `b4cfa403`; judged in rounds 2 to 4: not found again |
| F-4 | 1 | C-2 | MEDIUM | the row said the workspace is written but checked only that the folder exists: an implementation that wrote nothing would pass | fixed `b4cfa403`; judged in rounds 2 to 4: not found again |
| F-5 | 1 | C-4 | LOW | no row gave `TMAX_WORKSPACE_DIR` in an environment: the caller's precedence was not proven | fixed `b4cfa403`; judged in rounds 2 to 4: not found again |
| F-6 | 1 (coach) | C-1 | HIGH | an asynchronous spawn failure was read as a successful acquisition: the error came forty seconds later as "not responsive"; the old rows could not see it (a recorder that always answers) | fixed `b4cfa403`; judged in rounds 2 to 4: not found again |
| F-7 | 1 (coach) | C-1 | HIGH | a failure thrown after the daemon was started (the client cannot be made, the wait throws) bypassed the rollback | fixed `b4cfa403`; judged in rounds 2 to 4: not found again |
| F-8 | 1 (coach) | C-1 | MEDIUM | a stale socket or a stale folder that could not be removed let a daemon reuse a former instance's state | closed with F-2 |
| F-9 | 1 (coach) | C-1 | MEDIUM | a folder that could not be removed was reported as a successful teardown | fixed `b4cfa403`; judged in rounds 2 to 4: not found again |
| F-10 | 1 (coach) | C-1 | HIGH | the runner removed the folder of a run whatever the harness answered: over a daemon that is still there, the folder of a living daemon was erased | fixed `b4cfa403`; judged in rounds 2 to 4: not found again |
| F-11 | 1 (coach) | C-2 | LOW | the log of the messages was proven by its existence: an empty log passed | fixed `b4cfa403`; judged in rounds 2 to 4: not found again |
| F-12 | 1 (coach) | C-2 | MEDIUM | a call that failed on its way satisfied the negative proofs: a transport failure was read as isolation | fixed `b4cfa403`; judged in rounds 2 to 4: not found again |
| F-13 | 1 (coach) | C-2 | LOW | the snapshot of the stand-in saw neither a change of content at the same size, nor a folder that appeared; the promised log of the account was not planted | fixed `b4cfa403`, judged round 2 (the verdict of round 2 found none of the rows of round 1 again) |
| F-14 | 2 | C-1 | HIGH | the sweep-up of a launch (the teardown without a child) unlinked the socket and removed the folders of a LIVING daemon left on the path by a former instance — a second launch erased a first's home and workspace, and defeated the `daemonStillRunning` mark on the next launch | fixed `26f61292`, found again in round 3 (F-32), fixed `8ee04bec`; judged round 4: not found again |
| F-15 | 2 | C-1 | MEDIUM | the failures of an acquisition discarded their rollback, or its errors: a `mkdir` that made `-env` and failed on `home`; the spawn-failure path that discarded its own cleanup; the readiness path that discarded the stop's error unless a daemon was still running | fixed `26f61292`; found again in round 3 (F-46) and in round 4 (F-60, F-69: a cause of the rollback is still discarded) — OPEN, to fix in the fix of round 4 |
| F-16 | 2 | C-1 | MEDIUM | two lifecycle rows claimed folder guarantees they never asserted: a `finally` removed what the row was supposed to see judged, and a stop recorder counted calls instead of folders | fixed `26f61292`; judged in rounds 3 and 4: not found again |
| F-17 | 2 | C-4 | LOW | the runner swallowed the survival of a daemon when the test had failed already: the caller learned nothing | fixed `26f61292`; judged in rounds 3 and 4: not found again (round 4 finds the class again in a failed LAUNCH: F-63) |
| F-18 | 2 | C-3 | LOW | the census overstated its evidence: 150 cache files (153), `measure-2.log` read as eight daemons by way (two rounds of four), the HOME readers without the macros file of the plugin runtime | fixed `26f61292` (the census says what the logs say; the measure script is named beside the log) |
| F-19 | 2 (coach) | C-1 | HIGH | the absence of the socket file was read as the absence of a living owner: the interval between the socket's disappearance and the daemon's exit was unprotected | closed with F-14 (the sweep-up asks the socket itself; nothing is removed while something answers) |
| F-20 | 2 (coach) | C-1 | HIGH | a stale instance handle could tear down a successor on the same path: a second `close` ran the stop again | fixed `26f61292`; judged round 3: not found again; found again in round 4 as F-59 (two closes that START together) — OPEN, to fix in the fix of round 4 |
| F-21 | 2 (coach) | C-1 | HIGH | the benchmark unlinked the socket and removed the run folder after an unconfirmed exit | fixed `26f61292`; found again in round 4 (F-62: the benchmark discards the answers of `finishRun`) — OPEN, to fix in the fix of round 4 |
| F-22 | 2 (coach) | C-1 | HIGH | a spawn that THREW escaped the rollback boundary | fixed `26f61292`; judged in rounds 3 and 4: not found again |
| F-23 | 2 (coach) | C-1 | HIGH | a stop that threw escaped without a typed mark that the exit is unconfirmed | fixed `26f61292`; judged in rounds 3 and 4: not found again |
| F-24 | 2 (coach) | C-1 | MEDIUM | a folder that could not be removed stopped the cleanup of the other | closed with F-9 of round 1 (each folder is tried independently; the failure names every folder that stayed) |
| F-25 | 2 (coach) | C-1 | MEDIUM | the never-answers row relaunching on the same path could erase the evidence of the failed rollback, and an uncreated workspace folder made its absence vacuous | fixed `26f61292`; judged in rounds 3 and 4: not found again |
| F-26 | 2 (coach) | C-1 | MEDIUM | the `afterAll` of the rows removed everything unconditionally, including what a daemon still there holds | fixed `26f61292`; found again in round 4 (F-61: the fixtures remove over an unconfirmed exit when a row is red) — OPEN, to fix in the fix of round 4 |
| F-27 | 2 (coach) | C-4 | MEDIUM | the reporters dropped a test-level teardown failure whenever steps existed | closed with F-17 (the survival is a failed STEP: every reporter carries it) |
| F-28 | 2 (coach) | C-4 | LOW | `removeRunFolder` reported success when it could not remove the folder | fixed `8ee04bec` (F-49: `finishRun` answers the failure with its path; the runner says it as a step); judged round 3: not found again |
| F-29 | 2 (coach) | C-3 | LOW | the census of the suite gave a stale total and omitted the tabled file | fixed `26f61292` (459 at `7ed92f66`: 494 less 34 `adw-*` less the one TABLED) |
| F-30 | 2 (coach) | C-3 | LOW | the cost census called the launch medians "the time to the first answer" and drew an unmeasured conclusion | fixed `26f61292`; found again in rounds 3 (F-54) and 4 (F-64: the third sorted observation of four, not a median) — OPEN, to fix in the fix of round 4 |
| F-31 | 2 (coach) | C-3 | LOW | counting source files concealed destinations inside one file: `tlisp-api.ts` holds three HOME destinations, and the plugin repository was unnamed | fixed `26f61292` (three destinations named; the macros file beside them) |
| F-32 | 3 | C-1 | HIGH | the sweep-up still deleted a living daemon's home when the daemon accepted the connection and said nothing, or had closed its socket before exiting: a ping that timed out was read as `false`, as absence; the row documented the false negative and planted a listener that answers | fixed `8ee04bec`; judged round 4: not found again |
| F-33 | 3 | C-1 | HIGH | a handle exercised authority over a PATH after its ownership changed: A exits by itself, B takes the fixed socket, A is closed for the first time — A sent editor-quit to B and removed B's socket and folders | fixed `8ee04bec`; judged round 4: not found again |
| F-34 | 3 | C-1 | MEDIUM | the refusal rows let the second launch spawn a REAL daemon when the refusal did not hold; nobody closed it, and `afterAll` removed everything | fixed `8ee04bec`; judged round 4: not found again (the fixtures of the rows: F-61) |
| F-35 | 3 | C-1 | MEDIUM | a socket that could not be unlinked made the teardown return before the folders were removed; the rollback of a failed launch skipped the folders whenever the stop answered `Left` without the mark | fixed `8ee04bec`; judged round 4: not found again |
| F-36 | 3 | C-4 | MEDIUM | a setup write or a first open that failed returned through the `finally`: the survival step the `finally` added was discarded, and the caller saw `steps: []` | fixed `8ee04bec`; found again in round 4 (F-63: a failed LAUNCH is still `steps: []`) — OPEN, to fix in the fix of round 4 |
| F-37 | 3 | C-1 | LOW | the doubles of the failed-readiness and thrown-wait rows never made the workspace folder: its absence proved no rollback | fixed `8ee04bec`; judged round 4: not found again |
| F-38 | 3 | C-3 | LOW | the committed census still said 458 collected files, 150 cache files and six daemon HOME readers | fixed `efb17064` (459 at `7ed92f66`; 153; seven readers with the macros file and the three destinations of `tlisp-api.ts`; the workspace claim narrowed to what was measured). The corrections of round 2 (F-18, F-29 to F-31) had never landed: their edit scripts failed on their own text and the commit went without them — the verdict of round 3 found it again |
| F-39 | 3 (coach) | C-1 | HIGH | two launches on one fixed socket can both pass preparation before either establishes ownership | OPEN — Q-4 of the spec: it asks for an exclusive claim held from before the preparation to after the confirmed exit, an issue of its own |
| F-40 | 3 (coach) | C-1 | HIGH | the launch made a second destructive preparation (an unlink and a sweep of the folders) after the proof, on a word the proof no longer vouches for | half fixed `65688259`: ONE destructive preparation — the sweep-up releases the path on its proof and the launch makes only the home. OPEN — Q-4: a successor that binds between the proof and the release |
| F-41 | 3 (coach) | C-1 | HIGH | the readiness and the rollback accepted another daemon as the acquired child | half fixed `65688259`: the rollback applies the ownership check of a close (the child gone and something listens: no quit, nothing touched). OPEN — Q-4: at readiness a daemon that is not the child can still be answered with a handle (the close of that handle refuses and touches nothing) |
| F-42 | 3 (coach) | C-1 | HIGH | the endpoint the daemon was spawned with could differ from the one whose resources the harness owns (an environment given to `launch` carrying `TMAX_SOCKET`) | fixed `65688259`; judged round 4: not found again |
| F-43 | 3 (coach) | C-1 | MEDIUM | the real-child fixtures discarded the evidence of a failed launch or close | closed with F-34; found again in round 4 (F-61: the evidence of a failed launch or of a close is lost before the cleanup decides) — OPEN, to fix in the fix of round 4 |
| F-44 | 3 (coach) | C-1 | MEDIUM | an expected real-spawn failure had no recovery if the acquisition unexpectedly succeeded | fixed `8ee04bec`; found again in round 4 (F-72) — OPEN, to fix in the fix of round 4 |
| F-45 | 3 (coach) | C-1 | HIGH | a stop that threw or rejected escaped the typed handling: in the sweep-up, in the rollback, in a close | fixed `8ee04bec`; found again in round 4 (F-70: the ownership check can throw outside the typed boundary) — OPEN, to fix in the fix of round 4 |
| F-46 | 3 (coach) | C-1 | MEDIUM | `combine` dropped the cause of the rollback, gave an empty socket path, and turned the mark of a daemon still there into an unmarked error | fixed `8ee04bec`; found again in round 4 (F-60, F-86) — OPEN, to fix in the fix of round 4 |
| F-47 | 3 (coach) | C-4 | MEDIUM | an exception outside the protected body, or thrown by the preliminary cleanup, bypassed the finalization or discarded its result | fixed `8ee04bec`; judged round 4: not found again |
| F-48 | 3 (coach) | C-4 | MEDIUM | a failure of a test disappeared when a teardown step was appended, and an ordinary cleanup error was dressed up as a survival | fixed `8ee04bec`; judged round 4: not found again |
| F-49 | 3 (coach) | C-4 | LOW | a folder of a run that could not be removed was reported as a clean end (F-28 of round 2) | fixed `8ee04bec`; judged round 4: not found again |
| F-50 | 3 (coach) | C-1 | LOW | two rollback scenarios shared one path and could contaminate each other | closed with F-37 (a path by scenario and by attempt) |
| F-51 | 3 (coach) | C-1 | LOW | the acquisition error branches were claimed as covered without fixtures that told them apart | closed with F-37 and F-35 (each branch has its row: the socket that never appears, the wrong answer, the client that throws, the wait that throws, the stop that throws, the stop that answers `Left`) |
| F-52 | 3 (coach) | C-3 | LOW | the evidence table of the record contradicted the census and its own correction ledger | fixed in the record with the rows of round 3; found again in round 4 (F-87: the ledger says "medians" again) — OPEN, to fix in the fix of round 4 |
| F-53 | 3 (coach) | C-3 | LOW | observations were attributed to processes and events the measurement did not distinguish | fixed `b3522529`; found again in round 4 (F-65, F-89: the claim about a read) — OPEN, to fix in the fix of round 4 |
| F-54 | 3 (coach) | C-3 | LOW | the measurement called its numbers successful answers and conventional medians | fixed `f0235be4`; found again in round 4 (F-64) — OPEN, to fix in the fix of round 4 |
| F-55 | 3 (coach) | C-1 | HIGH | the benchmark read the text of a message to infer a confirmed exit, and treated a close that threw as permission to delete | fixed `8ee04bec`; found again in round 4 (F-80) — OPEN, to fix in the fix of round 4 |
| F-56 | 3 (coach) | C-1 | MEDIUM | the acquisition of the benchmark bypassed the finalization of its run folder | fixed `8ee04bec`; judged round 4: not found again |
| F-57 | 3 (coach) | C-1 | MEDIUM | the measurement scripts of the tab discarded the answer of the lifecycle and removed their roots over potentially surviving daemons | fixed in `GRADE/guard2/506/measure-1.ts` and `measure-2.ts`; found again in round 4 (F-76 to F-79) — OPEN, to fix in the fix of round 4 |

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
| F-58 | 4 | C-1 | HIGH | a RELATIVE `socketPath` with another `cwd`: the harness prepared and removed its paths against ITS working directory, and the daemon resolved the `HOME`, the `TMPDIR` and the socket it was given against its own — two private folders for one instance; a stale init file in the other folder could run, and the rollback left that folder behind. Every row of a launch used an absolute socket | to fix in the fix of round 4 |
| F-59 | 4 | C-1 | MEDIUM | two closes that start together both saw "never closed" (the memo was assigned after an `await`): both ran the stop. The row of F-20 awaited the first close before it began the second, and could not see it | to fix in the fix of round 4 |
| F-60 | 4 | C-1 | MEDIUM | the rollback still discarded errors: a marked stop answered only the error of the readiness, and an ordinary stop followed by a failed release lost the second — C-1 asks for every failure of a rollback beside the first error | to fix in the fix of round 4 |
| F-61 | 4 | C-1 | MEDIUM | the fixtures of the real-daemon rows removed folders over exits nobody confirmed when a row was red: a launch that failed with the mark threw before its handle was kept; the row of C-2 cleared its handle before it read the answer of the close; the row of C-4 did not read it; `closeReal(undefined)` kept nothing, and `afterAll` removed everything | to fix in the fix of round 4 |
| F-62 | 4 | C-4 | MEDIUM | the benchmark discarded both answers of `finishRun`: a folder of a run that could not be removed was completely silent, and a failed close wrote to stderr and still let the successful result return. No row exercised it | to fix in the fix of round 4 |
| F-63 | 4 | C-4 | MEDIUM | a failed launch bypassed the failed steps the runner promises: the playbook answered a `Left` that became `steps: []`, even when its rollback said a daemon survived or `finishRun` said a folder stayed; the TypeScript runner made a folder step and no survival step; the pin of the four calls passed over both | to fix in the fix of round 4 |
| F-64 | 4 | C-3 | LOW | the census still called its numbers medians: `measure-2.ts` takes the sorted index `floor(4/2)`, the third of four observations, not the mean of the two middle values | to fix in the fix of round 4 |
| F-65 | 4 | C-3 | LOW | "an error would have come had it been read" had no measure: `src/core/workspace.ts` catches the malformed JSON on listing and writes to a stderr the harness discards. An unchanged sentinel proves no rewrite; it cannot say that nothing was read | to fix in the fix of round 4 |
| F-66 | 4 (coach) | C-4 | HIGH | `connect` checked one endpoint and handed another: with a relative socket the existence check, the client, its home folder and the handle were resolved in different working directories | to fix in the fix of round 4 |
| F-67 | 4 (coach) | C-1 | HIGH | readiness and the graceful quit resolved one relative endpoint under different working directories (PROJECT_ROOT for the quit, `opts.cwd` for the readiness) | to fix in the fix of round 4 |
| F-68 | 4 (coach) | C-1 | HIGH | an EMPTY explicit socket passed the guard of `launch` and `connect`, and the consumers downstream put their default socket in its place | to fix in the fix of round 4 |
| F-69 | 4 (coach) | C-1 | MEDIUM | the cleanup of the folders kept the paths that stayed and lost the cause of each | to fix in the fix of round 4 |
| F-70 | 4 (coach) | C-1 | MEDIUM | the ownership checks (`childAlive`, `nobodyListens`) could throw outside the typed boundary of a close and of a failed readiness | to fix in the fix of round 4 |
| F-71 | 4 (coach) | C-1 | MEDIUM | two releases acted on one acquired path after ONE ownership check: the real stop released, then the rollback of the launch released again | to fix in the fix of round 4 |
| F-72 | 4 (coach) | C-1 | MEDIUM | an expected failure of a real spawn lost a marked failure of an unexpected acquisition (the row judged its expectation first) | to fix in the fix of round 4 |
| F-73 | 4 (coach) | C-1 | MEDIUM | `closeReal` accepted an ordinary failure of a close in silence and lost a close that rejected | to fix in the fix of round 4 |
| F-74 | 4 (coach) | C-1 | MEDIUM | the fixture of the stale socket treated a request to kill as the confirmed exit of its holder | to fix in the fix of round 4 |
| F-75 | 4 (coach) | C-1 | HIGH | the wrapper of the unit suite (`scripts/run-unit-tests.ts`) removes its run folder on every exit and in its sweep of stale folders — over the folders of a daemon that a row kept there | to fix in the fix of round 4 |
| F-76 | 4 (coach) | C-1 | MEDIUM | `GRADE/guard2/506/measure-1.ts`: the right to remove was the default before the lifecycle had settled | to fix in the fix of round 4 |
| F-77 | 4 (coach) | C-1 | HIGH | `GRADE/guard2/506/measure-2.ts`: a later sample could remove the parent of a survivor of an earlier sample, and a sample that threw bypassed the retention | to fix in the fix of round 4 |
| F-78 | 4 (coach) | C-1 | MEDIUM | the probes of the tab (`probe-sweep*.ts`, `probe-ping*.ts`, `probe-log.ts`) discarded what a real acquisition and a real close answered before they removed their roots | to fix in the fix of round 4 |
| F-79 | 4 (coach) | C-1 | HIGH | `GRADE/guard2/506/probe-log2.ts` tore down a fabricated handle, not the child it had acquired | to fix in the fix of round 4 |
| F-80 | 4 (coach) | C-4 | MEDIUM | the benchmark said a survival of the daemon by the reason it typed, but treated a failed launch, a failed close and a close that threw each differently, and named no folder that was kept | to fix in the fix of round 4 |
| F-81 | 4 (coach) | C-4 | MEDIUM | in the runner, a headed initialization or a mode check that failed existed only in the message, and a later failed step hid it | to fix in the fix of round 4 |
| F-82 | 4 (coach) | C-4 | MEDIUM | an exception thrown before or inside the protected body of a playbook escaped the result and could bypass or conceal the finalization | to fix in the fix of round 4 |
| F-83 | 4 (coach) | C-4 | MEDIUM | the TypeScript runner accepted a failed creation of its folders in silence, and had no boundary of finalization around the work that followed the launch | to fix in the fix of round 4 |
| F-84 | 4 (coach) | C-4 | MEDIUM | the preliminary teardown (the headed session, the buffer, the temporary files) discarded its failures and its exceptions before the daemon was finalized | to fix in the fix of round 4 |
| F-85 | 4 (coach) | C-4 | MEDIUM | an acquisition that threw or rejected bypassed the conversion to failed steps and the decision on the folder, in every caller | to fix in the fix of round 4 |
| F-86 | 4 (coach) | C-4 | MEDIUM | `combine` flattened the failures of the rollback into the text of one error: a caller could not tell them apart without reading the message | to fix in the fix of round 4 |
| F-87 | 4 (coach) | C-3 | LOW | the ledger of corrections of the record repeated the statistical name it declared fixed (F-30 and F-54: "medians") | to fix in the fix of round 4 |
| F-88 | 4 (coach) | C-3 | LOW | `measure-2.ts` named its selector `median` and labelled an elapsed eval attempt as an answer; its line of the coach says too that its count of the cache is stale and that it names no baseline for the three HOME configurations — to be read against the script in the fix | to fix in the fix of round 4 |
| F-89 | 4 (coach) | C-3 | LOW | the record repeated the unmeasured claim about a read as a measured correction | to fix in the fix of round 4 |
| F-90 | 4 (coach) | C-3 | LOW | `measure-1.ts` turned the existence of a folder of the instance into a verdict that nothing was read | to fix in the fix of round 4 |
| F-91 | 4 (coach) | C-3 | LOW | the census of the HOME attributed to the snapshot an absence of reads of the snippets: the unchanged sentinel of the snapshot cannot tell a read from no read; "on use only" comes from the source | to fix in the fix of round 4 |
