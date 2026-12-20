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

## Measured before round 1

What was measured before a line was changed. One line by measure: what was measured, by what, what was observed.
Every hour is that of the machine (UTC + 8), read in a log or by `date`.

| ID | What was measured | By what | What was observed |
|---|---|---|---|
| M-1 | The lines of wait in the logs of the takes of #627, on the code of `main` | `wc -l` and `grep -c "heavy-run: waiting"` on `GRADE/627/landing/take-first-chain.log` and `GRADE/627/landing/take.log` (the takes of the two chains of #627, by the same script as `main` `98153097` for this line); the same lines with the age cut out, `sort -u` | The first take (it waited from 10:07 to 11:05): 3,382 lines of wait in a log of 3,387; all differ (the age); without the age 2 distinct lines (behind the chain of #624, then behind the baseline of `main`). The second (12:25 to 12:40): 928 lines of wait in 933; without the age 2 distinct |
| M-2 | The rows of the piece against the script of `main` `98153097` | `bun GRADE/630/one.ts red-on-main-heavy-run --pattern "speaks when its place changes" test/unit/heavy-run.test.ts`, at 13:19:52 (the first line of the log names `98153097`) → `GRADE/630/red/red-on-main-heavy-run.log` | 0 pass, 2 fail: the row by the function received 17 lines of wait where 1 was asked (the age: "590ms ago", "626ms ago"); the row by the script received 3 where 1 was asked |
| M-3 | The whole files on the fix, BEFORE its commit (the tree at `98153097` with the two files of the fix changed: the first line of each log says so) | `bun GRADE/630/one.ts green-whole-file-heavy-run …`, then `green-rows-630` after the step of the order was added to the row; the typechecks → `GRADE/630/logs/`, `GRADE/630/typecheck/` | `test/unit/heavy-run.test.ts`: 52 pass, 0 fail (50 on `main`: two rows more); `test/unit/lead-watch.test.ts`: 30 pass, 0 fail; `test/unit/main-baseline.test.ts`: 31 pass, 0 fail. `typecheck:src`, `typecheck:test`, `typecheck`: exit 0 |

## Seen red on the code of main

M-2: two rows red on `main` `98153097` at the assertion of the defect (`GRADE/630/red/`).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
