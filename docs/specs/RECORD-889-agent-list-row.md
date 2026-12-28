# RECORD-889 — the record of the run of the row of the agents list that is green from a copy and red in a folder of a tab (#889)

The history of the rounds of `SPEC-889-agent-list-row.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, for the Status of a finding, which each
round brings up to date. A correction is a new line that says what it corrects. This file is never read
whole in a round: a round reads the spec, the section of the round before, and the table of findings.
Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status names rounds,
never a sha: the commits of a fix are named, by sha and subject, in the section of their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | none (a line of the record) | MINOR | M-3 said `/bin/claude 60` is 13 cells; it is 14 (13 without its slash), and the sum of M-3 read it as 13 | fixed at the bar after round 1 (a correction of M-3 in the record: the strings counted by `bun -e`, the two rows of 80 cells read on the screens) |
| F-2 | 1 | none (a comment of the row) | MINOR | The comment of the row said the command is 23 cells; it is 13 (21 with the prompt of its shell) — the mistake of lesson 3, made again | fixed at the bar after round 1 (the commit `32da3149f`: the number counted) |
| F-3 | 1 | C-1 | MINOR | "Green from 52" had no bound: from 80 bytes the row is red again by the assertion of the row of the agent (M-12) | fixed at the bar after round 1 (the commit `0d3cd2ff0`: the criterion says 52 to 79 on this machine) |
| F-4 | 1 | C-5 | MINOR | The 80 bytes of the comment hold only where the real path of the vault is 8 bytes longer than the temp folder, as on macOS; the comment did not say so | fixed at the bar after round 1 (the commit `32da3149f`: a sentence in the comment) |
| F-5 | 1 | C-9 | MINOR | The three logs of the typechecks held the commands and no exit, no head and no tree | fixed at the bar after round 1 (`GRADE/889/typecheck.ts`: the head, the folder, the status of the tree and the exit of each typecheck in one log; its run on the head that lands is in the Evidence) |
| F-6 | 1 | none (the evidence) | MINOR | Every run of the table of the evidence named the head `fb6a7e321`: the runs after the fix ran on the fix before its commit, and the table did not say so | fixed at the bar after round 1 (`GRADE/889/evidence.ts` prints what each tree held at the start of its run; the chain of the end runs on committed heads) |

## Measured before round 1

Every measure was made on main `fb6a7e321` (the branch `issue-889` at its start), by `GRADE/889/row.ts`: it runs
the row ALONE (`bun test test/unit/agent-list-811c.test.ts -t "<the row>"`) through `scripts/run-bounded.ts`, in
the tree, under the TMPDIR and the HOME asked, and prints the head, the folder of the tree, the TMPDIR and its
bytes, the HOME, and the load before and after each run. A private folder of an exact length is
`/tmp/a889-<six>/x…x` under `/tmp`, made by the runner and removed by its exact name. A log is
`GRADE/889/logs/<name>.log`, its raw output `<name>.run-<n>.raw.log`. The stamps of the logs are in UTC (`started
…Z`): the first run began at `2026-12-27T21:28:59Z` and the last of M-13 ended at `2026-12-27T21:43:24Z`, the
morning of 2026-12-28 local. Bun prints no line for a passing row of a filtered run: a pass is read from the
count of bun (`1 pass`, `0 fail`) and the exit 0.

- **M-1 — the row alone in the worktree, under the environment of the account** (`a-worktree-account-tmp`; the
  TMPDIR of the account is `/var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T`, 48 bytes): **RED in 10.3 s**, by the
  assertion of the command line. The screen: `sh-3.2$ /var/folders/…/T/l811c-vault-qUIXrl/bin/` on one row and
  `claude 60` on the next. The row asks that `bin/claude 60` be on ONE row (`:619` of main).
- **M-2 — the tree is no part of it: a copy by `git archive` of `fb6a7e321`** (`/tmp/c889-2eKxOn/t`, `node_modules`
  linked; 53 entries against the 56 of the worktree: no untracked file, no `.git`). Under the 48-byte folder:
  **RED, the same screen** (`c-copy-account-tmp`). The worktree and the copy under a private folder of 16 bytes
  (`/tmp/a889-<six>`): **GREEN, both** (`b-worktree-private-tmp`, `d-copy-private-tmp`).
- **M-3 — the band, both boundaries measured** (the worktree; the HOME of the account): 39 bytes GREEN
  (`f-worktree-tmp-39-bytes`); 40 RED (`e-worktree-tmp-40-bytes`: `…/bin/claude 6` and `0`); 48 RED
  (`i-worktree-fresh-tmp-48-bytes`); 51 RED (`i-worktree-fresh-tmp-51-bytes`: `…/b` and `in/claude 60`); 52 GREEN
  (`i-worktree-fresh-tmp-52-bytes`); 58 GREEN (`i-worktree-fresh-tmp-58-bytes`). The prompt of the shell is 8 cells
  (`sh-3.2$ `), the vault `<TMPDIR>/l811c-vault-<six>` is 19 cells more than the TMPDIR, `/bin/claude 60` is 13:
  `bin/claude 60` is whole on the first row of 80 cells under 40 bytes, and whole on the second row from 52.
- **Correction of the `END` lines of b, d and f** (the same hour): their last line says `END RED: 0 of 1 green` while their run line says `exit 0; 1 pass; 0 fail`. The runner of the first hour read its verdict from a `(pass)` line that Bun prints for a FAILING row of a filtered run alone, and wrote RED beside a pass. The logs are not rewritten: the verdict of every run is read from the counts of bun and the exit of the runner (`GRADE/889/evidence.ts` reads them so), and the three cells were measured again by the runner corrected — 16 bytes (`h`), 39 bytes (`k-after-fix-tmp-39-bytes`).
- **Correction of M-3** (after round 1): `/bin/claude 60` is **14** cells (13 without its slash), and the sum of M-3
  read it as 13. Measured on the strings (`bun -e`): the prompt 8, `/l811c-vault-<six>` 19, `/bin/claude 60` 14,
  `bin/claude 60` 13. The line is 8 + L + 19 + 14 cells; the first row of the terminal holds 80 (read on the
  screens: `e-worktree-tmp-40-bytes` and `i-worktree-fresh-tmp-51-bytes`, two rows of 80 cells). So `bin/claude 60`
  is whole on the first row while 8 + L + 19 + 14 is at most 80 (L at most 39), and whole on the second while
  8 + L + 19 + 1 is 80 or more (L from 52). `claude  idle  ` is 14 cells too: the row of the agent holds the path
  of the vault while 14 + L + 8 + 19 is at most 120 (L at most 79), which is M-12.
- **M-4 — the untracked files of the worktree: excluded.** The copy has none and is red (M-2); the worktree held
  two (`AGENT889-ORDER.md`, `GRADE/`) and is green under a short folder.
- **M-5 — a folder of a former run: excluded.** The folders of 48, 51, 52 and 58 bytes of M-3 were made by the
  runner a second before the run and were empty; the row is red in two of them. The temp folder of the account held
  no folder `l811c-*` when it was read (0), and the row is red under it.
- **M-6 — a state left by another test: excluded.** Every run of this table is the row alone, in a process of its
  own (`-t`); no other row ran.
- **M-7 — the private HOME: no part of it.** The 48-byte folder with a private HOME (`/tmp/h889-<six>`): **RED**
  (`g-worktree-account-tmp-private-home`); the 16-byte folder with a private HOME: **GREEN**
  (`h-worktree-private-tmp-private-home`). The describe sets its own private HOME before its daemon starts.
- **M-8 — the load: no part of the band.** The runs of M-1 to M-7 were made under a load of one minute from 66 to
  108 (the take of ROWS863 held the lock); every red of the band came in 9 to 12 s, by its assertion. The runs of
  M-11 to M-13 were made under a load of one minute from 8 to 37: the same verdicts.
- **M-9 — why a copy was green and a worktree red.** The kit of the tab of #811 gives every file it runs a private
  trio made under the TMPDIR of the tab (`one-here.ts`, `one.ts`, `one-on-tree.ts`: `makePrivateTrio(base)`): its
  TMPDIR is `<the TMPDIR of the tab>/mb-<six>`, **58 bytes** under the folder of the account — from 52, the green
  side of the band (M-3). The runs that were red were `bun test` under the environment of the account: 48 bytes.
  Read in the papers of the lead (`tmax-lead-captures/grading-scripts-of-wt-713-2026-12-26/GRADE/`):
  `811c/logs/red-1.log` to `step3.log` (the worktree; their first line says "the environment of the account is
  INHERITED"): red; `811d/logs/neighbour-811c-3.log` and `-4.log` (the worktree, `bun test` through the runner
  alone): red by `["sh-3.2$ …`; `811d/logs/round-1-neighbours.log`, `round-2-neighbours.log`,
  `neighbours-m29-1.log` and `neighbours-r2-1.log` (the worktree, through the kit): green. **The same tree both
  ways.** (The logs of the kit do not print the path of their trio: its length is read in the code of the kit and
  is that which M-3 measured.)
- **M-10 — the row in the FULL suite: another cause.** In the papers of the lead, five runs of the whole suite
  under the private folder of 58 bytes (outside the band) name the row red, none by the command line: the chain of
  #870 (`GRADE/870/kit/landing/c1-chain-suite.log`, the row in 81.4 s) by `takeKeys` — `timed out waiting for the
  cursor back on line 1, column 1`, the mode line at the end `L1 C2`; the four chains of #909
  (`GRADE-909-20261227-{1505,1527,landed}` and `GRADE/909/landing/c1-chain-suite.log`; 33.8 s in the one that
  gives it) by `timed out waiting for the list again: /leader/`, a screen without its mode line. Both are waits of
  the helper of the real client that ended by their deadline (10 s and 20 s). **Not understood, not reproduced
  alone**: the row is green alone under 58 bytes (M-3, M-11). Out of this piece (the spec, Q-5).
- **M-11 — after the fix, the row alone in the worktree** (the HOME of the account): 39, 40, 48, 51, 52 and 58
  bytes: **GREEN, all six** (`k-after-fix-tmp-<n>-bytes`). 40, 48 and 51 were red in M-3 with the sources of main.
- **M-12 — what the row still depends on, measured after the fix**: the row of the agent in the list holds the
  path of the vault on one row of a screen of 120 cells. 68 and 69 bytes GREEN; 79 GREEN (`k-after-fix-tmp-79-bytes`);
  **80 RED** and 81 RED (`k-after-fix-tmp-80-bytes`, `-81-`), by the assertion of the row of the agent (`:625`):
  the path is cut in two.
  - **Correction of M-12** (the same hour): the comment of the row said first "69 bytes or more … green at 68,
    red at 69". That number was computed from the cells and written in the row BEFORE a run was made; the runs at
    68 and 69 were green. The comment says 79 and 80 now, which are measured.
- **M-13 — ten times in a row, and the whole file** (the worktree, the 48-byte folder of the account, the HOME of
  the account): the row alone **10 of 10 GREEN**, 8.1 to 9.4 s by run (`l-ten-in-a-row-account-tmp`); the whole
  file **21 pass, 0 fail** in 42 s (`m-whole-file-account-tmp`). The load of one minute was 8.47 to 12.26 at each
  run; the averages of five and fifteen minutes were 35 to 43 and 50 to 54 (the take of ROWS863 still held the
  lock: the machine was not idle).

## Round 1 — 2026-12-28

- **Head:** `6dc082494`, "docs(specs): SPEC-889 — its Status: in grading, round 1". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 to C-5, C-7, C-9 and C-11 MET; C-6, C-8 and C-10 DEFERRED (the parts their words give to the
  chain of the end). `GRADE: 9/10` — THE BAR, at round 1. Six findings, all MINOR, none in an assertion
  (`GRADE/889/round-1/grade.md`).
- **Coach:** none (a 9: no round below the bar).
- **Classes:** a number written before it was counted (F-1, F-2, F-4: three numbers of the tab, two of them the
  mistake of lesson 3 of `docs/learnings.md`, made again in the same piece); an evidence that does not say which
  tree it ran on (F-5, F-6); a criterion without its bound (F-3).
- **Fix:** by class, each read against the code and the logs before it was made —
  1. The numbers: counted by `bun -e` on the strings themselves (the prompt 8, `/l811c-vault-<six>` 19,
     `/bin/claude 60` 14, `bin/claude 60` 13, `claude  idle  ` 14), and the two rows of 80 cells read on the screens
     of `e-worktree-tmp-40-bytes` and `i-worktree-fresh-tmp-51-bytes`. The record: the correction of M-3 (F-1, in
     this commit). The row: its two comments (F-2 and F-4) in `32da3149f`.
  2. The evidence: `GRADE/889/typecheck.ts` runs the three typechecks and writes the head, the folder, the status of
     the tree and the exit of each (F-5); `GRADE/889/evidence.ts` prints what each tree held at the start of its run,
     so the runs made on the fix before its commit are seen to be (F-6). The chain of the end runs on committed heads.
  3. The criterion: C-1 says its bound, 52 to 79 (F-3), in `0d3cd2ff0`, a commit of its own.
- **What the round changed in the tree of the tab:** the walker of the mutants was rehearsed by hand on both sides
  after the verdict: its control GREEN (`walk-rehearsal2`); one mutant, L21, read FAULT at its first rehearsal —
  the reader asked for the exit 0 of a run that is red when it is killed (`walk-rehearsal3-L21`) — and KILLED at its
  second, the file HEAD again after each (`walk-rehearsal4-L21`). The tree held no tracked change after either.
- **Tokens (bytes / 4):** prompt 30368 (7592); spec 2451; the evidence 1535; measured 1933 (the three read
  from the line of the maker of the prompt, in tokens alone); verdict 4947 (1237); coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. Every number is read from a log by
`GRADE/889/evidence-landing.ts` (`GRADE/889/landing/` and `GRADE/889/logs/`, not committed); the tree had no tracked
change when the chain began and when each run alone began.

- **The chain `c1`** is ONE take of the lock of the machine (`c1-chain.log`): queued at 2026-12-28 06:01:54 on 856f8dbaf, waited in its queue behind BUGS523 and the lighter set of ROWS863, and ran from 2026-12-28 06:42:24 to 2026-12-28 07:42:16 on 2026-12-28 (`c1-chain.log.part`), at the head `856f8dbaf` — the tree had no tracked change when it began. Nothing under it took the lock again. The load was 7.63 8.00 8.97 when it began.
- **The bound of the suite:** three hours (`scripts/run-bounded.ts --kind suite --limit 3h`), with the reason of the order (the full suite took 45 to 75 minutes under the loads of the nights before); this one ran 53m6s (11096 tests across 542 files. [3185.24s]).
- **The row under the lock, on the committed head `856f8dbaf`** (the temp folder of the account, 48 bytes): 3 of 3 GREEN alone (`logs/c1-under-lock-row.log`, the load of one minute 4.4 to 4.7); the whole file 21 pass, 0 fail (exit 0) (`logs/c1-under-lock-whole-file.log`).
- **Steady (C-6).** Ten times in a row under the temp folder of the account, and the whole file: M-13 (made on the fix before its commit, 8.47 to 12.26 of one minute); on the committed head, under the lock: 3 of 3 and the whole file (the next bullet); alone on the branch: 21 pass (`b1`); **in the full suite, under the folder of 58 bytes: green** (the bullet of the suite). **The third part of C-6 is NOT MADE:** no run of the row after its fix was made at a load of one minute of 40 or more. The highest read before or after one of the 59 loads of those runs is 36.60; under the lock it was 4.3 to 4.7. No load was made by hand, and no script waits for the load of the machine (rules/machine.md). Before the fix the row was red by its assertion at 66 to 108 (M-8): the band is no matter of load. Whether the row holds its waits at a load above 40 after its fix is NOT measured: it is the open part of Q-5.
- **Mutations (C-8):** 10 killed, 1 survived, 4 fault, of 15 at `856f8dbaf` (`logs/walk-c1.log`, a log by run `logs/walk-c1-<id>.log`): the control GREEN under the 48-byte folder; 10 KILLED by what the row waits for or asserts — H2, K1, K4, L8, L13, L14, L20, L21, L22, L23; S1 SURVIVED (the row has one agent and reads no time of output: its red in the walk of #811 is the time-out of the helper at line 628, `mutation-S1-1.log` of the papers of the lead); B1 is a binding that failed to load (`Module 'editor/agents/listx' not found`); H4, H5 and L7 do not parse (no mutant, by the rule of the walker; the walk of #811 counted them on a file that could not load). The tree is HEAD after every mutant.
- **Full unit suite:** `11050 pass`, `35 fail`, `10 skip`, `1 todo` — `Ran 11096 tests across 542 files. [3185.24s]`, from 2026-12-27 22:46:53Z to 2026-12-28T07:39:59 local (the stamps of a log of the tab are in UTC; the part of the chain, local), at the head `856f8dbaf`, under a private temp folder of 58 bytes; 53m6s (exit 1). **The row of this piece is not named in the suite** (bun prints no line for a passing row: it is not named among the 35). Compared by name with the baseline of main `f87d1ea52` (`c1-compare.log`): **22 AS ON MAIN (1 of them red alone too: #374), 13 NEW, 11 GONE**; 14 ran alone, 1 of them red (the clone `/tmp/a889chain/clone-main` at the sha of the baseline: its head is in `c1-chain.log.part`). Of the 13 NEW: 1 is not on the tree of the baseline (#208, attempt 2) and 12 are green alone on main. **The 12 ran alone on the branch too, by their 8 files** (`b1-alone-on-branch.log`, at `856f8dbaf`, a tree with no tracked change): 8 of 8 files exit 0, the load of one minute 5.77 to 8.75 — stagehand-log: 21 pass, 0 fail; alt-chord-399: 40 pass, 0 fail; definition-source-426-real: 2 pass, 0 fail; hscroll-497-client: 24 pass, 0 fail; completion-at-point-client-807: 13 pass, 0 fail; agent-state-manifest-811b: 39 pass, 0 fail; agent-list-811c: 21 pass, 0 fail; key-names-448: 14 pass, 0 fail; 174 rows. None is of the piece: it changes one row of one file of test, and that file is green alone and its row is green in the suite. The ninth file, `process-ops` (the name #208, attempt 2, is not on the tree of the baseline): 5 pass alone on the branch (`b2-process-ops-alone-on-branch.log`). The row of this piece ran in the suite and was not skipped (no `(skip)` line names it; the only `(fail)` of its file is `C-1`).
- **The other row of the real client of this file (`C-1`) is RED in the suite**, by `takeKeys` (`timed out waiting for the cursor back on line 1, column 1`): the second cause (M-10, Q-5). It is red by a wait of the helper in seven suite logs of the papers of the lead since 2026-12-25 (`takeKeys` in four, a popup after a key in three), and NEW against the baseline alone: that run of main did not meet it. Green alone on main (the compare) and on the branch (`b1`: 21 pass).
- **Sweep:** none — the piece changes no file under `src/` and no file under `tmax-use/`: nothing the sweep reads changed.
- **Typechecks:** src, test, whole: exit 0, 0, 0 at `856f8dbaf` under the lock (`c1-chain.log.part`); and on the head that lands: `logs/typecheck-landing.log`.
- **What changed after the chain:** `docs/specs/SPEC-889-agent-list-row.md` alone (`git diff 856f8dbaf..HEAD --name-only`): the
  criterion C-8 (`b59583cac`: its first text rested on the count of the walk of #811, which its logs do not hold for five
  mutants) and the record with the Status of the spec. No file of code, of test or of script changed after the chain.
- **The rebase (08:09, read by the clock in the command that wrote it).** Main moved under the piece, from `fb6a7e321` to
  `c27dfe93e`: the row engine (SPEC-863, piece 1) landed at 06:50 while the chain ran. The delta shares no file of CODE
  with the piece — `docs/learnings.md` alone, where both appended a section — so the LIGHTER SET is the set of the landing
  (the decision of the lead of 2026-12-18 23:25; the order of this tab). The branch was rebased on it: nine commits, one
  conflict (`docs/learnings.md`), resolved from the text of main with the section of the piece after it, and proven:
  `git diff origin/main -- docs/learnings.md` adds 38 lines and removes none; the diff of the row file against main is
  that of before the rebase (the lines changed, compared by their sum); nothing under `src`, `test`, `scripts`,
  `tmax-use` or `bin` is touched by the delta and the piece both.
- **The lighter set on the rebased head `bb51358d2`** (`landing/l1-lighter.log`, a tree with no tracked change):
  14 of 14 files alone, exit 0, 488 rows, at 2026-12-28 08:02:52; — the file of the piece (21 pass)
  and the 13 files of test the delta of main touched (`git diff --name-only fb6a7e321 origin/main -- test/unit`),
  each whole, at a load of one minute 8.39 to 11.99; the row alone 3 of 3 under the
  48-byte folder (`logs/l1-row.log`); the three typechecks exit 0 (`logs/typecheck-lighter.log`). The suite was not run
  again and the sweep not at all.
- **A slip of the tab, said here.** The lighter set ran the WHOLE walk of the fifteen mutants a second time, OUTSIDE the
  lock (`logs/walk-lighter-control.log`, from 2026-12-28T00:02:52Z to 00:06:26Z): its script named a rehearsal of the
  control alone and gave the walker no name, and the walker without one runs its list whole. A walk is a heavy run and
  goes through the lock (rules/machine.md). BUGS523 held the lock at 07:45; the folder of the lock was last
  changed at 08:01 and the lock was free at 08:09: whether a holder ran in those three minutes and a half is not
  told by any record this tab can read. The lead is told in its line. Its verdicts are those of
  the chain (10 killed, 1 survived, 4 fault); it stands as a measure on the rebased head beside the walk of the chain,
  never in its place.
- **The shas of this record.** Every sha named above, before this bullet, is from BEFORE the rebase: the rebase renamed
  each commit. By their subjects:
  - `221093456` → `f2039a2c7`: docs(specs): SPEC-889 and its record
  - `34ccaa609` → `b1d08ea6b`: test(agent-list): the row of the real client types the stand-in by its path from the folder of the shell
  - `c5afcaf2d` → `4d96355c6`: docs(learnings): what the row of the agents list taught
  - `6dc082494` → `4baf13afb`: docs(specs): SPEC-889
  - `32da3149f` → `1dd9fcb54`: test(agent-list): the two comments of the row of the real client say what was counted
  - `0d3cd2ff0` → `536162603`: docs(specs): SPEC-889
  - `856f8dbaf` → `ff55ba4dd`: docs(specs): the record
  - `b59583cac` → `6b009c7f0`: docs(specs): SPEC-889
  - `01edc20cf` → `bb51358d2`: docs(specs): RECORD-889 and SPEC-889
