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
| F-1 | 1 | C-11 | MAJOR | Under `heavy-run.ts take` a run is said HUNG TEST before it is 15 minutes past its limit: `isTestProcess` matches the `take` itself (its command line holds the whole chain), so the top of the run is the `take` and `ran` counts from the hour its WAIT began. No row of the watch holds a `take`. (Both verdicts.) | fixed after round 1, to be closed by round 2 |
| F-2 | 1 | C-2 | MAJOR | Two `make` on one head started at once run TWO suites: the file of the baseline is looked for once, before the lock; the second `make` waits at the lock, then runs the suite again; both write the same `<sha>.log` (the second truncates it under the first). (Both verdicts.) | fixed after round 1, to be closed by round 2 |
| F-3 | 1 | C-4 | MINOR | The merge base is read from the local copy of `origin/main`: nothing is fetched, and neither the output nor the usage says so; a stale copy reads the baseline of an older head. | fixed after round 1, to be closed by round 2 |
| F-4 | 1 | C-15 | MINOR | Under `--live` a folder of the lock that cannot be read is taken for a free lock (holder `null`, no waiter, exit 0): a wait is missed without a word, against the usage ("exit 2 when the model was not read"). | fixed after round 1, to be closed by round 2 |
| F-5 | 1 | C-12 | MINOR | A waiter whose pid is dead is said WAIT AT THE LOCK as if it waited, and the line does not say the pid is dead; a row pins it (pid 9). | fixed after round 1, to be closed by round 2 |
| F-6 | 1 | C-8 | MINOR | No row stands at the limit of 60 bytes: a wrong line that admits 60 or 61 bytes passes every row (the trio of the rows is 58 bytes, the folder refused far longer). (Both verdicts.) | fixed after round 1, to be closed by round 2 |
| F-7 | 1 | text | MINOR | The record: `real-use.log` is on `07696e2c` (09:44:51), not `0628c7c7` (09:40); the count of walk 3 was still open (98 of 98). | fixed after round 1, to be closed by round 2 |
| F-8 | 1 | C-8 | MINOR | A folder given by `--tmp` is measured before it is resolved: a relative path counts one byte; no row gives one. | fixed after round 1, to be closed by round 2 |
| F-9 | 1 | C-6 | MINOR | A name that fails twice in one log has no row: the two lines are made one name, `alone` runs it once, and no log of the rows holds a name twice. | fixed after round 1, to be closed by round 2 |
| F-10 | 1 | C-17 | MINOR | The Evidence of C-17 names `rules/specs.md`, "the section "Severity"": no section has that name (the rule is the first bullet of "The grader and the severity"). | fixed after round 1, to be closed by round 2 |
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
## Round 1 — 2026-12-19

- Head `07696e2c`, on main `77012482`. The grader is one for the piece: `glm-5.4[1m]`, the prompt file
  `GRADE/533/p2/prompt.template.txt` by `GRADE/533/p2/make-prompt.ts` (the order names the model; this line
  names the file).
- **Graded TWICE for C-19:** the same prompt and the same model, in two sessions started at 10:27:
  `GRADE/533/p2/round-1/grade.md` (10:27 to 10:34) and `grade-2.md` (10:27 to 10:33). **6 and 6: 0 point apart.**
- **The grade: 6 of 10, twice.** Two criteria NOT MET in both (C-2, C-11: two MAJOR findings); five MINOR
  findings in the first verdict, four in the second (two of them the same class: no row at the limit of 60 bytes).
- By criterion, in both: C-2 NOT MET, C-11 NOT MET; C-1 and C-3 to C-18 MET; C-19 and C-20 DEFERRED.
- The third walk, under the lock of the machine, on this head, before the round: **98 of 98 killed**
  (`GRADE/533/p2/mutations.log`).
- Tokens (bytes / 4): prompt 7,056 (1,764); verdict 5,617 (1,404) and 4,575 (1,144); coach: prompt 3,441 (861), answer 10,797 (2,699).
- The two verdict files start with two lines of the CLI itself (a warning about an allow rule of the settings of
  the main checkout, and a line of the model): not the words of the grader.
- **A claim of the commit `0628c7c7` corrected:** its message says the row of the lock of `make` was "seen red on
  the script before the fix". It was not run by hand against the old line: the proof is the walk (B-49 removes
  the naming of the lock, and that row fails: `mutations.log`).
- CORRECTION of "Built before round 1": `real-use.log` was made again on `07696e2c` at 09:44:51 (the line said
  `0628c7c7`, 09:40); the count of walk 3 is 98 of 98.
- **The coach** (`GRADE/533/p2/round-1/COACH.md`, `glm-5.4[1m]`, read-only; 10,797 bytes, 2,699 tokens; its
  10:35 to 10:43): one line by finding, read against the code before any fix. The classes:
  1. A reader that finds a name among the ARGUMENTS of another command and takes that process for the thing
     named (F-1). Members the grader did not report: `isRunner` (the same pattern), `limitOfRunner` (the
     options after any word ending in `run-bounded.ts`).
  2. A check made before a wait and trusted after it (F-2). Other members: the head of the tree read before
     the wait; the head read before the runs alone, which take up to four minutes each.
  3. An answer read from a local copy and named as the thing itself (F-3).
  4. A read that failed, taken for an empty answer (F-4): a `ps` that gives nothing, a folder of the lock that
     cannot be read, a waiter not read. The source is `existsDir` of piece 1 (it says "not there" on any error).
  5. A record of the lock read as a process that still lives (F-5): a dead waiter, a dead holder.
  6. A limit whose rows stand far from its edge (F-6): the trio of the rows was 58 bytes, the folder refused
     far longer; with F-8 (a path measured as spelled) and F-9 (a name twice: no row).
  7. The text (F-7, F-10).
  What the coach said the grader got wrong: the line numbers of F-7 only; the facts were right.
- **The fix, by class** — `305c01c7` (the two scripts and their rows), `f29cbb1e` (the spec: the Evidence of
  C-17, the census):
  - F-1: a process is a test by its PROGRAM (`bun`, then `run-bounded.ts`, `run-unit-tests[.ts]` or `test`, up
    to the first `--`). Rows: a run under a `take` said once, by the runner, from the start of the runner; the
    wrapper of the suite alone.
  - F-2: a guard runs under the lock, before the runner, and looks again at the file of the baseline and at the
    head of the tree; it opens the log itself alone. The tree is looked at again before each run alone. Rows:
    two `make` at once run ONE suite; a tree that moves while `make` waits; a tree that moves between two runs.
  - F-3: the last line of `compare` says where the head comes from; the usage says it. Row: the two sentences.
  - F-4: a part that cannot be read is a reason (exit 2). Row: a `ps` that is silent, a path that is not a
    folder, a record and a folder that cannot be read, from the function and from the command line.
  - F-5: a holder or a waiter whose pid is dead, or reads as another's, is not in the model of `--live`. Rows:
    the records are of processes that live; a dead one beside them is not said.
  - F-6, F-8, F-9: rows at 60 and 61 bytes, a trio of 61 bytes not made, a relative `--tmp` measured where it
    leads (by the physical path of the working folder: eight bytes longer on this machine), a name that fails
    twice.
  - F-7, F-10: the record (above) and the Evidence of C-17.
- **Seen red:** the two new rows of the watch on the script as it was committed
  (`GRADE/533/p2/red-r1-watch.log`: 0 pass, 2 fail), the fix put back at once.
- **Found on the way, by the rows:** (1) the first guard opened its log after a `shift`, when `$4` was the
  path of the runner: a suite log was APPENDED to `scripts/run-bounded.ts` (20 lines; put back from the
  commit before anything was committed; the log is opened before the shift now). (2) Five rows said "the
  folder of the lock is empty"; piece 1 keeps the folder of the queue once a waiter has registered: the rows
  say "no holder and no waiter". (3) The first measure of main had waited 55 minutes in the queue with the
  script of before this round; it was taken out by the pid of its `take` (start time read), wrote nothing, and
  is queued again after the walk on the new code.
- **The walk of this round:** 113 mutants (six with their line as it is now, fifteen new); its count goes here
  when it has run under the lock.

