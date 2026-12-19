# RECORD-634 — the record of the run of the hour of the holder (#634, piece 1)

The history of the rounds of `SPEC-634-the-hour-of-the-holder.md`. A section is added after each round, and a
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
| F-1 | 1 | C-4 | MINOR | `release --as`: on a look that cannot say the line says "it is gone, or the pid is another's now" and advises `release`, which refuses that look too; the row read only "nothing was removed" | fixed after round 1 |
| F-2 | 1 | C-4 | MINOR | `release --as`: when the folder of the holder cannot be removed the line says that the pid is not the process in the lock | fixed after round 1 |
| F-3 | 1 | — | MINOR | the census of the spec counts the holders written by hand at the HEAD as those of `main`, counts the definition of `writeHolder`, and misses seven written another way | fixed after round 1 |
| F-4 | 1 | C-8, C-10 | MINOR | M-9 says "43 pass, 0 fail" of a name of log whose FIRST run was red and was written over by the second; the record carried only the green one | fixed after round 1 |

## Measured before round 1

What was measured to find the cause, before a line was changed. One line by measure: what was measured, by
what, what was observed. Every hour is that of the machine (UTC + 8), read in a log or by `date`.

| ID | What was measured | By what | What was observed |
|---|---|---|---|
| M-1 | Whether the copies of the script on the machine are one script | `shasum` of `scripts/heavy-run.ts` and `scripts/run-bounded.ts` in every worktree of the clone that holds them; `git show origin/main:… \| shasum` | 10 worktrees hold the two files, and there is ONE hash by file: `ea758695…` and `fd749c5e…`, those of `origin/main` `c4e17774`. The two worktrees of the engine tab (`tmax.wt-adw-056`, `tmax.wt-adw056-564`) hold that script. The main checkout (`9a564b7a`) holds neither file. So the copy of the engine tab is not a cause |
| M-2 | What `status` says of a holder that waited | `bun scripts/heavy-run.ts status` at 05:11:11 on 2026-12-20; the log of that take (`tmax-lead-captures/terminal-probe-2026-12-20/issue-641/take-641.log`); the file `run` in the folder of the holder | `holder: "641 (the lead) …" — pid 96850, taken 04:25:31 (45m41s ago)`. Its log holds 2076 lines of waiting, from 04:25:31 to 05:01:35, then `the lock is taken`. The file `run` of the holder names its leader, started 05:01:36. The hour said is that of the ARRIVAL, 36.1 minutes before the take |
| M-3 | The takes of the night of 2026-12-19 to 20, by their logs | `bun GRADE/634/measure/night.ts <the folder of the worktrees>` → `GRADE/634/measure/night.txt` | Ten logs read. Eight takes whose arrival AND taking are read in a log: no two holds overlap, and they took the lock in the order of their arrivals. By take: chain t of the manuals tab 01:24:10 (it did not wait); main-baseline of the engine tab arrived 01:40:57, took 01:50:41 (waited 9.7 min); its unit suite arrived 02:17:20, took 03:17:56 (60.6 min); the lead, #640 first, arrived 03:02:07, took 03:44:44 (42.6 min); the lead, #641 first, arrived 03:37:52, took 04:17:06 (39.2 min); the lead, #640, arrived 04:22:07, took 04:24:46 (2.6 min); the sweep of the engine tab arrived 04:24:46, took 04:54:02 (29.3 min); the lead, #641, arrived 04:25:31, took 05:01:36 (36.1 min). Two more are read by their arrival alone: the three files apart of the engine tab arrived 04:20:40 (its log ends 04:24:46 after a leader of 129 s: it took about 04:22:37); the mutation run of #564 arrived 04:55:34 and had not taken the lock when its log was read. Each take began one or two seconds after the one before it ended |
| M-4 | The lock of `main` in a folder of its own | `bun GRADE/634/measure/stress.ts <the script of the head, before the change> 5 6 1500` → `GRADE/634/measure/stress-head.txt`, at a load of 176 | 30 takes (5 rounds of 6, staggered by 1.5 s): 0 overlaps; 5 rounds of 5 served by arrival. Of the 25 takes that waited, 15 were read in the folder of the holder while they held: 15 of 15 said `since` at the hour of their ARRIVAL, 1.2 to 3.4 s before their own run began; 10 were not read by the poll of the measure |
| M-5 | The three readings of "two chains at once" against the logs | The handoff of the manuals tab ("For the lead", 1); the order of the lead (1); M-2 | The same defect three times. (a) The tab of the manuals read `status` naming the main-baseline of the engine tab "taken 01:40:57" while its chain t held the lock: that take ARRIVED at 01:40:57 and took at 01:50:41, one second after chain t ended (01:50:40). (b) The lead read "taken 02:17:20" for the unit suite of the engine tab: that is the moment of its arrival (the first line of its log, `2026-12-19T18:17:20.712Z`); it took at 03:17:56. (c) The take of #641 of the lead: M-2 |
| M-6 | The queue about 04:26, which the order of the lead read as not by arrival | The lines of waiting of four takes (`land-cip-c-apart.out`, `take-640.log`, `suite-land-cip-sweep.log`, `take-641.log`): whom each stood behind, its place | The same queue in the four logs, by arrival: the three files apart (04:20:40), #640 (04:22:07), the mutation run of #564 (04:24:40), the sweep (04:24:46), #641 (04:25:31). They took in that order (M-3; the first take of #564, pid 93530, held from about 04:54:00 and is known by the lines of the sweep and of #641 alone). No take "queued at 03:24" is in those lines; one waiter stood first at 04:20:40 and was gone by 04:22:28 (the spec, "Out of this piece") |
| M-7 | The event of #634 itself (2026-12-19, 19:39) | A search for the logs of the tab of #498 and of the tab of the manuals of that hour | NOT READ: the papers of those two tabs are gone, and the logs of the manuals tab before 00:13 were removed by that tab. The reading fits the defect (a chain shown "taken" at its arrival while another held), but it is not measured |
| M-8 | The five rows of the piece against the SCRIPT of `main`, with the file of tests of the head | `bash GRADE/634/red-on-main.sh c4e17774 red-five-rows-on-c4e17774`: the script of `c4e17774` is read from git into the tree, the five rows run alone through the runner, the script of the head is put back and compared byte by byte → `GRADE/634/red/red-five-rows-on-c4e17774.log` | 0 pass, 5 fail: 5 of 5 red, each at the assertion of the defect (lines of the file: 253, 595, 611, 632, 840): the hour in the folder of the holder is that of the arrival (rows of C-1, C-2, C-3); `release --as` frees for the pid alone, and on a look that cannot say (rows of C-4) |
| M-9 | The whole file of the lock, alone, at the head; the files that read the script | `bun GRADE/634/one.ts green-whole-file-final test/unit/heavy-run.test.ts`; `… green-neighbours-final test/unit/main-baseline.test.ts test/unit/lead-watch.test.ts test/unit/adw-flow.test.ts` → `GRADE/634/logs/` | `heavy-run.test.ts`: 43 pass, 0 fail (Ran 43 tests; every row of the piece among them). `main-baseline.test.ts`: 31 pass, 0 fail; `lead-watch.test.ts`: 29 pass, 0 fail; `adw-flow.test.ts`: 49 pass, 0 fail. A run under a temp folder as long as that of the wrapper of the suite: none — the rows of the piece make no socket |
| M-10 | The typechecks on the final tree | `bun run typecheck:src`, `typecheck:test`, `typecheck` → `GRADE/634/typecheck/` | `typecheck:src`: exit 0; `typecheck:test`: exit 0; `typecheck`: exit 0 (the final tree, 05:53 on 2026-12-20; no line of error in the three logs) |
| M-11 | `test/unit/run-bounded.test.ts`, a file that imports `scripts/run-bounded.ts` alone | alone in this tree through `one.ts` four times (`green-neighbours-on-the-fix`, `green-run-bounded-again`, `green-run-bounded-again-2`, the first in the run of the neighbours); the same file on a disposable copy of `main` `c4e17774` (`git archive`) and here again by hand | RED alone four times (35 pass, 1 fail: the row `endTreeOfPid signals neither a group nor a pid of a leader whose pid reads as another's`, line 434, receives no child of the leader), at loads of one minute of 176, 37, 25 and 54; then GREEN nine times in a row at loads of 57 to 89: by its name three times in each tree, whole once here and three times on the copy of `main`. The file and `scripts/run-bounded.ts` have the same bytes on `main` and here, and the piece touches neither: it is under "Out of this piece" of the spec |
| M-12 | A CORRECTION of M-9 (F-4 of round 1) | the consoles `GRADE/634/files/run-1.console` and `run-2.console`; the row at 06:01 on 2026-12-20 | The log `green-whole-file-final.log` was written TWICE under one name by `one.ts`. Its first run (05:32:41 to 05:33:32) was RED: 42 pass, 1 fail — the row "release --as frees nothing on a look that cannot say" received exit 0 — and its second (05:38:11 to 05:39:05; 43 pass, 0 fail) wrote over it. The red was the ROW's, not the script's: an EMPTY path does not hide `ps` (the system then looks in its own folders); since 05:37 the row gives a folder that holds no `ps`, and the script then answers exit 1 (the row is red on `main` with the same folder: M-8). That first run began in the second in which `red-on-main.sh` put the script of the head back; one row alone was red, and that row starts the script as a CHILD, which read the script from the disk seconds later — a reading, not a measure. Two more names were written twice (`red-five-rows-on-c4e17774`, `green-run-bounded-again`): their first runs are in the consoles. `one.ts` never writes over a log since (a second run has `-2`). The whole file runs once more alone at the head that lands, under a name of its own, with nothing else in the tree (Evidence) |

## Seen red on the code of main

The five rows of the piece, with the file of tests of the head and the script of `main` `c4e17774` in the tree
(`GRADE/634/red-on-main.sh`; the script of the head is put back at every exit and was compared byte by byte
after). Run alone through `scripts/run-bounded.ts` with a private HOME, TMPDIR and socket, at 05:38 on
2026-12-20. The log: `GRADE/634/red/red-five-rows-on-c4e17774.log`.

| Row (the file and the line of its assertion) | On `c4e17774` the row received |
|---|---|
| heavy-run: one lock, one queue > status says of a holder the hour at which it took the lock: a take that waited behind another is named holder with an hour after the end of the run before it, and the one behind it waits `behind` that hour (line 253) | >= 1797716286126 asked; 1797716283491 received |
| heavy-run: acquire and release > acquire holds the lock from the hour at which it took it: behind a holder by hand it waits, and the holder it writes names an hour after that one was removed (line 595) | >= 2000 asked; 0 received |
| heavy-run: acquire and release > release --as frees no lock but the one its own process holds: a holder whose pid is that of a live process with ANOTHER start time stays, and the next run takes it over (line 611) | 1 asked; 0 received |
| heavy-run: acquire and release > release --as frees nothing on a look that cannot say: the pid is the one in the lock and `ps` does not answer, so the holder stays (line 632) | 1 asked; 0 received |
| heavy-run: the parts, by the function > a holder is written with the hour at which it took the lock: the `since` in its folder is the moment of the take, not the arrival of the record it was given; the taker frees it by its pid and its start time (line 840) | >= 1797716290438 asked; 1797712690432 received |

Each red is the red of the defect: the first three received the hour of the ARRIVAL where the row asks for the
hour of the take; the last two received the lock FREED where the row asks for it kept.

## Round 1 — 2026-12-20

- **Head:** `9ee1f7e5`, `docs(specs): SPEC-634 and RECORD-634 — the hour of the holder (#634, piece 1)…`. **Grader:** glm-5.4[1m] (05:55 to 06:00; `GRADE/634/round-1/`).
- **Verdict:** C-1: MET; C-2: MET; C-3: MET; C-4: MET; C-5: MET; C-6: DEFERRED; C-7: DEFERRED; C-8: DEFERRED; C-9: DEFERRED; C-10: DEFERRED; `GRADE: 9/10`.
- **Coach:** none (the bar was met at round 1; a coach runs in a round below the bar).
- **Classes:** three, all MINOR and all fixed after the 9. (a) A LINE SAYS WHAT IS NOT KNOWN: the refusal of `release --as` had one line for every answer but "live", and one for a folder that stays (F-1, F-2). (b) A COUNT IN A CENSUS is read at the head and called that of `main` (F-3). (c) A LOG IS WRITTEN OVER and a red run is no longer in the tree (F-4).
- **Fix:** `a8afce69`, `fix(scripts): #634 — after the 9 of round 1…`: the refusal of `release --as` says one thing by answer — not the pid in the lock; the pid in the lock and a look that cannot say; the pid no longer that process; the process in the lock and a file that is not ours in the folder of the holder (nothing of the holder is removed then) — and the census row counts on `main` and at the head, by the three ways a row writes a holder. Rows: the two rows of `release --as` read the words of their line; a sixth row, the file that is not ours. `one.ts` gives a new name to a log; the record has M-12.
- **Tokens (bytes / 4):** prompt 9284, spec 2835, verdict 1081, coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
