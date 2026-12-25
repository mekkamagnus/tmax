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

## The rounds

(none yet)

## Evidence of the end

(none yet)

## The slips of the tab

- 20:23: a command of mine made a file under the shared temp folder and removed it in the SAME
  command through a variable of the shell (`rm -f /tmp/measure-886-tail.$$`). The file was its own
  and nothing else was touched (`ls` read: nothing left), and it is against the rule of the exact
  literal name (CLAUDE.md, the rule table). Not repeated.
