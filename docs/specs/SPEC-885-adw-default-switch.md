# SPEC-885 — the default switch: every caller of the pipeline goes through the engine (RFC-056)

Status: landed on main `d72f715e` on 2026-12-25 at 09:36 (no grading round: the way of work of the engine's own pieces); the evidence of the end is in the record

The fixed part of step 10 of the order of the engine (`ADW056-ORDER.md`, not committed). The
history and the measures are in the record file: `RECORD-885-adw-default-switch.md` beside this
file. This piece goes by the way of work of the engine's own pieces: no grading round, no coach,
no subagent; a row that is red on the tree before and green after, for each part. Rule:
`rules/specs.md`.

## Goal

When this piece is landed, `bun run adw <spec>`, `bun run adw:resume <id>`, `/adw-implement` and
`/adw-plan` start the PureScript engine. The TypeScript runner stays in the repository, whole and
working, behind ONE setting. A caller who gives only a specification gets a graded run with the
checks, the baseline and the allowances of the operator of this repository; what the engine cannot
do from what it is given is refused in words, never guessed. The removal of the TypeScript runner
is another piece (step 11), by the word of the user again: nothing of it is deleted here.

### The door is a command of the engine

`bun adws/engine/bundle/adw-gate.js launch …`. RFC-056 section 2 gives invocation to `ADW.CLI`;
so the door is written in PureScript (`ADW.Launch`) and no new TypeScript file is a door. What
the old runner has that the engine will keep after step 11 is nothing to port later.

### The switch: `ADW_RUNNER`

| Value of `ADW_RUNNER` | What a door does |
|---|---|
| not set, empty, or `engine` | The engine. |
| `typescript` | The old runner: the words are handed to `bun adws/adw-launch.ts` with the environment as it is, and the exit is its exit. |
| anything else | Refused (exit 2). Nothing is started. The message names the two values. |

Two doors read it. (1) `launch`, the default door. (2) The eleven entry scripts of the old runner
typed by hand (`adws/adw-launch.ts`, the three orchestrators, the five stages, `adw-status.ts`, `adw-watchdog.ts`): each begins with
one import, `adws/adw-forward.ts`, that hands the words to `launch` when the script is the one
Bun runs (not when a test imports it) and the switch is not `typescript`. Four of them become a
`launch` (`adw-launch.ts` and `adw-plan-review-build-patch.ts` as they are; `adw-plan-reviewspec.ts`
and `adw-plan.ts` with `--plan`). Seven have no equivalent in the engine and are refused, naming
the way back: `adw-plan-reviewspec-build.ts`, `adw-spec-review.ts`, `adw-build.ts`, `adw-test.ts`,
`adw-patch-review.ts`, `adw-status.ts` (the engine's is `flow status --id <workspace>`),
`adw-watchdog.ts`. A flag of the old runner that the engine does not read is refused at that door
the same way: `--remote`, `--watchdog`, `--feature`, `--bug`, `--chore`, `--model`, `--max-retries`,
`--from-stage`, `--setup-only`, `--goal`, `--full-gate`. `--no-watchdog` is dropped (it is the
default of both). With the switch, every old script runs as before.

### What a caller gets

| The caller gives | The engine runs |
|---|---|
| A path of a specification that is in the checkout (a file that ends in `.md`) | A graded `implement`: the criteria are pinned from the table `## Criteria` of the file (one criterion by row: its ID and its text), the input is "Implement the specification …". |
| A description, with `--plan` | `planning`: a specification is written, then reviewed. It ends *planned*. Not graded. |
| A description, with `--recipe <name>` | That recipe, the description as its `--input`. Not graded unless `--graded` is given. |
| `--resume <eight lowercase hexadecimal characters>` | `flow resume --id <id>`, with the flags of the caller and of the profile. |
| `--resume <ten characters of a Crockford base32 ULID>` | The old runner, whatever the switch says: it owns the runs of the old workspaces (RFC-056, 5.1: never both runners on one workspace). One line on the error output says so. |

Every other flag of the engine (`--issue`, `--base`, `--route`, `--calls`, `--criterion`, a
`--check-<name>` …) goes to `flow` as it is given; the engine refuses what it does not know.

### The profile of the operator: `adws/operator.json`

The commands, the bounds and the allowances a run of this repository needs, so that a caller who
gives only a specification gets what the three pilots had. `--profile <file>` names another; the
default is `<repo>/adws/operator.json`; no file, no defaults.

- `flags`: an object whose keys are flags of the OPERATOR of `flow` and whose values are strings.
  A flag given on the command line wins; the profile gives the rest. A key that is not one of
  `--route --codex --glm --by --calls --time-ms --tokens --estimate-ms --estimate-tokens
  --deadline-ms --quota-deadline-ms --max-tokens --quota-url --quota-settings --quota-limit
  --final-estimate-ms --heavy-lock-dir` or a `--check-<name>` the engine knows is refused: the
  scope of a run (`--recipe`, `--input`, `--spec`, `--issue`, `--criterion`, `--id`, `--base`,
  `--repo` …) is never the profile's.
- `baseline`: the folder where `scripts/main-baseline.ts make` writes `<sha>.json`, beside the
  repository by default.

For a graded run the baseline is the names in `<baseline>/<sha>.json` where `<sha>` is the commit
the run starts from (`--base`, else HEAD of the checkout). `--baseline <file>` gives a file as
before; `--baseline-of <rev>` names another commit, which must be an ancestor of the base. When
the base has no file there, the run is refused, and the message says the command that makes it and
the nearest ancestor that has one.

### The commands of this repository (in the profile)

| Check | Command |
|---|---|
| The check of a round | `bun scripts/adw-verify.ts` |
| The final checks | `bun scripts/run-bounded.ts --kind suite --limit 90m -- bun scripts/run-unit-tests.ts` |
| A row alone | `bun scripts/run-bounded.ts --limit 4m -- bun test {file} -t {pattern}` |
| The build before each round | `make -C docs/tmax tlisp.info` |

`scripts/adw-verify.ts` is the check of the pilot (`GRADE/056/trial-stop/pilot-check.ts`, a tool of
the tab until now), made a script of the repository: the test files the fix changed or added, each
in a process of its own, three at a time, thirty minutes in all; then the four typechecks
(`typecheck:src`, `typecheck:test`, `typecheck:tmax-use`, `typecheck:bench`), the dependencies
linked from the main checkout for the time of the check and the link removed after it; then the
red witness: the new tests run on the code before the fix, in a detached worktree of a private
folder, told in words of its own. A row red there and green here is the witness; none red is a
failure of the check. No private folder is made: under the engine every command already has its
private pair; by hand the script refuses a `TMAX_SOCKET` that is not set or names the default
socket.

### tmux

As the old launcher: by default the run is detached in a window `adw-<HHMMSS>` of the tmux
session `tmax` (created if missing), because a run lasts hours and a tool call of an agent
minutes. `--foreground` runs it here. `--session <name>` and `--window <name>` name others.
`--dry-run` prints the command of the engine and runs `flow preview` with it: nothing is started.

### The tests

`test:adw` runs the tests of the engine; `test:adw:typescript` runs those of the old runner. The
two lists are tracked: `adws/engine/tests.txt` and `adws/typescript-runner-tests.txt`. A file
`test/unit/adw-*.test.ts` that is in neither is refused by the wrapper of the suite.

### The texts

RFC-056 (its Status line, 5.1 and 6), a successor of ADR-0336 (ADR-0337) and a line in ADR-0094,
`CLAUDE.md`, `AGENTS.md`, `CONTEXT.md`, `adws/README.md`, the README of the engine and the two
skills say what is true after the piece.

## Decisions of the user

- 2026-12-25 at 00:55: "Switch first, remove later (Recommended)" — every pipeline run goes
  through the new engine now; the old runner stays in the code as a way back and is removed in its
  own piece after a few runs went well (a dialog `/ask-user-question` of the lead; `ADW056-ORDER.md`).
  The way back is one switch, said in the spec and pinned by a row.
- 2026-12-17 at about 02:35: "Remove after the switch" — the TypeScript runner is removed in its
  own piece as soon as the default has switched (`ADW056-ORDER.md`, word 13). It begins by the
  word of the user again: not in this piece.
- 2026-12-17 at 13:04: "Run #484 again, sized" — 30,000,000 tokens by run, 40 calls, 6 hours
  (`ADW056-ORDER.md`, word 18). The profile keeps them.
- 2026-12-23 at about 00:10: "Resume, longer limit" — sixty minutes for the deadline of a job
  (`ADW056-ORDER.md`, word of question 13). The profile keeps it until the engine measures the
  deadline itself (#843).

- 2026-12-25 at 03:10: "Once, at landing (Recommended)" — the end-to-end playbooks run once, when a piece
  lands, and not in every round of a graded run (a dialog `/ask-user-question` of the lead; `ADW056-ORDER.md`).
  Q-2 to Q-5 under Open were not asked of the user at that time: they stand on the recommended option of the
  tab (the lead, `ADW056-ORDER.md`).

The shape of the switch and of the door is the design of the tab, on the recommendation of the lead
of 2026-12-25 at 01:17 (one setting, an environment name; `ADW056-ORDER.md`): it is not a decision
of the user. A real run of the switch waits for the lead.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | **The switch.** Not set, empty or `engine`: the engine. `typescript`: the old runner, with the words as given. Any other value: exit 2, nothing started, the two values named. On the two doors. | `test/unit/adw-default-switch.test.ts`, the rows whose title begins `the switch:`; the stand-ins are first on the PATH of every command of that file |
| C-2 | **Every caller calls the engine.** `bun run adw <spec>`, `bun run adw:resume <id>` and the command line of each of the two skills (read from `SKILL.md` as it stands) start the engine: the files of the engine's layout are written (`workspace.json`, `runs/<run>/flow.json`, `worktree.json`) and in a copy of the tree where every file of the TypeScript runner says so when it is loaded, nothing says so. | same file, `every caller:` and `no file of the TypeScript runner is read` |
| C-3 | **The way back is whole.** With the switch each caller runs the old runner as before (its own words of `--dry-run`), the old entry scripts typed by hand run as before, and the tests of the old runner pass: the seventeen under `test:adw:typescript`, the ten others in the unit suite. | same file, `the way back:`; `bun run test:adw:typescript` (record) |
| C-4 | **An old script typed by hand.** Without the switch four hand over to `launch` and seven are refused naming the way back (exit 2, nothing started); a flag of the old runner that the engine does not read is refused the same way. | same file, `an old script typed by hand:` |
| C-5 | **What a caller gets.** A specification: a graded `implement` whose `flow.json` holds the recipe, the criteria read from its table, the commands and the allowances of the profile. A description with `--plan`: `planning`, not graded, ended *planned*, its specification uncommitted in the worktree of the run. With `--recipe`: that recipe. A flag of the caller wins over the profile. | same file, `what a caller gets:`; `Test.ADW.Launch` |
| C-6 | **What is refused.** Exit 2 and nothing started, each with its words: a description without `--plan` or `--recipe`; a specification without a table `## Criteria`; one that is not in the commit the run starts from; a profile with a key that is not a flag of the operator; a graded run whose base has no baseline (the message names the command that makes it and the nearest ancestor measured); `--baseline-of` a commit that is not an ancestor; an id of another shape. | same file, `refused:`; `Test.ADW.Launch` |
| C-7 | **A resume goes to the runner that owns the workspace.** Eight hexadecimal characters: `flow resume`. Ten of the old shape: the old runner, said on the error output, whatever the switch says. | same file, `a resume:` |
| C-8 | **tmux.** By default one call of `tmux new-window` to the session `tmax` with a window `adw-<HHMMSS>` and the command of the engine; `--session` and `--window` are honoured; `--foreground` starts no window; `--dry-run` prints the command, runs `flow preview` and starts nothing. | same file, `tmux:`; `Test.ADW.Launch` (the name of the window, the quoting) |
| C-9 | **The check of a round.** `scripts/adw-verify.ts` runs the test files the fix changed or added, then the four typechecks, then the red witness; without `node_modules` the link is made and removed; no row red on the code before the fix fails the check; by hand a default socket is refused. | `test/unit/adw-verify.test.ts` |
| C-10 | **The tests are classed.** `test:adw` selects the list of the engine; `test:adw:typescript` the list of the old runner; a file `adw-*.test.ts` in neither is refused by the wrapper. | same file as C-1 to C-8, `the tests are classed:` |
| C-11 | **The texts say what is true.** The two scripts of `package.json` name the bundle and no file of the old runner; the command lines of the two skills name `launch`; the old commands appear in them only as the way back. RFC-056, the ADRs, `CLAUDE.md`, `AGENTS.md`, `CONTEXT.md`, the two READMEs are read against the code (record). | same file as C-1 to C-8, `the texts:`; the record |
| C-12 | **Nothing of the old runner is deleted.** The 33 files of it under `adws/` are in the tree after the piece; the 17 `.ts` files that are not entry scripts and the four playbooks are byte for byte as before (`adws/README.md` gains the commands of the engine above what it says); each of its eleven entry scripts differs from `817aa0d6` by the three lines of its first import alone (a comment of two lines and the import); `.gitignore` names `node_modules` without a slash, so that a link a killed check leaves stays out of a candidate. | the record: `git diff --stat 817aa0d6..HEAD -- adws` |
| C-13 | **The proofs of the end.** The PureScript tests; the files of the engine under both Buns; `bun run typecheck` exit 0; the whole unit suite behind the gate, its failures compared by name with the baseline of main; the sweep; the commit check at exit 0. `(record)` | the record, "Evidence" |

## The census of each class

Measured on `origin/main` `817aa0d6` before the first line of code; the commands and their output
are in the record, "Measured before round 1".

| Class | Count | Where the list comes from |
|---|---|---|
| The callers of the old runner outside `adws/`, the old tests and `docs/` | 6: `package.json`, `.zcode/skills/adw-implement/SKILL.md`, `.zcode/skills/adw-plan/SKILL.md`, `CLAUDE.md`, `AGENTS.md`, `CONTEXT.md` | `git grep -l -E 'adw-launch\|adw-plan-reviewspec\|adw-plan-review-build' -- . ':!adws' ':!test' ':!docs' ':!agents'` |
| `bin/`, the Makefiles, `.github` | 0 name the launcher | `git grep -n -E 'adw' -- bin Makefile .github` |
| The entry scripts of the old runner | 11 (4 hand over, 7 are refused) | `git ls-files adws \| grep -E '^adws/adw-[a-z-]+\.ts$'` |
| The files of the old runner under `adws/` | 33 (28 `.ts`: 11 scripts, 16 modules, `claude-529-retry.ts`) | `git ls-files adws \| grep -v '^adws/engine/'` |
| The tests of the engine | 20: the nineteen of step 9 (`GRADE/s9/tools/engine-test-files.txt`) and `adw-view.test.ts`, the view of RFC-056, checkpoint 10 | `adws/engine/tests.txt`. A search by name is not the list: `git grep -l -E 'adws/engine\|adw-gate' -- test` gives 21 files: the nineteen, `adw-patch-review-gates-phase.test.ts` (the old runner) and `buffer-index-691.test.ts` (neither), and not `adw-view.test.ts` |
| The tests of the old runner | 27 (17 `adw-*` and 10 others), a helper and a fixture | `adws/typescript-runner-tests.txt`; the search by import in the record |
| The files under `test/unit/` named `adw-*.test.ts` | 37 | `ls test/unit/adw-*.test.ts` |
| The texts that give the commands of the pipeline | 12: RFC-056, ADR-0336, ADR-0094, `docs/adrs/index.md`, `docs/rfcs/index.md`, `CLAUDE.md`, `AGENTS.md`, `CONTEXT.md`, `adws/README.md`, `adws/engine/README.md`, the two skills | read by hand, each against the code |

## Open (proposals, until the user decides)

- Q-1 (the end-to-end playbooks: once, at the landing, not in every round): DECIDED 2026-12-25 at
  03:10: "Once, at landing (Recommended)".
- **Q-2 (asks)** A base without a baseline is refused, and the command that makes it is named (a
  heavy run of twenty to forty minutes). (a) Stay so; (b) `launch` makes the baseline itself when
  it is missing. Recommended: (a): a heavy run is never started by a side door, and
  `--baseline-of <rev>` names an ancestor that was measured. State: open — not asked of the user: built on the recommended option, on which it stands (2026-12-25 at 03:10).
- **Q-3 (asks)** A planning run leaves its specification uncommitted in the worktree of the run; the
  operator commits it, then `launch <path>`. (a) Stay so (RFC-056, 5.7: no step commits; the
  commit is the operator's); (b) `launch --resume <planned workspace>` commits the specification on
  the branch of the run and starts the implementation on it. Recommended: (a). State: open — not asked of the user: built on the recommended option, on which it stands (2026-12-25 at 03:10).
- **Q-4** The criteria of a specification are read from its table `## Criteria` only
  (`rules/specs.md`). A specification of another form (an older `Acceptance Criteria` list) is
  refused. Recommended: leave; the operator gives `--recipe implement --spec <path> --input …
  --criterion …` to `launch` as flags of the engine. State: open — not asked of the user: built on the recommended option, on which it stands (2026-12-25 at 03:10).
- **Q-5** A criterion marked `(record)` in a specification is pinned like the others and judged by
  the review from what it can read. Recommended: leave. State: open — not asked of the user: built on the recommended option, on which it stands (2026-12-25 at 03:10).

## Out of this piece

- **Step 11**, the removal of the TypeScript runner: its own piece, by the word of the user again.
- **Remote dispatch** (SPEC-065, `--remote <host>` of the old launcher): the engine has no remote
  runner. With the switch it is refused at the old door; the way back reaches it.
- **The watchdog** of the old runner (disabled by default, ADR-0106): the engine has none. A run
  that stalls is HELD or BLOCKED on record and `flow resume` goes on.
- **The plan of the old runner committed its specification on `main`.** The engine commits nothing.
- **The sweep in the final checks**: Q-1.
- **`node_modules` of a run**: the worktree of a run has none; `scripts/adw-verify.ts` links the
  ones of the main checkout for the time of the check. A change of `package.json` needs an install
  the run does not make.
- **A baseline older than the base**, chosen with `--baseline-of`: a name red in it and red on the
  candidate is allowed, although main may have fixed it since (RFC-056, 7; #798 is the same class
  in the engine).
- **Known red rows of the engine's tests that are nobody's** (the lead files them; the record names
  them): `adw-workspace` "a new workspace: … its files" (a date pinned to `2026-12-1\d`);
  `adw-stream-recorded` "the stage of GLM under the limit of the live run (30000) …" (the race the
  user left open, RFC-056 section 7).
- **The runner of a file that ends a file at 600 s with no word and does not check its root** (#890).
- **The final checks of a run still run in the live worktree** (#895).
- **Rows of a whole run under a load**, met at the landing in files the piece does not touch (each green alone on both trees): the eight names of the suite of `d72f715e` (RECORD-885, Evidence) and the row of `run-bounded` of the suite of `e82df3dc`.
- **One hold not explained**: under Bun 1.3.9, at 06:03 on 2026-12-25, the planning of the row of tmux of `adw-default-switch.test.ts` ended HELD (exit 6) once in a run of the whole file; three runs after were green. The row carries the last words of the door since, so that a hold says its reason.
- **The deadline of a job is typed**, not measured (#843); the estimate of a step stays 100,000
  tokens (#845).

## Where the rest is

- The record of the run: `RECORD-885-adw-default-switch.md`.
- The order of the tab: `ADW056-ORDER.md` (not committed); its handoff `ADW056-HANDOFF.md`.
- The evidence (logs, the measures, the landing): `GRADE/s10/` (not committed).
- RFC-056: `docs/rfcs/RFC-056-purescript-adw-efficiency.md`; ADR-0336 and ADR-0337.
