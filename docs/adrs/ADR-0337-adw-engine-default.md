# ADR-0337 — The ADW engine is the default; the TypeScript runner is the way back behind `ADW_RUNNER`

**Issue:** step 10 of the order of the engine · **Spec:**
[SPEC-885](../specs/SPEC-885-adw-default-switch.md) ([RFC-056](../rfcs/RFC-056-purescript-adw-efficiency.md), section 6)
**Status:** accepted · **Date:** 2026-12-25

## Context

[ADR-0336](ADR-0336-adw-engine-opt-in.md) put the engine in PureScript on `main` as opt-in: the TypeScript
runner stayed what every caller used, until three real issues ran on the engine. They ran: #484, #481 and #499
each landed at 9 (the last on 2026-12-23), and the parts that protect the machine (a private pair for every
request, the environment of a worker, a frozen checkout for a review) were built before the last of them.

Until this decision a person or a tab ran the engine by a command of its own, with everything a graded run
needs typed on the line: the criteria, four commands of checks, a baseline of main, the allowances. The callers
gave a description or a path. The user chose on 2026-12-25 at 00:55, "Switch first, remove later": every
pipeline run goes through the new engine now; the old runner stays in the code as a way back and is removed in
its own piece after a few runs went well.

## Decision

1. **The default is the engine.** Its door is a command of its own, `launch`
   (`bun adws/engine/bundle/adw-gate.js launch`), written in PureScript as RFC-056 section 2 asks
   (invocation belongs to `ADW.CLI`): no new TypeScript file is a door, so nothing is left to port when the old
   runner goes. The scripts `adw` and `adw:resume` of `package.json` and the skills `/adw-plan` and
   `/adw-implement` name it.
2. **What a caller gets.** A specification that is committed and has a table `## Criteria` is a graded
   `implement`: its criteria are pinned from that table. A description with `--plan` is the recipe `planning`.
   With `--recipe <name>` it is that recipe. `--resume` goes to `flow resume`. Nothing is guessed: what the
   engine cannot do from what it is given is refused before anything starts, and the message says what is
   missing. A description alone is refused (a graded run is held to criteria), so is a specification without
   its table or not in the commit the run starts from.
3. **The profile of the operator carries what the caller does not give.** `adws/operator.json` names the
   commands of the checks, the bounds and the allowances of a run of this repository; a flag given on the
   command line wins. The baseline of main is the file `scripts/main-baseline.ts` writes for the commit the run
   starts from; when there is none, the run is refused and the message names the command that makes it and the
   nearest ancestor that has one (`--baseline-of <rev>`).
4. **One setting is the way back: `ADW_RUNNER`.** `typescript` before a command sends its words to the old
   launcher, `adws/adw-launch.ts`. Unset, empty or `engine` sends it to the engine. Any other value is refused.
   The setting is read at two doors: the door of the engine, and the first import of each entry script of the
   old runner (`adws/adw-forward.ts`): an old command typed by hand reaches the engine the same way, and the
   seven scripts the engine has no equivalent for are refused with the way back named.
5. **The old runner stays whole.** Nothing of it is deleted. Each of its eleven entry scripts differs by the
   import of its door; its other seventeen files are as they were. Its tests run under
   `bun run test:adw:typescript`; the tests of the engine under `bun run test:adw`. Two tracked lists say which
   is which.
6. **A resume follows the shape of the id.** Eight lowercase hexadecimal characters name a workspace of the
   engine; ten characters of a Crockford base32 ULID name one of the old runner, which owns its runs whatever
   the setting says (RFC-056, 5.1: never both runners on one workspace).
7. **The removal of the old runner is another piece**, by the word of the user again.

## Consequences

* **Easier:** one command runs a piece. The pilot's tools of the tab (the check of a round, the baseline, the
  allowances) are a script and a file of the repository.
* **Different from the old runner, said as it is.** No step commits: a planning leaves its specification
  uncommitted in the worktree of the run, and the operator commits it. The final checks are the unit suite,
  compared by name with the baseline of main; the sweep is run at the landing. A review answers with findings
  and changes nothing. The engine has no remote dispatch (SPEC-065) and no watchdog.
* **A caller whose tmux has no server starts one** at the first launch, as the old launcher did.
* **The first real run through the door is the measure of the switch.** Until a few runs went well, the way
  back is one setting.
* [ADR-0336](ADR-0336-adw-engine-opt-in.md) keeps its points 1, 3 and 4; its point 2 (the default) is replaced
  by this record. [ADR-0094](ADR-0094-adw-pipeline-architecture.md) describes the way back.
