# adws/engine — the read-only replay (RFC-056, phase 1)

A PureScript program that replays a recorded run, reports the repeated work and says which actions it would allow, deny or hold, with the rule and the reason.

**It is read-only.** It starts no worker, sends nothing and writes nothing: it reads one file and prints one report. Nothing it prints happened. The runner under `adws/*.ts` is not touched, and live scheduling, enforcement and the cutover are not in this phase.

**The engine is on `main` (2026-12-17) and, since SPEC-885 (2026-12-25), the default of the pipeline.** The sections below are its stages and commands as they stand. Every caller comes through its door, [`launch`](#launch--the-door-of-a-caller-spec-885-2026-12-25); the TypeScript runner under `adws/*.ts` stays as the way back behind `ADW_RUNNER=typescript`. To run one real issue with every flag typed on the line: [Run one issue on the engine](#run-one-issue-on-the-engine--the-short-real-pilot-rfc-056).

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
| `fixtures/gate/*.sh` | Harmless stand-ins for a gate; one reports tokens as a model command would. |
| `src/ADW/Task/*.purs` | The task controls: ledger, decision, dispatch, commands. |
| `src/ADW/GLM.purs` | The builder stage: one bounded job of a model, its tools, its verdict, its usage. |
| `fixtures/glm/` | A stand-in for the provider's CLI (one executable and its script), a prompt, two settings files. |
| `src/ADW/Codex.purs` | The stage of a job of Codex: its command line, whether a turn stands, its usage. |
| `src/ADW/Route.purs`, `src/ADW/Route.js` | Where a job goes: the reading of the quota of Codex, the model by the clock, the decision. Pure; the calendar is the runtime's. |
| `src/ADW/Task/Job.purs` | `task job`: the decision before the reservation, then the dispatch. |
| `fixtures/quota/` | A stand-in for Codex (one executable and its script): an app server and an `exec`. |
| `src/ADW/Workspace.purs`, `src/ADW/Workspace/CLI.purs` | The identity of a workspace and of a run, where their files are, and the `ws` commands. |
| `src/ADW/Run.purs`, `src/ADW/Args.purs` | `run show` from the durable evidence of a run; the arguments of `ws` and `run`. |
| `src/ADW/Document.purs` | The mark of a workspace on a document: `adw_id`, `related_adws`; what a job made. Pure, but for reading and writing the file. |
| `src/ADW/Ledger.purs`, `src/ADW/Ledger/CLI.purs` | The committed record of runs in the convention of `agents/ledger/`: the records and their keys, the lock, the sync; `ledger sync|link|end|show|search`. |
| `src/ADW/Flow.purs`, `src/ADW/Flow/Worktree.purs`, `src/ADW/Flow/CLI.purs` | The workflows of typed steps: the recipes and the plan computed from the ledger; the worktree of a run, made and verified; `flow recipes|preview|start|resume|status`. |
| `src/ADW/Flow/Loop.purs` | The graded loop: the typed verdict and the plan of the coach, read strictly; the append-only journal of the loop and its fold; the rules that say what happens next. |
| `src/ADW/Flow/Docs.purs` | The documentation step: the typed impact, the judge of what the writing changed, the append-only journal of the step and its fold. |
| `src/ADW/Flow/Printed.purs` | The window of what a check printed that a prompt carries: the whole of it while it is short; its head, the lines around each failure and its end beyond (#556). |
| `src/ADW/Flow/Research.purs` | The structured part of the answer of the research: the facts and how to measure them, the size of the piece and its pieces, the blockers outside the issue (#561, #563). |
| `src/ADW/Flow/Limits.purs` | The limit of a job of a model from the committed ledgers, by stage; what the runs of a recipe needed; `flow limits` (#555, #559). |

The replay has no foreign code: its host calls come from the `node-fs` and `node-process` libraries. The gate stage and the task controls have one file of foreign code (`src/ADW/Host.js`).

## The gate stage (RFC-056, phase 2) — opt-in

`bundle/adw-gate.js` runs one local command as a supervised child of a workspace, and carries the `task` commands, the `glm` and `codex` stages, and the `ws` and `run` commands (further down). Decisions are in PureScript; the host side is one file of Bun primitives (`src/ADW/Host.js`). It is opt-in: nothing under `adws/*.ts` calls it, and the default runner is not changed.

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
- No budget of its own: the allowances are those of the task controls below. No enforcement.

## The task controls (RFC-056 §4.1 and §5) — opt-in

`task` commands of `bundle/adw-gate.js` are the dispatch boundary of a task's investigation: a request becomes a child only after its reservation is a record of the task's ledger. The decision is `ADW.Task.Decide`; the ledger and its fold are `ADW.Task.Ledger`; `ADW.Task.Run` executes. Nothing under `adws/*.ts` calls it, and nothing is enforced in production: a worker that does not go through `task ask` is not seen at all.

```sh
B=adws/engine/bundle/adw-gate.js; A=agents
# The allowances of the task. Every request of a task with a token allowance estimates its tokens.
bun $B task open   --id t1 --agents-dir $A --calls 8 --time-ms 1800000 --tokens 200000 --by user
# A targeted search: the first action.
bun $B task ask    --id t1 --agents-dir $A --request s1 --kind search --question "where is the ledger read" \
     --target adws/engine/src/ADW/Task/Run.purs --estimate-ms 60000 --estimate-tokens 20000 \
     -- grep -n readLedger adws/engine/src/ADW/Task/Run.purs
# A broad read: only after a search of this task that ended, and with the reason.
bun $B task ask    --id t1 --agents-dir $A --request r1 --kind read --question "who takes a number of the ledger" \
     --target adws/engine/src/ADW/Task --after s1 --why-broad "the search found the file; its callers are in the folder" \
     --estimate-ms 120000 --estimate-tokens 40000 -- cat adws/engine/src/ADW/Task/Run.purs
# A delegation: five things, or it is refused; the same assignment twice is refused.
bun $B task ask    --id t1 --agents-dir $A --request d1 --kind delegate --question "who reads the ledger" \
     --reason "the readers are spread over the folder" --scope adws/engine/src --expect "a list of readers" \
     --stop "after the list, or five minutes" --estimate-ms 300000 --estimate-tokens 60000 \
     --role explore --provider local --model none -- grep -rn readLedger adws/engine/src
bun $B task outcome --id t1 --agents-dir $A --request d1 --used used
# New tooling: the existing option is named; a new tool waits for the coordinator's approval of that gap.
bun $B task ask    --id t1 --agents-dir $A --request x1 --kind tool --checked "bun build --target=bun on the entry: works for one entry only" \
     --new-tool --estimate-ms 60000 --estimate-tokens 1000 --role build -- bun --version     # held: nothing is launched
bun $B task approve --id t1 --agents-dir $A --request x1 --gap "bun build --target=bun on the entry: works for one entry only" --by coordinator
bun $B task ask    --id t1 --agents-dir $A --request x1 --kind tool --checked "bun build --target=bun on the entry: works for one entry only" \
     --new-tool --estimate-ms 60000 --estimate-tokens 1000 --role build -- bun --version     # allowed
# Usage a receipt did not carry: the tokens are given (an explicit 0 reports zero); counted once.
bun $B task report --id t1 --agents-dir $A --request s1 --input 1200 --output 300 --cached 200 --credits-milli 15
# The decision only: no record, no launch.
bun $B task shadow --id t1 --agents-dir $A --request s9 --kind search --question "who reads the ledger" \
     --target adws/engine/src/ADW/Task --estimate-ms 60000 --estimate-tokens 20000 -- grep -rn readLedger adws/engine/src
bun $B task status --id t1 --agents-dir $A
bun $B task status --id t1 --agents-dir $A --json
# At the limit: the hold is a checkpoint; only a recorded, bounded extension resumes it. Tokens too.
bun $B task extend --id t1 --agents-dir $A --by user --calls 4 --time-ms 900000 --tokens 100000 --reason "four readers remain"
```

Exit codes of `ask`: `0` the command passed, `1` it failed, `2` refused (the usage, an amount that is not a whole number, a ledger that cannot stand), `4` denied, `6` held. `test/unit/adw-task-controls.test.ts` runs the block above as it is written.

| Rule | What it asks |
|---|---|
| `search-needs-a-target` | A search names its question and where it looks. |
| `broad-read-follows-a-search`, `broad-read-needs-a-reason` | A broad read names a search of this task that settled, and says why it is broad. It is never a first action. |
| `delegation-needs-a-justification`, `duplicate-assignment` | A delegation names a question, why the worker cannot answer it, a bounded scope, an expected result and a stop condition. A question assigned before is refused; `task outcome` records whether the result was used, unused or unknown. |
| `tooling-needs-a-check`, `tooling-approval` | A tool names the existing option tried. A new tool is held until the coordinator approves that gap; an approval of another gap approves nothing, and the ledger refuses the reservation itself. |
| `estimate-tokens-needed`, `limit-calls`, `limit-time`, `limit-tokens` | Each request reserves one call, an estimate of time and, where the task has a token allowance, an estimate of tokens (more than 0: a request without an estimate is denied, not let through without a charge). At the limit the request is not launched and the hold is written with the spend, the findings, the remaining question and the smallest proposed extension. |
| `quota-window` | Before a job of GLM is launched the window of five hours of the plan is read (one request that calls no model) and said. At 90 per cent used or more (`--quota-limit`) the launch is held: nothing is reserved. The hold ends by itself when a launch, or the next pass of a `flow resume`, finds room. |
| `extended` | An extension adds calls, time or tokens, names who gave it and why, and stays inside twice the opening allowance. It ends a hold only on an allowance it adds: a hold for an outcome nobody knows, or for an approval, is not an extension's to end, and an extension takes no approval away. |
| `warned` | At 80 per cent of an allowance, once for calls, time and tokens each. |

**How the reservation is atomic.** The ledger is `agents/<id>/p2-task/ledger/`: one record a file, named by its number and made by an exclusive create (the file appears complete or not at all). Eight workers may read the same ledger and all find room: one takes the number, each other reads again and decides again from what is on disk now. So the first reading never reserves.

**How usage is settled.** The child writes a receipt when it ends: the time it took, its exit code, and the tokens it reported in the file `ADW_TASK_USAGE` names. Time is settled at what the command took.

- Tokens the provider does not report are **unknown**, never zero: with a token allowance the reserved tokens stay charged until `task report` replaces them, and the status shows the attempt as not reported.
- A manual report gives its tokens (`--input`, `--output`); a report without them is refused, and an explicit `0` is a report of zero. Every amount is a whole number from 0 to 1073741823: given and invalid, it is refused, never read as zero or as "no allowance". Twice that is still a whole number, so the bound of an extension cannot wrap around.
- A receipt that cannot be read (a count below zero, an end before the start) settles nothing: the reservation stays open and the task is held for a reconciliation.
- A report is counted once, over a usage nothing counted before. A report over a usage a receipt carried is not counted again (`reportsNotCounted`), and a parent reporting a child's mediated usage changes nothing: the attempt is already counted once.
- Credits are what was supplied (`--credits-milli`), else null; nothing is estimated.
- `status` gives usage by role, provider and model: attempts, calls, time, tokens charged and reported, credits.

**Mediated scope.** Only requests that pass through `task ask` are seen: their reservation, their launch, their receipt. What a worker reads or searches inside its own process is not observable here and is counted nowhere. A child cannot obtain a fresh budget: it has no ledger of its own.

**Recovery.** A retry of a settled request launches nothing. A request reserved by a worker that died is settled from its receipt, or its child is waited on. A child gone without a receipt holds the task and keeps its reservation charged; `task reconcile` settles it as abandoned.

### Limitations of the task controls

- Whether a tool is new is declared by the requester (`--new-tool`). The check of what exists is asked either way; the approval covers the tools declared new.
- A question is compared as its words; two assignments are the same when the words are the same, in the same order. Case is kept.
- The time of an attempt is measured by the child around its command. It includes nothing of the queue before the launch.
- Tokens are what the command reports. A provider that reports nothing is unknown, and no price is inferred.
- The hold at the limit ends by a recorded extension of the allowance that ran out (calls, time or tokens; at most twice the opening allowance) or, for tokens, by a report that lowers what is charged. A hold for an unknown outcome ends by `task reconcile`; a hold for an approval by the approval.
- These controls run where the worker uses them. Nothing stops a worker from running a command outside `task ask`.

### Tests of the task controls

```sh
bun test test/unit/adw-task-controls.test.ts   # 18 scenarios with harmless real processes
```

Denial with zero launches, a broad read after its search, an approval bound to its gap, eight workers asking at once for three calls, a retry of a settled request, two kinds of recovery, the limit and a bounded extension (tokens too, and the holds an extension does not end), the warning at 80 per cent, shadow with no record and no launch, unknown and reported usage, amounts that are refused, an estimate of zero tokens, a malformed receipt, a ledger that cannot stand, and the block above run as it is written.

## The builder stage (RFC-056 phase 2, checkpoint 3) — opt-in

`glm` is a bounded job of a model, run as the command of a `delegate` request of the task controls. The reservation, the launch, the receipt and the settlement are those of the controls; the stage decides which model answers, with which tools, whether the answer stands, and what was used. It is opt-in: nothing else calls it.

```sh
B=adws/engine/bundle/adw-gate.js; A=agents
bun $B task open   --id t2 --agents-dir $A --calls 1 --time-ms 1500000 --tokens 400000 --by coordinator
# The decision only: no record, no launch.
bun $B task shadow --id t2 --agents-dir $A --request b1 --kind delegate --question "the row takes its date from UTC" \
     --reason "one file; the tests run outside the model" --scope "test/unit/buffer-default-directory.test.ts" \
     --expect "the row takes the date the command takes" --stop "when the one row is changed, or the deadline" \
     --estimate-ms 1200000 --estimate-tokens 300000 --role build --provider glm --model glm-5.4 \
     -- bun $B glm --prompt job/prompt.md --out job/b1 --model glm-5.4 --cwd .
# The job. Give the stage the same model as the task: the ledger refuses a receipt of another model.
bun $B task ask    --id t2 --agents-dir $A --request b1 --kind delegate --question "the row takes its date from UTC" \
     --reason "one file; the tests run outside the model" --scope "test/unit/buffer-default-directory.test.ts" \
     --expect "the row takes the date the command takes" --stop "when the one row is changed, or the deadline" \
     --estimate-ms 1200000 --estimate-tokens 300000 --role build --provider glm --model glm-5.4 \
     -- bun $B glm --prompt job/prompt.md --out job/b1 --model glm-5.4 --cwd . --deadline-ms 1200000
bun $B task status --id t2 --agents-dir $A
```

| Option of `glm` | What |
|---|---|
| `--prompt <file>` | The prompt, given to the CLI on its input. It is never an argument, and never a record. |
| `--out <folder>` | Where the job's files go, for the owner alone: `job.json` (counts and verdicts), `stdout.json` (the CLI's answer), `stderr.log`. A folder that is **not there yet**: the stage makes it. A folder that is there already is refused before anything starts: nothing of an old job is overwritten, and no permission of a folder you gave is changed. Put it outside the repository, or in a folder git ignores. |
| `--model <name>` | The model. Not given: the `model` of the settings of the CLI (`~/.claude/settings.json`, or `--settings <file>`). It is compared with the model the task reserved. |
| `--cwd <folder>` | Where the model reads and edits. The folder of this process when not given. |
| `--deadline-ms <n>` | A bound on the job (15 minutes by default; 0 for none). |
| `--max-budget-milli-usd <n>` | The most to spend, as the CLI counts it. |
| `--provider <file>` | `claude` (the CLI on the path), or one executable file that stands in for it (the tests). Never a command line. |
| `--review` | The role `review`: the tools `Read`, `Grep`, `Glob`, with `Edit` refused by name. |

**What is pinned, and is not an option.** The CLI runs in print mode and answers with one JSON object; no session is kept; no skill; no server of tools; and four tools: `Read`, `Grep`, `Glob`, `Edit`. There is no shell, no file made, no task or agent tool. A job reads and edits; it does not run, and no tool of it can start another model. There is no argument that adds to what the CLI is asked: the tests refuse `--allow`, `--claude-arg` and a provider given as a command line.

**What stands.** The answer is a result, the CLI does not flag an error, the job ended as `success`, and the CLI names the reserved model and no other. Anything else fails the request: an answer that cannot be read (exit 2), an error or a job out of turns (1), another model (3), a command that cannot be found (127), ran past its deadline (124) or was signalled (129). A request asked for again settles nothing new: a settled request is reported as it ended, and an open one is waited for or reconciled.

**What is recorded, once.** The usage is read from the answer that decided the verdict: tokens (input, with cache creation and cache read counted as input; output; the cached among them), the turns and the time. In the ledger of the task the attempt carries its role, its provider, its model, the time it took and its exit code.

- The model of the usage is the model the CLI named. The ledger refuses a receipt that names a model that was not reserved: the reservation stays open and the task is held for a reconciliation.
- Missing counts are unknown. A job that reports nothing keeps its reservation charged.
- **The dollars the CLI reports are not credits.** They are what the price table of the CLI estimates, for a model a gateway may serve at another price. They are kept apart, in `job.json` (`estimatedMilliUsd`, `estimateNote`; null when the CLI names no price, or a price of 0), and are never written to a receipt or summed into the credits of the task. The provider reports no credits here, so in the ledger they stay unknown: `creditsKnown` is null for a group of such attempts alone, and `creditsUnknown` counts each. In a group shared with attempts that do report credits (a report given by hand, a receipt of another command), only those are summed, and `creditSources` names them.
- Nothing retries a paid call. A failed job is a failed attempt, charged; a second one is a second request, by a decision.

**What stays private.** The prompt, the answer and the raw output are never in the ledger. They are in the folder of the job, for the owner alone: the folder is made so (0700) and the two files of the command's output are opened so, fresh and exclusive (0600), before the command starts. Nothing of the raw output is readable by another user while the command runs or after its deadline ends it. `job.json` holds counts: the length of the prompt and of the answer, never their text.

**Limits.**

- The identity of the model is confirmed as far as the CLI reports it. Which model the gateway served is not observable here.
- A deadline ends the command; with no shell the command starts nothing that could outlive it.
- The CLI of this machine (2.1.329) has no flag for a number of turns: the job is bounded by its deadline and, when given, its budget. A budget is what the CLI counts: for a model its table has no price for, the CLI counts nothing and the budget never ends the job. The deadline is the bound that holds.
- A job that used a tool this stage does not give (a shell command, a nested model) cannot: but what the CLI's own tools do inside the CLI is not observed here, only their counts.

Tests: `sh adws/engine/test.sh` (the decisions of the stage on answers written in the tests) and `bun test test/unit/adw-glm-builder.test.ts` (14 cases: the example above as it is written, and scenarios through the dispatch of the task controls with a fake provider: no model is called).

## A job of a model, and where it goes (RFC-056, checkpoint 3b) — opt-in

`task job` dispatches a job of a model through the controls above: the reservation, the launch, the receipt and the settlement are those of `task ask`. What it adds is decided **before** the reservation, so that the ledger names the real provider and the model and keeps the reason in the note of the reservation. Two routes:

| Route | Where the job goes |
|---|---|
| `codex-first` | Codex while its plan has capacity. When a window of its included quota reads **100 per cent used**, the job goes to GLM. Nothing is spent over the included quota: a purchased balance is not looked at to let a job stay. |
| `glm-auto` | GLM from the start. No quota is read. |

**The model of GLM in an automatic route** is by the clock of Shanghai (UTC+8), never by the zone of the machine: `glm-5.3-flash` Monday to Friday from **14:00 inclusive to 18:00 exclusive** (the peak hours of the plan), `glm-5.4` otherwise, weekends included. See [the Z.ai plan](https://docs.z.ai/devpack/overview); what this saves on the plan is not known here. It is decided for each new job, at the moment the job is dispatched, after the quota was read. An explicit job (`task ask --provider glm --model …`) is not touched.

```sh
B=adws/engine/bundle/adw-gate.js; A=agents
bun $B task open --id t3 --agents-dir $A --calls 3 --time-ms 3600000 --tokens 900000 --by coordinator
# The decision only. A codex-first shadow reads the quota and the configuration (no model is
# called); nothing is written and nothing is started.
bun $B task job --id t3 --agents-dir $A --request j1 --route codex-first --role build --shadow \
     --question "who reads the ledger of a task" --reason "the fix is one file; the tests run outside the model" \
     --scope "adws/engine/src/ADW/Task" --expect "the one row that fails is changed" --stop "when the row is changed, or the deadline" \
     --estimate-ms 1200000 --estimate-tokens 300000 --prompt job/prompt.md --out job/j1 --cwd .
# The job: Codex while its plan has capacity, GLM when a window reads 100 per cent used.
bun $B task job --id t3 --agents-dir $A --request j1 --route codex-first --role build \
     --question "who reads the ledger of a task" --reason "the fix is one file; the tests run outside the model" \
     --scope "adws/engine/src/ADW/Task" --expect "the one row that fails is changed" --stop "when the row is changed, or the deadline" \
     --estimate-ms 1200000 --estimate-tokens 300000 --prompt job/prompt.md --out job/j1 --cwd . --deadline-ms 1200000
# A job that goes to GLM from the start: the model by the clock. A review reads only.
bun $B task job --id t3 --agents-dir $A --request j2 --route glm-auto --role review \
     --question "what the diff of j1 leaves unsaid" --reason "a review by another reader than the one who wrote it" \
     --scope "adws/engine/src/ADW/Task" --expect "a list of what is wrong, with the row of each" --stop "when the diff is read" \
     --estimate-ms 600000 --estimate-tokens 200000 --prompt job/review.md --out job/j2 --cwd . --deadline-ms 600000
bun $B task status --id t3 --agents-dir $A
```

Besides the five flags of a delegation and the budget (`task ask`), `task job` takes:

| Flag | What |
|---|---|
| `--route <codex-first\|glm-auto>` | Where the job goes. Any other value is refused. |
| `--role <build\|review>` | The role, and with it what the job may do (below). Any other role is refused: a job supports no other. |
| `--prompt <file>` | The prompt, given to the model's CLI on its input. Never an argument, never a record. |
| `--out <folder>` | A folder that is **not there yet**, for the owner alone: the files of the job (`job.json` with counts and verdicts; the raw output; for Codex also `answer.md`). A folder that is there already is refused. |
| `--cwd <folder>` | Where the model reads and edits. |
| `--deadline-ms <n>` | A bound on the job (15 minutes by default). |
| `--quota-deadline-ms <n>` | How long to wait for the Codex app server to answer (20 seconds by default). |
| `--codex <file>`, `--glm <file>` | The executables that are Codex and the Claude CLI (`codex`, `claude` by default; one file each, never a command line). |
| `--now-ms <n>` | The moment of the decision, in milliseconds since the epoch. Not given: the clock of the machine, read when the decision is made. |
| `--shadow` | The decision only: nothing is written and nothing is started. |

**What a job may do.** The permissions of the two providers are the same or tighter when a job switches from Codex to GLM:

| Role | Codex | GLM |
|---|---|---|
| `build` | `workspace-write` sandbox: reads, edits in the folder of the job, and shell commands inside the sandbox, with no network and no other writable root | tools `Read`, `Edit`, `Grep`, `Glob`: no shell |
| `review` | `read-only` sandbox: reads and read-only shell commands; edits nothing | tools `Read`, `Grep`, `Glob`: no shell, and `Edit` refused by name |

On Codex the sandbox is always passed on the command line (the configuration of the user may say `danger-full-access`), no approval is ever asked, and **`~/.codex/config.toml` is not loaded**: no hook, tool server or plugin of it runs in a job. The one thing taken from it is the model, which `task job` reads before the reservation (by `config/read`) and gives to the job by name: no script names a model.

**The quota of Codex** is read from the local app server (`account/rateLimits/read`; `rateLimitsByLimitId.codex` when the server gives it, `rateLimits` otherwise), fresh for each new job:

- It makes a job leave Codex only when a window of the plan reads 100 per cent used **and** its reset time is still ahead. `--shadow` with `codex-first` reads it too.
- A reading that is stale (its window reset before now), invalid or missing is **refused**: the job goes nowhere, under no provider, and the reason is said. A low balance, a window near its limit, a login problem, an error of the app server or of a model, a reply that does not come in time: none is a confirmed exhaustion. The server saying that ordinary usage is not allowed, without a window at 100 per cent, is refused the same way.
- After a reset the next new job reads capacity again and goes back to Codex. Nothing is retried by itself: a job that reaches a limit in the middle fails as it is (the work it did stays where it is), and the next job is a new request, by a decision.

**A request the ledger knows is never selected again.** The identity of a job is its request id, and its budget is what it was reserved as: asked again when the quota or the clock has changed, it is reported from the ledger (`is in the ledger already (open|settled, provider/model)`), and nothing is launched. Out of the shadow the controls then wait for it, or hold it for a reconciliation, as for any request. In the shadow it is only reported: nothing settles, nothing is written, nothing is launched. A second job is a second request, with another question (a question assigned before is a duplicate assignment).

**What is kept.** The note of the reservation says where the job went and why: the route, the model, the moment (UTC and Shanghai), and for `codex-first` the quota as read (each window, its reset) or the window that was used up. The ledger holds no credential and no account identifier; the quota and the configuration are read, never written. The usage is settled as for any request: tokens once, with the model the run named; credits unknown for both providers.

**Limits.**

- The events of `codex exec` do not name the model on every version. When they do, another model than the reserved one is not a success (the ledger refuses its usage and the task is held); when they do not, the identity rests on the command line (`-m`), and `job.json` says so.
- The command line of Codex is checked against the help of the installed CLI (0.163.0-alpha.9) and its feature list; no Codex job was run for this checkpoint, so the shape of its events is taken from the documented one and from a stand-in.
- A `build` on Codex has shell inside its sandbox; the GLM builder has none. That is the one permission the switch narrows rather than keeps.
- The model a gateway or an account served behind a name is not observable here.

Tests: `sh adws/engine/test.sh` (the reading of the quota in every case that can be told apart, the clock at its boundaries, the command line of Codex, whether a turn stands) and `bun test test/unit/adw-auto-route.test.ts` (16 cases through the dispatch of the task controls with a stand-in for Codex and a stand-in for GLM: no model is called).

## Workspaces and runs (RFC-056, checkpoint 4) — opt-in

`ws` and `run` give a workspace and each of its runs an identity and a place for their files. Nothing under `adws/*.ts` calls them, and the workspaces of the old layout are read as they always were.

```sh
B=adws/engine/bundle/adw-gate.js; A=agents
bun $B ws new  --agents-dir $A --description "the quota fallback" --repository tmax --issue 412
# → the workspace 0f0e0d0c is created …; the trailer of its commits: ADW-ID: 0f0e0d0c
bun $B ws new  --agents-dir $A --description "the spec the RFC drives" --parent 0f0e0d0c
bun $B ws relate --agents-dir $A --id 0f0e0d0c --artifact docs/specs/SPEC-777-quota.md
bun $B ws relate --agents-dir $A --id 0f0e0d0c --related 11111111
bun $B ws issue --agents-dir $A --id 0f0e0d0c --issue 412
bun $B ws show  --agents-dir $A --id 0f0e0d0c [--json]
bun $B run new  --agents-dir $A --id 0f0e0d0c --description "the first run"
bun $B run show --agents-dir $A --id 0f0e0d0c [--run <run>] [--json]
```

**The id of a workspace and of a run** is eight lowercase hex characters: four cryptographically random bytes, with no slug in it. It is taken by making its folder, an exclusive create: a name that is taken, for any reason (a folder, a file, a workspace of the old layout), is a collision and another is tried, sixteen times at most. Then the command is refused and nothing is made.

| File | What it holds |
|---|---|
| `agents/<workspace>/workspace.json` | `id`, `createdAt` (UTC) and `createdAtMs`, `description`, `repository`, `issues`. |
| `agents/<workspace>/relationships.json` | `parents`, `children`, `related` (other workspaces) and `artifacts` (documents of the repository: `path`, `kind`, `origin`, `registeredAt`). |
| `agents/<workspace>/runs/<run>/run.json` | `id`, `workspace`, `createdAt` and `createdAtMs`, `sequence`, `description`. |
| `agents/<workspace>/runs/<run>/p2-task/` | The task of that run, as under a workspace of the old layout: `ledger/` (the records), `receipts/` (a receipt, a log, a usage file and a pid file by request). |
| `agents/<workspace>/runs/<run>/stages/<stage>/attempt-001/` | One attempt of one stage, never overwritten: `attempt.json` (its number, the request it was taken for, when). A job of a model keeps its private files under it, in `private/` (`job.json`, the raw output, and for Codex `answer.md`), each for its owner alone. |

- **A run starts fresh.** To resume is to work again in the same run: its ledger, its reservations, its identity and its usage are kept. The next run is a new one.
- **The latest run is taken by the time recorded in its files**, never by the sort of its id. `--run <run>` names another.
- **A link is said once, on both sides.** A parent drives a child; a cycle is refused. A related link needs `workspace.json` on both sides (a workspace of the old layout can be a parent, and nothing is written into it).
- **The workspaces of the old layout keep their files** at the root of their folder (`agents/<id>/p2-task/…`), as before. The id of one is ten characters of Crockford's alphabet, uppercase (`01JZX8DRT2`), as `adws/adws-modules/workspace.ts` knows it; such a workspace can be the parent of a new one, and nothing is written into it.
- **Refused, visibly:** an id with a slash or `..` in it; an id from the source that is not eight lowercase hex characters (the source is random; a test can replace it only with `ADW_TEST_HOOKS=1`, and what it hands out is checked before any path is made of it); a folder shaped like a workspace with no `workspace.json` (ambiguous); a `workspace.json` or a `run.json` that names another id than its folder; a file that cannot be read (the reason names the file); a document path that is absolute, has `..` or `.` in it, or is not Markdown; a run that is not of the workspace.

### The task controls in a run

Every `task` command takes the workspace, and the run:

```sh
B=adws/engine/bundle/adw-gate.js; A=agents; W=0f0e0d0c
bun $B task open   --id $W --run aaaaaaaa --agents-dir $A --calls 4 --time-ms 3600000 --tokens 900000 --by coordinator
bun $B task job    --id $W --agents-dir $A --request j1 --route codex-first --role build … --prompt job/prompt.md --cwd .   # no --run: the latest
bun $B task status --id $W --agents-dir $A
bun $B run show    --id $W --run aaaaaaaa --agents-dir $A [--json]
```

- **Where the task is.** A workspace of the new layout keeps the task of each run under `agents/<workspace>/runs/<run>/p2-task/`; `--run` names one, and without it the latest is taken. A workspace of the new layout with no run is refused (`run new`). A task of the old layout (any other id, under any name) keeps its files and its records exactly as before.
- **Opening a run that was opened already is a resume.** The ledger, the reservations, the identity and the usage of the run are kept, and one record (`resumed`) says so. The next run (`run new`) starts with an empty ledger.
- **Every execution belongs to a stage and to an attempt of that stage.** The stage is `--stage`, or the role of a job (`build`, `review`), or the kind of another request (`search`, `read`, …). The attempt is taken by making `stages/<stage>/attempt-NNN/` (an exclusive create) **before** the reservation, and its number is on the reservation and on its settlement; the next attempt of a stage takes the next number and nothing is overwritten. An attempt that was taken for a request which was then denied or held is given back. In a shadow nothing is taken.
- **A job of a model needs no `--out` in a run:** its private folder is `stages/<stage>/attempt-NNN/private/`. The prompt, the answer and the raw output stay there, for their owner alone.

**What is stored, and what is computed.** Nothing below is written twice, and nothing is counted twice.

| Fact | Where it lives |
|---|---|
| The workspace (id, when made, why, repository, issues) | `workspace.json` — stored |
| Its documents and the workspaces linked to it | `relationships.json` — stored |
| A run (id, when made, its number) | `runs/<run>/run.json` — stored |
| Every decision and every settlement, with workspace, run, stage and attempt | the records of `runs/<run>/p2-task/ledger/` — stored, one record a file, never rewritten |
| The identity of an attempt (number, request, when) | `stages/<stage>/attempt-NNN/attempt.json` — stored; all that the attempt did is in the ledger |
| What a provider reported | `p2-task/receipts/<request>.json` and `.usage.json` — stored |
| The counts of a job of a model (`job.json`) | `stages/<stage>/attempt-NNN/private/job.json` — stored, private |
| **The journal** | **computed**: `run show` prints the records of the ledger in their order; there is no journal file |
| **The usage rollup** | **computed**: the settled records folded once by attempt, by the fold of `task status`; there is no usage file per run |
| **The cost aggregation** | **computed**: the credits that were reported, summed once with their source, and what the CLIs estimated in dollars kept apart |
| **The summary** | **computed**: `run show` (and `--json`) reads the run, the ledger, the folders of the stages and the `job.json` of each job, and says what is there; `job.json` is read to check that its model and its tokens are those of the ledger |

`run show` is the human summary and the machine report of one run: the journal, the attempts by stage, the usage, the cost and the private record of each job of a model (counts only). `ws show` is the summary of a workspace.

**Commits.** End the message of a commit made for a workspace with a trailer naming it: `ADW-ID: <workspace id>` (as `ADW-ID: 0f0e0d0c`). The commands print the trailer of the workspace they make.

### Documents of the repository

An RFC, an ADR, a spec (`SPEC`), a `BUG` and a `CHORE` carry, in the YAML at its head, the workflow that made it. The mark is two keys:

```yaml
---
adw_id: 0f0e0d0c          # the ORIGIN: the workspace that made the document. Never reassigned.
related_adws:             # the other workspaces that have to do with it
  - 01JZX8DRT2            #   (the parents of the one that made it; a workspace that registered it later)
---
```

**By a job of the workflow.** Before a **build** of a model in a run starts, every path under `docs/` of its folder that git knows or sees is taken down (`git ls-files`, and the ones it does not track yet). When the build ends well, the RFC, ADR, spec, BUG and CHORE documents under `docs/` that were **not there before** are stamped with the workspace: one the job left untracked, and one it staged alike. Each becomes an artifact of the workspace (`relationships.json`), and the job says so: `stamped docs/specs/SPEC-9000-quota.md (spec)`. A file that was there before is never claimed, changed or not, tracked or not. A **review** never stamps, a **shadow** never launches (so nothing is made), a job that failed stamps nothing, and `--no-stamp` turns it off. The folder of the job has to be a repository git reads; if it is not, the job says so and stamps nothing.

**Outside the runner**, a document is registered by hand:

```sh
B=adws/engine/bundle/adw-gate.js; A=agents
bun $B ws stamp --agents-dir $A --id 0f0e0d0c --path docs/specs/SPEC-777-quota.md --repo . [--issue 412]
bun $B ws show  --agents-dir $A --id 0f0e0d0c        # its documents, with which made them
```

**What the stamp does, and never does.**

- `adw_id` is written when the document has none. When it has one, that line is never rewritten: a document made by another workspace keeps that origin, and this workspace goes among its `related_adws`. The workspace is still recorded as having to do with the document (an artifact that is not its own).
- `related_adws` gets the parents of the workspace (an RFC that drives a spec in another ADW: the spec carries the RFC). A list that is there is only added to, in the form it is written (`[a, b]` on one line, or lines of `- a` under the key, in their indentation).
- To stamp again is to change nothing (the file is not written): what the stamp writes registers again.
- Nothing else of the document changes: not its number, its filename, any other line of its YAML, its goal or its text, nor the ends of its lines (a document with CRLF keeps them). A quoted value stays quoted; a numeric value stays as written. An id that YAML would read as a number is written quoted (`"12345678"`, `"1234e567"`).
- **Refused, with the file left as it is:** YAML at the head that is never closed; `adw_id` or `related_adws` said more than once; an `adw_id` with no value, or one that is not the id of a workspace; `related_adws` that is not a list, a list on one line that is never closed, or one naming something that is not the id of a workspace; a path that is absolute, has `..` or `.` in it, is not Markdown, is not there, or is a link leading out of the repository.
- **Never touched:** a document that was there before the job, tracked or not (a historical one, somebody's untracked draft, or one the job itself edited); anything under `docs/` that is not one of the five kinds; anything outside `docs/` (register it by hand); the files of a task of the old layout (a job there never stamps: its id is not a workspace of the new layout).

**Commits.** End the message of a commit made for a workspace with `ADW-ID: <workspace id>`, the id of its `adw_id`.

**Limits.**

- The YAML at the head is read for what the stamp needs: keys at the first column and lists of scalars. A list under `related_adws` with more than scalars in it is added to only after its last plain item; anything else in the YAML is left as it is, unread.
- A document made outside `docs/`, or one whose name does not start with one of the five words, is stamped by hand only.
- A document renamed after it was stamped keeps its `adw_id`; register its new path by hand (`ws stamp` says `already marked` and records the path).
- `--issue` keeps a known issue on the workspace; a document itself carries no issue list from the stamp.

## The ledger of agents (RFC-036; RFC-056, checkpoint 5) — opt-in

A workspace of the new layout keeps a second record, **committed**: `agents/ledger/` (or `--ledger-dir`), in the convention of [agents/ledger/README.md](../../agents/ledger/README.md). One append-only JSONL file by run (`adw-<workspace>-<run>.jsonl`) and one by workspace (`adw-<workspace>.jsonl`). Every line stands the canonical validator (`scripts/ledger-schema.ts`), and `scripts/ledger-report.ts` reads the files.

```sh
B=adws/engine/bundle/adw-gate.js; A=agents; W=0f0e0d0c
bun $B task open --id $W --run aaaaaaaa --agents-dir $A --calls 12 --time-ms 3600000 --tokens 900000 --by coordinator
# … then the commands of the task, each with --id $W --run aaaaaaaa: every transition is written as it happens.
bun $B ledger sync  --id $W --run aaaaaaaa --agents-dir $A     # what a missed transition left out: nothing, twice
bun $B ledger link  --id $W --run aaaaaaaa --sha 0123456789abcdef0123456789abcdef01234567 --repo . --agents-dir $A
bun $B ledger end   --id $W --run aaaaaaaa --by coordinator --agents-dir $A
bun $B ledger show    --adw $W --run aaaaaaaa          # --json gives the lines of the files, as an array
bun $B ledger search  --issue 412 --agents-dir $A      # --json alike; --commit takes a prefix of the id
```

| Command | What it does |
|---|---|
| `task open`, `task ask`, `task job`, `task reconcile`, `task report`, `task outcome`, `task extend`, `task approve` | Write what changed in the run, at the end of the command, under the lock of the workspace. Only in a run of the new layout: a task of the old layout never writes there. |
| `ledger sync --id <workspace> [--run <run>]` | Writes every record of the run's ledger (of every run, without `--run`) that is not in its file, and the links of the workspace when no record holds them. So a changed link (a parent, a child, an issue, a document) is recorded with no new record of a run, and what a command could not write (`--no-ledger`, a lock that was held) is written then. |
| `ledger link --id <workspace> --run <run> --sha <commit> [--repo <folder>]` | Links a commit to a run: a full 40-character id, checked against git to be a commit (`--repo`, the current folder by default). Nothing of its message is copied. A commit linked already writes nothing. |
| `ledger end --id <workspace> --run <run> --by <who>` | Ends a run: a record of its own ledger says so, and from then on the task controls write nothing more in it and dispatch nothing in it (a new run starts with `run new`). Refused: a run that was ended already; a run with a reservation still open. |
| `ledger show --adw <workspace> [--run <run>] [--json]` | The records of a workspace, or of one of its runs. |
| `ledger search [--adw <id>] [--run <run>] [--issue <number>] [--doc <path>] [--commit <sha>] [--result <result>] [--json]` | The records that match every criterion given. `--issue` takes `412` or `#412`; `--commit` takes a prefix of the id (seven characters or more). |

`show` and `search` only read: they work from the committed files alone, after the workspace's own folder is gone. Nothing found exits 1: a sentence for a reader, `[]` for `--json`. A refused command exits 2.

**What is written, and when.**

| Transition in the run | Event in the ledger of agents |
|---|---|
| The run was opened | `run-start` (the workspace and the run by their ids; no description) |
| A reservation | `unit-start` (the stage and the attempt; who was asked; the route and its outcome by name) |
| A settlement, a usage given by hand | `telemetry` (what was reported; `null` for what nobody measures) |
| A hold, a denial | `escalation` (`blocked`, and the rule by name) |
| The links of the workspace changed | `workspace-links`, in the workspace's file (parents, children, related, issue numbers, documents) |
| A commit was linked | `commit-link` (its id only) |
| The run was ended | `run-end` |

- **Nothing is estimated.** `in-tokens`, `out-tokens`, `active-minutes` and `ctx-remaining-pct` are `null`: the receipt has the tokens together (the total is in `adw.tokens`), and the context of a model is not read. A number nobody reported is `null`.
- **A unit is accepted only by an outcome recorded as used** (`task outcome --used used`). An exit code of 0 is recorded as `exit-0`, never as accepted. **At the end of a run a unit is blocked only when the task controls held or denied it** (since 2026-12-13): a check that ended well and a job whose outcome nobody recorded are `units-unclassified`, never `units-blocked`. In a record written before, `units-blocked` counted every unit without an outcome recorded as used, successful checks included (the pilot `e2aea41e` says 2 with no hold in its ledger): read it as "without a recorded used outcome". Records that stand are not rewritten. The totals of the end of a run are what every reservation used; where nobody reported, they are `null`.
- **No `landing` is written.** A landing carries pasted test output, which this runner does not have. Append it by the protocol when a unit lands, with the output the runner printed.
- **No free text is copied**: no description, question, sentence of a route, reason of a hold, subject of a commit; no prompt, answer, command output, path of a machine or credential. A stage and a role pass a list of names; an issue that is not a number is not copied.
- **A record is written once.** Its key is the number of the record of the run's ledger it mirrors; a repeated `sync`, a resume, a second `link` or a second `end` append nothing. Past lines are never changed.
- **One writer at a time** holds the lock of the ledgers of a workspace (`agents/<workspace>/ledger.lock`, which git ignores, with the pid of its writer). While the writer lives, the next one waits up to two seconds and is then refused, the holder named. A writer that died is taken over.
- **Refused, visibly, with the file left as it is:** a line of a ledger file that is not a record of the convention (the file and the line are named; `show` and `search` refuse the whole folder); a record of the run whose content cannot be read; a commit that is not in the repository; the end of a run that has an open reservation or was ended already.

**Commands that never write there:** `status`, `shadow`, a shadow of a job, `show` and `search`. `--no-ledger` holds the writing of one command back (the next command that writes, or a sync, takes every record of the run, these included). `--ledger-dir <folder>` puts the files elsewhere.

**Limits.**

- The committed ledger mirrors the records of the run and nothing else: a resume, a warning, an extension, an approval and the outcome of a delegation are in the run's own ledger (`run show`) and not in the committed one; the outcome is counted at the end of the run.
- The end of a run is written in two steps: the record in the run's ledger, then the copy in the ledger of agents. If the second did not happen (the lock was held), the run is ended and `ledger end` says so: `ledger sync` takes the record.
- The lock is by workspace, on one machine.
- `scripts/ledger-report.ts` is for the file of a run. Given the file of a workspace, which has no `run-start`, it says that the window is undefined: that file holds links, not a run. It attributes commits by the `Agent-Run:` trailer of their message, whose value is the stem of the file of the run (`adw-<workspace>-<run>`); `commit-link` is the explicit record of one commit.
- The commands stage and commit nothing ([how to keep the history in git](../../agents/ledger/README.md)).

## Workflows of typed steps — `flow` (RFC-056, checkpoint 6) — opt-in

A **recipe** is an ordered list of typed steps. A step is a **job of a model** (its role, and what it asks) or a **check**: a command of the operator, run by the task controls with a real receipt. A run takes one recipe and works it step by step, in a **worktree of its own**. Nothing under `adws/*.ts` calls it.

```sh
B=adws/engine/bundle/adw-gate.js; A=agents; W=0f0e0d0c
bun $B flow recipes
bun $B flow preview --recipe bugfix --input "the count is one short" --check-verify "bun test test/unit/count.test.ts"
bun $B flow start   --recipe bugfix --input "the count is one short" --issue 402 --repo . --agents-dir $A \
                    --route glm-auto --check-verify "bun test test/unit/count.test.ts" \
                    --calls 12 --time-ms 3600000 --tokens 900000 --by coordinator
bun $B flow status  --id $W --agents-dir $A
bun $B flow preview --id $W --agents-dir $A --shadow
bun $B flow resume  --id $W --agents-dir $A --retry
```

| Command | What it does |
|---|---|
| `flow recipes` | The eight recipes and their steps: `research` (an answer), `rfc` (research, the RFC, a check), `planning` (a specification, a review: it ends at *planned*), `implement` (build on a specification, a check, a review), `bugfix` (research, fix, a check, a review), `patch`, `docs`, `delivery` (research to review). |
| `flow preview [--recipe <name>] …` | The recipe as it would run, with the command of each check or that it lacks one. Nothing is read of a repository and nothing is written. What a start refuses, it refuses: an unknown recipe, an issue that is not a number, a command for a check the recipe has not, no `--input`. |
| `flow preview --id <workspace> [--run <run>] --shadow` | On a run: what would be decided for each step that did not end well, through the shadow paths of the task controls, as its record stands. Nothing is written and nothing is started. `--id` with `--recipe` is refused: a preview is of a recipe or of a run, never of both. |
| `flow start …` | Makes the workspace (unless `--id` is given) and a run (unless `--run` is given), a worktree for the run, opens the task of the run with the allowances given (`--calls`, `--time-ms`, `--tokens`; a run that has them keeps them), and works the steps. Everything is checked before anything is made. A new run beside a BLOCKED one — or beside one whose loop FAILED its final checks — is refused unless `--fresh` is given (below). |
| `flow resume --id <workspace> [--run <run>] [--retry] [--check-alone "<command>"]` | Goes on where the run stands. `--retry` lets a step that failed be tried once more, opens a BLOCKED loop again in place, and after final checks that failed RE-JUDGES each failure that main has not alone first — then, if one stayed red, opens ONE correction more ("The engine recovers from its own failures", (c), (f) and (g), below). `--check-alone` at a resume is for a run started without it. |
| `flow status --id <workspace> [--run <run>] [--json]` | Read only: the recipe, the base, the worktree as recorded, each step with its state, its tries, its request, its exit code, its usage and whether the outcome of its job was recorded. An attempt that is not settled says `exit pending`, its tokens `reserved` and `cost pending` — never `exit 0` and `cost 0.0`, which read as a job that ended well for nothing; in the JSON its `exitCode` and `credits` are null (as an unknown count is) and `open` is true. |
| `flow limits [--agents-dir <folder>] [--ledger-dir <folder>] [--json]` | Read only: what the jobs of a model used, by stage, in the committed ledgers, and the limit that comes from it (the most × 1.5, rounded up to a thousand). Without `--max-tokens`, a start or a resume gives each job the limit of its stage ("The engine recovers from its own failures", below). |

**The worktree of a run.** A run never works in the folder of whoever started it, and two runs never share one. `flow start` reads the base (`--base <rev>`, HEAD by default) from the source checkout (`--repo`, this folder by default: it is **read, never written**), and adds a worktree at a path decided by the runner and never given: a sibling of the source, `<source>.adw-<run>`, on a branch of its own, `adw/<workspace>-<run>`, at the base. The source keeps its commit, its status and its files; what it does not commit is not in the worktree. On every `resume` the worktree is read again and checked against `worktree.json` of the run, and the run is **refused** when: the source or the worktree is not there any more; either is not at the path recorded (a link took its place, or it was moved); the worktree is not registered in that source (removed, pruned, made by hand, or on another branch); it is detached; it is not on the commit it started from (rebased or reset); or its two records disagree.

**A source that is itself a worktree.** A branch checked out beside its repository (as a branch of development is) is a source like any other: the worktree of the run is registered in that repository, and on a resume the two are checked by the directory Git names for their objects (`--git-common-dir` of each), not by a path built here. The source must be the **root** of a checkout: a folder inside one is refused at the start.

**What a worktree shares, said as it is.** A worktree is not a clone: it shares the **object database, the references, and the configuration** of its source, hooks and remotes included. The branch of the run is a reference of the source repository (`git branch` there lists it), and nothing prevents a push from the source. The boundary around a job of a model is the one of its **provider**, and this runner adds none: a build of Codex runs in the sandbox Codex is given (`workspace-write`), a review of Codex read-only; a job of GLM is given read, edit and search for a build, read and search for a review, and no shell — which is a restriction the CLI of the provider is asked to keep, not one this runner enforces. A check runs with the permissions of the operator who started the run, in the worktree. Treat the result of a run as work to review, not as work that was kept in.

**A step.** Every step is one request of the ledger of the run (the task controls of checkpoint 4): a job goes through `task job` (the route is decided before the reservation, a build stamps the documents it makes, its private files are under the attempt of the step, outside the worktree), and a check is a controlled command with a receipt. Its id is `<step>.<try>`.

- **Nothing is dispatched twice.** A step that ended well is never run again in the run; a reservation that is open (a crash while the job ran) is looked up on resume, never launched again. The plan is computed from the ledger each time.
- **A try is one call.** A failed step blocks the run; `flow resume --retry` tries it once more under the next try; after **three tries** in a run the run stays blocked and a new run is a decision.
- **The allowances are those of the task**: at a limit the run is **held** (exit 6) and nothing is launched; a recorded extension lets it go on.
- **What came before is passed on in the prompt itself.** The prompt of a step carries the request, the specification and the issues, and **the text of the answer** of each step of a model that ended well (its first 20,000 characters; the whole is kept with the run). A job reads its prompt where it may read nothing else: a job of GLM reads inside its worktree, and the answers are beside the run. The answer of a job of GLM (the last result its CLI printed) is kept as `answer.md` beside its private files, where a job of Codex keeps its.
- **No step is asked to commit.** A build of GLM has no shell. The changes of a build stay in the worktree, uncommitted; the commit, with the trailer `ADW-ID: <workspace>`, is the operator's. Whether the result of a job was used is not said by an exit code: `task outcome … --used used|unused` records it.
- **The executables and the route are the run's.** `--route`, `--codex` and `--glm` are written into `flow.json`; a resume uses them, and a flag on the resume replaces one on purpose. `--codex` and `--glm` are names of the PATH or absolute paths (a job runs in the worktree: a relative path would not be found there).

| File of the run (`agents/<workspace>/runs/<run>/`) | What it holds |
|---|---|
| `flow.json` | Written once at the start: the recipe, the request, the specification, the issue numbers, the commands of the checks, the base, the route, the executables, who started it. |
| `worktree.json` | Written once at the start: the source, the base, the path and the branch of the worktree. |
| `flow/<step>.<try>.prompt.md` | The prompt of each try of a job. All three are private from their creation (0600). |
| `p2-task/ledger/`, `stages/`, `receipts/` | Those of the task controls. **The plan is computed** from the ledger; `flow status` writes nothing. |
| `agents/ledger/adw-<workspace>-<run>.jsonl` | The committed record (checkpoint 5), written after each step. |

**Exit:** 0 the recipe is done, 1 a step failed (the run is blocked), 2 refused, 3 stopped or paused, 4 a step was denied by the task controls, 6 held. The end of a recipe is what the recipe says and no more: `planning` ends at *planned*, the others at *reviewed*; none is graded and none lands.

**The invocation of the pilot (#402, on the automatic route of GLM).** From the root of a checkout of this branch, with the source as it is committed:

```sh
B=adws/engine/bundle/adw-gate.js
bun $B flow preview --recipe bugfix --issue 402 --input "<what is wrong in #402, and what right looks like>" --check-verify "bun test <the test files of the fix>"
bun $B flow start   --recipe bugfix --issue 402 --input "<the same text>" --repo . --route glm-auto \
                    --check-verify "bun test <the test files of the fix>" \
                    --calls 12 --time-ms 3600000 --tokens 900000 --by coordinator
bun $B flow status  --id <workspace printed by the start>            # --json for a reader
bun $B flow resume  --id <workspace> --run <run> --retry             # after a step failed and its cause was fixed
```

The start prints the workspace, the run and the worktree (`<repo>.adw-<run>`). The model is the one the route takes at the moment of each job (`glm-5.3-flash` on weekdays from 14:00 to 18:00 in Shanghai, `glm-5.4` otherwise). The checks given are the operator's commands: there is no shell, the words are the command, and the full suite is not one to give here (it is a heavy run, and the gate of the final checks is the next checkpoint).

**Limits.**

- Without `--graded` no commit is made by the flow, no candidate is pinned, no verdict is read from a review: the review is a job whose answer is kept, and whether it found something is for the operator to read. With it, the [graded loop](#the-graded-loop--graded-rfc-056-§3-and-§4-checkpoint-7--opt-in) applies.
- A worktree is never removed by the runner: it stays with its branch when the run is over (`git worktree remove` and the landing are the operator's).
- The check of a run reserves one token of a token allowance (the control charges every request its estimate; a check reports none).
- A run works in one workspace on one machine. One command at a time works in a run (a lock, released when the command ends: a command that dies leaves it, and the next one takes it over).

## The graded loop — `--graded` (RFC-056 §3 and §4, checkpoint 7) — opt-in

`--graded` on a start turns the check and the review of a recipe into **one step, the loop**: a bounded loop of build, verify, review and correct, driven by typed outcomes and actual receipts. Without `--graded` nothing is graded (the choice of the director of the work: the recipes of the section above as they are). A graded run is **held to criteria** the operator pins at the start (`--criterion "<id>: <the criterion>"`, one or more) and has **final checks** (`--check-final "<command>"`): both are refused at the start when missing.

```sh
B=adws/engine/bundle/adw-gate.js; A=agents; W=0f0e0d0c
bun $B flow preview --graded --recipe patch --input "make the count start at one" \
                    --criterion "C1: the count starts at one" --criterion "C2: no other output changes" \
                    --check-verify "bun test test/unit/count.test.ts" --check-final "bun run typecheck"
bun $B flow start   --graded --recipe patch --input "make the count start at one" --repo . --agents-dir $A --route glm-auto \
                    --criterion "C1: the count starts at one" --criterion "C2: no other output changes" \
                    --check-verify "bun test test/unit/count.test.ts" --check-final "bun run typecheck" \
                    --calls 24 --time-ms 7200000 --tokens 900000 --by coordinator
bun $B flow status  --id $W --agents-dir $A            # says where the loop stands, and what ended it
```

**A round.** The loop is the ledger of the run: every request below is a reservation with a receipt, named by its round.

| In a round | Request | What ends it, and what the rules make of it |
|---|---|---|
| The candidate is pinned | — | The tree of the worktree as it stands: what `git add -A` followed by `git write-tree` gives there, read without touching the index of the worktree (a private index starts as a copy of it). A file that is **tracked although ignored stays** in the tree (from an empty index it was left out: the fault of the pilot), and what is staged is part of it. The candidate is read again before the review and **after the final checks, before VERIFIED**: a worktree that changed under either loses the review or the acceptance (`candidate-changed`), and the checks of a settled final that was never taken are not run again. A candidate equal to the one of the round before does not enter the round: the correction changed nothing (`candidate-unchanged`). |
| The check runs | `verify.<round>` | The exit code of its receipt. Pass: the review. Fail: a correction with what the check printed; the **second** time in a row the coach reads what the checks printed; **the third time**: blocked (`verify-failed-thrice`). |
| The candidate is reviewed | `review.<round>` | A **verdict**, read strictly (below). At 9 or 10: the final checks. Below: the coach. |
| The coach compares | `coach.<round>` | A **plan** that covers every finding of the verdict, by its id, with its defect class, every location of that class and the smallest correction that covers the class. Asked too at the second failure in a row of a check or of a build of the operator, when it reads what they printed ("The engine recovers from its own failures", below). A plan that does not: blocked (`coach-invalid`). |
| The checkout is corrected | `correct.<round>` | The next round, on a new candidate. The correction that OPENS a round after its final checks failed ((f) below) is asked under `correct.<round>.after-final`: it is named by what it follows, so the correction that round needs when its own check fails has a free id (#882). |
| The final checks run | `final.<round>` | **Once by round**, on the candidate that round accepted, under the heavy lock (below). The candidate is read again after they ended: one that changed is `candidate-changed`, never VERIFIED. Pass: **verified**. Fail: **failed** (`final-checks-failed`), and they are not run again in that round: `flow resume … --retry` opens one correction more, and the next round asks them under its own id ((f) under "The engine recovers from its own failures"). A loop opened again asks them under the id of ITS round: the check of the round before is never read for another tree. Recorded in the round that was accepted. |

**What stops the loop, on record.** The same score three rounds in a row below the bar (`grade-stalled`); the cap of rounds without acceptance (`rounds-exhausted`: ten, and one more by each reopening of the loop); a review or a coach whose answer does not stand (`verdict-invalid`, `coach-invalid`); a job of the loop that failed (save one whose limit of tokens in flight ended it: that one is asked again, (e) below); a candidate that changed or did not change; the allowances of the task (a **hold**, exit 6: the command ends at once and is not asked again; a recorded extension lets `flow resume` go on from the journal). A loop that is BLOCKED is **opened again in place** by `flow resume … --retry` ("The engine recovers from its own failures", below); a loop that was verified is not; one that failed its final checks is opened again at ONE CORRECTION ((f) below). The last verdict, the scores and the candidate are in `flow status` and in the journal.

**The verdict** is the final answer of the review, ONE JSON object:

```json
{"verdict":{"score":8,"criteria":[{"id":"C1","met":true,"evidence":"count.c:3: the count starts at one"},{"id":"C2","met":false,"evidence":"count.c:9: the message is new"}],"findings":[{"id":"F1","criterion":"C2","severity":"major","location":"count.c:9","what":"the error message changed","evidence":"count.c:9 reads `bad count`; in the commit the worktree started from it reads `cannot count`"}]}}
```

It stands only when: the score is a whole number from 0 to 10; every criterion pinned has its verdict once and no other id is there; every finding is about one of them, with a severity among `blocking`, `major` and `minor`, a location, an id of its own, and **evidence** (what was read, quoted; or the input and the wrong output observed: a finding without it is refused); and **the score agrees with the rest** — 9 or 10 only with every criterion met and no blocking or major finding (a 9 with a blocking finding is not a 9: it is refused, not adjusted), below 9 only with a finding or a criterion not met. Nothing is inferred from a sentence and no grade is fabricated: an answer that is not a verdict ends the loop, and its text stays with the run for the operator to read.

**The reviewer is told to verify what it reports** (a review of the pilot reported a failure that the lines it cited did not hold): to read the lines again before reporting, to name for a broken behaviour the concrete input and the wrong output observed, and to leave out what it did not verify, what is a guess and matters of taste. That is an instruction, not a check: whether the evidence holds is read by the operator, and the coach and the correction get it word for word. The review of a run that is not graded is told the same.

| File of the run | What it holds |
|---|---|
| `loop.jsonl` | **Append-only**, one event a line: `round` (the candidate), `verify`, `verdict` (the score and the counts, the ids of the findings), `coach`, `corrected`, `final`, `over` (what the driver found: the state, the rule, why). Where the loop stands is **computed** by folding it; an event that the phase does not wait for refuses the journal. |
| `loop-index` | Made and removed each time a candidate is read. |
| the attempts of `review`, `coach`, `correct`, `verify`, `final` | The prompts and the answers of every round, private. |

On a resume each phase looks at the ledger: a request that settled is read into its event, one that is open is looked up (never launched again), one the ledger does not know is launched.

**The committed ledger of agents** (checkpoint 5) is written after **every request of the loop** settles, after every event of the journal, and before a hold ends the command: what a monitor reads there, and what an archive keeps, shows each transition of the loop as it happens. A sync by hand finds nothing to add.

**Locks** (the primitive of the committed ledgers, `ADW.Ledger`: an exclusive file with the pid of its holder; a live holder is waited for two seconds and then refused; a holder that died is taken over):

- **One command at a time works in a run** (`agents/<workspace>/flow-<run>.lock`, held from the first look at the run to the end of the command). Two resumes at once: one works, the other is refused (exit 2) or, if the first ended within the wait, finds the run as the first left it. The journal of the loop is never written twice.
- **One final check at a time on the machine** (RFC-060, S2; #513): the final checks take the lock of the MACHINE, the one every heavy run of every tab takes, through `scripts/heavy-run.ts` — one lock by machine, in `~/.heavy-run`, in order of arrival. It is taken for the pid of the engine BEFORE the reservation of `final.1` and given back when the check settled: a run WAITS its turn in the queue of the machine there (outside the time of the request), and is paused (exit 3, nothing launched) only when the lock could not be taken at all; `flow resume` takes the lock when it can. An engine that dies between the two is a dead holder: the next run takes the lock over. `--heavy-lock-dir <folder>`, or the environment name `TMAX_HEAVY_LOCK_DIR`, names another folder — for the tests: a test never takes the lock of the machine, and under `ADW_TEST_HOOKS=1` a run that names no folder is refused. What the take said is in `<run>/p2-task/heavy-lock.log`.
- **One worktree added at a time to a repository** (a lock in the directory Git keeps for the repository). Two runs started at once from one source made the second `git worktree add` fail (once in about seventy pairs, under load); when git fails, the branch the command had begun to make is removed — only that one: a branch that was there before is never touched.

**The trust boundary, said as it is.** The review is a job of a model that reads the checkout, through the same route as the build: a GLM job may review the work of a GLM job. The loop trusts nothing it says beyond the shape of the verdict and its agreement with itself; whether the verdict is true is not checked here. The check, the final checks and the candidate are facts of the machine (exit codes of receipts, a tree id). The commit is still the operator's: the candidate that was verified is the worktree as it stands, not a commit.

**Limits.**

- The final checks are one command of the operator, run once; its failures are its exit code — read **by name** against the baseline of main when the run has one (the section after this one). The comparison of failure *signatures* against a clean base, beyond names, is not built.
- The allowance of time has to cover the estimate of the final checks (`--final-estimate-ms`, half an hour by default), and the calls those of every round (four by round below the bar): a run opened without room is held where it runs out.
- The criteria are pinned at the start; a change of scope is a new run. A `landing` record is never written by the flow.
- One review a round: there is no second reviewer and no adjudication of an inconsistent verdict, the loop stops for the operator.

## A failure that main also has, allowed by name — `--baseline` (RFC-056, 2026-12-17)

Decided by the user on 2026-12-17 ("Allow, by name"): a failure of the test run of a piece that `main` **also has**, compared **by name** with the baseline of `origin/main`, does not block the piece. Any **new** failure blocks, as before. Without it every piece of the pilot would have stopped at its check: `main` has failures of its own on this machine.

```sh
B=adws/engine/bundle/adw-gate.js
# 1. the baseline: the SAME check, run once on a checkout of origin/main behind the gate, its log kept in a
#    private folder of yours; the names of its failures, one by line (what the engine reads from a log):
grep '(fail)' <the log of that run> | sed -E 's/^\(fail\) *//; s/ *\[[0-9.]+ms\] *$//' | sort -u > <a private folder>/baseline.txt
# 2. the graded run keeps the baseline in its record
bun $B flow start --graded --recipe patch --input "…" --criterion "C1: …" --check-verify "bun run test:unit" --check-final "bun run test:unit" \
                  --baseline <a private folder>/baseline.txt --calls 30 --time-ms 14400000 --by coordinator
```

**What happens when a check fails.** The check of the round and the final checks are read the same way. The names of the failing tests are taken from what the command printed (every line that carries `(fail)` gives the name that follows it; a time in brackets and a colon at its end are dropped) and compared with the names of the baseline. In the file of the baseline a comment is a line that begins with `#` and a **space**, or is `#` alone; a name may begin with the number of its issue (`#201 shell-mode …`), as the rows of this repository's suite do — fifteen of the twenty-three names of `main` on 2026-12-17. (Until that day a line that began with `#` was read as a comment: the rehearsal of the pilot said "8 failing name(s)" of 23 and blocked the run with failures `main` has.)

| The failures of the check | What the loop does |
|---|---|
| all in the baseline (at least one) | **Verified, by name**: the code the rules act on is 0 and the loop goes on. The line says `verified: N failures, all in the baseline of main: the receipt says exit code 1`. |
| some that the baseline has not, and the run has `--check-alone` | Each of those is **run alone** in the worktree of the run before the check is judged ((g), 2026-12-22): one green alone is a row of chance — allowed, named apart. All of them in the baseline or green alone: verified by name (`verified: N failures: X in the baseline of main, Y green alone (rows of chance)`). |
| one that the baseline has not | **Blocked**: the line says `BLOCKED: a failure that main has not: <name>` (each of them), and the check fails as it would have. A correction is told those names first, before what the check printed. |
| none named (the command crashed, hung, or prints its failures otherwise) | Blocked: the check named no failing test, so nothing allows it by name. |
| the baseline of the run cannot be read | Said (`the baseline of main could not be read …`), and the check fails. |
| no baseline in the run | As before: a failed check fails. |

**What is kept.** `baseline.txt` in the folder of the run (written at the start, read at each check that failed; `flow status` says how many names it holds) and, by request, `baseline-<request>.json`: the exit code of the receipt, the failures, how many names the baseline has, those that are new, and whether it was allowed by name. The event of the loop carries the code the rules acted on and, in `why`, what the receipt really said. The receipt and the ledger of the task keep the exit code of the command itself.

**What it is not.** A count is never compared, and a failure is never *inferred* from a number: a name is in the baseline, or it blocks. The baseline is the operator's file: a name put there by hand allows that failure in every run that is given the file. Whether the baseline is read from the same command on the same machine is not checked here.

PureScript: `Test.ADW.Baseline` (the names, the comparison). Tests: `test/unit/adw-flow.test.ts`, "a failure that main also has is allowed BY NAME" (6): verified by name with the record of the receipt; a new failure blocked and named to the correction; a baseline that cannot be read; a start refused; a run without a baseline as before; a name that begins with the number of its issue is allowed.

## A build before each round — `--check-build` (RFC-056, 2026-12-17)

Decided by the user on 2026-12-17 ("A build step in the engine"): a graded loop can be given **a command of the operator** that runs in the worktree of the run after the fix and after each correction, **before** the round pins its candidate, checks it and reviews it. It is for a file that is built and committed: no build of a model has a shell, so such a file is the operator's to build — in `tmax`, `docs/tmax/tlisp.info` is rebuilt by `make -C docs/tmax tlisp.info`, the binary embeds it, and its source changes with most fixes. The first run of #481 on the engine was BLOCKED by a review that made "the built manual was not rebuilt" its major finding; the coach prescribed the `make` to a build without a shell; the correction changed nothing.

```sh
bun $B flow start --graded --recipe bugfix … --check-verify "…" --check-final "…" \
                  --check-build "make -C docs/tmax tlisp.info" …
```

- What is checked and reviewed is the **built** tree: the candidate the round pins is read after the build.
- It is a check of the task (a receipt, `receipts/build.<round>.log`; no tokens; no heavy lock) and an event of the journal, `build`, once by round.
- It ends well: the round opens as it would have. It fails: the round goes to a correction told by what the build printed, and no check and no review ran; the second time in a row the coach reads what the builds printed; **the third time the loop is BLOCKED** (`build-failed-thrice`).
- Without `--check-build` nothing changes: every journal of every run before reads as before. A `--check-build` given to a recipe that has no loop is refused (as is now, at a start, any command given for a check its recipe has not: before, such a command was not read).
- The command runs with no shell and a copy of the environment of the engine: its words are split on spaces.

PureScript: `ADW.Flow.Loop` (`built`, `buildFails`; the event `build` at the opening of a round). Tests: `Test.ADW.Loop`; `test/unit/adw-flow.test.ts`, "a build before each round" (3): the built file is in the pinned tree; a build that fails goes to a correction told by what it printed (since 2026-12-20 the second failure asks the coach and the third blocks the loop: "The engine recovers from its own failures"); a build given to a recipe without a loop is refused.

## The checks of the round are told to the review, the coach and the correction (RFC-056, 2026-12-18)

No step of a model has a shell. A review that is told nothing of the check of its round judges "nothing was run": in the pilot, the review of the second run of #481 scored 5 and marked its three criteria not met, while the check of its round had just run seven test files (233 pass, 0 fail) and both typechecks — its single finding was "no run backs the candidate … the score stands for that, not for a defect I observed". The same loop would have said it again each round.

The prompts of the loop — the review, the coach and the correction — carry now a section, **"The checks of this round, as they ended"**: for the build of the operator (when one was given) and the check of the round, their command, their exit code, what the loop made of them (a failure allowed by name against the baseline says so), and what they printed: the whole of it while it is short, or a window of it ("The engine recovers from its own failures", below; until 2026-12-20, the last 60 lines). Nothing is summed and nothing is judged there: the receipt is given as it is. A review is told the checks of **its** round only.

Built on the recommended option of the question the tab `work-adw-056` posted on 2026-12-18 (a question no longer stops a tab: the lead, 13:12 the day before); the user has not decided it yet (RFC-056, section 7).

Tests: `test/unit/adw-flow.test.ts`, "the checks of the round are told to the review, the coach and the correction" (1): the section is in the four prompts, with the command, `exit code 0` and what the check printed; a review is not told the check of the round before. Red on the bundle of the commit before.

## The engine recovers from its own failures (SPEC-560, 2026-12-20)

Decided by the user on 2026-12-20 ("Make it self-healing first"), after the pilot: two issues landed (#484 on its second run, #481 on its third) and one failed twice (#499). Each change below is proved by a row that was red without it: `test/unit/adw-flow.test.ts`, the blocks "the coach is asked before the block", "a fix proves itself before its review", "a blocked loop is reopened in place", "the research measures, sizes and names a blocker outside the issue in its report" and "the limit of a job comes from the committed ledgers".

### (a) The coach is asked before the block (#560), and told the whole of what the check printed (#556)

- A check that fails is told, the first time, by ONE correction given what it printed (as before). The **second** time in a row the **coach** is asked: its prompt holds each failed check of the row (its request, its command, its exit code and the failing tests it names) and what the last one printed. The coach has no verdict of a review to read there, so the engine makes one of the failures: one finding by failing test (`C1`, `C2`…, at most 20; with a baseline of main, by the failures `main` has not), and the plan of the coach has to cover them as it covers the findings of a review. ONE correction follows the plan (the plan first, then what the check printed). The loop is **BLOCKED at the third failure** (`verify-failed-thrice`). A build of the operator goes the same way (`build-failed-thrice`). A check that fails once and then passes asks no coach.
- What a check printed is carried **whole** into the prompts of the loop while it holds at most 400 lines. Beyond, a window of it: its head (40 lines), the 30 lines before and the 10 after each line that names a failing test or carries `error`, and its end (40 lines); a line says how many lines were left out and where the whole of it is. The window keeps at most 400 lines: when the failures are many, the anchors are taken in their order until that bound, and the header says how many lines that name a failure are not in the window (every failing test the check names is listed apart, under the window, in each prompt that carries it: a correction, a coach and a review; the engine makes findings of the first twenty). A correction is told what the check printed ONCE, under "The checks of this round". Until this day the prompts carried the last 60 lines: a typecheck that failed at its first file was told by its summary.
- The journal: the event `coach` says why the coach was asked (`why`: `below-the-bar`, `verify-failed`, `build-failed`), and an event of another reason refuses the journal. An event written under the RULE BEFORE says no reason (`why` is `""`): the coach was asked then for a review below the bar alone, and such an event is read as that coach. `flow status` says which coach was asked last, and how many times the loop was opened again (`coach`, `reopened` in the JSON).
- **A journal of the rule before is read as this rule reads its own.** Its coach events say no reason, and are read as coaches of a review below the bar (the runs `a092a295`, `4a8d406d` and `34107b12` of the pilot hold such events). A journal blocked by `verify-failed-twice` or `build-failed-twice` holds no event of that rule (the fold computed it): under this rule it stands at the coach of that round, and a resume asks the coach. Run 2 of #499 (`b30cd8e3`) is such a run (SPEC-560, Q-3).

PureScript: `ADW.Flow.Printed` (the window), `ADW.Flow.Loop` (the phases and the fold). Tests: `Test.ADW.Printed` (7), `Test.ADW.Loop`; `test/unit/adw-flow.test.ts`, "the coach is asked before the block" (7).

### (b) A fix proves itself before its review (#562)

```sh
bun $B flow start --graded --recipe bugfix … --check-verify "…" --check-final "…" \
                  --check-prove "bun <the typechecks, the tests of the change, its red witness>"
```

- A command of the OPERATOR (optional), run in the worktree right after the step of the model that writes (`fix`, `patch`, `implement`) ended well, and **before the loop opens its first round**. The step it proves is the last one that writes **before the loop**: under `--docs` the documentation follows the loop, is never that step, and the proof runs there as without `--docs`. It is where the red witness lives, as `pilot-check.ts` makes it: no step of a model has a shell, so a fix that wrote three type errors into its own test file went to its review in the pilot, and a round was spent on it.
- Its request is `prove.<attempt of that step>`, a check of the task with a receipt (`receipts/prove.<n>.log`). The journal of the loop holds **no event** of a proof: no round is spent on one.
- It ends well: the loop begins. It fails and the step has a try left: the step is **tried again** (attempt 2, then 3), and its prompt carries "The proof of what you wrote" — what the proof is, its exit code and what it printed (whole, or a window of it) — after "The try before". It failed at **every** try: the run is **BLOCKED** before its loop (`fix-unproven`), no check and no review ran, `flow status` says it (`proof` in the JSON), a resume stays there, and a new run beside it is refused like one beside any blocked run.
- A proof the task controls **DENIED** is said as it is, never as a proof that failed at every try: `flow resume` reports BLOCKED, DENIED (exit 4) and names the request; `flow status` says BLOCKED at the proof; `flow start --id` without `--fresh` is refused beside the run; and `flow resume … --retry` asks the proof again (a request the ledger merely denied is launched). The ways of a proof — denied, or at its cap, where `--fresh` alone remains — are read in **one** place (`proofWays`) by its report, by the refusal of a new run beside the run and by `flow status`, which prints them under the line of the proof.
- Without `--check-prove` nothing changes. Given to a recipe that is not graded, or to a graded recipe that has no loop (`planning`, `rfc`, `research`), it is refused: a start exits 2 before anything is made, and the preview says it. `--check-build` and `--check-final` likewise for a graded recipe that has no loop. The `--check-<name>` flags are read by **one door** (`checkFlagsOf`) by a start **and** by the preview, over one list: every name a flag can carry (the checks of every recipe, `build`, `final`, `docs`, `prove`). A command given for a check the recipe chosen has not is refused by both, with one sentence — also a command for a check of *another* recipe (`--check-docs-check` to `bugfix`), which a start let through until 2026-12-20.

Tests: `test/unit/adw-flow.test.ts`, "a fix proves itself before its review" (7).

### (c) A blocked loop is reopened in place (#519, #559)

```sh
bun $B flow resume --id $W --run <run> --retry     # on a run whose loop is BLOCKED
bun $B flow start  --id $W --fresh …               # a new run in the workspace, from nothing
```

- `--retry` on a run whose loop is **BLOCKED** writes `reopened` in the journal and opens **ONE round more** on the candidate that is in the worktree. The research, the step that wrote and every request that settled stay: nothing is made again (no second research, no second fix). Before `reopened` is written, the candidate in the worktree is read: one that did not change since the round before is REFUSED (exit 2) and spends none of the three reopenings — the worktree is changed first, by hand (SPEC-560, Q-6, taken by the lead on 2026-12-20). The tree is compared with the candidate the round pinned or, where the loop is blocked at the BUILD of a round and none was pinned, with the tree that build left (the event `build` carries it). A round opened again is a round as the others: its build, its check, its review, and below the bar a coach and a correction. `flow status` prints, under the lines of a blocked loop, its way: `--retry` while a reopening is left, `--fresh` alone at the cap.
- At most **three** reopenings in a run; then the command is refused (exit 2) and a new run is a decision. Each reopening raises the cap of rounds by one (ten, then eleven), and the counts of failed checks and builds start again. A loop that was VERIFIED is not opened again; one that FAILED its final checks is opened again at ONE CORRECTION, not at a round ((f) below). The final checks of a round are asked under the id of THAT round (`final.<round>`), as its check and its review are: the candidate a reopened round accepts is finally checked under its own id, once, under the lock of the machine; the settled check of a round before is never read as the check of another tree. No step of a recipe is named as a request of the loop (`build`, `verify`, `review`, `coach`, `correct`, `final`): the steps of a model that write a specification into code, in `implement` and `delivery`, are named `implement` (until 2026-12-20 they were named `build`, as the build of a round is, and the build of the first round of those recipes was never asked: its id was taken as settled); `Test.ADW.Flow` refuses a recipe that offends.
- A step of a model that is **tried again** (its attempt 2 or 3) is told its tries before, under "The try before": how each ended (its exit code; a try the task controls denied is said as denied — it never ran — and one that never settled as that) and what they left in the worktree (`git status --short`, then `git diff --stat`). `flow status` says a denied try as `denied: it never ran`, never as `exit pending`.
- **A new run beside a blocked one is refused.** `flow start --id <workspace>` that would make a new run, when the latest run of the workspace is blocked (its loop — blocked, or failed at its final checks since #797: (f) below —, a step before the loop, a proof at its cap or denied by the task controls, a documentation that is over, or a research that does not stand), exits 2 and names the ways that REMAIN in that run: `flow resume … --retry` while a try or a reopening is left (it tries the step once more, opens one round more — or one correction more after final checks that failed —, asks a denied proof again, or asks a research again), and `--fresh`. Where `--retry` would try nothing (a step out of tries, a loop opened again three times, a proof at its cap, a documentation that is over) it is not named, and the refusal says why. The report of a block, this refusal and `flow status` read the blocks of a run in **one place** (`blocksOf`): a proof, a loop, a research, a step (a documentation that is over is a step); the refusal names the first of them. `flow status` prints, under the line of each block, `its way: …`, and its JSON holds `rule` and `way` of the first of them (`null` when nothing blocks the run). With `--fresh` the new run starts from nothing. A run named with `--run` is started as before. A documentation that is over is named as that by the refusal too, with its rule.

DECIDED by the user on 2026-12-20 (SPEC-560, Q-1): "Reopen in place".

Tests: `test/unit/adw-flow.test.ts`, "a blocked loop is reopened in place" (11); `Test.ADW.Loop`.

### (d) The research measures, sizes, and names a blocker outside the issue in its report (#561, #563); the limit of a job comes from the ledgers (#555, #559)

The research (the first step of `research`, `bugfix` and `delivery`) ends its answer with ONE JSON object, read strictly as a verdict is:

```json
{"research":{"facts":[{"named":"<a fact the change stands on>","how":"<the command, or the read, that measures it>","measured":false,"found":""}],"size":{"files":2,"lines":80,"pieces":[]},"blockers":[]}}
```

| Part | What the engine makes of it |
|---|---|
| `facts` | Each has `named`, `how`, `measured` and `found`. A fact **measured** says what it found; one **not measured** says how to measure it (anything else is refused). Every fact not measured is carried to the step that writes under **"Things to measure before you fix"**, each with its `how`. |
| `size` | `files`, `lines`, `pieces`. Above **5 files or 200 lines** the research must give `pieces`, each with `name` and `files`: the run does the **FIRST** — its files alone are named to the step that writes, and the others are said to be out of this run — and `flow status` names them. Over the bound with no piece: `research-invalid`. |
| `blockers` | Each has `what`, `where`, `issue`. The run does NOT stop (the user, 2026-12-20: "Report only"; SPEC-560, Q-2): the command names each blocker in its report when the research ends (what, and where) and says that the run goes on and that filing is by hand; `flow status` names them too. Nothing is written to a file and no command is run. |

- The object is read by its balance, from the brace that opens the object which closes the answer: printed on one line or on several, in a fence or without one; nothing follows it but a closing fence.
- A structured part that does not stand — no object at the end of the answer, a field missing or of another kind, a rule of the table broken — blocks the run after the research (`research-invalid`): nothing is written after it. `flow resume … --retry` asks the research again (its attempt 2, then 3), its prompt told "Why the answer before was refused" and its try before. When no try of the research remains, its report, the status and the refusal of a new run name `--fresh` alone. A new run beside such a run is refused, as beside any blocked run; the status names the rule (`research-invalid`) and the way.
- The answer of a research that was **not asked** for the part (a run started before 2026-12-20) is read as it was: prose alone stands.
- `flow status` says what the research holds (`research` in the JSON): the facts not measured, the size, the pieces, the blockers (each by its what and where); for a part that does not stand, the reason (`invalid`); its way is said in the text of the status under the lines of the research, and `rule` and `way` are at the top of the JSON.

**The limit of a job comes from the ledgers.** The committed ledgers (`agents/ledger/*.jsonl`) hold, in a `telemetry` record by usage, what every unit of every run used. `flow limits` reads them and gives, by stage, the jobs of a model that reported their usage, the most tokens one used, the longest one took, and **a limit: the most × 1.5, rounded up to a thousand**. The time a unit took is read from the two stamps of its records in the ledger, the `unit-start` of its reservation and its `telemetry`: `wall-minutes` is the CLOCK of the run at a record (the minutes since the run opened), never a time taken. A stage says how many of its jobs have a time and how many have none (`timed` in the JSON: "the longest took 18.57 minute(s) among the 2 job(s) whose start is in the ledger (1 without one)"); when none has, the text says so and `minutes` is `null`. `flow start` and `flow resume` without `--max-tokens` give each job of a model the limit of **its** stage, and the line of its launch says where it comes from (`from the ledgers: 3 job(s) of fix, the most 6994545`); with no job of that stage in the ledgers the job ends at what remains of the allowance of the task, said as such. `--max-tokens` given is kept, and `--no-token-limit` is as before. `--ledger-dir <folder>` names another folder (default: `<agents>/ledger`). `flow preview --recipe <name>` says what the runs of that recipe needed: how many, and the tokens and the minutes of the run that used the most (its minutes are its length, the clock of its last record: never a sum of the records) — or that there is none. Nothing is estimated, and a record that cannot be read is counted and read by none.

**A coach is measured by the reason it was asked, and a job its limit ended counts for twice what it reported** (#738, #741; 2026-12-21). The third run of #499 measured both: asked for two failed checks, the coach was bounded at the limit of its stage — 298,000, measured on four coaches of a *review below the bar* — and stopped at 308,523 after five calls; the loop was blocked (`coach-failed`). Opened again by hand, the coach was bounded at 463,000 (the stopped one counted once, then the margin) and stopped at 483,359 after eight calls. Since this day a coach carries the reason it was asked into the ledgers (`why`: `below-the-bar`, `verify-failed`, `build-failed`; a record written before keeps none and is read as a coach of a review below the bar, as every coach was then): `flow limits` measures each apart (`coach`, `coach (asked for verify-failed)`), and a coach takes the limit of ITS measure. A job whose limit of tokens in flight ended it (exit code 125, with the usage it reported: a lower bound) needed more than it reported: it counts for **twice** what it reported — the two coaches cut on 2026-12-21, under the coaches of a review, raise the limit of those to 1,451,000: a bound, not a spend.

```sh
B=adws/engine/bundle/adw-gate.js; A=agents; W=0f0e0d0c
bun $B flow limits [--agents-dir $A] [--ledger-dir $A/ledger] [--json]
bun $B flow preview --recipe bugfix --input "…" --check-verify "…"      # says, at its end, what the ledgers hold for `bugfix`
```

DECIDED by the user on 2026-12-20 (SPEC-560, Q-2, Q-4 and Q-5): "Report only" for a blocker outside the issue (the run goes on and names it in its report); "Keep both" for the margin (× 1.5) and for the folder the limits are read from.

### (e) A job of the loop whose limit of tokens in flight ended it is asked again (#739, #741)

Decided by the user on 2026-12-21 (`Fix the engine first`, after the third run of #499 was blocked twice by its own coach): a block that needs a hand change of the worktree is never the end of a job that was merely too big for its limit.

- A job of the loop (a review, a coach, a correction) that its **limit of tokens in flight** ended — exit code 125, with the usage it reported — is **asked again at once**. The event `extended` of the journal is its record: the request that was ended, and the limit of the asking again. The phase does not change.
- The asking again has **its own id**: `coach.4` is the first asking of the coach of round 4, `coach.4.2` the one after its limit ended the first, `coach.4.3` the next. The ledger knows a request by its id and never launches one it knows twice; its question says that it is an asking again (the task controls refuse a question assigned already). The answer that is read after (the plan of the coach, the verdict of the review) is that of the **last asking** the ledger knows.
- Its limit is **three times what the job reported** (`ADW.Flow.Loop.againLimit`: it counts for twice, as in the measure of its stage, then the margin of 1.5, rounded up to a thousand): `coach.4` ended at 483,359 would be asked again at 1,451,000. The flags and the ledgers give nothing there: that limit is the record's. The allowance of the task caps it, as every limit.
- **No count caps the askings again**: each may use three times what the one before reported, and the allowance of the task ends them — the gate holds the next reservation (`limit-tokens`, a hold), as for any job, and a recorded extension of the allowance lets `flow resume` go on from the journal, under the id and the limit of the last event `extended`.
- A job that ended badly in any other way (a crash, a deadline, an answer that does not stand) still ends the loop by its rule (`coach-failed`, `review-failed`, `correct-failed`).
- `flow status` names it under the line of the loop (`coach.2` was ended by its limit of tokens in flight and is asked again (1 time so far): the next asking is `coach.2.2`, bounded at 5000 tokens); its JSON holds `again`, `limit` and `request`.
- **A journal of the rule before is read as this rule reads its own** (as for Q-3): an end the engine wrote before this day on a job whose limit ended it (`coach-failed` and its kind, the event saying exit code 125) is no end here — the loop stands at that job, and a plain `flow resume` asks it again: no `--retry`, no hand change of the worktree, no reopening spent. The journal of run 2 of #499 (`b30cd8e3`) holds two such ends and, between them, a reopening the tab wrote by hand; both are read as they happened (`Test.ADW.Loop`, on the seventeen lines of that journal).

PureScript: `ADW.Flow.Research`, `ADW.Flow.Limits`. Tests: `Test.ADW.Research` (6), `Test.ADW.Limits` (4); `test/unit/adw-flow.test.ts`, "the research measures, sizes and names a blocker outside the issue in its report" (7) and "the limit of a job comes from the committed ledgers" (3). Since #738 and #739 `Test.ADW.Limits` has a fifth case and `Test.ADW.Loop` two more. For (e): `test/unit/adw-flow.test.ts`, "a coach of FAILED CHECKS has its own measure, and a job of the loop its limit ended is asked again" (4) and "a run the engine before #739 blocked on a coach its limit ended is resumed by a plain `flow resume`" (1), with the stand-in of the provider streaming the usage of its calls (`fixtures/glm/fake-claude.ts`: `FAKE_CLAUDE_STREAM_USAGE`, `FAKE_CLAUDE_ANSWERS`, `FAKE_CLAUDE_WRITES`); `Test.ADW.Loop`, "a job of the loop whose limit of tokens in flight ended it is ASKED AGAIN" and "the journal of run 2 of #499 (b30cd8e3) as the engine left it on 2026-12-21 at 04:05"; `Test.ADW.Limits`, "a coach is measured BY THE REASON it was asked".


### (f) Final checks that fail on a failure that main has not: one correction more (#797)

```sh
bun $B flow resume --id $W --run <run> --retry     # on a run whose loop FAILED its final checks: one correction more
bun $B flow start  --id $W --fresh …               # a new run in the workspace, from nothing
```

Taken by the LEAD on the recommended option of the tab, under the window of the user (2026-12-21 at 10:56; `ADW056-ORDER.md`, question 10) — not a word of the user: it can be undone and costs tokens only. The run `b30cd8e3` of #499, on the engine of (d) and (e), reached a review at 9 (one minor) and FAILED its final checks: 8,984 pass, 24 fail, 22 names in the baseline of the run and **2 NEW** — one real, of the candidate (a public `markdown-*` defun a correction had added and its module did not export), one of chance. The engine ended the run for good (`final-checks-failed`: "the final checks do not run twice in one run"), and a defect of one word needed a new run from nothing or a hand.

- `--retry` on a run whose loop **FAILED its final checks** (`final-checks-failed`) writes `reopened` in the journal, and the loop stands at **ONE correction** — the request `correct.<round + 1>.after-final` — in the round AFTER the one that failed. The research, the fix and every request that settled stay: nothing is made again. Unlike a blocked loop ((c), Q-6), the candidate in the worktree is not compared first: the correction is what changes it. One that changes nothing enters no round (`candidate-unchanged`), and the reopening is spent.
- **The id says what it follows (#882, 2026-12-24).** The correction that opens a round is `correct.<round>.after-final`; the correction that round needs when its **own** check fails is `correct.<round>`. Before this the two had one name: the second found its id settled in the ledger, read the receipt of the first, wrote `corrected` and launched nothing — and the loop was BLOCKED `candidate-unchanged` (the pilot run `698e9b04`, seq 23 and seq 27 of its journal: both `correct.5`). A journal written before this piece is read as it was written.
- **What the correction is told, in this order.** The failures of those final checks that main has NOT, by name — **the first thing in its prompt** (read from the record the check kept, `baseline-final.<round>.json`, its `new`; where the run has no baseline, every failure the check named is one). With a baseline: how many other failures are in it, allowed by name and not this correction's to mend. Then what the final checks printed (the whole of it, or a window of it: #556), as a check of a round is told. Then the verdict of the review that accepted the candidate.
- **The round opens from its correction**, as every round does: its build, its candidate (another than the one before, or `candidate-unchanged`), its check, its review and its final checks under the ids of THAT round (`verify.<round>`, `review.<round>`, `final.<round>`): the settled check of the round before is never read for another tree. The correction is a job of the loop: asked again when its limit of tokens in flight ends it ((e)).
- **At most three** reopenings in a run, counted with those of a blocked loop; then `--retry` is refused (exit 2) and names `--fresh` alone. **A new run beside a run whose loop failed its final checks is refused** without `--fresh`, as beside a blocked one (until this piece such a run blocked nothing: its way led nowhere, so none was named). The report of the failed loop, `flow status` (its text, and its JSON: `rule` `final-checks-failed` and its `way`) and that refusal read the way in one place (`loopWays`): `--retry` while a reopening is left, `--fresh` alone at the cap.
- **The final checks still judge against the baseline kept at the START of the run**, that of the commit the run began from, not that of the main the candidate would land on: a row of chance that main has since taken is told to the correction as one that main has not. That point is filed by the lead under `adw-pipeline`; it is not this piece. The landing of the tab compares with the baseline of the main of that moment.

Tests: `test/unit/adw-flow.test.ts`, "one correction after final checks that fail on a failure that main has not" (5) and "the final checks that fail end the loop as FAILED, once: a resume WITHOUT `--retry` does not run them again"; `Test.ADW.Loop`, "#797: final checks that fail on a failure that main has NOT do not end the run for good" and "the journal of run 2 of #499 (b30cd8e3) as the engine left it on 2026-12-21 at 09:39" (the twenty-five lines of that journal, as they stand). Since #882 the two PureScript cases pin `correct.<round>.after-final` for the correction that opens the round; one line of the first still folds an event written under the old name.

### (g) A failure that main has not is measured alone before it is called new (#829, 2026-12-22)

```sh
bun $B flow start … --baseline <file> --check-alone "bun <a script of the operator> {file} {pattern}"
bun $B flow resume --id $W --run <run> --retry --check-alone "…"    # a run started without the command
```

DECIDED by the user on 2026-12-22 at about 00:27, "Fix the engine first (Recommended)" (`ADW056-ORDER.md`, question 11) — a word of the user. What raised it: two final checks of one run (`b30cd8e3` of #499, on the engine of (f)), three hours apart, each ended on rows that fail only in a whole run under load — three names that the baseline of the run held not, each green alone. For one of them a correction was asked and changed a helper of the tests that thirteen files share.

- **The rule is the one `scripts/main-baseline.ts alone` keeps**: a name that is new is run alone once before it is called new. The engine knows no runner, so the **operator gives the command of a row alone**, `--check-alone "<command>"`, with `{file}`, `{name}` and `{pattern}` in it: the file the log names for the row, its name, and the pattern that names that row for the runner (as printed, then with its ` > ` made wide, since the runner of this repository matches no ` > `; every character of a regular expression is escaped — `tab-g$-cut` named no row on 2026-12-21). Without `{pattern}` the command is refused, as a build is for a recipe without a loop. The command makes the private `HOME`, `TMPDIR` and `TMAX_SOCKET` the row needs, and goes through `scripts/run-bounded.ts` when the repository has it: what a check of the pilot does.
- **When.** Before a check that settled and failed is judged — the check of a round and the final checks alike — when the run has a baseline and the command. Each run alone is a **check of the ledger** under `alone.<check>.<twelve hexadecimal signs>`: a receipt, no tokens, no lock of the machine (a row is not a heavy run), in the worktree of the run. The candidate is read again after the runs, as after the final checks. Once by check: the record `alone-<check>.json` stands, and a resume after a stop finds every request settled.
- **The id of a run alone is WHAT THE RUN IS** (#881, 2026-12-24): the id Git gives (`git hash-object`) to a text naming the row, its file, its pattern, the command as it is run, the tree the check ran on, and the **pass**. The same run gives the same id on every machine; another row, another pattern, another command, another tree or another pass gives another. Before, the id was a number in a pass (`alone.final.6.1`, `.2`…), from 1 at each pass: a pass that a **hold** cut left its receipts on disk, and the pass after the hold read them as the answers of other rows (in the pilot run `698e9b04`, `alone.final.3.1` on disk was the run of `#201`; the record of that check says it is `#470`, not made).
- **A PASS, and what ends one.** A receipt of a run alone answers in the pass that made it, and in no other. A pass ends when the record of its check is written. It is **cut** when a hold of the task ends the command — and between a hold and the resume the operator acts on the run (an extension, the baseline completed by hand, a file of the worktree rebuilt). The number of holds the ledger of the task holds names the pass, and every id of the pass carries it: after a hold the next pass is **another pass**, and none of the receipts of the one before is read. A resume after a plain **stop** (the hook of a test, a kill) is the same pass: what ran before is not run again — a run alone costs a call (#865) — and its answer stands.
- **What a run alone says.** Red — a `(fail)` line of that name: a failure that main has not. **Green** — the run ended well, the row ran and no failing test is named: **a row of chance**, allowed and named apart (`chance` in the record of the comparison, `baseline-<check>.json`). Anything else is **not made** — the pattern named no row or more than one, the log of the check names no file for the name, the run ended another way — and the name stays one that main has not. The exit alone says nothing: the receipt is read.
- **The line**: `verified: 25 failures: 22 in the baseline of main, 3 green alone (rows of chance): the receipt says exit code 1`; the event of the check carries the same words. **A correction is never told a row of chance**: where one name stays red, the lead names those alone, and the others are said as allowed.
- **`--retry` on a loop that FAILED its final checks re-judges FIRST.** Each failure that main has not (the `new` of the record of that check) is run alone on the candidate the round pinned. Every one green: the event `rejudged` (exit code 0) is written, the loop is **VERIFIED** (`rejudged`), in the round that failed — no correction is asked, no reopening is spent, and none is needed at the cap of three. One red or not made: `rejudged` (exit code 1, its `findings` the names that stayed) is written, the loop stays FAILED, and the way of (f) follows, told those alone. Nothing is re-judged, and no event is written, where the check was judged under this rule already, where no comparison was kept, or where the worktree changed since the round pinned the candidate: a row run alone on another tree says nothing of the candidate that was accepted.
- **A correction (2026-12-22 at about 08:40; #829, its second piece).** `normalize` dropped ANY bracket group at the end of a name. The rows of #497 end in `cells [ ] and [l]`: read a second time (the file of a row is looked up by its name) such a name lost its end, no file was found, no row ran — "not made" — and the run `b30cd8e3` spent its last reopening on a correction for two rows of chance, which its next review made its one finding (8). A line of a file of the baseline that ended so was read as another name than the one the suite prints, and failed as one that main has not. Now only a TIME in brackets is dropped (`[3ms]`, `[12.34ms]`): a name read twice is the same name.
- **A run started without the command** takes it at the resume that needs it (`--check-alone` beside `--retry`); it is kept once in `<run>/alone.json`, as the baseline is kept in the record of the run, and no later resume gives it again. A run started WITH the command is not given another.
- **What it does not do.** It runs the row in the worktree of the run, not on a tree of main: a row that is red in the whole suite *because of the candidate* and green alone is allowed as a row of chance. The rule of the script for a chain of landing (`main-baseline.ts alone --tree <a checkout of main>`) stays what it is, and the landing of the tab keeps it. A bundle older than this piece refuses a journal that holds `rejudged` (an unknown kind): such a run is read by this engine alone.

Tests: `test/unit/adw-flow.test.ts`, "a failure that main has not is measured ALONE before it is called new" (7; each was red on the bundle of `main` before the piece: 0 pass, 7 fail, 13 s; the log is kept by the tab, outside the repository); `Test.ADW.Baseline`, "run alone" (3); `Test.ADW.Loop`, "a failure that main has not is measured ALONE before the loop is said to have failed" (the thirty-two lines of the journal of `b30cd8e3` as its engine left it at 19:01, as they stand). **#881:** `test/unit/adw-flow.test.ts`, "#881: a run alone is known by WHAT IT RUNS" (red on the engine before the piece at its claim — `` `alone.final.1.2`: green `` for a row whose answer is now red — and green after; its sibling, "the other side", is a guard, green before and after) and `Test.ADW.Baseline`, "the id of a run alone" (4). **#882:** `test/unit/adw-flow.test.ts`, "#882: a second correction in the round …" (red on the engine before the piece: `candidate-unchanged`; green after) and `Test.ADW.Loop`, "a correction has a free id" (3: the two ids; the journal of the pilot run `698e9b04`, forty lines as the engine left them at 11:43 on 2026-12-23, folds as it stands; the same journal cut at seq 26, a guard). The rows that pinned the numbers of a pass now match the shape of an id and keep their order.

## The engine goes on by itself — a step that did not stand is asked again (SPEC-886, 2026-12-25)

The user, on 2026-12-25 at 19:52, after the first real run through the door stopped three times in an hour, each time for a hand: "The goal of the engine is that it can run, efficiently, until it troubleshoots and completes the task". The three stops were #906, #910 and #911; what each showed is in `docs/specs/SPEC-886-adw-engine-goes-on.md` and its record.

**A step that did not end well is asked again BY THE ENGINE while a try of its three remains.** Nobody types `--retry`; the next try is told FIRST what was wrong (`## Why you are asked again`: how the try before ended, and that the work goes on from what it left), and every job of a model is told how long its try is.

| What ended the try | By its exit code | The engine |
|---|---|---|
| its deadline | 124 | asks again |
| the CLI said the job failed | 1 | asks again |
| its answer could not be read | 2 | asks again |
| it crashed, or was killed by a kill | any other code | asks again |
| the limit of tokens in flight | 125 | **stays** in a recipe without a loop; in the loop it is asked again as before (#739) |
| another model answered; the provider could not start or cannot be found; a signal | 3, 126, 127, 129 | **stays**: a bound of the operator or its configuration |

- **A research** whose structured end does not stand is asked again the same way, told why. **Its answer is read by what it HOLDS** (#906): `facts`, `size` and `blockers` are looked for inside `research`, then beside it; what was found beside is said in `<run>/flow/research.<attempt>.beside.txt`, in `flow status` and on the output; a refusal names the keys found at each level.
- **The jobs of the loop** (the review, the coach, the correction) too: the event `extended` is the record, with the rule `asked-again-…` and the id of the next asking (`review.1.2`); at the third the loop is BLOCKED by the rule it always had. A verdict or a plan that does not stand (`verdict-invalid`, `coach-invalid`) stays a stop, as ordered.
- **A check that failed** (#911) is judged by name as the loop judges it — and since this piece **every recipe that has a check takes the baseline of main and the command of a row alone through the door**, graded or not (`bugfix`, `patch`, `implement`): each failure that main has not is run ALONE once; all in the baseline or green alone: the check stands. A check **killed** before it ended (a signal, its deadline) or that failed **where the run has no baseline** is asked again, twice at the most: nothing tells a row of load from a row of logic. A failure that main has not and that is red alone **stops the run at once**: the recipe has no step that corrects.
- **At the third try the run stops**, and the FIRST line of the block says what ended the tries and the way (the deadline its job had and how to give another; the failures that main has not; the rule of a denial). A way is named only where it leads somewhere.
- **The bounds of the operator reach every job** (#910): a run keeps in `flow.json` (version 2, `job`) the flags of a job it was GIVEN (`--deadline-ms`, `--max-tokens`, `--quota-limit` …: `keptJobFlags`), and a resume typed on `flow` — the way every block names — gives them to every job where its command line gives none; a flag typed wins. Until this piece `research.1` had the hour of the profile and every job of the resume after it twenty minutes: the default of the engine. **The record says which deadline each job had**: the reservation in the ledger carries `deadlineMs`, the committed record `deadline-ms`, and where no estimate is given a job of a model reserves its deadline (it reserved twenty minutes whatever it was given). The estimate in tokens of a job and the time a check reserves are #845 and #843.
- **What a stop costs is visible**: every end of a command that worked in a run prints one line, `asked again by the engine in this run: 2: \`fix.2\` (the try before it was ended by its deadline; its job had a deadline of 1 h); …` — or `none`. `flow status` prints the same and `again`, `jobDeadline` in its JSON, and of each try its deadline and how it ended. The record of each asking again is its reservation: `why` is a name that begins `asked-again-` (a try asked by a hand keeps none), so the committed ledger holds it too.
- **The red witness of `scripts/adw-verify.ts`** says what ended it when it did not end: the bound of this check (it had one of fifteen minutes apart; it has now what remains of the half hour of the check) or a kill the check did not send, how long it ran and how many rows had answered.

Tests: `test/unit/adw-flow.test.ts`, "the engine goes on by itself (SPEC-886)" and the rows marked `SPEC-886` (a job its deadline ended, told: DONE with no hand; a job that crashed; a research asked again, and one read beside; a check judged by name, green alone, red alone, killed; a run held; the jobs of the loop); `adw-default-switch.test.ts`, the rows marked `SPEC-886` (the door gives a recipe with a check its baseline and its row alone; a resume typed on `flow` keeps the deadline); `adw-verify.test.ts`, "a witness that did not end says WHAT ended it"; `Test.ADW.Research`, "the structured part read BY WHAT THE ANSWER HOLDS" (the answer of `research.1` of the run `ce0355f1` is a row); `Test.ADW.Flow`, `againCases`; `Test.ADW.Launch`, "a row alone to a recipe that has a check".

## The parts that protect the machine (RFC-056 §3; step 9 of the order of the engine, 2026-12-23)

Before this day every child the engine started got the WHOLE environment of whoever started it, and no private folder was ever made: the operator was asked to type a private `TMAX_SOCKET`, `TMPDIR` and `HOME` in front of a flow (the block under "Run one issue on the engine" still says so — it is harmless, and it keeps the temp folder of the engine itself short). The three sections below are what the engine now does itself. Enforced mode (a worker cannot bypass the heavy gate) is NOT in it: RFC-056 section 7 asks a demonstration first, and #507 tracks it.

### The private pair of a request

Every request the controls dispatch — a check, a build, a proof, a row alone, a command asked of the task controls, a job of a model — is run by the wrapper (`adw-gate.js child`) **in a private pair**: a temp folder and a home folder made in the temp folder of the ACCOUNT (`getconf DARWIN_USER_TEMP_DIR` on macOS — never under a private TMPDIR the starter may have given: the pair must be short, for the rows of the unit suite refuse a socket path over 100 bytes), eight bytes after it, named `a-` and six hexadecimal characters, made by an exclusive create (0700). The command sees them as `TMPDIR`, `TMAX_SOCKET` (a path inside the temp folder) and `HOME`; the rest of the starter's environment is kept — only the three are put over it (a suite given a few settings alone loses rows, #634). A job of a model keeps the HOME of the ACCOUNT: the key of the model is in the settings file there (a request of kind `delegate` gets `--home account` on the wrapper; anything else gets a private home).

The pair is recorded beside the receipt (`<receipt>.private`: the two paths and the pid of the wrapper) **before** the command starts, and released when it has ended: each half is removed when it holds nothing — never from under what a command left (a daemon of a test may live there); what stayed is said in the log of the request. A wrapper that is killed leaves its pair: the NEXT request of the task removes it (a record whose wrapper is alive is not touched; a record that names a folder which is not a half of the engine is never followed; a record that cannot be read is left as it is).

Tests: `test/unit/adw-private-folders.test.ts` (12; each was red on the bundle of `main` before the piece: 5 pass, 7 fail — the seven that are green on both are the guards of an over-removal, green before and after by design).

### What a worker sees

The CLI of a model (`claude`, `codex`) gets the environment of a WORKER, and nothing else: the HOME of the account (its configuration), a `PATH`, the locale, the name of the user, a shell, a terminal, the route to the network (the variables of a proxy), and the private `TMPDIR` and `TMAX_SOCKET` of its request. Nothing else of the environment of the starter reaches it — in a tab of an agent that is the token of the account, the route and the model defaults of the tab, the session it belongs to and the pane it runs in. The list is `ADW.Private.workerNames`.

**The one exception is by prefix.** A name that begins with `FAKE_` passes: it is what a test tells a stand-in of the engine by. Measured on 2026-12-24: no account has such a variable, and nothing in the engine's sources reads one — a real CLI is handed nothing by it. A first version let them pass only under the test hooks (`ADW_TEST_HOOKS=1`); at its first off-peak run five test files that predate the hooks went red, each for a stand-in that answered with its default model because its knob was withheld.

Tests: `test/unit/adw-worker-isolation.test.ts` (3; red on the bundle of `main` before the piece: 0 pass, 3 fail — the whole environment leaked) and `Test.ADW.Private`, "the private pair of a request" (9 cases: the record, the shape of the temp folder, the names a worker may see). The rows tolerate `PWD` and `SHLVL` by name: the stand-ins run through a `/bin/sh` shebang, and sh exports those two to the process it starts; the real CLI of a model is one executable and has no shell.

### A review reads a frozen checkout

The review and the coach of a graded loop do not read the worktree of the run. They read a **frozen checkout** of a tree the loop pinned (`ADW.Flow.Frozen`): a worktree of its own, detached, at `<worktree>.<request>` (`…review.1`, `…coach.2`, `…coach.2.2` when the coach is asked again) — on a commit whose tree is that tree and whose parent is the commit the run started from. The change is also written beside the prompt, as a diff (`<run>/flow/<stage>.<round>.diff`), for a reader without a shell. The checkout is made fresh for each request and removed when it has settled — by Git (`git worktree remove`, which refuses a checkout that holds something; nothing is ever forced). One left by a controller that died — or by a coach its limit of tokens ended, which settles nothing — is removed by the next `flow resume`, from the records under `<run>/frozen/`: there it does not stand in the way of the asking again, which has a name of its own. A record whose checkout is not registered for the run is never followed. The candidate is unchanged by this: `unchanged` still compares the pinned tree with the worktree before a review and before the final checks, and a hand that edits the worktree under a review is still refused at the final checks (`candidate-changed`) — but what the review READ was the candidate, not what the hand made of the worktree.

**Which tree.** A review always has the candidate of its round. A coach has it when it is asked for a review below the bar. Asked for a check or a build that failed, it is asked BEFORE any round pinned a candidate (the round opens on its candidate after the build), and the tree it reads is the one the build ran on (`builtOn`). When neither is there, nothing is pinned to freeze: the coach reads the worktree, as every job did before this piece. (A first version gave the empty id to Git: "the commit of the pinned tree cannot be made", and the run stopped instead of asking its coach — seven rows of `adw-flow.test.ts`, every one a coach, were red for it.)

**When Git cannot make the checkout**, the job reads the worktree and the reason is said: a frozen checkout protects a reading; it is not what makes the reading possible. (The first version stopped the whole command there.)

Tests: `test/unit/adw-frozen-review.test.ts` (7; six were red on the bundle of `main` before the piece: 0 pass, 6 fail — the review read the live worktree, and its prompt told it to run `git diff`, which it cannot; the seventh, a coach asked for a build that failed, was red on the first version of the piece). The rows of `adw-flow.test.ts` that ask a coach again after its limit ended it (three) were red on the first version too: the checkout was named by the round, so the asking again found the path taken.

## The documentation step — `--docs` (RFC-056, checkpoint 8) — opt-in

`--docs` on a start adds one step after all the others of a recipe (after the loop of a graded run). It needs `--check-docs "<command>"`: the validation of the documentation, the operator's command, run once.

```sh
B=adws/engine/bundle/adw-gate.js; A=agents; W=0f0e0d0c
bun $B flow preview --graded --docs --recipe patch --input "make the count start at one" --repo . \
                    --criterion "C1: the count starts at one" --check-verify "bun test test/unit/count.test.ts" \
                    --check-final "bun run typecheck" --check-docs "test -f docs/manual/count.md"
bun $B flow start   --graded --docs --recipe patch --input "make the count start at one" --repo . --agents-dir $A --route glm-auto \
                    --criterion "C1: the count starts at one" --check-verify "bun test test/unit/count.test.ts" \
                    --check-final "bun run typecheck" --check-docs "test -f docs/manual/count.md" \
                    --calls 30 --time-ms 7200000 --tokens 900000 --by coordinator
bun $B flow status  --id $W --agents-dir $A            # says where the documentation stands
```

| In the step | Request | What holds it |
|---|---|---|
| The tree is written down | — (`begin`) | The tree as it stands when the step begins. In a graded run it must be the **candidate that was verified**: another tree is refused before anything is asked (`candidate-changed`). |
| The impact is read | `impact.1`, a job of a model that **reads only** | ONE JSON object: the documents the change makes wrong or incomplete, with what changes in each; whether an ADR is proposed, its title and why; and why — or why **nothing** is touched. Read strictly: a path that is not a document, a document named twice or without its change, an ADR without a title: refused (`impact-invalid`). The tree is read again after the job, and must be the same — with an impact and without one. Nothing touched and no ADR: the step is over, **no impact** (`no-impact`). |
| The documentation is written | `write.1`, a job of a model that writes | What differs from the tree the step began from is read with `git diff --name-status --no-renames` and **judged**: every document the impact named must have changed (`docs-missing` otherwise); when an ADR was proposed there must be exactly **one new ADR**, `docs/adrs/ADR-<number>-<name>.md`; nothing else may change (`docs-overreach` otherwise: a document not named, a second ADR or any other file added under `docs/adrs/`, a document deleted, code, a test, a configuration, or code moved into `docs/`, which a rename would hide). The documents the job makes are stamped with the workspace, as every build's are. |
| The documentation is validated | `docs.1`, the operator's command | Its receipt. The tree is read again first and must be the one the writing left: a worktree that changed is `candidate-changed`, never VERIFIED — also on a resume that finds the validation settled but never taken. Pass: **verified**. Fail: **failed** (`docs-check-failed`), not run again. |

The impact the review gives is a proposal to write; the written documentation is checked by the machine against it and by the operator's command. The verified candidate is never replaced: its id stays in the journal of the loop, the tree with its documentation is its own in the journal of the step, and what differs is listed by the step.

**The verdict-like answer of the impact** is ONE JSON object:

```json
{"impact":{"documents":[{"path":"docs/manual/count.md","change":"say the count starts at one"}],"adr":{"proposed":true,"title":"the count starts at one","because":"a reader has to know"},"because":"the manual still says zero"}}
```

| File of the run | What it holds |
|---|---|
| `docs.jsonl` | **Append-only**: `begin` (the tree), `impact`, `docs` (the tree with its documentation), `checked`, `over`. Where the step stands is **computed** by folding it. |
| the attempts of `impact`, `write`, `docs` | The prompts, the answers and the receipt, private. |

**Limits.** An impact is read, not checked for truth: whether a document was missed is for the operator. The judge knows a document by its type, not by its folder: Markdown, Texinfo or a compiled manual by the end of its path (`docs/Makefile` is not a document). Indexes are documents like the others: the impact has to name them, and each named one has to change. One impact, one writing: a writing job that fails ends the step, and `--retry` does not open it again. Nothing is committed by the step.

## The local triggers — `trigger` (RFC-056, checkpoint 9) — opt-in

A **trigger** is an entry of a configuration the operator writes: it names a **workflow** (a recipe, its grading, its criteria, the command of every check, the allowances, the executables of the providers) and what sets it off — a delivery of GitHub (an event, an action, labels) or a schedule. What it starts is `flow start`: a run in a **worktree of its own**, with the isolation, the allowances and the ledger of every run.

```sh
B=adws/engine/bundle/adw-gate.js; A=agents
bun $B trigger list  --config agents/triggers.json
bun $B trigger check --config agents/triggers.json --event /path/to/event.json
bun $B trigger run   --config agents/triggers.json --event /path/to/event.json --agents-dir $A   # starts what the delivery sets off, once
bun $B trigger tick  --config agents/triggers.json --agents-dir $A                            # starts what is due, once by period
```

| Command | What it does |
|---|---|
| `trigger list` | The switch, the source of the worktrees and one line by trigger. Nothing is written. |
| `trigger check --event <file>` | Which triggers a delivery sets off, and the `flow start` command each would run, as it could be typed. Nothing is written and nothing is started. |
| `trigger run --event <file>` | Starts a flow by each trigger the delivery sets off, each **once** by the id of the delivery. |
| `trigger tick [--now-ms <n>]` | Starts a flow by each schedule whose period began less than an hour ago, each **once** by period. `--now-ms` is for a test. |

**A configuration is trusted; an event is not.** `agents/triggers.json` is the operator's file (local: `agents/*` is ignored by Git). It is read strictly — version, `enabled`, `repo`, and every trigger whole — and a command that starts refuses one that is not `"enabled": true`. The words of the flow that starts are built from the configuration **alone**. An event is a file with `{ "delivery", "event", "payload" }` as GitHub sends a webhook; from it is taken data and nothing else: the number, the title, the body and the names of the labels of the issue or the pull request. A field of another kind refuses the event by its name (`field `payload.issue.number`: missing, or not a number`). The id of the delivery is a word of a file name: it names the record of the start. The title is made one line and cut to 300 characters, the body to 4000. Nothing in an event is run, and no field of it is a flag: the issue is ONE word of the command (`--input`).

```json
{
  "v": 1,
  "enabled": true,
  "repo": "/Users/me/src/tmax",
  "triggers": [
    { "name": "bug", "on": "github", "event": "issues", "action": "opened", "labels": ["bug"],
      "workflow": { "recipe": "bugfix", "graded": false, "docs": false, "criteria": [], "route": "glm-auto",
                    "checks": { "verify": "bun test test/unit/count.test.ts" },
                    "calls": 12, "timeMs": 3600000, "tokens": 900000 } },
    { "name": "hourly", "on": "schedule", "every": "hour", "input": "say what changed in the last hour and what is at risk",
      "workflow": { "recipe": "research", "graded": false, "docs": false, "criteria": [], "route": "glm-auto", "checks": {}, "calls": 2, "timeMs": 1800000, "tokens": 200000 } }
  ]
}
```

A workflow names its recipe, `graded`, `docs`, `criteria`, `route`, `calls`, `timeMs` and `tokens`, and gives every check of its recipe its command (`checks`, an object by the name of the check: its words, one space between them — no shell, no quoting), and no other: `verify` for `bugfix`, `verify` and `final` for a graded run, `docs` when `--docs` is on. A graded run gives at least one criterion. `glm`, `codex` (the executables of the providers) and `quotaDeadlineMs` may be absent: `claude`, `codex` and 20000 then. A command of several words is written with its words only; what needs a shell is a script of the operator's, named here. A schedule is `every: "hour"`, or `every: "day"` with `at: "HH:MM"` in the clock of Shanghai (UTC+8), and gives its `input`. The fields of the other kind may be absent.

**Once, before anything starts.** The record of a start is `agents/triggers/<key>.json`, made by an **exclusive create** before the workspace is: a delivery delivered twice, or two commands given one delivery at the same time, start one run. The key is `github:<trigger>:<delivery>` or `schedule:<trigger>:<ms of the period>`. The record says `taken`, then `started` (with the workspace and the run), then `over` (with the exit code of the flow's command). A key is **never released** by a command: after a flow that refused to start (exit 2), to start the delivery again the operator removes its record — a decision left to the operator, and said by the command. A record without `over` is a command that did not end well: its run stands where it stands, and `flow status` says where.

| Exit code of `trigger run` and `trigger tick` | |
|---|---|
| 0 | Done, or nothing was set off, or the key was taken already. |
| 1, 3, 4, 6 | Those of the flows started: a step failed, stopped, denied by the task controls, held. With several flows, the greatest. |
| 2 | Refused: a configuration that cannot be read or is not enabled, an event that is not a delivery, a workspace that could not be made — or a flow that refused to start. |

**What is not here.** No receiver of webhooks and no scheduler: whatever the operator runs (a small server that writes the event to a file and calls `trigger run`, a cron entry that calls `trigger tick`) is outside this runner, and this checkpoint installs neither. Nothing is sent to GitHub or anywhere else. The text of an issue is a request to a model: which deliveries may start a workflow — by event, action and labels — and what the workflow may spend are what the configuration decides.

| File | What it holds |
|---|---|
| `agents/triggers.json` | The configuration: the operator's, local, trusted. |
| `agents/triggers/<key>.json` | One record by delivery or by period: `{ v, key, trigger, at, state, workspace, run, exit-code }`. |

**Tests.** `test/unit/adw-trigger.test.ts` (12): read-only commands; a delivery starts a run in a worktree of its own with the issue as its request; a delivery delivered again; two commands at the same time start one run; nothing of an event is run; a refused event and a refused configuration write nothing; a schedule by period, a day by the clock of Shanghai; a failing flow and a refused start, with the key not released; two triggers for one delivery. PureScript: the rules of the configuration, the event, the matching, the schedule and the words of the flow.

## The ADW view inside tmax (RFC-056, checkpoint 10) — read only

`M-x adw` in tmax shows what the workflows wrote, in buffers of a mode of their own (the user manual: *The ADW View*, #407, RFC-049). The view is T-Lisp over the primitives that exist (`src/tlisp/core/adw/`, loaded at the first opening), plus one timer of one second for its follow. It reads and writes nothing else.

```sh
# in tmax
M-x adw
```

| Buffer | What it shows | Keys |
|---|---|---|
| `*ADW*` | One row by run of every project named (`adw-set-project-roots`, `M-x adw-add-project-root`), or of the current project when nothing is named and it holds `agents/ledger/`. Newest first: `ended` or `no end recorded` **as the ledger says**, the issues, the requests, the tokens the receipts reported, the cost when one was given, the request in words. | `Enter` open the run · `g` read again · `r` follow on/off · `q` leave |
| `*ADW <run>*` | The header (what the run was given, its worktree, its state by its end record, its usage and cost); `PROGRESS`, a row by request of the committed ledger; `REVIEW HISTORY`, the journal of the graded loop; `DOCUMENTATION`, the journal of the step; `FILES`. | `Enter` open a file · `g` · `r` · `q` back |
| `*ADW file*` | A file of the run, read only. | `g` · `q` back |

**What it reads.** The committed ledger of a run (`agents/ledger/adw-<workspace>-<run>.jsonl`, and the ledger of a tab), and — when the folder of the run is still there — `flow.json`, `worktree.json`, `loop.jsonl` and `docs.jsonl`. A line that is not JSON is counted, not read. It does not read `adw-state.json` of the TypeScript runner, and it fetches nothing from the board.

**What it calls a hold.** A hold is an escalation record of the ledger (`reason: blocked`), never a count: the record of the end written before 2026-12-13 counted every unit without an outcome recorded as used as `units-blocked`, a check that ended well included (the pilot `e2aea41e` says 2 where its ledger holds no escalation). The view says `without a recorded used outcome` for those and names the holds by their records; a record written since says `units-blocked` (held or denied) and `units-unclassified` apart, and the view shows both.

**What it never does.** It starts, resumes, stops and grades no run; it records no outcome; it writes no file and sends nothing to any daemon. A buffer reached another way than by `Enter` still knows its rows. While follow is on and a buffer of the view is open, one modification time is compared a second for each file the buffer read; nothing is read again when none changed; the timer stops when the view is left, when follow is turned off, by itself when the last buffer is closed another way, and when the editor stops.

**Tests.** `test/unit/adw-view.test.ts` (8): the real mode and its commands in editors of the test process with private folders — the opening with nothing set up (the committed ledgers of this checkout, compared byte by byte before and after), the list, a run and a file, `g`, follow on, off and closed, the prompt of `adw-add-project-root` with no argument, and leaving.

## The reporting of a run while it goes — `live:` (RFC-056) — private

While a job of a model runs, nothing blocked the one who started it from being told what is known — and nothing told them. From this change, each job is **looked at while its provider runs**, and what is seen is said at the moment it is seen. The standard output of a command is **as it was** (other commands read it): the report is on the **error output**, in files that are private to the run, and in `flow status`.

```text
step 1 of 4: `research`, attempt 1 of 3: a job of a model, role review
route glm-auto; glm/glm-5.4 (…)
reserved as record 1 (1 call, 1200000 ms, 100000 tokens), then started: the child is pid 64536
live: `research.1` 06:31:12: the provider is pid 64539 (glm, glm-5.4; role review), started 06:31:12 in /src.adw-aaaaaaaa; its deadline is 06:51:12 (20 min after the stage began it) — a living pid says nothing of its progress; the provider reports no events while it runs (one answer at its end)
live: `research.1` 06:31:13: the provider wrote its first output, 1 s after its start
live: `research.1` 06:31:14: the provider ended with exit code 0 after 2 s
research.1 ended with exit code 0 after 1632 ms; it reported 1200 tokens; …; settled
```

| Where | What it holds |
|---|---|
| the error output of `flow start` and `flow resume` | One line **by change** of each job of a model, as the controller sees it: the start (what was asked: the stage, the model, the role, the worktree; the pid of the provider; its deadline), the first output, the first event of each kind (when the provider reports events), the end (the exit code, and whether the deadline ended it). A job whose stage reports nothing is said so **once**, ten seconds after its start (a test may shorten the wait: `ADW_TEST_HOOKS=1` and `ADW_LIVE_CONFIRM_MS`). |
| `<run>/live.jsonl` | The same changes, one record each: the journal of the run. Few and bounded: a job adds a handful of lines, however long it runs. |
| `<run>/stages/<step>/attempt-<n>/private/report.json` | The report the stage keeps of its provider, **written again at each look** (one small file, 0600, in the folder of the job, 0700): the pid of the provider and whether it ended, when it started and when its deadline is, the sizes of its two files and when the first byte came, and the **kinds** of its events with their counts (16 apart, then `other`) and how many lines were not an event and were dropped. |
| `flow status` | For the open request of the current step: what the report says **now** — the pid of the provider, how long it has been seen, how old the last look is, its deadline (in …, or PASSED …), its output, its events; after the end, the exit code where it always was. In the JSON: the field `live` (null when nothing is open); every field of before is as it was. |

**What it never says, and what it never keeps.** A living pid is not called progress; an event that does not come is not called a stall (a report that **stops** for more than five seconds is said: `NO LOOK FOR …`); no cost is read into anything. A line, a record or a report holds pids, times, sizes and the **kinds** of events: never a prompt, an answer, the text of an event or of the error output of a provider — a line of the provider's stream is read for its `type` alone (and the kind of an item), and a line that is not an event of that shape is counted and dropped. The lines said are bounded by the changes of a job: at most one by kind (16 and `other`).

**A long silence.** A provider may run for minutes and write nothing (the CLI of GLM answers with one object at its end). While it runs and nothing changes, its state is said **again once a minute** — a state, never a proof of progress:

```text
live: `build.1` 06:02:27: the provider is still running, 20 min after its start; it has written 0 bytes so far and no event (the provider reports none while it runs) — a living pid says nothing of its progress; its deadline is 06:02:48 (in 21 s)
```

The journal gains one record (`event: still`) for each: at most sixty an hour for such a job. The real run `ebd9055c/229880c5` had a job of twenty minutes that wrote nothing before its deadline ended it; between its start and its end one line was said then.

**When events are available.** `codex exec --json` reports its events one a line while it runs: their kinds are counted as they come. The CLI of GLM in print mode (which was the default until 2026-12-16, and is what `--no-token-limit` asks for) answers with ONE object at its end: while it runs it reports no event, and the line and the report say so. For it, what is seen is the pid of the provider, its first byte and its end. By default a job of GLM is now asked for its stream, whose events are named while it runs (the section [The limit of tokens in flight](#the-limit-of-tokens-in-flight--max-tokens-rfc-056--on-by-default)).

**How it works.** The stage that starts a provider (`glm`, `codex`) no longer waits on it blocked (`ADW.Host.runObserved`): the same two private files, the same deadline and the same exit codes (124, 127, 126, 129), and a look each second (`ADW.Job.Report`). The controller that launched the request reads the report at each poll of its wait (`ADW.Task.Live`), and says what changed. A check (`-- true`, a suite) is not a job of a model: it reports nothing but its receipt, as before. A run started before this change has its bundle loaded and is not touched.

**Found on the way.** `ADW.Host Env` returned the constructor of `Nothing` for a variable that is not set, where the value was due: the first reader of an unset variable crashed (`Failed pattern match at Data.Maybe`). Fixed.

**The budget, said.** `flow status` prints what the task allowed and what is used (settled and reserved), and says `OVER` with what is over when an allowance is passed; a line of a step says when a job used many times its reservation (`275.8 times its reservation of 100000`); the JSON gains `budget` (`calls`, `timeMs`, `tokens`: allowance, used, reported, estimated, overBy) and each step `reservedTokens` and `open`. The settlement of a job says when it passed its reservation, and when it is the one that passed the allowance of tokens: `it passed its reservation of 100000 tokens by 27488752 (275.9 times it); the allowance of tokens of the task is passed by …`. The run `ebd9055c/229880c5` reserved 100,000 tokens for a build that reported 27,588,752 (260 turns on glm-5.4, 27,018,560 of them cached): the estimate of a step is fixed (`--estimate-tokens`, 100,000 by default), it is checked before the launch only, and the CLI of GLM reports no usage while it runs — so the use of a job is learned at its end. A job can be held in flight on the usage its provider reports as each call ends (the section after this one, opt-in): that job would have been stopped near its limit. To size the estimates and the allowances to the measured use is a decision that is not taken here.

**A child that starts slowly.** The controller waits for the pid file of the wrapper it launched. A wrapper that wrote none in two seconds made its request held as `unknown-outcome`. Now, while the wrapper is alive the controller waits (thirty seconds at the most): a start that is slow is not a child lost; and a hold says what was seen (`its child (pid N) is gone and wrote no receipt`, `the wrapper (pid N) is gone and wrote no pid file`). The hook of the test: `ADW_TEST_HOOKS=1` and `ADW_TEST_CHILD_DELAY_MS` (`test/unit/adw-slow-start.test.ts`).

**The environment of a child is given explicitly.** A child started without an environment of its own does not see a variable its parent set after the parent began, on some runtimes (Bun 1.3.9 with `child_process.spawnSync`; every Bun with `Bun.spawnSync`). The wrapper of a job gives the command the name of its usage file that way (`ADW_TASK_USAGE`): without the explicit environment the command reported no usage, and the ledger charged the reservation (`test/unit/adw-usage-env.test.ts`; run the tests under the Bun of `/usr/local/bin` too, not only under the newest).

**Tests.** `test/unit/adw-live.test.ts` (13), with the stand-ins: a job of GLM from its start to its end (print mode, as before and by `--no-token-limit`), with the standard output compared line for line; a job of GLM in the stream with its usage said as each call ends, and the default that asks for no stream; the status while the provider runs, and after; a report that stopped being written while its provider runs on (the status says `NO LOOK FOR …`, and does not say the job is dead); a job of Codex whose kinds are named as they come, with two lines rejected and no text kept; the bound of a report at twenty kinds; a deadline that ends a provider (124, `SIGTERM`); a provider that cannot be found (127); a stage that reports nothing (the hook of a test); a check, which reports nothing. PureScript: six cases on the report (`Test.ADW.JobReport`). The suites that pass through the stages and the wait of a controller were run after the change: `adw-flow`, `adw-ledger`, `adw-glm-builder`, `adw-task-controls`, `adw-gate-stage`, `adw-trigger`, `adw-workspace`, `adw-view`, `command-docstrings-429`, `agent-ledger-schema`.

## The limit of tokens in flight — `--max-tokens` (RFC-056) — on by default

The allowance of tokens of a task was checked **before a launch only**, and the use of a job was learned **at its end**: the build of the run `ebd9055c/229880c5` reserved 100,000 tokens and reported 27,588,752. A job of GLM **is held on what its provider itself reports while it runs**: the usage of each call of the model, known when the call ends.

**On by default since 2026-12-17**, by the decision of the user ("On after the live stop": the stop was seen on the real CLI that day, below). It was opt-in from 2026-12-15 (`--max-tokens` alone asked for it). Now:

| The task | What a job of GLM is asked for, and what ends it |
|---|---|
| with an allowance of tokens | Its stream, and the job is told to end at **what remains of the allowance** (at least 1). `--max-tokens <n>` says another limit, capped at what remains. In a flow the limit is that of the **stage** of the job, measured from the committed ledgers (below, "The limit of a job comes from the ledgers"); what remains of the allowance is the limit where none is measured. |
| without an allowance of tokens | Its stream (the events of the provider are named as they come); **nothing is counted in flight** and no limit ends the job: its deadline does, and what it reports at its end is charged. `--max-tokens <n>` is then the limit, uncapped. |
| `--no-token-limit` (either) | No stream: the CLI answers once, at its end, as before 2026-12-14. |

The estimate of a step (100,000 tokens by default) and the allowances are not resized.

A job of the loop of a flow that its limit ended is **asked again**, bounded at three times what it reported: the event `extended` is the record, and the loop is never blocked on it (`The engine recovers from its own failures`, (e); #739). A coach is measured apart by the reason it was asked (#738).

**What two live runs measured** (CLI 2.1.329 on glm-5.4; a read-only review of eleven small files; 19 s and 20 s; the recordings are kept as fixtures of shapes, `fixtures/glm/stream-recorded-2026-12-15.jsonl` and `…-2026-12-16.jsonl`, and replayed in the tests).

| Asked of the CLI | What its stream carries while the job runs |
|---|---|
| `--output-format stream-json --verbose` (2026-12-15) | The lines of the job (system, each message of the assistant, each result of a tool). **No usage**: the `usage` of every summarized message says 0. A limit of tokens held nothing: that run used 125,655 tokens under a limit of 50,000. |
| the same **with `--include-partial-messages`** (2026-12-16) | The raw events of the API too (`stream_event` lines), and **the usage of a call in its `message_delta`**, the event that ends the call: 24,502 + 25,211 + 26,058 = 75,771 tokens, the total of the final `result`. The `message_start` and the summarized lines of the same message say 0. |

So the usage of a call is known **when the call ends** — before the next one is paid for. A limit is held call by call.

```text
# a flow: the limit of the stage comes from the ledgers by default; --max-tokens says another
bun $B flow start --recipe research --input "…" --calls 3 --time-ms 7200000 --tokens 4500000 --route glm-auto \
     --max-tokens 500000        # or --no-token-limit: no stream, one answer at the end
# a job through the task controls: the same two flags
bun $B task job --id t1 --agents-dir $A --request s1 --route glm-auto --role build … [--max-tokens <n> | --no-token-limit]
```

```text
live: `research.1` 11:43:45: the provider is pid 48837 (glm, glm-5.4; role review), started 11:43:45 in /…/src.adw-d7c2fb97; its deadline is 11:48:45 (5 min after the stage began it) — a living pid says nothing of its progress; its usage is counted as the provider reports it (a lower bound), and the job ends at 30000 tokens when it reports that many
live: `research.1` 12:06:00: the provider's first event of the kind `stream_event/message_delta` (63 so far)
live: `research.1` 12:06:00: the provider reports at least 24502 tokens so far (81 % of its limit of 30000) — what came whole is counted; the turn in flight is not
live: `research.1` 12:06:04: the provider passed its limit of tokens (at least 49713 reported): it was told to end — the job will have no answer, and its usage is a lower bound
live: `research.1` 12:06:04: the provider ended with exit code 125 after 4 s — its limit of tokens ended it (SIGTERM)
research.1 ended with exit code 125 …; it reported at least 49713 tokens (it was stopped at its limit of tokens in flight: a lower bound); …
```

(The lines are those of the recording of 2026-12-16 replayed under a limit of 30,000, as the tests read them.)

**What decides the limit.** `--max-tokens <n>` asks for one: the limit is `n`, capped at what remains of the allowance when the task has one. Without the flag a job of a flow takes the limit of its stage, measured from the committed ledgers (in the engine's README, "The limit of a job comes from the ledgers"); where none is measured, the default of the table above holds: a task with an allowance of tokens holds what remains of it; one without has the stream and no limit. `--no-token-limit` asks for no stream and no limit. The flags are read from the command line: give `--max-tokens` again at a `flow resume`. **Codex is not metered while it runs**: its usage is known at its end; its job is bounded by its deadline, and what it reports then is charged. The saying of each job states which it is.

**How it works.** With a limit (or `--stream-usage` on the `glm` stage alone: the stream with no limit) the CLI is asked `--output-format stream-json --verbose --include-partial-messages`. Under a limit the output of the provider is looked at ten times a second (`ADW.Host.runObserved`). Of two kinds of line the host keeps **three numbers and an id**, nothing else: the raw event `message_delta` (its `api_message_id`, and the counts of its `usage`) and the summarized line `assistant` (`message.id`). A message is **counted once**, by its id, and what is kept of it is the most its lines said. The sum is what the provider reported of the job so far. When it passes the limit the job is told to end (SIGTERM, SIGKILL five seconds later): exit code **125**, status `limit-tokens`, no answer, and its usage written as **AT LEAST N tokens**; its receipt carries `stopped: token-limit`, the ledger settles it with what was reported (a lower bound), the settled line says `it reported at least N tokens (…: a lower bound)`, and the next request is held when the allowance is passed. With the stream and no limit only the kinds of the events are named, once a second: the host meters under a limit only.

**What is said, and where.** The start of a job (how it is bounded, and when it ends); `usage` lines and records when the usage reported reaches a mark (the first call, then each tenth of the limit); `stopped-at-limit`; the end (`over` gains `stoppedBy`; `byDeadline` is the deadline alone); `flow status` (`it reports at least N tokens so far (P % of its limit of L)`; JSON `live.usage`, `live.stoppedBy`). The kinds of the raw events are named as they come (`stream_event/message_delta`: a call ended); the result of a tool is `user/tool_result` (the first line of the user of a stream is the prompt). The end of a job that ended by itself above its limit says which of two things happened: the usage that passed the limit came as the job ended, with its answer; or the provider reported no usage while the job ran at all (`the limit of tokens in flight did NOT hold: …`).

**What is trustworthy in it, and what is not.**

- **A bound, not a hard cap.** The call in flight is not in the sum: a job passes its limit by at most about one call (in the test: stopped at 49,713 for a limit of 30,000, the second call being large). When the call that passes the limit is the **last** one, the job ends by itself with its answer (a race of milliseconds between the meter and the end of the CLI): the run of 2026-12-16 did so under a limit of 50,000.
- **A stream that carries no usage stops nothing.** Asked without its raw events (2026-12-15) the CLI says 0 in every message: the first call that ends without usage is said so at once (`the limit of N tokens holds nothing in flight — the job is bounded by its deadline`), and the deadline alone bounds the job. Messages whose usage cannot be read are counted (`unmetered`).
- The default estimate of a model step (100,000 tokens, `--estimate-tokens`) is not changed, nor are the allowances. Where no limit of its stage is measured, a job ends at what remains of the allowance of the task — by at most about one call more — so one job may still use the whole allowance (in a flow, the limit of its stage ends it sooner as a rule); it may no longer use many times it, as the build of `ebd9055c/229880c5` did. With `--no-token-limit`, or for a task without an allowance of tokens, a job is bounded by its deadline only.
- **A job that ends by itself without an answer** (a deadline, a crash) after the usage it reported passed the limit ends as `invalid-response` (exit 2) and keeps **no usage**, although the report of the job holds what the meter saw. What the ledger charges such a job is not decided (RFC-056, section 7); the fixture of 2026-12-17 replays it (`test/unit/adw-stream-recorded.test.ts`).
- Verified with the model three times. The first two runs verified the shape of the stream; **the stop itself was exercised live on 2026-12-17** (01:45 CST, off the peak; the same review under `--max-tokens 30000`): the first call reported 24,640 tokens, the second 25,440; the limit was passed there and the job was told to end — exit 125 after 14.7 s, no answer, its usage a lower bound (50,080), and the next request (`flow resume --retry`) was held `limit-tokens` with nothing launched. Its stream is the fixture `fixtures/glm/stream-recorded-2026-12-17.jsonl`.

**Privacy.** A line of the stream is read for an id and the counts of a `usage` object, and (for the kinds) for the `type` fields alone: a line, a record, a report or the status keeps numbers and kinds, never the text of a message or of what a tool returned. The raw stream stays where the answer of a job always stayed: the private standard output of the job (0600, in a folder 0700). The fixtures keep shapes only: under a key that names a kind, a bare identifier is kept; every other string is replaced.

**Found on the way.** (1) The answer of a streamed job is its `result` object, and `"type":"result"` is **not at its head**: the object begins with `duration_api_ms`, and its type comes 3322 characters in. Read at the head of the line only, it was missed: every real streamed job ended `exit code 2`, its usage unknown. (2) A job shorter than one look of its controller was said by its end alone: under a load its kinds were never named; the first reading of a report that is over says now, once and with its counts, what it holds.

**Tests.** `test/unit/adw-stream-recorded.test.ts` (11): the three recorded streams — the two first, replayed: without the raw events (the answer found again, the exact usage, the limit said not to have held) and with them (the job ends well under a limit above it; stopped after the call that passes it: exit 125, its usage a lower bound, the next request held; a flow: the lines, the journal, the status); the third (the job that was stopped live) by its shape and by the open point above. `test/unit/adw-inflight-limit.test.ts` (13): the meter against the stand-in — the stop at the limit, a message counted once, a flood stopped, an unreadable usage, privacy, print mode; `--max-tokens`; the default (a task with an allowance of tokens ends its job at what remains of it, and the next request is held; a task without one asks for the stream and has no limit, and `--max-tokens` is then the limit, uncapped); `--stream-usage` on the stage alone; codex not metered and said so. `test/unit/adw-live.test.ts` (14): the stream with its usage said as each call ends; the default in a flow (what remains of the allowance); print mode by `--no-token-limit`.

## The window of five hours of the plan, read before a launch — `--quota-limit` (RFC-056)

Every tab and every session of this machine share **one quota of five hours** of the GLM plan, counted in tokens (`docs/glm-usage.md`, sections 1, 9 and 10.2). A flow could launch a job into a window that is nearly used: the job would be refused by the provider after a few calls, or would take what the other tabs needed. From this change **before each launch of a job of GLM the engine reads the window**, says where it stands, and **holds the launch at 90 per cent used or more** (section 10.7 of that document: "Read the quota. If the entry of unit 3 is at 90 or more, wait"). Decided by the user on 2026-12-15 ("Add it").

```text
# the default: ~/.claude/settings.json gives the key of the plan; the address is that of section 10.2; 90 per cent
bun $B flow start --recipe research … --route glm-auto
bun $B task job --id t1 --agents-dir $A --request s1 --route glm-auto … [--quota-limit <pct>] [--quota-url <url>] [--quota-settings <file>] [--no-quota]
```

```text
the plan's window of five hours is at 9 % used; it resets at 08:43:25 UTC (in 3 h 52 min)
route glm-auto; glm/glm-5.4 (outside the peak hours, Wed 2026-12-16 19:43)
…
quota-window: the plan's window of five hours is at 93 % used; it resets at 08:43:25 UTC (in 3 h 52 min): the launch of `research.1` is held (--quota-limit 90) — resume the flow when the window has room
the hold is a record of the ledger; nothing was launched
```

**What it does.**

- **One request that calls no model**: `GET` on the address of section 10.2, with the key of the plan as a bearer. The key is read from the settings of the CLI (`env.ANTHROPIC_AUTH_TOKEN` of `~/.claude/settings.json`, or `--quota-settings <file>`) and is **sent to that address alone**: it is never printed, returned or kept. Of the answer four fields are kept: whether it could be read, why not, the **percentage of the window that is used** (a whole number), and **when it resets**.
- **Said before the launch**, on the standard output: `the plan's window of five hours is at 9 % used; it resets at 08:43:25 UTC (in 3 h 52 min)`.
- **Held at the limit**: `--quota-limit <pct>` (90 by default). The hold is a record of the ledger (`rule: quota-window`): nothing is reserved, nothing is launched, the exit is 6, and `flow status` says `held`.
- **It ends by itself**: the window fills again with nobody recording anything. So at every launch, and at every pass of a `flow resume`, an open hold of the window makes the engine read the window again. With room the hold ends (a record `resumed`) and the launch, or the run, goes on from where it stands; without room the run stays held and says where the window stands now. A job that does not go to GLM (Codex) reads nothing and ends such a hold: the window is not its own.
- **Where the plan is not set up** — no file of settings in the home and none given — nothing is read and nothing is said: the CLI of GLM could not run there either.
- **When a reading is asked for and cannot be made** (a file without the key, a file that cannot be read, the address does not answer in ten seconds, an answer of another shape) that is said — `the plan's window of five hours was NOT read (…): the launch is not held by it` — and **the launch is not held by it**. Nothing is invented in the place of a reading.
- `--no-quota` reads nothing and says nothing. In the shadow (`task job --shadow`) the window is read and said, and a launch that would be held is said so; nothing is written.

**What it is not.**

- The window is **shared**: the percentage is that of every tab and every session of the machine, not of the run. A run can be held by what others used, and a hold releases others' room as little as its own.
- The percentage is a **whole number**: a point is several million tokens (section 9: the refusals came after 0.37 to 1.0 billion tokens in a window). It says nothing of the tokens of a job; for those there is the limit of tokens in flight (the section before this one).
- The **address is in no page of Z.ai** (section 10.2): the meters of the community use it, and it can change with no notice. When it does, the launch is said not read, and nothing is held.

**Tests.** `test/unit/adw-quota-before-launch.test.ts` (6), with a stand-in of the endpoint that is a process of its own (`fixtures/quota/fake-quota.ts`: the shape of section 10.2, the percentage scripted through a file of state): the state said before the launch and the key sent to the address alone; the hold at 93 % (nothing reserved, one record), no second hold while there is no room, the hold ended and the launch made when there is room; `--quota-limit 95` and `--no-quota`; a window that cannot be read (no file of settings; an answer of another shape) holds nothing; a job of Codex ends the hold and reads nothing; a shadow writes nothing; a flow held at 93 % and taken to its end by a resume once the window has room. The real endpoint is not asked by the tests.

## `launch` — the door of a caller (SPEC-885, 2026-12-25)

Since SPEC-885 the engine is **the default** of the pipeline ([ADR-0337](../../docs/adrs/ADR-0337-adw-engine-default.md)): every caller comes through one door, written in PureScript (`ADW.Launch`), so that nothing is left to port when the TypeScript runner goes. The scripts `adw` and `adw:resume` of `package.json` and the skills `/adw-plan` and `/adw-implement` name it; the entry scripts of the old runner hand their words to it.

```sh
B=adws/engine/bundle/adw-gate.js
bun $B launch docs/specs/SPEC-885-adw-default-switch.md        # a graded run on a specification, in a detached tmux window
bun $B launch --plan "<a description>"                          # write and review a specification: it ends at planned
bun $B launch --resume 0f0e0d0c                                 # go on where a run stands
bun $B launch --dry-run <a specification or --plan …>           # the command of the engine and a preview: nothing is started
```

| The caller gives | The engine runs |
|---|---|
| A path of a specification that is in the commit the run starts from | A graded `implement`. Its criteria are pinned from the table `## Criteria` of the file (`rules/specs.md`): one by row, its ID and its text. |
| A description, with `--plan` | The recipe `planning`: not graded. The specification it writes stays **uncommitted** in the worktree of the run: no step commits. |
| A description, with `--recipe <name>` | That recipe, the description as its `--input`. Not graded unless `--graded` is given. |
| `--resume`, eight lowercase hexadecimal characters | `flow resume --id <workspace>`, with the flags of the caller and the bounds of the profile. |
| `--resume`, ten characters of a Crockford base32 ULID | The old runner: a workspace of the old layout keeps its runs whatever the switch says (RFC-056, 5.1). One line says so. |
| Any other flag of `flow` | Goes to the engine as given. |

**What is refused** (exit 2, nothing started; the message says what is missing):

- a description without `--plan` and without `--recipe`: a graded run is held to criteria pinned at its start, and none is invented;
- a specification without a table `## Criteria`, or with a table of no row; `--plan` with a file that is there (the engine reviews no specification alone: its review of one is the second step of a planning);
- a specification that is in the checkout and not in the commit the run starts from: what is not committed is not in the worktree of the run;
- a graded run whose base has no baseline of main, when the profile names a folder: the message names the command that makes it (`bun scripts/main-baseline.ts make --sha <sha>`) and the nearest ancestor that has one. `--baseline-of <rev>` names a commit that has one; it must be an ancestor of the base, or it is refused;
- a profile with a key nobody reads, or a flag that is not the operator's; a file that is not there;
- an id of another shape; a work given twice; a flag nobody reads. A flag of the old runner (`--remote`, `--watchdog`, `--chore`, `--model` …) is refused with the way back named.

**The profile of the operator: `adws/operator.json`.** The commands, the bounds and the allowances a run of a repository needs, so that a caller who gives only a specification gets what the three pilots had. `--profile <file>` names another; no file, no defaults.

- `flags`: an object whose keys are flags of the OPERATOR of `flow` (`--route`, `--calls`, `--time-ms`, `--tokens`, `--deadline-ms`, `--max-tokens`, the `--check-<name>` a recipe can have …), each with a string for its value. A flag given on the command line wins. The scope of a run (`--recipe`, `--input`, `--spec`, `--issue`, `--criterion`, `--id`, `--base`, `--repo`) is never the profile's. A check goes only to the recipe that has it: `--check-final` to a graded run, not to a planning.
- `baseline`: the folder where `scripts/main-baseline.ts make` writes `<sha>.json`. For a graded run the names in `<sha>.json` are written under the folder of the agents (`agents/baseline-<sha>.txt`) and given to the engine as `--baseline`, when the caller gives none.

The profile of this repository names: `scripts/adw-verify.ts` for the check of a round (the tests of the fix, each alone; the four typechecks; the red witness), the unit suite through `scripts/run-bounded.ts` for the final checks, a row alone through the same runner, `make -C docs/tmax tlisp.info` for the build before each round, 40 calls, 6 hours, 30 M tokens, a deadline of 60 minutes and an estimate of an hour for the final checks.

**tmux.** By default the run is detached in a window `adw-<HHMMSS>` of the session `tmax`, created if missing: a run lasts hours and a tool call of an agent minutes. With no server of tmux running, the first launch starts one (as the launcher of the old runner did). The command of the window carries the PATH of the caller: the server of tmux has its own. `--foreground` runs it here; `--session <name>` and `--window <name>` name others. `--dry-run` prints the command of the engine and runs `flow preview` with it.

**The switch: `ADW_RUNNER`.** `typescript` before a command hands its words to the old runner (`adws/adw-launch.ts`), in the place of this one: the way back. Not set, empty or `engine` is the engine. Any other value is refused. The same setting is read at the first import of each entry script of the old runner (`adws/adw-forward.ts`).

**Exit:** 0 launched, or done; with `--foreground` the exit of `flow` (0 done, 1 a step failed, 3 stopped or paused, 4 denied, 6 held); 1 tmux failed; 2 refused.

Tests: `Test.ADW.Launch` (13 cases: what the caller gave, the id of a workspace, the criteria of a specification, the profile, the flags a recipe can take, the words of a start, the baseline, the command of a tmux window, the words for the old runner) and `test/unit/adw-default-switch.test.ts` (29 rows: every caller through the door in a copy of the tree where the files of the old runner say so when they are loaded, the switch, the way back, an old script typed by hand, a resume, what a caller gets, what is refused, tmux with a stand-in, the tests classed, the texts). The stand-ins of these rows are in `fixtures/launch/bin/`: `tmux` that opens nothing, and `claude` and `codex` that are not the CLIs. They are first on the PATH of every command of that file: a stand-in stands in only under the name of the program.

## Run one issue on the engine — the short real pilot (RFC-056)

The engine is on `main` and, since SPEC-885, **the default**: `launch` (the section above) is how a caller runs one issue. This section is the command with every flag typed on the line, as the three pilots ran it (#484, #481, #499) and as a tab that wants each setting in its own hand still can. The record of the pilot is [ADR-0336](../../docs/adrs/ADR-0336-adw-engine-opt-in.md); the default is [ADR-0337](../../docs/adrs/ADR-0337-adw-engine-default.md).

The block below was run as it is written on 2026-12-22 (with `--check-alone`, #829), with the stand-in in place of the CLI of GLM (no model is called), the final checks a stand-in that fails with one failure the baseline has and one it lacks, and the command of a row alone a stand-in that answers the second green: the run said `verified: 2 failures: 1 in the baseline of main, 1 green alone (rows of chance): the receipt says exit code 1` and ended DONE. What is replaced when it is run so: `<N>` by a number, the two placeholders of the text by a sentence, the placeholder of the tests by `true`, and the three placeholders of the baseline, of the final checks and of the row alone by files of a private folder. The preview of the block is run by a row of `test/unit/adw-flow.test.ts` on the words of this file, as they stand.

One issue runs on the engine by the engine's own command, from the root of a checkout of `main`:

```sh
# A graded run: each round builds, checks, reviews and corrects the candidate; a verdict at 9 or 10 accepts it, and the
# final checks run once on what was accepted. A failure that main also has is allowed by name (the baseline), and one that
# the baseline lacks is first run ALONE by the command of the operator (--check-alone: a row that passes alone is allowed).
bun $B flow preview --graded --recipe bugfix --issue <N> --input "<what is wrong in #N, and what right looks like>" \
                    --criterion "C1: <what right looks like, so that a test can tell>" \
                    --check-verify "bun test <the test files of the fix>" --check-final "bun run test:unit" \
                    --check-alone "bun <a script of the operator that runs one row> {file} {pattern}" --deadline-ms 3600000
bun $B flow start   --graded --recipe bugfix --issue <N> --input "<the same text>" --repo . --route glm-auto \
                    --criterion "C1: …" --check-verify "bun test <the test files of the fix>" --check-final "bun run test:unit" \
                    --baseline "<a private folder>/baseline.txt" --calls 24 --time-ms 14400000 --tokens 2700000 --by coordinator \
                    --check-alone "bun <a script of the operator that runs one row> {file} {pattern}" --deadline-ms 3600000
bun $B flow status  --id <the workspace the start prints>        # where the run stands
bun $B flow resume  --id <the workspace>                         # after a hold, or a pause before the final checks
```

- The preview is refused when a word is missing, and starts nothing: run it first.
- **Give `--check-alone "<command>"` with `--baseline`** ("The engine recovers from its own failures", (g), below): the command of the operator that runs ONE row of the suite alone, with `{file}` and `{pattern}` in it. Without it a failure that the baseline has not blocks as it did before 2026-12-22, even a row that fails only in a whole run under load.
- **Give `--deadline-ms 3600000`** (sixty minutes) with them: the deadline of a job of a model is twenty minutes in the engine (`--deadline-ms`, default 1,200,000), a typed number, where its limit of tokens is measured from the ledgers. On 2026-12-22 the fix of #499 — a piece of 16 files, as its research sized it — was ended at twenty with its work half made, and reported no usage. The user chose sixty minutes for the next try ("Resume, longer limit", 2026-12-23); until the engine measures the deadline itself (#843), the block gives it.
- `--input` is ONE word of the command: write it between quotes. `--check-verify` and `--check-final` are the operator's commands, run in the worktree of the run with no shell: the first with the **targeted** tests of the fix, the second a heavy run (the engine takes the heavy lock before it).
- `--baseline <file>` is the failing tests of `origin/main`, one name by line ([how it is made](#a-failure-that-main-also-has-allowed-by-name--baseline-rfc-056-2026-12-17)). Without it a failed check fails, and `main` has failures of its own: a graded piece would stop at its first check.
- Start the flow as every test command of this repository is started, with a private `TMAX_SOCKET`, `TMPDIR` and `HOME`: the final checks are the unit suite.
- The checkout is **read, never written**: the run works in a worktree of its own. Do not start it in a checkout that is not at `main` without `--base <rev>`.
- On a weekday between 14:00 and 18:00 by the clock of Shanghai the model is `glm-5.3-flash`; outside those hours it is `glm-5.4`.

| Where the record goes | What it holds |
|---|---|
| `agents/<workspace>/runs/<run>/` | The run: `flow.json` (what it was given), `worktree.json`, `live.jsonl` (what was seen while each job ran), `p2-task/` (the ledger of the task, the receipts) and `stages/<step>/attempt-<n>/` (the prompt, the answer and the raw output of each job, **private**: 0600 in a folder 0700). |
| `agents/ledger/adw-<workspace>-<run>.jsonl`, `agents/ledger/adw-<workspace>.jsonl` | The committed record of the run and the links of its workspace, in the convention of [agents/ledger/README.md](../../agents/ledger/README.md). The flow stages and commits nothing: commit them with the landing of the issue. |
| `<repo>.adw-<run>/`, branch `adw/<workspace>-<run>` | The worktree of the run: the change the engine made, **uncommitted**. Whether the result was good is read there and in the answer of the review; the commit, the tests of the whole repository and the landing are the operator's. |

**What such a run is.** Three steps: a research that reads and is the plan of the fix, a fix that writes, and **the loop** (the check of the round, the verdict, and below 9 a coach and a correction). It ends VERIFIED (a verdict at 9 or 10, and the final checks passed on what was accepted), BLOCKED (a check that failed three times in a row with a failure main has not — the coach is asked at the second —, a verdict that does not stand, the same score three times, the cap of rounds: ten, one more by each reopening), FAILED (the final checks, with a failure main has not: `flow resume … --retry` then opens one correction more, "The engine recovers from its own failures", (f)) or HELD (an allowance ran out). Each job of GLM is bounded by its deadline (20 minutes) and by the limit of tokens in flight at the limit of its stage, measured from the committed ledgers — or at what remains of the allowance where none is measured (the estimate of a step stays 100,000 and is not resized). The window of five hours of the plan is read before each launch, and the launch is held at 90 per cent used or more. The exit code of the start is 0 when the recipe is done, 1 when the loop is over without a 9, 3 when it is paused, 6 when a hold ended it; `flow status` says which. After VERIFIED the change is in the worktree, **uncommitted**: the commit, the suite and the sweep compared with `main` by name, the commit check and the push are the operator's, as for every landing of this repository.

## Not in phases 1 and 2

The other stages and the orchestrators, the lock over heavy runs, process isolation, enforcement, any change under `adws/*.ts`. Shadow comparison with the TypeScript path was made by reading the code for the gate stage and not at all for the task controls. The token cost is printed as unknown: no log of #452 holds it, and the tool estimates nothing. The byte-compare of a rebuilt bundle in CI is not wired.
