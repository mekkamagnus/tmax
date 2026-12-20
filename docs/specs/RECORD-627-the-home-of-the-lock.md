# RECORD-627 — the record of the run of the home of the lock (#627, piece 2)

The history of the rounds of `SPEC-627-the-home-of-the-lock.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | The finding | Status |
|---|---|---|---|---|---|
| (none before round 1) | | | | | |

## Measured before round 1

What was measured to find the cause and to choose the way, before a line was changed. One line by measure: what
was measured, by what, what was observed. Every hour is that of the machine (UTC + 8), read in a log or by `date`.
No measure took the lock of the machine: each used private homes, or was a read.

| ID | What was measured | By what | What was observed |
|---|---|---|---|
| M-1 | What `status` says under a private HOME on the code of `main` `78cd482d`, with no folder named, while the lock of the machine is HELD | `/usr/bin/env HOME=<a private folder> bun scripts/heavy-run.ts status`, at 08:57:48 on 2026-12-20 (a read: `status` makes nothing); the same call under the HOME of the account | Under the private HOME: `lock: <the private folder>/.heavy-run`, `holder: none (the lock is free)`, `queue: none`, exit 0. Under the HOME of the account: `lock: /Users/mekael/.heavy-run`, the holder "SAVE624: the chain of the end of #624 …" taken 08:23:42 (34m6s before), and one waiter waiting since 08:29:42. The same script, another lock, and a false "free" |
| M-2 | Whether Bun can tell the home of the account from `HOME` | Bun 1.4.5 (`bun -e`): `os.homedir()` and `os.userInfo().homedir` under the HOME of the account, under a private HOME (`HOME=<a private folder>`), with no HOME (`env -u HOME`), and with an empty HOME | `os.homedir()`: `/Users/mekael`, then the private folder, then `/Users/mekael`, then `/Users/mekael` (an empty HOME is as none). `os.userInfo().homedir`: `/Users/mekael`, then the PRIVATE folder, then `/Users/mekael`. So neither names the home of the account under a private HOME: `userInfo` follows `HOME` in Bun |
| M-3 | Which reader names the home of the account whatever `HOME` is | `/bin/sh -c` with `~<the name of id -un>` (bash 3.2.57); `/usr/bin/perl -e 'print +(getpwuid $<)[7]'`; `dscacheutil -q user -a uid 501`; each under the three HOME settings; perl also with no environment (`env -i`, and by `Bun.spawnSync` with `env: {}`); the cost of ten runs; what a reader that cannot be run does (`Bun.spawnSync` of a path that is not there); what perl answers for the uid 4294967294 | `/bin/sh` answers the LITERAL `~mekael` under all three: bash does not expand a tilde whose name is built at run time. Perl answers `/Users/mekael` under all three and with no environment. `dscacheutil` names `/Users/mekael` too. Ten runs: 0.13 s (perl), 0.10 s (`sh`): about 13 ms by read. A reader that cannot be run makes `Bun.spawnSync` throw `ENOENT`. For the uid 4294967294 perl answers `/var/empty` (it is `nobody` there): that uid is no way to make the reader fail. Perl is the reader |
| M-4 | The defect itself: two takes under two private HOMEs, with no folder named | `bun GRADE/627/measure/two-homes.ts <script> <answer>`: three rounds, each with homes and a log of its own, nothing removed. The script of `main` in a disposable copy (`git show 78cd482d:scripts/heavy-run.ts`, its hash `540807a3…` is that of `main`), then the script of the head. At 09:21:40 and at 09:21:50 on 2026-12-20 → `GRADE/627/measure/two-homes-on-main-78cd482d.txt`, `two-homes-on-the-head.txt` | On `main`. Round 1 (two homes): both takes said `the lock is taken` at once (exit 0, 2 lines each); the log: `start alpha` at +158 ms, `start beta` at +290 ms, `end alpha` at +1414 ms, `end beta` at +1541 ms — OVERLAP; a folder of a lock under each home. Round 2 (one home): beta said `waiting behind "alpha"`; `start alpha` +188, `end alpha` +1445, `start beta` +2429, `end beta` +3675 — one after the other. Round 3 (the second names the folder of the first): one after the other (+258, +1509, +2446, +3697). At the head: rounds 1 and 2, both takes exit 2 with the line of C-4 (15 lines: the line and the usage), NO RUN BEGAN, no folder of a lock under either home; round 3: alpha exit 2, beta (a folder named) exit 0, `start beta` +541, `end beta` +1787, no folder of a lock under home-b. Two runs of the measure before those two are kept under names of their own (`-run-1-no-script`, `-run-2-stand-in-misfed`): the script was given by a relative path, then the stand-in by its arguments in another order; neither reached a lock of the machine |
| M-5 | The rows of the tree that asked for the old way | `git show 78cd482d:test/unit/main-baseline.test.ts` (line 899) | One row: "the lock the suite of make takes is the lock of the home that runs make … a make under a private home takes the lock under THAT home": it asked for exit 0, for the lock under the private home and for its folder to be there. The defect by another door, pinned by a row. It is the row of C-6 now |
| M-6 | The census | `rg -n "lockDirOf\(" scripts test`; `rg -n "homedir\(\)" scripts test`; `git grep -l 'heavy-run\.ts"' 78cd482d -- scripts test`; `rg -n '"--lock-dir"\|\[LOCK_DIR_ENV\]:' test/unit`; `rg -n "\.heavy-run"` outside the specs, the tests and what is not in the tree | Three doors in `scripts` read the folder of the lock from an environment (`heavy-run.ts`, `lead-watch.ts`, `main-baseline.ts`); one place makes it follow `HOME` (`machineLockDir`); six files name the script; three doors of the tests start it with a folder named. The spec, "The census of each class" |
| M-7 | The rows of the piece against the scripts of `main` `78cd482d` | `bun GRADE/627/one.ts red-on-main-<file> --pattern "<the names of the rows>" <file>` at 09:03:36 to 09:03:39, with the tree at `78cd482d` (the first line of each log names it): the scripts were those of `main`, nothing was swapped → `GRADE/627/logs/red-on-main-heavy-run.log`, `red-on-main-main-baseline.log`, `red-on-main-lead-watch.log`; copies under `GRADE/627/red/` | heavy-run: 1 pass, 2 fail. The row of C-4 is red at `exit` (2 asked, 0 received): the script said `the lock is taken for "under a private HOME"` — the defect. The row of C-5 is red at "nothing is made under the HOME": what the first row's takes had left under the private HOME on `main`. The row of the door is green: it reads the file of tests. main-baseline: 0 pass, 1 fail — the row of C-6 at `exit` (2 asked, 0 received). lead-watch: 1 pass, 1 fail — the row of C-7 at `exit` (2 asked, 0 received); the row of the door is green. So THREE rows red at the assertion of the defect; the row of C-5 is green on `main` by design (it pins what must not change) and red there only by what the defect left behind; the rows of the door are green on `main` by design (they read the tests) |
| M-8 | The whole files at the head | `bun GRADE/627/one.ts green-whole-file-<file>-<n> <file>` through `scripts/run-bounded.ts`, under a private HOME, TMPDIR and socket (a folder of 58 bytes) → `GRADE/627/logs/` | `test/unit/heavy-run.test.ts`: 50 pass, 0 fail (`green-whole-file-heavy-run-3.log`, 09:24:38; 46 on `main`: four rows more). `test/unit/lead-watch.test.ts`: 30 pass, 0 fail (`green-whole-file-lead-watch-2.log`; 29 on `main`). `test/unit/main-baseline.test.ts`: 31 pass, 0 fail (`green-whole-file-main-baseline-2.log`; one row rewritten). The runs before those are kept: `green-on-the-fix-heavy-run.log` 47 pass, 1 fail (the old row by the function: its answer is a folder or a reason now; rewritten); `green-whole-file-heavy-run-2.log` 49 pass, 1 fail (the row of C-4 read "the home of the account could not be read": `lockDirOf` still handed its `env` to the reader; the typecheck named it — `typecheck/test.log`). Every row of the three files runs under a private HOME with the folder named by the flag or by the environment name: the whole of the three files is the second half of C-5 |
| M-9 | The files that read the script but were not changed | `bun GRADE/627/one.ts green-neighbours test/unit/adw-flow.test.ts test/unit/run-bounded.test.ts`, 09:08 to 09:14 | `adw-flow.test.ts`: 49 pass, 2 fail — the row "a check that fails blocks the run…" ended with the code `null` (its process ended by another) and a row "(unnamed)": a hook timed out, "this test timed out after 5000ms"; `run-bounded.test.ts`: 35 pass, 1 fail — the row "endTreeOfPid signals neither a group nor a pid of a leader whose pid reads as another's", the row seen red alone under a load since piece 1 (`RECORD-634`, M-11). The load read at 09:18: 27, 30, 22 (one, five and fifteen minutes) with the chain of #624 holding the lock. Neither file is touched by the piece; the engine starts the script with `--lock-dir`. Read again below (M-10) |
| M-10 | The two files again, whole, at `ff799325`; the row of `run-bounded` by its name, in a copy of `main` and here | `bun GRADE/627/one.ts green-neighbours-2 test/unit/adw-flow.test.ts test/unit/run-bounded.test.ts`, 09:28:41 to 09:32:23 (the first line of the log names `ff799325`); then `bun GRADE/627/measure/run-bounded-row.ts <tree> <n>` → `GRADE/627/measure/run-bounded-row-on-main-78cd482d.txt`, `run-bounded-row-on-the-head.txt` | `adw-flow.test.ts`: 50 pass, 0 fail (175 s; the load read at 09:28: 16, 34, 31). So the two reds of M-9 were of the load and are not seen again. `run-bounded.test.ts`: 35 pass, 1 fail — the same row as in M-9. That row BY NAME: in a copy of `main` `78cd482d` (`git archive`, in the temp folder, `node_modules` linked) 5 runs, each 1 pass, 0 fail; here at `ff799325` 8 runs, each 1 pass, 0 fail (the load 8). The script and its file of rows have the bytes of `main` (`git diff --quiet 78cd482d -- scripts/run-bounded.ts test/unit/run-bounded.test.ts` answers nothing): the row is red in the whole file and green by its name, as piece 1 measured it (`RECORD-634`, M-11). Not of this piece |
| M-11 | The last runs of the whole files after the reads of the tab (the door refuses a HOME of a row; the function row reads the whole of C-2) | `one.ts green-whole-file-heavy-run-4`, `-5`, `green-whole-file-lead-watch-2` → `GRADE/627/logs/` | `green-whole-file-heavy-run-4.log`: 49 pass, 1 fail — the function row asked for "after ITS `--` of take" where the reason says "after the `--` of take": the row's word, corrected. `green-whole-file-heavy-run-5.log`: 50 pass, 0 fail (09:35:02). `green-whole-file-lead-watch-2.log`: 30 pass, 0 fail |
| M-12 | The typechecks at `ff799325` | `bun run typecheck:src`, `typecheck:test`, `typecheck` → `GRADE/627/typecheck/*-4.log` | `typecheck:src`: exit 0; `typecheck:test`: exit 0; `typecheck`: exit 0 (09:31 to 09:36; no line of error). The runs before: `test.log` and `test-2.log` name four errors of the tab (a call of the reader with an argument, a type that kept a narrowing open, a property read on a union), each fixed before the commit |
| M-13 | A trial of the walk of mutations, on its control alone | `MUT627_ONLY=control bun GRADE/627/mutations.ts trial-control`, 09:38:39 to 09:38:43 → `GRADE/627/logs/mutations-trial-control/` | The head copied into a disposable folder; the three files of rows: 5 pass, 1 pass, 1 pass, 0 fail in each; the control green (7 pass); the copy removed by its validated name (no folder `mut627-` left in the temp folder). The walk itself is made once, at 9, under the lock |

## Slips of the tab

- At 09:20 a take of the copy of `main` was started BY HAND with a `HOME` read from the last line of
  `.private-folders-of-627.txt`, whose lines have two shapes (a path; a name and a path). The HOME was two
  words, so the script made its lock folder under that name INSIDE the worktree (`green-neighbours /var/…`).
  Nothing of the machine was touched (the two calls before it were reads). The folder was read (every level
  listed) and removed by its exact literal name, in a command of its own; `git status` shows it gone.
- At 09:37 a copy of `main` (`git archive 78cd482d`) was made UNDER the worktree, in
  `GRADE/627/files/main-tree/`, to run one row of `run-bounded` in a tree the piece did not touch. `bun test
  <path>` takes its path as a FILTER: from then on `bun test test/unit/run-bounded.test.ts` in the worktree ran
  the file TWICE (the one of the tree and the one of the copy: "Ran 2 tests across 2 files"). Seen by a count
  that did not add up (2 pass by name here, 1 in the copy); the copy was removed by its literal name (its
  `node_modules` was a link, unlinked and not followed: the one of the worktree is whole). The reading of the
  copy stands (it ran from inside the copy, by an absolute path: M-10); a reading "here" made beside the copy
  is kept under `run-bounded-row-on-the-head-run-1-beside-the-copy.txt` and is not used. The whole files and
  the suite ran before the copy was made.

## Seen red on the code of main

The rows of the piece on the scripts of `main` `78cd482d`: M-7. Three rows red at the assertion of the defect
(`GRADE/627/red/`), one green there by design, one red by the leftover of the defect. The measure of the defect
itself with the script of `main`: M-4.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- (to be written at the landing)
