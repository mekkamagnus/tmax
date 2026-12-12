# adws/engine — the read-only replay (RFC-056, phase 1)

A PureScript program that replays a recorded run, reports the repeated work and says which actions it would allow, deny or hold, with the rule and the reason.

**It is read-only.** It starts no worker, sends nothing and writes nothing: it reads one file and prints one report. Nothing it prints happened. The runner under `adws/*.ts` is not touched, and live scheduling, enforcement and the cutover are not in this phase.

## Usage

The bundle is committed, so a checkout needs only Bun:

```sh
bun adws/engine/bundle/adw-replay.js adws/engine/fixtures/issue-452.json          # text
bun adws/engine/bundle/adw-replay.js adws/engine/fixtures/issue-452.json --json   # JSON, schema 1
```

Exit codes: `0` the recording replayed; `2` the usage, an unreadable file, or a recording refused; `3` the replay stopped at an observation that cannot stand in the run.

A recording is refused whole when a field is missing or of another kind, a name is unknown, the first entry is not `run-started`, that entry names another run than the header, or the history of a request does not stand on its own (a request asked for twice, a start, an end, a refusal or a reconciliation of a request that was never asked for, a start twice, an end twice, an end without a start, a refusal after a start).

## A recording

```json
{
  "basis": "observed",
  "run": "issue-452",
  "note": "...", "unknowns": ["..."],
  "entries": [
    { "source": "GRADE/452/round-1/grade.md", "at": "2026-12-11T20:18:57", "kind": "grade-recorded", "round": 1, "...": "..." },
    { "source": "GRADE/452/full-suite.log", "at": "2026-12-12T05:58:41", "kind": "check-requested", "request": "unit-5", "check": "unit-suite", "sha": "535bfeaf" }
  ]
}
```

- `basis` is `observed` (the record of a run: every entry names the file it was read from) or `synthetic` (a what-if that claims nothing about any run). The third line of every report is the basis.
- `at` is a time as the record gives it, or `""` when the record does not hold it. No time is inferred.
- Kinds: `run-started`, `decision-recorded`, `scope-changed`, `policy-changed`, `candidate-recorded`, `check-requested`, `check-refused`, `check-waited`, `check-abandoned`, `check-started`, `check-finished`, `coach-recorded`, `grade-recorded`, `evidence-reviewed`, `reconciled`. The fields of each are in `src/ADW/Recording.purs`.

## What it keeps apart

- A request, a start, a wait and an end. A request refused before a start never launched; one that waited and was given up never launched; one in flight has no end; one finished has an end.
- A launch the policy would have denied and a saving. The first is a count of launches and of the worker seconds their logs give; the report says it is not a saving and estimates nothing.
- An outcome that is unknown and a failure. An unknown outcome requires a reconciliation and holds every full check asked later.
- The accepted candidate and the head after it. Round 6 of #452 graded `d2932a41`; the suite and the sweeps on `535bfeaf` are held because nothing carries to it: no eligibility is inferred. A disposition on record, or a change of prose alone, is what carries.
- An observed event and a hypothetical acceptance. The allowance on `535bfeaf` appears only in a synthetic recording, and the report says `synthetic`.

## Rules it applies (RFC-056 §3 and §4)

| Rule | What it says |
|---|---|
| `full-check-before-acceptance` | A full suite or sweep asked before an accepted candidate is denied; the best score so far is named, and outside the final gate only affected checks are offered. |
| `check-in-flight` | The same full check is already asked for on that candidate and not ended: the request joins it. |
| `candidate-not-eligible`, `candidate-changed-after-acceptance` | Source or tests changed after the grade: a new linked candidate and a disposition are required. |
| `allowance-used` | A second full check of one kind on one candidate needs a linked reason and a renewed allowance. |
| `unknown-outcome` | An end with no verdict requires a reconciliation. |
| `grader-change` | A change of grader needs a decision on record. |
| `criterion-fails-twice`, `reopened-criterion` | A criterion NOT MET twice in one scope goes to the coach as a class; one that was MET is reopened. |
| `unchanged-candidate`, `missing-coach` | An unchanged candidate cannot enter another grade; a round under the bar has a coach before the next. |
| `stuck-grade`, `round-cap` | Three identical scores under the bar, or ten rounds, pause the run; only a recorded decision resumes it. |
| `score-with-unmet-criterion`, `score-with-blocking-finding` | A score at the bar with a criterion NOT MET or a HIGH finding is inconsistent: stop for adjudication. |
| `scope-change-without-decision` | A scope change without a decision on record is held; with one, it takes the acceptance away. |

The limits are in `src/ADW/Policy.purs` (bar 9, three identical scores, ten rounds, one allowance): the proposed defaults of the RFC, none approved. The policy version is printed with every report.

## Build and test

```sh
sh adws/engine/build.sh   # spago build, then bun build: makes bundle/adw-replay.js
sh adws/engine/test.sh    # the functional tests of the rules (PureScript)
bun test test/unit/adw-replay-bundle.test.ts   # the committed bundle, run as a user runs it
```

`build.sh` refuses another compiler than `purs` 0.15.16: the bundle is committed and its bytes depend on it. The package set (82.0.1) and the versions of the libraries are in `spago.yaml` and `spago.lock`. The bundle has no time and no path in it: the same sources give the same bytes. `purs bundle` is gone in 0.15 and `spago bundle` needs esbuild, so the bundle is made by `bun build --target=bun` from `entry.js`.

## Layout

| Path | What |
|---|---|
| `src/ADW/Workflow.purs` | The vocabulary: variant, kind of check, outcome, change of a candidate, verdict. |
| `src/ADW/Event.purs` | An observation: one recorded fact. |
| `src/ADW/Policy.purs` | The versioned limits and what makes a grade an acceptance. |
| `src/ADW/Command.purs` | What the policy proposes: allow, deny, hold, require, pause, note. |
| `src/ADW/State.purs` | The state of a run and its fold. Pure. |
| `src/ADW/Decide.purs` | `decide`, the one place that judges an observation. Pure. |
| `src/ADW/Replay.purs` | Folds a recording through `decide`. Pure. |
| `src/ADW/Recording.purs` | Reads a recording; the boundary where every value is checked. |
| `src/ADW/Report.purs` | The text and the JSON. |
| `src/ADW/CLI.purs` | Arguments, one file read, standard output. The only effects. |
| `fixtures/issue-452.json` | The record of #452, observed and sanitized: no home path, no pid, no private folder; every entry names its source. |
| `fixtures/issue-452.report.txt` | The report of that record. |

There is no foreign code: the host calls come from the `node-fs` and `node-process` libraries.

## Not in phase 1

Execution, the journal and the owner lease, the lock, shadow mode, process isolation, token and time budgets, any change under `adws/*.ts`. The token cost is printed as unknown: no log of #452 holds it, and the tool estimates nothing. The byte-compare of a rebuilt bundle in CI is not wired.
