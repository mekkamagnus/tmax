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
| `src/ADW/CLI.purs` | Arguments, one file read, standard output. The only effects of the replay. |
| `fixtures/issue-452.json` | The record of #452, observed and sanitized: no home path, no pid, no private folder; every entry names its source. |
| `fixtures/issue-452.report.txt` | The report of that record. |
| `src/ADW/Gate/*.purs` | The gate stage: journal, plan, check, controller, CLI. |
| `src/ADW/Host.js`, `src/ADW/Host.purs` | The host primitives of the gate stage: the only foreign code. |
| `fixtures/gate/*.sh` | Harmless stand-ins for a gate. |

The replay has no foreign code: its host calls come from the `node-fs` and `node-process` libraries. The gate stage has one file of foreign code (`src/ADW/Host.js`).

## The gate stage (RFC-056, phase 2) — opt-in

`bundle/adw-gate.js` runs one local command as a supervised child of a workspace. Decisions are in PureScript; the host side is one file of Bun primitives (`src/ADW/Host.js`). It is opt-in: nothing under `adws/*.ts` calls it, and the default runner is not changed.

```sh
B=adws/engine/bundle/adw-gate.js; A=agents   # the folder of the workspaces (default: agents)
bun $B start  --id <id> --agents-dir $A -- bun run typecheck:src   # reserve, start, wait, record
bun $B status --id <id> --agents-dir $A                            # read only
bun $B resume --id <id> --agents-dir $A [--reconcile] [--wait <ms>] # after an interruption
bun $B shadow --id <id> --agents-dir $A [--reconcile] [--json]      # read only: what would run
```

Exit codes: `0` the stage passed (or the look ended), `1` the stage failed, `2` refused (the usage, or a workspace or journal that cannot stand), `3` the controller stopped on a state it cannot handle, `4` `start` on a stage that was started already, `5` another owner holds the lease, `6` held for a reconciliation.

The workspace is the one of the TypeScript runner: `agents/<id>/adw-state.json` must be there, name the same run in `adw_id`, and carry a status the runner knows. The stage rewrites `status` (`running`, `completed`, `failed` with `failed_stage`) and adds `p2_gate`, a projection of its journal; the other fields stay.

| Under `agents/<id>/p2-gate/` | What |
|---|---|
| `journal.jsonl` | The versioned, append-only journal: one event a line, checked before it is written and refused whole when it cannot stand. |
| `leases/<generation>.lock` | The owner lease: one file by generation, made by an exclusive create, never renamed or removed. |
| `receipts/<command>.json`, `.log` | The result of a child, written by the child itself, and what it printed. |

The order of a life: `journal-opened`, `lease-taken`, `command-reserved` (on disk before any spawn), `child-attached`, `child-ended`, `stage-finished`, `lease-released`.

- **One owner.** Two `start` or `resume` cannot make the same lease file. An owner that is alive refuses the other (exit 5); with `--wait <ms>` the other waits for it.
- **Read under the lease.** After the lease is taken the journal is read again before anything is appended: what was read before may be old by then (another owner may have finished the stage). A contender that waited for a live owner finds the stage over and launches nothing.
- **An interruption.** A child that is alive is reattached. A receipt that is there is read. Anything else is held (exit 6): only `resume --reconcile` records `abandoned` and opens the next attempt, which runs the command on record.
- **Shadow and status** read only: no lease, no line in the journal, no launch.

What still depends on TypeScript: the workspace is created by the TypeScript stages (the gate stage requires one that exists); every other stage, the three orchestrators, the launcher, the status, the watchdog, the worktree and the remote paths are TypeScript.

### Compared with the TypeScript path (read in the code, not run)

| | TypeScript (`adws/adws-modules/dispatcher-runtime.ts`) | The gate stage |
|---|---|---|
| State file | `readWorkspaceState` reads `adw_id` and `status` without checking them (`:433-445`); `writeState` truncates and rewrites the file (`:104-117`) | `adw_id` must equal the workspace, `status` must be a known one; the file is written beside its target and renamed |
| A stage | `spawnStage` keeps the exit code in the memory of the orchestrator (`:344-382`) | The reservation is on disk before the spawn; the result is a receipt written by the child |
| Two resumes | No lease: both can dispatch | One lease by exclusive create; the other is refused |
| The orchestrator dies after the spawn | The result is lost; a resume dispatches again | Resume reattaches, or reads the receipt, or holds; it never launches on a doubt |
| Events | `appendEvent`, a line per event (`:80-90`) | A journal that is checked before each line: seq, generation, order |

### Tests

```sh
sh adws/engine/test.sh                                    # 105 cases: 78 of phase one, 27 of the pure core
bun test test/unit/adw-gate-stage.test.ts                 # 14 scenarios with harmless real processes
```

The scenarios print their time. They use `fixtures/gate/*.sh` (a stand-in that passes, one that fails, two that take a moment) in a workspace of their own under a private folder, and count launches in a file the stand-in writes.

### Limitations of this checkpoint

- One stage. It is a gate: one command. It is not a port of `adw-test.ts`, `adw-patch-review.ts` or of the orchestrators.
- A dead owner is known by its pid being gone. A pid reused by another process reads as alive: the lease is then refused, never taken twice.
- A child that outlives the stage deadline is not killed: the stage is held and says so.
- `--wait` polls every 50 ms.
- No budget, no token or time allowance, no enforcement: see below.

## Not in phases 1 and 2

The other stages and the orchestrators, the lock over heavy runs, process isolation, enforcement, any change under `adws/*.ts`. The token cost is printed as unknown: no log of #452 holds it, and the tool estimates nothing. The byte-compare of a rebuilt bundle in CI is not wired.
