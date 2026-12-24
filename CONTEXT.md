# CONTEXT.md

Domain glossary for the tmax project.

## Keymaps

A **keymap** is a tagged alist: `(:keymap (key . binding) ...)`. The `:keymap` tag distinguishes keymaps from other lists. A binding's value is either a command string (e.g., `"(cursor-move ...)"`) or another keymap (for prefix keys like `g` in `gg`).

Each mode has its own keymap variable: `*normal-mode-keymap*`, `*insert-mode-keymap*`, etc. The active keymap is tracked by `*current-keymap*`, which TypeScript swaps on mode change.

**Prefix key** — a key bound to a nested keymap rather than a command. After pressing a prefix key, T-Lisp buffers the next key and looks it up in the nested keymap. Prefix state lives in T-Lisp, not TypeScript.

**key-bind** — procedural function that inserts or updates an entry in a mode keymap. Users call it from `init.tlisp` to customize bindings. Analogous to Emacs' `define-key`.

## Key Dispatch

**handle-key** — single entry point. TypeScript calls `(handle-key "h")` with one key. T-Lisp does lookup, executes the command if bound, and returns a status: `:executed`, `:prefix`, or `:unbound`. TypeScript never tracks key sequences.

## Test Layers

**Bun tests** — TypeScript-level tests run with `bun test`. Tests TypeScript core, interpreter internals, integration.

**T-Lisp tests** — tests written in T-Lisp using `deftest` / `assert-true` / `assert-equal` etc. Tests editor commands, key bindings, user-facing T-Lisp API.

## Init File

User configuration lives at `~/.config/tmax/init.tlisp` (not `.tmaxrc`). Loaded at startup via `--init-file` flag (default: `~/.config/tmax/init.tlisp`).

## Editor Architecture

TypeScript core handles terminal I/O, file system, rendering, and runs the T-Lisp interpreter. T-Lisp handles all editor logic: commands, modes, key bindings, extensibility. Zero external dependencies. Runs on Bun.

## ADW (Agent-Driven Workflow)

**adw** is the project's development pipeline. Since SPEC-885 (2026-12-25) it runs on the **engine** of RFC-056 (`adws/engine/`, PureScript): a graded run in a worktree of its own — the build, the check of the round, a review, a coach and a correction below 9, and the final checks. The door of every caller is `bun adws/engine/bundle/adw-gate.js launch` (`bun run adw <spec>`): a committed specification with a table `## Criteria` is a graded `implement`; `--plan "<a description>"` writes and reviews a specification. What the engine cannot do from what it is given is refused before anything starts. The commands, the bounds and the allowances of a run are in `adws/operator.json`.

**Workspace** — one id of eight hexadecimal characters by piece, one run by execution of it. The record of a run is under `agents/<workspace>/runs/<run>/` and in the committed ledger `agents/ledger/`. A run ends VERIFIED, BLOCKED, FAILED or HELD; the change it made stays uncommitted in its worktree, and the landing is the caller's.

**The way back** — the TypeScript runner (`adws/adw-*.ts`, ADR-0094) stays in the repository until its own piece removes it: `ADW_RUNNER=typescript` before a command runs it.

**TRT (tmax Runtime Testing)** — the T-Lisp-native test framework (`src/tlisp/core/trt/`), replacing the old TS test framework. Run via `bin/trt` or `bun run test:trt`.

**Observability** — `*daemon*` virtual buffer + log-store (`src/editor/log-store.ts`) for daemon lifecycle events. `*Messages*` is now read-only, backed by the log store.

**ADW vs Demo** — a *demo* (`demos/*.yaml`) is visual: it assumes a live tmux session + TUI frame, narrates for a human, and asserts nothing. An *adw pipeline run* is headless, self-contained, and runs to completion. An *adw e2e test* (`adw-run-e2e.ts`) is a headless test runner that drives the editor via the daemon socket and asserts state.
