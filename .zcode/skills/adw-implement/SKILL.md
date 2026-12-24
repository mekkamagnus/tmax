---
name: adw-implement
description: "Implement a specification on the ADW engine (the default pipeline since SPEC-885): a graded run in a detached tmux window — build, check, review, corrections, final checks. Takes the path of a specification that has a table `## Criteria`. Triggers on: adw-implement, adw implement, /adw-implement."
argument-hint: '<spec-path>'
allowed-tools: Bash
user-invocable: true
---

# adw-implement

Implement one specification with the engine of the pipeline (RFC-056), in a detached tmux window:

```
build → the check of the round → a review → (below 9: a coach, a correction, again) → the final checks
```

The run lasts from under an hour to some hours. It goes on in the `tmax` tmux session, whatever happens to the agent or the terminal that started it.

## Usage

```
/adw-implement docs/specs/SPEC-885-adw-default-switch.md     # a specification that is committed
/adw-implement --resume 0f0e0d0c                             # go on where a run stands
```

## What it does

Runs `bun adws/engine/bundle/adw-gate.js launch $ARGUMENTS`: the door of a caller.

- **A specification** is a file of the checkout that is in the commit the run starts from and that has a table `## Criteria` (one criterion by row: `rules/specs.md`). The run is a graded `implement`: its criteria are pinned from that table, and a review scores the candidate against them. A verdict at 9 or 10 sends the candidate to the final checks (the unit suite once, its failures compared by name with the baseline of main); below 9 a coach plans a correction.
- **The commands, the bounds and the allowances** come from the profile of the operator, `adws/operator.json`: what the caller does not give. A flag given on the command line wins (`--calls 50`, `--max-tokens 6000000`, `--check-verify "…"`).
- **The baseline of main** is read for the commit the run starts from (`scripts/main-baseline.ts make` writes it, beside the repository). When that commit has none, the door refuses and names the command that makes it, and the nearest ancestor that has one (`--baseline-of <rev>`).
- **A free-text description is refused**: a graded run is held to criteria, and none is invented. Plan first: `/adw-plan "<description>"`.
- **`--resume <id>`**: eight hexadecimal characters go on where the run stands (`flow resume`); ten characters name a workspace of the old runner, which keeps its own runs.

Nothing is guessed: what the engine cannot do from what it is given is refused (exit 2) before anything is started, and the message says what is missing.

## Invocation protocol

**Step 1 — Validate the argument.** The argument is a path of a specification (for example `docs/specs/SPEC-885-adw-default-switch.md`) or `--resume <workspace>`. If it is something else, report what the door says and stop.

**Step 2 — Launch.** Run:

```bash
bun adws/engine/bundle/adw-gate.js launch $ARGUMENTS
```

The run starts in a new tmux window named `adw-<HHMMSS>` inside the `tmax` session (created if missing). The command returns at once and prints the window and the command of the engine. Add `--dry-run` to see that command and a preview of the run, with nothing started.

**Step 3 — Report.** Print the lines the door printed:

```
Launched in tmux session 'tmax', window 'adw-<HHMMSS>'.
Read the run with: bun adws/engine/bundle/adw-gate.js flow status --id <workspace>
```

**Step 4 — STOP.** Do not wait for the run. Do not type into its window.

## Reading the run

```bash
B=adws/engine/bundle/adw-gate.js
bun $B flow status --id <workspace>        # where the loop stands, the rounds, the scores, the allowances
```

| The end of the run | What it means | The way on |
|---|---|---|
| VERIFIED | A verdict at 9 or 10, and the final checks passed on what was accepted. | The change is in the worktree of the run, **uncommitted**. The commit, the suite and the sweep compared with main by name, the commit check and the push are the caller's. |
| BLOCKED | A check that failed three times, a verdict that does not stand, a candidate that did not change, the cap of rounds. | Read `flow status`: it names the way on (`flow resume --id <workspace> --retry` opens one round more, at most three times). |
| FAILED | The final checks failed on a failure that main has not. | `flow resume --id <workspace> --retry` measures each new name alone, then opens one correction more. |
| HELD | An allowance ran out, or the window of the plan has no room. | A recorded extension (`task extend`), or the time when the window resets; then `flow resume`. |

The record of the run is under `agents/<workspace>/runs/<run>/` (what it was given, the prompts and the answers, the receipts) and in the committed ledger `agents/ledger/adw-<workspace>-<run>.jsonl`. `adws/engine/README.md` says each in its place.

## Prerequisites

- `tmux` installed.
- `bun` on PATH.
- The CLI of the model, named by the profile (`adws/operator.json`).
- A baseline of main for the commit the run starts from (the door names the command when there is none).

## The way back

The TypeScript runner (`adws/*.ts`, ADR-0094) stays in the repository until it is removed in its own piece. It runs when `ADW_RUNNER=typescript` is set before a command: `ADW_RUNNER=typescript bun adws/adw-launch.ts --script adw-plan-review-build-patch.ts <spec-or-description>`. Without that setting an old command typed by hand goes to the engine the same way.

## See also

- `adws/engine/README.md` — the engine: `launch` (the door of a caller), `flow`, the graded loop
- `adws/README.md` — the commands and the way back
- `/adw-plan` — plan a description first; its specification is committed, then given here
- RFC-056 (`docs/rfcs/RFC-056-purescript-adw-efficiency.md`), SPEC-885, ADR-0337
