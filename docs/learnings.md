# Learnings

## Workflow: Repository-local tmax must run repository code

When `tmax` is invoked from inside the tmax repository, launcher and demo validation must prove that the daemon and client originate from the current checkout. A globally installed `tmax` is not an acceptable substitute, even when it appears earlier on `PATH`. Tests and playbooks that claim to exercise normal launch behavior must use the same repository-local entry path a developer uses and must detect stale or foreign daemon code.

**Rule:** Reproduce launcher and UI behavior through the repository-local `tmax` command, verify the daemon/client source identity, and reject stale global or pre-refactor processes before accepting an e2e result.

## Type Safety: Bun does not enforce TypeScript

Bun strips types at runtime without checking them. `bun test` and `bun run start` pass even with hundreds of type errors. ALWAYS run `bunx tsc --noEmit` (or the `typecheck` script) after changes. The CI pipeline enforces this, but run it locally before pushing.

**Rule:** Every PR must pass `bun run typecheck` with zero errors.

## Architecture: Completion is editor logic

Treat completion and minibuffer behavior as editor logic under the Emacs C/Lisp split. T-Lisp owns completion tables, matching styles, annotations, candidate ordering, navigation, selection, key semantics, and commands. TypeScript may expose only factual/runtime/display primitives, generic frame-local transport, and rendering of a T-Lisp-produced view model.

## Workflow: Debug tmax through the daemon first

When debugging tmax, start with the daemon/client API (`tmaxclient --status`, `--frames`, `--messages`, `--key`, `--eval`) before creating tmux sessions or injecting terminal keys. Use the existing `tmax` tmux session for manual observation, and create isolated `tmax-ui-*` sessions only through the UI harness for renderer tests. Stale `tmax-ui-*` sessions should be audited before starting new manual sessions.

## Workflow: Resuming an adw stage requires `--id`

When resuming an interrupted adw pipeline stage by running a child dispatcher directly (e.g. `bun adws/adw-spec-review.ts <spec>` after the orchestrator's stage 2 timed out), **always pass `--id <workspace-id>`** to continue in the same workspace. Omitting `--id` mints a fresh workspace id, scattering the stage's events across a new `agents/{new-id}/` dir and breaking the single-workspace-per-spec contract.

**Rule:** To resume stage N of workspace `<id>`, run `bun adws/adw-<stage>.ts --id <id> <args>` — never the bare `bun adws/adw-<stage>.ts <args>`. The orchestrator passes `--id` automatically; manual resumes must do the same. If you forget, the errant workspace must be reconciled (events merged chronologically into the original `agents/{id}/`, then the errant dir deleted) — which is error-prone manual work.

**Corollary — the 10-minute task ceiling vs. real pipeline durations.** A full `plan → review → build` run takes 30–60+ minutes (plan ~8min, codex review ~5min, codex upgrade ~5min, `/implement` ~15–30min). Background tasks are killed at ~10 minutes. For live e2e pipeline runs, either run each stage separately (with `--id` to stay in one workspace) or accept that a single orchestrator invocation will be killed mid-flight. Don't expect one `bun adws/adw-plan-reviewspec-build.ts` call to complete inside the task ceiling.

## T-Lisp language gotchas (verified against src/tlisp)

Persistent surprises that cost real debugging time. Check these before assuming a `.tlisp` file is correct.

1. **`eq` does NOT work on symbols.** `(eq 'foo 'foo)` returns `nil`. Use `equal` for symbol/value comparison. The codebase idiom is `equal` (see `trt/assertions.tlisp:167` `(equal type-sym 'string)`); `eq` is only safe for numbers and the singleton `t`/`nil` booleans.
2. **String literals cannot span multiple lines.** A docstring like `"foo\nbar"` written across two source lines is an unterminated string. Keep docstrings on one line.
3. **`nil` is type `"nil"`, not an empty list.** `(cons 1 nil)` errors with "cons requires second argument to be a list". Seed list accumulators with `(list)`, not `nil`. `(null nil)` and `(null (list))` are both `t`, but `cons`/`listp` distinguish them (`(listp nil)` is `nil`). **The empty-list VALUE is also TRUTHY to `if`/`and`/`or` — including `(cdr (list "a"))`, the tail past the last element** (verified 2026-11-23: `(if (list) 1 2)` → 1; `(if (cdr (list "a")) 1 2)` → 1; `(null (cdr (list "a")))` → `t`). So "is there another element?" is asked with `null` or `length`, never with a bare value or `(cdr x)` in a condition. `(if (cdr items) …)` recurses once past the end of every list: it held every event batch in r154 and left a trailing separator on every row of a fikra transcript note from r155c to r155f. Module-qualified names resolve only for EXPORTED symbols — an unexported `defun` is "Undefined symbol" through `module/name` (by design).
4. **`t` is the boolean true, not a symbol.** A parameter named `t` — e.g. `(defun run (t) …)` — fails with "lambda parameter must be a symbol" (`paramType: "boolean"`). Rename to `task`/`thunk`/etc. Same applies to any binding name that collides with `t`/`nil`.
5. **`cond` clauses take exactly 2 elements** (condition + expression). Multiple body forms need `(progn …)`: `(t (progn a b))`, not `(t a b)`.
6. **Promises are transient — the async evaluator auto-unwraps every call result** (`evaluator.ts:2419`/`:2426`, `awaitIfPromise`). A promise returned by any function (including `make-promise`) is resolved at the call boundary and does not survive as a first-class value. You cannot bind a promise and later feed it to `promise-then`/`promise-value` — the binding holds the unwrapped value. `make-promise` supports deferred-async (its resolution becomes the enclosing expression's value) but not promise-as-value without an evaluator change (RFC-018 Step 1.4b).
7. **`async-let` only works under the async evaluator** (`executeAsync`). The standalone CLI's top level uses sync `execute`, so a top-level `async-let` form reports "Undefined symbol: async-let". Test async behavior through `interpreter.executeAsync!` (see `test/unit/tlisp-async.test.ts`), not the CLI.

**Rule:** when writing `.tlisp`, verify against the actual interpreter early (a `(require-module …)` + a few `(print …)` forms via `bun run src/tlisp/cli.ts`) rather than assuming Common-Lisp semantics. T-Lisp is Emacs-ish but has sharp edges above.

## Workflow: Never delete a worktree that has uncommitted implementation files

When a build stage fails at a **gate** (typecheck, e2e) but claude's `/implement` dispatch **succeeded**, the worktree contains ~50 minutes of uncommitted implementation work. Deleting the worktree (`git worktree remove --force` + `rm -rf agents/<id>`) throws all of it away. The orchestrator will re-dispatch claude on resume, forcing a full re-implementation.

**Before cleanup, check:** `git -C <worktree> status --short` — if it shows new/modified files, the dispatch succeeded and the implementation exists. Either:
- **Fix the gate issue and resume** without removing the worktree (claude re-dispatches but the files are already there)
- **Cherry-pick or copy the files** to a temp branch before cleanup

**Gate failures vs. dispatch failures:** A gate failure (typecheck, e2e) means the implementation is good but the environment/dependencies have issues — this is fixable without re-implementation. A dispatch failure (claude exited non-zero, rate limit, timeout with no files written) means there's nothing to preserve.

**Rule:** `git -C <worktree> status --short` before any `worktree remove`. If files exist, preserve them.

## Pipeline: Ensure @types/node is an explicit devDependency

The typecheck gate runs `bunx tsc --noEmit --project tsconfig.src.json` in the **worktree**, which has its own `node_modules/` (populated by `bun install` at worktree creation). If `@types/node` is only a transitive dependency (pulled in by `@types/bun`), tsc fails with `Cannot find name 'process'` across all `src/` files — even though the main checkout works fine (its `node_modules/` has the transitive dep).

**Fix:** Add `"@types/node"` explicitly to `devDependencies` in `package.json` and add `"types": ["node", "bun"]` to `tsconfig.json`. This ensures every worktree gets `@types/node` via `bun install`.

**Rule:** Any type used by `src/` code must be an explicit devDependency, not just a transitive one.

## Pipeline: Uncommitted changes don't propagate to worktrees

Worktrees are created from the committed HEAD (`base_sha`), not the working tree. If you edit files in the main checkout (model defaults, permissions flags, tsconfig fixes) but don't commit them, the worktree gets the old code. This causes confusing failures where "I just fixed this" doesn't take effect.

**Rule:** Commit fixes to main before launching a pipeline that creates worktrees. Verify with `git diff HEAD -- <file>` that changes are committed.

## Pipeline: `/goal` mode works but Claude ignores the worktree cwd (SPEC-065 regression)

CHORE-40 added `/goal` mode to the build stage. The CHORE-39 re-run (workspace `01KW4T4HZ6`) proved `/goal` delivers ~3× the work of the previous 3-session run: 451 goal turns, 83 minutes, $22.53, 3 commits delivering Phases 2–4. The mechanism works as designed — Claude iterates within one session, running typecheck/tests between phases, then emits `ADW_GOAL_EXHAUSTED` with a summary.

**But:** Claude committed its work to `main` in the main repo, NOT to the worktree's `adw/<id>` branch. The worktree was empty. Root cause: Claude's working-directory awareness hardcodes `cd /Users/.../tmax` (the main repo) on every Bash command — 80 commands cd'd to main, only 12 referenced the worktree path. The `ADW_WORKTREE` env var sets the spawn cwd correctly, but Claude's own `cd` overrides it on every command.

**Rule:** Worktree isolation via cwd is insufficient for `/goal` mode. Claude must be told (in the prompt) that its working directory is the worktree, OR the build stage must detect commits-on-wrong-branch and refuse/cherry-pick. This is BUG-22 (to be filed): "Claude `/goal` mode commits to main instead of worktree branch."

## Pipeline: `goal-exhausted` then post-build typecheck gate = hard failure

When `/goal` exits exhausted (goal not met), the orchestrator runs a post-build typecheck gate. If the tree isn't fully green at that point (Claude's self-reported "green" was optimistic), the gate fails with exit code 2 and the pipeline dies before patch-review can run. This defeats the two-layer model: the outer loop never gets a chance to retry.

**Rule:** `goal-exhausted` should NOT trigger the hard typecheck gate. The gate should run only on `goal-met`. On `goal-exhausted`, skip straight to patch-review (which produces the `gaps` verdict that drives the retry loop). This is BUG-23 (to be filed).

## Testing: `0w` count-prefix regression is a test-isolation issue

The CHORE-39 refactor (`this.state` → `this.model`) introduced a state-leak between tests: `0w` passes in isolation but fails when run with siblings in `count-prefix.test.ts`. The digit logic is unchanged; the leak is in how editor state resets between tests. When refactoring editor internals, run the FULL test file (not just the targeted test) to catch cross-test state leaks.

## Pipeline: BUG-22 — Claude hardcodes `cd <main-repo>`, ignoring the worktree spawn cwd

**Rule:** The adw build stage spawns Claude with `cwd: <worktree>`, but Claude's Bash tool calls contain `cd /Users/.../tmax` (the main repo), overriding the spawn cwd. Every build's edits land in the main repo, not the worktree branch — losing the diff for patch-review and requiring manual recovery. Fix: `buildImplementPrompt()` prepends a worktree directive to the prompt text instructing Claude to work relative to its current directory and never `cd` to a hardcoded path. This is a prompt-level fix because the spawn cwd is correct; Claude just ignores it. When recovering work after a pipeline run, check BOTH the worktree AND the main repo working tree.

## Pipeline: BUG-16 — test:unit cumulative hang is deeper than shutdown cleanup

**Rule:** The `server-daemon-hardening.test.ts` and `server-observability.test.ts` files hang the full `test:unit` suite. Attempted fixes (destroyAllConnections in shutdown, removeAllListeners, SIGTERM removal, forceShutdown on rejected second servers) either didn't resolve the hang or introduced regressions (removeAllListeners wiped error handlers; SIGTERM removal was too aggressive). The leak is NOT just the shutdown path — it involves half-open sockets from rejected second-server starts AND possibly editor-internal timers. The `run-unit-tests.ts` wrapper force-kills after the summary line, but when a test hangs mid-suite (no summary appears), the wrapper waits for its hard timeout. Do NOT attempt to fix BUG-16 with broad `removeAllListeners` or `process.removeAllListeners` calls — they break legitimate handlers. The fix needs per-handle identification via `process._getActiveHandles()` in the specific hanging tests.

## Testing: Evaluator changes need broad editor/handler regression, not just evaluator tests

The evaluator has TWO execution paths — sync (`execute`→`evalList`) and async (`executeAsync`→`evalListAsync`) — with SEPARATE dispatch. The editor routes every key binding through the ASYNC path (`executeCommandAsync`→`evalListAsync`), while direct `interpreter.execute()` probes and many internals use the SYNC path.

**Rule:** When refactoring `src/tlisp/evaluator.ts` (or `src/tlisp/evaluator/*`), the evaluator-only test gate (`evaluator.test.ts`, `tail-call.test.ts`, `macros.test.ts`, …) is NOT sufficient. Always also run a broad editor/handler regression (`count-prefix`, `vim-dispatch`, `minibuffer-input`, `macro-recording`, `visual-mode-selection`, `markdown-commands`) — these drive behavior through `handleKey`→async eval and catch async-path bugs the sync-only evaluator gate masks.

**Concrete failure (CHORE-44 Change 4):** extracting the special-form table into `special-form-dispatch.ts` mistyped the `set!` key as `set` (dropped `!`). `isSpecialForm("set!")` returned false, so `evalListAsync` mis-dispatched every `(set! …)` as a function call → "Undefined symbol: set!". The SYNC path kept its `case "set!"`, so direct eval probes worked and the evaluator gate stayed green — but 40 editor tests broke because the vim-parity T-Lisp modules mutate state via `set!` on the async path. The bug shipped across Changes 4–5 because each change's narrow gate missed it. Bisect (`git checkout <commit>` + run the 4 suspect files) isolated it to the exact commit.

**Diagnostic trick:** if a T-Lisp primitive is "Undefined symbol" but TS builtins (`count-get`) work, suspect the async special-form dispatch table, not module loading. Probe both `(vim-n 1)` (module-loaded) and `(count-get)` (TS builtin) to distinguish.

## Testing: tmax-use "Undefined symbol" is a swallowed .tlisp parse error, not a race

An intermittent `Undefined symbol: <cmd>` from a tmax-use playbook is NOT an evalReady/module-load race. `server.ts start()` is sequential — `await startEditor()` (which synchronously runs `loadCoreBindings` → the `(require-module …)` chain via synchronous `interpreter.execute`; `loadModuleFromDisk` returns `Either`, not a `Promise`) runs BEFORE `await startSocket()`, so the socket file cannot appear until the command is registered. The real cause is `loadCoreBindings` SWALLOWING module-load errors (`src/editor/runtime/binding-runtime.ts:148-159`: it `console.warn`s + `loadFallbackBindings()` + sets `coreBindingsLoaded(true)` regardless) — a syntax error in a required `.tlisp` leaves the command undefined while the daemon starts normally. (BUG-60 was initially misdiagnosed as a race; verify-gate disproved it.)

**Rule:** On `Undefined symbol: <cmd>` in tmax-use, check the daemon's stderr for "Failed to load some core bindings" and bisect the `.tlisp` files — do NOT add readiness/race gates. Run playbooks SOLO with `HOME=$(mktemp -d)` after `pkill -f src/server.ts` to isolate from stale-daemon socket reuse (a separate, real contributor).

## Testing: a regression test must be SEEN to fail on the previous commit

A test written after the fix proves nothing until it has run against the old code: swap the old source in (`git show HEAD:<file> > <file>`), run the new tests, record the failures, restore. A test that PASSES there is vacuous — it is not exercising the path its name claims.

**Example (r155f, `test/unit/fikra-backend-ollama.test.ts`):** a "no warning" test passed on the old source, where the warning was known to fire. Its wait was `settleRefireFrom(ed, before, …)` with `before` = the request id read BEFORE the seeded call. The seeded call's own id already differed from it, so the helper took the seeded call for the sentinel's re-fire, ended the turn before the child exited — and the sentinel, which does the work under test, never ran (no `tool-result` row in the log was the tell). In that suite, wait on a SENTINEL-PRODUCED marker (the `[ckpt …` marker, the row), or when there is none, on a request id NEWER than the seeded one (`before` = the id read immediately after `call`, and assert it equals the seeded id).

**Rule:** Run every new regression test against the previous commit's source and paste the failure into the ledger. "Passes on both" means rewrite the test, not ship it.

## Testing: an ad-hoc multi-file `bun test` can stall where every file passes alone

Observed 2026-11-23 (r155f): the 23 non-ollama `fikra-*` suites each pass alone in seconds (331 tests), but one `bun test <those 23 files>` invocation printed no result line in 10 minutes — and again under a 400 s cap with the PREVIOUS commit's source swapped in, so it was not that change. The cause was NOT identified; do not repeat a guess as the reason. The project's own entry point, `bun run test:unit` → `scripts/run-unit-tests.ts`, wraps `bun test` with an inactivity timeout precisely because a blocked test and a passed-but-not-exited suite look the same from outside.

**Rule:** When a batch stalls, do not read the empty log as a verdict. Run per file under a hard cap (`perl -e 'alarm shift; exec @ARGV' 150 bun test <file> --timeout 90000`), classify PASS / FAIL / HANG per file, and reproduce any FAIL or HANG with the previous commit's source before attributing it.

## T-Lisp: `completing-read` is async — multi-prompt flows need a state machine

`completing-read` switches the editor to `mx` mode and returns immediately; the accept handler runs later on Enter. Only the LAST live session survives, so a single `defun` cannot `while`-loop multiple prompts (each iteration overwrites the prior session). Adding a timer primitive or editing the TS command-handler are off-limits (logic stays in T-Lisp).

**Rule:** For per-item interactive flows (`save-some-buffers`, the `kill-buffer` save gate), prime a module-`defvar` queue + open the first prompt, then process one answer per accept-handler call, opening the next or restoring+summarizing when drained (ADR-0168).

## T-Lisp: cross-module calls resolve via `funcall`, not bare names

A `defun` in module A calling a `defun` from module B by bare name does NOT resolve — module exports are not implicitly global from another module's defun body. The latent symptom is a command that works through the TS fallback path but throws "Undefined symbol" on the T-Lisp dispatch path.

**Rule:** Call cross-module T-Lisp functions via `(funcall "name" …)` (resolved through `resolveUniqueExport`), not bare `(name …)`. (Encountered: `command-line.tlisp` `:w`/`:bd` needed `(funcall "save-buffer" …)` / `(funcall "kill-buffer" …)`.)

## T-Lisp: `defmodule` rejects `--` in defun names

A `(defun name--private …)` inside a `(defmodule …)` parses fine and works in a bare interpreter, but is left UNDEFINED when the module is loaded via `require-module` — single-dash neighbors define correctly (the module export/symbol machinery mishandles `--`). [BUG-63]

**Rule:** Don't use `--` in `defun` names inside modules; use single-dash names or inline `(lambda …)` predicates for private helpers.

## Editing: `buffer-switch` bumps recency — don't cycle on a recency-sorted list

`buffer-switch` calls `touchBuffer` (`src/editor/editor.ts`) on every invocation, bumping the switched-to buffer's recency. A `next-buffer`/`previous-buffer` that recomputes a recency-sorted list each call ping-pongs between the two most-recent buffers and never visits the rest (C→B→C→B…). [SPEC-073]

**Rule:** Build buffer cycling on a STABLE ordering — `(filter non-special (buffer-list))` (Map insertion order, not reordered on switch). A future non-self-bumping recency primitive would restore true-recency cycling (SPEC-087).

## Contract: re-baseline `.chore44-baseline/` when the public API intentionally grows

`test/unit/chore44-baseline-inventory.test.ts` freezes the `createEditorAPI` inventory (`.chore44-baseline/api-names-static.txt`) and the Editor public-method surface (`editor-methods.txt`); `test/unit/editor-api-registry.test.ts` hardcodes the count. Adding a primitive or Editor method turns these red — by design (a change-detector).

**Rule:** When you intentionally add a public API primitive or Editor method, regenerate the baselines (compute the live set the way the test does — `Array.from(createEditorAPI(ctx).keys())` and `Object.getOwnPropertyNames(Editor.prototype)` filtered, sorted — and write it) and update the hardcoded count. Do NOT silence the test.

## Editing: emitting `\0` (or other control-char escapes) in Edit/Write tool calls can write a RAW byte into the file

When tool-call content should contain the two-character escape `\0` (backslash + zero) inside a string literal, the emitted content may instead carry a single raw NUL byte — the file then "contains `"\0"`" functionally but grep/rg treat it as binary (matches silently vanish), tsc/JSC may still parse it, and diffs look invisible. Happened twice in one session (interpreter key + test key helper); both times grep "misfiring" was the tell.

**Rule:** Never hand-type `\0` in generated source. Use `String.fromCharCode(0)` (or `"\\0"` only via a scripted `perl -i` write). If greps return nothing for text you know is in a file, hexdump the line (`sed -n 'Np' f | od -c`) before trusting the search — a raw control byte makes grep/rg skip the file as binary.

## Build: rapid successive `build:tmax` compiles can poison the binary

2026-11-20 (fikra UI arc): after several rapid back-to-back `bun run build:tmax` iterations, the produced binary loaded only PART of the core .tlisp bindings in the daemon (fikra/SPC-a subtree missing, `editor-dispatch-command-line` undefined) while the same source loaded perfectly in test fixtures and all embedded asset strings were present in the binary. `rm dist/tmax` + rebuild fixed it instantly.

**Rule:** when a freshly built `dist/tmax` shows impossible "module/binding not loaded" behavior that the source tree contradicts, delete `dist/tmax` and rebuild once before debugging the .tlisp. Never bisect source against a binary produced by 4+ rebuilds-in-a-row without a clean.

## Fikra streaming render — the buffer-ownership question (round 22-23, OPEN)

2026-11-20: live sessions prove 243 text-deltas reach the FAEP log while the TUI's *Fikra* never grows during a turn (and after turn-end the TUI shows only the turn header). `buffer-append-to` (by-name append, committed 3e68b20) works when probed via `-e`, but the filter-context render still doesn't land in the TUI's view — AND the headless `-e` session's buffer-list shows `*Fikra-Capture*` (chat state it should never have). The buffer-sharing model between the daemon's `-e` editor and the TUI frame editor is contradictory across observations (round 9 saw sharing; this session sees divergence).

**Rule:** before the next streaming-render attempt, instrument `fikra-event-emit-batch-for`'s render path to append-file its target/`buffer-append-to` result to /tmp (the condition-case currently swallows everything), and dump BOTH sessions' `*Fikra*` line counts mid-turn. Do not add more render-path variants on top of an unverified ownership model.

## The frozen-streaming chase: a load failure wearing a render bug's clothes (2026-11-20, rounds 22-24)

Three rounds hunted a "streaming render" failure (243 deltas logged, buffer frozen). Root cause: a round-22 edit to event.tlisp broke the file for the reader ("Expected ')' to close list") — **fikra/event silently failed to LOAD in every daemon**; nothing downstream could render. The suites stayed green because subsets passed (the failing shape only surfaces when the module loads in the daemon / full sweep), and the module loader swallows per-file errors (round-1 learning, again).

**Rules:**
1. After ANY .tlisp edit: run `bun run /tmp/eval-check.ts <file>` (interpreter.execute on the file) AND a daemon-side `(require-module ...)` smoke — parse-check alone passed on the broken file.
2. When a runtime feature "silently stops working," grep *Messages* for module-load errors FIRST — before theorizing about the feature's own code.
3. The `buffer-append-to` by-name primitive has a buffer-instance mismatch (returns the text while buffer-text reads empty in the same fixture) — sort the editor/ctx buffer-ownership model before revisiting named appends.

## Streaming render — narrowed to the first-batch-only pattern (round 26)

With the module-load repair live: the FIRST streamed batch renders ("AI: 1. Terminal editors are text-editing" appears in the daemon-side *Fikra*), then later batches stop landing while all 138 deltas reach the log. Daemon-side *Fikra* has 6 lines at turn end; buffer-current in the eval context reads *Fikra* throughout. So the `(string= (buffer-current) target-buffer)` gate passes but only early appends land — suspect the RENDER TEXT is empty for later batches (the text-run state machine: `fikra-text-open` threading in emit-batch-for's per-chunk batches — deltas 2..N join an OPEN run and render "" when open... check `fikra-event-render-batch`: with `fikra-text-open`=t, subsequent delta-only batches render the text but NO prefix — text should still flow. Next: instrument render-batch's returned length per batch in the filter.

## Streaming render — root cause FOUND: the filter's evalTlisp owns a separate editor session (round 27-28)

The make-process :filter/:sentinel callbacks' ctx.evalTlisp run in their OWN editor session (own buffers, own buffer-current) — NOT the spawning TUI editor's. Proven by probe: a switch-around append landed 46 lines of streamed text in the filter-side *Fikra* while the TUI's buffer kept exactly one batch (the turn-send/turn-begin events, which emit from the editor context). buffer-append-to's "instance mismatch" was this same fact.

**The correct fix (next session, one seam):** wire the process callbacks' ctx.evalTlisp to the SPAWNING editor's session — the make-process primitive captures ctx at spawn; the ctx that reaches ops.set('make-process') must be the spawning editor's EditorAPIContext (check how ctx is threaded in tlisp-api.ts buildEditorAPIContributions vs which editor instance the daemon evaluates against). Once the filter evaluates in the TUI's session, the existing current-buffer gate renders streaming correctly — no render-path changes needed.

**Do not:** add switch-arounds or by-name appends in the render path (they land in the wrong session — reverted in 069cd60's successor; the safe gated form + this note shipped instead).

## Streaming+wrap final state (round 30)

Data path VERIFIED: daemon-side *Fikra* holds the complete 738-char streamed reply after a live turn (switch-around render, b74a816). Display gap isolated to ONE fact: the TUI renders the long AI line as a single clipped row — zero wrap continuation rows — while the daemon's mode line shows Fill active (auto-fill on, implying config.wordWrap=true). Next session's FIRST command: `TMAX_SOCKET=<sock> tmax` → fetch the wire's actual config — call the render-state RPC (or grep the keypress response) and read `config.wordWrap`. If true on the wire → client render path (renderSingleWindowWrapped never taken — check tui-client's render() state plumbing); if false → the daemon editor's config (applyBuiltinModeEffect/hasConfigAccess) despite the lighter.

## L2 last-last-mile (round 34): the bridge script must be LOCATABLE, not just absolute

claude 2.1.329 has --permission-prompt-tool (the 19-round wall fell); the gate FIRES live — the CLI routed Write's permission to mcp__tmax-confirmation__permission. Remaining: the mcp-config points at bin/tmax-mcp-confirmation.ts, which (a) as a RELATIVE path resolved against the user project ("Available MCP tools: none" — fixed to absolute in c5d5d5c), and (b) the absolute attempt via pwd picked the DAEMON's cwd (/tmp/fikra-demo when launched from there) — wrong: the script lives in the tmax installation, which the daemon does NOT expose to T-Lisp.

**The seam:** add a `(tmax-root)` primitive — source mode: `resolve(import.meta.dir + "/../..")` (the exec-target.ts pattern); compiled mode: extract bin/tmax-mcp-confirmation.ts from the $bunfs assets to a cache dir at first use (bin/ is NOT currently a --asset in build:tmax — add it). fikra-claude-mcp-bridge-path then returns `(tmax-root) + "/bin/tmax-mcp-confirmation.ts"`. Tests: the approvals contract already asserts absolute — will pass unchanged. THEN rerun the live mediated turn; expect the boxed gate mid-turn and y to settle the parked RPC.

## L2 GATE IS LIVE (round 36) — one scope check away from the 9

The full chain WORKS end-to-end now: claude 2.1.329 → --permission-prompt-tool → standalone-bundled bridge (build:tmax bundles + embeds; extraction to ~/.cache verified handshaking) → confirmation/mediate to the daemon → **the tool-result came back "reject"** — the CLI ASKED and fikra ANSWERED. The remaining bug is in `fikra-approval-scope-live-p` (approvals.tlisp ~line 80): it validates thread==current AND turn==turn-count AND status=="running" — the live mediate was rejected as dead-scope. Diagnose: log the scope triple at enqueue (thread id, scope's turn, status) vs the incoming scope string; likely the turn-count timing (mediate arrives pre-bump) or the status check ("running" vs actual). Fix that one check → the boxed gate renders mid-turn → y settles the parked RPC → capture = the LIVE CLI-MEDIATED APPROVAL = codex's 19-round demand.

Build chain (all landed, bcb0c7f): bundle bridge → embed → extract → spawnable path in mcp-config. Commits: 67baad3 (basename asset path), e5efcb8 (no double path), bcb0c7f (standalone bundle).

## L2 reject narrowed past scope-live (round 37): the rejection is UPSTREAM of the handler

Live evidence: the mediate arrives (tool-result "reject") but /tmp/scope-debug.log (instrumented inside fikra-approval-scope-live-p) is EMPTY — the handler never ran. Per confirmation-service.mediate, the pre-handler rejects are: unknown-token, stale-token, cross-source-token, no-handler-registered (all settle "invalid"; then timeout). The mediate result's `scope` field names the reason — the CLI only surfaces "reject", so capture it server-side: log `JSON.stringify(result)` in the confirmation/mediate RPC handler (handlers/confirmation.ts ~line 20), or call the service directly: `TMAX_SOCKET=<sock> tmax` eval `(confirmation-token-mint "fikra" "main/1")` then drive the mediate RPC by hand with that token and read the returned scope. PRIME SUSPECT: instance mismatch — the T-Lisp ops (confirmation-handler-register / confirmation-token-mint) may bind to a DIFFERENT ConfirmationService instance than the RPC handler's `confirmationService` (singleton import vs per-editor construction — check src/editor/api/confirmation-service.ts exports: singleton? and what the daemon's RPC layer imports). If instances differ: tokens mint into one map, mediate consults another → unknown-token, and handlers register into the wrong map → no-handler.

## Narrow panel verified (round 21); r45's y went to the wrong buffer

The 44-col panel renders cleanly in the live gate (no border shredding, no >100-col rows — capture /tmp/r45-gate.txt). The r45 y-press didn't resolve: the CAPTURE popup was still the focused buffer when the gate fired (submit does delete-window but focus raced) — y typed into it; the parked mediate eventually settled reject, permission-response allow arrived post-hoc. The r44 artifact (full round-trip: gate → y → allow → Write EXECUTED) remains the canonical proof. If reproducing: after submit, Escape once before waiting for the gate.

## Live r-revert: blocked by the baseline-session mismatch (round 24, OPEN)

The viewer's r → "revert" → Enter ran (status showed "revert cancelled" on the cancel attempt, so the minibuffer flow works), but the confirmed revert left wt-done.txt in place. Root cause hypothesis: the diff viewer computes changed-paths-since-baseline from the THREAD's stored baseline — the worktree handoff switched working dirs mid-session (wt:main), so the baseline-tree (HEAD of the pre-worktree state) vs the current local tree still lists wt-done.txt as a change to RESTORE — i.e. `git checkout HEAD -- wt-done.txt` is a no-op for an UNTRACKED file (the restore-turn only checks out TRACKED paths; the rm branch fires only when the path is untracked per fikra-file-kind, which consults the CURRENT index where wt-done.txt... needs verification). Next: instrument fikra-diff-restore-turn's per-path branch decision (tracked vs rm) for an untracked-after-handoff file; likely fix = when file-kind says untracked, rm; the check may be reading the worktree's index, not local's.

## r-revert "no changes": the interpreter-split again (round 25, OPEN — the LAST blocker)

Fresh session, turn creates rv.txt (untracked), viewer says "no changes in this turn". compute-changes returns 0 because the stored "change-baseline" hashmap is NIL in the -e interpreter — turn-begin (which snapshots) ran in the TUI's interpreter context, and per the round-27/28 architecture finding, daemon-side per-editor interpreters split. In the TUI's own context the baseline exists (± rows rendered live), but the r-revert's confirmation → restore reads... actually the r runs IN the TUI context — yet "no changes". Working hypothesis now: the baseline snapshot itself returned an empty map at turn-begin because the STASH-CREATE call ran in the filter's eval context whose cwd/shell differs — OR the r→read-string minibuffer context loses the thread focus. Next (ONE command): in a live session with a pending change, TMAX_SOCKET-eval `(fikra/thread/fikra-thread-field "change-baseline")` needs the TUI interpreter — impossible from -e. Instead add /tmp instrumentation inside fikra-changed-paths-since-baseline (log count + baseline-nil at CALL time) and press r in the TUI; read the log. That distinguishes nil-baseline vs empty-compute.

## r-revert: one contract fix left (round 27) — accept-fn must DO the work

completing-read does NOT return the chosen value — it hands the choice to the ACCEPT function (the runtime-mode pattern: fikra-runtime-mode-accept SETS the mode). My revert confirm compares completing-read's return ("string= requires string arguments" — it's a session/nil, not the choice). FIX (next session, one edit): move the restore+refresh INTO fikra-revert-confirm-accept (choice = "revert"/"cancel" — restore on "revert", status on "cancel"), leaving fikra-diff-revert-turn to just open the minibuffer. Everything else is proven: minibuffer opens, candidates filter, Enter reaches the accept fn.
ALSO: a parallel session is actively editing fikra/*.tlisp in THIS checkout (worktree.tlisp changed mid-round; branch switched to issue-298 and back). Commit instantly after every edit; before editing, `git branch --show-current`.

## Skills module (8.7) — discovery WORKS; the picker binding is one load-order fix (round 30)

Discovery is live-verified: fikra-skills-refresh finds n=3 in .fikra/skills with correct model-visible/user-only tagging (the scan's original grep -v '^\\.' pipeline died silently in T-Lisp string escaping — plain ls works; grep patterns in double-quoted T-Lisp strings: MANGLED, third instance of the escaping lesson).
REMAINING: SPC a k's require-module + call reports "Undefined symbol: fikra/skills/fikra-skill-prompt" IN THE TUI despite the symbol being exported and embedded (strings confirms). The -e direct call HANGS (the prompt opens a minibuffer — actually correct behavior). Hypothesis: the interactive TUI's key-dispatch evaluates the binding in a context where the module registry hasn't seen skills.tlisp — check whether SPC a k works AFTER first running M-x fikra-skill-prompt once (module warms), and if so the fix is eager-loading fikra/skills in fikra-start (the approvals lesson, round 38).

## Persistence: seed-then-overlay silently migrates legacy records (#298 gate rounds)

When a loader seeds a fresh-defaults record and overlays persisted fields "if non-nil", a NEW field (here `context-dir`) is indistinguishable between "record predates the field" and "field present but null" — and both save paths then persist the SEEDED value, silently migrating a legacy record to today's context on its first save.

**Rule:** legacy detection must read the RAW persisted record (the parsed alist, not the overlaid state), and the legacy branch must CLEAR the seeded field so saves persist null — plus a save+reload immutability test. Also: when introducing a context/cwd source, grep EVERY consumer of the old resolver in the feature family (the L2 mcp-config path kept the legacy root while its adjacent mkdir migrated — verify-gate r1), and lifecycle-bound client state must be cleared on disconnect (verify-gate r2), not just set on connect.

## Skills picker: string-require FIXED the module; the KEY-BIND is the residue (round 31)

String-form (require-module "fikra/skills") loads and the prompt opens (probe hangs on the minibuffer = success). SPC a k still "Unbound" in the live TUI despite the binding being in mode.tlisp (line 118) AND embedded in dist/tmax (strings x3). The a-menu which-key overlay lists 13 entries WITHOUT k. NEXT (one probe): in a live session, `(keymap-ref (editor-keymaps-named "normal") "SPC a k")` — or simpler, check whether a STALE daemon process is serving (TMAX_SOCKET daemons survive `tmax --stop`, which only stops the DEFAULT socket — pkill or unique socket per test round; the r75 daemon may predate the ec8670e rebuild). ALSO: each round's `tmax --stop` never killed the private-socket daemons (r46-r75 all leaked!). pkill -f "dist/tmax --daemon" before the next live test.

## Agent attribution must be structural (Agent-Run trailers), never scope-guessed

The codex benchmark of the two running tabs couldn't tell their commits apart — both wrote `fix(fikra)` for days, and every post-hoc reconstruction (efficiency, self-correction, test discipline) inherited that ambiguity. Commit-message prefixes describe WHAT changed, not WHO changed it; two agents in one namespace destroy the signal. **Rule:** every agent-run commit carries `Agent-Run: <ledger-id>` (the run's ledger file stem); attribution is `git log --grep`, not forensics. And the compliance check belongs in a READER that audits the window and flags missing trailers — never in a git hook, because agent sessions run hooks bypassed (a hook that agents skip is theater; an audit that humans read is real). ADR-0293.

## Skills 8.7 RESOLVED (round 32): the "unbound in TUI" was a paren-truncated defmodule AST

Root cause of "Undefined symbol: fikra/skills/fikra-skill-prompt": fikra-skill-name-scan's defun left ONE paren unclosed, and a stray `)` at EOF compensated the file total — the file LOOKS balanced (naive paren count says 1 form), but the parser closes the defmodule at the broken defun; every later defun parses as a top-level form and is SILENTLY DROPPED (no parse error, no load error — module registers "loaded" with the full export list but a truncated env). Signature to hunt next time: `module-exports` lists the symbol but `module-lookup` says "not found in module environment". Probe recipe: parse the file with the real `TLispParser.parseProgram` and count defuns in the defmodule AST vs the source. The earlier "symbol vs string require" and "stale daemon" theories were both wrong — ec8670e's string-form error was the mangled key-bind line (unescaped quotes INSIDE the action string), fixed at 77943bb; daemon staleness only muddied the diagnosis.

## TMAX_SOCKET daemon lifecycle: auto-respawn on -e REBINDS the socket = silent split-brain

A TMAX_SOCKET daemon shuts down when its last TUI frame closes; the next `tmax -e` then AUTO-SPAWNS a fresh daemon that unlinks+rebinds the same socket path while the OLD daemon may still hold the fd — every probe thereafter hits the NEW (blank) engine while you believe you're on the old one (symptom: earlier-set globals suddenly "Undefined symbol"). Rules: after any TUI lifecycle event, re-verify the daemon PID (lsof -U | grep <socket>); prefer keeping the TUI alive across probe batches; never trust `pgrep -f 'dist/tmax --daemon'` alone — the argv does NOT contain the socket path.

## Key-send notation: binding "SPC a k" is THREE keys, no separators

tmux: `send-keys ' ' a k` (space, a, k — a literal space between a and k is a 4th key that breaks the sequence). tmaxclient: `--keys '<SPC>ak'` (angle-bracket SPC, then the rest with NO spaces — the plain string 'SPC a k' parses as 7 literal characters and types into the buffer). Both wrong forms fail silently or insert text, which looks like a keymap bug.

## Marginalia: a custom completion category is REQUIRED to keep row annotations

completion-all-completions OVERWRITES each row's "annotation" via the marginalia registry by CATEGORY (built-in command/buffer/file annotators; unknown category → blank). A table whose rows carry their own "annotation" strings will render them BLANK unless metadata declares a custom category and the module registers an annotator: `(marginalia-register-annotator "<category>" "<qualified-annotator-fn>")` at load; the annotator formats from the row's "metadata" hashmap (see fikra/skills.tlisp — category "fikra-skill", annotation "path · visibility").

## -e side effects leak into the live TUI frame

Daemon-side `(buffer-switch ...)`/thread ops from a probe -e call mutate the SHARED editor state and the live TUI renders them (mid-artifact, the frame jumped to *scratch* and threads switched). Before probing around a live capture, snapshot what you need; re-drive the UI state (SPC a a / thread switch) after any -e that touched buffers or threads.

## Live claude turns spam session events; rebuild truncation follows (round 33)

The claude CLI re-prints its system/init line around tool rounds; the backend filter re-emitted every one — one short turn logged 11k+ duplicate session events (92% of the thread's FAEP log). Fixed in the filter (drop session events whose id matches the thread's record). SECONDARY: chat-open's rebuild walks every log event; a bloated log silently truncates the rendered transcript (recursion-depth suspicion) and intermittently TL4001s ("string-split requires string") when the rebuild reads the log MID-APPEND (a live turn still writing). Rebuild is clean once the turn ends and the log is compact. OPEN (8.1): the rebuild renders fully from `-e` but truncates in the TUI key-dispatch context on the same log — an eval-context difference, not the log.

## Modeline *scratch* over named buffers: the state CLONES, so re-derive nothing (round 34, OPEN at the last hop)

modelToEditorState (#253) already resolves currentBufferName from the LIVE model by reference BEFORE cloning the buffers map out of the state — state.currentBufferName is authoritative. Every re-derivation in server.ts (state.buffers loop, findBufferName(state.currentBuffer)) compares against CLONED references and misses BY CONSTRUCTION. Trust the carried field. Related landed fixes: frameToEditorState now exposes the name on responses (it computed bufferName for buffer resolution but never returned it); setCurrentBuffer swaps the file context on a buffer SWITCH (target metadata filename; a named non-file buffer clears the stale opened-file filename). REMAINING (open): the with-file launch still shows *scratch* through one frame round-trip hop — daemon state correct (state.currentBufferName right at the editor), render-state response null; next hop to instrument is syncEditorToFrame's input state at the moment after a chat-open keypress (suspect: the third keystroke's syncFrameToEditor restores the frame's buffer/filename wholesale BEFORE the binding runs, and the outbound sync reads a state whose name was clobbered by setEditorStateExternal's patch — which does not carry currentBufferName).

## The -e/turn-context split writes refs to the WRONG repo (round 35, #298-blocked)

`fikra-checkpoint-capture` from a probe `-e` eval wrote `refs/fikra/nil/2` into the TMAX REPO (thread id nil + root resolved to the daemon cwd) while turn-time captures (sentinel context) correctly wrote `refs/fikra/fix-1/{1,2}{,-baseline}` into the thread's persisted root — same code, two contexts, two answers. This is exactly #298's residual finding 2 ("the lazy path resolves an unfocused thread from the CURRENT client context"). Until #298 unblocks: probe-side checkpoint/thread-field reads are UNRELIABLE for id/root; only turn-path (sentinel/filter) captures are. The 8.6 review screen's live full-file demo is blocked on this (the screen's render-time capture lands in the wrong repo); its unit tests cover the coherent path.

## Ghost text arc (8.8, rounds 38-42): the recurring lessons, compact

1. Transient render state (ghostText/ghostAnchor/flashSpans/currentBufferName) must ride model → Frame → wire → deserializer EXPLICITLY — each hop silently drops unknown fields; a "working" typecheck proves nothing about the chain. 2. Sync `executeCommand` of forms requiring `(require-module ...)` fails the module load (async loader) and any condition-case swallows it — ALL such hooks must be executeCommandAsync (bit me twice in one arc). 3. The printable-char fast-path in insert-handler is a DIFFERENT branch than the registry else — hooks must go where the keys actually flow. 4. Coordinate-only anchors re-arm after move-away-and-back; the principled invariant is (line, column, line-prefix-at-anchor) with suffix edits deliberately allowed (the insertion contract) — state the boundary, don't overclaim. 5. Bun-version portability: Bun.sliceAnsi/stringWidth are 1.4 APIs — feature-detect + a unit-gated fallback (the first fallback's escape scanner corrupted ANSI; codex on 1.3.9 caught it — export fallback internals and gate them directly). 6. tmux/TUI/daemon lifecycle during live captures: daemons die with frames, cwd resets spawn the WRONG binary (relative ./dist/tmax) — always `cd` the worktree inside the SAME command as spawn+test.

## Callback-context state — the verified (narrowed) model (#306)

The 2026-11-20 dropped-turn-end incident was blamed on "setq invisible to
filter callbacks, mutations shared." A minimal make-process fixture
(test/unit/zz-callback-context-state.test.ts) DISPROVED the setq half within
one editor session: the filter sees the main session's setq AND the
mutations. The incident's real mechanism was the daemon's
separate-editor-session split (each evalTlisp bound to its spawning
session — the round-27/28 streaming root cause). The regression now pins
the same-session contract; the cross-session behavior is architecture
(documented in src/tlisp/CLAUDE.md's callback-context section).

**Rule:** for state that process callbacks must see, prefer
mutation-shared carriers (keymap-mutable-set! hashmaps) or thread-record
fields; explicit-path emitters for events. A lint over "defvars read
inside filter-called functions" was considered and DEFERRED — static
analysis of T-Lisp call graphs is its own project (recorded with this
issue).

## Testing: the default socket belongs to the user's editor — stand in with `SUDO_UID` (#380, ADR-0329)

`/tmp/tmax-<uid>/server` is the socket of the tmax the USER is running. A test run removed it twice on 2026-11-28. `TmaxServer.acquireSocket` used to call a socket file stale when its ping got no answer in 500 ms and to REMOVE it — a busy daemon lost its socket to the next start on the same path.

**Rules:**
1. Every test command carries a private `TMAX_SOCKET`, `TMPDIR` and `HOME` (standing rule). `scripts/run-unit-tests.ts` now makes a private socket when none is set, refuses one that names the default socket, and fails the run when the default socket file changed.
2. To test "the default socket", never use the real path: set `SUDO_UID` to a uid that has no account (for example `4294967294`); `resolveUid()` then makes the default path `/tmp/tmax-<that uid>/server`, where a stand-in file can be planted. An empty `TMAX_SOCKET` is not enough: more than 15 test files build a server on the default path when it is unset.
3. Compare a socket file by device, inode AND creation time: a file created right after another was removed often gets the same inode number back.
4. A REFUSED connection does not make a socket file stale: on macOS a live Unix listener whose accept queue is full refuses the next connection (128 waiting, then `ECONNREFUSED`). Before a refused socket file is removed, `src/server/socket-holders.ts` asks two witnesses: `lsof` — a pid in the output is a holder WHATEVER the exit status; only "exit 1 and not a word on either stream" means nobody — and, when lsof cannot answer, the lock beside the socket: a LIVE pid in it keeps the file (no clock and no command line can tell a reused pid from the daemon that wrote the lock; `isTmaxDaemonCommand` does not know an installed binary outside `dist/`). "Not known" keeps the file. `acquireSocket` and `tmax --stop` both use it. To build such a listener in bun alone: `test/helpers/saturated-listener.ts` (a child that listens with backlog 1 and then blocks its loop; 128 connections held open); it tells ECONNREFUSED apart from a timeout.
5. A guard that compares PATHS compares files, not strings: `/tmp/x/./s`, `/private/tmp/x/s` (macOS links `/tmp` there), a link to the folder and `<a link into x>/../s` all name one file. Resolve a path ONE COMPONENT AT A TIME (every link before a later `..`, and the parent again after a `..`); `resolve()` folds `..` on the written characters first and goes to another place. Use `namesCanonicalSocket()`.
6. A hook registered at the top level of a preloaded file (`afterAll` in `test-isolation-preload.ts`) runs once per test file under `--isolate`/`--parallel`, and ONCE AFTER THE LAST FILE without isolation (measured 2026-11-29; it does not fire after the first file). So the wrapper's default run names the file that touched something; a plain `bun test` over many files can only say that the run did.
7. The unit wrapper lists `test/unit/` one level deep: the 34 test files in its subfolders (`syntax/`, `steep/`, `oolong/`, `tmax-use/`) do not run in `bun run test:unit`.
8a. THE CAUSE of the lost default socket (found 2026-11-29): `sweep-reap-escalation.test.ts` ran `runSweep({apply: true, uid: userInfo().uid})` with NO `scanRoot` → the sweep scanned the real `/tmp`, found the user's `server.lock`, the mocked `ps` did not list the daemon → `stale-dead` → it unlinked `/tmp/tmax-501/server` AND `server.lock`. TMAX_SOCKET/TMPDIR/HOME do not protect against it, and the SUDO_UID stand-in cannot see it (the test used `userInfo().uid`). RULES: a test that runs a real sweep passes `scanRoot: <its own folder>` and a fake uid; a test's mocked `ps` makes every REAL lock look stale; NEVER run that test unfixed while the user's editor runs; after "apply an edit, run the test" check that the edit applied (fail fast: my edit script failed and the unfixed test ran anyway).
8b. A test that needs the default socket RESERVES its stand-in folder (`DefaultSocketStandIn.reserve()`: an exclusive `mkdir` under a uid derived from the pid). A fixed shared folder (one uid for every run) makes two concurrent suites remove each other's stand-in, and a fixed private path in a test (`/tmp/test-x.socket`) lets a cleanup unlink a file the test does not own.
8c. `lsof -t -a -U <path>` ANSWERS "NOBODY" (exit 1, no output) FOR A LIVE LISTENER whose socket path has 104 bytes or more: it reads at most 103 bytes of a socket's name (measured on macOS; 103 seen, 104 not; such a socket still listens and takes connections). The unit wrapper's temp folder is about 82 bytes, so a socket a test makes under `tmpdir()` there is past the limit: the test passes alone (short folder) and fails in the full suite. `witnessDepsOf` does not ask lsof about such a socket (`LSOF_NAME_LIMIT_BYTES`); the lock answers. RULES: a test that asks the REAL lsof puts its socket in a short private folder and asserts the byte length first; "passes alone" is NOT a proof of a load flake — the wrapper's log holds the assertion of every failure (the file name line, then the source lines): read it before calling a failure load.

## Workflow: a grading loop needs a coach between the grader and the fix, and closes classes

A grading loop is `grader → fix`, repeated. On one issue a tab fixed one example per round for six rounds and stayed at 5 of 10: each round named a new member of a defect that was already there. The rule of the user (2026-11-29), for every grading loop:

1. **The coach runs between the grader and the fix in every round below the bar.** It is codex, read only, with its own script and its own prompt file. One coach document per round, under the tab's `GRADE` folder. The coach prompt asks for two things: the CLASS of each finding, and the smallest change that closes the whole class.
2. **Close the class, not the example.** When two rounds name findings of the same class, the next fix closes the class: one validator at the one door where the data enters; accessors that return no value for a wrong kind instead of throwing; a test that runs every case of the class before the grader does.

**Rule:** never run `grader → fix`. Run `grader → coach → fix`. Give the coach the findings of the round and of the rounds before, and ask it to name the one door of each class and the members the grader did not report. Before the next round, write the test that covers every case of each class and run it.
## A protected folder as the SOURCE of a rename or a copy asks first (#387, ADR-0332)

1. A destructive command asks in its `-do` function, not only in its prompt: `rename-file-do` and `copy-file-do` are called from the prompts, from dired and from code — a question placed in the prompt's accept handler is skipped by the other two callers. The work itself lives in functions that never ask (`rename-file-run`, `copy-file-run`).
2. The refusals come BEFORE the question (empty path, missing source, taken destination): a command that is refused anyway does not ask. And `yes` carries out only what the warning named: the source must still be the entry it was (identity read when the question opened) and the destination must still be free.
3. A command that opens a question from a function another caller prints the result of must answer an OUTCOME, never a string the caller guesses from: a list whose first element says what became of it (`"file-ops-asked"`, `"file-ops-ran"`, `"file-ops-refused"`) and whose second is what the status line was told (read with `file-ops-outcome` / `file-ops-said`). A string answered for "waiting" was refreshed by dired as if the work were done (round 1, finding 4). The reader answers nil for every other shape — a list too short included.
4. `funcall` with a NAME resolves it in the CALLING module's scope: `file-ops` cannot `(funcall "dired-refresh")` (dired requires `file-ops`, not the other way) and a swallowed `condition-case` hid it. Pass a function VALUE — dired passes `(lambda () (dired-refresh))` as the third argument.
5. T-Lisp facts: a `cond` clause holds exactly ONE expression after its condition (wrap a body in `progn`); `funcall` takes a function value; `&optional` works in `defun`.
6. Testing a command that moves a PROTECTED folder: only the private HOME the test file makes is ever driven; for `/` and the working folder ask the predicate and nothing else (a red run would move them). The editor reads `process.env.HOME` when it starts or when the form runs — set the private HOME BEFORE the editor is made, and use `realpathSync` on the root: `/var/...` and `/private/var/...` are different strings for the warning's text.
7. A confirmation's record (the path it will delete, the source it will move, the destination) is PRIVATE to its module — one record, not exported, never returned — and it is bound to its question by a number the minibuffer keeps to itself (`minibuffer-opening`; the dispatch hands it out once, `minibuffer-take-answer`). Not in the session: a session is public data (`minibuffer-state-get` / `minibuffer-state-set` rewrite it while the question is open), and the grader rewrote the destination of an open warning and `yes` moved the folder there (round 2 of #387). Not in a module variable WITHOUT a binding to the question either: round 1 did that, and Escape left the pending path behind for a handler called by hand. And a handler called by hand must take nothing: clearing the record on a call that has no dispatch disarms the question that is still open. This is confirmation integrity, not a sandbox: code can call `rename-file-run` or a primitive with no question at all — say so where the rule is written.

8. `lstat` of the source is one fact; what the source DENOTES is another. A link left in place while the folder it leads to is replaced passes an entry-identity check and moves or copies something else. For a folder, the denoted identity is `file-ops-denoted-id` (that of `PATH/.`, the system going through links); read it when the question opens and require it again at `yes`. It is an identity, not bytes: a file edited in place is not seen, and the check and the move are two steps.
9. A status message is not evidence of work: a real attempt and a path that never tried print the same text. Prove the call: replace the primitive in the TEST'S editor (`ed.getInterpreter().defineBuiltin(name, fn)` — a builtin, not a top-level `defun`, which a module's lookup does not see), record every call with its operands, and make it answer without touching the disk. Look at the disk next to it where the row can. A refresh of a listing has no primitive of its own: the folder read is no marker (a prompt's completion reads that folder too); what one rendering does exactly once is name the folder as the buffer's file (`set-buffer-filename`).
10. Observed lifecycle of a prompt (pinned by the rows of #387): Escape, C-g and another command's prompt end it; a buffer change and a buffer kill leave it OPEN (`minibuffer-active` stays true); a quit signal leaves the editor object with the prompt open. A prompt cancelled with Escape says nothing — the status line keeps its last note.
11. Never put a `condition-case` around a call whose errors must go on as they are — an accept function of the minibuffer among them: the editor's quit signal is recognised by its exact message (`EDITOR_QUIT_SIGNAL`), a handler that re-raises what it caught turns it into another error, and `M-x editor-quit` stops quitting (BUG-83 again; caught by the neighbouring tests, not by the rows of the change). To have state cleared whatever happens, hand the state out once instead of catching: the taker removes it before any work can fail.
- **The rule of 11 has a tool now: `unwind-protect`** (ADR-0333). State that must be gone after a call that can fail goes under `(unwind-protect (progn …) <clear>)`: the cleanup runs on every exit and the error goes on as the same object. Without it the dispatch number of an accept call stayed behind when the accept function failed BEFORE a confirm's handler took it, and a handler called by hand acted on it (round 3 of #387). State the invariant first — "the authority exists for the length of that call, on every exit" — and enumerate the exits (the accept function fails before taking, after taking, opens another question, throws; a failure while closing the question; a non-file-ops accept that fails) before writing the row for each.
12. A misplaced parenthesis in a module costs more time than the fix it belongs to: the module then loads partially or not at all and the first symptom is an undefined symbol far from the cause. Print the depth at the END of each `defun` (it must be the module's own depth) instead of counting by hand, and let the loader be the judge. `cat -A` does not exist on macOS. Never write a file in an expression that can fail: `open(p, "w").write(x[:-0])` truncates the file before the index is evaluated.

13. A reader that takes a shape from a caller validates the WHOLE shape: count (exactly N elements), types, and the allowed values. `file-ops-outcome` checked the first two elements of any list and accepted `("file-ops-ran" "x" "extra")` (round 2 of #387). And compare with a nil-safe equality: `(string= nil "x")` throws in T-Lisp — `dired-after-file-op` threw on any value that was not an outcome.
14. Mutation testing finds rows that prove nothing: write the row that kills the mutation BEFORE the grader asks. In #387 three mutations survived every row — the entry-identity check (satisfied by the denoted check alone), a take that did not clear, and the opening's number (one forged-prompt row).
15. A number in a report is a claim: derive it from the thing it counts and check it against the evidence before each grade. "Twelve malformed values" for a loop of eleven cost a finding (round 3 of #387), as wrong counts did in #380, #341 and #369.
16. A `condition-case` handler is given the message of the error alone (`evaluator.ts`, `evalConditionCase` binds `createString(errorMessage)`); a special form lives in ONE table (`special-form-dispatch.ts`: category, executor, arity) and ONE switch of the sync path — the async path delegates to it; the model for a form's tests is `test/unit/when-unless-return-from.test.ts` (`execute` and `executeAsync`). `funcall` by name reaches EXPORTED functions and builtins only: `rename-file-dest-prompt` and `file-ops-denoted-id` are not exported.
17. A form where more than one thing can fail needs ONE precedence rule, written before the code, over every representation of failure — here an error is a value (`Either.left`) and a `return-from` is a throw: the first version of `unwind-protect` let a cleanup's throw override a body's error (round 4 of #387). The rule of ADR-0333: the body's throw goes on; else the body's error object; else the first failure of a cleanup; else the body's value — and what loses is suppressed silently, which the docstring says. Enumerate the matrix (body × cleanup, each exit) and make every cell a row before the grader writes the probe.
18. A test's title must claim only what its assertions distinguish from a wrong implementation: "shadows no variable" needs a variable of that name; "the same object" needs `toBe`; "does not grow the stack" needs depths compared (or a title that says "completes at depth 300 000"); "both paths" says which entry points. In T-Lisp a `return-from` exits the function whose body holds the form whatever name it carries (`evaluator.ts` catches `FunctionReturn` without the block name), so two exceptions are told apart by their VALUE, not by their target.
19. Rewriting test titles by hand does not close the class "a title claims more than its row asserts" — it came back the very next round (#387, rounds 4 and 5). The mechanism that does: ONE runner whose table cells are the setup, the expected answer and the expected trace; it asserts the cells and RENDERS the title from them (`test/unit/unwind-protect.test.ts`, `row(entry, body, cleanups, answer, trace)`), so a wrong title cannot exist. For rows outside such a runner, write the title as the list of its assertions, and keep an audit table (title, claims, assertions, verdict) for every expanded title and every suite description of the changed files BEFORE the report says anything about titles: `GRADE/387/TITLE-AUDIT.md`. Words to distrust in a title: nothing, every, exactly, same, both, alone, real, never, does not, on every exit.
20. Two audits run before every grade, as scripts or tables that cannot drift: (a) EVIDENCE — every number and factual sentence of the report is derived from its log or file by one script (`GRADE/387/evidence-audit.py` → `EVIDENCE-AUDIT.md`: claim, evidence, observed value, verdict), and a fact is written ONCE; (b) TITLES — every EXPANDED title and every suite description is compared CLAUSE BY CLAUSE with the row's assertions (`GRADE/387/TITLE-AUDIT.md`): a loop's coverage is not one row's, a finite set of examples is not a universal rule, a suite title names its scope. In #387 a stale count and an overclaiming title each came back three times under hand maintenance. A row the owner's safety rule forbids in its literal form is not written: build what the rule allows (a private folder made the process's working folder for one row, `process.chdir` restored in `finally`, both primitives stubbed and proven by a probe first) and put the rest to the owner as a question, in the spec and the report.
21. A hand-maintained table of claims drifts, and a script that checks only the claims it is told about cannot see the one it was not told about (#387, rounds 6–7). So the check starts from the WHOLE artifact: the evidence audit extracts every numeral of the report — a numeral is either inside a reference of exact span (a code span whose file exists or whose commit resolves, a date, an issue number, an identifier, a round/section/mutation label) or inside the observed value of a claim whose word is in that paragraph; anything else fails. The title inventory is GENERATED from the `test(`/`describe(` lines of the sources and the JUnit run of the same files (bun's junit gives each testcase its `file` and `line`), joined by (file, kind, line) with a hand-written record of one verdict per source line; the script fails on a source line without a verdict, an extra entry, a title without a line. Line counts are `wc -l` counts (newline bytes), a note is never marked as checked, and every log carries its provenance — the logs made on exports of earlier code are listed as exceptions, never covered by a universal sentence. And a report is read by a grader with a small budget: keep it under 200 lines and put what is countable in the generated tables.
22. THE LEAD, 2026-11-30 (#387, round 7): GRADE THE CODE, NOT THE REPORT. When a grader's remaining findings are all about numbers or sentences in the coding agent's own report, audit tables or inventories, the spiral stops: no new audit tool, no generator, no title inventory; the report is one page (what changed, the spec, the commit range, the numbers of the final runs, what stays open); the grading prompt reads the spec, the code and the tests and says that a number in a report is not a finding about the fix. Seven rounds on #387: the rules of the fix were complete by round 5, and rounds 6 and 7 went into paperwork. Keep what is work on the tests (a mutation run, a red-first check); drop what is work on the paperwork.
23. Bind every fact a confirmation names to the moment it opens, the destination too and not only the source (#387, the coach of round 8): a relative destination kept as a string is checked and used against the working folder at ANSWER time, so a change of the working folder while the question is open turns `yes` into a move to another place. Keep the path as given for the warning, and the bound path in the record (`file-ops-dest-at-opening`). Nobody had read the change as a whole: every coach before had chased the grader's findings; ask one coach to read it whole before the last rounds. And a row's red must be the defect's red: the first run of this row failed on a folder the row had not made.
24. A grader with a small budget needs a reading plan: shell output is truncated when long (a `git diff` of 850 lines is cut off), so name `sed -n 'A,Bp'` slices of at most 150 lines, have test runs write to a file and print only the exit status and the tail, and put first what must be read. And check the assembled prompt: one round's prompt ended at the delimiter, without the issue text (`cat head tail` and never the issue file).
25. Bind the fact to WHAT IT DENOTES, not to its spelling (#387, rounds 9 and 10): round 9 bound a relative destination against a change of the working folder; the grader then showed `link/target` going to folder B when `link` was retargeted while the warning was open. For a path, the denotation is the identity of the folder its parent denotes (`file-ops-denoted-id`, read through the path as the filesystem reads it) at the opening AND at `yes`; a parent that cannot be read at either moment is a refusal. The parent of a destination is never `DEST/..` (the last component need not exist): strip trailing slashes and take the text before the last slash (`file-default-dir-name`). No T-Lisp function reads the literal HOME (`getenv` is not a builtin of the editor): a destination under `~` stays as given and its folder's identity refuses when `~` comes to mean another folder. The same class sits outside the issue: `delete-file` and `delete-directory` bind their operand strings, not the entries those strings denote.

## Workflow: two rules of the user for every grading loop (2026-11-30, evening)

**Context:** #408 went 8, 8, 5 in three rounds and each round widened the change (a row moved out of the unit suite became a validator of result files). The user ended the loop by decision: the whole file left the unit suite and the issue landed; the three open findings went to a new issue (#410).

**Rules:**
1. **RECORDED LIVE EVIDENCE.** Codex stays in its sandbox, which cannot open a socket. The agent runs the tests and the tries that need an editor itself, behind the guard that proves the socket, the temp folder and the home folder are private, and gives codex the logs and the script that produced them. The grading prompt says: these logs are the evidence of the live half; the grader reads every test and may not take points off because it did not run them itself.
2. **SMALLER PIECES.** A part too large for one reading is landed in pieces that each mean something on their own. Each piece is graded whole, with its own count of ten rounds, and lands on its own at 9.

**How to apply:** before round 1 of anything, ask whether the change fits one reading; if not, split it by meaning, not by file. In the prompt of every round: a section "the evidence of the live half" with the log paths and the script.

**Rule:** a round that adds a new validator, a new check or a new surface to answer a finding is a signal that the piece is too large — split it, or ask whether the finding belongs to the issue at all.

## A copy never writes over an entry; a failed copy removes what it made and only that (#369, ADR-0331)

1. Close the CLASS, not the example — and then close it AGAIN when the next round shows the class still open by design, not by a missing case. Rounds 1 to 5 of #369 fixed one example after another (grade 7 each); round 6 closed what it took for five classes and still got 7: each class had one case its design left open. The coach of round 6 said it in one line per class: record BEFORE the first fallible call (not only for files), act through a DESCRIPTOR wherever one can be had (the mode of a folder), put the byte loop where both drivers share it, let a hook ANSWER FOR a call.
2. Every entry of a copy is made by a call that REFUSES A TAKEN NAME in the kernel: `mkdir`, `open` with `wx`, `symlink` (all answer EEXIST for a file, a folder — empty or not — and a link, also one that leads nowhere; measured on macOS, Bun 1.4.5). The copy has no call that moves anything onto a name. Never "look, then `rename` onto the name": `rename` replaces an empty folder.
3. Read a destination component by component, in the order of the kernel: `.` and `..` need a folder before them (ENOTDIR after a plain file); after a component that is not there they are ENOENT; a dead link, a loop and a folder that cannot be read are dead ends, not missing components; the last name is not followed. Resolve each existing component with `realpathSync.native`. A trailing separator is read as `stat` reads it — measured on macOS: ENOTDIR after a plain file, ENOENT after a link that leads nowhere, the file itself after a link to a plain file. `\` is a character of a name on POSIX. Compare a reader with the kernel by MEASURING the kernel's code for the same spelling in the test.
4. ONE procedure, two drivers: `copySteps` is a generator that yields every call — including each block read and each block write — and the drivers only perform them and throw a failure back in (`Generator.throw`). Whatever a driver decides for itself, the two ways of the primitive can do differently (the asynchronous one dropped the tail of a short write). A hook lets a test act before a call or answer FOR it (`CopyHooks.answer`).
5. A made entry is written down with identity UNKNOWN first, then identified: a file through the descriptor its own `open` gave, a folder by opening it (`O_DIRECTORY | O_NOFOLLOW`) and `fstat`. An entry whose identity was not read is never removed, and is reported. The mode of a made folder is put on through a descriptor (`fchmod`), never by name: a folder replaced between a look and a `chmod` by name got the copy's mode. The undo opens its own folders first, removes the last made first, and only while the identity still matches. Whatever stays is reported by name — as an error of the primitive, which the command shows.
6. Three things are left to the name of a path, and Bun gives no call for them: between the call that makes a FOLDER or a LINK and the call that identifies it; a child reached through the name of its parent; and between the look before a removal and the removal. They are written in ADR-0331 and pinned by tests that say what they are.
7. The SOURCE is reached by name too. Look (`lstat`), then open AS WHAT IT WAS SEEN TO BE (`O_NOFOLLOW`; `O_NONBLOCK` for a file, so a pipe put in its place does not hold the copy), then `fstat` the descriptor and compare identity AND kind with the look; read a file through that same descriptor; close the source on every way out (a failed identification used to leak the handle — Bun then failed a later test at garbage collection). A pipe, a socket or a device is told apart by `lstat` and never opened. What stays by name: the root before its first look; the listing of a folder's children (`readdir` has no descriptor in Bun); the text of a link (look, read, look again).
8. A row that intervenes must ASSERT ITS INTERVENTION: log what each call was asked and what it answered; check the predicate on a plain copy too (it must be false there). A counter that is never increased made a row pass for three rounds without its case ever running. A hook that must know what a call answered uses `CopyHooks.answer` — and under the asynchronous driver it awaits the call (`onTheMadeFile` in the harness).
9. "What stays is named" can only mean AT THE RECORDED NAMES. A look at a name says what is there then, not where the copy's entry went: an entry of the copy that somebody else MOVED is neither found nor named, and an empty residue list is not a proof that nothing of the copy remains. Never write "all or said"; write which names are covered, and pin it with rows for every state (same, replaced, gone, moved, replaced-and-moved — for a file and for a folder).
10. An entry the copy cannot MAKE (a pipe, a socket, a device, an unknown kind) must not be skipped in silence: fail the copy and name the entry (the issue asks that everything inside arrives); never open it to classify it. Bun has no `mkfifo`; a test makes a pipe with `execSync("mkfifo …")` and a socket file with `net.createServer().listen(path)`.
11. After changing what a primitive answers for a failure, run the OLD rows too: the first version answered `true` for a clean failure (a file of mode 000 in the source was "Copied"); a row of round 1 caught it.
12. Test COMBINATIONS of facts a result carries, at every boundary that reports them: a copy that was both refused and left a file behind answered an error that named only the refusal (the builder gave one field precedence over the other). One builder of the message from the whole outcome: every fact that is there is said, none chosen over another.
13. An assertion that a fact is reported must not be satisfiable by a SUBSTRING of another expected value (`toContain("<folder>")` passes when only `<folder>/a.txt` is named). For a claim of "every name", compare the WHOLE list (`namesSaidAsLeftBehind` in the calls file) — and prove the assertion by mutation before accepting it: drop each required fact, add one that is not there; each must fail. A capability probe that lets a row SKIP must be synchronous AND complete: for a listen, a child process that exits 0 on `listening`, 1 on `error` (a probe that returns from `listen()` has no answer — the error arrives later as an event).
14. Test facts: on macOS a folder that is still OPEN cannot be removed (so a test that plays "somebody removes it" acts after the copy closed it); a FileHandle that is never closed fails a later test at garbage collection (a test that makes `close` fail closes the handle itself); a hook that answers for a call must stay synchronous in the synchronous driver; `existsSync` follows a link (use `lstatSync` to see a link that leads nowhere); in the interpreter, a primitive whose promise is refused answers the error as a `Left`, not as a rejected promise.

## A model child behind a task boundary: an estimate is not a credit, and private is from the creation (RFC-056, checkpoint 3)

**Context:** the builder stage (`adws/engine/src/ADW/GLM.purs`: one bounded job of a model, the command of a request of the task controls) went out as e45a67ea with 11 tests green. The review of the coordinator found three defects none of them saw: the dollars the Claude CLI prints were settled as `creditsKnown` of the task; the raw output of the provider was made private by a `chmod` only after the run; and the first fix for that changed the permissions of the folder the caller had given.

**Rules:**
1. What a PRICE TABLE says is an estimate; a credit is what the provider or a bill reports. Keep an estimate in a field of its own (`estimatedMilliUsd`), write no credits when none were reported, and test a group of mixed sources with a NONZERO estimate. On the live answer the CLI itself wrote `costBasis: "unknown"`.
2. A file that must be private is private FROM ITS CREATION: open it with the mode (`wx`, 0600) before the command starts. A `chmod` after the run leaves the window of the run. The witness is the child: the fake provider reads the mode of its own descriptors while it runs, and again for a job the deadline ends.
3. A fix that hardens one thing takes no liberty with something the CALLER owns: never `chmod` a folder you were given. Refuse a folder of a job that is there already, before anything starts, and test that its data and its permissions are untouched.
4. A red check that survives may be an EQUIVALENT mutant: a `fchmod` after the open made "no mode on the open" unobservable. Say which guard made it equivalent, then prove the witness with the mutant that removes both.
5. The helpers of a tab obey the rules of the tab. Two scratch runners removed their private folders through variables (`rm -rf "$S" "$T"`) while the rule of the literal name stood. A script records the names and keeps the folders; a removal is a command of its own, with the literal names.
6. An example in a README is run as written before it is called runnable: the block of the builder stage failed with exit 2 on its first run (the task had `--model`, the stage read its model from the settings file). Pin the model on both sides. And a typecheck that was not run on the final tree is a typecheck failed: the fake provider carried four errors until `bun run typecheck` ran.
7. The environment of a tab leaks into a child CLI: its own token, route and model defaults, its session id, and the identity of its herdr pane (the child then reports as that pane). A model child runs under `env -i` with `HOME` (its configuration), a `PATH`, a private socket and a private temp folder, and nothing else.

## Workflow: a loop that waits for a condition sleeps between its looks (2026-12-14)

Three waiters of mine waited for the end of a test run with `until <check>; do :; done` — a loop with an empty body, which runs the check as fast as the machine allows. Two ran in the background for as long as the run (tens of minutes) and burned a core each, on a machine other workers share, under the rule "one heavy run at a time". The tests themselves were fine; the waiting was the cost.

**Rule:** a loop that waits puts a `sleep` in its body — seconds, not fractions, for a run that takes minutes: `until grep -q DONE SUMMARY.txt; do sleep 20; done`. For one notification, run that in the background and let it end the task; do not poll a running job's output by hand, and do not hold a foreground shell in a busy loop either. A monitor that watches a log is written so that it is woken by a line, not by asking.

## The commit check: what it reads, and what a proof of a hook must do (RFC-057, 2026-12-16)

The check of `scripts/git-hooks/check-content.ts` was reviewed by a second agent on 2026-12-16, by measurement in throwaway repositories. What it got wrong first, and what the measurements taught:

1. **A hook reads the index, never the file on the disk.** The first version opened the file on the disk. A marker staged and repaired on the disk afterwards (`git add -p`, an edit after `git add`) was COMMITTED; a marker staged and its file removed was committed; a clean file with a marker on the disk alone was refused. Read the content from git: `git cat-file --batch` with `:<path>` for the index, `<rev>:<path>` for a range (CI).
2. **A file that cannot be read is an error of the check, never a silent pass.** A name joined onto the wrong root did not exist, and the check answered 0 without a word.
3. **A refusal is not the check.** A hook that crashes refuses every commit too (an import removed by mistake made every refusal of a probe "right"). A test of a hook asserts the WORDS of the check (the file and the line) and that its own setup happened (a first commit through the hook, exit 0).
4. **git runs a hook only when its file is executable, and says nothing when it is not.** A file exported with `git show … > file` has no executable bit, and a whole probe run "passed" with no hook at all. Prove a hook through git: `git hook run pre-commit` (git 2.36 or later) answers exit 1 with git's hint for such a file.
5. **`git rebase --continue` runs no `pre-commit` hook.** A marker left in a resolved conflict is committed with exit 0. `git merge --continue` and `git cherry-pick --continue` do run it. The range form of the check (CI) catches the commit at the push.
6. **`git diff-tree -r <merge>` names no file of a merge commit by itself.** "The tip commit alone" read nothing when the tip was a merge (on CI a pull request is checked out as a merge commit). A merge is read against its first parent.
7. **The first run of a NEW executable file is slow on macOS**: about a second, more under load. A test that copies a hook file for each of its tests pays it each time (31 s for one file); one shared copy paid it once (9 s).
8. **`xargs` answers 1 for any non-zero exit of its command, and runs nothing on an empty list.** A verdict taken through `xargs` said "exit 0" for a check that never ran. Give the witness IN the list, and take the exit code from the command itself.
9. **`bun run typecheck` reads `src`, `test`, `tmax-use` and `bench`.** Nothing typechecks `scripts/` unless a test imports it. A temporary tsconfig with `typeRoots` on the worktree's `node_modules/@types` and the scripts in `files` does.
10. **A probe makes its folder after everything that can fail, or removes it in a `finally`.** Three probes of one session crashed before their own cleanup (a name used and not imported) and each left a folder in the temp area.

**Rule:** a check that guards a commit is proven on what the COMMIT holds (read from git), through the program that will run it (git), with the words of the check asserted — and its tests are seen to fail on the code they replace.

## Two calls of tmax without their private environment in one hour (RFC-057, the tab `work-rfc057`, 2026-12-16)

The row "Never call `tmax` without a private socket and private `TMPDIR`/`HOME`" was already in the rule table. Two more happened while the skill `/tmax-safe-to-type` was tested.

11. **`env -u TMAX_SOCKET … tmax -e` is a bare call.** The variable was removed for a script that sets it itself; the call that followed went to the default socket and started a daemon there (pid, start time and private HOME read from `ps`; stopped by its pid after 34 seconds; it removed its socket and lock itself). Nobody held the default socket then, so no editor of the user was reached. Stop a daemon that is yours by its PID after reading its start time and its environment, never by a name or a pattern: another tab's daemon was in the same list.
12. **zsh does not split an unquoted variable.** `E="TMAX_SOCKET=a TMPDIR=b HOME=c"; env $E tmax -e …` gives `env` ONE assignment: `TMAX_SOCKET` gets `a TMPDIR=b HOME=c`, and tmax runs with the REAL HOME and the REAL TMPDIR. The daemon it started (a start folder under the real temp folder was the first sign: the client had made it) loaded the init file and the saved workspace of the user, and WROTE the workspace back six seconds later: `~/.config/tmax/workspaces/default.json`, 124,990 bytes before and 108,553 after, the buffer of one file replaced by the text of the disk (17 KB that lived only in the saved workspace). The version before was whole in `default.json~` and was copied back (`cp -p`, compared with `cmp`). Lines were appended to `messages.log` and were left. The three variables are TYPED in front of each call, or given to a program as an environment object; never through a shell variable, not even quoted.
13. **A daemon with the real HOME is the damage, not the socket.** A guard that refuses a bare call only when a live editor owns the default socket (issue #502 as specified) would have caught neither call: one found nobody on the default socket, the other named another socket. For #502 and for a possible issue on tmax itself: a daemon that loads a saved workspace saves it back at once with the content of the disk (the mechanism is inferred from the times and the sizes, not read in the code).
14. **A test proves its own setup before it judges.** One run of twenty-two on a private editor answered from `*scratch*` where the test had opened another file; the run's raw output was not kept and its cause is not known. The test now checks that the editor is on the file it opened, unmodified, before it reads the script's answer.
15. **`tmax --ping` is the one call of tmax that starts nothing** (measured: exit 1, no socket file, no daemon). `-e`, `--capture` and the other reads start a daemon when their own ping gets no answer. Against a listener that never answers, `tmax -e` waits without starting one (measured, two minutes), so stop such a call by its pid.

**Rule:** the environment of a call of tmax is written out in the command itself, three words in front of the program; a script that must not find it takes an option, not a removed variable; and the answer of a check names the buffer it read, because that is the only thing it knows.

## A waiter must not match its own name (RFC-056, the tab `work-adw-056`, 2026-12-17)

A waiter that ends when another script is gone looked for `piece-build.sh` among the commands of the machine. Its own name was `wait-piece-build.sh`, which contains that word: it matched itself and never ended. The chain it waited for had ended at 23:12:55; the lead saw the waiter still alive and named the cause.

16. **A waiter matches the process it waits for by a path its own command line cannot contain**: the folder and the file with a leading slash (`/GRADE/056/trial-stop/piece-build.sh`), or the pid read before the wait. A bare file name is never the pattern: one script of a tab is often named after the one it waits for. The waiter is tried against its own command line before it is left running (`ps -o command= -p $$`), and when it ends it prints the tail of what it read, so that an end is seen and not assumed.

**Rule:** before a waiter is left in the background, read the pattern against `ps -o command= -p $$`; and when a waiter has run longer than the work it waits for, read its pattern before anything else.

## A row with an empty path removed the worktree of the tab (2026-12-19 at 04:03, the tab `work-502-guard`, #506 round 5)

A row of a round sent an EMPTY socket through the runner. The instance refused it, as it should. The runner then asked "was a socket given?" with a falsy test (`!opts.socketPath`): an empty string is falsy, so it took the launch for "no socket given" and called `removeRunFolder("")`. The folder of a run is `dirname(socketPath)`, and `dirname("")` is `"."`. `fs.rm(".", { recursive: true, force: true })` removed the working directory of the test — the worktree of the tab: the uncommitted fix, `GRADE/` with the evidence of five rounds (logs, prompts, verdicts, coaches, the scripts of the loop), four handoff files, `node_modules`. The commits were in the shared `.git`; nothing outside the worktree was touched. No local snapshot existed and the backup disk was not mounted: what was not committed was lost.

**Rules:**
1. **"Was it given?" is `=== undefined`, never a falsy test**, for a value whose empty string is a meaningful input (it reached the instance on purpose in that round, and the runner decided about it by another rule).
2. **A function that removes a folder validates its operand before it acts**: the path is absolute, its folder is a folder (not the root, not `.`, not the path itself), and it is the entry the caller made — never a path derived from an input nobody checked. `removeRunFolder` refuses such a path and says so (`tmax-use/test/runner.ts`).
3. **A row that sends an empty or odd input through code that removes things runs FIRST in a disposable copy of the tree** (`GRADE/guard2/run-in-copy.sh`: the tracked files copied, `node_modules` linked, the cwd of the test the copy), never first in the worktree. The row of the incident also pins the guard in the source before its calls run.
4. **A recursive removal on a computed path names its operand**: log it and compare it with the folder it is expected to be under, before the call.
5. **The untracked papers of a tab have no copy unless one is made**: `GRADE/`, the handoffs, the order. Copy them at every safe point to a folder outside the worktree (`~/.cache/tmax-tabs/<tab>/papers/`), and say in the record what the evidence was when a log is lost.
6. **A line-number edit (`sed 123s/…/`) hits the wrong line whenever a line moved**: every edit is by the whole text of what it replaces, and the file is read after it. (The same night: one such edit found no match and changed nothing, and a wrong alarm followed — read the output twice.)

## A proof built on a claim the repository had measured false (#506 round 6, the tab `work-502-guard`, 2026-12-19)

Rounds 3 to 5 of #506 built the rule "nothing is removed unless the path proves that nothing listens there", and took every `ECONNREFUSED` for that proof. The repository had measured the contrary under #380 (this file: "A REFUSED connection does not make a socket file stale") and had built the two witnesses for it (`src/server/socket-holders.ts`). Three rounds of a grader and a coach read that proof without naming it; the sixth named it. The sweep-up removed the socket and both folders of a listener that was alive.

**Rules:**
1. **A rule built on a claim about the system is preceded by a search for a measure of that claim.** Search the words of the claim in `docs/learnings.md`, in `docs/adrs/` and in the code that already handles the case, before the rule is written. A helper that exists for that case is used, never re-invented beside it.
2. **A falsy test that is replaced — by `=== undefined`, or by `??` — is read again at EVERY consumer of the value.** "An empty string is a missing one" (`src/cli/daemon-call-guard.ts`) and "an empty string is refused" (the instance of the harness) are both conventions here. The wrapper of the unit suite lost the first one that way (`scripts/run-unit-tests.ts`, #506 F-128): every child of a run with `TMAX_SOCKET=` would have named the default socket of the account. The branch was never landed.
3. **A double has no daemon behind it.** The real stop of the harness sends its quit with a real client; for a double child that quit cannot go through, and the true answer is a typed failure of the stop, never a clean Right. A row that needs the clean answer observes the exit of a REAL daemon (code 0 and no signal after `(editor-quit)` — measured on 2026-12-19), never the answer of a close over a double.

## Green from a short private folder is not green in the suite (#506 round 7, the tab `work-502-guard`, 2026-12-19)

The file of #506 was green for six rounds, and every run of it came from one short private temp folder. At the first 9 the tab ran it once under a temp folder as long as the one the wrapper of the unit suite gives (about 82 bytes): 60 pass, 5 fail, and the end of the file found a survivor. It would have been red in the full suite at the landing. Lesson 8c above says it of `lsof`; it holds for everything that depends on the length of a path.

**Measured on 2026-12-19 (macOS, Bun 1.4.5; the probes are `GRADE/guard2/506/files/measures-round-7/`):**

- Unix socket names of 200 bytes and more bind and take connections.
- `lsof` answers the pid for a name of 103 bytes and NOTHING (exit 1, not a word) for one of 104 bytes: past 103 bytes the lock alone answers.
- Through the real client of the harness, a connect THROUGH A REGULAR FILE answers `ECONNREFUSED` under a short name and `EINVAL` under one of 104 bytes or more. `EINVAL` was on no list of proofs.

**Rules:**
1. **Before a piece that makes sockets is called green, its file runs once under a temp folder as long as the one of the wrapper of the unit suite** (82 bytes), with the three private settings typed, from a disposable copy. Both runs go in the evidence: alone, and under the long folder.
2. **A row that needs a short socket name makes its own short private folder** (`mkdtempSync` under the temp folder of the system), removed at the end by an operand that is checked first. Under the folder of the file it cannot be made in the suite.
3. **An error code goes on a list of proofs only after a measure says what the kernel answers under a long name as well as under a short one.** "Not a proof" for an error nobody measured refuses every launch of a test file under a temp folder of about 60 bytes or more, as the wrapper of the unit suite gives one.
5. **A row that asks for a removal AWAITS it.** The fixture of a row asked `removeRunFolder` for the folder of its run and went on: the removal is asynchronous, and whether the folder was gone when the process of the fixture exited was luck. It held for a round and failed twice in the next (#506, round 8; measured by hand through the wrapper).
6. **A row that runs a file of tests through the runner gives it a folder of output under its own root.** Without one the runner makes `/tmp/tmax-use-<pid>-<time>` and an artifacts folder straight under the temp folder of the system, and leaves them there — its way on main. Thirteen places of one file did so at each run.
7. **A fix composed in the maker is made in the reader too.** The harness was taught to put the survival of a daemon into its typed list; the row stayed red, because a double answers the runner's close past the harness. Where two sources can say one thing (a mark and a list), every reader reconciles them: the maker alone is not enough.
4. **A look that could not be made is not an absence — read the error, never `existsSync`, and never a helper that folds "cannot be read" into "missing".** The witness module of #380 answers "the pid is not alive" for a lock it cannot read; a caller that must not sweep a living daemon reads the lock's meaning itself.

## A process is ended by a number the run owns, never by words of its command line (#498, 2026-12-19)

Two rows of #498, when a mutant left a process behind, ended every process in the table whose command line held the words of their job. The command line of a headless grader holds its whole prompt: the mutation walk ended the grader of its own round 3 (signal 9 at 19:20:27), and minutes later the same rows, run again, ended the shell of the tab that ran them, because that shell's command line held a `grep` for one of the words. The rows had the start time of each process they ended: they asked the right question ("is this still the process I saw?") about the wrong set of processes.

**Rules:**

1. **A process is selected to be ended by a number the run owns**: the pid and start time of a process it started, the process group of a job it started (named by the pid of the leader), a handle it holds. Never by a name, a pattern, or words of a command line: any process can hold those words.
2. **Words of a command line are for assertions that read, never for an action.** Even there, prefer a number: a row that asserts "no process holds these words" fails when a grader carries them in its prompt.
3. **A ref without a start time names no process.** `look(pid)!` made a vanished process "the same" as a pid reused later: `undefined === undefined`. A registry refuses such a ref.
4. **The mutation walk carries a witness**: a process whose command line holds every word the rows once selected by, alive at the end of the walk or the run is not whole. A witness is read back as the rows read the table: `ps -p` shows `-zsh -zsh …` for a shell of `sh -c` on macOS, and `sh -c` with one simple command exec's it and loses its text. A Bun process with the words among its arguments is what a headless grader is.
5. **A tab that runs tests from a tree whose rows end by words keeps those words out of its own command lines** until the rows are changed and committed.

## A suite given five settings alone has no SHELL; a reading of `status` is not a measure of the lock (the tab `work-634-lock`, #634, 2026-12-20)

1. **A runner hands a test the environment of the account, with the private HOME, TMPDIR and socket put over it.** The chain of the tab gave the full unit suite five settings alone (`PATH`, `HOME`, `TMPDIR`, `TMAX_SOCKET`, `LANG`). The rows that start a shell in a PTY were red in it, and the comparison by name said NEW. Measured: `test/unit/shell-integration.test.ts` alone with the five settings 7 pass, 2 fail; with `SHELL` added 9 pass, 0 fail; by hand, with the environment of the account, 9 pass in the worktree, in the tree of `main` and in a disposable copy of the head. The way that holds is the one of the lead (`under-the-lock-<n>.sh`): `/usr/bin/env HOME=… TMPDIR=… TMAX_SOCKET=… bun scripts/run-bounded.ts …`. A runner of one file that strips the environment calls "flaky" a row that is not.
2. **A reading of `status` is not a measure of the lock.** `status` said "taken <hour>" of a holder for as long as its take had waited: the hour was that of the arrival (`recordOf`), read three times in one night as a second chain holding beside the first. The logs of the takes said the truth (the first line of waiting, the last line before "the lock is taken"): eight takes, none overlapping, served by arrival. Read the logs before a fault of the lock is believed; a holder is written with the MOMENT of the take.
3. **A removal names its operand by its EXACT literal path, typed in the command itself, one command by operand** — also in a disposable copy, also for a folder made a minute before, also when the list is long. Copying in by a loop is allowed; the way back is one command by operand, never through a variable and never through a wildcard. (The rule was in the table of `CLAUDE.md` since 2026-12-01; the lead refused a loop of fifteen.)
4. **A log is never written over.** A runner of one file gave the second run the name of the first, and a red run was lost: a second run has `-2`, `-3`.
5. **A row that reads what a child printed makes the child say it before the state changes**: a line is said once a second by a poll, so the row gives the child more than one look, and reads that the state is still the one it needs.
6. **A door that removes reads its operand again right before it removes** (`takeOver` did; `release --as` did not): a look at a process is a call of `ps`, long enough for another to take the lock.

## The lock does not follow a private HOME; a helper that is in the tree is the one to use (#627, the tab `work-627-lock-home`, 2026-12-20)

With no folder named, the folder of the lock was `homedir()/.heavy-run`, and `homedir()` follows HOME. Two
takes started under two private HOMEs took the lock both at once and ran beside each other (measured with the
script of `main` `78cd482d`, in a disposable copy: `start alpha` at +158 ms, `start beta` at +290 ms, the first
still running). `status` under a private HOME said of that other lock "holder: none (the lock is free)" while the
lock of the machine was held. Now `lockDirOf` answers a folder or a reason: with no folder named and a HOME that
is not the home of the account, every verb of `scripts/heavy-run.ts` refuses (exit 2), and `main-baseline make`
and `lead-watch --live` with it (`SPEC-627-the-home-of-the-lock.md`).

1. **A private HOME goes to the COMMAND of a take, after its `--`, never in front of the script.** A test names
   a folder of its own (`--lock-dir <folder>`, or `TMAX_HEAVY_LOCK_DIR`), whatever its HOME is. The kit of a tab
   that typed `HOME=$(mktemp -d)` in front of `take` gets the refusal from now on, with the line that says why.
2. **In Bun 1.4.5 `os.homedir()` AND `os.userInfo().homedir` follow HOME** (measured by #502 on 2026-12-16 and
   again on 2026-12-20: with a private HOME typed, both print that folder). The home of the account is read by
   `accountHomeOf` of `src/cli/daemon-call-guard-deps.ts` (`dscacheutil` on macOS, `getent` on Linux, two seconds
   at most, a source that does not answer is "not known").
3. **Before a helper is built, the WHOLE tree is searched for it** (`src`, `scripts`, `test`, `bin`, `adws`), not
   the folder the work is in. The first head of #627 built a second reader of the home of the account, by
   `/usr/bin/perl`, after a search of `scripts` alone; round 1 found it (F-1).
4. **`bun test <path>` takes its path as a FILTER.** A copy of a tree made UNDER the worktree (under `GRADE/`)
   made every run of that file there run twice ("Ran 2 tests across 2 files"). A copy goes to the temp folder,
   as the walk of mutations makes it. A count that does not add up is read before a run is called green.
5. **A path is never taken from "the last line of a file".** The file of the private folders of a tab has lines
   of two shapes (a path; a name and a path). A take by hand with a HOME of two words made a folder inside the
   worktree, under that name: it was listed level by level and removed by its exact literal name.
6. **A script that writes a line of a record makes a dry run first**, and a correction is read from the LOG,
   never from the reading of a grader. In one record of #627 a line was wrong against its log (M-11), its
   correction was wrong too (M-15), and the second correction would have been (a reader that counted `M ` and not
   ` M `: the first line of a list loses its space) without the dry run (M-17).
7. **Two paths are compared as the folders they name** (`sameFolder` in `scripts/heavy-run.ts`: the device and
   the inode of the file): a trailing slash, a dot and a link name the same folder; what cannot be read is not
   the same folder.

**Rule:** a heavy run is started under the HOME of the account; the private settings of the command go after the
`--`. Before a helper is built the whole tree is searched for it; before a line of a record is written, what it
says is read from its log by a script, in a dry run first.

## A take that waits speaks when its place changes; a number of a criterion is read from the clock (#630, the tab `work-630-lock-speaks`, 2026-12-20)

A waiting take compared its whole line with the last one, and the age in the line changed at every look: 3,382
lines of wait in a log of 3,387, for 58 minutes. `acquireLock` compares a key now (the holder; the waiters in order)
and says the line when it changes (`SPEC-630-the-place-that-speaks.md`).

1. **A number that a criterion or a row promises about looks is read from the clock, not from the poll.** "One every
   20 ms" forgot the 15 ms of the calls of `ps` by look: a window of 600 ms held seventeen looks, not thirty
   (round 1, MAJOR). The row counts the looks a window gives, through the door it hands to `askPs`, and asks at least ten.
2. **The coach runs BEFORE the fix**, in every round below the bar. In round 1 the tab fixed at once; the coach, run
   after, found four members the grader had not named. Run it where it stands.
3. **An hour in a record is the START of a run**, read from the first line of its log; and a log is named for the
   rows it ran: after the rows change, their red is made again under a new name.
4. **With a holder a hundred seconds old the age changes once a second**: a line by second passes a window shorter
   than a second. A window that must tell one line from many is longer than the grain of what it reads.
5. **A census names a search that gives its list**: run the search as written before it stands beside a count.

**Rule:** before a read of a piece, the coach has read the round before; every number of a row is one the row
counts; every line of a record is read from its log.

## A number of living files is no pin; a probe is read before the code (#691, the tab `work-691-buffer-index`, 2026-12-21)

The loop of #691 ended at its first round (9/10). Five things cost time on the way, and one was a wrong number in
a criterion that nobody had asserted (`RECORD-691-buffer-index.md`, M-77 to M-83).

1. **A number of LIVING files is no pin.** A row pinned the sum of the headings of ten Markdown files of the
   repository to 511; after a rebase it was red ("Received: 516"): a landing elsewhere had added a heading. A row
   compares each value with its reader; a count of a measure names the head it was read at.
2. **When a row refuses a number of the record, the probe is read before the code.** "515 by the rule" came from
   a probe that read the information string of a fence from its FIRST mark (`raw.slice(open[1].length)`), so a
   fence written with three spaces before its marks never opened. The scanner under test was right from its first
   version.
3. **A wrong number in a new row is checked against the table of the file before the editor is probed.** A row
   named the lines 12, 13 and 17 of a fixture where its own table says 11, 12 and 16: five probes of a private
   editor and a quarter of an hour, and the editor was right each time.
4. **A time read while another tab holds the lock is no time.** The same file ran in 8.19 s and in 40.67 s five
   minutes apart. `bun scripts/heavy-run.ts status` is read beside every timing.
5. **Rebase BEFORE the heavy runs of the end.** The suite and the sweep run once: on the head that lands. The two
   built Info files conflict at the commit of the reference; take the files of main, build both from the merged
   sources, and compare each with a build made under its own name in a private folder.
6. **A launcher that redirects into a folder makes the folder first**, and a waiter (`until …; do sleep 5; done`)
   has a count of looks: the first take of the walk never started (the shell refused the redirect into the folder
   the script itself makes), and a waiter with no end was stopped by hand.
7. **A row that sleeps a fixed time and reads a terminal is red in a full suite and green alone**: a row of #681
   was the one name NEW in the suite of `f54184c4`, green alone on the tree of main and on the tree of the branch
   (point 24 of `SPEC-691-buffer-index.md`).

**Rule:** a row of living files compares values and pins no sum; a number of a record that a row refuses is read
in the probe that gave it before the code is touched; a heavy run of the end is made on the rebased head.

## A name read twice lost its end: the piece built to spare a run its correction caused one (#829, the tab `work-rfc056-adw-engine`, 2026-12-22)

The engine piece #829 (a failure that the baseline of the run lacks is run alone before it is called new) was
landed at 07:17 with every new row red first and green after, four mutants killed. At its first real use (07:19,
the run `b30cd8e3` of #499) it called two rows of chance "not made", the engine spent the last reopening of the run
on a correction for them, and the run ended BLOCKED at its cap. The user decided on a fresh run (13:37).

1. **A reading applied twice is asked whether it is its own inverse.** `normalize` dropped any bracket group at
   the end of a name (`name [12ms]`), and the lookup of the file of a row read the name a second time. The rows of
   #497 END in a bracket group (`cells [ ] and [l]`): read twice they lost their end, no `(fail)` line matched,
   no file was found. No row of the piece used a name that ends so; a name that does is in every row that is run
   twice through the same reading.
2. **A tool is measured with its own reader, never with another.** The three names were "measured green alone" at
   00:40 by a tool of the tab with its OWN way to find the file of a row; the engine's way was never run on them.
   A rehearsal of the engine on the real record (its log, its names) before a run is trusted to it would have
   shown it in a second.
3. **A piece is seen red on the data it will meet, not only on data written for it.** The log of the real check
   and the real names were in the record of the run; a case that reads them is one line of a test.
4. **A command of a manual is RUN as it is written before it is said to run.** The block "Run one issue on the
   engine" of the README had a placeholder with a space, unquoted: the engine refused its start ("unknown
   argument `private`"). It was found the day a rehearsal read the block from the file.
5. **A tool that reads a tree of a worktree takes `path.resolve` for a path git names** (the index of a worktree
   is named by an absolute path): `path.join` hangs it under the worktree, the copy is not made, and the tree read
   is that of an empty index. The tool refused for a reason that was not the true one.
6. **A text is never handed to an edit from a line number nobody read.** `sed -n "${n}p"` with an empty `n`
   prints the WHOLE file: it became the "text before" of a patch, which matched at 0 and replaced the README of
   the engine with one bullet (uncommitted: restored from the commit of the branch). The patch tool refuses an
   empty "text before" now; a file is read before it is edited, by the tool made for that.

**Rule:** a function that reads a name is proved to give the same name on its own answer, with a name that ends in
what it drops; before a run is trusted to a new piece of the engine, the piece is run on the record of a real run;
a block of a manual is rehearsed from its file; and the first use of a piece on a real run is read line by line
while it happens, not after.

## A private HOME is no sandbox: a real agent can write outside it (2026-12-24, the tab `work-811-agents-reading`)

A real Codex ran in a terminal of a private tmax under `env -i`, with a private HOME, TMPDIR and socket, for a measure
of #811. A loop of the walk pressed Enter on the screen of update of Codex without reading the marker of its list;
Codex ran `npm install -g @openai/codex`, and the Codex of the ACCOUNT went from 0.178.0 to 0.180.0: the global prefix
of npm is not under HOME. It was put back the same hour (`npm install -g @openai/codex@0.178.0`, the version read
back), the files of `~/.codex` of the account were read by their dates, and the lead was told in a line.

1. **The three private settings keep a program from the config of the account; they do not keep it from a package
   manager, an installer, or any write outside HOME.** A real agent run by a test, a walk or a probe gets
   `npm_config_prefix=<a private folder>` in its environment (measured: `npm prefix -g` answers the prefix of the
   account under a private HOME alone) and `NPM_CONFIG_UPDATE_NOTIFIER=false`.
2. **A key is pressed into a real program only on a screen the walk knows, and a list is answered by its MARKER**:
   the marked line is read, Down until it is the line wanted, read again, then Enter. On a screen of update the answer
   is the skip.
3. **Before and after a walk on a real program the versions of the tools are read** (`codex --version`,
   `claude --version`), and the process table is read for what the walk left (by its private root in the command line;
   ended by pid with the start time read): Codex leaves an `app-server` and its daemon behind.
4. **A slip outside the private folders is undone at once when it is local and reversible, and said the same hour**,
   with what else was read to have changed.

**Rule:** a private HOME is a setting, not a wall: whatever a real program can run, give it a place of its own to run
it in, and read the machine after it ran.

## A commit subject that carries a closing keyword closes the issue at the push (#839, the tab `work-839-lisp-environment`, 2026-12-24)

Piece 3, item 3 of #839 landed on main `1dccb184` at 13:52:02 with two commits whose subject begins `fix: #839 p3
item 3 — …`. GitHub reads `fix`, `fixes`, `fixed`, `close`, `closes`, `closed`, `resolve`, `resolves` and `resolved`
followed by `#N` in a commit that reaches the DEFAULT branch as a request to close the issue N: #839 was CLOSED at
13:52:08, six seconds after the push, by the push itself — an issue the user had decided to keep open ("One by one":
its items 4 to 7 follow). The tab read `CLOSED` where it expected `OPEN` in the same command that posted the comment,
read the timeline (the event `closed`, the two commits named) and reopened the issue at 13:53:49. Items 1 and 2 of the
same piece landed with the subjects `test: #839 …`, `docs(specs): …` and closed nothing.

**Rules:**
1. **A piece that must leave its issue open names the issue in no subject that begins with a closing keyword.** The
   types `feat:`, `test:`, `docs:`, `chore:` and `refactor:` close nothing. A fix inside such a piece is written
   `fix-repl: #N …`, `repair: #N …` or `fix: the REPL … (#839 p3 item 3)` — the keyword apart from the number.
2. **The state of the issue is read right after the push to main and right after the comment** (`gh issue view N --json
   state`): the order of a landing says which is expected. A state that is not the expected one is read in the timeline
   (`gh api repos/OWNER/REPO/issues/N/timeline`) before anything else, and put back by `gh issue reopen N`.
3. **The subject of every commit of a branch is read against this before the first push to main**:
   `git log --format='%s' origin/main..HEAD | grep -iE '^(fix|close[sd]?|resolve[sd]?)\b.*#[0-9]+'` answers nothing
   for an issue that stays open.

## One waiter by file, and a walk restores only what it changed (2026-12-24, the tab `work-811-agents-reading`, piece 4 of #811)

A session armed 158 waiters on one grade file: every few minutes a new `sleep 5980; grep …` was
started "to be sure", while the file had been there for hours and its grade had been read. The lead
saw the shells pile up in the pane. In the same piece a mutation walk restored a file with
`git checkout --` and took an uncommitted fix with it.

1. **ONE waiter by file.** A wait on a file that is already there is a read, not a wait. A second
   waiter for the same file is never armed; when the first ends, its answer is read. A waiter that
   must be replaced is ended by its pid before the new one starts.
2. **A waiter ended by a kill leaves its shell.** After the sleeps are ended, the wrappers are read
   in the process table and ended by their pids too; a sleep whose parent is 1 is an orphan of a
   kill before, and it is ended the same way.
3. **Commit before a walk.** A walk that applies a mutant and restores the file from git takes
   every uncommitted edit of that file with it. A fix that lands between two mutants is committed
   first.
4. **A mutant of a generator regenerates what it writes.** A mutant of the translator of the
   manifests changed nothing while the rows read the data files: the walker runs the translator
   after the mutant is applied, and restores the script and the data.
5. **A description names no issue.** Two docstrings written for the piece named its number (R2 of
   #447); the full suite found it, a reader of the inventories would have found it in four seconds
   before the chain.
6. **After a rebase the branch is never pushed with force.** The remote branch of a rebased head is
   stale; it is the lead's to drop. The landing pushes `<branch>:main` without force.

**Rule:** a file that exists is read; a waiter is one by file and is ended by its pid; nothing is
uncommitted when a walk starts.

## A stand-in stands in only under the name of the program; a tool by hand that starts a launcher puts it first on the PATH (2026-12-25, the tab `work-rfc056-adw-engine`, SPEC-885)

The rule of 2026-12-17 was already here: no command of tmux while no server runs, because the configuration of the user restores eight sessions in the server it starts. In one session I broke it twice with tools of my own.

1. **A stand-in on a PATH must carry the NAME of the program.** Three rows of a test file put a folder first on their PATH to keep the real `tmux` from being reached; the file in it was named `fake-tmux`, so it stood in for nothing and the rows called the real one. A stand-in is one file per program it replaces (`tmux`, `claude`, `codex`), and the test that needs it puts the folder first on the PATH of EVERY command in one place, not row by row.
2. **A tool of a tab that starts a launcher does the same, or it does not run.** A script of mine run by hand called the new door of the engine without `--foreground`; it had no stand-in of tmux first on its PATH. No server was running: the call started one, and `@continuum-restore on` restored eight sessions of the user in it (the same as on 2026-12-17).
3. **After an accidental start, read and kill nothing: the decision is the lead's.** The first time I killed the two sessions my rows had made, by name, because they were provably mine. The rule says otherwise; the second time I read what the server held, wrote it in the handoff and told the lead.
4. **A door that detaches (tmux by default) is tested with `--foreground`, `--dry-run` or the stand-in, never bare.** A row that forgets `--foreground` does not fail: it opens a window on the machine of the user.

**Rule:** before a command of a test or of a tool can reach `tmux` or a CLI of a model, read the PATH it will have: the stand-ins, under their own names, come first. And a tool that starts the door of a pipeline gives `--foreground` or `--dry-run`.

## A step of a pipeline that did not stand is asked again by the engine: what building it taught (SPEC-886, the tab `work-rfc056-adw-engine`, 2026-12-25)

The first real issue through the door of the engine stopped three times in an hour, each for a hand to type `--retry`. The piece that makes the engine go on by itself was built in one session; these are the things it got wrong first.

1. **A class read from a code has a named member for "nothing wrong".** `tryEndOf` gave every exit code of a job a class, and 0 (it ended well) fell to `Crashed`: the first review of every graded row was asked again ("it crashed (exit code 0)"). No row of the piece saw it; the rows that were there did. A fallthrough is a member: name it, and give the code that means "well" its own guard.
2. **A first use of a new bundle is read on the rows that were there, on a quiet machine.** Under a load of 180 to 310 the whole file took more than twenty minutes and rows of five seconds timed out: a red by time tells nothing. Load is no signal (RFC-060): the file ran alone when the machine was quiet, and every red was read for its cause.
3. **A script that changes a source puts it back in a `finally`, and what follows does not trust the bundle.** The script of the mutants died on a path it could not read AFTER its last mutant was built: the bundle in the tree was the mutant's, and the commands after it (a green run, the whole files) read it. Their outputs were void and ran again. Since: every source is put back and the bundle is built again in `finally`, and the summary is written whatever comes.
4. **A mutant is proven to be a mutant.** One "survived" twice: it rewrote the FIRST line of a function of two lines, and the line after made it true again. The script says now when a mutant leaves the bundle as it was.
5. **`head -n -1` is GNU.** On this machine it prints nothing, and the command after it wrote 19 lines over a file of 3,339. Nothing was lost: the file was read back from the commit, and the edits not committed yet were applied again from their file. A text is never rewritten from the output of a command nobody read (#829, its point 6, in another shape).
6. **A command that prints JSON prints nothing else.** `flow status --json` printed one line of prose before its JSON, and every reader of the JSON broke. A line for a person goes where a person reads: a command that works in the run, not the status.
7. **A stand-in that sleeps writes its line of the echo FIRST.** The stand-in of a model slept before it wrote its echo: its deadline ended it with no line there, and the next try read "first" and slept again.
8. **A way is named only where it leads somewhere.** At the third try of a class that stays, the block offered `--retry` "for an attempt 4 of 3". A row of #519 saw it: every text that offers a way reads the count of tries.
9. **A row that pins a rule is rewritten when the rule changes, on its own purpose.** Thirteen rows of `adw-flow.test.ts` pinned "a failed job blocks until `--retry`". The rows that need a run standing at its check give it a baseline (the failure is then one main has not, which the engine does not ask again); the rows that need a step that failed with a try left use a class that stays. A row keeps its purpose and changes its setup; none was deleted.

**Rule:** a new behaviour is read on the rows that were there before it is trusted; a script that edits puts back in a `finally`; a mutant that leaves the build as it was is no mutant; and a machine under a heavy load tells nothing about a red.

## A sweep never takes the lock from inside a take (2026-12-26, the tab `work-rfc056-adw-engine`, SPEC-886)

My take of the lock of the machine ran a script of the landing which ran the sweep through the tool of the chains
before it (`GRADE/056/trial-stop/suite-of-tree.ts`). That tool takes the lock ITSELF (`scripts/heavy-run.ts take`
is the first thing it does): inside my take it waited, from 02:27 to 03:26, for the lock its own parent held. Four
takes starved behind it, on three tabs. The lead saw it and wrote it in the order; I ended the nested take by its
pid (its start time and its label read first), the sweep was said "failed (143)", and the sweep was queued as a
take of its own.

1. **A take is taken ONCE, at the top of a chain, and nothing under it takes the lock again.** Before a chain is
   queued, every script it calls is read for `heavy-run.ts take`: the top alone may name it. A tool that takes the
   lock itself (`suite-of-tree.ts`, `scripts/main-baseline.ts make`) is a chain of its own, never a step of one.
2. **A waiting take inside a take is a deadlock, not a slow run.** `heavy-run status` shows the holder AND the
   queue: when a queued take's worktree is the holder's and its time began under the holder, that is it. The
   nested one is ended first (its pid, its start time read); the chain under the parent then says its step failed
   and ends by itself; the parent releases. The run that was cut is queued again at the END of the queue.
3. **A lock held for an hour with no progress is read, not waited for.** My chain ran from 01:19 and I did not
   look at it between 01:03 and 03:28. A take that waits on something has a line in its output (`waiting behind …`);
   the background command of a session is read while it runs, not only when it ends.

**Rule:** `scripts/heavy-run.ts take` is typed by the command that IS the heavy run, once; what runs under it
takes no lock; and a nested take is ended at once when it is seen.
## A mutation runner saves BEFORE it applies; a walk starts on a clean tree (2026-12-25, the tab `work-811-agents-reading`, #811 piece 5)

To follow the rule "never `git checkout --` over uncommitted work" I rewrote the walker of mutants to restore its file from a copy — and saved the copy AFTER the mutant was applied. Every restore put the mutant back, each mutant ran on top of the ones before, the walk reported 18 KILLED, and the tree held eighteen mutants at the end. A first walk the same day had reported 15 KILLED by another fault: it ran the rows under a short temp folder where two rows were red beside any mutant, and it killed on any red. Two walks, thirty-three kills, not one a proof.

1. **Save before applying; prove the runner on ONE mutant by hand before a walk is trusted** (`git diff --quiet HEAD -- <file>` after it). A restore from a copy is right only when the copy is the file as it was.
2. **A walk refuses a tree with a tracked change**, so a restore is a restore to HEAD, and that is asserted after every mutant. Before the walk starts the tree is read (`git status --short`).
3. **A kill is a red row in a run that ended whole**: the line `Ran N tests` must be there, and the counts of bun are indented lines (`^[[:space:]]*[0-9]+ fail`). A run ended by the limit of the runner is a fault. A walk that kills on any red kills on a row that is red beside every mutant.
4. **A mutant that changes no behaviour, or breaks the syntax of its file, is no mutant**: read each `find` against the code before the walk (M1 and M8 of the first list were equivalent; M3 dropped a closer).
5. **When a mutant stands, read whether the row or the code is wrong** (M17: the arming of `k` covered Enter's in the row; the code was right). Give each key its own cell, with the earlier key's effect stopped first.
6. **To undo: read the diff** (it shows mutants alone and the tree was clean before the walk) and only then `git checkout --` the named files; say it the same hour (the slip is in the record and in the memory of the tab).

## The lessons of the same piece: rows that depend on the machine, the papers, the waiters (2026-12-25)

1. **A row of the real client that wants the cursor on line 1 fails after a surface that closed and left the cursor on the row of its list** (`takeKeys` after `q`): that is the red of a defect, not of the row — a surface that closes gives the buffer before back by its identity and its cursor (`bury-buffer-and-switch`, the way of `*Help*`); one that kills its buffer alone lands the user on the line of the row of the list. Read the state by the socket at each step of the helper before a helper is blamed.
2. **An expectation that depends on the length of the temp folder is red in the suite and green alone**: a path cut at the edge of the screen, a folder that is abbreviated only when it is long. Read the path as the screen shows it (a prefix), and run the file once under a folder as long as the wrapper's (`LONG_TMP=1` in the runner of the kit) before it is called green — the lesson of #506 round 7, skipped by this tab until the suite said it.
3. **A piece that adds commands moves a ceiling in another file** (`interactive.test.ts` keeps the interactive commands under a round number): the count of what the piece adds is read against every row that bounds a count.
4. **ONE waiter by file.** A waiter is armed once (`until …; do sleep 60; done`, in the background) and its end is read when it notifies; at other turns the file is read directly. I opened a new `sleep` at every turn: 148 sleeps stood in the pane (the lead's correction of 14:53; the lesson of 817aa0d6 was already in this file).
5. **The keys of a surface re-arm its timer**: a probe "with the timer stopped" sets the interval longer than its run, or the tick a key arms lands inside it. And **a variable of a module is readable by its qualified name only when the module exports it**: a probe reads a module's state through a function it exports, or appends a MARK to the buffer and reads whether a draw erased it.
6. **A table of findings has six cells by row, and is read back with the reader of the kit** (`lib.ts`, `findings`): a maker that replaces `| open |` must keep the bar before the status; a Status names rounds, never a sha.
7. **A maker of edits matches by lines or markers read from the file**, never by a text with escapes typed twice inside a template; and a cut in a file ends at the thing's own close (a cut from a row to the next row of another name took the row of C-9 along).
8. **A baseline of main**: the maker's own run is bound to the limit of the runner (40 minutes for a suite) and writes nothing when it is ended; a longer run of the suite on a clone of main feeds `make --from-log`, whose log must BEGIN with the line `head <sha>` (the take of the lock writes its own line first: a copy with the head line first); `--baselines` is refused inside the repository; the tree is a clone (`main-baseline` reads its head: a copy by `git archive` is not a repository); `mkdir -p` the folder of the tree itself.
9. **A read in the background keeps its table only when no synchronous read answered since it was asked** (finding 2 of round 2): two readers of one cache are ordered by a count of the newer one.
10. **Every new name of a suite is read alone on the head AND on a tree of main, the load beside each** — and a name that is red alone on the head and green on main is the piece's, whatever the load: one of the twelve was a ceiling (303 against 300), not a time.

## A function and a variable of one module do not share a name; an edit of a buffer ends where its text ends (#862, the tab `work-862-refile`, 2026-12-25)

The refile of the datatable was built in one session: sixty rows green on the first head. On the way, nine faults of the code and more than twenty of the rows cost eleven runs of the file. What they taught, measured in the probes of the tab (`GRADE/862/probes/`, not committed):

1. **Asked as a variable, a symbol answers the function of the same name.** A `defvar` and a `defun` of one module named alike made `(and <name> …)` true and `(car <name>)` throw (`car requires a list argument`) from a reader far away. A variable has a name of its own (`markdown-datatable-refile-headings-read`).
2. **After EVERY edit of a file of T-Lisp, the parentheses are counted in the same command**, and the real parser is asked (`new TLispParser().parseProgram(text)`): the depth at the end is 0 and no line falls under the depth of the module. Seven edits of the session closed one form too few or one too many; one made the loader refuse the whole module (every row of the editor red, the first symptom far from the cause), one closed the module itself.
3. **An empty list is truthy, and `(cdr …)` of the last pair gives one.** A walk by `cdr` asks `null`; `(and rest …)` asked `car` of an empty list twice.
4. **When the parameters of a defun change, every call is read again**: three calls kept the old arity; the message (`lambda expects N-M arguments, got K`) names no function.
5. **A record is read at the place it is written.** A marker `"ok"` stood where a line was read (`> requires numeric arguments`); a cut was read at the place of its task (`list-slice requires list, start, and end`). A hashmap with named keys for the destination of the move found nothing wrong afterwards.
6. **The edit of a buffer, measured on Bun 1.4.5:** the final newline of a file is an EMPTY LAST LINE of its buffer (`buffer-line-count` counts it; `buffer-text` ends with the newline); `buffer-replace-range` refuses an EMPTY range at the very end of a buffer, on an empty buffer too (`(buffer-replace-range 0 0 0 0 "x")`); a range that ENDS at the start of that empty line takes the line with it, and the file loses its final newline; a range from the start of a line to the start of another covers a newline, so the text that replaces it ends with one. So an edit that ends where the text ends takes the line before it with it and stops at the END of the last real line (`markdown-datatable-buffer-splice`).
7. **The flag of a buffer is read in `buffer-list-details`** (`modified`): `buffer-modified-p` answers one flag of the editor (#406). The line `Not saved, so not in the datatable` of the view is its SECOND line, under its title.
8. **A red row is read in what was RECEIVED before the code is touched.** The diff of a test prints two lines of context around a change and hides the shape of the answer: one `console.log` of the value for one run says more. More rows were wrong than the code: a table of the fixture is counted on the file (a task and its subtask are two tasks; a blank line is a line); a subtree takes its subtasks with it; a heading of the level of the task is its brother; a heading of level 1 holds the heading of level 2 that follows it. A row that is green where the feature does not exist proves nothing (a cancel row was green on main: nothing was open to cancel).
9. **A probe of one's own prints what it does before it asks its question.** A probe pressed the key on the wrong row and read a flag by the wrong primitive, and sent the session after faults that were not in the piece. A harness of probes disposes its editor in a `finally`: one that failed before its cleanup took the whole bound of four minutes and printed nothing. `pgrep -f <pattern>` matches the shell that asks: the pattern of a search by words is never the name of a process to end.
10. **The tool of a read shows `\"` in a docstring as `"`**: the file holds the backslash, and a text to find is read from the file, not from the view.
11. **A script that patches a file finds its text at least once or stops**, and prints how many times: a guess of the count stopped three scripts of the session and wrote nothing; a replacement by memory hit a line that was not its own.
12. **Sixteen files of rows took 3 min 28 s under a bound of four minutes**: the files are run in halves, each well under the bound. A bound that a run touches is no bound.

13. **The depth by line says a file is balanced; only the loader says it LOADS.** The walk of the mutations found a survivor (R8: a mark was kept whenever SOME task stood at the marked line after a failed write). The fix added one helper; a nested binding list lost its closer. A depth printed after every line came back to the module's depth at the end of the file — and the module did not load: a paren INSIDE a docstring is counted by a hand counter, a `;` inside a string ends a comment for it, and a closer lost inside `(let* ((a …) (b …)))` leaves the total looking right when another line owes one too. The first symptom was far away (`normal.tlisp`: "Expected ')' to close list"). What found it: HEAD's module swapped in (it loaded), the working module swapped back, and the helper READ FORM BY FORM, each `(let* (bindings) body)` asked whether its binding list closed. **The judge of an edit of T-Lisp is `(require-module …)` in an editor of the process, then the file of rows.** A probe of the loader is two lines (`fboundp` of an exported name after `require-module`): run it before any row.

**Rule:** a name is one thing in a module; an edit of T-Lisp is counted before the next; a red row is read in its answer; a probe proves its own setup first.

## A replacement of perl under -0 turns `$/` into a NUL; a row pins what it can derive (2026-12-26, the tab work-907-tag-prompt, #907)

The prompt of the tags of the datatable was built in one session. On the way, a tool of the tab wrote a raw NUL into a probe, and rows written against the editor were wrong nine times where the editor was right.

1. **`perl -0pi -e 's|…|…|'` reads `$/` in its REPLACEMENT as the record separator**, which `-0` sets to the NUL byte: a regex meant to close a line (`\s*$/m`) came out as `\s*` + ONE RAW NUL + `m`. `rg` then took the file for a binary one ("found \0 byte around offset 13224") and its searches vanished. Found with `od -c` around the offset; put back by a Bun script that refused any other state. A replacement that must hold `$`, a slash or a quote is made by the Edit tool or a Bun script that reads its text from a file, never by perl on a command line.
2. **Every file a tool writes is read for control bytes before anything searches it**: one reader for the tab (`GRADE/907/no-control-bytes.ts`) names the byte and its offset.
3. **A row pins what it can derive and leaves the rest to the code that owns it.** Lists of the flex matcher of the editor written by hand were wrong twice (`to` matches one tag, not two; `n` five, in another order). A row of a piece about the LIST narrows to a prefix or a whole word, and asks only `count > 0` and `count < the whole` for the rest.
4. **The door takes the row under the cursor, and puts the cursor on the row whose VALUE is the input.** So `todo none` typed reaches the accept as `none` (the row is offered for the word), and after a Tab that puts the value of a row the next count of arrows starts on that row. A row that types a word to the prompt asks first what stands under the cursor.
5. **A scope tag alone asks** (the decision of #860): a row that writes `#tmax` alone answers `y`; a row that writes a tag in another case takes a fresh fixture by word, for the completion offers the tag already written.
6. **A message quoted in the section of a mode of the manual must be printed by the code** (`manual-mode-keys-470`, its row 6): an annotation is no message; its words stand in the manual without `@samp`.
7. **The label of a step of a probe says what ITS keys do** (five presses of Down are the fifth row): the first measure of the head labelled two steps wrong; the record reads the second run.

**Rule:** a text that must hold `$` is replaced by a tool that reads its text from a file; a reader of control bytes stands before every search; a row is read in what it RECEIVED before the code is touched, and what it received is counted from the keys it sent.

## A mutant that keeps every closer is no mutant, and a runner counts it killed (2026-12-26, the tab work-907-tag-prompt, the end of #907)

The walk of 38 mutants printed `every mutant killed (38 of 38)`. Three (`O3`, `C2`, `C4`) were replacements that kept every closing parenthesis of the original text and dropped an opener: the module did not parse, the editor answered `Failed to load required core binding … Unexpected closing parenthesis`, and its 37 red rows counted as a kill (`fail > 0`). Thirty-five kills were real; three proved nothing.

1. **The file WITH its mutant is parsed before a walk.** The check of a list reads each text once in its file; that says nothing of what the replacement does to the parentheses. `--check` parses every mutated `.tlisp` file with the real parser now, and was seen red on the old three before it was trusted.
2. **A kill is read in the log of its run.** One reader of a walk says of each run whether it ended whole (`Ran N tests`, no `timed out after`), whether a binding failed to load, and which rows are red (each a title of the file). A red run that is followed by `Failed to load` is a fault of the mutant, whatever its count.
3. **The exit of a step is read from its own log.** A script that ends with `echo "# exit $?"` answers 0 whatever its command answered: the chain of the tab wrote `sweep exit 0` over a sweep of 71 passed, 1 failed.
4. **A script written in the minute before a lock is taken is read against the API it imports.** `node:child_process` takes the file and its arguments apart where `Bun.spawnSync` takes one array; a take ran nothing and gave the lock back in 34 ms.

**Rule:** before a walk every mutated file parses; after a walk a reader names whole, loaded and red by title; and a line that says a step passed is read from that step's own log.

## A helper of one parameter called with two, a view that re-wraps lines, a flag that nil does not set (2026-12-26, the tab work-931-word-completion, #931)

The word completion outside the buffers of T-Lisp was built in one session. More rows were wrong than the code was, and most of the wrong rows came from four things a reader of the answer would have named at once.

1. **A helper of ONE parameter was called with two.** `ev` took the code alone; every row called it `ev(editor, code)`, the way the file of rows before it does: the editor became the code, and every read answered `null` — the status line, the prefix, the sources. Twenty probes of the interpreter, of closures and of the regex engine followed before one print of the helper's own answer showed it. **When every read of a file answers the same nothing, print what the HELPER answers before anything is read in the interpreter.**
2. **The view of the read tool re-wraps the lines of a file.** Three edits found nothing in a comment whose lines, in the view, began and ended at other words than in the file (`… the generation of / ;; the registry …` in the view; `… of the / ;; registry and …` in the file). A text that spans lines is read from the FILE by a script and given to the edit from a file (`GRADE/931/probes/replace.ts`, `splice.ts`): an edit by whole lines between two marks that stand in one line each.
3. **The shell tool halves the backslashes of a here-document; the file tool writes what it is given.** A pattern of T-Lisp in a file of a module takes FOUR backslashes for one in the pattern (two readers unescape: the tokenizer and the parser), so eight in a string of TypeScript that holds it; one or two give a class without the escape (`[p{L} …]`). The judge is the module itself in an editor (`\p{L}` finds `ö` and `å`) or a file written by the file tool and read back with `rg`.
4. **`nil` is no flag for the case of a match.** In `string-match-spans`, `string-match-unique` and their sisters the third argument is read as "given" when its type is `boolean`: `nil` (the type `nil`) and an argument not given (`undefined`) keep the case, and only `false` — or a comparison that does not hold — folds it. The source of the words was case-sensitive for an hour for that reason, and a row that meant to prove the fold proved nothing: its pattern (`[a-z]+`) matched one case alone. A row of a flag uses an input that BOTH readings match.
5. **`C-/` is a toggle.** A second sub-case of a row that opens the popup again CLOSES the one the sub-case before opened, and the row reads no rows. Every setup of a sub-case hides the popup first (`completion-at-point-hide`), as the rows of the piece before do.
6. **`(buffer-replace-range 0 0 0 99 text)` replaces the FIRST LINE alone when other lines follow it.** The five lines of the fixture stayed under the new text, and the words of the fixture were offered beside the words of the row. The whole text of a buffer is replaced by a range from `(0 0)` to the start of its EMPTY last line (`(- (buffer-line-count) 1)`), the final newline given back in the text.
7. **A walk of T-Lisp over many elements is slow, and slower than linear.** Recursion by `cdr` over 20,000 matches took 811 ms and over 100,000 more than nine seconds; `mapcar` with a closure 186 ms for 25,000 (about 7 microseconds by element). A list is an array to the interpreter: ask what is native before a source of T-Lisp walks a buffer. The builtin was `string-match-unique` (one pass, a few milliseconds for a buffer of 5,000 lines).
8. **`string-match-spans-all` builds its pattern without the Unicode mode**: `\p{L}` is an invalid pattern there, where `string-match-spans` takes it (`gu`). For the lead, to file.
9. **A command in the background that ends in `| tail` prints nothing until it ends.** A run of nine files behind a `tail -12` showed no line for twenty minutes; its log is read while it runs (one line by file), never through a tail.
10. **A script that a launcher GENERATES is read variable by variable before a take is typed** (the second session, 2026-12-26 at 21:35). The launcher of the neighbours wrote its inner script with `$NAME` left to it, where nothing sets that name: `set -u` stopped the run at its first line UNDER the lock. The lock was taken for 82 ms, nothing ran, and the place in the queue was lost (two takes of another tab that had arrived after went ahead). In a heredoc without quotes a name with NO backslash is expanded by the script that writes, and a name WITH one is left to the script written. The first dry run had printed the faulty line; only its syntax was read.
11. **A dry run is read in what it DID, and a second one has a name of its own.** The "fix" put the backslash on the wrong name. The second dry run, under the name of the first, was refused by the launcher's own rule (a log is never written over) before its heredoc, and its exit 0 proved nothing. `GRADE/931/probes/read-inner.sh` cuts the take line out of a launcher, gives the run a name with the clock, and names every variable the inner script uses that nothing sets there: it found the same fault in the launcher of the chain (`$CLONE`) before any take.
12. **A neighbour is a file by what its rows READ, not by a word they name.** The list of the handoff (`rg -l 'completion-at-point|at-point' test/unit`) named 40 files: 15 name the completion itself, 22 name the popup at a point alone or match the word otherwise, and 3 are inventories. The two rows the piece made red were NOT both in it: `tlisp-repl-393` (the count of the callables) was; `vectors-reader-440` (the count of the names the standalone binds) was found by `rg -n '\b172\b|\b1834\b' test`. A piece that adds a name searches the suite for the COUNTS it moves and for the files that read a frozen list of names; twenty files or fewer are not a heavy run (rules/machine.md).
13. **A row that pins a count is moved in every file that holds it, before the first round.** The first session moved `command-docstrings-429` (1836) and `tlisp-reference-469` (173) and not the twin of each; the search of the count is cheaper than a round.
14. **The PROGRAMS of an inner script are read with its variables** (the end of the piece, 2026-12-27 at 03:55). The launcher of the runs alone named `/usr/bin/cat`, which is not on this machine (`cat` is `/bin/cat`): under the lock its first step ran NOTHING (`the files exit 2` after 0 s), while the take itself ended 0 — the exit of its last line. `probes/read-inner.sh` reads every program named by its path now, and was seen to refuse the old text. The exit of a step is read from its own line, never from the exit of the take.
15. **A list cut by a WORD hid two rows** (a correction of 12). The twenty-two files set aside as naming "the popup alone" held `special-forms-428.test.ts`, whose rows count the pages of apropos-documentation and the matches of helpgrep: the piece added a name whose docstring says "the list form", and wrapped a paragraph of the manual. The full suite under the lock is the census that counts: it found them. A row that counts pages, rows of documentation or matches of a word reads every piece that adds a name or moves a line of a manual.
16. **"Alone" means the lock, or a machine under a load of about fifteen.** Under a load of 100 nine files run "alone" were red by OTHER rows than in the suite (the real client of #301: seven there, one in the suite); under a load that fell from 15 to 7 the same eight files were green. A row of time is red by its own bound under a load, whichever the code; it is run again when the machine is calm, and it is never called a fault before that.
17. **A number is counted in its log before it is written.** The record said 21 as on main and eleven rows green alone on the tree of main; the log of the compare said 20 (19 and one alone) and nine green, two not matched. Both were counted again before the commit.

**Rule:** the first print of a red file is the answer of its own helper; a text to find in a file comes from the file; a flag is proved by an input both readings match; a setup hides what the case before opened; a source of T-Lisp never walks what a builtin can read; a script a launcher generates is read variable by variable before a take; a piece that adds a name searches the suite for every count it moves; a launcher's inner script is read in its variables and its programs before a take; "alone" is the lock or a calm machine.

## A change the build engine made, taken on by a tab: what finishing it taught (2026-12-27, the tab work-869-occur-enter, #869)

The engine made the fix of the Enter key of the `*Occur*` list (a binding written under `RET`, a name no press gives; the key now lives in the keymap of the buffer) and its verification stopped on a loaded machine. A tab took the change on as its own. What the tab got wrong or found wrong, measured (`OCCUR869-HANDOFF.md`, the record of SPEC-869):

1. **A built file that came with a change is built again and compared by name before it is committed.** The `.info` of the engine was two builds behind its own manual: one paragraph wrapped in another way, and a tag table that held the positions of main.
2. **The grader judges a criterion marked `(record)` at EVERY round.** C-9 ("at 9: the suite once, the sweep once …") was NOT MET at round 1 because the runs were not made. The runs of the end are made BEFORE the round that is to say 9.
3. **The red witness of a piece covers the rows it amends in the files that were there.** Every witness of the tab copied the NEW file alone into the copy of main; the assertions written inside old rows of three readers were never seen red (`key-names-448` A8 and A12, `description-rules-447` D2 and R6, `manual-mode-keys-470` row 5). They were seen red in the end: the files copied in FROM THE BRANCH, ONE RUN BY FILE, under the lock.
4. **Two ways that prove nothing.** Five files in ONE process, outside the lock, beside the suite of another tab (a load of 146): thirty rows ended by their own bound. And `one-on-tree.ts` on a copy of main: it runs the file OF THE COMMIT there — the rows of main on main, green — and copies nothing in. A tool is read in what it DID before its answer is read.
5. **A take that names `/bin/mktemp` runs NOTHING on macOS** (112 ms under the lock, the place in the queue lost): the same slip as the lesson of #931, a second time. `GRADE/869/read-programs.ts` reads every program an inner script names before a take.
6. **A row that compares a keymap before and after compares WHAT IT HOLDS.** A keymap made again with the same binding passed it. The row that sees it presses a key the user added to the keymap.
7. **A probe of the real client opens its file BEFORE the window attaches, and puts the cursor on line 1, column 1**: `takeKeys` proves that the client takes a key with `l` on the first line; in the empty `*scratch*` nothing moves, and the helper says "never took a key".
8. **A rebase that meets a built Info file builds it at each stop** from the merged manual, under its own name; `git rebase --continue` runs no hook, so the range form of the commit check is run after the rebase.
9. **A harness may end a waiter of a tab when the machine is short of memory.** The chain itself ran on in its own session (it is detached); its logs were read directly, and ONE waiter was armed again at the next step.

**Rule:** a file built by another is built again; a run a criterion names is made before the round that judges it; the rows a piece amends are seen red where they were amended, each file alone under the lock; a tool is read in what it did.

## A real agent, a built asset and a test written to refuse: what landing the extension of pi taught (2026-12-27, the tab `work-888-pi-reports`, #888)

pi reports itself to the editor by a TypeScript extension that `agent-hooks-install` writes beside the extensions of pi (SPEC-888-pi-reports.md): the piece was at 9 at its first round, and landed on main `7700ed9de`. What the day taught, measured in the papers of the tab (`GRADE/888/`, not committed; RECORD-888):

1. **A promise of the COMPILED binary is read by a row that BUILDS the binary.** `tmax-agent-hook-path` read its asset at `/$bunfs/root/hooks/<file>` since the third piece of #811, and an asset is embedded under its BASENAME: in the binary the user ran, `M-x agent-hooks-install` answered `ENOENT`. No row of the sources could see it; the row written at the first round found it in a minute. The rows are in `test/integration/binary-info-332.test.ts` (the built binary, a private trio typed in its environment).
2. **The `bun` of the PATH of a tab is not the bun of the orders** (1.3.9 under `/usr/local/bin` against the 1.4.5 of `~/.bun/bin`): the test of the binary is red at its build under it, on main as on the branch. `/Users/mekael/.bun/bin` goes first on the PATH of a run that builds.
3. **The rule `tmax-*` of `.gitignore` ignores any file named `tmax-…`.** `git add` leaves such a path out, stages the other paths and answers 1: a commit chained after it by `&&` is not made, and the next commit takes the files in. A file of the tree is named for what it is (`hooks/pi-agent-report.ts`), as the script is `hooks/agent-report.sh` and the file installed is `tmax-agent-report.*`. `git show --stat` after every commit.
4. **In bash 3.2, `[ -n "$(…)" ]` with no blank before the bracket is ALWAYS true**: the quotes of an empty answer are lost, and `[ -n ]` asks whether `-n` is not empty. It refused the 35 mutants of a walk, then a take of the lock, each on a clean tree. The lines are read into a name and the name is tested. **And a refusal is tried on what it must LET THROUGH before it is trusted**: both had been read on the side that refuses only.
5. **Bun reads the PATH at the START of a process**: a lookup (`exec-lookup`, `Bun.which`) in a daemon sees no PATH put later on the environment. The rows double the primitive in the editor of the process.
6. **A sentence of a record is read as what it says of the REAL agent.** "The row runs where the HOME of the run is the HOME of the account" (said of the test process) was read by the lead as: pi ran under the HOME of the account. Say which process had which HOME. A real agent is never started under that HOME: every start of pi in the tab was `env -i` with a private HOME and a private `PI_CODING_AGENT_DIR`. What was not read is written `unknown`, never inferred as nothing.
7. **One test of the sweep alone runs under the CONDITIONS of the sweep**: its command (`bun run test:tmax-use <the path of the test>`), no folder of output named, a short private `TMPDIR`. A pattern that is not a path matches nothing and answers `0 passed`; a folder of output named by hand moved the fixtures and made the rows of the datatable show absolute paths where the test expects names.
8. **A sweep keeps two folders of fixed names.** The next sweep refused on them by its own guard, and the step was lost from a chain of two hours. A step that was not made is named in the log of the chain, and the two folders are read and removed by their literal names before a sweep is queued again.
9. **A reader of a walk counts a `SyntaxError` as a fault only when the module did not load.** A row's own `JSON.parse` on an empty stdin is a red of the row: two real kills were read as faults until their logs were read.

**Rule:** a promise of the binary is read in the binary; the bun of the orders builds; a file of the tree is never named `tmax-…`; a refusal is tried both ways; the HOME of a real agent is named in the sentence; a test of the sweep alone runs under the conditions of the sweep.

## Three commands around occur, one undo step and a walk with two survivors: what building keep-lines, flush-lines and how-many taught (2026-12-28, the tab `work-870-keep-lines`, #870)

`keep-lines`, `flush-lines` and `how-many` are three commands of the lines of one buffer, by their names of Emacs (SPEC-870-keep-lines.md): each takes a regular expression, works from the cursor to the end of the buffer or on the region of a selection of the visual state, and makes its edit as ONE step of the history of the buffer. No line of TypeScript changes. What the night taught, measured in the papers of the tab (`GRADE/870/`, not committed; RECORD-870):

1. **An accept function that a module does not export is "Undefined function" at the accept.** The prompt opened, Enter closed it, and the status line said `[TL4001] Undefined function: keep-lines-accept`: `funcall` by a name reaches the exported functions and the builtins, and the minibuffer calls the accept by its name. The three accept functions are exported now (`interactive-spec-accept` always was).
2. **A form given to `execute` is a PROGRAM.** A constant meant to be a call was the name of a function and a string, with no parentheses: the program answered the string (`"occur-history"`) where a list was waited for, and three runs read it as a fault of the history. A reader that answers a value of another type than the one it names is read for what it was given.
3. **In a text of replacement a dollar followed by a backtick is "the text before the match".** One edit of a row by `String.replace(text, replacement)` wrote the head of the file into the middle of a row, and the file did not parse (it was rebuilt: the file was X + S1 + X + S2 + Y). The lesson of #907 said it of perl; it holds for the replacement of JavaScript. A replacement is given by a FUNCTION (`replace(a, () => b)`), always.
4. **A backslash in a value needs FOUR in the text of T-Lisp**, in a form given to `execute` as in a file of a module (`(length "\\\\")` is 1): two readers unescape, as the lesson of #931 says of the files. `\n` and `\"` are one escape. The row with a capital letter that a backslash quotes is what proves the count in a module.
5. **The engine parses `(?m:…)` and not `(?m)`.** So an expression is anchored on each line by wrapping it: `(?m:` + expression + `)`. And `[[:upper:]]` is no class of this engine (the error `unmatched ] or } bracket`); `\p{Lu}` is. An expression that does not parse is matched LITERALLY by `string-match-spans` (the fallback of the completion, SPEC-121): a command that is given a regular expression asks `regexp-test` first, and refuses.
6. **A search that reads the region alone cannot see a match that runs past the end of the region.** The plan reads the tail of the buffer from the first line of the range, keeps the matches that BEGIN in the range, and lets the lines a match lies in beyond the range follow it.
7. **`let` binds at once and `let*` one after the other; `cdr` is a copy and `nth` is not.** A walk of T-Lisp over 5,004 newlines took 190 ms by `cdr` and 31 ms by `nth`; the two native calls that give the newlines and the 2,500 spans of a buffer of 5,000 lines took 7 ms. A long walk goes by `nth` over what a builtin read in one pass.
8. **More rows were wrong than the code was**: eleven of fifty-one at the third run, and each was read in what it RECEIVED — the search had left the cursor on the line of its match; `^a|b$` is `(^a)|(b$)`; `a$` holds on the five lines that end in a, not on the two the row had counted; a block of two columns does not hold the word. Count on the file, by a search, before a number is typed in a row.
9. **The list of the mutants is read before their walk, and each mutant gets the rows that can see it.** M9 (a match where the text ends) had no row: on a buffer that ends with its newline, `^$` matched in the empty last line and the plan counted one that Emacs does not. Found by the list; fixed before the walk. In the walk two mutants SURVIVED because their rows did not tell them from the code: a row whose number is the same in the two readings (M14: one match in the region as from the cursor) proves nothing — the row counts a word the region does not hold; and a mutant whose pattern names rows that cannot see it (M24) survives by the pattern alone.
10. **The compare by name makes its run alone only on a tree at the sha of the BASELINE.** The first compare of the chain said "the run alone was not made" in each of its seventeen lines in under a second: the clone stood at the head of main, and the tool wants `f87d1ea52`. The clone was put at that sha and `main-baseline.ts alone` ran the seventeen in two minutes. A tool is read in what it DID: a compare that ends at once made no run.
11. **The sweep writes into the folder it runs in.** After the sweep the root of the worktree held `test-markdown-full.tex` and `daily/2026-12-28.md` (the playbook of markdown: `tmax-use/playbooks/markdown.yaml`), both at the hour of the sweep. They were read, then removed by their exact names. For the lead: a playbook that writes in the folder of the run.
12. **A script is typed in a file.** Four commands of `bun -e` failed to parse (a template literal inside a template literal; a quote inside a quote) and wrote nothing; the same edit from a file ran at once. And an hour is read from the clock before it is written: a handoff named 00:40, 00:55 and 03:12 where the clock said 00:27, 00:52 and 03:07 — three times in one night, each time from a number typed before `date` was read. The clock is read IN THE COMMAND that writes the hour.
13. **A rule is read again for every KIND of thing it is given.** The grader of round 1 (7/10) found three defects of one class: the columns of a BLOCK (the smallest and the largest) were given to a selection of CHARACTERS, whose column at each end is the one of ITS line; the rule of the CURSOR (keep-lines begins at the next line when the cursor is not at its first column) was given to a REGION, which is searched from its own first character; and "where the text ends is no beginning of a match", true of the empty last line a final newline makes, was given to a buffer whose last line has no newline. Each kind of selection, of range and of buffer has its own row: a row for a kind that does not exist yet is a row the code has not been asked.
14. **A row that reads its witness where nothing can change proves nothing.** The row of Escape read the history of occur when it was empty (`[]` before and after), so an answer left on it could not be seen; the row of an expression that does not parse did the same. And three expectations written for the fix were wrong on the head (the count of the undo is ONE after the undo: the history still holds its step): read what a row RECEIVED before its number is written.
15. **A verifier copied from another tab is read for the worktree it names before a round is started.** The first start of round 1 was void: `verifier-glm.sh` still named `tmax.wt-713` and ended in a second (`cd: No such file or directory`). A pattern of the paths of the other tab over every script of the kit (`rg -n 'wt-|GRADE/' GRADE/<n>/kit`) names them all before the first round.

16. **A row is written on the buffer it MEANS, and its first run is read in what it RECEIVED.** The row of an empty line between the lines was written on a buffer without its final newline (the call had no `+ NL`): the code kept that shape right, and the row stayed red through five probes before the text the editor held was printed. The witness was in the row and green: it compared the buffer with the content the row had typed.
17. **The reader of the kit that says which findings are not closed knows the words of the statuses.** The prompt of round 2 carried an empty table: the statuses of round 1 said "fixed after round 1 (…), to close at round 2", which its pattern does not know. Write the statuses in the words of the kit (`lib.ts`, NOT_CLOSED), or teach it the words; and read the table of the prompt before the grader starts.
**Rule:** an accept function is exported; a reader is read for what it was given; a replacement is a function; a mutant gets the rows that can see it, and a row whose number is the same in two readings proves nothing; a tool is read in what it did; the tree of a run alone is at the sha of the baseline; a rule is read again for every kind of thing it is given; a witness is read where something can change; the clock is read before an hour is written.

## The engine of the rows taken out of the datatable: what the first session of the tab work-863-row-engine taught (SPEC-863, piece 1, 2026-12-27)

The engine of the rows (`src/tlisp/core/commands/rows.tlisp`) was written in one session, and the datatable was set on it. The freeze of the datatable — 3,724 lines of sixteen scenes, written from main before the engine existed — was green at the third commit of the piece. On the way, more rows were wrong than the code was, and most of the wrong came from eight things a reader of the answer would have named at once.

1. **A local named `list` is what `(list …)` calls.** In `rows-open`, `rows-rows` and `rows-marks` a binding or a parameter named `list` (the list of the buffer) made every `(list …)` in its scope call that value: "Cannot call non-function: nil". No binding, no parameter is named `list` where the constructor is called: `held`, `open`, `mine`.
2. **A hand count of closers was wrong six times, and a counter of depth says only that a file is balanced.** A form that closed the module early (`rows-show`), a `let` without a body (a binding of three elements in `markdown-datatable-view`, in `markdown-datatable-marked-tasks`), a closer that a `cut -c` hid. The judges, in this order: a reader of the SHAPE of the forms (`GRADE/863/probes/lint.ts`: a `let` without a body, a binding of three elements, an `if` of four — with the line), the real parser form by form (`forms.ts`), the file cut before each top-level form and closed there (`bisect.ts`: the first cut that does not parse follows the form that holds the fault), then the editor (`loads.test.ts`).
3. **A private function of a module is not reached by its qualified name, by a call or by `funcall`.** The three functions the engine calls by name through the face (`markdown-datatable-redraw`, `-ensure-keymap`, `-forget`) are exported for it: the first run said "Undefined function" at `funcall`.
4. **The width of the text is read AFTER the numbers of the lines are off.** The rows of the first build were drawn at 76 cells where main drew them at 80: the gutter of the numbers was still on when `window-text-width` was read. The buffer of a list shows no number from its opening (`rows-open` turns the minor mode off), and the freeze caught it at its first line.
5. **The freeze is the proof of an extraction, and it is written from main BEFORE the change.** `ROWS863_FREEZE=1` once on main; then never again under the engine. The branch differed in eight lines, all after `q`, each named in the file with the lines the branch holds (the table `INTENDED`): a difference that is not named is a red row. The scenes go through the doors a user has, never through a function inside the module.
6. **A wrapper adds nothing.** The seventeen commands of the keys of the datatable that call the engine now were written with `(interactive)` for all; on main thirteen of them declare none (#947). The count of the commands went from 310 to 339, and `description-rules-447` held eleven descriptions that begin with no act. A command declares what it declared on main: the extraction changes nothing (`GRADE/863/probes/interactive-as-main.ts` reads the declaration on main for each).
7. **A list belongs to a BUFFER, never to a name.** A buffer of a view that a saved workspace brought back had no list in the engine (the identity of the old buffer is dead), and its keys answered in the words of no face ("No row on this line"). The datatable opens the list of that buffer when its state begins, and the engine keeps the word of each face by its mode (`rows-face-words`).
8. **A probe proves its own setup before it asks its question.** A debug form inside a module was not exported and answered "Undefined symbol"; a probe of the drawing ran `markdown-datatable-draw` without the render that reads the scan, and the error it printed (`length requires …` in `markdown-datatable-tasks-of`) was the fault of the probe. Two forms in a heredoc were written with a `\` lost and a `]` dropped; a text with escapes is written by the file tool, never by `bun -e` between quotes.
9. **A reader that counts the callables reads the editor, not a list typed by hand.** `command-docstrings-429` and `tlisp-repl-393` list the names of each piece (`OF_863_P1`, `COMMANDS_OF_863_P1`); the list was read from the editor on the two trees (`GRADE/863/probes/names.test.ts`): 49 callables (43 functions of the engine and 6 names of the datatable) and 16 commands more than main. The readers of the help pages name the rows a piece adds to a page of main and cut them, as the pieces before do.
10. **`string-contains-p` takes its arguments in the order a probe must prove.** `(string-contains-p name "markdown-datatable-")` answered true for one name only: the haystack was the second argument. A filter by a module reads the key `module` of the entry.
11. **The tests of the real client are run by their runner, not by `bun test`.** `bun scripts/run-bounded.ts -- bash bin/tmax-use test ./tmax-use/tests/<name>.tmax-use.ts --reporter term`, with a private `TMPDIR`: `bun test` finds no file there (the names end in `.tmax-use.ts`), and `bun bin/tmax-use` runs a script of bash through Bun.
12. **A row of time under a load is run again when the machine is calm.** `key-names-448` (one row at its own bound of 30 s) and `mode-page-445` (ended by the limit of four minutes) were red under a load of 45 and green an hour before and after; `tlisp-reference-469` ends by the limit on the branch and is red on main in the baseline.

**Rule:** no local is named `list` where `(list …)` is called; a form of T-Lisp is judged by the reader of its shape, the parser, the cut before each form and the editor; a function another module calls by name is exported; a list belongs to a buffer; a wrapper declares what main declares; the freeze of an extraction is written from main before the change and every difference is named; a probe proves its setup first.

## What the grading loop of the row engine taught (SPEC-863, piece 1: three rounds, 7, 8 and 9; the tab work-863-row-engine, 2026-12-27 and 28)

Piece 1 went through three rounds under the lock of the machine, with two takes of the runs of the end and two takes of the runs alone. Each round and each take taught one thing that cost an hour or a queue's place.

1. **A waiter reads a file that the chain must WRITE.** The chain of a round printed its lines to the standard output (the log of the take) and never wrote the `take.log` its waiter read: two waiters slept eight hours and one hour on a file that was not there, and the lead woke the tab. A chain appends each of its lines to the file its waiter reads, and the pair is proven once on a round that refuses (`take.log` must hold the refusal).
2. **A script of a chain is read for its paths and its programs BEFORE a take is queued.** `suite-in.ts` imported `../../scripts/main-baseline.ts`, a path that resolves to nothing from its folder; `bun build --no-bundle` answered 0 for it; under the lock the suite did not run and the compare by name had no log to read (the place in the queue lost: 21 minutes). `GRADE/863/loop/check-chain.ts` resolves every relative import of every script, names every program of the scripts of sh, and parses each, before a take. A take that names a program by a path that is not there runs nothing (the lesson of #931, a third time).
3. **A clone "of origin/main" is fetched by the take that uses it.** The clone of the chain was made during the second take and never fetched again: at the fourth take origin/main was 31 commits ahead. It was still a tree of main that held the base of the branch, so the rule held by its letter; the record said "origin/main `4b116f07a`" as if it were the head (a finding of round 1-3).
4. **A reader of the table of findings does not match a word as a substring.** `notClosed` matched `open` inside "the open is gone": the prompt of round 1-2 carried 3 rows of 17. A row is carried while its Status does not begin with `closed`; the reader counts the rows it carries, and the tab reads the count before the prompt is queued.
5. **A double quote inside a docstring carries its backslash.** The docstring of `rows-open` was written with `"narrow"` bare: the string ended at the quote and `narrow` became code; every row of the editor was red (`Undefined symbol: narrow`). The file holds `\"narrow\"`; a reader of the docstring takes the backslash out.
6. **A number in the Evidence is read from its log by the script that writes the line.** The suite line of the record names 24 rows as on main, 21 new and 8 gone: every name copied by a script from `e3-compare.log`. Three numbers typed by hand in the same hour were wrong (8, undefined, 21 in one line; 13 for 18 in another) and each was corrected in a commit of its own.
7. **A list of names by file is not "by name".** M-10 said "`markdown-datatable-851` 45 and 4": C-10 asks that each row be seen red by name. The runner that runs files on a tree of main keeps the titles of the rows that fail in `<log>.red` beside each log (`on-tree.ts`), and the measure of the record names them.
8. **A row written after a fix is seen red on the tree of main like the first.** The seven rows of the fixes of round 1-1 and the two amended counts were not: a finding MAJOR of round 1-2 (C-8, C-10). The witness of a round is made for the files the round wrote or amended, before the next round is queued.
9. **The tests of the real client are run by their runner, on each tree.** `bun bin/tmax-use` runs a script of bash through Bun; `bun test <file>.tmax-use.ts` finds no file. The way: `bash bin/tmax-use test ./tmax-use/tests/<name>.tmax-use.ts --reporter term`, with a private `TMPDIR`, in the tree that is to answer; the log names its tree and its head on its first lines (a finding of round 1-2: a log began with `FAIL` and named its tree by its path alone).
10. **An Info file is built under its own name in a folder of its own.** The header of an Info file names its file: a build to `/tmp/x.info` differs from `docs/tmax/tmax.info` at its tenth byte. `makeinfo --no-split tmax.texinfo -o <folder>/tmax.info`, then `cmp`. And `mktemp` wants its X's at the end of the name: `/tmp/x-XXXXXX.info` makes a file of that literal name.
11. **A sweep runs under the one take of the chain and takes no lock of its own.** The clause of the criterion said "no sweep runs inside a take" and the sweep of every take ran inside one: the words of a criterion say what the runs hold (a finding of round 1-3). The lesson of #914 is a sweep that TAKES the lock inside a take.
12. **A mutation that survives is a row that is missing.** M10 (a list belongs to a name again) survived the first walk: no row opened a buffer that took the name of a killed view. On main the keys of such a buffer jumped by the rows of the killed view. The row was written, the door of the datatable was corrected (`56fa256ae`), and the mutant was killed by that row (proven on it alone before the second walk).

**Rule:** a chain writes the file its waiter reads; a chain is read for its paths and its programs before a take; a clone of main is fetched by the take that uses it; a number of the Evidence comes from its log by a script; a witness is made for every row a round writes; a test of the real client runs by its runner in the tree that answers; a surviving mutant is a row that is missing.

## A line cut at the width of a terminal makes a band of the temp folder; a private trio of the kit hid it (#889, the tab `work-889-agent-list-row`, 2026-12-28)

One row of the real client of the list of the agents (`test/unit/agent-list-811c.test.ts`, "C-4, C-5, C-6 through
the real client") ran green from a disposable copy and red in the worktree, five times and four, at a load of 11 too.
For four days it was read as a difference between two trees. It was the length of the temp folder: the row types a
command by its ABSOLUTE path in a terminal of 80 cells, and asks for `bin/claude 60` on one row of the screen. Under
39 bytes of TMPDIR the words are whole on the first row; from 40 to 51 the cut of the terminal falls inside them; from
52 they are whole on the second row. The copy ran under a private trio of 58 bytes; the worktree under the temp folder
of the account, 48. The papers are in `GRADE/889/` of the tab (RECORD-889, M-1 to M-13).

1. **"Words on ONE row of a screen" depends on where the WIDTH cuts the line, and a width makes a BAND, not a
   threshold.** A terminal is 80 x 24 until a size is given (`src/core/terminal-manager.ts`): one started by an
   evaluation before a client is attached has that width while the client has another. A long line is cut at a
   column; the words asked for are whole on the first row under one length, cut inside in a band, and whole on the
   next row above it. Both boundaries are measured (here 39 and 52), never one.
2. **A copy against a worktree is not the variable until the ENVIRONMENT of the two runs is read.** The kit gives a
   file it runs a private trio made under the TMPDIR of the tab (`<TMPDIR>/mb-<six>`), and a plain `bun test` the
   environment of the account: the trio was 58 bytes and the account 48, on the two sides of the band. One runner
   prints, for every run, the head and the folder of the tree, the TMPDIR and its bytes, the HOME and the load
   (`GRADE/889/row.ts`); a table of its logs is made by a script, never typed (`evidence.ts`).
3. **A number is measured BEFORE it is written in a row.** "69 bytes" was computed from the cells and written in the
   comment of the row; the runs at 68 and 69 were green, and the measure said 80. The arithmetic had left out where
   the cut falls against what the row asks (the path, not the whole row). In the same tab, an hour later, a comment
   of the row said "23 cells" for a command of 13: a count of cells is made by the machine on the string itself
   (`"bin/claude 60".length`), never in the head, before it is written.
4. **The verdict of a run is read from the counts of bun and the exit of the runner**, never from a line that Bun
   prints for a failing row alone: the runner of the first hour read its `END` line from that line and wrote RED
   beside `1 pass`, `0 fail`, exit 0, in three logs (b, d and f). The logs stay; the record corrects them.
5. **One row can have two causes: the error of every red is read before one cause is named for all.** The same row
   is red in the FULL suite under 58 bytes (outside the band) by a time-out of the helper of the real client
   (`takeKeys`, or the popup after the space bar): another cause, not understood, named in the record and out of
   that piece (Q-5 of SPEC-889).
6. **The lesson was already in this file and was skipped again**: "An expectation that depends on the length of the
   temp folder is red in the suite and green alone: a path cut at the edge of the screen" (2026-12-25, the lessons
   of #811 piece 4) and "Green from a short private folder is not green in the suite" (#506 round 7). A row of the
   real client that reads words on a screen runs once more under the temp folder of the ACCOUNT before it is called
   green: it is 48 bytes on this machine, inside this band.

**Rule:** a row that reads words on one row of a screen is run under at least three lengths of temp folder (short,
the account's, the suite's) before it is called green; when a row is green in one place and red in another, the
environment of both runs is printed and compared before the tree is blamed; and a number in a row is measured first.

## The cache of M-x did not see a command typed at the prompt: what the tab work-872-mx-session-command taught (SPEC-872, #872, 2026-12-28)

The candidates of `M-x` were cached under the generation of the registry alone (BUG-78). A command defined by an
evaluation of the session — typed at the prompt of the REPL, run by `eval-buffer`, by the init file — was among
the interactive callables and was not among the candidates: the prompt answered `No match` for its whole name,
until a module happened to load. The cache is keyed on the names of the session too, as the table of the
completion at point is since #839 piece 3, and each name of the session says whether it is a command.

1. **A cache is keyed on every fact its candidates are built from, and the list of those facts is read from what the builder READS, field by field, before a key is chosen.** The candidates of `M-x` are built from the table of the callables; that table changes when a module loads and when an evaluation binds a name at the top level. The key named the first alone. ADR-0212 wrote what that left open and called it acceptable; the person at the prompt did not find it so. **The list this tab wrote was still short by one**: each entry carries the keys bound to the command (shown by the list), `key-bind` at the prompt changes them and neither fact of the new key moves — found by the grader of round 1, not by the tab, and named under "Out of this piece" of the spec with its measure. A list of facts made from the changes one MET is a list of two; made from the fields of a candidate, it counts the keys too.
2. **A key read from one kind of change is blind to the others, and blind in silence.** Nothing failed: a command that was in the table answered `No match`. A cache asks at each warm read "can the thing I kept have changed since?" by every cause there is, never by the cause that was met when the cache was written.
3. **The order of the keys decides what a row proves.** Opening the REPL loads its modules, and a module load built the cache again: the first row through the real client (the file, `M-x`, THEN the REPL) was green on the code before the fix and proved nothing. The row kept opens the REPL first, then `M-x`, then types the command, then `M-x` again — and proves that the generation is the same at its two opens. A row of a cache proves that nothing ELSE moved between its two reads (the lesson of #839 piece 3, M-8, met again).
4. **The key of one reader is not always enough for another.** The completion at point is keyed on the names of the session with their docstrings: enough for names. `M-x` asks in addition which names are commands, and `(defun zz () 1)` followed by `(defun zz () (interactive) 1)` changes no key the completion reads. A key shared by two readers is asked, for each reader, whether it holds all that reader's candidates depend on; here one key more in the entry (`interactive`) made it exact for both.
5. **A limitation that is pinned is a reader that goes red when the limitation is removed.** Two rows held the old behaviour and said so in their words: one asserted that the prompt keeps the line of the cache "until a module is registered" (`command-docstrings-429`), one held a phrase for the old docstring alone (`description-rules-447`, `R3_SPEAKS_OF`). The search for the readers of a name found the three files that call the function; the two that pinned its LIMIT were found by running the neighbours. A piece that removes a limitation runs the files around it, and reads each red against its own words before it is called a fault of the piece.
6. **A reader outside `src/` reaches into a module by the name of a private variable.** `bench/completion-helpers.ts` reads `command-completion-cache-gen` and sets it to `-1`, and three files of `bench/` go through it. The generation the cache was built at kept its variable, and the names of the session took one of their own. Before a variable of a module is renamed or replaced, the WHOLE tree is searched for its name, `bench/`, `scripts/` and `adws/` included.
7. **The forms of the dialect are read from the editor, not from the memory of another Lisp.** `defconst`, `defcustom`, `defparameter`, `defalias`, `fset`, `set`, `fmakunbound` and `makunbound` are not in it: a probe evaluated fourteen forms at the prompt and printed what each bound. The row of "a command removed" became the two cases that exist, and a way to unbind a name is a point for the lead.
8. **A count of the verdicts is read from the summary line of bun.** Under some environments bun prints no line for a row that passes: a script that counted the lines `(pass)` said "0 pass" where the summary said "4 pass". The reasons of the red rows are read from their lines of error, by a script; the counts from the summary.
9. **Slips of the tab, each caught by a run and none by an eye:** a helper of one parameter called with two (the editor was read as the code, and every line of the probe answered `null`: the lesson of #931, met again); a parenthesis one too few, then one too many, in a probe; a one-line patch whose quoting failed and changed nothing, and the edit made after it doubled the work of the one that had run. An edit is a tool that matches the whole text; a probe is typechecked like a row, or its first line proves that it reached the editor.

**Rule:** a cache is keyed on every fact its candidates are built from, and the list of those facts is written
before the key; a row of a cache proves that nothing else moved between its two reads; a piece that removes a
limitation runs the files around it; the whole tree is searched for the name of a private variable before it is
renamed; the forms of the dialect are read from the editor; a count comes from the summary line or from a script.

## What the third face of the row engine taught (SPEC-863, piece 3: the search results of the project; the tab work-863-row-engine, 2026-12-28 and 29)

Piece 3 made the buffer `*Search Results*` of the project search a face of the row engine. Its first round answered 7: one finding was a test the piece had never looked at, and six were small. Each lesson below cost an hour, a queue's place or a round.

1. **A reader of a list stands outside the tree of the unit tests.** The piece amended the two files under `test/unit` that read a line of `*Search Results*` and missed `tmax-use/tests/multi-step.tmax-use.ts` (the row of #499), which the sweep runs: it was red on the head, and no suite or sweep had run with the piece in the tree when the grader read it (F-38). **Rule:** before a buffer changes its text, search EVERY tree of test for the name of the buffer (`rg -l '<the name of the buffer>' test tmax-use/tests`), amend each reader with its reason, and see each red before its amendment where it is red.
2. **The first round of a piece can run before the runs of the end; the round that can reach the bar cannot.** The lighter set of the lead stands in place of a whole suite only for what main changed AFTER a suite that held the piece. A piece no suite has ever held needs the whole chain: the walk, the suite with the piece in the tree, the sweep, the compare by name with the baseline, then each name new by name alone on the branch and on a tree of main. **Rule:** before the round that can reach the bar, the record holds a suite that ran with the piece in the tree; a reader of C-38 looks for that line first.
3. **A mutant that stands may change nothing the code can reach.** Two mutants of the face stood in a walk: one changed a binding that was never read, the other a branch the search could never reach (its walk answers no file outside the root it was given). No row could see either. **Rule:** when a mutant survives, ask first whether ANY input tells it from the code. If none can, the code holds a dead binding or an unreachable branch: take it out (the docstring says why the case cannot come), replace the mutant by one that has a row, and write what happened in the record. A row written for the mutant alone proves nothing.
4. **A built Info file names its file of output in every node.** A script that built `tmax.texinfo` as `rows863-info-of-p3.info` and compared it with the `tmax.info` of the tree refused a manual that was its build: every node says `File: <the name of the output>`. **Rule:** a build compared with a built file is made under that file's own name, in a folder of its own; the comparison is by bytes.
5. **The lines of a log are found by their words, never by their place.** A script read the second and the third line of the log of a walk as its counts; the log had a line more, and the record said `NaN` twice. **Rule:** a line of a log is read by a sentence it holds (`^(\d+) mutants to walk`), and a script that makes a paper refuses to write `NaN`, `undefined` or an empty list.
6. **"The head as the first rebase left it" is read in the ref kept before the NEXT rebase.** After a second rebase, the parent of a commit on the chain of today is the head as the second rebase left it; the script took it for the first (a manual of 357408 bytes where 357055 were meant). **Rule:** keep a ref before every rebase (`refs/<tag>/pre-rebase-<n>`), and read the head a rebase left in the ref before the one after it; delete the refs at the clean.
7. **The log of a suite is interlaced: the file of a failure is not the last file the log names before it.** Bun runs the files of a suite in parallel. The tool that made the list of the files to run alone took that last name for the file of the failure, and printed `#301 the real TUI client` under `command-docstrings-429`. **Rule:** the file of a failure is found by the WORDS of its name in the files of test themselves (the describe and the leaf must stand in one file; a leaf built by a template is found by its describe alone, which must stand in one file); a tool that guesses from the place of lines is not used for a list that the rule of the landing reads.
8. **A command that hands a kept value to a primitive asks whether it has one.** `M-x search-results` with no pattern kept handed the empty pattern to the search, and `includes("")` holds for every line: the whole project was listed, under `N matches for ""`. **Rule:** a value kept from an earlier call is read behind a question (is there one?); with none, the command asks for it or says it has none. A row presses each command of a face at a bare start.
9. **A list is a list of the engine, never a name.** The face asked whether the buffer current carried the name of its list. Into a buffer that only took the name of a list killed by another way than `q`, `g` searched and made the list there. **Rule:** a face asks the engine (`rows-list`: the buffer by its identity), never `string=` on a name.
10. **A waiter is stopped by the harness under a pressure of memory, and says so.** Twice in one night the harness stopped the waiter of a take (the machine had about a fifth of its memory free): the take itself ran on, detached. **Rule:** after such a stop the waiter is not started again on your own; report what was stopped, take one-time looks (no loop, no sleep), and let the lead be the waiter: the lead reads the log of the take at each pass and sends one line.
11. **A script is patched by the tool of edition, never by another script full of quotes.** A script meant to replace texts in another interpolated what it was to write, and stopped on a text it could not find (it wrote nothing). **Rule:** a text is replaced once by the tool of edition; a script that writes code through template literals is the wrong tool.
12. **The same path asked of the system again by record costs a drawing.** The face asked `file-canonical-path` four times by record at a drawing (the relative path twice, each with the root and the path) and once by match in the finder, where many records share one file. **Rule:** what is the same for a file or for a drawing is asked once (the root once by drawing, the file once by its matches, which the search answers together); a reader of the code holds the count of the name.
13. **`buffer-set-read-only` acts on the buffer current.** A row that made a writable buffer under a name called it before the switch, and `buffer-insert` answered `BufferError/ReadOnly`. **Rule:** in a `progn`, the buffer is current before what acts on it.
14. **A name red alone on the branch and green alone on a tree of main is read again, and its mechanism is shown, before it is called a flake.** One file of fourteen was red alone on the branch (three runs of seven) and green alone on the tree of main (seven of seven): the piece touches nothing of it. Counts alone would have left it undecided (all three reds on one side of seven and seven is a chance of one in five). A probe that repeated the row's steps showed the mechanism: the row searches the log for the text `c1`, a row renders `sha  (refs)  subject`, and a SHA is hexadecimal — when the SHA of a NEWER commit holds `c1` the search lands on that row; in 80 logs the search was wrong five times, and each time for that reason. **Rule:** a row is never searched for by a text a SHA, a path or a number can hold (the subject is matched at the END of the row); and a file that is red on one tree alone is not called a flake of the tree by its counts: the mechanism is shown by a probe, and the Evidence names the runs again and the probe.
15. **The take of the runs alone prints its output into its take log; the two trees stand in it one after the other.** A reader that took the first line `the tree:` for both trees named the worktree as the tree of main. **Rule:** a reader of a take log finds the half of a tree after ITS line `the tree:`, and the head and the folder of each tree are printed by the tool inside the log (the rule of the tab of #862: a tool that runs on a tree proves it).
