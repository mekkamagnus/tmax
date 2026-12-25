# RECORD-886 — the engine goes on by itself: the record of the piece

The record of `SPEC-886-adw-engine-goes-on.md`. The findings, what was measured before round 1,
the history of the rounds and the evidence of the end. Rule: `rules/specs.md`.

## Measured before round 1

Read only, from the records of the first real run (`tmax.wt-lead-engine/agents/4f120c92/runs/ce0355f1/`),
by `GRADE/886/tools/measure.ts` (not committed; its output is `GRADE/886/measure-before.out`), at
20:23 on 2026-12-25. The run was in flight: `verify.1` was reserved at 12:13 UTC.

| M | Measure | Found |
|---|---|---|
| M-1 | The deadline of each job of the run (`live.jsonl`: `deadlineAt` − `at`) | `research.1`: 3,599,989 ms; `research.2`: 1,199,993; `fix.1`: 1,199,993; `fix.2`: 3,599,993. |
| M-2 | How each began | `research.1`: `launch --foreground` through the door (the profile given). `research.2` and `fix.1`: `flow resume --id 4f120c92 --run ce0355f1 --retry` at 19:17, typed on the engine. `fix.2`: the same at 19:57 with `--deadline-ms 3600000` typed. |
| M-3 | What the record of the run keeps of a bound (`flow.json`) | version 1; fourteen keys; none names a deadline, a quota, a limit or an estimate. |
| M-4 | Where the code reads the deadline of a job | `ADW.Flow.CLI.argsOf`: `fi "deadline-ms" 1200000 flags` — the command line of the engine alone. `ADW.Launch.resume` gives the profile's `jobFlags` again; a resume typed on `flow` does not. |
| M-5 | The reservation of each try (the ledger) | every try of a model reserved 1,200,000 ms and 100,000 tokens, whatever its deadline (`--estimate-ms`, `--estimate-tokens`: their defaults). |
| M-6 | `fix.1` as it ended | `job.json`: `status: "timed-out"`, exit 124, `deadlineMs: 1200000`, `elapsedMs: 1200329`; the ledger settled it with `tokens: -1` (none reported) while `report.json` counted 5,770,448 in flight (#844). |
| M-7 | The structured end of `research.1` | one object at the end; its keys `research`, `size`, `blockers`; inside `research`: `facts` alone. `size` is not inside `research` and is beside it. |
| M-8 | What the reader of a research does (`ADW.Flow.Research.parseResearch`) | reads `facts`, `size`, `blockers` inside `research` only; refuses with `no \`size\` in \`research\``. |
| M-9 | Where a step is tried again | `drive`: under `--retry` alone (`retry && s.attempts < attemptCap`); `guardResearch`: under `--retry` alone; `withRequestOf` (the loop): exit 125 only (#739); any other exit of a job of the loop ends the loop (`blocked`). `beforeTheLoop` (a proof that failed): by itself already. |
| M-10 | The cost of the research | `research.1`: 1,763,794 tokens (1,620,224 cached), 66 turns, 432,696 ms; `research.2`: 474,687 (385,728 cached), 45 turns, 129,074 ms. |

### What the measures say

1. **The bound reached the first job and no other.** The profile reached the door, and the door
   gave `--deadline-ms` to `flow start`: `research.1` had an hour. The block of 19:12 named the way
   `flow resume … --retry`, typed on the engine: that command reads its own command line, and the
   record of the run keeps no bound (M-3). Every job after it had the default until the flag was
   typed by a hand (M-1, M-2). #910 says "every job got twenty": the first had sixty.
2. **The shape.** The three keys the prompt names were all there; two sat one level up (M-7). The
   sentence of the refusal was true and did not say it (M-8).
3. **The retries.** Both were typed by a hand, and each cost a wait of the lead: 19:12 to 19:17,
   and 19:39:59 to 19:57:08 (seventeen minutes with the run idle).
4. **Not the same defect as the reservation** (M-5): the estimate of a step is #845 and #843.
   Corrected on the word of the lead at 20:25 ("the reservation is part of that record"): the TIME a
   job of a model reserves is its deadline where no estimate is given (C-21, Q-5); the estimate in
   tokens and the time a check reserves stay #845 and #843.

### Told by the lead after the measure, and measured again

| M | Measure | Found |
|---|---|---|
| M-11 | `fix.2`, the same job with sixty minutes typed on the resume (told at 20:25) | ended well by itself at 20:13:40: 991,759 ms, 5,688,716 tokens, exit code 0; its reservation: 1,200,000 ms and 100,000 tokens. |
| M-12 | The third stop of the run (#911, told at 20:57): `verify.1` | `reserved as record 9 (1 call, 600000 ms, 1 tokens)`; 1512 s; exit code 1; `key-names-448`: one row past 30000 ms; "the tests of the fix did not end on the code before it (exit 137)". |
| M-13 | What sent the 137 of the witness (`receipts/verify.1.log`, `scripts/adw-verify.ts`) | the bound of FIFTEEN MINUTES of the check itself: `run([…], Math.max(MINUTE, Math.min(deadline - Date.now(), 15 * MINUTE)))` and its timer `proc.kill(9)`. The witness began at 20:23:51 and the check ended at 20:38:53: fifteen minutes and two seconds. Nobody else sent it. |
| M-14 | What the recipe `bugfix` had to judge a failure by | nothing: the door dropped `--check-alone` (a graded run alone) and wrote no baseline (a graded run alone). `ADW.Flow.extraChecks`, `ADW.Launch.baselineFor`. |

## The rounds

None: the piece has no grading round. The block of the lead of 20:04 says "A CODE piece: bar 9",
and the order of this tab says, on the word of the user of 2026-12-12 (its line 34: "The lead does
not change it"), that the pieces of the engine go with NO grading round, no coach, no subagent;
focused tests, both Buns, the tests of PureScript, `bun run typecheck`; and a report in the pane.
The word of the user stands, as it did for the engine's pieces before this one (RECORD-885). What
stands for a round is under Evidence: every row red on the engine of main and green on the piece,
and the mutants killed.

A defect found while the piece is built is written here, as it was found:

1. **The first review of every graded row was asked again.** On the built bundle the rows of
   `adw-flow.test.ts` showed `review.1.2` asked again because `review.1` "crashed (exit code 0)":
   `tryEndOf` gave every code a class, and 0 fell to `Crashed`. Fixed (`askedAgain 0` is false, and
   the row "ended well: asked again by nobody" is in `Test.ADW.Flow`), before any of it reached a
   run. Found by the rows that were there, not by a row of the piece.
2. **A check named a deadline of twenty minutes** (`requestOf` gave the default to every kind of
   step). Fixed: a check names none.
3. **`flow status --json` printed a line of prose before its JSON** (the line of a check judged by
   name). Fixed: that line is for a command that works in the run alone.
4. **A first try that slept slept again at the second**: the stand-in slept before it wrote its line
   of the echo, so its deadline ended it and the next try read no line before it. The stand-in, not
   the engine: it sleeps after the echo now.

## Evidence of the end

(written at the end: the rows red on main and green on the piece, the mutants, both Buns, the
typechecks, the landing)

## The slips of the tab

- 20:23: a command of mine made a file under the shared temp folder and removed it in the SAME
  command through a variable of the shell (`rm -f /tmp/measure-886-tail.$$`). The file was its own
  and nothing else was touched (`ls` read: nothing left), and it is against the rule of the exact
  literal name (CLAUDE.md, the rule table). Not repeated.
- 20:30: a stray `cat > GRADE_NEEDED` in a command of mine waited on its input for two minutes and
  was stopped; the empty file was removed by its literal name.
- 20:30 to 20:40: four scratch files were made straight under `/tmp` (`spec886-splice.ts`,
  `spec886-research-block.purs`, and two more), each removed by its literal name in a command of
  its own. The scratch of the piece lives under `GRADE/886/tools/` since.
- 22:39: `head -n -1` (a flag of GNU) on this machine printed nothing, and the command after it
  wrote a file of 19 lines over `test/unit/adw-flow.test.ts` (3,339 lines). Nothing was lost: the
  file was read back from the commit `449ea05c` and the five edits not committed yet were applied
  again from their file. **A text is never rewritten from the output of a command nobody read**: the
  lesson of #829 (its point 6) again, in another shape.
