# CLAUDE.md

**tmax** is a terminal-based text editor where a TypeScript core handles terminal I/O, file system, and rendering, while a built-in Lisp dialect (T-Lisp) handles all editor logic — commands, modes, key bindings, and extensibility. Zero external dependencies. Runs on Bun.

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:

- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:

- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:

- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:

- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

## 5. Installed CLI Tools

Prefer these tools when available:

- `rg` for search
- `jq` for JSON processing
- `gh` for GitHub interaction
- `playwright-cli` for browser automation and UI verification
- `tmux` for long-running terminal work

## 6. Learn From Corrections

Persistent lessons live in `./docs/learnings.md` - read it at the start of every task and follow every rule there.

When the user corrects a mistake you made:

1. Apply the correction. 2. Append a rule to `learnings.md` so the same mistake doesn't recur. 3. Show the user the new rule before continuing.

## 7. Further rules

- `rules/` - path-scoped rule files. Each declares its scope on the first line; read the ones that match what you're touching.
- Directory-level `Claude.md` files (e.g. `src/tlisp/Claude.md`, `src/editor/Claude.md`) declare rules that apply to all files in that directory.
- `rules/machine.md` — one heavy run at a time: a heavy run (the full unit suite, the sweep, a mutation walk) goes through `scripts/heavy-run.ts take`; every test command goes through `scripts/run-bounded.ts`; a test never takes the lock of the machine.

## 7b. Agentic coding — reframe cost, don't remove it

This project is implemented by LLM agents, not humans. That **changes the cost calculus; it does not eliminate cost.**

**Writing code is cheap; living with code is expensive.** The agent does the typing, so the cost of *producing* code (lines, files, mechanical work) is **not** a reason to pick a smaller or half-finished design. When the only thing a choice trades away is "more code for the agent to write," choose the option with the better **long-term** outcome — correct design, less technical debt, fewer future rewrites. Optimize for the future you maintain, not the sprint that writes it.

**Do not** frame recommendations as MVP-first / "defer the full thing" / "cheaper alternative" / "is it worth it?" on the grounds of *writing effort* — that's the agent's job. When asked to plan/spec, write the right scope.

**The costs that still matter** (long-term or human-borne):
- **Maintenance burden** — code that's hard to maintain/extend is expensive forever. Prefer designs that age well, even if the agent writes more now.
- **Review & verifiability** — a human still reviews and verifies agent output. Prefer work that's structured to be reviewable and testable (small, clear, well-tested changes).
- **Genuine over-engineering** — speculative generality / unused flexibility adds maintenance cost without value. Simplicity-as-design-virtue (§2, §3) still applies.
- **Blast radius** — larger/riskier changes need correspondingly more verification.

**The test:** cut something because it's *unnecessary*, adds *maintenance cost without proportional value*, or is *hard to verify* — never merely because it's *a lot of code for the agent to write*.

## 8. Verify Before Reporting Complete

Before reporting any task as complete, verify it actually works:

- Run the tests, execute the script, check the output yourself.
- For TypeScript: run `bun run typecheck:src`, `bun run typecheck:test`, and `bun run typecheck`; fix every type error.
- For builds: run `bun run build` and confirm it succeeds.
- For e2e validation: run `bun run test:tmax-use` (tmax-use playbooks + TypeScript e2e tests).
- If you cannot verify (no test exists, can't run the code), say so explicitly. Don't imply success.

Report outcomes faithfully:

- If tests fail, say so with the relevant output. Never claim "all tests pass" when output shows failures.
- Never suppress, simplify, or skip a failing check (test, lint, type error) to manufacture a green result.
- Never characterize incomplete or broken work as done.
- When something did pass or work, state it plainly. Don't hedge confirmed results with disclaimers, and don't re-verify things you already checked.

The goal is an accurate report, not a defensive one.

---

## Project Overview

**tmax** is a comprehensive extensible terminal-based text editor with a TypeScript core running on the Bun runtime. Following the Emacs architecture, TypeScript handles low-level operations (terminal I/O, file system, memory management, display rendering) while T-Lisp (tmax Lisp) handles all higher-level editor functionality including commands, modes, key bindings, and extensibility.

**Current Status: ✅ COMPLETE AND FUNCTIONAL (v0.2.0)**

**Key Features:**
- **Full-screen modal editing** with alternate screen buffer and viewport management
- **Complete T-Lisp interpreter** with tail-call optimization and macro system
- **Five editing modes**: normal, insert, visual, command, and M-x
- **Vim-like key bindings** with proper hjkl navigation, operators, and text objects
- **Command interface** with both vim-style (:q, :w) and M-x (SPC ;) commands
- **Multiple buffer management** with gap buffer implementation
- **Comprehensive editor API** (100+ T-Lisp functions)
- **Daemon/client architecture** with Frame-based multi-client support (Emacs-style)
- **`*Messages*` buffer** for editor event observability
- **Native frontends**: Steep (embedded ANSI) and TUI client (remote frame over daemon socket)
- **Zero external dependencies**

**Target Users:** Software developers, system administrators, and power users who prefer keyboard-driven terminal workflows with unlimited customization through T-Lisp.

## Architecture Overview

**TypeScript Core Responsibilities:**
- **Terminal I/O**: Full-screen interface with alternate screen buffer
- **File system operations**: Async file reading/writing with proper error handling
- **Memory management**: Efficient buffer operations and cursor tracking
- **T-Lisp interpreter runtime**: Complete interpreter with tail-call optimization
- **Buffer management**: Gap buffer implementation for efficient text editing
- **Viewport management**: Scrolling and cursor positioning for large files
- **Key handling**: Raw mode input with proper key normalization

**T-Lisp Engine Responsibilities:**
- **Editor commands**: All functionality exposed through T-Lisp API
- **Mode management**: Modal editing state and transitions
- **Key binding definitions**: Configurable key mappings
- **User interface logic**: Status line, command input, M-x functionality
- **Configuration management**: `~/.config/tmax/init.tlisp` file loading and execution
- **Extensibility**: Custom functions, macros, and commands

## Key Components

### T-Lisp Interpreter
- **Tokenizer**: Lexical analysis with quasiquote support
- **Parser**: AST generation with proper error handling
- **Evaluator**: Expression evaluation with lexical scoping and tail-call optimization
- **Standard Library**: 31 built-in functions (arithmetic, lists, strings, control flow)
- **Macro System**: Full quasiquote support with compile-time expansion
- **Environment**: Lexical scoping with environment chains

### Editor Interface
- **Modal System**: Five modes (normal, insert, visual, command, mx)
- **Key Bindings**: Configurable mappings with mode-specific behavior
- **Buffer Management**: Multiple buffers with gap buffer implementation
- **Viewport**: Scrolling and cursor management for large files
- **Terminal Interface**: Raw mode with ANSI escape sequences

### Editor API (T-Lisp Functions)
- **Buffer Operations**: create, switch, insert, delete, text access
- **Cursor Management**: move, position queries with bounds checking
- **Mode Control**: get/set editor modes
- **Status Management**: status line updates and user feedback
- **File Operations**: handled through editor commands
- **M-x System**: Function execution by name

## Project Structure
```
tmax/
├── src/
│   ├── core/           # TypeScript core (terminal, filesystem, buffer)
│   ├── tlisp/          # T-Lisp interpreter
│   ├── editor/         # Editor with T-Lisp integration
│   ├── server/         # Daemon (JSON-RPC 2.0 over Unix socket)
│   ├── client/         # TUI client (ANSI rendering)
│   ├── frontend/       # Shared frontend interface + render helpers (Steep/ANSI)
│   └── main.ts         # Application entry point
├── test/               # Comprehensive test suite
├── scripts/            # Development scripts (REPL)
├── examples/           # Configuration examples
└── bin/                # Launcher scripts (tmax, tmaxclient)
```

## Usage Examples

### Basic Editing
```bash
# Daemon/client (recommended)
tmax file.txt            # Auto-start daemon + open file in TUI
tmax -e '(+ 1 2)'        # Evaluate T-Lisp on daemon
tmax --stop              # Stop daemon

# Direct editing
bun run start file.txt

# i - enter insert mode
# Escape - return to normal mode
# hjkl - navigate
# q - quit
# : - enter command mode
# SPC ; - enter M-x mode
```

### T-Lisp Customization
```lisp
;; ~/.config/tmax/init.tlisp configuration file
(defun word-count ()
  (let ((text (buffer-text)))
    (length (split-string text " "))))

(key-bind "w" "(cursor-move (+ (cursor-line) 5) (cursor-column))" "normal")

(defmacro save-and-quit ()
  '(progn (quick-save) (editor-quit)))
```

### M-x Commands
```
SPC ;           # Enter M-x mode
cursor-position # Show cursor position
editor-mode     # Show current mode
quit           # Quit editor
```

## Path-Scoped Rules

Detailed coding rules live in `rules/` — each file declares its scope on the first line. Read the ones that match what you're touching:

| File | Scope |
|------|-------|
| `rules/typescript.md` | `src/**/*.ts` — code style, Bun APIs |
| `rules/functional-programming.md` | `src/**/*.ts` — FP patterns, Task/TaskEither/Result/Option, monads, validation |
| `rules/tlisp.md` | `src/tlisp/**/*` — interpreter conventions, stdlib, macros |
| `rules/editor.md` | `src/editor/**/*` — modal system, key bindings, editor API |
| `rules/testing.md` | `test/**/*` — TDD workflow, bun test commands, test patterns |
| `rules/daemon-client.md` | `bin/**/*`, `src/server/**/*` — JSON-RPC protocol, sync direction, socket behavior |
| `rules/specs.md` | `docs/specs/**/*` — a graded spec and its record file: what goes where, the rounds, the names |
| `rules/machine.md` | `scripts/**`, `test/**`, `adws/**` — one heavy run at a time: the lock, the runner that ends a hung test, the baseline of a head |

## adw Pipeline (Agent-Driven Workflow)

The adw pipeline automates the full development cycle: **plan → spec-review → build → test → patch-review**, with a build↔test↔patch retry loop. Each stage is a TypeScript dispatcher that spawns an LLM CLI (`claude -p` or `codex exec`) as a subprocess. Stages share one workspace id (`agents/{adw-id}/`) where events, raw output, and state are collected.

**Architecture:** [ADR-0094](docs/adrs/ADR-0094-adw-pipeline-architecture.md). Full details in [the adws/ README](adws/).

**Worktree isolation (SPEC-065):** Fresh runs serialize plan + spec-review + spec-commit in the main checkout via a planning lock, then create a **sibling worktree** at `<repo>.<adw-id>/` on branch `adw/<id>`. Build/test/patch-review execute inside that worktree (`ADW_WORKTREE`), so concurrent pipelines never collide. Resume **validates** the recorded worktree (real `git worktree list --porcelain` check, not `existsSync`) and reuses or recreates it from the recorded `base_sha` (BUG-20). Specs: [SPEC-065](docs/specs/SPEC-065-adw-worktree-isolation.md), [BUG-20](docs/specs/BUG-20-worktree-duplication-on-resume.md).

### Running a pipeline

```bash
# Full 5-stage pipeline in a detached tmux window (survives terminal disconnects):
bun adws/adw-launch.ts "add a feature description"

# On an existing spec (skips plan):
bun adws/adw-launch.ts docs/specs/SPEC-056-browse-url.md

# Resume an interrupted run:
bun adws/adw-launch.ts --resume <workspace-id>

# Planning only (plan → spec-review, stops with status: planned):
bun adws/adw-launch.ts --script adw-plan-reviewspec.ts "add a feature description"

# Run a specific stage standalone:
bun adws/adw-spec-review.ts docs/specs/SPEC-056-browse-url.md
bun adws/adw-build.ts docs/specs/SPEC-056-browse-url.md
```

`/adw-plan "<description>"` (or `adw-launch.ts --script adw-plan-reviewspec.ts`) runs only plan → spec-review and leaves a resumable (`status: planned`) workspace. Build it with either `/adw-implement --resume <id>` or `/adw-implement docs/specs/SPEC-###.md` — both skip straight to build via spec-anchored discovery.

### Key concepts

- **Workspace id**: one `adw_id` per spec. All stages write under `agents/{id}/`. Spec-anchored discovery (`findWorkspaceBySpecPath`) reuses existing workspaces automatically.
- **tmux launcher**: `adw-launch.ts` runs pipelines in the `tmax` tmux session so they survive agent tool-call timeouts (~10 min ceiling). Always use the launcher for full pipeline runs.
- **Resume**: `--id <workspace>` auto-detects which stages completed and resumes at the first incomplete one. `--from-stage <stage>` overrides.
- **Checkpoint**: state is persisted after each stage completes, so resume is always correct.
- **build↔patch loop**: if patch-review finds gaps, the pipeline re-runs build (up to 3 times) before releasing.

### Pipeline files

| File | Role |
|------|------|
| `adws/adw-launch.ts` | tmux launcher CLI (entry point for full runs) |
| `adws/adw-plan-review-build-patch.ts` | 5-stage orchestrator (plan → review → build → test → patch-review) |
| `adws/adw-plan-reviewspec-build.ts` | 3-stage orchestrator (no patch-review) |
| `adws/adw-plan-reviewspec.ts` | 2-stage planning-only orchestrator (plan → review; terminal `status: planned`) |
| `adws/adw-plan.ts` | Stage 1: description → spec |
| `adws/adw-spec-review.ts` | Stage 2: spec → reviewed spec |
| `adws/adw-build.ts` | Stage 3: spec → implementation |
| `adws/adw-test.ts` | Stage 4: implementation → test results (unit + tmax-use e2e) |
| `adws/adw-patch-review.ts` | Stage 5: implementation → audit verdict |
| `adws/adws-modules/` | LLM interface modules (agent, reviewer, builder, patch-reviewer, workspace, tmux-launcher) |

## Common Tasks

### Adding New T-Lisp Functions
1. Add function to `src/editor/tlisp-api.ts`
2. Update interface types if needed
3. Add tests in `test/unit/editor.test.ts`

### Adding New Key Bindings
1. Add binding in `src/editor/editor.ts` (`initializeDefaultKeyMappings`)
2. Create corresponding T-Lisp function if needed
3. Test key handling behavior

### Extending Editor Modes
1. Update mode type in `src/editor/tlisp-api.ts`
2. Add mode-specific key handling
3. Update status line rendering
4. Add cursor positioning logic

## Rule table: each correction and what enforces it

Kept by the `correct` skill (pstack), first run 2026-12-15. When the operator corrects a
mistake: fix it and add a row. If a rule was already here and nothing enforces it, that is
a repeat — enforce it at the highest level that works in the same change. Drop a row once
its mistake cannot happen. Evidence lives in `docs/learnings.md` and the agent memory.

**The commit check in a new clone:** run `bun scripts/git-hooks/install.ts` once. It switches on the
check of `scripts/git-hooks/` (conflict markers, raw NUL bytes) and proves that it runs. The setting
lives in the shared `.git/config`, so every worktree of the clone has it; CI runs the same check.

| Rule (the mistake class) | Seen | What enforces it | Level |
|---|---|---|---|
| Every commit typechecks; no conflict markers; no raw NUL byte in a committed text file | 2026-12-15 (two tab self-reports); learnings: "Bun does not enforce TypeScript" | `scripts/git-hooks/pre-commit` (switched on by `bun scripts/git-hooks/install.ts`) and the CI job `content-check`: the same command, `scripts/git-hooks/check-content.ts`. An intentional marker is an exception with a reason and a date in `scripts/git-hooks/exceptions.txt`; the full typecheck stays in CI | hook + CI (enforced) |
| Never call `tmax` without a private socket and private `TMPDIR`/`HOME`, each one typed in front of the call: never held in a shell variable (zsh does not split an unquoted one) and never removed for a script; a bare `tmax -e` reaches or spawns a daemon | measured 3+ times, 2026-11-29 to 12-15; twice more on 2026-12-16 (a daemon started on the default socket; a daemon with the real HOME that rewrote the saved workspace of the user — restored from its `~` copy) | `scripts/run-tmax-private.ts` is the supported way for one run. Issue #502 will make tmax refuse a bare call that reaches the default socket of a live editor; it would catch neither of the two of 2026-12-16. A check that refuses a call without its three variables typed is proposed to the user, not built | wrapper (the bare path still exists) |
| A removal in a shared temp folder is its own command, by exact literal names, never through a variable or a wildcard | twice (2026-12-01, 2026-12-12) | nothing yet; the harness refusal is partial | docs (unenforced) |
| A wait loop sleeps in its body; never `until …; do :; done` | twice (2026-12-13, 2026-12-14; three cores burned each time) | nothing yet | docs (unenforced) |
| Never send keys or text to the user's editor without reading its pane in the same second | twice (2026-12-11, 2026-12-15) | `/tmax-safe-to-type` before any hand-driven send (tested 2026-12-16; it only reads: a listener on the socket and `tmax --ping`; `--NORMAL--` on the status line; no change that is not saved); `/tmax-open-file` for file opens. NOT covered: the user at the keyboard in the second after the read | a check run by hand before the send (not enforced) |
| A new regression test is SEEN to fail on the previous commit | learnings, 2026-11 | grading loops check it by hand; no gate | docs (unenforced) |
| A destructive git command (`reset --hard`, `checkout --`, `clean`) never runs in a checkout that may hold uncommitted work: read `git status --short` first, and never inside a proof or test setup | 2026-12-15 (a reset --hard in a hook proof destroyed uncommitted user edits in the main checkout; four files restored from the session transcript, two lost) | nothing yet; git offers no pre-reset hook | docs (unenforced) |
| A removal never runs on a path that was computed (`dirname("")` is `.`): the operand of a recursive removal is read and compared with the folder it is expected to be under, and a row that removes runs first in a disposable copy of the tree | 2026-12-19 (a row of a test removed the worktree of a tab: the uncommitted evidence of five rounds lost) | `docs/learnings.md` (the lesson landed with #506); the orders of the tabs: a removal by exact literal name only; no gate | docs (unenforced) |
| A tab is named for the piece it works on now (`work-<issue>-<what>`): when a tab takes another piece, its branch names that issue between its separators (`issue-<n>`, `docs-<n>-p<k>`) and the lead renames the tab | twice (2026-12-19: `work-473-manuals` on the branch of #470 for 22 hours; `work-505-guard` on the branch of #506) | `scripts/lead-watch.ts`: `TAB MISNAMED`, one line by tab whose label names another issue or RFC than its branch (its rows were seen red on `3e221b75`); the watcher of the lead runs the same check on the tabs of herdr at each look and wakes the lead | check (run by the watcher of the lead; the lead renames by hand) |
| A private `HOME` is never typed in front of a command of `scripts/heavy-run.ts` (`take`, `status`, `release`, `acquire`): `take` runs with the home of the account and takes the lock of the machine. The private `HOME`, `TMPDIR` and `TMAX_SOCKET` of a run go AFTER the `--`, inside the command the lock runs; a test names a folder of its own with `TMAX_HEAVY_LOCK_DIR` | 2026-12-20 (#627): a take started with a HOME that is not the home of the account took a lock under THAT home, said nothing of it, and its run went beside every heavy run of the machine | `scripts/heavy-run.ts`: with no folder named, every verb refuses (exit 2) under a HOME that is not the home of the account and says why, before anything runs; rows in `test/unit/heavy-run.test.ts` | script + test (enforced) |
| A private `HOME`, `TMPDIR` and `TMAX_SOCKET` are no sandbox: a real agent run by a test, a walk or a probe gets `npm_config_prefix=<a private folder>` and `NPM_CONFIG_UPDATE_NOTIFIER=false` in its environment; a key is pressed into a real program only on a screen the walk knows (a list is answered by its marker; on a screen of update the answer is the skip); the versions of the tools are read before and after | 2026-12-24 (#811 piece 3): a walk pressed Enter on the screen of update of a private Codex, and `npm install -g` upgraded the Codex of the ACCOUNT (the global prefix of npm is not under HOME); put back the same hour | nothing in the repository; the lesson is in `docs/learnings.md` ("A private HOME is no sandbox") and the orders of the tabs carry it; a script that starts a real agent with the private pair for npm is proposed, not built | docs (unenforced) |
