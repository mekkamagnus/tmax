# AGENTS.md

> **Workflow authority:** [`CLAUDE.md`](./CLAUDE.md) contains the authoritative, up-to-date project workflow. This file mirrors it for non-Claude agents. If the two files differ, follow `CLAUDE.md` and update this mirror.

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

## adw Pipeline (Agent-Driven Workflow)

The **adw** pipeline takes a specification to a change that is built, checked, reviewed and finally checked. Since SPEC-885 (2026-12-25) it runs on the **PureScript engine** (`adws/engine/`, RFC-056, [ADR-0337](docs/adrs/ADR-0337-adw-engine-default.md)): one graded run in a worktree of its own — build → the check of the round → a review → (below 9: a coach, a correction, again) → the final checks. The TypeScript runner (ADR-0094) stays in the repository as the way back.

**Running a pipeline**

```bash
bun run adw docs/specs/SPEC-###-name.md      # a graded run on a committed specification (in a detached tmux window)
bun run adw:resume 0f0e0d0c                   # go on where a run stands (eight hexadecimal characters)
bun adws/engine/bundle/adw-gate.js launch --plan "<a description>"     # write and review a specification: it ends at planned
bun adws/engine/bundle/adw-gate.js launch --dry-run <spec>            # the command and a preview: nothing is started
bun adws/engine/bundle/adw-gate.js flow status --id <workspace>       # where a run stands, and the way on
```

- **The door is `launch`** (`adws/engine/src/ADW/Launch.purs`). The scripts `adw` and `adw:resume` of `package.json` and the skills `/adw-plan` and `/adw-implement` name it.
- **What a caller gets.** A specification that is committed and has a table `## Criteria` (`rules/specs.md`): a graded `implement`, its criteria pinned from that table. A description with `--plan`: the recipe `planning` (its specification stays uncommitted in the worktree of the run: commit it, then `bun run adw <path>`). With `--recipe <name>`: that recipe. Every other flag of `flow` goes to the engine as given.
- **What is refused** (exit 2, nothing started): a description without `--plan` or `--recipe` (a graded run is held to criteria, and none is invented); a specification without its table, or not in the commit the run starts from; a base without a baseline of main (the message names `scripts/main-baseline.ts make` and the nearest ancestor that has one); a flag of the old runner; an id of another shape.
- **The profile of the operator**, `adws/operator.json`, gives what the caller does not: the commands of the checks (`scripts/adw-verify.ts`, the unit suite through `scripts/run-bounded.ts`, a row alone, the built manual), the bounds and the allowances (40 calls, 6 hours, 30 M tokens, a deadline of 60 minutes). The baseline of main is read from the folder `scripts/main-baseline.ts` writes.
- **The way back is one setting.** `ADW_RUNNER=typescript` before a command sends it to the TypeScript runner (`adws/adw-launch.ts` and its stages), whole and tested (`bun run test:adw:typescript`). An old command typed by hand goes to the engine, and a resume of a ten-character workspace id goes to the old runner, which keeps its own runs. Any other value of the setting is refused.
- **After a run.** VERIFIED: the change is in the worktree of the run (`<repo>.adw-<run>`), **uncommitted**; the commit, the suite and the sweep compared with main by name, the commit check and the push are the caller's. BLOCKED, FAILED or HELD: `flow status` names the way on (`flow resume --id <workspace> --retry`). The record is under `agents/<workspace>/runs/<run>/` and in `agents/ledger/`.
- **A step that did not stand is asked again BY THE ENGINE** (SPEC-886, 2026-12-25; ADR-0338): a job of a model whose deadline ended it, that failed, whose answer could not be read, that crashed; a research whose structured end does not stand; the jobs of the loop; a check that was killed, or that failed where no baseline of main tells a row of load from a row of logic — inside the three attempts of its step, the next try told what was wrong. A run keeps the deadline of its jobs in its record (a resume typed on `flow` gives it again), and every recipe with a check takes the baseline of main and a row alone through the door. What the engine does not ask again stops the run, and the first line of the block says why and the way; the last line names every asking again. `adws/engine/README.md`, "The engine goes on by itself".
- **Tests**: `bun run test:adw` runs the tests of the engine (`adws/engine/tests.txt`); `bun run test:adw:typescript` those of the old runner (`adws/typescript-runner-tests.txt`).

### Pipeline files

| File | Role |
|------|------|
| `adws/engine/bundle/adw-gate.js` | The engine (a committed bundle, made by `adws/engine/build.sh`): `launch`, `flow`, `task`, `ws`, `ledger`, `trigger` |
| `adws/engine/src/ADW/Launch.purs` | `launch`: the door of a caller (the switch, the profile, the baseline, tmux) |
| `adws/operator.json` | The profile of the operator: the commands, the bounds and the allowances of a run of this repository |
| `scripts/adw-verify.ts` | The check of a round: the tests of the fix, the four typechecks, the red witness |
| `adws/adw-forward.ts` | The switch at the door of the old runner: the first import of each of its entry scripts |
| `adws/README.md` | The commands, and the way back |
| `adws/adw-*.ts`, `adws/adws-modules/` | The TypeScript runner (ADR-0094): the way back, until its own piece removes it |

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
