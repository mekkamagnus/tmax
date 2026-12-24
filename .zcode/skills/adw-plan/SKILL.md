---
name: adw-plan
description: "Write and review a specification with the ADW engine (the default pipeline since SPEC-885): a planning run in a detached tmux window that ends at planned. Takes a free-text description. Commit its specification, then build it with /adw-implement. Triggers on: adw-plan, adw plan, /adw-plan."
argument-hint: '<description>'
allowed-tools: Bash
user-invocable: true
---

# adw-plan

Plan one piece with the engine of the pipeline (RFC-056), in a detached tmux window:

```
write the specification → review it (the answer is a list of findings)
```

The run ends at *planned*: nothing is built, nothing is graded.

## Usage

```
/adw-plan "add a URL bar to the status line: <what is wrong, and what right looks like>"
```

## What it does

Runs `bun adws/engine/bundle/adw-gate.js launch --plan $ARGUMENTS`: the door of a caller, with the recipe `planning`.

1. **The specification** is written under `docs/specs/` of the worktree of the run, in the form of the specifications that are there (`rules/specs.md`): the goal and a table `## Criteria`, one criterion by row. It is **not committed**: no step of the engine commits.
2. **The review** reads the change and answers with its findings. It changes nothing: the findings are for the caller to read and to act on.

The worktree of the run is a sibling of the checkout (`<repo>.adw-<run>`); `flow status` names it.

## Invocation protocol

**Step 1 — Validate the argument.** The argument is a description in quotes: what is wanted, and what right looks like so that a test can tell. If it is empty, report usage and stop. A path of a specification is refused: the engine has no step that reviews a specification alone.

**Step 2 — Launch.** Run:

```bash
bun adws/engine/bundle/adw-gate.js launch --plan $ARGUMENTS
```

The run starts in a new tmux window named `adw-<HHMMSS>` inside the `tmax` session (created if missing). The command returns at once. Add `--dry-run` to see the command of the engine, with nothing started.

**Step 3 — Report.** Print the lines the door printed:

```
Launched in tmux session 'tmax', window 'adw-<HHMMSS>'.
Read the run with: bun adws/engine/bundle/adw-gate.js flow status --id <workspace>
```

**Step 4 — STOP.** Do not wait for the run.

## After the run

```bash
B=adws/engine/bundle/adw-gate.js
bun $B flow status --id <workspace>                    # says where it stands and names the worktree
git -C <the worktree> status --short                   # the files the planning wrote (uncommitted)
git -C <the worktree> diff                             # what it wrote
```

Read the specification and the answer of the review (kept with the run, under `agents/<workspace>/runs/<run>/`). Mend the specification where a finding holds. Then **commit it where the piece is built**: what is not committed is not in the worktree of the next run. Then build it:

```
/adw-implement docs/specs/SPEC-###-<name>.md
```

Do not `/adw-implement --resume <workspace of a planning>`: a run that ended *planned* has nothing to go on to; the implementation is a new run on the committed specification.

## Prerequisites

- `tmux` installed.
- `bun` on PATH.
- The CLI of the model, named by the profile (`adws/operator.json`).

## The way back

The TypeScript runner (`adws/*.ts`, ADR-0094) stays in the repository until it is removed in its own piece. It runs when `ADW_RUNNER=typescript` is set before a command: `ADW_RUNNER=typescript bun adws/adw-launch.ts --script adw-plan-reviewspec.ts "<description>"`. Without that setting an old command typed by hand goes to the engine the same way.

## See also

- `adws/engine/README.md` — the engine: `launch` (the door of a caller), the recipe `planning`
- `adws/README.md` — the commands and the way back
- `/adw-implement` — build a committed specification
- RFC-056 (`docs/rfcs/RFC-056-purescript-adw-efficiency.md`), SPEC-885, ADR-0337
