# RECORD-811 — the record of the run of the hook: the agents report themselves (#811, piece 3)

The history of the rounds of `SPEC-811-the-agent-hooks.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round. Rule: `rules/specs.md`.

## Findings

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|

## Measured before round 1

Every measure was made on the branch `issue-811-d` (from main `7e3f8379`) by the rows of the piece and by two probes of
the kit (`GRADE/811d/probe-verb.sh`, `logs/red-*.log`, `logs/build-*.log`); a number below is read from the log named
beside it. The clock is local.

- **M-1 — the integrations of herdr on this machine** (2026-12-23 at about 17:40; `herdr integration status`): claude
  v11 (`~/.claude/hooks/herdr-agent-state.sh`), codex v10 (`~/.codex/herdr-agent-state.sh`), pi v9
  (`~/.pi/agent/extensions/herdr-agent-state.ts`). The handoff of piece 2 said claude v7 < v11 and codex v6 < v10:
  they are CURRENT now. The hook of herdr is POSIX sh; its guards are `HERDR_ENV=1`, `HERDR_SOCKET_PATH`,
  `HERDR_PANE_ID` and `python3`; it reads `SessionStart` alone and ignores a subagent. It is wired for claude in
  `~/.claude/settings.json` and for codex in `~/.codex/hooks.json` — both files have the same shape
  (`hooks.<Event>[].hooks[].{command,type,timeout}`), the shape the installer appends to.
- **M-2 — the seam of the environment of a terminal**: `src/core/pty.ts` takes `env` (`opts.env` over `process.env`)
  and `TerminalManager.createTerminal` gave none; the shell of a terminal inherited the environment of the daemon.
- **M-3 — the seam of the listener**: a handler of the daemon reaches the editor through a service of one instance
  by process (`confirmationService`, `src/editor/api/confirmation-service.ts`), and the T-Lisp primitives read the
  same instance. A new method needs six places: `RpcMethodMap`, `HANDLES`, a param guard, a sync policy, a handler
  module and the table of `TmaxServer.rpcHandlers()` — the typecheck names each one that is missing (measured: four
  errors at the first typecheck of the build, `src/server/rpc/router.ts` twice).
- **M-4 — the guard of the calls of a daemon** (`src/cli/daemon-call-guard.ts`): a call whose `TMAX_SOCKET` is the
  default socket, or its HOME the home of the account, is refused unless it carries `--not-private`. A hook that
  runs in a terminal of the editor of the USER inherits exactly those: the hook of tmax calls the client with
  `--not-private`, the flag's own meaning ("you are a person and mean your own editor").
- **M-5 — JSON in T-Lisp**: `json-read-from-string` decodes an object to an ALIST of `("key" value)` pairs and
  `json-encode` encodes an alist whose every element is such a pair back to an object. The installer stays in that
  shape. There is no `getenv`; the file primitives expand a leading `~` against the HOME of the editor
  (`expandHomePath`, `src/core/file-text.ts`).
- **M-6 — the delivery through a REAL daemon, in another process** (`GRADE/811d/probe-verb.sh`, 2026-12-23 at 17:50):
  a private daemon, one terminal, the hook script run with the terminal's environment and a SessionStart on stdin:
  exit 0, nothing on either stream, and `(agent-reports)` answers the report with `age` 60 ms. The first run of the
  probe ended 126 (the script had no executable bit in a fresh tree: `Permission denied`); the bit is on the file now.
- **M-7 — a synchronous spawn against the daemon of the test's own process deadlocks** (`logs/red-stage2d.log`): the
  daemon of a row lives in the process of the test; `Bun.spawnSync` of the hook client blocks the loop of that
  process, the request of the client is never answered, and it dies with the timeout of the client (76.8 s for the
  row of C-2, 46.5 s for C-4) while the daemon says `write EPIPE`. The rows spawn the hook ASYNC. The same class
  hid a fault of the rows: `RemoteEditor` has no `stop`; it has `abort`, and a helper that holds one has the method
  it names.
- **M-8 — a stamp in the future is clamped** (`logs/build-1.log`): `agent-reports` answers `age` as
  `max(0, now - received-at)`; a report delivered with a `received-at` in the future reads age 0 and stands as the
  newest signal for ever — the row that dated its deliveries 1 and 2 s ahead saw `done` survive the new output. The
  rows date nothing: the real clock orders a feed, a delivery and a feed.
- **M-9 — the store keeps ONE report by terminal** (the newest: `logs/red-stage3-pre.log`): two deliveries for one
  terminal answer a list of length 1. The row of C-2 read the EVENT of that one report.
- **M-10 — the contract of the engine grows by one key**: an agent answers `session` beside the eight keys of piece
  2. Three rows of the two files before pin the keys or the folder: `agent-list-811c` (C-8, its title and its list),
  `agent-state-manifest-811b` (C-5, C-6, its list) and its row of the translator (C-3: `hooks.tlisp` is CODE in the
  folder of the manifests, as `list.tlisp` is). All three red by name (`logs/neighbours-1.log`), green after their
  one line each.
- **M-11 — the inventories** (`logs/inventories-1.log`): three callables enter — `agent-hooks-install` (a command of
  T-Lisp), `agent-reports` and `tmax-agent-hook-path` (primitives). Red by name before their line: the frozen list of
  the API (500 → 502), the two rows of `command-docstrings-429` (the list `ALL`, 1750 → 1753; the commands 285 → 286),
  the count of `tlisp-repl-393` (1750 → 1753) and the row of the docstrings of the thirteen names of the REPL.
- **M-12 — a row of the real client that is red by chance** (`logs/neighbours-811c.log`, `logs/neighbours-811c-2.log`,
  `logs/red-811c-on-main.log`): the row "C-4, C-5, C-6 through the real client" of `agent-list-811c` was red twice on
  the branch (the command typed in the shell echoed twice and the line wrapped at another cell: the screen held
  `…/bin/claude 6` and `0` on two rows, where the row asks for `bin/claude 60` on one) and green once on a disposable
  copy of main `7e3f8379` (21 pass, 0 fail). Two runs are not a measure: the row is counted again under the chain.

## The build (2026-12-23, 17:25 to 18:25)

- **RED first, by stages** — the rows were written before the code and seen red on the code of the day, stage by stage
  (`GRADE/811d/logs/`): `red-stage1.log`, the file fails on the module that is not there (1 error); `red-stage2.log`,
  3 pass 7 fail (the env of a terminal, the service and the store answer; the engine, the installer and the script
  rows are red); `red-stage3-pre2.log`, 6 pass 4 fail (the script delivers through the daemon and the session
  survives a restart; the merge and the installer stay red); `build-1.log`, 8 pass 2 fail; `build-2.log`, 10 pass.
- **The facts layer** (`80f0942f`): `src/editor/api/agent-reports.ts` (the service: the newest report by terminal, the
  payload read for its session id and its event, the store at `~/.config/tmax/agent-reports.json`, written atomically);
  the method `agent-report` (its types, its guard, the policy `readonly`, `src/server/rpc/handlers/agents.ts`, the
  table of the server); `TmaxServer` names its socket to the service and reads the store at its construction;
  `TerminalManager` takes `hookEnv` and gives every terminal's shell `TMAX_AGENT_SOCKET` and `TMAX_AGENT_TERMINAL`;
  `tmaxclient --agent-report --agent --terminal`; `hooks/agent-report.sh` (one script, the agent as its argument,
  embedded by `build:tmax`, extracted by `tmax-agent-hook-path` in compiled mode); `agent-reports`, the primitive.
- **The logic layer**: `src/tlisp/core/agents/hooks.tlisp` (the module `editor/agents/hooks`: `agent-hooks-install`,
  the five helpers that walk the alists unexported) and the merge in `agent-fact-of` (`state.tlisp`): the report
  wins while its age is less than the `output-ago` of its terminal, the session is on the fact, and a report that
  maps no state changes none. The module is required beside the list (`bindings/normal.tlisp`).
- **Two faults of the build, caught by the rows**: `log-message` takes a level and a text (the installer gave one
  text: `logs/build-1.log`); and the example of the reference named `basename`, which is not a primitive of the tree
  — replaced by `string-suffix-p`, whose arguments were read in `src/tlisp/stdlib.ts:640`.
- **A slip of the build, repaired before any commit**: an edit of the entry of `agent-of-terminal` in the reference
  wrote a damaged paragraph over two sound lines ("output-The age", "the list of the part of agents", `@void{nil}`).
  It was read in `git diff` a minute later and replaced by the text the entry has now; the diff of the file was read
  line by line after the repair. Nothing of it was committed. **Lesson:** an `old_string` of two lines is never
  replaced by a paragraph written from memory: read the lines, replace them by what they said plus the one sentence.
- **The built manuals**: `make info` in `docs/tmax` rebuilt `tmax.info` and `tlisp.info` from the sources (the build
  refused an `@pxref` to a `@deffn`, which makes no node: the entry names the function in `@code`, as the reference
  does).

## The neighbours

- **Read ALONE, one file at a time, after the lines and the fixes, when the suite of the other tab had ended**
  (2026-12-23, 18:43 to 19:00; the load 81 falling to 11; no `timed out` in any of these logs):
  - `logs/build-3-fixed-installer.log` — the file of the piece: **11 pass, 0 fail** (the load 101);
  - `logs/neighbour-429.log` — `command-docstrings-429`: **23 pass, 0 fail**;
  - `logs/neighbour-393.log` — `tlisp-repl-393`: **25 pass, 0 fail**;
  - `logs/neighbour-registry.log` — `editor-api-registry` and `chore44-baseline-inventory`: **19 pass, 0 fail**;
  - `logs/neighbour-811b-2.log` — `agent-state-manifest-811b`: **36 pass, 0 fail** (169 s);
  - `logs/neighbour-811c-3.log` and `logs/neighbour-811c-4.log` — `agent-list-811c`: 20 pass, 1 fail, the row of
    M-17 (red in the worktree; green from a copy of the same head).
- **NOT read yet** (the neighbours the spec's census names and these runs do not cover): the readers of the seams —
  ten, by name: `architecture-boundaries`, `test-suite-contracts`, `daemon-call-guard`,
  `daemon-call-guard-live`, `daemon-call-guard-scripts`, `daemon-call-guard-505`, `-505-doors`, `-505-live`,
  `server-rpc-router` (a new method is in its tables), `server-frame-sync` (the sync calls of a method by its
  policy: `agent-report` is declared `readonly`) — and `description-rules-447` (its name matches no word of the
  pattern of the whole-tree readers, so it ran in neither batch). They run before round 1.
- **Correction of the line above** (19:26 to 19:42): those eleven WERE read, each alone (`logs/seam-readers.log`),
  and what they found is M-19 and M-20; after the fixes, of the eleven, ten are green with their own log
  (`logs/seam-readers-3.log`, `logs/seam-readers-4.log`) and one — `daemon-call-guard-505-live` — is red by the load
  of the moment and is to be read again (M-21). The whole-tree readers: 36 of 38 green, one as red on main
  (`helpful-rich-help`), and `tlisp-reference-469` green alone (M-18).
- **The files that read the WHOLE TREE, each ALONE** (`one.ts`, found by name:
  `ls test/unit | grep -E 'page|help|apropos|describe|info|manual|reference|standalone|inventory|docstring|registry'`
  — 43 files; the load 7 to 24):
  - the first nineteen (`logs/tree-readers-1.log`): **18 of 19 exit 0** — apropos, apropos-command, describe-function,
    describe-help-rendering, describe-key, docstring-reader-448, function-page-once-rfc054, help-capture-446,
    help-faces-446, help-mode, help-page-faces, help-page-languages, help-prefix-cheatsheet, help-quit, help-scroll-449,
    help-search-451, **help-text-424**, help-wrap-449. The nineteenth, `helpful-rich-help`, is 9 pass 1 fail: the row
    "help-source-location is nil for a TS primitive" asks `cursor-move` and gets `found`. **The same file on a
    DISPOSABLE COPY of main `7e3f8379` is 9 pass 1 fail, the same row** (`logs/rich-help-on-main.log`): as red on
    main as here, not of this piece.
  - the other nineteen (`logs/tree-readers-2.log`): **17 of 19 exit 0** — helpgrep, info-keyboard, info-nodes-428,
    info-reader, info-round2, macro-page-428, man-help-defects, man-page-viewer, manual-keys-470, manual-mode-keys-470,
    mx-nested-describe-status, server-test-helpers, terminal-view-manuals-681, tlisp-reference-473,
    tlisp-standalone-module-loader, tlisp-standalone-profile, variable-page-425. The two that did not:
    - `mode-page-445`: 38 pass 1 fail — `this test timed out after 5000ms` (its row C6, a link on the page of a
      mode), with eighteen files running around it. **Alone once more: 39 pass, 0 fail, 0 timeouts, 67 s**
      (`logs/tree-readers-445.log`) — the row is of links in brackets on a page, which this piece does not touch;
    - `tlisp-reference-469`: **exit 124 at the limit of 600 s** of the batch — every row that ran was `(pass)` and the
      runner ended it for time; it did NOT fail and it did NOT finish. It runs alone under a limit of 25 minutes
      (the record of piece 2: fourteen minutes alone); its answer is written below when it ends.
  - `description-rules-447` is not among the 43 by that pattern: it ran with neither batch. It runs before round 1.
- `logs/neighbours-1.log`: the two files of the pieces 1b and 2 against the head of the facts layer — 4 red by name,
  the three of M-10 and the row of chance of M-12.
- `logs/inventories-1.log`: the four readers of the inventories — 5 red by name, those of M-11.
- `logs/inventories-2.log`: the piece and the four readers after their lines, run at 18:17 to 18:23 (5 m 41 s) while
  the full unit suite of another tab held the lock: the load was 250 at 18:21 and 346 at 18:23, and seven of the
  eight workers of `bun test` on the machine ran in `tmax.wt-851` (read by the folder of work of each). 54 pass,
  23 fail: **22 of the 23 are `timed out after 5000ms`** and are red by the load; they are not read as failures of
  the piece and they are not read as green either — they run again under the chain.
- **The ONE failure that is an assertion** (`logs/inventories-2.log`, the row S-3 of `command-docstrings-429`):
  `agent-hooks-install` was in the callables and NOT in the commands of M-x — a `defun` is a command only when its
  body begins with `(interactive)`, which the installer lacked (its docstring said "an M-x command"; the code did
  not make it one). Fixed: `(interactive)` is the first form of its body.
- **The first word of its docstring** (`logs/probe-command.log`, measured in an editor at 18:28): "Install" is NOT
  an act of the list of `description-rules-447` (D5 R1), which would have been red at the first round. The sentence
  begins with "Write", which is; the probe read the commands of M-x: 286, the command among them, its first word an
  act. **A count in a title is read from the editor, never added by eye** (the 286 was typed before it was read).

- **M-13 — what Codex 0.178.0 offers** (2026-12-23 at 18:35; `codex --version`, `~/.codex/config.toml`,
  `~/.codex/hooks.json`, `codex --help`): its hooks are on (`[features] hooks = true`); the events its own state
  names are `session_start`, `stop`, `pre_tool_use`, `post_tool_use`, `user_prompt_submit`; `~/.codex/hooks.json`
  has the shape of the file of Claude Code and names its events in CamelCase (`SessionStart`, `Stop`); `codex
  --help` knows `--dangerously-bypass-hook-trust` ("Run enabled hooks without requiring persisted hook trust").
  So Q-2 is answered for the WIRING: `SessionStart` and `Stop`, one mechanism for both agents; `notify` is not
  used. NOT measured: the keys of the stdin of a Codex hook and a real `Stop` of a turn (C-7).
- **M-14 — Codex keeps a trust by hook** (`[hooks.state."codex@openai-codex:hooks/hooks.json:stop:0:0"]` with a
  `trusted_hash`; two files under `~/.codex/.hook-trust/`): the hash is NOT the hash of the script file (read:
  `sha256:abbda9c5…` in the trust against `c34709ef…` for `~/.codex/herdr-agent-state.sh`), so what it covers is
  not known from these files — most likely the command text. Either way the design that is safe under both
  readings is the same: **the installer writes nothing when there is nothing to add.** The build of 18:10 did not
  hold it: it rewrote the script on every install and re-serialised the whole config file each time (`json-encode`
  of everything: a second install changed the layout of the file of the user). Fixed before the first round; the
  row that sees it is `C-5` (the second row: the file of the USER, in the layout of the user, byte for byte).
- **M-15 — the red of that fix is NOT seen yet** (`logs/red-c5-old-installer.log`, 18:33): the installer of the
  commit `438829e9` was put back from the commit (the fixed file kept at `GRADE/811d/hooks.fixed.tlisp`) and the
  two rows of C-5 were run against it: 0 pass, 2 fail — but each says `a beforeEach/afterEach hook timed out`: the
  editor of the row is built in a `beforeEach`, which ran past 5000 ms under the full unit suite of another tab
  (the load 250 to 349 from 18:17; six workers in `tmax.wt-851`). **The rows never reached their assertions.**
  That log is a red by the load and is NOT the proof that the rows see the defect. The proof is the same run with
  the old installer, ALONE, when the lock is free: it is the first run of the piece then, before the fix is
  committed.
- **M-16 — pi** (2026-12-23 at 18:36; `~/.pi/agent/extensions/herdr-agent-state.ts`, the integration of herdr
  for pi; `~/.pi/agent/settings.json`): pi has BOTH lifecycle points — `pi.on("session_start", …)` and
  `pi.on("agent_settled", …)` (with `agent_start` between) — so Q-3 is answered YES for what pi offers. But its
  integration is not a hook file: a TypeScript EXTENSION pi loads from `~/.pi/agent/extensions/` (the settings
  file of pi carries no key for it: the folder is the registry), an API of events in a script of its own. Wiring
  pi is a THIRD mechanism (another file type, another registry, an async API), not the script of the two others.
- **The red of M-15, SEEN** (2026-12-23 at 18:43, the suite of the other tab ended: the load 81 at the start,
  101 at the end; `logs/red-c5-old-installer-2.log`): the installer of `438829e9` put back from its commit, the
  two rows of C-5 run ALONE against it — 1 pass, 1 fail, and no `timed out` in the log. The new row is red at
  its line 265 by the DEFECT: the config of the user, which already carried every entry of tmax, was written over
  (the four-space layout of the user became the serialisation of tmax: 36 lines against 1). The fixed installer
  brought back from `c0c37d11`, the WHOLE file of the piece alone (`logs/build-3-fixed-installer.log`, the load
  101): **11 pass, 0 fail**, no `timed out`.
- **A correction of the title of the first row of C-5**: it said "a no-op twice" and it stayed GREEN on the old
  installer, which rewrote the config at each install — because the rewrite gave the same bytes back. The title now
  says what the row sees (a second install over the files the FIRST install wrote), and the row that sees the
  rewrite is the second. **A witness is asked of the code it is meant to catch**: a row that passes on the
  defective code does not prove the fix.
- **M-17 — the row of chance of M-12, counted (a correction of M-12)** (2026-12-23, 18:17 to 19:01). The row "C-4,
  C-5, C-6 through the real client" of `agent-list-811c.test.ts`, the file run ALONE:
  - on a DISPOSABLE COPY (`one-on-tree.ts`): main `7e3f8379` three times — 21 pass, 0 fail (`logs/red-811c-on-main.log`,
    `-main-2.log`, `-on-e966.log`); this branch at `80f0942f` — 21 pass, 0 fail (`logs/red-811c-on-80f0.log`); this
    branch at `81f08581`, the head — 21 pass, 0 fail (`logs/red-811c-on-head-copy.log`);
  - in the WORKTREE of the tab, at the head: four times — 20 pass, 1 fail, always this row (`logs/neighbours-811c.log`,
    `logs/neighbours-811c-2.log`, `logs/neighbour-811c-3.log`, `logs/neighbour-811c-4.log`), at loads of about 250,
  192, 90 and **11** (the last: no `timed out` in its log).
  **So it is NOT the commits of this piece** (the head is green from a copy of itself) **and NOT the load** (red at
  11). The difference is the PLACE — a copy against the worktree — and WHAT in the place makes the difference is
  NOT FOUND. What the row reads: how the shell echoed ONE long line, `<vault>/bin/claude 60`, on the screen of the
  terminal behind the prompt; the assertion asks for `bin/claude 60` within one row. In the red runs the echo was
  wrapped after `bin/` (at the 80 columns at which a terminal without a frame is made) or between `claude 6` and
  `0`. A first reading — that the wrap depends on the length of the random name of the vault — was REFUTED: the
  names are of one length (18) in the red runs. The row is the file of piece 2; it is not changed by this piece.
  It goes under "Out of this piece" of the spec, for the lead. Until it is understood, the suite of the chain will
  name it: a red in the worktree is read against a run of the SAME file from a copy before it is called a
  regression of the piece.
- **M-18 — `tlisp-reference-469` alone** (2026-12-23 at 19:19 to 19:25, `--limit 25m`, the load 13;
  `logs/tree-readers-469.log`): **30 pass, 0 fail**, 333 s, no `timed out`. Its exit 124 in the batch was the limit
  of 600 s, as read above.
- **M-19 — the readers of the SEAMS, each ALONE** (2026-12-23 at 19:26, the load 13; `logs/seam-readers.log`): eight
  of eleven exit 0 — `architecture-boundaries`, `test-suite-contracts`, `daemon-call-guard-live`,
  `daemon-call-guard-505`, `-505-doors`, `-505-live`, `server-rpc-router` (38 pass: the new method is in its tables),
  `server-frame-sync` (9 pass: the policy `readonly` holds). Three red, all real assertions, all of this piece,
  each read to its door:
  - **`description-rules-447`, rule R2** (2 rows): no DOCSTRING names a reference (an issue, a spec), and three did —
    `(#811 piece 3)` in `agent-fact-of` and `agent-of-terminal` (`state.tlisp`) and in `agent-hooks-install`
    (`hooks.tlisp`): "R2 still open on 3 descriptions". The reference is taken out of the docstrings (it stays in the
    `;;` comments of the files, where the rule allows it) and out of the JSDoc of the primitive `agent-reports`
    (the row had not counted it; a docstring of a callable is held to the rule whatever the row counted).
    After: **15 pass, 0 fail, "R2 still open on 0"** (`logs/seam-readers-2.log`).
  - **The guard of the calls of a daemon fails closed** (`daemon-call-guard`, row C-11): every long flag the client
    handles is in one of its lists, and three were in none. Classed where the guard's own rule puts them:
    `--agent-report` among the GUARDED verbs (it writes to a daemon); `--agent` and `--terminal` among the
    MODIFIERS (`src/cli/daemon-call-guard.ts`).
  - **The CLASS behind it** — every pin of the sizes of the guard's lists, found by
    `grep -rnE '(GUARDED|FREE|MODIFIER|FLAG_ONLY)_FLAGS\.size' test/`: four files, not the one the run named —
    `daemon-call-guard` (19 and 17), `daemon-call-guard-505` (its title and its three pins), `daemon-call-guard-live`
    (19; and its row sends every guarded verb BARE through the real client: `--agent-report x` is refused with the
    one judgement, the socket named — 25 pass, `logs/seam-readers-4.log`), and the census of SPEC-502 — its table
    says what the code holds (row "the census of the spec counts what the code holds"): 19 guarded, 17 modifiers.
    SPEC-505 says "18" in its criterion C-5: it describes what #505 changed, no test reads it, and it is not touched.
- **M-20 — the table of the tests that start a door** (`daemon-call-guard-scripts`, row C-14; `logs/seam-readers.log`):
    a test file outside the pieces that names an entry of a door in a string must be classed with its way. The file
    of the piece starts the real entry `bin/tmaxclient` through the hook script: the way `settings` — and the row
    then checks the file really carries `HOME: ` and `TMPDIR: ` in its own code. **It did not.** The hook was spawned
    with `...process.env`: a private HOME only because a `beforeEach` had set it, and the TMPDIR of the ACCOUNT. The
    three settings (HOME, TMPDIR, TMAX_SOCKET) are typed in the environment of that spawn now — the standing rule,
    which the row made true in the code and not by accident. The table, its count (12 → 13), the row of the callers
    of SPEC-502 (20 → 21) and its count in the test. After: **11 pass, 0 fail**.
- **M-21 — a red by the LOAD, read in its own words** (`logs/seam-readers-4.log`, 19:36, the load 456 — the lock held
  by "main-baseline 7e3f8379…"): `daemon-call-guard-505-live` is 8 pass 1 fail in a row about `--workspace-new`,
  which this piece does not touch, with `HOME cannot be judged: the home of this account is not known (dscacheutil
  did not name it (spawnSync /usr/bin/dscacheutil ETIMEDOUT))`. The guard asks the system for the home of the account,
  and that call timed out. The file was 9 pass 0 fail in the two runs before (`logs/seam-readers.log`,
  `logs/seam-readers-3.log`, the loads 13 and 50). It runs again when the lock is free; it is not read green here.
  **A baseline of main `7e3f8379` was being made under the lock at 19:31** (by another tab or the lead): the chain of
  this piece needs exactly that one — look for it under `tmax-lead-captures/baselines/` before one is made again.
- **M-22 — a correction of two counts of this record, read from the lists** (2026-12-23 at 19:50): the pattern of the
  whole-tree readers names **41** files, not 43 (`ls test/unit | grep -E 'page|help|…|registry' | wc -l`); the two
  batches ran 38 of them, and the three others are the inventories — `chore44-baseline-inventory`,
  `command-docstrings-429`, `editor-api-registry` — read green on their own (`logs/neighbour-429.log`,
  `logs/neighbour-registry.log`). `tlisp-repl-393` is not of the pattern (read green anyway). So every file the
  pattern names was read: 38 in the batches (**37 green** — 18 and 17 at the first read, then `mode-page-445` and
  `tlisp-reference-469` green alone on a second run — and `helpful-rich-help` as red on main) and the three
  inventories. **A count is read from the list** — the 43 was added by eye (and a first recount said 36: 18 + 17 + 2
  is 37), and a first comparison of the two lists said every file was missing because one list
  carried `test/unit/` and the other did not (compared again, like with like).

## Round 1 — 2026-12-23

## Evidence (written once, at the end)
