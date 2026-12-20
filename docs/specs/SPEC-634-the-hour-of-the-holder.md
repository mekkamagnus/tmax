# SPEC-634 — The hour of the holder: `status` says from when a holder HOLDS, and a pid alone frees no lock (#634, piece 1)

Status: landed on 2026-12-20 on `main` (the head of the piece: `e56007db`; the commit of the Evidence follows it); grade 9 at round 1 (glm-5.4[1m]), and 9 at each of the four reads of the heads that followed; F-15 to F-18 are MINOR and open, for the lead to file

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the record file:
`RECORD-634-the-hour-of-the-holder.md` beside this file. This file changes only when the goal, a criterion, a
decision, the census, a point under Open, a point under "Out of this piece" or "Where the rest is" changes, or
its Status. Rule: `rules/specs.md`.

Written 2026-12-20 from issue #634 and the order of the lead (`LOCK634-ORDER.md`, not committed), on `main`
`c4e17774`. The order gives three pieces on one script, `scripts/heavy-run.ts`, and this is the first; the
other two are #627 (the folder of the lock follows a private HOME) and #630 (a take that waits speaks every
second). The order was written under the rule of the user of 2026-12-17 ("Three, lead starts next").

## Goal

The lock of the machine is exclusive and its queue is by arrival, and what it SAYS is true. Issue #634 reports
that a second chain took the lock at 19:39:18 while the chain of #498 held it ("taken 19:32:51, holder alive").
The cause was found by a measure: the lock did not let it. `status` named as "taken" the hour at which a take
**arrived**, not the hour at which it **took** the lock: a take that waited an hour was shown as the holder
of that hour, beside the chain that really held the lock. After this piece:

1. the folder of a holder says the moment of the take. `status` names a holder `taken <that hour>`; a waiter is
   said `waiting since` the hour it arrived; and the line of a waiter names the hour its holder took.
2. `release --as <pid>` frees the lock only when that pid is still the process named in the holder, and the holder
   is read again right before anything is removed. Before, the pid alone freed it, where the two other doors that
   remove a holder compare the start time too.
3. Three rows of `test/unit/main-baseline.test.ts` count only the folders their own `make` made (#654, written
   into this piece by the lead): each works in a short private base of the temp files.

The lock itself — who takes it, and in which order — is not changed by this piece. Its rows are eight, and three
rows of another file are rewritten.

## Decisions of the user

The labels are quoted; the place is named.

- 2026-12-17, about 13:12: "Recommended options at once" — a question for the user no longer stops a piece
  (the pane; `LOCK634-ORDER.md` quotes it).
- 2026-12-18, 04:10: decision 2 of RFC-060, where the lock lives: "one by machine, in a fixed folder of the
  home"; decision 3, the order of the queue: "by arrival" (the dialog `/ask-user-question` of the lead;
  `SPEC-533-machine-owner-p1.md`). This piece changes neither.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The folder of a holder says the MOMENT OF THE TAKE: `acquireLock` writes the holder with a `since` that is the moment it makes the holder, whatever `since` the record it was given carries; the taker still frees it by its pid and its start time | `test/unit/heavy-run.test.ts` row "a holder is written with the hour at which it took the lock…" |
| C-2 | `status` names a holder `taken <the hour of the take>`. A take that waited is in the queue, `waiting since` its arrival, while another holds; when it holds, the hour said is after the end of the run before it and after its own arrival by the time it waited; and every line of a waiter behind it names that hour | row "status says of a holder the hour at which it took the lock…" |
| C-3 | `acquire --as` writes the same hour: behind a holder it waits, and the holder it writes names an hour after that one was removed | row "acquire holds the lock from the hour at which it took it…" |
| C-4 | `release --as <pid>` frees the lock only when that pid is still the process named in the holder: live, with the start time of the record. The same pid with ANOTHER start time removes nothing and the next run takes the lock over; a look that cannot say (`ps` does not answer) removes nothing; and nothing of the holder is removed while a file that is not ours is in the folder of the holder. Each refusal says what is known and no more: on a holder being written it says so and says its age, past the grace it says that the writer never wrote and that `release` frees it, and on a free lock it says that the lock is free. The holder is read AGAIN right before anything is removed: a holder that changed while its process was asked about, or went, is not removed | rows "release --as frees no lock but the one its own process holds…", "release --as frees nothing on a look that cannot say…", "release --as of the process in the lock whose folder holds a file that is not ours…" "release --as on a holder being written, on a folder whose writer never wrote, and on a free lock…" and "release --as reads the holder again right before it removes…" |
| C-5 | The lock is exclusive and its queue by arrival at the head: the four rows that pin it with real takes are in the tree unchanged and pass with every other row of the file | rows "at no moment do two heavy runs overlap…", "in order of arrival…", "a run that arrives does not pass a waiter…", "two takers of one dead lock at once…" |
| C-6 | On the code of main, in a folder of the lock of the measure's own: takes started together and staggered never overlap and are served by arrival; and the hour in the folder of a holder was the hour of its arrival | `GRADE/634/measure/stress-head.txt` (record) |
| C-7 | The takes of the night whose log exists: each arrived at the hour `status` gave it and took the lock later; no two holds overlap; they were served by arrival | `GRADE/634/measure/night.txt` and the logs it names (record) |
| C-8 | The rows of the piece were seen red on `main` `c4e17774`: seven at the assertion of the defect; the eighth, that calls the function which is the change, cannot load there (the record says so). They are green at the head; the whole file is green alone at the head | `GRADE/634/red/`, `GRADE/634/logs/` (record) |
| C-9 | The typechecks pass: `bun run typecheck:src`, `typecheck:test`, `typecheck` | the logs of the landing (record) |
| C-11 | Three rows of `test/unit/main-baseline.test.ts` count only the folders their own `make` made: each works in a short private base of the temp files, removed at the end of the file by a validated operand. Under a folder `mb-*` of ANOTHER made and removed twice a second in the base the OLD rows read, they were red; the rows of the head read a base of their own, where nothing of another is made, and are green (F-16 of round 5) | `GRADE/634/measure/654.ts` → `GRADE/634/logs/rows-654-old.log`, `rows-654-new.log`; the rows "…ended by a signal removes the trio it made…" (two) and "a trio the script makes itself…" |
| C-10 | The full unit suite and the sweep ran under the lock at the head that lands, compared by name with the baseline of main; the mutation run was made once and every mutant was killed | the record, under Evidence (record) |

## The census of each class

Every member by a search of the code on `main` `c4e17774` (`rg`), and what this piece does to it.

| Class | Count | Where the list comes from |
|---|---|---|
| Writers of the folder of a holder in the script | 1 | `rg -n 'makeRecordDir\(holderDir' scripts/heavy-run.ts`: in `acquireLock`. It writes the moment of the take (C-1) |
| Holders written by hand, in the rows | 22 on `main`, 33 at the head | Three ways. `rg -n 'writeHolder\(' test/unit/heavy-run.test.ts` without its definition (line 171): 15 calls on `main`, 25 at the head (the rows of this piece); `rg -n 'makeRecordDir\(join\(LOCK, HOLDER\)' test/unit`: 6 (`main-baseline.test.ts:260`; `lead-watch.test.ts:394, 479, 499, 505, 540`); file by file with `mkdirSync` and `writeFileSync`: 1 on `main`, 2 at the head (`heavy-run.test.ts`, the row "status: the folder…", in its own `status-lock`). All in a folder of the lock that the test names (F-3 of round 1 corrected the count of this row) |
| Lines of the script that say the `since` of a holder as an hour | 4 | `lineOf(…, "taken", …)` in `scripts/heavy-run.ts`: the line of the holder in `status`, the line of waiting, the warning of a takeover, the refusal of `release`. All four read the folder, so all four say the hour of the take after C-1 |
| Doors of the script that remove the folder of a holder | 3 | `removeRecordDir(join(lockDir, HOLDER))`: `takeOver` (the same dead record, pid and start time, under the guard), `releaseHolder` (pid and start time), `release --as` (the pid alone: changed by C-4) |
| Files of `scripts` and `test` that NAME the script | 6 on `main` and at the head | `git grep -l 'heavy-run\.ts"' c4e17774 -- scripts test`. Five import its functions: `scripts/lead-watch.ts`, `scripts/main-baseline.ts`, and the rows `heavy-run`, `lead-watch`, `main-baseline`. The sixth, `test/unit/adw-flow.test.ts` (line 809 on `main`), builds the path of the script and starts it with `take` under the test hooks of the engine, in a folder of its own. `lead-watch` carries the `since` of a holder into its model and says nowhere an hour of it; the hour of a WAITER (its arrival) is not changed (F-7 of round 2 corrected the count of this row) |
| Rows that pin the lock with real takes, before this piece | 4 | `test/unit/heavy-run.test.ts`: "at no moment do two heavy runs overlap…", "in order of arrival…", "a run that arrives does not pass a waiter…", "two takers of one dead lock at once…" |
| Rows of `test/unit/main-baseline.test.ts` that count the folders `mb-*` of a base of the temp files | 3 on `main`, 3 at the head (in a base of their own) | `rg -n 'startsWith\("mb-"\)' test/unit/main-baseline.test.ts`: five lines — 182 is the check of the operand in `afterAll`; 532 and 790 the two rows of SIGTERM; 885 and 895 the row of the trio (F-18 of round 5). On `main` they read the real base of the account (`realTempBase()`); at the head `privateBase()` (#654) |
| Copies of the script in the worktrees of the machine | 10 | `shasum` of `scripts/heavy-run.ts` and `scripts/run-bounded.ts` in every worktree that holds one: all identical to `main` (the record, M-1) |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the text.

- **Q-1 (asks)** `status` says of a holder the hour of the take alone. Must it also say how long that holder
  waited before it took (the hour of its arrival)? (a) no: the least change — the arrival is in the queue
  while the take waits, and in the log of the take; (b) yes, as a second hour on the line of the holder.
  Recommended: (a). State: open — built on (a).
- **Q-2 (asks)** `release --as <pid>` for a pid that is the one in the lock but is no longer a live process
  (gone, or the pid is another's now): (a) it refuses and says so, and `release` (or the next run, by the
  takeover) frees the lock; (b) the old way: the pid alone frees it. Recommended: (a) — "a pid alone is not a
  process" (`rules/machine.md`, rule 5). The engine calls `release --as` with its own pid while it lives, and
  does not read the exit. State: open — built on (a).
- **Q-3** The event of #634 itself (2026-12-19 at 19:39) cannot be read again: the logs of the tab of #498
  and of the tab of the manuals of that hour are gone (the folders of the papers of those tabs hold none).
  The three readings of the night that CAN be read are all the same defect (the record, M-3). Recommended:
  leave — nothing to build. State: open.

## Out of this piece

- A take can sit in `recordOf` for as long as `ps` does not give it its start time (up to its limit, 6 h by
  default): it is in no queue then, and `status` does not show it (`scripts/heavy-run.ts`, `recordOf`). Not
  measured tonight; for the lead to judge.
- A waiter stood FIRST in the queue at 04:20:40 on 2026-12-20 (the take of the engine tab saw itself "place 2
  of 2" behind it) and was gone by 04:22:28: no log of it was found, and it was not identified. The lock was
  held by another from 04:17:06 to 04:22:28, so it took nothing.
- `status` numbers the dead waiters in its list, and counts them in "queue: N waiting" while the line of a
  waiter counts the living alone (`statusLines`). A truth of the COUNT, not of the order.
- A row of the runner is red alone under a load and green after: `test/unit/run-bounded.test.ts`, "endTreeOfPid
  signals neither a group nor a pid of a leader whose pid reads as another's" (line 434: it receives no child
  of its leader, a `sleep 30` started a moment before the table is read). Red alone four times at loads of 176,
  37, 25 and 54, green nine times after (the record, M-11). The file and `scripts/run-bounded.ts` have the same
  bytes on `main`: not of this piece. For the lead to file.
- OPEN after the 9, MINOR, for the lead to file (the record, round 5): F-15 — `releaseAs` compares nothing between its second read and its removal (a few file reads), and a folder gone at its `readdirSync` ends the script with no line (`scripts/heavy-run.ts`); F-17 — a comment above `trios()` in `test/unit/main-baseline.test.ts` still says "under the base of the machine".
- 135 folders `mb-*` were in the real base of the temp files of the account at 07:05 on 2026-12-20 (`ls …/T | grep -c '^mb-'`):
  trios that runs left behind, of this tab among them (the folders named in `.private-folders-of-634.txt`). For the
  lead to judge: a trio made by a run that does not end it stays.
- #627: the folder of the lock follows a private HOME (piece 2 of the order). #630: a take that waits says its
  place every second (piece 3).
- A run that does not go through `take` is invisible to the lock: `suite-of-tree.ts` of the engine tab (in its
  `GRADE/056/trial-stop/`) takes the lock; a script of another tab that runs a suite without it is the
  business of that tab.

## Where the rest is

- The record of the run: `RECORD-634-the-hour-of-the-holder.md`.
- The order of the tab: `LOCK634-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, the two measures and their readers): `GRADE/634/` (not committed).
- The rules of the lock: `rules/machine.md`; the design: `docs/rfcs/RFC-060-one-owner-of-the-machine.md`,
  `SPEC-533-machine-owner-p1.md`.
