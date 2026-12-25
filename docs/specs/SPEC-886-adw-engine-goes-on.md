# SPEC-886 — the engine goes on by itself: a run that can go on DOES go on (RFC-056)

Status: landed on main `3c5f69775` on 2026-12-26 at 05:54 (no grading round: the way of work of the engine's own pieces, the word of the user of 2026-12-12; the Evidence is in the record). #906, #910 and #911 stay open for the lead to close

The fixed part of the piece ordered by the user on 2026-12-25 at 20:04 ("Start now (Recommended)"),
with the sentence of 19:52 as its goal. The history of the rounds is in the record file:
`RECORD-886-adw-engine-goes-on.md` beside this file. Rule: `rules/specs.md`.

## Goal

When this piece is landed, a run of the engine goes on with nobody at the keyboard. The bounds of
the operator profile reach every job of a run, through the door and through a resume: a run keeps
them in its record. A research is read by what its answer HOLDS, and a refusal says what was found.
A step of a model whose try did not stand — its job was ended by its deadline, or its answer does
not stand — is asked again BY THE ENGINE inside its three attempts, and the next try is told what
was wrong. A check that failed is judged by name as a graded run judges it (the baseline of main and
a row alone), and it is asked again when it was killed or when nothing can tell a row of load from a
row of logic. When nothing can go on (the three attempts spent, a failure that main has not, a
denial, a hold, a bound of the operator), the run stops, and the FIRST line says why and the way.
The report of a run names every retry the engine made by itself.

The piece is the iteration the user asked for on the three stops of the first real run, in the order
the run met them: #906 (the shape of a research), #910 (the deadline), #911 (the check on a loaded
machine).

The sentence of the user (2026-12-25 at 19:52, a dialog of the lead; quoted): "The goal of the
engine is that it can run, efficiently, until it troubleshoots and completes the task".

### What the first real run showed (measured from its records: `agents/4f120c92/runs/ce0355f1/`)

| Point | What the records say |
|---|---|
| The deadline | `research.1` (through the door): `deadlineAt` = its start + 3,599,989 ms. `research.2`, `fix.1` (a `flow resume … --retry` typed on the engine): + 1,200,000 ms. `fix.2` (the same resume with `--deadline-ms 3600000` typed): + 3,600,000 ms. `flow.json` holds no bound of a job: a resume typed on `flow` reads its command line alone. |
| The shape of a research | `research.1` ended with exit code 0; `{"research":{"facts":[…]},"size":{…},"blockers":[]}`: `size` and `blockers` beside `research`. Refused: `research-invalid: no size in research`. |
| The retries | Two in one hour, each typed by the lead (19:17, 19:57). The job of `fix.1` has `status: "timed-out"`, `deadlineMs: 1200000`. |
| The cost | `research.1`: 1,763,794 tokens, 66 turns; `research.2`: 474,687. |

## Decisions of the user

- 2026-12-25 at 19:52: "why is it 20 minutes then stops. The goal of the engine is that it can run, efficiently, until it troubleshoots and completes the task" (a dialog of the lead). The goal of the engine from now on.
- 2026-12-25 at 19:13: "Not yet" (a dialog of the lead), on step 11: the removal of the old runner is NOT in this piece.
- 2026-12-25 at 20:04: "Start now (Recommended)" (a dialog of the lead): the order to build this piece.
- 2026-12-25 at about 21:44: "but we need to iterate on what went wrong with the engine workflow as well" (a dialog of the lead), on the run that stopped a third time: this piece covers #906, #910 and #911.

## Criteria

Every row is proved with stand-ins (no model is called), through the commands of the engine.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | A run keeps in its record (`flow.json`, version 2) the flags of a job it was started with: `--deadline-ms`, `--quota-deadline-ms`, `--max-tokens`, `--quota-url`, `--quota-settings`, `--quota-limit`, `--estimate-ms`, `--estimate-tokens`, `--final-estimate-ms`, `--heavy-lock-dir`, `--no-token-limit`, `--no-quota`. A resume typed on `flow` with none of them gives every job the kept ones. | `test/unit/adw-flow.test.ts`, `test/unit/adw-default-switch.test.ts` |
| C-2 | A flag given at a resume wins over the kept one; a flag given twice keeps its last value. | `test/unit/adw-flow.test.ts` |
| C-3 | Through the door, every job of a start and of a `launch --resume` has the deadline of the profile. | `test/unit/adw-default-switch.test.ts` |
| C-4 | `flow status` says the deadline of the jobs of the run and where it comes from (kept at the start, given at this resume, the default of the engine); of each try of a step of a model that ran: how long its deadline was and whether its deadline ended it. The JSON says the same. | `test/unit/adw-flow.test.ts` |
| C-5 | The prompt of a job of a model says how long its try is, as its deadline does. | `test/unit/adw-flow.test.ts` (the echo of the stand-in) |
| C-6 | The structured end of a research is read by what it HOLDS: `facts`, `size` and `blockers` are found inside `research` or beside it. An answer that holds them beside is read, the run goes on, and the record of the run says which was read. | `adws/engine/test/Test/ADW/Research.purs`, `test/unit/adw-flow.test.ts` |
| C-7 | A refusal names the keys that were found inside `research` and the keys found beside it. | `adws/engine/test/Test/ADW/Research.purs`, `test/unit/adw-flow.test.ts` |
| C-8 | A step of a model whose job was ended by its deadline (exit code 124) is asked again BY THE ENGINE, with no `--retry`. The next try is told: how the try before ended, how long this try is, and what the try before left in the checkout. | `test/unit/adw-flow.test.ts` |
| C-9 | A job of a model that failed in another way that nobody bounds (the CLI said it failed: 1; its answer could not be read: 2; it crashed) is asked again too, told how it ended and what it printed at its end. | `test/unit/adw-flow.test.ts` |
| C-10 | A research whose structured end does not stand is asked again by the engine, told why, with the keys found at each level. | `test/unit/adw-flow.test.ts` |
| C-11 | The asking again stays inside the three attempts: at the third the run STOPS, exit code 1, and no fourth try is launched. | `test/unit/adw-flow.test.ts` |
| C-12 | These stops STAY at their first try, and nothing is asked again: a step the task controls denied; a HELD run; a job ended by the limit of tokens in flight (125), by another model (3), by a provider that cannot start or be found (126, 127), by a signal (129); a check whose failure main has not (red alone, or not one row). | `test/unit/adw-flow.test.ts` |
| C-13 | A job of the loop of a graded run (the review, the coach, the correction) that was ended by its deadline or failed is asked again by the engine, inside three askings; the event `extended` is its record with its rule. At the third the loop is BLOCKED, by the rule it had before. | `test/unit/adw-flow.test.ts` |
| C-14 | A job of the loop that its limit of tokens in flight ended (125) is asked again as before (#739): no count caps it, and its next limit is three times what it reported. | `test/unit/adw-flow.test.ts` (the rows that are there) |
| C-15 | The end of a command of a run (DONE, or a stop) prints ONE line naming every retry the engine made by itself: the request asked, why, and the deadline its job had. When there was none the line says so. | `test/unit/adw-flow.test.ts` |
| C-16 | `flow status` lists the same retries, in its text and in its JSON. | `test/unit/adw-flow.test.ts` |
| C-17 | Every stop of a run prints one line a person can act on: what stopped it, and the way. A way is named only where it leads somewhere. | `test/unit/adw-flow.test.ts` |
| C-18 | A record written before this piece is read as it was: a run whose `flow.json` is of version 1 resumes with the flags of its command line (and of the door), and a reservation that keeps no `why` reads as one nobody asked again. | `test/unit/adw-flow.test.ts`, `adws/engine/test/Test/ADW/Flow.purs` |
| C-19 | The README of the engine, the usage of `flow` and RFC-056 say the rule. | read by the grader |
| C-20 | The record holds the measure of the four points of the real run, read from its records and written nowhere else; and the evidence of the end. `(record)` | the record file, judged once at the end |
| C-21 | The reservation of a job of a model names the deadline its job had (`deadlineMs` on the record of the ledger and on the committed record), and where no estimate is given a job reserves its deadline, not twenty minutes. | `test/unit/adw-flow.test.ts`, `test/unit/adw-default-switch.test.ts`, `Test.ADW.Task` |
| C-22 | Through the door, a run of a recipe that HAS a check gets the baseline of main and the command of a row alone, graded or not (`bugfix`, `patch`, `implement`). A recipe without a check is refused `--check-alone`. | `test/unit/adw-default-switch.test.ts`, `Test.ADW.Flow` (`againCases`), `Test.ADW.Launch` |
| C-23 | A check of a recipe that failed is judged by name: every failure in the baseline of main, or green alone, and the check stands as one that ended well; the run goes on. | `test/unit/adw-flow.test.ts` |
| C-24 | A check that was killed before it ended (a signal: 128 and the number of the signal), or that failed where the run has no baseline of main, is asked again BY THE ENGINE inside the three attempts. At the third the run stops and its first line names the failures that main has not, or says that nothing could tell. | `test/unit/adw-flow.test.ts` |
| C-25 | A red witness that did not end says what ended it (the bound of this check, or a kill this check did not send), how long it ran and how many rows had answered; the witness has what remains of the half hour of the check. | `test/unit/adw-verify.test.ts` |

### The rule of the asking again, in one place

The exit code of a try of a job of a model says which class it is (`ADW.Flow.CLI.againOf`):

| Exit code | What ended the job | Class |
|---|---|---|
| 124 | its deadline | asked again |
| 1 | the CLI said the job failed | asked again |
| 2 | its answer could not be read | asked again |
| any other | it crashed | asked again |
| 125 | the limit of tokens in flight (a plain step: a bound of the operator; in the loop: #739) | stays (in the loop: asked again, as before) |
| 3 | another model answered | stays |
| 126, 127 | the provider could not start, or cannot be found | stays |
| 129 | a signal | stays |

A try that is asked again is written in the ledger of the run as a reservation whose `why` is a name
that begins `asked-again-` (`asked-again-deadline`, `-failed`, `-unreadable`, `-crashed`; for a research
`asked-again-answer`; for a check `asked-again-killed`, `asked-again-check`): the ledger is the record,
and the committed mirror in `agents/ledger/` holds it too. A try asked by a hand (`--retry`) keeps
`why` empty.

### A check that failed (#911)

The first real run stopped a third time at its check: one row past thirty seconds on a machine whose
lock another piece's full suite held, and the red witness killed (exit 137: the bound of fifteen minutes
of the check itself, measured from its record: it began at 20:23:51 and the check ended at 20:38:53).
The recipe `bugfix` had no baseline and no row alone: nothing could tell a row of load from a row of
logic. Since this piece, in every recipe that has a check:

1. The door gives the run the baseline of main and the command of a row alone from the profile.
2. A failed check is judged as the loop of a graded run judges it: each failure that main has not is
   run ALONE once; all in the baseline or green alone: the check stands.
3. A check killed before it ended (a signal, or its deadline), or one that failed where the run has no
   baseline of main: asked again by the engine, inside the three attempts.
4. A failure that main has not, red alone or not one row: the run stops there; the recipe has no step
   that corrects, and the first line of the block says so and names the failures.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| Exit codes of a job of a model | 9 | `ADW.GLM` (`processStatus`, `processWhy`, `responseOutcome`): 124, 125, 126, 127, 129, 1, 2, 3, other. `ADW.Codex` ends by the same codes of the host (124, 127, 126, 129). |
| Flags of a job and of its reservation that a resume reads | 12 | `ADW.Flow.CLI`: `argsOf` (deadline-ms, quota-deadline-ms, max-tokens, quota-url, quota-settings, quota-limit, no-quota), `requestOf` and `loopRequest` (estimate-ms, estimate-tokens, final-estimate-ms), `underHeavyLock` (heavy-lock-dir), `on "--no-token-limit"`. |
| Places a step is asked again | 4 | `drive` (`stepVerdictOf`: a step of a model, a check; a hand under `--retry`), `guardResearch` (a research that does not stand), `beforeTheLoop` (a proof that failed), `withRequestOf` in `runLoop` (125: `askAgain`; a try that did not stand: `askedAgainJob`). The documentation (`ADW.Flow.Docs`) is out of this piece. |
| Places a block of a run is printed | 7 | `blockedOf` (its first line: `blockCauseOf`), `researchStops`, `blockedUnproven`, `proofDenied`, the `stop 6` of a hold in `drive`, the report of the loop (`report` in `runLoop`), the end of a documentation. Every end goes through `stop`, which adds the line of the askings again. |
| Readers of `flow.json` | 3 | `readFlow`, `ADW.Flow.Limits` (the recipe alone), `adws/engine/test/Test/ADW/Flow.purs`. |
| Recipes with a check (`hasCheck`), which take a baseline and a row alone | 6 of 8 | `rfc`, `implement`, `bugfix`, `patch`, `docs`, `delivery`; `research` and `planning` have none. `ADW.Flow.recipes`. |
| Where a check is judged by name | 2 | `judged` in `runLoop` (the loop), `checkAgainOf` (a step of the recipe); both read `freshOf`, both run `aloneAll`. |
| Where a reservation of a job is built | 4 | `requestOf`, `loopRequest`, the request of `task` (`ADW.Task.CLI`), the blank request of `withRoom` (`ADW.Task.Job`). |
| Bounds of the witness in `scripts/adw-verify.ts` | 1 | the half hour of the check (`LIMIT_MS`); until this piece a second one of fifteen minutes, apart. |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. Each one is posted to the lead with its recommended option, and the piece goes on at once on
that option (the rule of the user of 2026-12-17, "Recommended options at once").

- **Q-1 (asks)** A job of a model that failed in another way than its deadline (the CLI said it
  failed, its answer could not be read, it crashed): is it of the same class? (a) asked again by
  the engine too, inside the three attempts; (b) a stop that stays. Recommended: (a): the class is
  "the try did not stand and nothing bounds it", and a refusal of the API or a crash of the CLI is
  gone at the next try. State: open — built on (a).
- **Q-2 (asks)** After a try that its deadline ended, the next try has: (a) the same deadline;
  (b) one and a half of it. Recommended: (a): the deadline is a bound of the operator, and a bound
  that grows by itself is none; `--deadline-ms` at a resume says another. State: open — built on (a).
- **Q-3 (asks)** The verdict of a review that does not stand (`verdict-invalid`) and the answer of
  a coach that does not stand (`coach-invalid`): the order names "a verdict that does not stand"
  among the stops that stay. (a) they stay, as ordered; (b) asked again like a research, told why.
  Recommended: (a). State: open — built on (a).
- **Q-4 (asks)** The jobs of the documentation step (`--docs`: the impact, the writing) are not in
  this piece: the documentation has a journal of its own and its blocks are final by design
  ("another try is a new run"). (a) a piece of their own; (b) in this piece. Recommended: (a).
  State: open.
- **Q-5** The reservation of a try asked twenty minutes and 100,000 tokens whatever its deadline was
  (`research.1`: reserved 1,200,000 ms, used 432,696; `fix.2`: reserved 1,200,000 ms and 100,000
  tokens, given an hour, used 16 min and 5.69 M; `verify.1`: reserved 600,000 ms, took 1512 s). (a) the
  time a job of a model reserves is its deadline where no estimate is given, and the ledger names the
  deadline (C-21); the tokens, and the time of a check, stay #845. (b) all of it stays #843 and #845.
  Recommended: (a), told by the lead at 20:25 ("the reservation is part of that record"). State: open —
  built on (a).
- **Q-6 (asks)** #911, its other two points: the verify of the profile ran beside a loaded machine (it
  does not take the heavy lock), and the witness had a bound of fifteen minutes apart from the half hour
  of the check. (a) in this piece the witness has what remains of the half hour of the check, and its
  line says what ended it (C-25); the heavy lock for a check that runs the unit tests is a change of the
  profile (`--check-verify` through `scripts/heavy-run.ts take`): a decision of the operator, since the
  wait in the queue is charged to the time of the run. (b) both in this piece. Recommended: (a).
  State: open — built on (a).
- **Q-7 (asks)** A check that failed where the run HAS a baseline of main and a row alone, and a failure
  stays red alone: the run stops at once (C-12), also under `--retry` it stops again unless the worktree
  changed. (a) as built: the failure is real, and a rerun of 25 minutes proves nothing. (b) asked again
  once more by the engine. Recommended: (a). State: open — built on (a).

## Out of this piece

- Step 11, the removal of the old runner: the user said "Not yet" (2026-12-25 at 19:13).
- #843 (the deadline measured from the ledgers) and #845 (the estimate of a step): not the same
  defect as the bounds of a job (Q-5). The estimate in TOKENS of a job, and the time a CHECK reserves
  (`verify.1`: ten minutes reserved, 1512 s taken), stay theirs.
- #911: the private pair of the check was kept after the run (`a-8d5b9e`, read by the lead at 20:56);
  the check that runs the unit tests beside a loaded machine (Q-6).
- A job ended at the limit of tokens in flight in a recipe without a loop stays a stop (125): #739
  asks it again in the loop alone.
- #844: a job its deadline ended reports no usage to the ledger (`fix.1` settled with `tokens: -1`
  while its report counted 5,770,448 in flight).
- The jobs of the documentation step (`--docs`): Q-4.
- The prompt of the research prints its shape on one line with three bullets that do not say that
  `size` and `blockers` sit inside `research` (#906, "Not a fault of the model alone"): the reader
  is made tolerant here; the prompt is not rewritten.

## Where the rest is

- The record of the piece: `RECORD-886-adw-engine-goes-on.md`.
- The order of the tab: `ADW056-ORDER.md` (not committed), its last two blocks.
- The evidence (logs, verdicts, coaches): `GRADE/886/` (not committed).
- The issues: #906, #910 (filed by the lead, label `adw-pipeline`).
