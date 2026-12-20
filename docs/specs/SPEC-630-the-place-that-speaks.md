# SPEC-630 — The place that speaks: a take that waits says its line when something changes (#630, piece 3)

Status: landed on 2026-12-20 on `main` (the chain of the end ran on `5438fa39`, on `main` `98153097`; the head that lands is the commit of this Status); grade 9 at round 2 (7 at round 1; glm-5.4[1m]); F-11 and F-12 are MINOR and open, for the lead to file

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the record file:
`RECORD-630-the-place-that-speaks.md` beside this file. This file changes only when the goal, a criterion, a
decision, the census, a point under Open, a point under "Out of this piece" or "Where the rest is" changes, or
its Status. Rule: `rules/specs.md`.

Written 2026-12-20 from issue #630 and the order of the lead (`LOCK634-ORDER.md`, not committed), on `main`
`98153097`. The third piece of the order on one script, `scripts/heavy-run.ts`, after #634 and #627.

## Goal

A take that waited said its line at every look, because the age in the line ("13m23s ago") changed each second.
In the log of the first chain of #627: 3,382 lines of wait in a log of 3,387, for 58 minutes; without the age,
2 distinct lines. After this piece:

1. A take that waits says its line when it arrives in the queue, and then when the HOLDER, the ORDER of the
   queue or the NUMBER of waiters changes: never for the age alone. The line is the same, with the age of the
   holder at the moment it is said.
2. Nothing else of the lock changes: who takes it, in which order, what `status` says.

## Decisions of the user

- 2026-12-17, about 13:12: "Recommended options at once" — a question for the user no longer stops a piece
  (the pane; `LOCK634-ORDER.md` quotes it).
- 2026-12-18, 04:10: decisions 2 and 3 of RFC-060 (where the lock lives; the queue by arrival). Not changed.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | By the function: a waiting take says ONE line when it arrives; one more when a waiter arrives behind it (the number), when the order changes and the number does not (one ahead arrives, the one behind is taken out), when the one ahead is gone, and when the holder is another. Between those, nothing: each step gives the waiter a window of a second and a tenth with at least ten looks at the holder, counted by the row, and ONE line is added, never one by look | `test/unit/heavy-run.test.ts` row "a waiting take says its line when it arrives, and then only when the holder, the order of the queue or the number of waiters changes…" |
| C-2 | The line said carries the age of the holder at the moment of the line, the holder, and the place ("place N of M in the queue."): behind one holder a hundred seconds old, each line said a second later names an OLDER age (the holder was taken 100 s before: the ages are in minutes and seconds, and grow from line to line) | the same row; row "by the script: a take that waits three seconds behind a live holder says ONE line of wait…" |
| C-3 | By the script: a take that waits three seconds behind a live holder says ONE line of wait, with an age in it, and leaves the queue when it is stopped (exit 143): the queue, read from its folder after the exit, holds no waiter of its name | row "by the script: a take that waits three seconds behind a live holder…" |
| C-4 | The rows that read lines of wait, written before the piece, still pass: a waiter says "place 1 of 1", a third says behind whom it stands with the hour of the take, a take behind a lock being taken says so, and the final checks of the engine wait behind a run of a tab and say so | rows "in order of arrival…", "status says of a holder the hour at which it took the lock…", "a holder folder whose writer never wrote…"; `test/unit/adw-flow.test.ts` row "the lock of the engine and the lock of the script are ONE…" |
| C-5 | The key that is compared holds no age: the holder (its pid and start time, or "being written") and the names of the waiters, in order; a takeover makes the next line be said | `scripts/heavy-run.ts`, `acquireLock` (read) |
| C-6 | Measured: in the logs of the takes of #627 on `main`, a line by look (3,382 of 3,387 lines; 928 of 933); in the suite and the sweep of the head, the launcher's log of the chain holds one line of wait by change | `GRADE/630/measure/waiting-lines.txt` (record) |
| C-7 | The rows were seen red on `main` `98153097` at the assertion of the defect, in their first shape (17 lines where 1 was asked by the function; 3 where 1 was asked by the script) and in the shape that lands (2 where 1 is asked by the function: with a holder 100 s old the age changes once a second; 3 where 1 by the script) | `GRADE/630/red/`, both logs (record) |
| C-8 | The typechecks pass | the logs (record) |
| C-9 | The full unit suite and the sweep ran under the lock at the head that lands; the mutation run was made once and every mutant killed | the record, under Evidence (record) |

## The census of each class

Every member by a search of the code on `main` `98153097`.

| Class | Count | Where the list comes from |
|---|---|---|
| Places where a take that waits says its line | 1 | `rg -n "in the queue\." scripts/heavy-run.ts`: in `acquireLock`. Changed (C-1, C-5) |
| Verbs that wait by that function | 2 | `take` and `acquire --as`: both call `acquireLock` |
| Rows, before the piece, that read the lines of wait of a take | 4 | `rg -n "heavy-run: waiting\|place [0-9]+ of\|in the queue\." test scripts tmax-use bin`: three in `test/unit/heavy-run.test.ts` — "in order of arrival…" (place 1 of 1), "status says of a holder the hour…" (the lines behind the second take), "a holder folder whose writer never wrote…" (behind a lock being taken) — and one in `test/unit/adw-flow.test.ts` ("the lock of the engine and the lock of the script are ONE…": it reads `heavy-run: waiting behind` twice). None changed; all still pass (C-4) |
| Readers of the lines of wait in the tree | 1 | The same search over `scripts`, `tmax-use` and `bin`: no script reads what a take printed (`scripts/lead-watch.ts` reads the QUEUE from the folder of the lock, and prints lines of its own: "place 1 of 2 in the queue, behind …"). The one reader is the row of the engine in `test/unit/adw-flow.test.ts`: it asks that the line of ARRIVAL is there, which the piece keeps. The logs of the launchers of the tabs grow slower: nothing else |

## Open (proposals, until the user decides)

- **Q-1 (asks)** While nothing changes, a take that waits says nothing, for as long as it waits (an hour, a
  day). Must it say a line every N minutes, to show that it lives? (a) no: `status` says who waits and since
  when, and the watch of the lead reads the queue; (b) yes, every ten minutes. Recommended: (a). State: open —
  built on (a).

## Out of this piece

- The other lines a take prints once (the warning of a takeover, "the lock is taken", the receipt) are not
  changed.
- `scripts/lead-watch.ts` says "WAIT AT THE LOCK" for a waiter 30 minutes old or more: it reads the folder of
  the queue, so this piece changes nothing there.
- `scripts/heavy-run.ts`, `onSignal`: "it left the queue" is said whatever `removeRecordDir` answered, and it
  answers `false` when a file that is not ours keeps the folder of the waiter: older than this piece (the coach of
  round 1). For the lead to file.
- Two rows of the real client were NEW in the suite of the head and green alone on both trees, three times out of three (`test/unit/hscroll-497-client.test.ts`: "tab-ts4-g$", "tab-wrap-after-g$"): the family named under "Out of this piece" of SPEC-627. For the lead to file.

## Where the rest is

- The record of the run: `RECORD-630-the-place-that-speaks.md`.
- The order of the tab: `LOCK634-ORDER.md` (not committed).
- The evidence (logs, verdicts): `GRADE/630/` (not committed).
