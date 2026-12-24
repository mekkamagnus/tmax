# RECORD-811 — the record of the run of the hook: the agents report themselves (#811, piece 3)

The history of the rounds of `SPEC-811-the-agent-hooks.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round. Rule: `rules/specs.md`.

## Findings

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-5 | MAJOR | The first install over a real config rewrote the whole file through the reader and the writer of JSON of T-Lisp: `{}` came back `[]` (and an array of pairs an object), the layout of the person was lost, and a file that was not JSON was taken for an empty one and replaced | fixed after round 1 |
| F-2 | 1 | C-1 | MINOR | The second half of C-1 had no row; and an editor that names no socket passed `env: undefined`, so its terminals carried both variables whenever the editor was started inside a terminal of tmax | fixed after round 1 |
| F-3 | 1 | C-2 | MINOR | The witness "with the environment unset it writes nothing" leaned on the environment of the run: the helper of the rows spread `process.env` | fixed after round 1 |
| F-4 | 1 | C-3 | MINOR | A report was read by the id of the terminal alone: its agent was never compared with the program the terminal runs, and nothing ended a binding | fixed after round 1 |
| F-5 | 1 | none (the rule of the tree) | MINOR | `stateOfEvent` held in TypeScript which event ends a turn: a rule about the state of an agent | fixed after round 1 |
| F-6 | 1 | C-5 | MINOR | The asset was put beside the cache only when it was absent: a script changed by an upgrade never reached the file beside the config of an agent | fixed after round 1 |
| F-7 | 1 | C-8 | MINOR | A sentence of SPEC-502 still counted twelve test files and nine with the three settings where the table holds eighteen and thirteen | fixed after round 1 |
| F-8 | 1 | none (three lines of the record) | MINOR | M-25 did not say where the session the daemon kept is read; M-29 said the walk ends the processes Codex leaves, of a walk that did not; M-31 said the load was read beside the measure while its log prints `?` | corrected after round 1 (to judge) |
| F-9 | 1 | Q-1 | MINOR | Said once: on Codex the report is the newest signal for 27 to 37 ms, and the screen then says `idle` where the report said `done` | for the user (Q-1) |
| F-10 | 1 | Q-4 | MINOR | Said once: one store by HOME; two daemons under one HOME overwrite each other's entries on the disk; a report is never dropped when its terminal ends | for the user (Q-4) |
| F-11 | 1 (a member of the coach) | C-3 | MINOR | The session of an earlier report was carried into a report of ANOTHER agent on the same terminal | fixed after round 1 |
| F-12 | 1 (a member of the coach) | C-4 | MAJOR | The first block of the file of the piece set no private HOME: every report it delivered saved the store under the HOME the run came with | fixed after round 1 |
| F-13 | 1 (a member of the coach) | none (the rule of the tree) | MINOR | The service held the names of the events and an alias of Codex's notify, and a list of events that nothing read | fixed after round 1 |
| F-14 | 1 (a member of the coach) | C-5 | MINOR | An entry of tmax was known by the name of the script alone: the entry with a `~`, which no shell opens, was kept as if it were the entry of today | fixed after round 1 |
| F-15 | 1 (a member of the coach) | C-8 | MINOR | A comment of the scripts test said twelve tests with the three settings where its table classes thirteen | fixed after round 1 |
| F-16 | 1 (a member of the coach) | C-8 | MINOR | Six readers of the whole tree had no log after the rebase: their last green was on the head before it | fixed after round 1 |
| F-17 | 1 (a member of the coach) | C-4 | MINOR | `save` said a store that cannot be written is said once, and said it at every report | fixed after round 1 |
| F-18 | 2 | C-5 | MINOR | A hook that carries no `command` (one of the type `prompt` of Claude Code) made the install end with an error that named neither the file nor the reason | fixed after round 2 |
| F-19 | 2 | C-5 | MINOR | An entry of tmax was read by a substring of its command, and the entry of today never looked at the word before the quotes: an entry of the person's own that names the script in another shape was removed | fixed after round 2 |
| F-20 | 2 | C-5 | MINOR | Every write put the file out again with an indentation of two spaces, whatever the person's | fixed after round 2 |
| F-21 | 2 | C-5 | MINOR | When a config is refused the script of tmax stays beside it, with no entry that calls it | said in the spec and the reference after round 2 (harmless) |
| F-22 | 2 | none (a line of the record) | MINOR | A correction of F-8 named the first session `5d51d5b6-5127-…`; the paper holds `5d51d5b6-512f-4d9c-…` | corrected after round 2 |
| F-23 | 2 | C-8 | MINOR | Three files of timing (`reconnect-tui`, `search-face-422`, `selection-face-421`) had no green run on the final code | fixed after round 2 (`logs/neighbours-r2-2b.log`) |
| F-24 | 2 | none (a rule of the tree) | MINOR | Four recursive removals of the file of the piece took a path that was computed, with nothing read before | fixed after round 2 |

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

- **A correction of the date of M-22**: it is dated "19:50" and the clock read 19:47 when its commit was made (the handoff of
  19:47 says so): the line was written some minutes ahead of the clock.
- **M-21 is closed** (2026-12-24, 03:03:53 to 03:04:17; `logs/seam-readers-505-live-2.log`): `daemon-call-guard-505-live`
  ALONE, the lock free, the load 5.91 — **9 pass, 0 fail**, 23,950 ms, no `timed out` in the log. The red of M-21 was the
  load of the moment, as it read.

## The session of 2026-12-24 (03:03 to 05:03, before round 1): the measures on the real agents, and what they found

A fresh session (the lead started it at 03:03). The clock is that of the shell of the tab; the papers of the walks
(`real-hooks-*.json`) are stamped in the zone of the system, eight hours behind. The kit of the walks is
`GRADE/811d/real-hooks.sh` (the launcher: a private HOME, temp folder, socket and folder of work under `env -i`) with
`GRADE/811d/real-hooks.test.ts` (the walk: a private daemon, the real client in a pseudo-terminal, `SPC !`,
`agent-hooks-install` into the private HOME, the agent typed in the terminal).

- **M-23 — on the machine of the user the hook of tmax wrote NOTHING** (03:06 to 03:16; `GRADE/811d/probe-path-account.ts`;
  `logs/m23-hook-under-the-path-of-the-account.log`). Read before any agent was started, because the hook calls
  `tmaxclient` from the PATH:
  - the PATH of the account names **no `tmaxclient`**; it names `tmax` (`/usr/local/bin/tmax` → the `dist/tmax` of the
    main checkout, the binary the lead installed);
  - the hook script as built, under that PATH and with the environment of a terminal: exit 0, nothing written, no report
    on the daemon — it ended at its fourth guard;
  - the same script with a `tmaxclient` put first on the PATH: delivered (`age` 816 ms);
  - the `tmax` of the PATH asked for the verb: `Error: unknown flag '-s'`, exit 1; the launcher of THIS tree
    (`bin/tmax`): `Error: unknown flag '--agent-report'`, exit 1. **The piece had a verb of the client and no road to it
    through the launcher** — and the launcher is the only name of the client on a machine where tmax is installed.
  - **The fix**: the hook calls `tmaxclient` when it is on the PATH, else the launcher `tmax`; the launcher hands
    `--agent-report` to the client's door and starts nothing (as its diagnostic flags). It is the **fourteenth guarded
    verb of the launcher**: two pins were red by their count (`logs/launcher-readers-1.log` — `daemon-call-guard` 28 pass
    1 fail and `daemon-call-guard-live` 24 pass 1 fail: "Expected: 13, Received: 14") and took their line, with the census
    of SPEC-502 (13 → 14); after: **16 of 16 files exit 0** (`logs/launcher-readers-2.log`, among them the live row that
    now sends `--agent-report` BARE through the real launcher and sees it refused). The twenty test files that read
    `src/cli/launcher.ts` or `src/main.ts` were run, each alone (`logs/launcher-readers-1.log`: 18 of 20, the two being
    the pins; all green after their line).
  - The rows, red first on the code they were written against (`logs/red-m23-launcher-2.log`): "the hook reaches the
    daemon with no tmaxclient on the PATH" — `timed out waiting for the report delivered through the launcher; the last
    value: "none"`; "`tmax --agent-report` is a call of the client's door" — `Error: unknown flag '--agent-report'`.
    After: 2 pass (`logs/build-4-launcher.log`); the file of the piece whole: 13 pass, 0 fail (`logs/build-5-piece-whole.log`);
    the three typechecks exit 0 (`logs/typecheck-*-m23.log`).
  - **Measured again with the fixed script** (`logs/m23-hook-under-the-path-of-the-account-2.log`, 03:15): under the PATH
    of the account it still writes nothing — the `tmax` there is a build of main, older than the verb —; with a `tmax`
    that is the launcher of this tree first on the PATH and no `tmaxclient`: delivered; by the launcher of this tree:
    exit 0, `{"received":true,"event":"session-start"}`. **So on the machine of the user the hook is silent until the
    lead builds the binary again** (under "Out of this piece" of the spec).
  - The first run of the probe stayed alive after its `DONE`: it never ended its terminal, and the shell of that terminal
    held the loop of the daemon. It was ended by hand, by the pids of its own two processes with their start times read
    (83786 and 83823, both started 03:08:32). The probe ends its terminals and exits by itself now.
- **M-24 — the entry of tmax named its script by a `~` that no shell opens** (03:29; `logs/real-hooks-claude-both-2.log`).
  The walk prints the hooks of the private HOME after `agent-hooks-install`, and the entry of tmax read
  `sh '~/.claude/hooks/tmax-agent-report.sh' claude`. The file primitives of tmax expand a leading `~`; `sh`, between
  single quotes, does not: on a real agent the hook could not even be opened. (herdr's entry carries an absolute path.)
  The rows of C-5 had pinned that the entry CONTAINS the name of the file. **The fix**: the entry names the script by the
  absolute name the system gives it (`file-realpath` of the script just written — a primitive that was there; a name the
  system gives none keeps the `~` form). Red first (`logs/red-m24-tilde-1.log`: received
  `sh '~/.claude/hooks/tmax-agent-report.sh' claude`); after: the two rows of the installer pass (`logs/build-6-tilde.log`).
  The walks after it print `sh '/private/tmp/r811d-…/h/.claude/hooks/tmax-agent-report.sh' claude`.
- **M-25 — C-6 on the REAL Claude Code (2.1.329), a turn** (`logs/real-hooks-claude-both-4.log`, started 03:32:41, 2 m 04 s;
  `logs/real-hooks-claude-both-5.log`, started 03:36:51, 2 m 54 s; `logs/real-hooks-claude-both-6.log`, started 03:46:18,
  2 m 38 s; the papers `real-hooks-claude-both-193241.json`, `-193651.json`, `-194618.json`). A private tmax, the hooks
  installed by `agent-hooks-install` into the private HOME, herdr's hook beside them (the script the account carries,
  copied; its socket a STAND-IN of the walk that keeps every line — nothing was sent to the herdr of the user), the
  settings of the account for the provider alone. The turn: "Reply with the single word pong and nothing else."
  - **The session of Claude Code starts at its prompt, after the dialog of trust of the folder**: the three first screens
    of a HOME that never ran it (the welcome, "Press Enter to continue", the trust dialog) read `blocked`; the report
    `session-start` arrives when the prompt stands (the fifth walk: the report 91.75 s after `claude` was typed; the
    sample of the dialog of trust stood at 87.6 s, the next at 91.76 s with the report 3 ms old).
  - **Both hooks fire at SessionStart, side by side**: herdr's stand-in received one line —
    `{"method":"pane.report_agent_session","params":{"pane_id":"%1","source":"herdr:claude","agent":"claude",
    "agent_session_id":"4a15fa79-…","session_start_source":"startup",…}}` — and the daemon of tmax received
    `session-start` with the SAME session id. herdr's hook is wired on SessionStart alone: it received nothing at Stop.
  - **At the end of the turn the hook of tmax delivers `Stop` → `done`**, and the report is the newest signal for a
    moment: in the dense walk the Stop reached the daemon at 132,945 ms of the walk and the terminal wrote its last output
    at 133,603 ms — **658 ms** (in the fourth walk: about 1.7 s). The full sample that fell inside the window
    (133,425 ms) reads: the title of the screen still carried the glyph of a turn in progress, the lines of the screen said
    `done` by `tmax_turn_done`, and the answer was **`done` by `report:stop`**. After the redraw the screen took back
    (`done` by `tmax_turn_done`) and said the same state by its own rule.
  - **The state from the report beside the state from the screen on Claude Code**: they agree at the end of a turn; the
    report is the one that answers for 0.7 to 1.7 s, then the screen does. On a title of a turn in progress and no report
    standing, the screen says `working` (`osc_title_working`). The stdin Claude Code hands its hooks is in the papers
    (`captures`): SessionStart carries `session_id`, `transcript_path`, `cwd`, `hook_event_name`, `source`, `model`; Stop
    carries `session_id`, `prompt_id`, `hook_event_name`, `stop_hook_active`, `last_assistant_message` ("pong"), ….
  - **After `/exit` the terminal is no agent**, and the daemon keeps the report (`stop`/`done`) in its store.
  - **The faults of the walk itself**, each read in its own log before the next run (`-1`: a quote of a jq filter closed the
    string of the shell, nothing started; `-2`: the `~` of M-24, then a `finally` that exited 0 over the error of the walk;
    `-3`: `car` of ONE fact — with an id `terminal-facts` answers a fact, not a list; `-4`: the limit of a phase was
    compared with the time since the START of the walk, so every phase after the first ended at its first sample, and the
    verdict of the screen was computed on lines the engine does not read — it reads them without the blank ones). Three
    of them are the classes of the lessons of the tab met again: a `finally` that exits 0 says nothing of what failed; a
    limit counts from the start of its own phase; a witness reads what its subject reads.
- **M-26 — the rows the mutants asked for, and the socket the terminal names** (03:57 to 04:07). The list of mutants of
  the piece was written from its sources BEFORE the walk (`GRADE/811d/mutants-list.ts`: 53, every text found once), and
  eight of them would have STOOD: no row read the label of a report that stands; a terminal that never wrote; a second
  install that rewrites a file into the same bytes (the rows compared bytes — the lesson of M-15); the Stop entry of
  Codex; the three guards of the hook script (a row that sees no client STARTED); the client's own refusal without
  `--agent` or `--terminal`; the socket the terminal names against `TMAX_SOCKET`; the default socket of the user's own
  editor. The rows are in the file of the piece (19 rows now), with the two last ones red first where the code let them be:
  - **The hook writes ONLY to the socket the terminal names** (`logs/red-m25-own-socket-1.log`): with `TMAX_SOCKET` naming
    ANOTHER socket, by `tmaxclient` the report reached the right daemon; by `tmax` it went to the other — the launcher put
    its own `-s` (the socket of `TMAX_SOCKET`) before the one the hook typed. **The launcher now hands the verb with the
    ORIGINAL argv**, so that the socket the hook names stands first in the client's door (the diagnostic flags keep the
    socket of `TMAX_SOCKET` first: C-19 of #502 is about them, and its row stays green).
  - The rows of the terminal that never wrote were red twice by faults of the ROW (`logs/build-8-label-never-wrote.log`: a
    first read of `output-ago` is nil before any shell started; then a shell that `exec`s its program IS the program, and
    the family of a terminal holds what its shell runs) — green at the third (`logs/build-9-label-never-wrote.log`, 1 pass,
    the load 117).
  - **Two reds by the load, read as such** (`logs/build-7-rows-m25.log`, 04:02 to 04:05: 16 pass, 3 fail, 148 s — the same
    file ran in 22 s under a load of 5): "a beforeEach/afterEach hook timed out" in two rows that follow the row of the
    default socket, while the full unit suite of another tab held the lock (the baseline of main `1cd8bdd8`, taken 03:58:48;
    the load 117 to 176). They are neither failures nor green: the file runs again alone when the lock is free.
- **M-27 — each hook stands on its own variables and writes to its own socket** (03:40:45 and 03:42:39;
  `logs/real-hooks-claude-tmax-off-1.log`, `logs/real-hooks-claude-herdr-off-1.log`; each a real start of Claude Code, no
  turn, 1 m 54 s):
  - the two variables of tmax taken away from the agent (`env -u TMAX_AGENT_SOCKET -u TMAX_AGENT_TERMINAL claude`): herdr's
    stand-in received its line (session `931e3d8b-…`); the daemon of tmax received NO report;
  - `HERDR_ENV` taken away (`env -u HERDR_ENV claude`): herdr's stand-in received 0 lines; the daemon of tmax received
    `session-start` (session `2d2a1c08-…`).
- **M-28 — the hook holds the end of a turn of the agent open for the length of its own chain** (`logs/real-hooks-claude-both-6.log`,
  `logs/real-hooks-claude-tmax-off-turn-1.log`; each number read from two: the time the Stop hook RAN — the file of the
  capture of its stdin — and the last output of the terminal, from `output-ago` of a sample):
  - with the hook of tmax: the Stop hook ran at epoch 1798055301413; Claude Code wrote the last output of its terminal at
    1798055303461 — **2.05 s after** the hook ran;
  - the same turn with the two variables of tmax taken away (the hook of tmax silent): the last output came at
    1798055456909 — **0.58 s BEFORE** the Stop hook ran (1798055457485), and nothing after it.
  So Claude Code draws its screen again after its Stop hooks end. The chain of the hook (the script, the client it names,
  the daemon) was 2.0 to 2.2 s in the walks — in which the walk itself loaded the daemon with a read each second. The
  start of the client alone, on a quiet daemon, a `--ping` with a private trio, three times by way (03:45): the launcher of
  a tree of sources (`bin/tmax`) 0.410, 0.620, 0.563 s; the compiled binary the lead installed 0.174, 0.301, 0.248 s; the
  client alone (`bin/tmaxclient` by bun) 0.057, 0.054, 0.054 s. **A correction of that line (M-31)**: a `--ping` to a
  socket where nobody listens measures the wait of the ping for an answer, not the start of the client; the chain of the
  hook itself is 146 to 155 ms in a tree of sources. **Not measured**: the chain of the hook compiled (the binary the lead
  installed is older than the verb), and its length in a real turn on a quiet daemon. It is Q-6 of the spec.
- **M-29 — Codex 0.178.0: its login, the trust of its hooks, its screens, its stdin — and a slip of this tab**
  (03:54 to 04:52; `logs/real-hooks-codex-*.log`):
  - **No credential of the account was used.** A first look with a login whose refresh token was taken out
    (`logs/real-hooks-codex-explore-1.log`, 03:54:53): after its logo Codex shows **its screen of login** ("Sign in
    with ChatGPT / Device Code / another way") and starts no session. A copy of the login whole was not tried: its token
    is refreshed and rotated, and a copy could turn the login of the account. The screen rules read the screen of login
    **`idle`** (the fallback), where the first screens of Claude Code read `blocked`.
  - **The model of the turn is a LOCAL STAND-IN** (`GRADE/811d/standin-model.ts`: the Responses API of OpenAI; it
    answers one word). Codex 0.178.0 refuses `wire_api = "chat"` on its screen ("no longer supported";
    `logs/real-hooks-codex-explore-2.log`). By hand, `codex exec` against the stand-in in a private HOME: exit 0,
    "pong", "tokens used 2". It is Q-5 of the spec; a turn on the model of the account is the user's to allow.
  - **The hooks of tmax do not run in Codex until the person trusts them** (`logs/real-hooks-codex-explore-3.log`,
    04:17:47): over the first prompt stands **"Hooks need review — 5 hooks are new or changed — Hooks can run outside
    the sandbox after you trust them — › 1. Review hooks / 2. Trust all and continue / 3. Continue without trusting
    (hooks won't run)"**. The composer stands first; the screen comes when the first prompt is SENT. The screen rules
    read it `idle` (the fallback): a screen that waits for a key (for the lead, with piece 4).
  - **How Codex keeps the trust** (read in the `config.toml` of the private HOME): "Trust all and continue" writes
    `[hooks.state."<the path of hooks.json>:<event>:<group>:<hook>"] trusted_hash = "sha256:…"` — one entry by hook,
    **by the PATH of the hooks file and by the PLACE of the hook in its array**. So entries appended at the end, as the
    installer appends them, ask for nothing again and move no trust; and the script is not rewritten by a second install
    (M-14). In the session where the hooks are trusted none runs (`logs/real-hooks-codex-explore-4.log`: the capture
    holds nothing); "continue" brings the composer back with its draft UNSENT.
  - **The keys of a list are read before Enter**: a Down that comes too early is dropped, and Enter opens the review
    of the hooks, hook by hook ("t trust all · enter review · esc close": `t` trusts all there;
    `logs/real-hooks-codex-both-2.log`). An **update screen** stands over a prompt of a new HOME (`-2`, `-3`, `-4`):
    "Update available! 0.178.0 -> 0.180.0 — › 1. Update now (runs `npm install -g @openai/codex`) / 2. Skip / 3. Skip
    until next version"; the screen rules read it **`blocked` by `startup_update`** (a rule of herdr's manifest for
    Codex, working).
  - **MY SLIP of 04:39** (`logs/real-hooks-codex-both-3.log`): an old loop of the walk pressed Down and Enter on that
    screen without reading its marker; the Down was dropped and Enter chose "Update now". Codex ran
    `npm install -g @openai/codex`, and **the Codex of the ACCOUNT became 0.180.0**: the prefix of npm is not under
    the private HOME, which is a setting and not a wall. **Undone at 04:47**: `npm install -g @openai/codex@0.178.0`,
    then `codex --version` → `codex-cli 0.178.0`, `npm ls -g` → `@openai/codex@0.178.0`. Read by their dates, the files
    of `~/.codex` of the account written in those eight minutes are `models_cache.json` (04:44:58),
    `logs_2.sqlite-wal` (04:44:59) and a lock under `tmp/`; the config and the bases of state were not written. A
    `codex app-server` the walk left under its private HOME (pid 66107, started 04:42:14) was ended by its pid. The
    lead was told in a line at 04:46. Since: the walk reads the marker of every list before Enter and re-reads after
    each Down; the update screen is answered by "Skip until next version"; `npm_config_prefix` of the walk is a folder
    of the walk (measured: `npm prefix -g` answers the prefix of the account under a private HOME alone, the private one
    with the variable); the version of Codex is read before and after each walk (0.178.0 at 04:49 and at 04:51). The
    lesson is in `docs/learnings.md`.
  - **C-7 on the real Codex 0.178.0, a turn** (`logs/real-hooks-codex-both-5.log`, started 04:51:06, 1 m 05 s; the paper
    `real-hooks-codex-both-205106.json`; the model the local stand-in):
    - **The first run**: the prompt is typed; "Hooks need review" stands over it; the marker is read ("1. Review hooks"
      → Down → "2. Trust all and continue" → Enter); the draft is sent again; **SessionStart fires**: herdr's stand-in
      received `pane.report_agent_session` (source `herdr:codex`, session `01a2a4ac-38b5-…`) at 14,798 ms of the walk,
      and the daemon of tmax received `session-start` with the SAME session id at 14,810 ms. Then `working` by
      `osc_title_working` (a spinner in the title of the terminal), and **`Stop` is delivered at the end of the turn**
      (18,051 ms). The terminal wrote its last output at 18,088 ms: the report was the newest signal for **37 ms**;
      then the screen answered `idle` by `osc_title_idle`.
    - **The second session**: no screen of the hooks again (the trust stands); the update screen answered by "Skip until
      next version"; SessionStart at 42,714 ms (herdr's line at 42,704); Stop at 45,762; the last output at 45,789:
      **27 ms**. The daemon keeps the newest report of the terminal: the Stop of the second session with its session id.
    - **The stdin of a Codex hook (Q-2, answered by the capture)**: SessionStart = `session_id`, `transcript_path`,
      `cwd`, `hook_event_name` ("SessionStart"), `model`, `permission_mode`, `source` ("startup"); Stop = `session_id`,
      `turn_id`, `transcript_path`, `cwd`, `hook_event_name` ("Stop"), `model`, `permission_mode`, `stop_hook_active`,
      `last_assistant_message` ("pong"). **The keys are those of Claude Code**: the service reads them right for Codex
      too, and **Codex fires `Stop` in a real turn** — the wiring is `SessionStart` and `Stop` for both agents; `notify`
      is not used.
    - **The state from the report beside the state from the screen on Codex**: they agree while the turn runs
      (`working` by the title). After it the report says `done` and the screen says `idle` — no line of the end of a turn
      is read for Codex — and Codex writes its screen again within 30 to 40 ms of its own Stop hook: the report is the
      answer for less than a twentieth of a second, where on Claude Code it is for 0.7 to 1.7 s and the screen says
      `done` after it (M-25).
    - Codex leaves two processes behind (an `app-server` and its daemon). The runner ended them in the first walks; the
      walk ends them itself now, by their pids under the leader of its own run.
  - **The faults of the walk on Codex**, each read in its log before the next: a stand-in for an API Codex no longer
    speaks (`-2`); a stand-in declared where the `finally` could not see it; the order of the screens taken wrong
    (`-1`: the composer is there before the screen of the hooks); a Down pressed before the list took keys (`-2`); a
    draft believed sent (`-3`, `-4`). And one fault of a PATCH of the walk (`patch-walk-8.ts`, 04:53): a string was
    spread into a file one character a line — the file is untracked and git had no copy; its head and its tail were
    whole and the block of 23 lines was written again between them, each line a plain string. A copy of the walk stands
    with the papers of the tab since.
- **M-30 — the hook reads its stdin before it ends quietly** (04:51; `logs/build-10-piece-whole.log`): the row of the
  three guards was red by `EPIPE: broken pipe, write` — the hook ended at a guard with its stdin UNREAD, and the one
  writing the JSON of the hook to it (the row here; an agent in the world) meets a closed pipe. herdr's script reads its
  stdin first. **The hook reads what it is given, then ends 0** (`quiet()` in `hooks/agent-report.sh`). Measured on the
  real Claude Code 2.1.329 in the two witnesses of M-27 (the hook installed, the variables of tmax taken away, one of
  them with a turn): no line of its screen speaks of a hook or of an error.
- **M-31 — C-9, the cost, on a QUIET daemon** (`GRADE/811d/cost.test.ts`; `logs/cost-2.log`, 05:00:29 to 05:00:41, the
  load 4.96 to 5.22 read beside it; `logs/cost-1.log` is the first run, whose third part died unseen — its `finally`
  exited 0 over the error, and the PATH it gave the hook held no `/bin`). tmax runs from its sources in this measure.
  - **The merge reads no table of processes more**: ONE call of `agent-of-terminal` reads it once with no report, once
    with a session-start report, once with a stop report standing. The store in the memory (`agent-reports` of one
    terminal): 6 µs a call (11 in the first run). A call of `agent-of-terminal` of one terminal costs 133,616 µs without
    a report and 134,658 µs with one; of it the table of processes (`terminal-facts` of one terminal) is 130,568 µs.
  - **The daemon answers `agent-report`** (200 calls in the process, each answer writing the store): min 354 µs,
    **median 423 µs**, p95 657 µs; a ping on the same socket: min 41, median 57, p95 122 µs.
  - **The chain of the hook** (the script started as an agent starts it, to its end; five times): by `tmaxclient`
    (the client alone, by bun) 709 ms the first time, then 67, 63, 65, 72 ms; **by the launcher `tmax` (a tree of
    sources) 153, 152, 146, 155, 149 ms**, the daemon receiving the report 140 to 150 ms after the start of the script.
  - **The neighbours of this state of the piece, each alone** (`logs/neighbours-m29-1.log`, 04:55 to 04:59, the load
    about 5): **20 of 20 files exit 0** — the file of the piece **19 pass, 0 fail** (27,921 ms), `description-rules-447`
    15 of 0, `command-docstrings-429` 23 of 0, `tlisp-repl-393` 25 of 0, `editor-api-registry` 12 of 0,
    `chore44-baseline-inventory` 7 of 0, `agent-state-manifest-811b` 36 of 0, `agent-list-811c` 21 of 0 (the row of
    chance of M-17 green this time), `daemon-call-guard` 29 of 0, `daemon-call-guard-live` 25 of 0,
    `daemon-call-guard-scripts` 11 of 0, `-505` 27 of 0, `-505-doors` 7 of 0, `-505-live` 9 of 0, `cli-launcher` 8 of 0,
    `default-socket-guard` 15 of 0, `server-frame-sync` 9 of 0, `server-rpc-router` 38 of 0, `architecture-boundaries`
    7 of 0, `test-suite-contracts` 2 of 0.
- **M-32 — the readers of the WHOLE TREE, each alone** (`logs/tree-readers-m31-1.log`, 05:02 to 05:07; then
  `logs/tree-readers-428-m32.log`): eleven of twelve exit 0 — `tlisp-reference-469` 30 of 0 (247 s), `help-text-424`
  28 of 0, `variable-page-425` 32 of 0, `docstring-reader-448` 10 of 0, `manual-keys-470` 6 of 0, `manual-mode-keys-470`
  6 of 0, `info-nodes-428` 5 of 0, `describe-function` 7 of 0, `apropos-command` 8 of 0, `help-page-faces` 16 of 0,
  `tlisp-standalone-profile` 3 of 0. **`special-forms-428` was red BY THIS PIECE**: 18 pass 1 fail — the page of apropos
  for `terminal` holds the row `[agent-hooks-install]` (its docstring names a terminal), and the piece had declared no
  row (`ROWS_OF_811D`): the class of lesson 112 of the tab, met again. The census of the spec names that file, and the
  batches of the session before did not run it (its name matches no word of the pattern of the search). The row is
  declared now, and read by name on the page: **19 pass, 0 fail**. The mutant I6 asks it of the row
  (`GRADE/811d/mutants-list.ts`: 55 mutants, every text found once in its file).
- **The three typechecks** (`logs/typecheck-*-m31.log`, 05:01 to 05:02): `typecheck:src`, `typecheck:test` and
  `typecheck` exit 0. The built reference is rebuilt from its source (`make info` in `docs/tmax`, 04:55 and 04:58).
- **M-33 — the rebase onto main `1cd8bdd8`, before round 1** (05:09 to 05:13; the head before it `435eac8c`, pushed
  under the name of the branch at 05:09). Main had moved by 21 commits (the datatable piece 1); six files were changed
  on both sides. The rebase stopped twice:
  - at the commit of the logic layer, the only one of the branch that touches the two inventories: `command-docstrings-429`
    and `tlisp-repl-393` were settled by a resolver of exact texts that REFUSES a block it does not recognise
    (`GRADE/811d/resolve-stop-1.ts`, a dry run first): the lines of main are kept and the group of the piece is APPENDED
    to its lists; the titles of main take the piece's one command and three callables in their counts — **288
    commands, 1778 callables, 1772 names, and 1778 in the other inventory** — each a sum read in the script (287 + 1;
    1775 + 3; 1769 + 3; 1775 + 3). `docs/tmax/tmax.info` took the file of main (98 of its lines begin with a long
    rule: the file of main holds the same 98; not one bare marker).
  - at the last commit, `special-forms-428`: both sides had added a declared group after `ROWS_OF_811B` — `ROWS_OF_851`
    (main) and `ROWS_OF_811D` (this piece); both are kept, main's first.
  - After: the built manual is rebuilt from the merged source (`tmax.info`; `tlisp.info` comes out identical); **nine
    files alone are 9 of 9 exit 0** (`logs/after-rebase-1.log`): the file of the piece 19 of 0, `command-docstrings-429`
    23 of 0, `tlisp-repl-393` 25 of 0, `special-forms-428` 19 of 0, `daemon-call-guard-scripts` 11 of 0,
    `editor-api-registry` 12 of 0, `chore44-baseline-inventory` 7 of 0, `description-rules-447` 15 of 0, `info-nodes-428`
    5 of 0. The remote branch `issue-811-d` stays at `435eac8c` (no force after a rebase: it is the lead's to drop).

## Round 1 — 2026-12-24

- **Head:** `06abd183` (the branch rebased on main `1cd8bdd8`; the piece in fifteen commits). **Grader:** glm-5.4[1m].
- **Tokens:** the prompt 23,670 (94,680 bytes: the spec 5,340, the summary 1,835, the measures before the round
  1,461, the build 754, the neighbours 4,509, the session 6,838); the verdict 1,834 (7,338 bytes); the coach — its
  prompt 8,623 (34,494 bytes), its answer 2,966 (11,865 bytes).
- **Verdict:** C-5 NOT MET (its finding 1, MAJOR); C-1 to C-4 and C-6 to C-9 MET — C-6, C-7 and C-9 on the logs of the
  record. Nine findings more, all MINOR. **`GRADE: 7/10`** (`GRADE/811d/round-1/grade.md`, 05:21 to 05:30).
- **Coach:** nineteen lines, read against the code (`GRADE/811d/round-1/COACH.md`, 05:31 to 05:35): the ten findings
  of the grader and SEVEN members it found beyond them (F-11 to F-17 above). Two of its members change what the round
  weighs: F-12 is MAJOR (the first block of the file of the piece set no private HOME), and F-1's class is wider than
  the grader wrote (a config of a person is edited, never rewritten).
- **The fix, by class.** The rows first, seen red on the head of the round (`logs/red-r2-rows-1.log`: 1 pass, 11 fail,
  each by the defect it names; `logs/red-r2-inventories-1.log`: the four inventories red by name on a primitive no
  inventory names):
  1. **CLASS "a config of a person is EDITED, never rewritten"** (F-1, F-14). A new primitive, `json-edit-file`
     (`src/editor/api/json-file-edit.ts`; the primitive beside `json-encode` in `tlisp-api.ts`; the conversion of a
     value of T-Lisp to JSON in `src/editor/api/json-value.ts`, read by both): it edits a JSON file by structural
     edits — a value APPENDED to the array at a path (the objects and the array made when missing), an element
     REMOVED by its index — and writes it ONCE with every other value as it was; a file that is not JSON, an edit that
     meets a value of another kind, an index that is not there are refusals whose message ends "nothing was written".
     WHICH edits is the installer's to decide, in T-Lisp (`agent-hooks-edits-for`): a hook of tmax that is not the hook
     of today is removed — a group that is tmax's alone goes whole, in a mixed group the hook alone — and the hook is
     appended where it is not. **"The hook of today" is read as the shell of the agent opens it** (`agent-hooks-opens-p`):
     `sh`, the script by an ABSOLUTE path that the system says is the script of the install (whatever its spelling:
     `/var/…` and `/private/var/…` are one), and the agent. So the entry with a `~` is replaced, and an entry of the
     user's by another spelling of the same file is kept (the first rule I wrote — equality of the text — rewrote the
     file of the user's layout in its own row: `logs/fix-r2-installer-1.log`). The file is written only when there is an
     edit; the reader of T-Lisp reads the file for the decision alone and is never the one that writes it.
  2. **CLASS "what an agent wrote is the service's; what it MEANS is the engine's"** (F-5, F-13). The service keeps
     `agent`, `terminal`, `session`, `event` (the name as the agent wrote it, in kebab case) and `received-at` — no
     state, no name of an event in its code, and the list of events that nothing read is gone. The events that end a
     turn are DATA of the engine (`agent-events-of-a-turn-end` in `state.tlisp`: `stop`, `turn-complete`,
     `agent-turn-complete`), read by `agent-report-state-of`; the primitive `agent-reports` answers no `state`.
  3. **CLASS "a report counts for the agent that made it"** (F-4, F-11). The merge reads no report of another agent
     on the same terminal (`agent-report-of-agent-p`): neither its state nor its session. The service keeps the session
     of an earlier report only from a report of the SAME agent.
  4. **CLASS "the environment inherited"** (F-2, F-3, F-12). A pseudo-terminal leaves out a setting given as
     `undefined` (`src/core/pty.ts`), and a terminal manager that names no socket gives the two variables as
     `undefined`: an editor started inside a terminal of ANOTHER tmax gives its terminals neither. The helper of the
     rows no longer spreads the two variables of the run into a hook; the witness of absence types them EMPTY, with a
     listener on another socket that receives nothing. The first block of the file makes a private HOME before the
     editor, and a row reads the store under it (the file under the HOME the run came with keeps its time).
  5. **The members of one line each:** a store that cannot be written is said ONCE (F-17, with a row); the asset is
     written again when its place holds another text (`src/editor/api/embedded-asset.ts`, with a row: F-6); the sentence
     of SPEC-502 and the comment of the scripts test say what the table holds — **eighteen** test files outside the
     pieces (thirteen with the three settings, one with the flag, one with free calls, three that pass a string), and a
     pin in the row C-14 reads that sentence against the table by its four ways (F-7, F-15: the grader and the coach
     both said thirteen where the table says eighteen: the sentence was stale before this piece).
  6. **The start of the daemon under the limit of the ROW**: two rows of the block of the daemon were red in their
     `beforeEach` at a load of 59 (`logs/build-r2-1.log`) and green alone at that load (`logs/build-r2-2.log`) — the
     class of M-26, read again. A hook has five seconds of its own; the daemon is started now by the first step of a
     row (`observer()`), under the row's limit. The whole file under a load of 39 to 42: **34 pass, 0 fail** in 130 s
     (`logs/build-r2-4.log`, 31 rows then; the three rows of the store, the mixed group and the blank file came after).
- **What the building of the fix taught, each read in its own log:**
  - A handler of `condition-case` is bound to `null` for the error of a PRIMITIVE (`logs/fix-r2-primitive-2.log`:
    "Received: null" where the message of the refusal was looked for): the rows read the error from the interpreter
    itself, as the editor shows it. For the lead: a defect of the interpreter, out of this piece.
  - The edits are DATA given to the primitive quoted; unquoted they were read as code and called ("Cannot call
    non-function: string").
  - The reader of the edits followed the convention of the rows and of the primitive's own comment (`"at"` followed by
    the keys), not the nested list I had coded.
  - A form of T-Lisp rebuilt by hand three times closed the wrong forms (`logs/fix-r2-installer-1.log` to `-4.log`):
    the depth of the parentheses is READ line by line before the rows run, and the rows do not run on a module that
    does not parse.
  - A group emptied is not a group removed: the first rule took the hook out of its group and left `{"hooks": []}` in
    the file (read in a probe).
  - An edit of a whole group is an element of the array of the EVENT, not the array named by the group.
  - A row of the registry forbids a loop of the shape `for (const [k,v] of X.entries())` before the next `api.set` in
    the file of the API, whatever it feeds: the conversion of a value to JSON lives in a module of its own.
- **The inventories** of the new primitive (red first, `logs/red-r2-inventories-1.log`; green after their lines,
  `logs/fix-r2-counts-1.log`, `logs/neighbours-r2-1.log`): the frozen list 502 → **503**, the callables 1778 →
  **1779** (`command-docstrings-429`: its list `OF_811D` and the titles of S-3 and S-4; `tlisp-repl-393`), the entry of
  the reference (`@deffn Function json-edit-file`, its example RUN as it is written), the entries of `agent-reports`,
  `tmax-agent-hook-path`, `agent-hooks-install` and `agent-of-terminal` brought up to date; `tlisp.info` rebuilt.
- **The mutants**: the list is written again for the code as it is (`GRADE/811d/mutants-list.ts`: **72**, every text
  found once in its file). The walk runs once, at the 9.
- **After the fix** (`logs/neighbours-r2-1.log`, 06:40 to 06:45, the load 5 to 12): **20 of 20 files exit 0** — the
  file of the piece **34 pass, 0 fail** (38,962 ms), `command-docstrings-429` 23 of 0, `tlisp-repl-393` 25 of 0,
  `special-forms-428` 19 of 0, `info-nodes-428` 5 of 0, `description-rules-447` 15 of 0, `editor-api-registry` 12
  of 0, `chore44-baseline-inventory` 7 of 0, `agent-state-manifest-811b` 36 of 0, `agent-list-811c` 21 of 0,
  `daemon-call-guard` 29 of 0, `daemon-call-guard-live` 25 of 0, `daemon-call-guard-scripts` 11 of 0, `-505` 27 of
  0, `-505-doors` 7 of 0, `-505-live` 9 of 0, `cli-launcher` 8 of 0, `default-socket-guard` 15 of 0,
  `server-frame-sync` 9 of 0, `server-rpc-router` 38 of 0.
- **The second batch** (`logs/neighbours-r2-2.out`, 06:46 to 06:58, the load 50 to 70: the fifteen test files that
  use the module of the pseudo-terminal, since its rule changed, and the first readers of the reference): seventeen
  of twenty exit 0 — `alt-chord-399` 40 of 0, `capture-tab-bar-411` 14 of 0, `definition-source-426-real` 2 of 0,
  `help-text-424` 28 of 0, `mode-page-445` 39 of 0, `pty` 5 of 0, `shell-resume-641` 7 of 0, `special-forms-428-real`
  2 of 0, `terminal-repaint-640` 4 of 0, `terminal-view-681` 21 of 0, `variable-page-425` 32 of 0,
  `view-of-next-buffer-420` 21 of 0, `docstring-reader-448` 10 of 0, `manual-keys-470` 6 of 0, `manual-mode-keys-470`
  6 of 0, `architecture-boundaries` 7 of 0. Three were red, each by a LIMIT ("timed out after 5000ms", a hook that
  timed out): `reconnect-tui` 11 pass 8 fail, `search-face-422` 3 pass 20 fail, `selection-face-421` 9 pass 19 fail.
  **Read, not assumed** (lesson 104 of the tab): the same files on a DISPOSABLE COPY of main `1cd8bdd8`
  (`logs/on-main-r2-real-client-1.log`, the load 72 to 92) — `reconnect-tui` red by the same limits (7 timeouts), the
  other two green; on a copy of the committed HEAD `06abd183`, which holds none of the changes of the round
  (`logs/on-head-commit-r2-1.log`, the load 67 to 74) — `selection-face-421` 28 of 0, `search-face-422` 22 pass 1
  fail (a row at 5,071 ms); and on the WORKTREE right after, under the same load (`logs/neighbours-r2-2c.log`, 07:20
  to 07:22, the load 82 to 95) — `search-face-422` 22 pass 1 fail (a row at 5,003.70 ms), `selection-face-421` 27 pass
  1 fail (a row at 5,734 ms): a DIFFERENT row over the limit each time. So they are rows of timing at 5,000 ms, and
  their red is the load's, not the piece's. They run again alone when the machine is quiet.
- **The corrections of F-8 (three lines of this record that said more than their log):**
  - **M-25** said the daemon of tmax received `session-start` with the same session id and named no place where it is
    read: it is read in the PAPERS of the walks (`real-hooks-claude-both-193241.json`, `-193651.json`,
    `-194618.json`: `samples[].agent.session` and `dense[].agent.session` — `5d51d5b6-5127-…`, `4a15fa79-2ee1-…`,
    `e01895f0-6dc9-…`), which the logs do not print.
  - **M-29** said the walk ends the processes Codex leaves, of a walk that did not: **measured again at 07:30**
    (`logs/real-hooks-codex-both-6.log`): the walk's own ending reaches NONE of them (Codex detaches its daemon from
    the tree of the run), and the RUNNER ends them ("ended 2 processes"), as each of the four walks says. The
    sentence of M-29 is wrong where it says "the walk ends them itself now"; the comment of the walk says what it
    does. (In that walk the hooks fired again in both sessions: two lines to herdr's stand-in, the captures 2 then
    3; the turn of the second session had not reported its `Stop` when the walk ended it, under a load of 80.)
  - **M-31** said the load "4.96 to 5.22" was read beside the measure: it was read by the shell of the tab, beside
    the run — the log printed `load averages ?` because the reader of the load in the measure did not trim what
    `uptime` answers. The reader is trimmed; the measure runs again under the lock at the 9 with the load in its log.
- **The third batch** (`logs/neighbours-r2-3.out`, 07:26 to 07:56, the load 48 to 61 — the engine tab's unit suite
  held the lock from 07:37; the readers of the reference and of the help): **19 of 20 files exit 0** —
  `tlisp-reference-469` 30 of 0 (1,099,882 ms under that load), `describe-function` 7 of 0, `apropos-command` 8 of
  0, `server-daemon` 3 of 0, `server-sweep` 18 of 0, `legacy-scaffolding-removed` 8 of 0, `capture-meta-411` 38 of
  0, `capture-size-411` 58 of 0, `daemon-capture-parity` 3 of 0, `help-page-faces` 16 of 0, `helpgrep` 5 of 0,
  `help-mode` 7 of 0, `mx-nested-describe-status` 1 of 0, `info-reader` 6 of 0, `help-quit` 34 of 0,
  `help-scroll-449` 25 of 0, `help-search-451` 18 of 0, `tlisp-standalone-profile` 3 of 0. The twentieth,
  `shell-integration`, was 7 pass 2 fail under the runner of one file, which hands a test no `SHELL` (lesson 104 of
  the tab): **9 pass, 0 fail with the environment of the account inherited** (`logs/shell-integration-r2-here.log`,
  the load 52). (The list of the batch named `apropos-command` twice by a slip of the hand: it ran twice, green both
  times; the count above is of the files.)

## Round 2 — 2026-12-24

- **Head:** `278ebd3d` (eighteen commits from main `1cd8bdd8`). **Grader:** glm-5.4[1m].
- **Tokens:** the prompt 29,225 (116,901 bytes: the spec 6,488, the summary 1,845, the section of round 1 and its
  fifteen findings carried); the verdict 1,285 (5,143 bytes).
- **Verdict:** C-1 to C-9 MET. Fifteen findings carried: all closed (F-8 "its correction line holds one slip":
  F-22). Seven findings, all MINOR. **`GRADE: 9/10` — THE BAR, at round 2** (`GRADE/811d/round-2/grade.md`, 08:09 to
  08:15). The loop stops here.
- **Coach:** none (a 9).
- **The evidence of the round** (on `278ebd3d`): the file of the piece **34 pass, 0 fail** (130,799 ms under a load
  of 38 to 61; `logs/round-2-piece.log`); nineteen neighbours **19 of 19 exit 0** (`logs/round-2-neighbours.log`).
- **The findings and their fix (a commit at the bar, by class):**
  1. **CLASS "an entry of tmax is read by its SHAPE"** (F-19, and F-18 with it). What an installer of tmax writes
     is `sh`, a path between single quotes, and ONE word after them (the agent): `agent-hooks-parts`,
     `agent-hooks-shape-p`. An entry of a person's that names the script in another shape — a redirection after the
     agent, another interpreter, more quotes — is not an entry of tmax and is never touched; the entry of today goes
     beside it. "The entry of today" reads the word before the quotes too. A hook that carries no command is no hook
     of tmax (`stringp` before the split). Rows: three (a hook of the type `prompt`; three entries of the person's
     own by other shapes, kept, with today's beside them; the row of the two stale entries rewritten in the
     installer's real shape). Seen red first (`logs/red-r2b-rows-2.log`: 0 pass, 3 fail).
  2. **The row of the hook without a command found a defect of the build beyond the grader's** (read in a probe):
     a group whose hooks carry no `hooks` array made the form that lists what must go ask `(length nil)` — an
     EMPTY list is truthy in T-Lisp (lesson 5 of the tab). The form skips a group without hooks now.
  3. **The indentation of a file is its own** (F-20): `json-edit-file` writes in the indentation of the file (the
     blanks of its first indented line; two spaces when it has none). Row: a file of four spaces keeps them, and
     every line that was in it is still there, in its order. (The first witness of that row stayed GREEN on the
     defective code — a line "found" at zero after a miss; it was rewritten to end the search at a line not found.)
  4. **A config that is refused leaves the script beside it** (F-21): the script is written first, and it is
     harmless without an entry. The spec and the entry of the reference say so (the grader offered that way).
  5. **The three files of timing on the final code** (F-23): **`logs/neighbours-r2-2b.log`**, 08:11 to 08:13, the
     load falling from 14.6 to 6.0 — `reconnect-tui` **19 pass, 0 fail** (93,850 ms), `search-face-422` **23 pass,
     0 fail** (12,529 ms), `selection-face-421` **28 pass, 0 fail** (13,627 ms); no `timed out` in the log. (The
     run began two minutes after the grader started reading: it could not be in its evidence.)
  6. **A removal reads its operand first** (F-24): the four recursive removals of the file of the piece go through
     one helper (`removePrivate`), which refuses a folder that is not directly under the temp folder of the run.
- **The mutants**: 77, every text found once in its file (five of the new code, with the row that kills each: the
  entry with four quotes went into the row of the person's own for the one no row would have killed).
- **A correction of the correction of F-8 (F-22)**: the first session of the fourth walk is `5d51d5b6-512f-4d9c-
  8080-12bf316e9419` (the paper `real-hooks-claude-both-193241.json`, `samples[].agent.session`; the log `-4`), not
  `5d51d5b6-5127-…`. The cost is measured again in the chain, with the load in its log.
- **Main moved during the round** (to `c72dab54` at 08:21: the search of the REPL's history, and the step 9 of the
  engine): the branch is rebased onto it before the heavy runs of the end, on the head that lands.

## The chain of the end (`e2`) and what it found — 2026-12-24, 08:39 to 10:26; its fixes to `c23307a6`

The loop stopped at round 2 (9). The chain ran ONCE under the lock of the machine on `a3b6f9a7` (twenty commits from
main `c72dab54`): `GRADE/811d/landing/e2-*`. One holder of the lock the whole time, read twice while it ran (ADW881
waited in the queue from 09:41). **Its first start, `e1` (08:36:34), was ended by the tab at 08:38** by the pid of its
take, its start time read first: the walk refused at its first line — the mutant I1 still named the count of the
callables of before the second rebase. The list of mutants is checked again after every rebase.

- **M-34 — the walk of the 77 mutants** (`e2-chain-mutations.log`, 08:39:12 to 09:40:27, the load 32 at its start):
  **73 killed, the control GREEN** (each of the eleven files of rows alone), **4 stood** — H8, T6, S2, I5. Each was
  read in its own log, then measured in a disposable copy of the head outside the worktree (`/tmp/c811d-s-t`, made
  while the chain still ran: no tracked file of the worktree was touched before the chain ended):
  1. **H8 — "the hook ends at a guard with its stdin unread": a row was missing.** The row of the three guards writes
     a payload of a few hundred bytes, which fits in a pipe before the hook ends, so it cannot see it. Measured three
     times by size: on the hook as it is a payload of 2 MB or 8 MB ends its write and the hook exits 0; on the mutant
     the write is refused (`EPIPE: broken pipe, write`) and the hook does not exit 0. **Row**: a payload of 2 MB,
     its write awaited. **Red on the mutant** (0 pass, 1 fail), green on the head.
  2. **I5 — "the entry of the reference names the command wrong": a row was missing.** The file of the piece read no
     manual (the file of the reference, `tlisp-reference-469`, checks no name of this piece). **Two rows**: the four
     entries named EXACTLY (a name that is only the prefix of another is not the entry: `agent-hooks-installx` would
     have passed a search by prefix) and the built `.info` under the head of each line; and nineteen sentences of the
     entries that say what the rows proved. **Red on the mutant** (0 pass, 2 fail).
  3. **S2 — "the policy of the method is not readonly": the row first written for it stayed GREEN on the mutant.**
     The table of the policies of the router is a DECLARATION: no code reads it (the sync calls live in the
     handlers), so the calls alone cannot see a wrong word in it. The row, in `server-frame-sync.test.ts`, reads the
     word AND the calls (zero sync before and after, with a frame and without one). **Red on the mutant** (9 pass,
     1 fail). In that file's fixture the HOME of the account is put back after the editor starts, and the store of
     the reports is written under the HOME the process names at that moment: **the row names its private HOME for
     its calls alone** and resets the service after them.
  4. **T6 — "a setting given as `undefined` reaches the child": STANDS; a check the rows cannot see.** Measured
     (`GRADE/811d/scratch-undefined-env.ts`, `scratch-undefined-pty.ts`): Bun itself leaves a setting given as
     `undefined` out of the environment of the child, with a terminal and without one. The line of `pty.ts` changes
     nothing for the child; it stays as the statement of the contract of the option (its doc says so), and the row
     that proves the contract is the row of the child (`C-1 an editor that names no socket …`).
- **M-35 — the suite** (`e2-chain-suite.log`, 09:40:27 to 10:17:11): **10195 pass, 27 fail**, 10233 tests in 511
  files. **Compared by name with the baseline of `21b450f3`** (`e2-compare-21b450f3.log`: main `c72dab54` has no
  baseline; `21b450f3` is its nearest ancestor that has one, ONE commit before): **17 as on main, 6 gone, 10 new**;
  the ten ran alone in a clone of that tree (made by the chain at `…/T/c811d-21b450f3/m`): none red there. The ten:
  - **Two were the piece's own, and are fixed:**
    - **The method had no class in the scheduler.** `T1 … CC1: the table covers exactly the methods the router
      knows` (`scheduler-owner.test.ts`) was red: the piece had put `agent-report` in the router without a line in
      the table of the classes (`src/editor/runtime/scheduler.ts`, whose comment asks: "a method that is added
      there has to have its class here"). No code reads that table today (the owner of the scheduler comes with
      step 8 of the engine), so the reports were delivered; the scheduler would have known no class for the
      method. **Fix**: `"agent-report": "none"` — no editor: its handler hands the payload to the service of the
      reports (as `confirmation/mediate`). The file of rows counts 26 methods and 28 entries and sends one real
      report. Three mutants: the line taken out, `editor`, `published` (S4, S5, S6) — each red on its row. The
      file was not among the neighbours: it reads the router by its IMPORT, and the search of the neighbours was by
      the name of a file (`router|rpc|protocol|sync|method`).
    - **The line of the count of the callables carried the history TWICE.** `#851: the rename (C-1) … names the
      agenda` was red on `test/unit/tlisp-repl-393.test.ts:429`: each of the two rebases had settled its conflict by
      keeping the line of the branch and appending the rest of the line of main after it (6,794 characters); the
      first copy kept `agenda-spans-of`, a name #851 forbids. **Fix** (`GRADE/811d/line-429-811d.ts`, which
      refuses unless the line is exactly the sentence of the piece, the line of `435eac8c` from its second
      sentence, and the line of main): the line of main with the one sentence of the piece in front (3,730
      characters). The sentence said "the 1782 of main" where main counts 1778: it says now what the row measured.
  - **Eight were rows of the real client or of the runner, red under the load of the suite (67 at 09:48), each run
    ALONE on the head TWICE** (`logs/new-names-alone-1.log`, `-2.log`, 10:42 to 10:49): six files **green twice** —
    `alt-chord-399` 40/40, `definition-source-426-real` 2/2, `hscroll-497-client` 24/24 (its two names),
    `terminal-view-681` 21/21, `at-point-popup-client-807` 9/9, `capture-size-411` 58/58. **`run-bounded.test.ts`
    is red twice alone — on ANOTHER row of its own** ("endTreeOfPid signals neither a group nor a pid of a leader
    whose pid reads as another's": three children too few ended), its row of the suite (SIGHUP, exit 129) green
    alone; **and red twice alone on the same row on the tree of the base** (`logs/run-bounded-on-base-1.log`). The
    branch touches nothing under `scripts/`: a row of chance of that file, as on main.
- **M-36 — the sweep** (`e2-chain-sweep.log`, 10:17:11 to 10:24:09): **66 passed, 1 failed** —
  `eval-47-tabs-viewport-misc.yaml`, at its step "when run inside the tmax repo the github remote resolves"
  (`has-remote` not found): the same playbook at the same step in every sweep of the pieces of this tab (eight logs
  before this one), red on main too (RECORD-811 of piece 1b, RECORD-851). **A fault of the tab beside it**: two runs
  of the file of the piece in the disposable copy (10:22 to 10:24) overlapped the sweep — no tracked file was
  touched, but the load of the sweep was not the sweep's alone; the sweep runs again on the head that lands
  (`s1`, under the lock). The sweep left `daily/2026-12-24.md` and `test-markdown-full.tex` in the worktree (the
  playbook of markdown): both read, each removed by its literal name.
- **M-37 — the typechecks**: `typecheck:src`, `typecheck:test`, `typecheck` exit 0 (10:24:09 to 10:25:36).
- **M-38 — the cost, under the lock, with the load in its log** (`e2-chain-cost.log`, 10:25:36 to 10:25:50; the load
  9.94 / 13.22 / 24.20 at its start, 9.22 / 12.90 / 23.89 at its end; tmax from its SOURCES):
  1. the merge: `agent-reports` of one terminal **14 µs a call** (2000 calls; the store in the memory); ONE read of
     the table of processes by a call of `agent-of-terminal` — 146,623 µs without a report, 170,894 µs with a stop
     report standing (20 calls each; `terminal-facts` of one terminal 149,250 µs);
  2. the daemon answers `agent-report` (200 calls, each answer writing the store): **min 410 µs, median 553 µs, p95
     896 µs**; a ping on the same socket: median 68 µs;
  3. the chain of the hook, five times by name of the client: **by `tmaxclient` 65 to 84 ms**; **by the launcher
     `tmax` 171 to 195 ms** (by `tmaxclient` the first wall time was 565 ms and the four after it 68 to 84 ms; by
     `tmax` the five are within 24 ms of each other).

**After the chain, on the worktree** (the fixes applied by two scripts that refuse what they do not recognise, and
the two files of rows copied from the copy after a diff against the head): `logs/after-chain-1.log` (10:34 to 10:40),
twelve files alone — **eleven exit 0**: the file of the piece **40 pass, 0 fail** (37 rows and the three new ones),
`server-frame-sync` 10/10, `scheduler-owner` 27/27, `tlisp-repl-393` 25/25, `server-rpc-router`, 429, 428, the
registry, the frozen list, `tlisp-reference-469` 30/30, the guard 29/29; `markdown-datatable-851` 48 pass, 1 fail —
its row of the rename GREEN, another row of it red once ("THE REAL PATH … at 100 columns"), then **green twice**
(`logs/after-chain-1b.log`: 49/49, 49/49). **The three typechecks exit 0** (`logs/after-chain-typecheck-*.log`,
10:52 to 10:54). Committed as **`c23307a6`** (twenty-one commits from main).

- **M-39 — the walk on the committed head `c23307a6`** (`landing/w2-walk.log`, the logs `logs/mutations-w2/`, under
  the lock from 11:10:52 to 11:22:49, 10m58s; it waited in the queue behind ADW881 from 10:55:08): **the control
  GREEN on twelve files** (the file of the piece 40/40); **H8 killed** (39 pass, 1 fail), **S2 killed** (9 pass, 1
  fail), **S4 killed** (14 pass, 13 fail), **S5 killed** and **S6 killed** (26 pass, 1 fail each). **T6 stands**, as
  measured (M-34). **I5 stood there, and the cause was the kit's**: the mutant still named its old file of rows
  (`tlisp-reference-469`, which reads no name of this piece); its row was in the file of the piece, where it had been
  seen red at 10:26. Its list is corrected (`[the file of the piece, the file of the reference]`), and one mutant
  was added for each of the other three entries of the reference (I7 `json-edit-file`, I8 `agent-reports`, I9
  `tmax-agent-hook-path`: 83 mutants, every text found once).
- **M-40 — the sweep on `c23307a6`** (`landing/s1-sweep.log`, under the lock from 11:22:38 to 11:28:38, ALONE —
  it waited in the queue behind ADW881 and `w2`): **66 passed, 1 failed (406 s)** — `eval-47-tabs-viewport-misc`
  at its step of the remote of git, as on main and as in the chain (M-36). Its two leftovers removed again by their
  literal names.
- **M-41 — the four mutants of the reference, red on their row**: in the disposable copy that holds the files of
  the committed head (its file of the piece and its `tlisp.texinfo` compared with `HEAD` first), each with the name
  of its entry made wrong: **I5, I7, I8, I9 — 0 pass, 2 fail each** (the two rows of the reference). A first attempt
  to run the four by the tool of the walk WITHOUT the lock (`w3`, 11:29 to 11:49) was ended by its limit of twenty
  minutes: the tool runs the control of twelve files before the mutants it is asked for, and the load was 41 (the
  baseline of main `c72dab54` of another tab ran); nothing of the mutants ran in it, its copy is listed for the
  cleaning. **The same four are queued under the lock as `w4`** (`walk-some`, 11:51:06) behind two runs of the tab
  of #839: its result is the line M-42, added below after the landing.
- **M-42 — the walk `w4` under the lock, on `5b93fc59`** (the head of main after the landing; `landing/w4-walk.log`,
  the logs `logs/mutations-w4/`, 12:44:32 to 12:56:49, 12m17s; it waited in the queue from 11:51:06, behind the
  baseline of main of another tab and two runs of the tab of #839): **the control GREEN on twelve files** (the file
  of the piece 40/40); **I5, I7, I8, I9 KILLED** — each 38 pass, 2 fail in the file of the piece (the two rows of
  the reference). **Five mutants ran for four, and both the fifth and the cause are named here**: the mutant of the
  name of `json-edit-file` had been given the id `I7`, which an older mutant of the list already carried (the frozen
  list of the API lacks the new primitive); the tool of the walk chooses by id, so that older one ran too (killed:
  `chore44-baseline-inventory` 6 pass, 1 fail). The new one is `I10` in the list now, and the check of the list
  refuses an id taken twice (83 mutants, every text found once, no id twice).

## Evidence (written once, at the end)

**Written at 2026-12-24, 11:53. The piece lands at `GRADE: 9/10` (round 2, 08:15).**

- **The heads.** The head of each round is in the section of that round. The chain ran on
  `a3b6f9a7` (twenty commits from main `c72dab54`). **The head that lands is `c23307a6`** (twenty-one commits): the
  head of the chain and ONE commit after it, the one the chain asked for (M-34, M-35).
- **What ran on the head that lands:** the walk of the six mutants the chain left or added with the fix (`w2`:
  five killed, one stands by measure) and its control of twelve files; the sweep once (`s1`: 66 passed, the one
  failure of main); the three typechecks; twelve files alone and the eight new names alone twice; the content
  check of the landing.
- **What did NOT run again on the head that lands, and why: the whole unit suite.** The delta from `a3b6f9a7` (where
  it ran once: 10195 pass, 27 fail, compared by name — M-35) is: one line in the table of the classes of the
  scheduler, which no code reads today and whose ONE reader by import ran alone (green, and red before the line);
  test rows in three files (each ran alone); a comment in an inventory (its file ran alone). No source of the editor,
  of the daemon or of a client changed. (Lesson 75 of the tab: a commit of rows after the chain does not make the
  suite run again; the three typechecks and the files that can see the delta did.)
- **The walk, once, whole**: 77 mutants on `a3b6f9a7` (`e2`): 73 killed, 4 stood — two by a row that was missing
  (written), one by a declaration no code reads (its row reads the word now), one that stands by measure (T6). On
  `c23307a6` (`w2`): the six others killed. The three mutants added after `w2` (I7 to I9) and I5 with its list
  corrected: red on their row in the copy (M-41); `w4` under the lock says it on the head when it is read.
- **Added at 12:59, after the landing** (the piece is `02f75011`, the Status `5b93fc59`; both pushed without force,
  12:00:34 and 12:01:25): `w4` under the lock on `5b93fc59` — the control green on twelve files, **I5, I7, I8, I9
  killed** (M-42). Every mutant of the list is then killed on a head of main but T6, which stands by measure. The
  older mutants not named in `w2` or `w4` were killed in `e2` on `a3b6f9a7`; between that head and `5b93fc59` only
  TWO files that mutants live in changed (`git diff --name-only a3b6f9a7 5b93fc59` against the files of the list):
  the scheduler (its three mutants killed in `w2`) and the inventory `tlisp-repl-393` (its line 429 rewritten; the
  text of its mutant I1 is in the new line, and **I1 was seen red on it**: 24 pass, 1 fail, in a fresh disposable
  copy of the head, 12:59). The three files of rows gained rows and lost none.
- **The real agents** (C-6, C-7): M-25 to M-29 — Claude Code 2.1.329; Codex 0.178.0 with a local stand-in for the
  model, its hooks trusted once by the person.
- **The cost** (C-9): M-38, under the lock, the load in its log.
- **The sweep**: once on `a3b6f9a7` (beside two runs of the tab: M-36) and once alone on `c23307a6` (M-40): the same
  66 passed and the same one failure, `eval-47` at its step of the remote of git, red on main.
- **The names of the suite against the baseline of main** (`21b450f3`, one commit before main): 17 as on main, 6
  gone, 10 new — two the piece's and fixed, eight rows of chance (M-35).
- **Not measured**: a turn of Codex on the model of the account (Q-5); the compiled binary (the cost ran from the
  sources; `tmaxclient` is not on the PATH of the account, so the hook goes through the launcher, 171 to 195 ms a
  report).
