---
adw_id: cbef832f
---
# RFC-056 — PureScript ADWs with deterministic scheduling and efficiency monitoring

**Status** — ACCEPTED on 2026-12-17, by the decision of the user ("Short real pilot"). The PureScript engine is on `main` and **since SPEC-885 it is the default** (`d72f715e`, 2026-12-25): its ten checkpoints (implemented 2026-12-13), the limit of tokens in flight and the reading of the window of the plan before a launch. Three real issues (#484, #481, #499) ran on it and each landed at 9. Every caller goes through its door, `adws/engine/bundle/adw-gate.js launch`. **The TypeScript runner stays in the repository, whole, as the way back**: `ADW_RUNNER=typescript` runs it (section 6). Its removal is its own piece, by the word of the user again. **Since SPEC-886 (2026-12-25) the engine goes on by itself**: a step that did not stand is asked again inside its three attempts, every recipe with a check is judged by name, and the bounds of the operator reach every job of a run (section 5.4; [ADR-0338](../adrs/ADR-0338-adw-engine-goes-on.md)). The records of the decisions are [ADR-0336](../adrs/ADR-0336-adw-engine-opt-in.md) (opt-in) and [ADR-0337](../adrs/ADR-0337-adw-engine-default.md) (the default).

**Decision requested** — Port all 28 TypeScript files under `adws/` to PureScript, including the launcher, status and watchdog. Give one program authority over stage transitions and resource use. Require evidence that the new process saves work without weakening verification before retiring the old runner.

**Background** — [ADR-0094](../adrs/ADR-0094-adw-pipeline-architecture.md), [RFC-020](RFC-020-adw-observability.md), RFC-036 (`RFC-036-agent-run-benchmarking.md`: a document that is not in the repository, as [RFC-048](RFC-048-the-pipeline-as-a-program.md) says), [project lessons](../learnings.md). RFC-048, *The agent pipeline as a program*, exists in Git at `8eda99cb:docs/rfcs/RFC-048-the-pipeline-as-a-program.md` outside this checkout. This proposal selects its §6.4 Q1 option (b), replaces the TypeScript launcher proposed in §4.7, and extends its scheduling and measurement rules. It can be evaluated independently.

## 1. What would change

A model can decide how to fix a defect. It cannot decide that a check is dispensable, start another grading round, reset a budget, or declare a run complete. Given the same initial state, policy and recorded observations, replay must produce the same decisions and reasons. Model answers, process results, elapsed time and machine load are observations. PureScript alone provides no guarantee of repeatability or savings.

There are two starting points.

* The [TypeScript orchestrator](../../adws/adw-plan-review-build-patch.ts) already schedules plan, spec review, build, test and patch review, handles retries and resumes, and has a full unit gate. [adw-test](../../adws/adw-test.ts) supports affected unit tests and an e2e track. Preserve these capabilities. Move the **full** e2e sweep to the final gate for the new graded workflow.
* Issue #452 used separate scripts in the `rfc054-u1` worktree. `GRADE/452/round.sh` starts one grader or coach. The order of work was in `RFC054-ORDER.md`. The suite wrapper refused an existing log name, which cannot enforce a run budget across renamed files. This was a different workflow from the TypeScript orchestrator.

At `535bfeaf`, the #452 record showed six scores (8, 8.5, 8, 7, 7.5, 9), four unit-suite logs for distinct revisions with 18 failures each, and a sweep with 60 passes and two failures. The user added insert-mode work after round three began. Round six graded `d2932a41`. The later test changes at `535bfeaf` need separate eligibility evidence under the proposed policy. The grade and the evidence review were separate. The latter caught a report describing in-process RPC checks as terminal-client runs.

Three earlier suite launches are candidates for savings under a final-only rule. A cache keyed by revision alone would have missed all three. Equal failure counts do not establish equal failures. The timestamps include waits, and the logs do not establish token cost. Treat this case as a replay fixture, never as a percentage forecast.

## 2. Conversion boundary

Keep the editor, T-Lisp, tmax-use, test sources and general repository scripts in their existing languages. No editor dependency, editor import, new daemon requirement or editor UI is proposed. Keep playbooks and templates as data. Replace the ADW import of `src/utils/task-either.ts` with PureScript types.

| Existing responsibilities under `adws/` | Proposed PureScript ownership |
|---|---|
| Three pipeline variants, pipeline and dispatcher runtime | ADW.Workflow defines allowed transitions and terminal outcomes. ADW.Policy holds versioned limits and required checks. |
| Plan, spec review, build, test, patch review, builder, reviewer, tester and patch reviewer | ADW.Stage owns typed requests, prompt construction and result validation. Grade and coach join this layer. |
| Agent, retry helper, process supervisor, live filter, heartbeat | ADW.Process owns child lifetime, output, cancellation and bounded transport recovery. |
| Workspace, worktree, spec frontmatter, GitHub and remote | ADW.Workspace owns identity, Git checks, recovery and remote ownership. |
| Launch, tmux launcher, status and watchdog | ADW.CLI owns invocation and projections. The watchdog submits observations to the same controller. |

Use a separate Spago project under `adws/engine/` with pinned compiler, package set and lockfile. Compile to JavaScript for Bun. Commit a reproducible CLI bundle so a checkout can launch without a compiler. CI rebuilds it in a clean directory and compares bytes. Keep compiler output and development dependencies local to the project. Test the bundle on the supported Bun versions before switching the entry point.

Use algebraic data types for states, events, check results and commands. The pure function `decide :: Policy -> State -> Observation -> Either Violation (Array Command)` proposes work. A pure event fold reconstructs state. A PureScript effect interpreter executes recorded commands. Prefer PureScript libraries. Allow small JavaScript foreign imports only for missing host primitives such as spawning a Bun process or acquiring a lock. Validate values at that boundary. No prompts, routing, retries, policy or persistent state in foreign code. Enforce an import allowlist and review every foreign export.

Preserve `bun run adw`, `adw:resume`, existing arguments, stage stdout protocols, exit semantics for equivalent outcomes, tmux and remote operation. Retain forwarding entry points for direct `.ts` invocations during migration. Before removal update package scripts, CI, launch templates, remote commands, skills, tests, README, CLAUDE.md and AGENTS.md together. Publish a mapping to the bundled CLI. No permanent TypeScript runner.

## 3. One owner of the workflow

Freeze the workflow variant, scope revision, base, acceptance criteria, grader identity, budgets and policy digest at start. Planning-only still ends at `planned`. The three-stage variant ends after build. Neither can claim verified completion. The full graded variant uses the following transitions. Standalone commands use the same guards and cannot advance another run by writing a file.

| State | Required evidence and next step |
|---|---|
| Plan and review | Resolve the spec and record each criterion as implementation, final evidence or explicitly deferred. Surface decisions affecting code before building. Preserve the planning lock, spec commit and isolated worktree. |
| Build or fix | Record the candidate commit. List every relevant writer, reader and lifecycle transition for each changed behavior, with a test or a reason for exclusion. A fix links findings to the affected entries. |
| Focused verification | Require a clean candidate, required typechecks, affected tests, targeted live checks and the agreed mutation matrix. Failed checks return to fix with the exact failure. Unknown coverage blocks readiness until resolved. |
| Grade | One independent review of the frozen candidate supplies both patch findings and a score. Require a verdict for each active criterion, stable IDs, severity and evidence. Reject missing, duplicate or unknown IDs. Do not run a second equivalent patch reviewer. |
| Coach | Below the bar, require a separate coach result tied to the verdict. For every finding require the defect class, all affected locations and the smallest class-wide correction. Update the coverage list, then fix and verify. |
| Final checks | At the first score of at least 9/10 with all required implementation criteria met and at most minor findings, stop grading. Acquire the heavy-run lock. Run the complete unit suite and complete e2e sweep once each on that candidate. |
| Evidence and disposition | Derive counts and execution modes from receipts. Evaluate final evidence once. Require all mandatory checks and acceptable baseline comparison. Report verified, blocked or failed. Landing remains a separately authorized action. |

A score of 9 with a blocking finding is inconsistent. Stop for adjudication. A changed candidate after acceptance loses its eligibility. A correction to generated prose alone can be regenerated from the same receipts without another code grade. Source or test changes require a new linked candidate and explicit disposition of the prior acceptance. No silent reuse of a verdict. A scope change records the user's decision, versions the affected criteria and invalidates dependent results. Keep prior spend and round history visible.

The controller owns the executable checks and their credentials. Workers receive separate scratch directories and only the tools for their roles. Reviewers see a frozen checkout and recorded live evidence. A worker requests heavy work through the controller. With unrestricted shell access a worker could run Bun directly. Enforced mode therefore requires process isolation that denies independent heavy launches and writes to controller records. If that isolation cannot be demonstrated, label the run observational and exclude it from enforcement claims. Do not widen the grader sandbox to run live editor checks.

## 4. Detect and correct wasted work

These are proposed defaults for the graded variant. Each intervention records the triggering observation, applicable rule, action and outcome. A budget exhaustion pauses for the user. It never lowers the bar.

| Signal | Automatic response | When to stop |
|---|---|---|
| Same eligible check requested twice | Join an in-flight request or reuse an intact passing receipt for an explicitly reusable check. Record the avoided launch. | Conflicting receipts or an unknown prior outcome block reuse. |
| Full suite or sweep requested early | Reject before spawning and identify the missing prerequisite. Outside the final gate offer only affected checks. | A confirmed out-of-band heavy run blocks certification pending reconciliation. |
| A criterion fails twice in the same scope | Require the coach to compare all locations in that class against the inventory. Require a regression test that fails on the previous candidate. | An unchanged candidate and unchanged unresolved findings cannot enter another grade. |
| A previously met criterion fails | Reopen it and add its regression test to every remaining focused run. | An unexplained removal or weakening of a criterion requires user review. |
| Three identical consecutive scores below the bar, or ten valid rounds without acceptance | Pause with score history, outstanding findings and spend. Preserve the last verdict. | Only a recorded user decision can resume a stuck grade. No automatic remedy across issues. |
| Provider unavailable, malformed verdict or missing coach | Retry a confirmed transient transport failure once with recorded backoff. Preserve attempt cost. | Invalid output, unknown execution state, a second failure or a grader change outside §4.2 requires review. No fabricated grade. |
| Machine busy or worker silent | Queue heavy work under one host lock, record wait time, check the owned process and heartbeat. | At the configured wait or stage deadline pause. Never start a second live owner. |
| Time or token budget approached | At 80% warn with remaining allowance. Reserve the next call's bounded allowance before starting. | At the limit, block new work. If usage is unavailable, report unknown and enforce time and attempt limits. |

Require finite stage deadlines, per-stage attempt limits including build and repair, and a total active-time cap in the run policy. Count failed attempts and retries across resume. A token cap is enforceable only for providers with bounded requests and reliable usage. Reject policies that require a hard cap on an unsupported provider.

**Safe reuse.** Default to running the check. Allow reuse within one run for deterministic focused checks only. Key by the input tree including tests and fixtures, base and selection, command and flags, toolchain and dependency digests, platform, declared environment and policy. Missing inputs, changed dependencies, a dirty tree or a missing artifact force a miss. Never cache grades, live checks, failures or final verification as reusable passes. Resuming a completed step reads its receipt.

**Final failures.** Compare test IDs and normalized failure signatures against a matching clean base with the same configuration. A missing baseline requires a separately recorded diagnostic run with its own allowance. Never infer a known failure from a count. New failures, missing tests, inconclusive results or disallowed baseline failures block completion. A fix or rebase invalidates affected evidence. A fresh final attempt needs a linked reason and a renewed allowance. Renaming logs or restarting cannot grant one.

### 4.1. Limit exploration and check existing tools

During the phase-one trial, an exploration subagent displayed roughly 142,000 tokens of activity before it was stopped. The builder reported using none of its results. The builder also started writing a JavaScript bundler before switching to Bun’s built-in bundler. These incidents motivate the following proposed controls. The displayed token count is neither a billing record nor a recommended limit.

1. **Set an exploration budget per task.** At task creation, reserve a share of the run’s active time and tool calls for investigation. Include a token allowance where usage is reliable. Charge searches, file reads and delegated investigation against the same task allowance across concurrent workers, retries and resumes. Reserve before dispatch and settle against observed usage. A child cannot obtain a fresh budget.
2. **Search narrowly first.** Start with the relevant symbols, paths, callers or failing tests. Before widening the search, record the unanswered question, the targeted search result and the additional scope needed. A repository-wide symbol lookup can be appropriate for finding every caller. Reading the entire repository requires a separate justification.
3. **Require a reason to delegate.** Before spawning an optional subagent, require a distinct question, a reason the current worker cannot answer it efficiently, a bounded scope, an expected result and a stop condition. Reject missing or duplicate assignments before dispatch. Record whether the parent used the result and link the decision or artifact it informed. Mark use unknown if no evidence exists.
4. **Check existing tools before building infrastructure.** Inspect relevant project scripts, installed tools and runtime capabilities. Record the requirement, the simplest existing option tried and any concrete gap. For bundling, try `bun build --target=bun` on the actual entry point. If it works, use it. If a custom tool or new dependency is still proposed, send the gap and proposed change to the coordinator for review before proceeding.
5. **Escalate at the limit.** Warn at 80% of any exploration allowance. When the next action cannot fit, block further exploration, checkpoint and send the user the spend, findings, remaining question and smallest proposed extension. The user can narrow the task, grant a bounded extension or stop. Record the decision before resuming. Preserve completed work and prior charges.

In shadow mode, report what the controller would have blocked. Enforced mode requires mediated tool and subagent launches. Where the host cannot observe or restrict an action, report the coverage gap. A changed-file alert can flag unexpected infrastructure for review, but cannot establish that the check happened before work began.

### 4.2. Choose a provider before an automatic job starts

For a Codex-first job, read the Codex quota windows (the document `docs/openai-usage.md`, which is not in the repository) before reserving the next new request. Keep Codex while capacity remains. A confirmed exhausted window authorizes GLM for that request. A low balance, missing quota, an expired reading, a generic rate error or a failed login cannot authorize a provider change. Check again on the next job so Codex resumes when capacity returns.

| GLM dispatch time in Shanghai (UTC+8) | Automatic model |
|---|---|
| Monday through Friday from 14:00 inclusive to 18:00 exclusive | `glm-5.3-flash` |
| All other times, including weekends | `glm-5.4` |

Use this table both for Codex fallback and for jobs explicitly routed to automatic GLM selection. [Z.ai publishes the peak window](https://docs.z.ai/devpack/notice/usage-revision). The model choices are the user's scheduling policy. The exact savings of the Legacy V1 plan (the document `docs/glm-usage.md`, which is not in the repository) are unknown.

A fixed model remains pinned. For an automatic review the recorded routing policy authorizes this specific exception to the grader-change rule. Record the selection time, model and reason and preserve the role's permissions. Never relaunch a started job to change providers. Keep its original identity, cost and outcome across resume. A shadow decision starts no model and changes no state.

## 5. Durable execution and monitoring

### 5.1. Identity and continuity

The user selected short random IDs without slugs. A **workspace** identifies a piece of work across its lifetime. A **run** identifies one execution within it. An **attempt** identifies one dispatch of a stage in that run. An issue can have several workspaces, a workspace can reference several issues, and work can start without an issue.

| Event | Identity rule |
|---|---|
| Start work | Allocate the workspace before drafting the first RFC, ADR or spec. |
| Start a workflow again | Allocate a new run in the same workspace, leaving earlier evidence intact. |
| Resume a run | Keep its ID, journal, reservations, spent budget and attempt history. |
| Retry a stage after a failure | Allocate the next attempt. A duplicate request is a lookup, never a retry. |
| Split an RFC into separate implementation efforts | Give each independent effort a workspace. Record the parent ID and link each child back to the shared RFC. |

Generate workspace and run IDs independently from four cryptographically random bytes encoded as eight lowercase hexadecimal characters. Create the directory exclusively and retry collisions within a finite bound. Never reuse an occupied directory. Descriptions, issue numbers, repository, branch and dates belong in metadata. Record instants in UTC. Sort by recorded creation time with a stable tie-breaker, since the IDs encode no date.

Keep existing ten-character [TypeScript workspace IDs](../../adws/README.md) and their `adw-state.json` files intact. An opt-in workspace has its own layout. The legacy runner continues to own legacy runs. Since SPEC-885 the door of the engine reads the shape of the id: a resume of a ten-character id goes to the legacy runner whatever `ADW_RUNNER` says. Before cutover, migrate spec discovery, status and watchdog ordering together. Do not pass a new ID to a legacy dispatcher expecting a ULID timestamp.

### 5.2. A workspace on disk

The following IDs are examples. Names below describe the logical grouping of the evidence. A provider may add its own private files.

```text
agents/a3f2b761/
  workspace.json
  relationships.json
  runs/f71c294a/
    run.json
    p2-task/
      ledger/
      receipts/
    stages/build/attempt-001/
      attempt.json
      private/
        job.json
```

Checkpoint 4 stores each ledger entry once. The CLI derives the journal, usage totals and summary on demand. From the opt-in checkout, use the following commands with the actual workspace and run IDs. Omit `--run` to inspect the latest run by recorded time.

```sh
B=adws/engine/bundle/adw-gate.js
bun "$B" ws show --agents-dir agents --id a3f2b761
bun "$B" run show --agents-dir agents --id a3f2b761 --run f71c294a --json
```

Keep the files needed to reproduce an attempt with that attempt. Protect prompts, model output and logs from creation. Exclude private data from the summary and committed history. Rebuild the summary and usage totals from durable evidence. Count each settled attempt once, including failed attempts, and keep estimates separate from reported charges. Missing usage remains unknown.

### 5.3. Document links

TAC-6 carries the same ID through plan templates and the documentation stage. tmax carries it in Markdown frontmatter while preserving existing RFC, ADR, SPEC, BUG and CHORE numbers and filenames. An example of the metadata on a specification follows.

```yaml
---
adw_id: "a3f2b761"
related_adws: ["b812cd34"]
issues: [412]
rfcs: ["RFC-056"]
adrs: ["ADR-0241"]
specs: ["SPEC-143"]
---
```

The origin and related workspace IDs are strings even when every digit is numeric. Issue and document lists above illustrate optional references. Populate known associations only. Never invent an issue, create a self-reference or replace existing author metadata.

* On creation, the runner records the originating workspace in `adw_id`. Explicit registration covers a document created outside the runner. For a document predating this feature, registration establishes its first recorded association.
* Subsequent workspaces append their own IDs to `related_adws` once. Preserve the origin, existing YAML, any quoted `goal`, body, and document number. Refuse conflicting or malformed metadata without truncating the file.
* Record the inverse link from the workspace to the document. Repeating a registration must converge on the same result, including after an interrupted update. Restrict writes to the intended repository and attributable documents. A read-only review or shadow operation may never stamp a file.
* When an authorized workflow creates a commit, include the trailer `ADW-ID: a3f2b761` with its actual workspace ID. Carry the same ID into an authorized pull request or issue update. Creating a workspace never authorizes publication.

For an existing document, run the following from the repository root with the opt-in bundle. This example uses the workspace allocated for this RFC. Verify the document and its inverse link with `ws show`.

```sh
B=adws/engine/bundle/adw-gate.js
bun "$B" ws stamp --agents-dir agents --id cbef832f --repo . --path docs/rfcs/RFC-056-purescript-adw-efficiency.md
bun "$B" ws show --agents-dir agents --id cbef832f --json
```

Automatic registration applies to new documents under `docs/` from successful build jobs in a dedicated checkout. Use `--no-stamp` when sharing a checkout with other writers. A before-and-after comparison alone cannot distinguish concurrent authors. Register later edits or documents created outside the runner explicitly. Checkpoint 4 records issues and artifact paths in the workspace. Additional lists in the example are optional document metadata.

### 5.4. Recovery and monitoring

Write a versioned append-only journal for each run. Hold an exclusive owner lease with a generation number. The local launcher and remote runner must agree on one authority before dispatch. Refuse stale generations. Persist a command reservation before spawn, then attach the process identity, terminal result and artifact hashes. Checkpoints are atomic projections of a journal position. Replay checks sequence, digests and candidate identity, then validates the Git worktree against its registered branch and base.

A crash between spawn and receipt is ambiguous. Reattach to a verified process or recover its durable result. Otherwise pause for reconciliation. Never promise exactly-once external effects. A watchdog can flag a stale run but cannot duplicate it. A forced resume records the override and invalidations without deleting history or refreshing budgets.

Each event includes run, scope, sequence, stage, round, attempt, candidate, policy, command ID, timestamps, measured duration, result, reason and artifact references. Add provider, model, input/output/cached tokens and price schedule when known. Store hashes of declared non-secret configuration. Exclude credentials, raw prompts and private file contents from metrics.

Extend status with a human view and versioned JSON. Show current owner, last heartbeat, next permitted action, blocking reason, elapsed and active time, queue and user wait, grade trend, unresolved and reopened criteria, check executions, reuse, remaining budgets and evidence links. Project from the journal so a future editor view can consume the same data. Generate the final report from receipts distinguishing RPC, terminal-client and isolated editor runs. A report mismatch blocks the report and identifies the receipt to correct.

**Since SPEC-886 (2026-12-25), the engine goes on by itself.** A step that did not end well is asked again BY THE ENGINE while a try of its three remains — a job of a model whose deadline ended it, that failed, whose answer could not be read, that crashed; a research whose structured end does not stand; the jobs of the loop; a check that was killed, or that failed where no baseline of main tells a row of load from a row of logic — and the next try is told what was wrong. What a bound of the operator or its configuration ended, a denial, a hold and every third try stop the run; the first line of the block says why and the way, and every report names the retries the engine made. A run keeps the flags of a job it was given, and its ledger names the deadline each job had. Every recipe that has a check is judged by name against the baseline of main and a row alone, graded or not. [ADR-0338](../adrs/ADR-0338-adw-engine-goes-on.md); the rule is in the README of the engine, "The engine goes on by itself".

| Measure | Definition |
|---|---|
| Time to acceptance and completion | Start to first eligible grade and start to verified finish. Report wall time separately from active intervals, queue and user wait. Union overlapping active intervals. |
| Repeat share | Failed criterion observations with a prior failure divided by all failed observations for the same criterion versions. Report reopened criteria separately when a pass intervened. |
| Verification waste | Count early or duplicate launches and sum their worker minutes. Report rejected requests separately. A cache hit is not measured time saved. |
| Exploration | Show allowance, reservations and actual usage per task. Count widened searches, delegated investigations used, unused or unknown, tooling exceptions and budget interventions. |
| Model use | Break down calls, retries, tokens and provider-reported credits by provider, model, role and attempt. Separate building, exploration, monitoring, review and correction. Count each call once even when a parent reports child usage. Show missing coverage and estimated cost separately. |
| Quality | New failures, skipped required checks, invalid approvals, reopened issues and regressions within 14 days. Include blocked and abandoned runs in cohort totals. |

### 5.5. Searchable history after archiving

Checkpoint 5 extends the [RFC-036 ledger](../../agents/ledger/README.md). The private run directory supports resuming work. The Git-tracked ledger preserves enough evidence to find and understand a run after that directory is archived.

* Keep the workspace ID and run ID together. Record known issue numbers, document paths, parent, child and related workspaces, commit references, decisions and results. A commit link alone says nothing about review, acceptance or deployment.
* Append new evidence in order. Replaying a completed request or synchronizing twice must leave prior records intact and count usage once. Corrections and later links add evidence. Report invalid history and incomplete writes visibly.
* Store only the public fields needed for lookup and accounting. Keep raw prompts, model replies, local paths and command output private. Preserve missing measurements as unknown. Never infer a successful test, landing or approval from a job exit code.
* Search the retained JSONL directly by workspace, run, issue, document, commit or result. Human and JSON views must agree. A query, status check or shadow run makes no changes.
* Include the ledger in the authorized Git change before archiving. The runner does not stage, commit, publish or delete the private workspace. Prove retention by querying a clean checkout containing only the durable records as run data.

The opt-in CLI writes `agents/ledger/adw-<workspace>-<run>.jsonl` for each run and `agents/ledger/adw-<workspace>.jsonl` for workspace links. The following queries work on the opt-in branch with this RFC’s retained workspace record.

```sh
B=adws/engine/bundle/adw-gate.js
bun "$B" ledger show --adw cbef832f --json
bun "$B" ledger search --doc docs/rfcs/RFC-056-purescript-adw-efficiency.md
```

Use `ledger sync --id <workspace>` after changing document links or recovering an interrupted write. Use `ledger link --id <workspace> --run <run> --sha <full-commit-id>` for a verified Git reference. Use `ledger end --id <workspace> --run <run> --by <operator>` only when dispatch is finished. Ending a run prevents more launches in it. Search matches the fields present on each event. A later link leaves earlier events unchanged.

The durable record is a summary. Keep private files for resuming, investigating detailed approvals or inspecting raw receipts. Writer coordination is local to one machine.

### 5.6. Worktree isolation

The December 13 decision selects Git worktrees for workflow execution. Start each run from a pinned commit in its own registered worktree. Keep the source checkout and sibling runs untouched. Validate the path, branch, recorded base and Git registration before resuming. A missing or mismatched checkout stops dispatch. Never fall back to the caller’s checkout.

Worktrees separate edits and indexes. They share Git objects, refs, configuration and host privileges. Keep existing provider permissions. Use only trusted repositories, workflow settings and check commands. A trigger may supply data but cannot select an arbitrary executable or grant permission to publish.

### 5.7. Recipes and the review loop

Use `flow recipes` to list the eight workflows. Research, RFC drafting, planning, implementation, bug fixes, patches, documentation and full delivery share the same job controls. Use `flow preview` before `flow start`. A new run owns a branch and a worktree. Use `flow status` for the recorded result and `flow resume` to continue after resolving a hold.

With `--graded`, pin each criterion and specify both the focused and final commands. The controller snapshots the Git tree using a private copy of the index, including tracked files matching ignore patterns. It verifies the candidate, reads a structured verdict and calls for correction below 9. A passing grade requires met criteria and no major or blocking findings. Final checks run once on the accepted tree. A changed tree invalidates the result. Verification applies to the supplied checks only. The operator still selects the required suite and compares failures against a clean base. Approval to land remains separate.

The #402 pilot used workspace `1966000a`. Its accepted run `e2aea41e` ran an independent check and 13 targeted tests. The local patch commit `c6da3d37` has the exact reviewed tree. Query the ledger with `ledger search --issue 402` or `ledger search --commit c6da3d37` in the opt-in checkout. These are local records. No GitHub issue was changed.

### 5.8. Documentation after acceptance

Add `--docs` and `--check-docs "<command>"` to a graded workflow. A read-only job assesses the accepted change and names the affected documents, including indexes, with reasons. It can also propose an ADR. No impact ends the step without a writer. Otherwise the writer must update the named documents and create exactly one new ADR if requested. A Git tree comparison rejects missing, deleted and unrelated paths. The validation command has a separate receipt. Keep both the verified code tree and the tree with documentation. Use the operator's judgment to assess accuracy and omissions.

### 5.9. Local triggers

Use an operator-owned `agents/triggers.json`. `trigger list` shows configuration. `trigger check` previews a delivery without side effects. Only enabled configurations can start a workflow with `trigger run` or evaluate the due periods with `trigger tick`. Each delivery or scheduled period is claimed on disk before dispatch. Inspect failed claims before any manual retry. Keep this state when restarting the runner.

The GitHub input is a local envelope containing the delivery ID, event name and payload. A trusted caller must authenticate and authorize deliveries for the intended repository. GitHub text is passed to the model and can influence it. Restrict inputs to trusted authors and review the local check commands. Worktrees do not confine arbitrary code. The CLI installs no receiver or scheduler. An external timer must call `trigger tick` for unattended scheduling. Hourly and daily schedules use Shanghai time and do not replay old missed periods.

### 5.10. Read-only ADW view

Open `M-x adw` in tmax on the opt-in branch. The current project supplies the default ledger. Use `M-x adw-add-project-root` for another project. Press Enter on a run to inspect progress, usage, cost and review history. Press `g` to refresh, `r` to toggle one-second follow and `q` to go back. Closing the view stops follow.

The committed ledger remains readable after archiving. Full review and documentation journals require the private run folder. Unreported credits display as unknown. An absent end record does not prove the process is running. Older records can group successful checks with jobs lacking an explicit outcome. Since `baa823e6`, only holds or denials count as blocked.

### Local verification on December 13

The coordinator verified a clean export of `2feecae4`. All 232 PureScript cases and 272 focused Bun tests passed. Both CLI bundles rebuilt identically. The application build, TypeScript checks, M-x playbook and editor smoke test passed. A private compiled editor opened the three pilot ledgers, followed the accepted run into its review journal and returned to the original buffer. This was a targeted verification. The full editor and end-to-end suites, legacy parity and production rollout remain separate.

## 6. Migration and proof

### Checkpoint roadmap

| Checkpoint | Deliverable |
|---|---|
| 4 | Random workspace and run IDs, stage attempts, private evidence, generated summaries, and RFC, ADR and spec links. |
| 5 | Extend the [RFC-036 ledger](../../agents/ledger/README.md) with durable references to related workspaces, commits and results. Preserve searchable history when local runs are archived. |
| 6 | Compose research, RFC, planning, implementation, bug fix, patch, documentation and full delivery workflows from the same independently callable stages. |
| 7 | Automate the build, verify, review and correction transitions with the limits in sections 3 and 4. |
| 8 | Assess documentation impact after acceptance, update affected manuals and indexes, and propose ADRs for architectural decisions. Preserve the originating IDs. |
| 9 | Add GitHub and scheduled triggers. Deduplicate events before starting workflows. |
| 10 | Provide an ADW view inside tmax for navigation, progress, cost and review history. |

### Migration sequence

1. Inventory the 28 files, callers and persisted schemas. Capture CLI and recovery fixtures for all variants, including remote handoff, interrupted worktrees and completed-with-gaps states. Record a baseline with the existing runners. Keep per-tab and TypeScript results separate.
2. Build the isolated PureScript project and replay recorded observations without spawning workers. Compare decisions against fixtures. Explain intentional changes, especially the single graded patch review and deferred full sweep.
3. Port process, workspace, launch, status and watchdog behavior. Run the new scheduler in read-only shadow mode. Only the current runner can execute. Compare each proposed intervention to actual work.
4. Pilot opt-in new workspaces. Pin each workspace to its runner generation. Keep existing runs on the old runner until drained. Roll back by routing new work to the old runner and pausing affected new runs. **The route is one setting since SPEC-885:** `ADW_RUNNER=typescript` before any command sends it to the old runner; unset, empty or `engine` sends it to the engine; any other value is refused. Never let both runners resume one workspace.
5. Switch defaults only after the gates below pass. Archive the old runner for legacy recovery, remove compatibility shims after all callers migrate, and verify no TypeScript source remains under `adws/`.

**Required tests before cutover**

* Force a collision during ID allocation. Start two runs, resume one, repeat a stage and confirm the original receipts and totals survive. Verify ordering with mixed legacy and random IDs.
* Create an RFC, ADR and spec under one workspace and link a second workspace twice. Verify both directions, exact preservation of unrelated fields and body, and no writes on malformed input or shadow. Recover the same links after an interruption.

* Replay #452 with a scope change, repeated lifecycle findings, a grader change and four distinct suite requests. Assert the three early requests are denied, the grader change requires a decision, and only the eligible final candidate receives a suite allowance. Use recorded observations for this simulation. It cannot predict how a different grader would have scored.
* Inject duplicate requests, simultaneous resumes, renamed logs, a crash on either side of spawn, a corrupt receipt, a changed base and a missing worktree. Assert no duplicate heavy process and no false pass.
* Exercise the score cap, stalled grades, absent coach, invalid verdict, repeated and reopened findings, missing usage, budget exhaustion and a scope revision. Verify the exact next action and persisted reason.
* Replay concurrent exploration requests at the warning threshold and across a restart. Verify that reservations cannot overspend the shared allowance, missing token data stays unknown, and a recorded extension grants only its stated amount.
* Try a broad read without a prior search, a duplicate delegation and a custom bundler when Bun succeeds. Verify the proposed interventions in shadow mode and refusal before dispatch in enforced mode. Also test a justified wider search and a tooling gap approved by the coordinator.
* Prove that a worker cannot bypass the heavy gate in enforced mode. Verify private home, socket and temp paths, cleanup and independent grading. Exercise a real terminal-client receipt and an RPC-only receipt.
* Compare old and new CLI fixtures, build the editor without the ADW toolchain, rebuild the bundle and run the repository checks. Require zero skipped mandatory checks, duplicate final launches or unauthorized completions.

These tests are required before **the default switches to the engine**, not before the landing of the engine on `main` (2026-12-17).

**State of these tests on 2026-12-17.** A census, read only, by the order of the nine bullets; the files are named so that each claim can be read.

| Bullet | State | Where |
|---|---|---|
| 1 — ids and runs | Present, for all but one thing: no test orders a **list** of workspaces of both kinds together (the engine has no command that lists them). | `test/unit/adw-workspace.test.ts`, `adws/engine/test/Test/ADW/Workspace.purs` |
| 2 — documents and links | Present. | `test/unit/adw-workspace.test.ts`, `test/unit/adw-ledger.test.ts`, `adws/engine/test/Test/ADW/Document.purs` |
| 3 — the replay of #452 | Present. | `adws/engine/test/Test/ADW/Issue452.purs` |
| 4 — duplicate requests, resumes at once, crashes, a bad receipt, another base | Present, but for **renamed logs**: nothing renames one. | `test/unit/adw-gate-stage.test.ts`, `test/unit/adw-task-controls.test.ts`, `test/unit/adw-flow.test.ts` |
| 5 — the cap, the stall, the coach, a bad verdict, findings, usage, the budget, a revision | Present. | `adws/engine/test/Test/ADW/Rules.purs`, `test/unit/adw-flow.test.ts` |
| 6 — requests at once at the warning line, across a restart | Present, in two rows. | `test/unit/adw-task-controls.test.ts` |
| 7 — a broad read first, a delegation twice, a tool | Present for the controls. **Enforced mode is not built** (bullet 8). | `test/unit/adw-task-controls.test.ts` |
| 8 — a worker cannot pass the heavy gate in enforced mode; private paths; cleanup; grading apart; two kinds of receipt | **The parts that protect the machine are present** (2026-12-23, step 9 of the order of the engine, "Safety ones first"): a private home, socket and temp folder for every request, made by the wrapper and removed when the command has left nothing in it, and the pairs of wrappers that died are swept by the next request (`adws/engine/README.md`, "The private pair of a request"); the CLI of a model gets the environment of a worker and nothing else of the starter's (`adws/engine/README.md`, "What a worker sees"); a review and a coach read a FROZEN CHECKOUT of the candidate the round pinned, released when their job has settled (`adws/engine/README.md`, "A review reads a frozen checkout"). **Still missing:** a worker cannot bypass the heavy gate in enforced mode (enforced mode is not built: section 7 asks a demonstration first, #507), and the two kinds of receipt (a real terminal-client receipt and an RPC-only receipt). | `test/unit/adw-private-folders.test.ts`, `test/unit/adw-worker-isolation.test.ts`, `test/unit/adw-frozen-review.test.ts`; enforced mode and the two kinds of receipt stay under #507 |
| 9 — old and new CLI fixtures; the editor built without the ADW toolchain; the bundle rebuilt and compared | **The three are missing**: the first was done by hand on 2026-12-13 and is not a test; the compare of the bundle is not wired, and CI has no job of the engine. The rest of the bullet is present. | `test/unit/adw-flow.test.ts`, `test/unit/adw-replay-bundle.test.ts` |

None of the missing tests was written for the landing. They are for the user to order.

**The short real pilot.** Decided by the user on 2026-12-17, in place of a measured comparison of cohorts:

1. The engine lands on `main` as **opt-in**, and the TypeScript runner stays the **default**.
2. **Three real issues** run on the new engine.
3. The **default switches** to the engine after them, if nothing broke. That switch is another piece, by another word. DECIDED on 2026-12-25 at 00:55, "Switch first, remove later": the default switched ([SPEC-885](../specs/SPEC-885-adw-default-switch.md), [ADR-0337](../adrs/ADR-0337-adw-engine-default.md)); the removal of the TypeScript runner is its own piece, later, by the word of the user again.
4. The estimate of a step (100,000 tokens) and the allowances are **not resized**.

Inside the engine, the limit of tokens in flight is **on by default** since the same day ("On after the live stop"): one live run on the real CLI showed the stop (the first call reported 24,640 tokens, the second 25,440; the limit of 30,000 was passed there and the job was told to end — exit 125 — and the next request was held). A job of GLM asks for its stream, and a task with an allowance of tokens holds what remains of it; `--no-token-limit` keeps one answer at the end. A stream with no limit — a task without an allowance of tokens — names the events of the provider as they come and counts nothing in flight (decided by the user the same day: "Name events only"). How to run one issue on the engine while the default stays is in the README of the engine, under "Run one issue on the engine".

**The parts that protect the machine come first.** DECIDED on 2026-12-17 ("Safety ones first"): the isolation of a worker, private folders (home, socket, temp), cleanup and grading apart — the parts missing in bullets 7 and 8 of the census above — are written **before the default switches**. Enforced mode waits for the demonstration the first line of section 7 asks for; the rest of the missing tests are tracked by issue #507.

## 7. Decisions still open

* Which host isolation mechanism can enforce the worker restrictions on both local and remote runners? Demonstrate it before enabling enforced mode.
* Which time and token allowances fit small fixes and large features? Derive them from the baseline before the pilot. Measured in the pilot on 2026-12-17 (not a decision on the defaults): a run of one issue on `tmax` used 3.3 M to 5.2 M tokens in 24 to 50 minutes; the user sized the runs of the pilot ("Run #484 again, sized": 30 M tokens by run, 4 M by a job, 40 calls, 6 hours).
* DECIDED on 2026-12-17, "Allow, by name" — the line that stood here ("Should an unchanged baseline failure permit a verified result? Until explicitly allowed, report it as blocked and retain the comparison") is replaced: a failure of the test run of a piece that GitHub `main` also has, compared **by name** with the baseline of `origin/main` (the same command, run once on it behind the gate; its failures kept in the record of the workspace), **does not block**: the piece is verified when those are its only failures. Any **new** failure blocks, as before. A count is never compared: a name is, or nothing is allowed. In the engine: `flow start … --baseline <file>` (`adws/engine/README.md`, "A failure that main also has, allowed by name"). A baseline that cannot be read blocks and says so.
* DECIDED on 2026-12-17, "A build step in the engine" — what the first run of #481 raised: its review made "the built manual (`docs/tmax/tlisp.info`) was not rebuilt" a **major** finding, which no build of a model can mend (a build has no shell); the coach prescribed the `make` to a build without a shell, the correction changed nothing, and the loop ended `candidate-unchanged`. A graded loop now takes a command of the **operator**, `--check-build "<command>"`, that runs in the worktree after the fix and after each correction, **before** the round pins its candidate, checks it and reviews it: what is reviewed is the built tree. A failure goes to a correction told by what the build printed; twice in a row the loop is **BLOCKED** (`build-failed-twice`). Without the command nothing changes. In the engine: `adws/engine/README.md`, "A build before each round". Since 2026-12-20 (the bullet "Make it self-healing first", below) the second failure in a row asks the coach and the loop is blocked at the third (`build-failed-thrice`).
* BUILT on a recommended option, not yet decided by the user (2026-12-18; the tab `work-adw-056` posted it as its question 3 and went on with the recommendation, as the lead's rule of the day before asks): **the checks of a round are told to the review, the coach and the correction.** No step of a model has a shell, and a review told nothing of the check of its round judges "nothing was run": a major finding of #484 was that, while the check's receipt held 183 green tests; and the review of the second run of #481 scored 5 with its three criteria marked not met, while the check of that round had run seven test files (233 pass, 0 fail) and both typechecks — "the score stands for that, not for a defect I observed". The prompts of the loop carry now a section, "The checks of this round, as they ended": the command of each check, its exit code, what the loop made of it, and the end of what it printed. In the engine: `adws/engine/README.md`, "The checks of the round are told to the review, the coach and the correction". Since 2026-12-20 (the bullet "Make it self-healing first", below) what a check printed is carried whole, or by a window of it when it is long (#556).
* DECIDED on 2026-12-20, "Make it self-healing first" (a dialog `/ask-user-question` of the lead, after the pilot of #484, #481 and #499: two landed, one failed twice): the engine recovers from its own failures, in four changes, each proved by a row that was red without it. (a) **It diagnoses before the block** (#560, #556): a check or a build of the operator that fails a second time in a row goes to the coach, which reads what was printed (the whole of it, or a window of it when the log is long); one correction follows the plan; the loop is blocked at the third failure. (b) **A fix proves itself before its review** (#562): `--check-prove "<command>"`, a command of the operator, runs right after the step that writes; when it fails, that step is tried again, told what the proof printed, and no round opens while it fails. (c) **It resumes and never restarts** (#519, #559): a blocked loop is reopened in place by `flow resume … --retry` (one round more on the candidate that is in the worktree, at most three times in a run); a step tried again is told its try before; a new run beside a blocked one is refused unless `--fresh` is given. (d) **It measures, sizes, and names a blocker outside the issue in its report** (#561, #563): the research ends with a structured part (the facts and how to measure them, the size and its pieces, the blockers); a fact not measured is carried to the step that writes; a piece over 5 files or 200 lines is split and the run does the first; a blocker outside the issue is named in the report of the run, which goes on (the user, 2026-12-20: "Report only"). **The limit of a job comes from the ledgers** (#555, #559): `flow limits` reads the committed ledgers by stage, a job without `--max-tokens` takes the limit of its stage (the most × 1.5, rounded up to a thousand), and `flow preview` says what the runs of a recipe needed (the time a unit took is read from the two stamps of its records in the ledger: `wall-minutes` is a clock). A refusal names the ways that REMAIN in a run: `--retry` while a try or a reopening is left, `--fresh` always. DECIDED by the user on 2026-12-20 at 17:27 (SPEC-560, Q-1 to Q-5): a blocked loop is reopened in place; a blocker outside the issue does not stop the run ("Report only": the run goes on and names it in its report; filing stays by hand); the margin and the folder of the ledgers stay. TAKEN by the lead on 2026-12-20 at 18:25, as a recommended option under the window of the user and not as a decision of the user (SPEC-560, Q-6): a reopening on a candidate that did not change is refused before `reopened` is written and spends none of the three. In the engine: `adws/engine/README.md`, "The engine recovers from its own failures".
* DECIDED on 2026-12-21 at about 05:40, "Fix the engine first (Recommended)" (a dialog `/ask-user-question` of the lead, after the third run of #499 — run `b30cd8e3`, on the engine as it stood — was blocked twice by its own coach: asked for two failed checks, the coach was bounded at the limit of its stage, 298,000, measured on four coaches of a review below the bar, and stopped at 308,523 after five calls; opened again by hand, bounded at 463,000, stopped at 483,359 after eight calls; no review was made). Three changes, each proved by a row that was red without it: **a coach is measured by the reason it was asked** (#738; the reason is kept in the ledgers); **a job its limit ended counts for twice what it reported** (#741); **a job of the loop whose limit of tokens in flight ended it is asked again** (#739) — the event `extended` is the record, the asking again has its own id and the limit of three times what the job reported, no count caps it and the allowance of the task ends it; never a block that needs a hand change of the worktree. A journal the engine before left blocked on such a job is read as standing at that job: a plain `flow resume` asks it again. In the engine: `adws/engine/README.md`, "The engine recovers from its own failures", (d) and (e).
* BUILT on the recommended option of the tab, taken by the LEAD under the window of the user (2026-12-21 at 10:56; `ADW056-ORDER.md`, question 10) — not a word of the user: **one correction after final checks that fail** (#797). The run `b30cd8e3` of #499, on the engine of the bullet above, reached a review at 9 and FAILED its final checks on two names that the baseline of the run has not (one real, of the candidate; one of chance); the engine ended the run for good (`final-checks-failed`: "the final checks do not run twice in one run"), and a defect of one word needed a new run from nothing or a hand. Now `flow resume … --retry` on a loop that failed its final checks opens ONE correction more in place — told the failures that main has not by name, the first thing in its prompt — then the build, the check, the review and the final checks of the next round under the ids of that round; bounded by the three reopenings; a new run beside it is refused without `--fresh`. In the engine: `adws/engine/README.md`, "The engine recovers from its own failures", (f).
* DECIDED by the user on 2026-12-22 at about 00:27, "Fix the engine first (Recommended)" (`ADW056-ORDER.md`, question 11). What raised it: the run `b30cd8e3` of #499, resumed on the engine of the bullet above, FAILED its final checks a second time on three names that the baseline of the run held not, each green alone — rows that fail only in a whole run under load — and for one of them the correction had changed a helper of the tests that thirteen files share. **A failure that the baseline of the run lacks is measured ALONE in the worktree of the run before the check is judged**, by the rule of the repository (`scripts/main-baseline.ts alone`: a name that is new is run alone once before it is called new). The operator gives the command of a row alone, `--check-alone "<command>"` (`{file}`, `{name}`, `{pattern}`); a run alone is a check of the ledger with a receipt; green alone is **a row of chance**, allowed and named apart; red alone is a failure that main has not, and a correction is never told a row of chance. **`--retry` on a loop that failed its final checks re-judges first**: every name green alone makes the loop VERIFIED (`rejudged`), with no correction and no reopening spent, at the cap too. NOT built here (named for the lead, label `adw-pipeline`): the row is run in the worktree of the run, not on a tree of main, so a row that is red in the whole suite because of the candidate and green alone is allowed as chance; the rule of the script for a chain of landing stays. In the engine: `adws/engine/README.md`, "The engine recovers from its own failures", (g). The issue of the piece: #829.
* Seen in the pilot, not decided (for the label `adw-pipeline`): a coach prescribes runs to a build that has no shell; the start lists nothing "left for the operator"; the allowance of tokens counts the reads from the cache at par with the rest (about 90 % of what a job reports on `tmax`), so a job there is 6 to 20 times the estimate of a step; a loop that is blocked is never opened again, and a new run pays for the research and the fix again. Since 2026-12-20 a blocked loop is reopened in place and the limit of a job comes from the ledgers (the bullet above); the other points stay open.
* What does the ledger charge a job that **ends by itself without an answer** after the usage it reported passed the limit (a deadline, a crash)? The request ends as `invalid-response` and keeps no usage, although the report of the job holds what the meter saw. The stream of such an end is the fixture `adws/engine/fixtures/glm/stream-recorded-2026-12-17.jsonl`, replayed in `test/unit/adw-stream-recorded.test.ts`. It stays open until the three issues of the pilot have run (the user, 2026-12-17: "Leave it open").
* The rest of the missing tests of section 6 (all but the parts that protect the machine, which come first) are tracked by issue #507.
* Is a measured comparison of cohorts wanted before the default switches? Not made before it: the user chose "Switch first, remove later" on 2026-12-25 ([ADR-0337](../adrs/ADR-0337-adw-engine-default.md)); the question stays open as a measure after the switch. The proposal that stood here (twenty comparable pieces in each cohort, a threshold of at least 15 per cent lower median active time with no increase in p90 time, regression rate or share of blocked runs) is not decided and binds nothing.
