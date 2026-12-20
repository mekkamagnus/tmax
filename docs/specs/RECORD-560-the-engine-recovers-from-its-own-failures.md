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
| F-1 | 1 | C-8, C-17 | MAJOR | The fold refuses a `coach` event written before this piece (`why: ""`): a journal of the rule before that holds one no longer folds (status, resume and shadow exit 2; no reopening; `flow start --id` refused) | open |
| F-2 | 1 | C-6 | MAJOR | The step the proof proves is taken as "the last that is not the loop": with `--docs` it is `document`, and the proof never runs (exit 2) | open |
| F-3 | 1 | C-11 | MAJOR | The structured part is opened at the last line that begins with `{`: an object printed on several lines is cut to the fragment of its last | open |
| F-4 | 1 | C-15, C-16 | MAJOR | `wall-minutes` of a ledger is a clock since the run opened, not a time taken: "the longest took" and the minutes of a run are wrong (the limits in tokens are right) | open |
| F-5 | 1 | C-10, C-17 | MINOR | A report names a way that leads nowhere (`--retry` where no try remains; `--fresh` alone where the criterion asks for two); the README says every report names two | open |
| F-6 | 1 | C-10 | MINOR | A proof the task controls denied is reported as `fix-unproven`; the status shows IN PROGRESS; `flow start --id` is not refused | open |
| F-7 | 1 | C-17 | MINOR | RFC-056 lines 330-331 and `ruleSaid "rounds-exhausted"` still say the rule before | open |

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

## Round 1 — 2026-12-20

- **Head:** `c7b8b805`, "feat(adw): SPEC-560 — the engine recovers from its own failures (#560; with #556, #562, #519, #559, #561, #563, #555, #559): four changes, each proved by a row that was red without it". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 NOT MET; C-7 MET; C-8 NOT MET; C-9 MET; C-10 NOT MET; C-11 NOT MET; C-12 MET; C-13 MET; C-14 MET; C-15 NOT MET; C-16 NOT MET; C-17 NOT MET; C-18, C-19, C-20 DEFERRED. `GRADE: 6/10`. The whole answer is `GRADE/560/round-1/grade.md`; its prompt `GRADE/560/round-1/prompt.txt` (52,551 bytes).
- **Coach:** none yet (the session that built the piece ended at this verdict: its context was past its half).
- **Classes:** a reader that forgets the record as the rule before wrote it (F-1); "the last step that is not the loop" for "the step before the loop" (F-2); an object found by its first line instead of by its balance (F-3); a field of a ledger read as a duration where it is a clock (F-4); a report written for one cause and shown for another (F-5, F-6); a text left as it was after its rule changed (F-7).
- **Fix:** nothing yet.
- **Tokens (bytes / 4):** prompt 13,138, spec 4,385, verdict —, coach 0.

What each finding says, in the words of the grader, shortened:

- F-1: the fold refuses a `coach` event whose `why` is not the reason of the phase; an event written BEFORE this piece has `why: ""`, so every journal of the rule before that holds a coach event (any run whose review went below the bar once) no longer folds: `flow status`, `flow resume` and the shadow stop with exit 2; such a blocked loop cannot be reopened; `flow start --id` without `--fresh` is refused with the same sentence. No test folds a journal as the rule before wrote it.
- F-2: `writerOf` takes the last step that is not the loop; with `--docs`, `document` follows the loop: the proof never runs and the run stops with exit 2 at its loop.
- F-3: `objectAtEnd` opens the object at the last line that begins with `{`; an object printed on several lines has one for every fact, piece or blocker, and only the fragment of the last is parsed: the answer is refused and the run blocked `research-invalid`.
- F-4: `wall-minutes` of a committed ledger is the minutes since the run opened (a clock), not the time a unit took: "the longest took" is the job that settled last, and the minutes of a run are a sum of clocks. The limits in tokens are right.
- F-5: beside a proof at its cap the report names `--fresh` alone; for a step with no try left, or denied, it names `--retry` as the way where nothing is tried; the README says "Every report of a block names the two ways".
- F-6: a proof the task controls DENIED goes to `blockedUnproven` ("FAILED at each of its 3 tries", which is not so); the status says nothing and shows IN PROGRESS; `flow start --id` is not refused.
- F-7: RFC-056 lines 330-331 still say the rule before (`build-failed-twice`, "the end of what it printed"); `ruleSaid "rounds-exhausted"` says "ten rounds" where the cap is raised by one by each reopening.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not make is written `none`, with its reason in a clause. Not yet written: the proofs under the lock and the runs of the end are in flight or to come.
