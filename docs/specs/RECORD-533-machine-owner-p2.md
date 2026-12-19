# RECORD-533 (piece 2) — the record of one owner of the machine: main measured once, the watch, one grader (#533)

The history of the rounds of `SPEC-533-machine-owner-p2.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`. The record of piece 1 is `RECORD-533-machine-owner-p1.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| (none: no round ran) | | | | | |

## Measured before round 1

All on 2026-12-19, on the machine of the user (macOS, 8 cores), under the worktree `tmax.wt-533`, at the
landing of piece 1. The papers are in `GRADE/533/` (not committed).

| # | What was measured | By what | What was observed |
|---|---|---|---|
| M-1 | Is a suite of main green? The failures of main `7e69b439` by name | the kept log of the tab of #504, a suite of the tree of main at 05:54 (`tmax-lead-captures/grading-scripts-of-wt-504-2026-12-19/GRADE/504/end/full-suite-main.log`); the comparison by `GRADE/533/compare-suite.ts` | No. 8,987 pass, 28 fail of 9,026. The suite of the branch of piece 1 on the same main (`GRADE/533/evidence/suite-short.log`): 9,139 pass, 21 fail; by name 21 red on both, 0 new, 7 red on main and green on the branch. The sweep of main: 3 playbooks red; the sweep of the branch: 2, both among the three. So a branch that lands runs a suite of main to learn 21 names a file could have told it. |
| M-2 | Does the length of the private temp folder change the suite? | the same suite twice on the same head `cb47fad5`: `TMPDIR` of 67 bytes (`GRADE/533/evidence/suite.log`), then 55 bytes (`suite-short.log`) | Yes. 80 failures, then 21. The 59 others: 49 rows of #504, by their own refusal: `the socket is too long for the kernel` (a socket path over 100 bytes: the folder of the wrapper adds 23, the row's own 13); the other 8 names did not fail in the second run (why was not measured). The duration: 31 min 6 s, then 23 min 33 s. |
| M-3 | Does the engine's whole flow file pass? | through the wrapper of the suite on that one file, twice (`GRADE/533/engine-flow-load100.log`, `GRADE/533/evidence/engine-flow.log`); under Bun alone with the options of the wrapper (`engine-flow-direct.log`) | Under Bun alone: 49 of 49 in 195.73 s. Through the wrapper: exit 1 twice — `produced no output for 120s`, at a load of 100 and at 31. The wrapper prints a dot when a test ends, and no test of the file ends in its first 120 s. |
| M-4 | The load of the machine when the lead gave it (05:31) | `uptime` and `ps -r` at 05:46, 05:48, 05:55 | 149 at 05:46; 98 at 05:48; 12 at 05:55. Not of tmax: a build in `mkonline`, three `pocketbase serve` of a test in `baabi`; one test file at a time of the tab of #506. The order's gate before a heavy run (a load under 10) was false; the heavy runs went on by the word of the lead and were judged by their results. |
| M-5 | What the sweep leaves in a worktree | `git status --short` after the sweep | Two entries in the root of the worktree: `test-markdown-full.tex` and `daily/2026-12-19.md` (the playbook `tmax-use/playbooks/markdown.yaml`), written at 08:29. Removed by their exact names. |
| M-6 | How a refusal of the model reads | the word of the lead of 02:58 and of 07:58 | "The usage limit of GLM (429 [1308]) stopped the tabs and the lead from about 00:39 to 02:55; it is over now" and "the reset was 07:56:24": the tabs learn that a limit is over only when the lead tells them. |

**Correction of M-1 (2026-12-19, 09:38):** the kept log of #504 is the suite of the tree of main at `00075f52`, not
`7e69b439` (its `chain.launcher.log`, line 1; the duration agrees). The numbers of the row stand. See "Built
before round 1".

## Built before round 1

On `issue-533`, on main `77012482` (the merge base: main did not move between the two pieces). The logs are in
`GRADE/533/p2/` (not committed).

| Commit | What it did |
|---|---|
| `3c1d19d7` | S5: the section "The grader and the severity" in `rules/specs.md` (three sentences), with its row. The row was red on the file without the section (`red-s5.log`) and green after (`green-s5.log`). |
| `6ddde5db` | S3: `scripts/main-baseline.ts` (`make`, `compare`, `alone`) with 18 rows (`red-s3.log`: the module was not there). |
| `78973e2b` | S4: `scripts/lead-watch.ts`, `scripts/lead-watch.plist.template`, with 17 rows (`red-s4.log`). |
| `968aea57` | Rows the walk needs: a summary that does not add up, a sha on a later line, the usage of `--from-log`, 60 as a number, six parts of a model of a wrong shape, and the row that keeps every row the spec cites by its name. |
| `dcc07af6` | The rows the first walk asked for: a sweep under the runner is a test too; a run is said once; the command of install read whole; no placeholder left; `--live` from the command line reads the lock of the test. |
| `0628c7c7` | `make` names the folder of the lock to its suite (fault 5 below), with its row. |

**The faults the rows and the walks found before any grader saw the piece, and what closed each:**

1. The chain of `make` gave the file of the runner to the lock as the program to start (exit 127, "could not be
   started"), and a baseline was WRITTEN all the same, from text that the receipt of the runner prints into the
   log. Closed in `6ddde5db`: the chain starts the runner with Bun, and a suite that did not end by itself (six
   exits of the runner: 124, 127, 129, 130, 143, 70) writes nothing and keeps its log.
2. The line of a failure was read from the output of the run alone. `bun test` prints its `(fail)` lines and its
   counts on the ERROR output when the two are separate pipes (measured 2026-12-19 at 09:03). Closed in
   `6ddde5db`: both streams are read.
3. The count lines of a real log start with a space (` 8987 pass`): the reader found none. Closed in `6ddde5db`.
4. A file that is not JSON was read as a model with nothing in it: a reason is an object too. Closed in
   `78973e2b`.
5. The suite of `make` took its lock under the PRIVATE home of its trio: the lock of piece 1 lives under the
   home. So `make`, as first written, would never have taken the lock of the machine. Closed in `0628c7c7`: the
   folder of the lock is read from the environment of `make` and named to the chain.

**The walks of the mutants** (`GRADE/533/p2/mutations.ts`, its mutants in `mutants.txt`, a plain text file):

| Walk | Head | Mutants | Killed | The ones that lived, read against the code |
|---|---|---|---|---|
| 1 (`mutations-walk-1.log`) | `968aea57` | 93 | 87 | B-08, W-33, W-39: mutants ill-chosen (a line no first line can exercise; a name the usage keeps elsewhere). W-11: equivalent for the rows, because the command line of a runner names the `bun test` it runs. W-12, W-46: rows missing. |
| 2 (`mutations-walk-2.log`) | `dcc07af6` | 96 | 95 | B-08: equivalent (the anchor at the start of the text was kept). |
| 3 | `0628c7c7` | 98 | under the lock of the machine, in the queue behind the chain of the manuals tab when this was written: its count goes here when it ends | |

**Slips of the tab before round 1** (none touched anything of the user):

1. At 09:05 the private trio was held in a shell variable in front of one typecheck: zsh does not split it, so
   `tsc --noEmit` ran under the real HOME and the real TMPDIR. No call of tmax was made and nothing was written.
   Since: the trio is typed in front of each call, or the call goes through `GRADE/533/typecheck.sh`.
2. The first two walks (09:27:00 to 09:28:47, 09:30:45 to 09:33:53) and the first start of the measure of main
   (09:32:23 to 09:33:50) had a private HOME typed in front of `heavy-run.ts take`. The lock was taken under that
   home, and they ran BESIDE the heavy chain of the manuals tab (holder of the machine since 09:21:59): three
   heavy runs at once, twice. The measure was stopped by SIGTERM to its `take` (pid 31240, its start time read
   first) and wrote nothing (`baseline-make-77012482-stopped.log`). Since: `take` runs under the home of the
   machine and the trio stands in front of the inner command (`walk.sh`); and fault 5 above is closed.
3. A launcher went up two levels and landed in `GRADE/`: nothing started.
4. Mutants of the walks left six trio folders (`mb-…`, an empty home in each) under the temp folder of the user.
   Each was removed by its exact name, in a command of its own, at 09:35.

**Thirteen stand-ins of the rows of piece 1 were alive with parent 1** (started 00:32 to 05:40): the two
stand-ins of `test/unit/heavy-run.test.ts:72` and `test/unit/run-bounded.test.ts:74` to `:114`. Each was ended
by its pid after `ps` said its start time and its whole command line (`end-stand-ins.log`, 09:40:47).

**The first real uses** (`real-use.log`, on `0628c7c7`): a baseline read from a kept log; the same command again
(nothing runs); the suite of piece 1 compared with it: 21 as on main, 0 new, 7 gone; the watch on the machine
by `--live` (nothing to say at 09:40).

**Correction of M-1 (2026-12-19, 09:38).** The kept log of the tab of #504 is the suite of the tree of main at
`00075f52` (the main BEFORE #504 landed), not `7e69b439`. Its own papers say so: `chain.launcher.log`, line 1
("the tree of main in the throwaway worktree at 00075f52"), and the duration agrees (04:26:10 to 04:56:24 is 30
m 14 s; the log says 1812.99 s). The hour 05:54:19 of every file of that folder is the hour the lead COPIED them
into the captures, not the hour of a run. The numbers of M-1 stand. The baseline was made for `00075f52`, from a
copy of the log whose first line names that head and says where it is known from (the kept log is not changed).
The order and the first handoff named `7e69b439`: that was wrong. No suite of main was ever run at `77012482`
(the suite of piece 1 ran on its own branch): its baseline is made by the first real `make` by a suite, in a
throwaway worktree of this tab at that sha, under the lock (`heavy-1-baseline.sh`).

**Lessons of the build (for `docs/learnings.md`, which the tab does not edit):** the reader of a live run reads
BOTH streams of `bun test`; the folder of the lock follows HOME; the mtime of a captured file is the hour of the
capture; a replacement text with an escape in it is a plain file or the Edit tool, never a string in a heredoc;
the walk's `--check` says which rows no mutant names.
