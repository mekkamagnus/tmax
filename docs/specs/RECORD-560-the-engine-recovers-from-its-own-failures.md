# RECORD-560 — the record of the run of the engine that recovers from its own failures (#560)

The history of the rounds of `SPEC-560-the-engine-recovers-from-its-own-failures.md`. A section is
added after each round, and a line by finding in the table; nothing that is written is reworded,
but for the Status of a finding, which each round brings up to date. A correction is a new line
that says what it corrects. This file is never read whole in a round: a round reads the spec, the
section of the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| — | — | — | — | none before round 1 | — |

## Measured before round 1

What was measured to write the spec. One line by measure: what was measured, by what command,
what was observed.

| # | What was measured | By what | What was observed |
|---|---|---|---|
| 1 | The tree the branch starts from builds to the committed bundles | `sh adws/engine/build.sh` on `4645678b` (purs 0.15.16, spago 1.0.4, Bun 1.4.5), 09:59:59 to 10:00:24 on 2026-12-20 | 0 errors, 1 warning in `Src`; `git status --short` empty after it: the two bundles are byte-identical; 24.8 s wall |
| 2 | The journal of run 2 of #499, the run step 3 goes on in | `cat …/tmax.wt-adw056-main/agents/d60f71f3/runs/b30cd8e3/loop.jsonl` | 7 events: `build` (0), `round` 1, `verify` 1 (exit 1), `corrected` 1, `build` 2 (0), `round` 2, `verify` 2 (exit 1). No event names the rule that ended it: the fold computed `verify-failed-twice`. Under the rule of C-1 it stands at the coach of round 2 (Q-3 of the spec) |
| 3 | Whether a job a limit stopped is in the committed ledger with its usage | `grep '"fix"' …/agents/ledger/adw-d60f71f3-6d74a91e.jsonl` | one `telemetry`: stage `fix`, `tokens` 4098599, `tokens-reported` true, `exit-code` 125, `result` failed. A stopped job is counted by `flow limits` |
| 4 | The ledgers the limits are measured from | `ls …/tmax.wt-adw056-main/agents/ledger/*.jsonl \| wc -w` | 18 files |
| 5 | The classes of the census of the spec | the searches named in the table of the census | the counts of that table |
| 6 | The rows of (a) and (c), seen red before their change | `bun scripts/run-bounded.ts --limit 12m -- bun test test/unit/adw-flow.test.ts -t "the coach is asked before the block\|a blocked loop is reopened in place"` on the bundle of `4645678b` (compared with `git show HEAD:…`: equal), 10:11:03 to 10:11:27 | 0 pass, 9 fail (`GRADE/560/logs/red-ac-on-4645678b.log`) |
| 7 | The rows of (b), seen red before their change | the same, `-t "a fix proves itself before its review"`, on the bundle with (a) and (c) alone, 10:55:45 to 10:55:50 | 0 pass, 4 fail (`red-b-on-ac-bundle.log`: `unknown argument --check-prove`) |
| 8 | The rows of (d), seen red before their change | the same, `-t "the research measures, sizes and stops early\|the limit of a job comes from the committed ledgers"`, on the bundle with (a), (b) and (c), 11:10:34 to 11:11:01 | 0 pass, 8 fail (`red-d-on-abc-bundle.log`: `unknown flow command limits`, no section in the prompts) |
| 9 | The PureScript tests | `sh adws/engine/test.sh` | 259 cases, none failed (`purs-test-6.log`); 244 before the piece: 15 in `Test.ADW.Loop`, 5 in `Printed`, 5 in `Research`, 4 in `Limits` |
| 10 | A regression of my own, caught by five rows that were there before | the whole file on the bundle of the four changes, 11:27 to 11:31 | a snippet of (d) wrote over the branch of `drive` that tries a failed step once more under `--retry` (`adw-flow.test.ts`: "a job that fails blocks the run at its step", "three tries and the run stays blocked", "a source that is itself a worktree"). Restored in `Flow/CLI.purs` before any commit |
| 11 | The stand-in of the tests beside a research asked for a structured part | `adws/engine/fixtures/flow/fake-model.ts` | a script that gives none gets the least that stands after its text (`facts: []`, one file, no blocker); `FAKE_MODEL_RESEARCH_PLAIN=1` gives what the script says alone |
