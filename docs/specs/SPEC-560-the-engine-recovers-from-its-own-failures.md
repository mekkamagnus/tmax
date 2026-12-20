# SPEC-560 — the engine recovers from its own failures (#560; with #556, #562, #519, #559, #561, #563, #555)

Status: **landed on 2026-12-21, grade 9 at round 6** (glm-5.4[1m]; rounds 1 to 5: 6, 8, 8, 6, 8). The head `0696302b`, on main `2c65b6c5` before the push:
F-1 to F-46 of the record are closed; F-47 to F-57 are MINOR and open, for the lead to file (four at an edge of
code the piece owns, seven texts, a shape and a count). The proofs of the landing are in the record, under Evidence.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-560-the-engine-recovers-from-its-own-failures.md` beside this file. This file
changes only when the goal, a criterion, a decision, the census, a point under Open, a point under
"Out of this piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

The piece has no issue of its own: its number is the issue of its first change. The eight issues
it closes or moves are named under "Where the rest is".

## Goal

The PureScript engine (`adws/engine/`) runs a graded loop that stops at its own first trouble and
makes the next run pay for everything again. Over the pilot of three issues two landed and one
failed twice: a failed check got one correction told by the end of a log, then the block; a fix
that wrote three type errors into its own test file went to a review; a blocked loop was never
opened again; a fact the research named was never measured, and a limit typed by hand stopped a
fix that was larger than the two before.

The engine recovers now, in four changes, each on the flow as its own tests run it:

- **(a) It diagnoses before the block.** A check that fails a second time in a row goes to the
  coach, which reads what the check printed (whole, or a window around each failure when the log is
  huge) and writes its plan; one correction follows the plan; the loop is blocked only at the
  third failure. The same for a build of the operator that fails.
- **(b) A fix proves itself before its review.** A command of the operator (`--check-prove`) runs
  right after the step that writes; when it fails, that step is tried again with the output of the
  proof in its prompt, and no round opens while the proof fails.
- **(c) It resumes, never restarts.** A blocked loop is reopened in place (`flow resume … --retry`):
  one round more on the candidate that is in the worktree, at most three times by run; a step tried
  again is told its try before; a new run beside a blocked one is refused unless `--fresh` is given.
- **(d) It measures, sizes, and names a blocker outside the issue in its report.** The research ends with a structured
  part: facts with how to measure them, the size of the piece and its pieces, blockers outside the
  issue. A fact not measured is carried to the fix; an oversized piece is split and the run does
  the first; a blocker outside the issue does not stop the run: it is named in the report of the
  run, and filing it is by hand (the user, 2026-12-20: "Report only"). The
  limit of a job comes from the committed ledgers of earlier runs (`flow limits`), never from a
  number typed by hand, and a preview says what the runs of a recipe needed.

What does not change: the bar (9), the cap of rounds (10, raised by one by each reopening), the
grader, the final checks under the lock of the machine, the baseline by name, the trust boundary
(a verdict is read for its shape, not for its truth).

## Decisions of the user

- 2026-12-20 at about 01:05: "Make it self-healing first (Recommended)" (a dialog
  `/ask-user-question` of the lead, after the failed pilot of the ADW engine): "a tab builds four
  changes in the engine; the blocking bug (#564) is fixed first; then the engine tries the
  read-string bug (#499) once more". The four, as the lead wrote them at 01:14 in
  `ADW056-ORDER.md`: (a) #560 with #556; (b) #562; (c) #519 and #559; (d) #561 and #563, with
  #555 and #559 for the limits. Each is "proved by a row that fails without it". The list "what
  went wrong" and a scoreboard come after the four, "in the same piece if they fit, else named
  under Out of this piece with their design".
- 2026-12-17 at 13:12: "Recommended options at once" (a rule of the lead, written in
  `ADW056-ORDER.md`): a question of the tab is posted with its recommended option and the tab goes
  on; an answer of the user that differs is a change.
- 2026-12-20 at 17:27 (a dialog of the lead, brought to the tab at the end of `ADW056-ORDER.md`,
  "DECISIONS OF THE USER for SPEC-560"; the labels quoted): **Q-1 STANDS** ("Reopen in place");
  **Q-2 CHANGED** to "Report only": the run goes on and names the blocker in its report; no `blocker.md`,
  no `--file-blocker`; filing stays by hand. What was built on option (a) changes, with its rows.
  **Q-3 STANDS** ("Resume at the coach"). **Q-4 and Q-5 STAND** ("Keep both").

## Criteria

Every row named below is in `test/unit/adw-flow.test.ts` (the real commands, the provider a
stand-in) unless it names `Test/ADW/*.purs` (the PureScript tests).

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | A check of the round that fails is told, the first time, by one correction given what the check printed (as before). The SECOND time in a row the coach is asked: its prompt holds the command of the check, the exit code and the failing names of each failed run of the row, and the output of the last run; ONE correction follows, told the plan of the coach; the loop is BLOCKED only at the THIRD failure, by `verify-failed-thrice`. | row "the coach is asked before the block"; `Test/ADW/Loop.purs` |
| C-2 | A build of the operator that fails goes the same way: a correction the first time, the coach at the second, BLOCKED at the third (`build-failed-thrice`); no check and no review ran. No step of a recipe is named as a request of the loop (a PureScript row refuses it): the steps of a model once named `build` are named `implement`. | row "a build that fails"; the row of a recipe whose step is named as a request of its loop (`Test/ADW/Flow.purs`); `Test/ADW/Loop.purs` |
| C-3 | A check that fails once and then passes asks no coach, as before. A review below the bar asks the coach as before, and its correction is told the plan as before. | the two rows "as before"; the first row of the graded block, which asks the coach at the second failure and blocks at the third |
| C-4 | What a check printed is carried WHOLE into the prompts of the loop while it holds at most 400 lines. Beyond: its head (40 lines), the 30 lines before and the 10 after each line that names a failure or carries `error`, its end (40 lines), a line that says how many lines were left out, and where the whole is. The window has an upper bound of 400 lines, the number carried whole: the lines around each anchor are taken in the order of the anchors until that bound; the header says how many lines that name a failure or carry `error` are not in the window (the failing tests the check names are all listed under "The checks of this round", in every prompt that carries the window: the review, the coach and the correction; the engine makes findings of the first twenty), and where the whole is. A correction is told what the check printed ONCE, under "The checks of this round": its own excerpt of it was the same window again. Pure, in `ADW.Flow.Printed`. | `Test/ADW/Printed.purs`; row "a check that prints 200 lines"; row "a check that prints 1,200 lines" |
| C-5 | The journal says why the coach was asked (`why` of the event `coach`: `below-the-bar`, `verify-failed`, `build-failed`); `flow status` names it; `ruleSaid` names the two rules that end the loop now, and the two `-twice` rules are produced by none; `rounds-exhausted` says the cap as it is (ten, and one more by each reopening). An event of a coach written under the RULE BEFORE says no reason (`why` is `""`): it is read as the coach of a review below the bar, the only coach that rule asked, and the loop remembers that reason; a journal of that rule is read by `flow status`, `flow resume` and `flow start --id` as one of this rule. | rows of C-1, C-2; `Test/ADW/Loop.purs` |
| C-6 | `--check-prove "<command>"` (a graded run; optional) runs in the worktree right after the step that writes ended well and BEFORE the loop opens its first round. The step it proves is the last step of a model that writes BEFORE the loop: a step that follows the loop (`document`, under `--docs`) is never it, and the proof runs there as without `--docs`. Its request is `prove.<attempt of that step>`, a check of the ledger with a receipt. It fails and tries remain: the step that writes is tried again, and its prompt carries "The proof of what you wrote": what the try before left (`git status --short`, `git diff --stat`) and the output of the proof. It failed three times: the run is BLOCKED (`fix-unproven`) and no round was opened. The journal of the loop holds no event of a proof. Without the flag nothing changes. Given to a recipe that has no loop (graded or not), it is refused: a start exits 2 before anything is made, and the preview says it. `--check-build` likewise for a graded recipe that has no loop. The preview refuses what a start refuses, with the same sentence (a build, the final checks, a proof; a validation of the documentation given without `--docs`). | rows "the proof of what the fix wrote"; the row "without a proof"; the row of the preview |
| C-7 | `flow status` says a proof that failed at every try, and one the task controls DENIED: in both the loop is not opened, the state of the run is BLOCKED, and the line says by which proof and which of the two it is. A proof denied is never said as one that failed: `flow resume` reports DENIED (exit 4), `flow start --id` without `--fresh` is refused beside it, and `flow resume … --retry` asks the proof again; in the JSON of the status its `exitCode` is null. The ways of a proof — `--retry` when it was denied, `--fresh` alone at its cap — are read in one place (`proofWays`) by its report, by the refusal of a new run beside the run and by the status. | rows of C-6, "a proof the task controls DENIED" |
| C-8 | `flow resume --id <ws> --run <run> --retry` on a run whose loop is BLOCKED writes `reopened` in the journal and opens ONE round more (`OpenRound (round + 1)`) on the candidate that is in the worktree. The research, the step that wrote and every request that settled are kept: no second research, no second fix. At most THREE reopenings by run; then the command is refused (exit 2) and names the ways a blocked loop has: `--fresh`, for the loop is not opened again. The report of a blocked loop, the refusal of `--retry` at the cap and the refusal of a new run beside it name the same ways; a `--retry` that opens a round more always comes with the words that a candidate which did not change since the round before is not entered (`candidate-unchanged`) and that the worktree is changed first, by hand. A loop that is VERIFIED or FAILED is not reopened. Before `reopened` is written the candidate in the worktree is read: one that did not change since the round before is REFUSED (exit 2), and none of the three reopenings is spent; where no round pinned a candidate (a loop blocked by its build at round 1), the tree is compared with the tree the last build left (read after it ended), which the event `build` carries. The final checks of a round are asked under the id of THAT round (`final.<round>`), as its check and its review are: a candidate accepted in a reopened round is finally checked under its own id, once, under the lock of the machine, and the settled check of a round before is never read as the check of another tree. Each reopening raises the cap of rounds by one, and the counts of failed checks and builds start again. | rows "a blocked loop is reopened in place" and "three reopenings", the row of the final checks under the id of their round; `Test/ADW/Loop.purs` |
| C-9 | A step of a model that is tried again (attempt n, n > 1) is told its try before: how it ended (its exit code; a try the task controls denied is said as denied, and never ran) and what it left in the worktree (`git status --short`, `git diff --stat`), under "The try before". | row "a step tried again is told its try before" |
| C-10 | `flow start --id <ws>` that would make a NEW run refuses (exit 2) when the latest run of the workspace is blocked (its loop, a step before the loop, a proof at its cap or denied, or a research that does not stand), names that run, its rule, and the ways that REMAIN in it: `flow resume … --retry` while a try or a reopening is left in the run (it asks a research again too), and `--fresh`. `flow status` names the rule and the way of each: under the line of each block of the run (a proof, a loop, a research, a step — a documentation that is over is a step) its way, read with the refusal of a new run in ONE place; and the JSON of the status holds `rule` and `way` of the first of them (`null` when nothing blocks the run). Where `--retry` would try nothing (a step out of tries, a loop opened again three times, a proof at its cap, a documentation that is over) it is not named, and the refusal says why. With `--fresh` a new run starts from nothing. The report of a block names the same ways as the refusal of that run, and a way that leads nowhere is named by neither. Beside a documentation that is over, the refusal names the documentation and its rule, as its report does. A run named by `--run` is started as before. | rows "a new run beside a blocked one is refused", "the status names the rule and the way of each block" |
| C-11 | The research is asked to END its answer with ONE JSON object under `research`: `facts` (each: `named`, `how`, `measured`, `found`), `size` (`files`, `lines`, `pieces`) and `blockers` (each: `what`, `where`, `issue`). It is read strictly as a verdict is, printed on one line or on several (by its balance, from the brace that opens the object which closes the answer): one that does not stand BLOCKS the run (`research-invalid`) before the step after the research, and `--retry` asks the research again, told why. The answer of a research that was not asked for it (a run started before this piece) is read as before. | `Test/ADW/Research.purs`; rows "the structured part of the research" |
| C-12 | A fact the research names and does not measure is carried to the step that writes after it, under "Things to measure before you fix", each with its `how`. | row "a fact not measured" |
| C-13 | The research sizes the piece. Above 5 files or 200 lines it must give `pieces`; the run does the FIRST (its files are named in the prompt of the step that writes, and the others are named as out of this run), and `flow status` names the pieces. A size above the bound with no piece is refused (`research-invalid`). | row "a piece too large is split"; `Test/ADW/Research.purs` |
| C-14 | A blocker outside the issue does NOT stop the run (the user, 2026-12-20: "Report only"). The command names each blocker in its report when the research ends (what, and where) and says that the run goes on and that filing is by hand; `flow status` names them too, once; nothing is written to a file and no command is run. | row "a blocker OUTSIDE the issue does not stop the run" |
| C-15 | `flow limits` (read only) reads the committed ledgers (`agents/ledger/*.jsonl`) and gives, by stage, the jobs of a model, the most tokens one used, the most minutes one took (from the two stamps of a unit in the ledger, the start of its reservation and its settlement; `wall-minutes` is the clock of the run at a record, and is never read as a time taken; a job whose start is not in the ledger has no time, and the stage says how many of its jobs have one and how many have none: `timed` in the JSON, and the words "among the N job(s) whose start is in the ledger (M without one)" in the text), and a limit: the most × 1.5, rounded up to a thousand. `flow start` and `flow resume` without `--max-tokens` give each job of a model the limit of ITS stage and the line of its launch says where it comes from; with no job of that stage in the ledgers the job ends at what remains of the allowance, said as such. `--max-tokens` given is kept, as before. | `Test/ADW/Limits.purs`; rows "the limits come from the ledgers" |
| C-16 | `flow preview --recipe <name>` says what the runs of that recipe needed in the ledgers: how many, and the tokens and the minutes of the run that used the most (its minutes are its length, the clock of its last record since it opened: never a sum of the records); or that there is none. | row "a preview says what the runs of its recipe needed in the ledgers" |
| C-17 | The README of the engine says each of the four as it is, with its commands and its rules; RFC-056, section 7, says the four DECIDED by the word of the user of 2026-12-20, and Q-1 to Q-5 decided on 2026-12-20 at 17:27 (Q-2 changed to "Report only"). | `adws/engine/README.md`; `docs/rfcs/RFC-056-purescript-adw-efficiency.md` |
| C-18 | Every new row is SEEN red on the bundle of the commit before its change, and green after. `(record)` | an entry of the record file, judged once at the end |
| C-19 | The engine's own proofs: the PureScript tests; the test files of the engine under Bun 1.4.5 and under Bun 1.3.9; `bun run typecheck` exit 0; the two bundles made by `build.sh` and never edited. `(record)` | an entry of the record file, judged once at the end |
| C-20 | The landing: the mutation run once; the unit suite once and the sweep once under the lock of the machine, their failures compared by name with the baseline of main; the commit check; the push without force. `(record)` | an entry of the record file, judged once at the end |

## The census of each class

Measured on `4645678b` (the head the branch starts from); the commands are in the record.

| Class | Count | Where the list comes from |
|---|---|---|
| The rules that end the loop (`ruleSaid`) | 10 | `adws/engine/src/ADW/Flow/Loop.purs`: the ten strings of `ruleSaid`. Two (`verify-failed-twice`, `build-failed-twice`) are replaced by `-thrice`; one list, one place |
| The phases of the loop | 7 | `data Phase` in the same file; `CoachRound` carries its reason, the count stands |
| The readers of `CoachRound` | 8 lines | a search of `CoachRound` under `adws/engine/` and `test/unit/`: Loop.purs (6), `Flow/CLI.purs` (1), `Test/ADW/Loop.purs` (1) |
| The lines that pin `-failed-twice` | 13 lines in 4 files | a search of `failed-twice` under `adws/engine/` and `test/unit/`: Loop.purs (4), `Flow/CLI.purs` (1: its text of usage), `Test/ADW/Loop.purs` (2), `adw-flow.test.ts` (6 assertions, in 4 rows); the README (2 lines) and the RFC (1 line) say it |
| The callers of `argsOf` (the job of a model) | 6 | a search of `argsOf ` in `Flow/CLI.purs`: lines 798, 838, 1144, 1149, 1743, 2447; each names the stage of its job now |
| The checks a graded run has beside its recipe (`extraChecks`) | 2 → 3 | `Flow.purs:300`: `build`, `final`; `prove` joins them (optional) |
| The recipes with a research step | 3 | `Flow.purs`: `research`, `bugfix`, `delivery` hold `researchStep` |
| The commands of `flow` | 5 → 6 | `Flow/CLI.purs:304-318`: `recipes`, `preview`, `start`, `resume`, `status`; `limits` joins them (read only) |
| The flags that take a value, before those of the checks (`valueFlags`) | 30 → 30 | `Flow/CLI.purs:111`: the names written one by one; `--file-blocker` joined them until the user decided "Report only" (2026-12-20) and it was taken out (`--check-prove` is made by the list of the checks, as `--check-build` is) |
| The rows of `adw-flow.test.ts` | 50 | `grep -c '^  test('` |

## Open (proposals, until the user decides)

A point under Open is not a finding.

- **Q-1** How is a blocked loop reopened? DECIDED 2026-12-20: "Reopen in place".
- **Q-2** Who files a blocker outside the issue? DECIDED 2026-12-20: "Report only".
- **Q-3** What does a plain `flow resume` do on a run blocked under the rule before this piece? DECIDED 2026-12-20: "Resume at the coach".
- **Q-4** The margin of a limit measured from the ledgers. DECIDED 2026-12-20: "Keep both" (with Q-5).
- **Q-5** `flow limits` reads the committed ledgers of the folder of the agents of the run. DECIDED 2026-12-20: "Keep both" (with Q-4).
- **Q-6** A `--retry` on a loop whose candidate did not change since the round before. TAKEN 2026-12-20 at 18:25:
  the recommended option — the reopening is refused before `reopened` is written, and none of the three reopenings is
  spent. Chosen by the LEAD under the window of the user (the word of the user of 17:48, "Choose the recommended
  option if the option can be undone"): a choice of the lead, not a decision of the user.

## Out of this piece

- The run writes its own list of "what went wrong" at its end, and a scoreboard by run
  (`flow scoreboard`): #559 names the need. Design, to build in its own piece: from the journal of
  the loop, the refusals and the holds of the ledger — one line by thing (a block and its rule, a
  request held, a check that failed twice, a limit that stopped a job, a step tried again, a
  reopening), in `report.md` of the folder of the run; the scoreboard reads the committed ledgers
  and the `flow.json` of each run: the recipe, the issue, the calls, the tokens, the minutes, the
  rounds and their scores, and the class of its stop (landed, accepted, blocked by allowance,
  blocked by a check, blocked by a blocker, reopened).
- The enforced isolation of a worker, private folders, cleanup and grading apart: the step 9 of
  the order; the rest of the missing tests of RFC-056 section 6: #507.
- What the ledger charges a job that ends by itself without an answer after its usage passed the
  limit: left open by the user on 2026-12-17 ("Leave it open").
- The comparison of failure signatures against a clean base, beyond names: not built (README,
  "Limits" of the graded loop).
- The other candidates of the pilot that a loop left blocked (`…main.adw-4a8d406d`,
  `…adw-34107b12`, `…adw-6d74a91e`): whether to reopen them is the operator's.
- Two test files of the engine stay red by ONE row each that is red on main too (measured 2026-12-20 under the lock, RECORD-560, round 1): `test/unit/adw-workspace.test.ts` pins the date of a workspace to `/^2026-12-1\dT/` and is red since 2026-12-20; `test/unit/adw-stream-recorded.test.ts`, its line 374, is a race between the provider and the limit that stops it (red two times of eight on main `1544bd99`, green eight of eight on the head). For the lead, as issues of their own.
- Two rows of `test/unit/adw-flow.test.ts` keep the default limit of 5 s for about two seconds of work (seven commands of the bundle): "the shadow on a run decides and starts nothing…" and "a check that fails blocks the run…". They are red by turns in the whole file when the machine carries a load from outside the lock (twice on 2026-12-20), and green the other times; in the whole file under a quiet lock they take 1.8 to 2.0 s on the head and on main alike (RECORD-560, Evidence). Rows of main, not of the piece: for the lead, with the two above.
- The starter of the tab (`GRADE/056/trial-stop/pilot-start.ts`, not committed) gives its check
  `verify` as `--check-prove` and takes its limits from `flow limits` when step 3 begins.

## Where the rest is

- The record of the run: `RECORD-560-the-engine-recovers-from-its-own-failures.md`.
- The order of the tab: `ADW056-ORDER.md` (not committed, in `tmax.wt-adw-056`), its end: "THE
  WORD OF THE USER ON THE FAILED PILOT", step 2.
- The design the spec was written from: `GRADE/056/self-healing-design.md` (not committed, the
  same worktree).
- The evidence (logs, verdicts, coaches): `GRADE/560/` (not committed, in `tmax.wt-adw056-engine`).
- The issues: #560 and #556 (a); #562 (b); #519 and #559 (c); #561, #563, #555 and #559 (d).
