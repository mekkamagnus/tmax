# RECORD-533 (piece 2) — the record of one owner of the machine: main measured once, the watch, one grader (#533)

The history of the rounds of `SPEC-533-machine-owner-p2.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`. The record of piece 1 is `RECORD-533-machine-owner-p1.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| (none: no round ran) | | | | | |

## Measured before round 1

All on 2026-12-19, on the machine of the user (macOS, 8 cores), under the worktree `tmax.wt-533`, at the
landing of piece 1. The papers are in `GRADE/533/` (not committed).

| # | What was measured | By what | What was observed |
|---|---|---|---|
| M-1 | Is a suite of main green? The failures of main `7e69b439` by name | the kept log of the tab of #504, a suite of the tree of main at 05:54 (`tmax-lead-captures/grading-scripts-of-wt-504-2026-12-19/GRADE/504/end/full-suite-main.log`); the comparison by `GRADE/533/compare-suite.ts` | No. 8,987 pass, 28 fail of 9,026. The suite of the branch of piece 1 on the same main (`GRADE/533/evidence/suite-short.log`): 9,139 pass, 21 fail; by name 21 red on both, 0 new, 7 red on main and green on the branch. The sweep of main: 3 playbooks red; the sweep of the branch: 2, both among the three. So a branch that lands runs a suite of main to learn 21 names a file could have told it. |
| M-2 | Does the length of the private temp folder change the suite? | the same suite twice on the same head `cb47fad5`: `TMPDIR` of 67 bytes (`GRADE/533/evidence/suite.log`), then 55 bytes (`suite-short.log`) | Yes. 80 failures, then 21. The 59 others: 49 rows of #504, by their own refusal: `the socket is too long for the kernel` (a socket path over 100 bytes: the folder of the wrapper adds 23, the row's own 13); the other 8 names did not fail in the second run (why was not measured). The duration: 31 min 6 s, then 23 min 33 s. |
| M-3 | Does the engine's whole flow file pass? | through the wrapper of the suite on that one file, twice (`GRADE/533/engine-flow-load100.log`, `GRADE/533/evidence/engine-flow.log`); under Bun alone with the options of the wrapper (`engine-flow-direct.log`) | Under Bun alone: 49 of 49 in 195.73 s. Through the wrapper: exit 1 twice — `produced no output for 120s`, at a load of 100 and at 31. The wrapper prints a dot when a test ends, and no test of the file ends in its first 120 s. |
| M-4 | The load of the machine when the lead gave it (05:31) | `uptime` and `ps -r` at 05:46, 05:48, 05:55 | 149 at 05:46; 98 at 05:48; 12 at 05:55. Not of tmax: a build in `mkonline`, three `pocketbase serve` of a test in `baabi`; one test file at a time of the tab of #506. The order's gate before a heavy run (a load under 10) was false; the heavy runs went on by the word of the lead and were judged by their results. |
| M-5 | What the sweep leaves in a worktree | `git status --short` after the sweep | Two entries in the root of the worktree: `test-markdown-full.tex` and `daily/2026-12-19.md` (the playbook `tmax-use/playbooks/markdown.yaml`), written at 08:29. Removed by their exact names. |
| M-6 | How a refusal of the model reads | the word of the lead of 02:58 and of 07:58 | "The usage limit of GLM (429 [1308]) stopped the tabs and the lead from about 00:39 to 02:55; it is over now" and "the reset was 07:56:24": the tabs learn that a limit is over only when the lead tells them. |

## Built before round 1

(to be written as the piece is built)
