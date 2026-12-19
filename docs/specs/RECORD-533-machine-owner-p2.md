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
| F-1 | 1 | C-11 | MAJOR | Under `heavy-run.ts take` a run is said HUNG TEST before it is 15 minutes past its limit: `isTestProcess` matches the `take` itself (its command line holds the whole chain), so the top of the run is the `take` and `ran` counts from the hour its WAIT began. No row of the watch holds a `take`. (Both verdicts.) | closed by round 2 |
| F-2 | 1 | C-2 | MAJOR | Two `make` on one head started at once run TWO suites: the file of the baseline is looked for once, before the lock; the second `make` waits at the lock, then runs the suite again; both write the same `<sha>.log` (the second truncates it under the first). (Both verdicts.) | closed by round 2 |
| F-3 | 1 | C-4 | MINOR | The merge base is read from the local copy of `origin/main`: nothing is fetched, and neither the output nor the usage says so; a stale copy reads the baseline of an older head. | closed by round 2 |
| F-4 | 1 | C-15 | MINOR | Under `--live` a folder of the lock that cannot be read is taken for a free lock (holder `null`, no waiter, exit 0): a wait is missed without a word, against the usage ("exit 2 when the model was not read"). | closed by round 3 (its last member was F-14) |
| F-5 | 1 | C-12 | MINOR | A waiter whose pid is dead is said WAIT AT THE LOCK as if it waited, and the line does not say the pid is dead; a row pins it (pid 9). | closed by round 2 |
| F-6 | 1 | C-8 | MINOR | No row stands at the limit of 60 bytes: a wrong line that admits 60 or 61 bytes passes every row (the trio of the rows is 58 bytes, the folder refused far longer). (Both verdicts.) | closed by round 2 |
| F-7 | 1 | text | MINOR | The record: `real-use.log` is on `07696e2c` (09:44:51), not `0628c7c7` (09:40); the count of walk 3 was still open (98 of 98). | open after round 2 (the lines still said what was true at 10:00); closed by round 3 |
| F-8 | 1 | C-8 | MINOR | A folder given by `--tmp` is measured before it is resolved: a relative path counts one byte; no row gives one. | closed by round 2 |
| F-9 | 1 | C-6 | MINOR | A name that fails twice in one log has no row: the two lines are made one name, `alone` runs it once, and no log of the rows holds a name twice. | closed by round 2 |
| F-10 | 1 | C-17 | MINOR | The Evidence of C-17 names `rules/specs.md`, "the section "Severity"": no section has that name (the rule is the first bullet of "The grader and the severity"). | closed by round 2 |
| F-11 | 2 | C-1 | MINOR | The head of the tree is looked at once, under the lock, and never again after the suite: a commit made in that tree during the suite gives a file named with the old sha for a tree that stood at two heads. | closed by round 3 |
| F-12 | 2 | C-1 | MINOR | The moment in the baseline file is when `make` starts its chain, before its wait at the lock, while the comment said "the start of the suite". | closed by round 3 |
| F-13 | 2 | C-4 | MINOR | `compare` reads the merge base from HEAD of the working folder; the head the log names on its first line is read and never used: run from another folder, it reads another baseline and says nothing. | closed by round 3 |
| F-14 | 2 | C-12, C-15 | MINOR | A holder whose liveness is unknown (a record with no start time: piece 1 says it holds while its pid lives) becomes `holder: null`; from a file a holder whose `since` is not a moment is dropped the same way: a waiter of 30 minutes is then said "behind nobody: the lock is free". The class of F-4 and F-5. | closed by round 3 |
| F-15 | 3 | C-2 | MINOR | Two `make` on one head could still run two suites, in a window of tens of milliseconds: the first wrote its file only after its chain had ended, and a second `take` looking for the lock in that window found no file and ran the suite again. | closed by round 4 |
| F-16 | 3 | C-8 | MINOR | The private trio was removed on the normal path only: a `make` or an `alone` ended by SIGINT or SIGTERM left its `mb-` folder in the temp folder of the user. | closed by round 4 |
| F-17 | 3 | text | MINOR | The record pointed at two files for the count of walk 3, and neither held it on this head (`red.log`, made again; `mutations.log`, the sixth walk). The class of F-7. | closed by round 4 |
| F-18 | 3 | C-9 | MINOR | No row gave the script a folder of the baselines inside the repository: the refusal at that door was proven by nothing. | closed by round 4 |
| F-19 | 3 | text | MINOR | A comment of the row of the trio was there twice: the draft and its replacement. | closed by round 4 |
| F-20 | 4 | C-15, C-12 | MINOR | Under `--live` a holder whose `take` is dead and whose run LIVES is taken for no holder (piece 1 reads the `run` and the rows not known to be ended before it calls a holder gone): a waiter behind it is said "behind nobody: the lock is free". The class of F-14. | open: #625 (read again by round 5: still open) |
| F-21 | 4 | C-8 | MINOR | The usage text gives as "the whole command" a chain that is not the one `make` runs: the step under the lock, which writes the file of the baseline, is missing from it. | open: #625 (read again by round 5: still open) |
| F-22 | 4 | text | MINOR | The comment of the door of the watch rows stands above `liveRecord`; `watch` has none. The class of F-19. | open: #625 (read again by round 5: still open) |
| F-23 | 5 | C-13 | MINOR | A refusal is said only when `at` and `resets` are both moments: one whose reset has passed and whose `at` does not read prints nothing, without a word. The class of F-4 and F-14. | open: #625 |
| F-24 | 5 | C-11 | MINOR | The limit of a run is read from the first runner anywhere in the tree of the run, not from the runner at its top: a child of the suite that is itself a runner gives its limit, and a healthy suite is said HUNG TEST from its 19th minute. | open: #625 |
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
| 3 | `07696e2c` | 98 | 98 | none. Its log was overwritten by the fourth walk; its count is in the prompt of round 1 (`GRADE/533/p2/round-1/prompt.txt`, its line of the walk), the one file that is not made again. |
| 4 (`mutations-walk-4.log`) | `c92dc503` | 113 | 111 | B-59, W-22: two rows too weak to tell the wrong line from the right one (a name twice with both lines in one file; a live holder only). Strengthened in `c6a4be3c`. |
| 5 (`mutations-walk-5.log`) | `c6a4be3c` | 113 | 113 | none. |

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

**The first real uses** (`GRADE/533/p2/real-use.log`: made again on each head of the evidence, and its first line names
that head and the moment): a baseline read from a kept log (`00075f52`); the same command again (nothing runs); the
suite of piece 1 compared with it, the head named by `--sha`: 21 as on main, 0 new, 7 gone; the watch on the machine
by `--live`: nothing to say at each making so far.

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
  (`GRADE/533/p2/mutations.log` when round 1 was graded; it is made again under that name at each walk:
  the count is in the prompt of round 1, `GRADE/533/p2/round-1/prompt.txt`, its line of the walk).
- Tokens (bytes / 4): prompt 7,056 (1,764); verdict 5,617 (1,404) and 4,575 (1,144); coach: prompt 3,441 (861), answer 10,797 (2,699).
- The two verdict files start with two lines of the CLI itself (a warning about an allow rule of the settings of
  the main checkout, and a line of the model): not the words of the grader.
- **A claim of the commit `0628c7c7` corrected:** its message says the row of the lock of `make` was "seen red on
  the script before the fix". It was not run by hand against the old line: the proof is the walk (B-49 removes
  the naming of the lock, and that row fails: its count, 98 of 98, is in the prompt of round 1,
  `GRADE/533/p2/round-1/prompt.txt`, its line of the walk; the log of that walk was overwritten).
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
- **The walk of this round:** 113 mutants (six with their line as it is now, fifteen new). The fourth walk
  (`mutations-walk-4.log`, on `c92dc503`): 111 of 113 — B-59 and W-22 lived: two rows too weak to tell the wrong line
  from the right one, strengthened in `c6a4be3c`. The fifth walk (`mutations-walk-5.log`, on `c6a4be3c`): 113 of 113 killed.
## Round 2 — 2026-12-19

- Head `c6a4be3c`, on main `77012482`. Main itself is `244c1b1c` since 11:24 (the landing of #470 piece 1: 21
  commits in five files, none of this piece). The grader is the one of the piece: `glm-5.4[1m]`, the prompt file
  `GRADE/533/p2/prompt.template.txt` by `GRADE/533/p2/make-prompt.ts`. Graded ONCE (C-19 was measured in round 1):
  `GRADE/533/p2/round-2/grade.md`, 13:39 to 13:50.
- **The grade: 8 of 10.** Every criterion C-1 to C-18 is MET in the verdict; C-19 and C-20 DEFERRED. Five MINOR
  findings: four new (F-11 to F-14) and F-7, still open. No criterion is not met.
- Nine findings of round 1 are closed by the grader's own reading; F-4 is closed for the cases it named, with
  one member of its class open (F-14).
- The fifth walk, before the round: **113 of 113 killed** on `c6a4be3c` (`GRADE/533/p2/mutations-walk-5.log`).
- **The crash of herdr (about 13:20) and what it left:** every shell of every tab died with it. The walk had
  ended before (11:47); its `take` stayed a DEAD holder of the lock of the machine. Both its pids were gone (read
  first); `bun scripts/heavy-run.ts release` freed the lock at 13:37 ("freed: its holder was gone") — the first
  real use of `release`. No trio folder was left under the temp folder of the user. The measure of main that had
  been queued was dropped before the crash (main had moved).
- Tokens (bytes / 4): prompt 15,949 (3,987); verdict 4,743 (1186); coach: prompt
  3,441 (860), answer 6,295 (1,574).
- **The coach** (`GRADE/533/p2/round-2/COACH.md`, `glm-5.4[1m]`, read-only, 13:51 to 13:56): one line by finding,
  read against the code before any fix. The classes:
  1. A head of a tree looked at before a long run and never again after it (F-11). Other member: `make --from-log`
     trusts the first line of a log for the whole suite — said in the usage (the caller knows).
  2. A moment stamped by the clock of the caller before a wait, for an event that happens after it (F-12): say
     less — the comment says what the moment is.
  3. A fact read from the folder the command runs in, instead of from the log the command reads (F-13): the merge
     base is that of the head the log names.
  4. What is not known read as nothing (F-14, the class of F-4 and F-5): only what is known gone or known young
     is left out.
  5. A fact about a file of GRADE written in the record from an earlier draft, and not read from the file at the
     commit (F-7).
  What the coach said the grader got wrong: none.
- **The fix, by class** — `7343c81b` (the two scripts and their rows), `7da93e2a` (the census of the spec):
  - F-11: `make` looks at the head of the tree again when the chain has ended; a tree that moved during the suite
    writes nothing (exit 1) and keeps its log. Row: a stand-in that commits in the tree during the suite.
  - F-12: the comment of the moment in the baseline file says what it is (the start of the chain by `make`; the
    start of the suite is the moment on the first line of the log). No code.
  - F-13: the merge base is that of the head the log names on its first line (else of HEAD): the same log gives
    the same baseline from any folder. Rows: the same log read from another checkout; a log that names a head the
    repository does not know is refused, the head named.
  - F-14: a record counts unless its process is KNOWN gone (under `--live`, as the lock holds on an unknown in
    piece 1); from a file, a waiter whose moment is not known is said without an age, behind the holder whatever
    its moment says. Rows: both.
  - F-7: the placeholders of this record are filled with this section (the row of walk 3, the real uses, the
    count of the walk of round 1); the correction line of round 1 is removed: its two facts are where they
    belong. From this round on, the walk runs BEFORE the section is written, so no count is left "to go here".
- **The walk of this round:** `THE WALK: 118 of 118 killed; ALIVE: none; NO ROW: none; ended by pid, as left behind: /var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-xG497C ; /var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-bG0x37 ; /var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-LqZVrx` on `7da93e2a` (118 mutants: four with their line as it is now, five new; `GRADE/533/p2/mutations-walk-6.log`).
## Round 3 — 2026-12-19

- Head `b83f12c9`, on main `77012482` (main itself `244c1b1c`). The grader is the one of the piece: `glm-5.4[1m]`,
  the prompt file `GRADE/533/p2/prompt.template.txt` by `GRADE/533/p2/make-prompt.ts`. Graded once:
  `GRADE/533/p2/round-3/grade.md`, 14:49 to 15:00.
- **The grade: 8 of 10.** Every criterion C-1 to C-18 is MET in the verdict; C-19 and C-20 DEFERRED. Five MINOR
  findings, all new: F-15 to F-19. No criterion is not met. The rounds so far: 6, 6, 8, 8.
- F-7 and F-11 to F-14 are closed by the grader's own reading, each in the code and in its row.
- The sixth walk, before the round: **118 of 118 killed** on `7da93e2a` (`GRADE/533/p2/mutations-walk-6.log`).
- Tokens (bytes / 4): prompt 15,545 (3,886); verdict 4,184 (1046); coach: prompt 3,441 (860), answer
  6,423 (1,606).
- **The coach** (`GRADE/533/p2/round-3/COACH.md`, `glm-5.4[1m]`, read-only, 15:01 to 15:07): one line by finding,
  read against the code before any fix. The classes:
  1. Two steps that must be one under the lock, made as two (F-15): the lock covered the suite, and the proof of
     the suite — its file — was written outside it. Other member: the head of a tree looked at before a run
     alone and neither under the lock nor after it.
  2. A thing removed on the path that ends well only, with no way out on the others (F-16).
  3. A pointer of the record to a log that is made again under one name (F-17).
  4. A door of the script that no row goes through, so its refusal is proven by nothing (F-18). Other members:
     `--help`; an option that is not one of the script, or one without a value.
  5. A draft left beside its replacement (F-19).
  What the coach said the grader got wrong: none (five points checked, each holds).
- **The fix, by class** — `a85070e4` (the script and its rows), `f0b2fe35` (the census of the spec):
  - F-15: the step under the lock is the script itself now (not a shell string). It looks again at the file of
    the baseline and at the head of the tree, opens the log itself alone, starts the runner and the suite, looks
    at the head again, and WRITES THE FILE before it ends: the lock is given back only once the file is there.
    Row: the two `make` of the row run under a `git` that answers `rev-parse HEAD` two seconds late, so the look
    of the second falls in the window at every run. The other member: the answer of a run alone that moved the
    tree is not believed (the name stays NEW; the names after it are not run).
  - F-16: a signal to the script is given to what it started, the trio the script made is removed, and the
    script ends with the code of the signal. Rows: a `make` and an `alone` ended by SIGTERM to them alone.
  - F-17: the pointers name the one file that is not made again (the prompt of round 1, its line of the
    walk): the two the grader named, and one more of the same class found while fixing (in the section of
    round 1); corrected in place above.
  - F-18: the door of the rows takes the folder of the baselines; rows: a folder inside the repository is
    refused at the door; `--help`; an option that is not one of the script; one without a value.
  - F-19: the draft comment is removed.
- **Seen red on the script before the fix** (`GRADE/533/p2/red-r3-door-window.log`,
  `red-r3-signal.log`): the window — the first `make` exits 1 after the second suite took its log; the door —
  no refusal; the signal — the trio `mb-W65oHd` stayed (removed by its exact name).
- **Found under a row, by the row:** the refusal of a folder of the baselines inside the repository never held
  on this machine. The root git names is the physical path (`/private/var/…`) and the folder was spelled through
  the link `/var`: "is it inside?" compared two spellings of one place. The two are compared as the file system
  names them now (`physicalOf`); row: two spellings of one folder.
- **The walks of this round.** The seventh (`GRADE/533/p2/mutations-walk-7.log`, on `f0b2fe35`, 128 mutants):
  127 of 128. B-58 lived, and it is an equivalent mutant read against the code: the look at the head of the tree
  BEFORE each run alone could no longer be reached — a tree moves only during a run, and a run that moved it sets
  the note the names after it take first. The look that could not be reached is removed in `fb1026ac` (the look
  after the run is the one that holds), and the mutant left the list with its line. The eighth walk:
  `THE WALK: 127 of 127 killed; ALIVE: none; NO ROW: none; ended by pid, as left behind: /var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-nBCjB8 ; /var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-qZMuIk ; /var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-68VaCI ; /var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-xtYECI ; /var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-WloflN` on `fb1026ac` (127 mutants; `GRADE/533/p2/mutations-walk-8.log`).
## Round 4 — 2026-12-19

- Head `b949db89`, on main `77012482` (main itself `244c1b1c`, then `908b33a7` at about 14:55 with the landing of
  #506). The grader is the one of the piece: `glm-5.4[1m]`, the prompt file `GRADE/533/p2/prompt.template.txt`
  by `GRADE/533/p2/make-prompt.ts`. Graded once: `GRADE/533/p2/round-4/grade.md`, 15:44 to 15:52.
- **The grade: 9 of 10. THE BAR IS MET: the loop stops at the first 9** (the order). Every criterion C-1 to C-18 is
  MET in the verdict; C-19 and C-20 DEFERRED. Three MINOR findings, all new: F-20 to F-22. No coach ran (the
  round is at the bar): `none`, `coach 0`.
- The rounds: 6, 6 (the same prompt twice), 8, 8, 9. All four gradings were given by `glm-5.4[1m]`.
- F-15 to F-19 are closed by the grader's own reading, each in the code and in its row, the red of each seen in
  the logs the section of round 3 names.
- The eighth walk, before the round: **127 of 127 killed** on `fb1026ac` (`GRADE/533/p2/mutations-walk-8.log`),
  the parent of the head: the head adds the record alone.
- Tokens (bytes / 4): prompt 17,353 (4,338); verdict 8,083 (2021); coach 0.
- What the verdict notes and does not count as a finding: the last line of the eighth walk names five trio folders
  (`mb-nBCjB8`, `mb-qZMuIk`, `mb-68VaCI`, `mb-xtYECI`, `mb-WloflN`). That line lists what the walk REMOVED, by
  exact name, after its mutants left them (the walk's own cleanup, `removeLeftTrios`): none was left under the
  temp folder of the user (read at 15:39: none).
- **The three findings open at the landing (MINOR; filed in ONE issue from this section at the landing):**
  - F-20 (C-15, C-12): under `--live` a holder counts unless the pid of its record is dead. Piece 1 reads two
    more parts before it calls a holder gone (`holderIsGone`, `scripts/heavy-run.ts`): the `run` it wrote under the
    lock, and the rows not known to be ended. A holder whose `take` was killed alone and whose suite still runs
    becomes `holder: null`, and a waiter behind it is said "behind nobody: the lock is free" while piece 1 keeps
    it waiting. The class of F-14, in the member the fix of round 3 did not take. No row gives such a holder.
  - F-21 (C-8): the usage text gives as "the whole command" a chain of three (the lock, the runner, the suite);
    the chain `make` starts has one step more between the lock and the runner (this script, under the lock),
    which is what writes the file. The chain of the usage, run by hand, runs the suite and writes no baseline.
    A sentence wider than the code, since the fix of F-15; the row pins the sentence as it stands.
  - F-22 (text): in `test/unit/lead-watch.test.ts` the comment of the door of the watch stands above `liveRecord`
    instead of `watch`. The class of F-19.
- **The decision at the bar, as piece 1 did (the lead, 2026-12-19 at 03:59, for piece 1):** the piece LANDS AT 9;
  no fifth round; the three findings become ONE issue that this tab files from this section at the landing, with
  C-15, C-12, C-8 and the changes that close each. The lead may decide otherwise: the question is put to the lead
  with this as its recommended option ("Recommended options at once"), and the landing goes on.
## After the bar — 2026-12-19 (the changes between the graded head and the landing)

Round 4 gave 9 and the loop stopped. **The word of the lead (18:32), before the push:** a change after the grade is a
change nothing graded (the rule held for the guard tab this morning); it gets ONE grader's read — round 5 on the head
that lands, with this section in the prompt. At 8 or 9 the piece lands as the steps say; below 8, the findings are read
against the code, the fix, and round 6; the cap is ten.

- **The landing's first heavy chain** (on `2ff4acbe`: the graded head and two commits of record and Status; under the
  lock of the machine, from script files; 16:02 to 17:30): the first real `make` by a suite — the baseline of main
  `908b33a7` written under the lock (19 fail of 9245 rows, in 22m17s); the suite 9256 pass, 30 fail of 9297 (the leader ran
  27m31s); `compare`: 18 as on main, 12 new, 1 gone; the sweep 62 passed, 2 failed
  (`eval-27-eval-last-sexp-buffer.yaml`, `eval-47-tabs-viewport-misc.yaml`).
- **What the first real use found (1).** `alone` on that suite, against the tree of main (`alone-before-the-fix.log`): of the 12 new
  names, 12 ran alone, 0 of them red — every line "the row is not on the tree: the pattern matched 0 tests". The rows
  ARE on the tree. Measured under Bun 1.4.5 and 1.3.9: a log prints a row as `suite > row`, and bun matches
  `--test-name-pattern` against the name with ANOTHER separator there (`a > b` matches nothing; `a b` finds the row).
  No row had a suite above the row it ran alone, and no grader saw it. `patternsFor` gives the patterns that may name
  ONE row, the most exact first. Fixed in `a1706ee2` (the script and two rows); the census of the spec in `1522f63f`.
  With the fix (`alone-2ff4acbe.log`): 12 ran alone, 0 of them red, 12 with the separator made wide — all 12 green alone on the tree of
  main: red only in the company of the whole suite. 12 names are new to the suite of this head; 3 of them are red in the baseline of `00075f52` too; 12 are green alone on the tree of main.
- **The ninth walk:** 130 of 130 on `1522f63f`.
- **The heavy chain again on `1522f63f`** (under the lock; 17:56 to 18:27): the suite 9264 pass, 24 fail of 9299 (the leader ran
  25m15s); `compare`: 16 as on main, 8 new, 3 gone; the sweep 62 passed, 2 failed
  (`eval-27-eval-last-sexp-buffer.yaml`, `eval-47-tabs-viewport-misc.yaml`).
- **What that chain found (2): one of the eight new names is a ROW OF THIS PIECE** — "--live from the command line
  watches the private lock of the test…": two `WAIT AT THE LOCK` lines where the row expects one. It had passed in every
  run before, in the suite of the first chain too. Read with the lines of the watch as the message of the assertion:
  `WAIT AT THE LOCK  "a waiter by hand" waits since 17:29:00 (1h5m50s): place 1 of 2 in the queue, behind "a live holder" (the holder) — and WAIT AT THE LOCK  "a waiter of the command line" waits since 18:03:49 (31m): place 2 of 2`. (a) The row never emptied the queue of the private lock: the loop that removes the entries of the rows
  before was in another row only (round 2), so the live waiter of the row before stayed. (b) That waiter is 31 minutes
  old in the fixed clock of the rows (10:00); under the REAL clock (`bun test` runs at UTC on this machine) it became old
  enough to be said at 18:00 local — after every earlier run. A first guess (a small pid taken for dead) was wrong; the
  lines showed it at once. Fixed in `1e78c104` (the rows of the watch only): the queue starts empty in that row; the
  lines are the message; and the dead pid of the rows is a number no process can have, since the counter of the pids
  wraps round on this machine (its greatest pid was 98706 at 18:35). 23 rows, green three times in a row after 18:30
  local, and under Bun 1.3.9.
- **The tenth walk and the heavy chain a third time, on the head that lands** (`1e78c104`, then this record): their
  numbers are in the Evidence below, read from their logs.
- **For `docs/learnings.md`** (the tab does not edit it): a row that passed in every run and fails at an hour reads the
  real clock somewhere; an assertion shows what it saw (its lines as its message) — the failure named its cause at once
  and corrected a guess.
## Round 5 — 2026-12-19 (the read of the changes after the bar, by the word of the lead)

- Head `32bd351c` (the head that lands: `1e78c104` and this record), on main `908b33a7`. The grader is the one of the
  piece: `glm-5.4[1m]`, the prompt file `GRADE/533/p2/prompt.template.txt` by `GRADE/533/p2/make-prompt.ts`. Graded once:
  `GRADE/533/p2/round-5/grade.md`, 19:07 to 19:16. The prompt carried the section "After the bar" (the changes between
  the graded head and the landing), as the lead asked.
- **The grade: 8 of 10.** Every criterion C-1 to C-18 is MET in the verdict; C-19 and C-20 DEFERRED. Five MINOR
  findings: the three open at round 4 (F-20, F-21, F-22: #625) and two new, F-23 and F-24, each read from the code by
  the grader ("not run by me") and then read against the code by the tab before the landing: both hold. No coach ran
  (the piece lands at 8 by the word of the lead: "at 8 or 9: land"): `none`, `coach 0`.
- **The rounds: 6, 6 (the same prompt twice), 8, 8, 9, 8.** All by `glm-5.4[1m]`. The round 4 gave the bar; round 5 is
  the read of what came after it.
- The grader read the two changes since the graded head and found them as the section says: `a1706ee2` (a red verdict
  needs the `(fail)` line of that name; a run of two rows is not made; a run that ended without the line of the row is
  not made) and `1e78c104` (the queue of the private lock emptied in the row of `--live` from the command line, the pid
  999997 for the dead records, the lines the message of the assertion). It counted 130 `KILLED` lines in the walk and
  the rows as the census says.
- Tokens (bytes / 4): prompt 20,620 (5,155); verdict 5,767 (1442; written at 19:16:40); coach 0.
- **F-23 (C-13, MINOR, new):** a refusal is said only when `at` and `resets` are both moments; a refusal whose reset
  has passed and whose `at` does not read prints nothing, without a word. The class of F-4 and F-14, in the member the
  fix of round 3 did not take. No row gives a refusal whose reset passed and whose `at` does not read.
- **F-24 (C-11, MINOR, new):** the limit of a run is read from the first runner anywhere in the tree of the run
  (`tree.find(isRunner)`), not from the runner at the top of it. A child of the suite that is itself a runner — a
  `run-bounded.ts --kind file` started by a row of the suite, as the rows of this piece and of piece 1 do — gives its
  limit when it is listed first: a healthy suite of 40 minutes is said `HUNG TEST` from its 19th minute, "(limit 4m)".
  Every row puts the top runner first and gives it no runner as a child.
- **What the verdict notes:** one untracked file, `eval-07-scroll.txt`, was in the tree while the third sweep ran (the
  sweep of the head that lands, 19:13 to 19:20): left by its playbook, removed by its exact name with the two others
  the sweep leaves.
- **The decision:** the lead's word (18:32) — at 8 or 9, land. The piece LANDS at the grade of round 4 (9), with the
  changes after it read at 8. F-23 and F-24 join #625 with the change that closes each.

## Evidence — the landing (2026-12-19)

Every number here is read from its file by `GRADE/533/p2/evidence.ts`: a log, a baseline, a verdict. CI is switched
off: nothing was verified by CI.

- **C-19 (one measure on one piece):** the same prompt and the same model on the same head (`07696e2c`), twice, in
  two sessions started at 10:27: **6 and 6** — 0 point apart
  (`GRADE/533/p2/round-1/grade.md`, 5,617 (1404) tokens by bytes / 4, written at 10:34:20; `grade-2.md`,
  4,575 (1144), at 10:33:52).
- **C-20 (under Bun 1.3.9; the typechecks):** 54 rows under Bun 1.3.9 (`/usr/local/bin/bun`, the Bun of the panes of
  the engine): 54 pass, 0 fail (`GRADE/533/evidence/p2-rows-bun139.log`, on `1e78c104`); the same
  54 rows under Bun 1.4.5: 54 pass, 0 fail (`p2-rows-bun145.log`, on `1e78c104`); the four
  typechecks of the repository end with exit 0 (`p2-typechecks.log`).
- **The grades:** 6, 6, 8, 8, 9, 8 — by `glm-5.4[1m]` at every round. Round 1 was graded twice; rounds 2 to 5 were
  written at 13:50:42, 15:00:53, 15:52:47, 19:16:40. Round 4 gave the bar (9); round 5 is the read of the changes after it, by the
  word of the lead: it gave 8 and the piece lands.
- **The walks of the mutants** (walks 3 to 10 under the lock of the machine; walks 1 and 2 took a PRIVATE lock by mistake,
  as the record says under "Built before round 1"; the logs are `GRADE/533/p2/mutations-walk-N.log`): 87 of 93 on `968aea57`; 95 of 96 on `dcc07af6`;
  98 of 98 on `07696e2c` (walk 3: its log was overwritten, its count is in the prompt of round 1);
  111 of 113 on `c92dc503`; 113 of 113 on `c6a4be3c`; 118 of 118 on `7da93e2a`; 127 of 128 on `f0b2fe35`; 127 of 127 on `fb1026ac`; 130 of 130 on `1522f63f`; 130 of 130 on `1e78c104`.
- **The rebase:** the branch was rebased twice, both clean: onto main `244c1b1c` (the landing of #470 piece 1), then onto
  main `908b33a7` (the landing of #506: its delta touches `scripts/run-unit-tests.ts`, the wrapper of the suite,
  which `make` runs by name, and nothing else of this piece). The graded head `b949db89` is `1e891a5c` after it.
- **The first real `make` by a suite** (`GRADE/533/p2/heavy-1-baseline.sh`, 16:02:39 to 16:24:57, under the lock of
  the machine: its holder was "main-baseline 908b33a7"): the baseline of main `908b33a7` is written under the
  lock — 19 fail of 9245 rows, in 22m17s (9245 rows, made by a suite that started at 16:02:39) — in
  `/Users/mekael/Documents/programming/typescript/tmax-lead-captures/baselines/908b33a764c7a3cb72772f189910d622c63f187a.json`. It was made ONCE: every comparison of this landing read that file, and no suite
  of main ran a second time.
- **The heavy runs of the first chain, on `2ff4acbe`** (the graded head and the two commits of record and Status; under the
  lock, from script files; 16:02 to 17:30): the full unit suite 9256 pass, 30 fail of 9297 (468 files; the leader
  ran 27m31s; `GRADE/533/p2/suite-2ff4acbe.log`); `compare` against the baseline of `908b33a7`: 18 as on main,
  12 new, 1 gone (`compare-2ff4acbe.log`); the sweep 62 passed, 2 failed in
  389.66 s (`sweep-2ff4acbe.log`): `eval-27-eval-last-sexp-buffer.yaml` and `eval-47-tabs-viewport-misc.yaml`, red on main by name at the landing of piece 1 too.
- **What the first real use found, and its fix** (`a1706ee2`; the spec in `1522f63f`). The first `alone` on that suite
  (`alone-before-the-fix.log`) said of the 12 new names: 12 ran alone, 0 of them red — every line "the row is
  not on the tree: the pattern matched 0 tests". The rows ARE on the tree of main. Measured under Bun 1.4.5 and
  1.3.9: a log prints a row as `suite > row`, and bun matches `--test-name-pattern` against the name with ANOTHER separator
  there (`a > b` matches nothing; `a b` finds the row). `patternsFor` tries the name as printed, then with the
  separator made wide; a pattern must name one row. Two rows were added. No grader saw it before round 5, which read it.
  With the fix (`alone-2ff4acbe.log`): 12 ran alone, 0 of them red, 12 with the separator made wide — all
  12 green alone on the tree of main: red only in the company of the whole suite. 12 names are new to the suite of this head; 3 of them are red in the baseline of `00075f52` too; 12 are green alone on the tree of main (12 of them found in the log of the suite)..
  Their own errors in the suite are waits of the real client ("the client of the test never took a key", "timed out waiting for the page
  on the screen") and a workspace that "already exists". None is of a file of this piece. The table is
  `GRADE/533/p2/landing-names-2ff4acbe.md`; they are under "Out of this piece" of the spec, for the lead to file.
- **The heavy runs of the second chain, on `1522f63f`** (after that fix; under the lock; 17:56 to 18:27): the suite 9264 pass, 24 fail of
  9299 (the leader ran 25m15s; `suite-1522f63f.log`); `compare`: 16 as on main, 8 new, 3 gone
  (`compare-1522f63f.log`); the sweep 62 passed, 2 failed (`sweep-1522f63f.log`): `eval-27-eval-last-sexp-buffer.yaml` and `eval-47-tabs-viewport-misc.yaml`.
  **One of the 8 new names was a row of this piece** — the row of `--live` from the command line: two `WAIT AT THE LOCK` lines
  where it expects one (`r5-rows-lw.log`, its lines as the message: WAIT AT THE LOCK  "a waiter by hand" waits since 17:29:00 (1h5m50s): place 1 of 2 in the queue, behind "a live holder" (the holder);
  WAIT AT THE LOCK  "a waiter of the command line" waits since 18:03:49 (31m): place 2 of 2). It had passed in every run before, in the suite of the first chain too. The row never emptied the
  queue of its private lock, and the waiter of the row before grew old under the REAL clock at 18:00 local (`bun test` runs at UTC
  on this machine). Fixed in `1e78c104` (the rows of the watch only).
- **The heavy runs of the third chain, on the head that lands** (the walk 130 of 130 on `1e78c104`, then under the lock, from
  script files; 18:41 to 19:20): the full unit suite 9264 pass, 24 fail of 9299 (468 files; the leader ran 28m34s;
  `GRADE/533/p2/suite.log`, on `1e78c104`; no row of the two files of this piece failed in it); `compare` against the same baseline:
  17 as on main, 7 new, 2 gone (`compare.log`); the new names run alone once on the tree of main
  (`alone.log`): 7 ran alone, 0 of them red, 7 with the separator made wide; 7 names are new to the suite of this head; 3 of them are red in the baseline of `00075f52` too; 7 are green alone on the tree of main (7 of them found in the log of the suite)..
  None is of a file of this piece (`landing-names.md`). The sweep 62 passed, 2 failed in 370.58 s
  (`sweep.log`, on `32bd351c`): `eval-27-eval-last-sexp-buffer.yaml` and `eval-47-tabs-viewport-misc.yaml`. The sweep leaves
  files in the worktree (learnings, M-5): removed by their exact names after each sweep.
- **The first real uses by hand** (`real-use.log`): a baseline read from the kept log of #504 (`00075f52`, 28 red of 9,026); the
  same command again (nothing runs); the suite of piece 1 against it, the head named by `--sha`: 21 as on main, 0 new,
  7 gone; the watch by `--live`: nothing to say at each making. And `bun scripts/heavy-run.ts release` after the crash
  of herdr: "freed: its holder was gone".
- **The light evidence and the commit check on the head that lands** are made after this section is committed (the record
  is the only file that differs from the head of the walk and of the suite): their logs are `GRADE/533/evidence/p2-*.log` and
  `GRADE/533/p2/check-content-landing.log`; the comment on #533 reads them.
- **What is NOT verified:** the job of launchd was not installed (no job was loaded on the machine of the user, by the
  order): the template and its command of install are read by rows; the job itself never ran. `--live` against the folder of
  the lock of the machine was run by hand only. C-19 was measured on one round, as the spec asks. Five MINOR findings
  are open in #625 (F-20 to F-24).
