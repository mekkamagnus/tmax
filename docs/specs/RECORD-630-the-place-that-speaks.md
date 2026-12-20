# RECORD-630 — the record of the run of the place that speaks (#630, piece 3)

The history of the rounds of `SPEC-630-the-place-that-speaks.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. This file is never read whole in a round: a round reads the spec, the
section of the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | The finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-1 | MAJOR | the criterion and the row promised "thirty looks at least" in a window of 600 ms: the window holds seventeen (a look costs its 20 ms and its calls of `ps`, about 35 ms), as the red log itself shows | fixed after round 1 |
| F-2 | 1 | C-3 | MINOR | the comment of the row by the script says "three looks more at least … four lines": the window gave two looks more, three lines | fixed after round 1 |
| F-3 | 1 | C-3 | MINOR | the leaving of the queue was proved by the line of the script alone ("it left the queue" is said whatever the removal answered): the queue was not read after the exit | fixed after round 1 |
| F-4 | 1 | C-2 | MINOR | no assertion tied the age of a later line to its moment: five lines all carrying the age of arrival would pass both rows | fixed after round 1 |
| F-5 | 1 | — | MINOR | the census searched one file: `test/unit/adw-flow.test.ts` reads `heavy-run: waiting behind` twice — a fourth row, and a reader of the line | fixed after round 1 |
| F-6 | 1 (coach) | C-1 | MINOR | MEMBER-1: the comment said "a line by look would be ten or more"; with a holder 100 s old the way before the piece gave a line by change of SECOND: two in the window | fixed after round 1 |
| F-7 | 1 (coach) | C-1 | MINOR | MEMBER-2: `looks` counted the asks of `ps` for the watch AND for the holder: "ten looks" were five | fixed after round 1 |
| F-8 | 1 (coach) | C-7 | MINOR | MEMBER-3: C-7 cited the red of the rows before the fix (17 lines) alone; the rows that land receive 2 where 1 is asked by the function | fixed after round 1 |
| F-9 | 1 (coach) | C-3 | MINOR | F-4 not closed by the row by the script: its title promised the age at that moment and the row asked only that an age is there | fixed after round 1 |
| F-10 | 1 (coach) | — | MINOR (a text) | MEMBER-5: the Status of the spec said "round 1 to come" at a head whose record holds round 1 | fixed after round 1 |

## Measured before round 1

What was measured before a line was changed. One line by measure: what was measured, by what, what was observed.
Every hour is that of the machine (UTC + 8), read in a log or by `date`.

| ID | What was measured | By what | What was observed |
|---|---|---|---|
| M-1 | The lines of wait in the logs of the takes of #627, on the code of `main` | `wc -l` and `grep -c "heavy-run: waiting"` on `GRADE/627/landing/take-first-chain.log` and `GRADE/627/landing/take.log` (the takes of the two chains of #627, by the same script as `main` `98153097` for this line); the same lines with the age cut out, `sort -u` | The first take (it waited from 10:07 to 11:05): 3,382 lines of wait in a log of 3,387; all differ (the age); without the age 2 distinct lines (behind the chain of #624, then behind the baseline of `main`). The second (12:25 to 12:40): 928 lines of wait in 933; without the age 2 distinct |
| M-2 | The rows of the piece against the script of `main` `98153097` | `bun GRADE/630/one.ts red-on-main-heavy-run --pattern "speaks when its place changes" test/unit/heavy-run.test.ts`, at 13:19:52 (the first line of the log names `98153097`) → `GRADE/630/red/red-on-main-heavy-run.log` | 0 pass, 2 fail: the row by the function received 17 lines of wait where 1 was asked (the age: "590ms ago", "626ms ago"); the row by the script received 3 where 1 was asked |
| M-3 | The whole files on the fix, BEFORE its commit (the tree at `98153097` with the two files of the fix changed: the first line of each log says so) | `bun GRADE/630/one.ts green-whole-file-heavy-run …`, then `green-rows-630` after the step of the order was added to the row; the typechecks → `GRADE/630/logs/`, `GRADE/630/typecheck/` | `test/unit/heavy-run.test.ts`: 52 pass, 0 fail (50 on `main`: two rows more); `test/unit/lead-watch.test.ts`: 30 pass, 0 fail; `test/unit/main-baseline.test.ts`: 31 pass, 0 fail. `typecheck:src`, `typecheck:test`, `typecheck`: exit 0 |
| M-4 | The whole file on the rows as round 1 asked them to be; the two rows of the piece against the script of `main` again, in their final shape; the row of the engine that reads the line | `bun GRADE/630/one.ts after-r1-heavy-run test/unit/heavy-run.test.ts` (13:32:37); `bash GRADE/630/red-on-main.sh red-on-main-final-rows` (13:33:55: the script of `main` `98153097` in the tree, the one of the head put back and compared byte by byte); `bun GRADE/630/one.ts adw-flow-the-row-of-the-lock test/unit/adw-flow.test.ts --pattern "…"` (13:34:45) → `GRADE/630/logs/`, `GRADE/630/red/red-on-main-final-rows.log` | The whole file: 52 pass, 0 fail (HEAD `3547b73f` in the first line; `heavy-run.test.ts` 52 pass, 0 fail). The final rows against the script of `main`: 0 pass, 2 fail — the row by the function received 2 lines of wait where 1 was asked (the holder is 100 s old in that row: the age changes once a second, and the window is 1.1 s), the row by the script 3 where 1 was asked. The row of the engine ("the lock of the engine and the lock of the script are ONE…") on the head: 1 pass, 0 fail |
| M-5 | The coach of round 1, run AFTER the fix; the rows and the spec after its members; the rows against the script of `main` in their last shape | `bash GRADE/630/round.sh coach 1 …` (13:37:24 to 13:41:54 → `GRADE/630/round-1/COACH.md`: F-1 to F-5, four closed, F-4 not closed by the row by the script; MEMBER-1 to MEMBER-5); `bun GRADE/630/one.ts after-coach-heavy-run test/unit/heavy-run.test.ts` (13:43:17); `… after-coach-2-heavy-run` (13:44:39); `bash GRADE/630/red-on-main.sh red-on-main-final-rows-2` | The first run after the coach: 51 pass, 1 fail — the last window counted no look (the holder was another then): the count follows the holder of the moment since. The second: 52 pass, 0 fail. The last rows against the script of `main`: read in the log named |

## Seen red on the code of main

M-2: two rows red on `main` `98153097` at the assertion of the defect, in their first shape (`GRADE/630/red/red-on-main-heavy-run.log`). M-4: the rows in the shape that lands, red there too (`red-on-main-final-rows.log`).

## Round 1 — 2026-12-20

- **Head:** `3547b73f`, `docs(specs): #630 — RECORD-630: M-3 says that its runs were made before the commit of the fix`. **Grader:** glm-5.4[1m] (13:27:38 to 13:31:20; `GRADE/630/round-1/`).
- **Verdict:** C-1: NOT MET; C-2: MET; C-3: MET; C-4: MET; C-5: MET; C-6: DEFERRED; C-7: DEFERRED; C-8: DEFERRED; C-9: DEFERRED; `GRADE: 7/10`.
- **Coach:** none before the fix — AGAINST THE RULE of the loop (a coach runs between the grader and the fix in every round below the bar: docs/learnings.md): the tab fixed at once. The coach is run after the fix and before round 2; its answer is written under round 2.
- **Classes:** three. (a) A NUMBER OF A CRITERION IS TAKEN FROM THE POLL, NOT FROM THE CLOCK (F-1, F-2): "one every 20 ms" forgot the 15 ms of the calls of `ps` by look. (b) A ROW PROVES BY THE WORDS OF THE SCRIPT WHAT IT SHOULD READ IN THE FOLDER (F-3), and does not read what its title promises (F-4). (c) A CENSUS SEARCHES ONE FOLDER (F-5).
- **Fix:** `fcb56267`, `docs(specs): #630 — after round 1 (7/10)…`: C-1 counts the LOOKS a window gives (at least ten, by a door the row counts through), C-2 asks that a later line names an older age, C-3 reads the queue after the exit, C-4 and the census name the fourth row and the one reader. `cfd8a2ea`, `test(scripts): #630 — after round 1 (7/10)…`: the row gives a window of 1.1 s at each step and counts its looks through `askPs`; the holder is 100 s old and each later line names an older age; the row by the script reads the queue after the exit.
- **Tokens (bytes / 4):** prompt 3768, spec 1723, verdict 720, coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
