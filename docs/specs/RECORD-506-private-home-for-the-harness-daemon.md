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
| F-13 | 1 (coach) | C-2 | LOW | the snapshot of the stand-in saw neither a change of content at the same size, nor a folder that appeared; the promised log of the account was not planted | fixed `b4cfa403`, to judge in round 2 (the snapshot carries the hash of the bytes and the folders; the log of the account is planted in `beforeAll`; a row proves the snapshot sees both) |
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

