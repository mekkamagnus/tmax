# SPEC-811 — the hook: the agents report themselves (#811, piece 3)

- **Issue**: [#811](https://github.com/mekkamagnus/tmax/issues/811) — piece 3 of it. The pieces before:
  [SPEC-811-agent-of-terminal.md](SPEC-811-agent-of-terminal.md) (landed `d130172b`),
  [SPEC-811-agent-state-by-manifest.md](SPEC-811-agent-state-by-manifest.md) (landed `630270e4`) and
  [SPEC-811-the-list-of-the-agents.md](SPEC-811-the-list-of-the-agents.md) (landed `c11a2d12`), whose contract this
  piece reads. The order of the pieces from 2026-12-23 at 02:34: the list, **the hook (this piece)**, the 17 rules
  dropped ([#884](https://github.com/mekkamagnus/tmax/issues/884)), the `*Agents*` buffer.
- **Status**: planned (2026-12-23, 17:55). In grading, branch `issue-811-d`.
- **Branch**: `issue-811-d`, from `origin/main` `7e3f8379`; rebased onto `1cd8bdd8` on 2026-12-24 at 05:13, before its first
  round (RECORD-811, M-33).

## Goal

An agent that runs in a terminal of tmax can report itself, the model of herdr's integrations: a small hook script
(one by agent) that the agent calls at the start of its session and at the end of a turn writes the session id and
the lifecycle event to the socket of the daemon of tmax. A listener on the daemon receives the report, keeps it
(persisted, so a session is found again after a restart of the daemon), and hands it to the engine of piece 1b:
when a report carries a state, that state is answered instead of what the screen rules read; without a report — an
agent without a hook, a hook that did not fire, a plain program — the screen rules of piece 1b stand as the
fallback, unchanged. The hooks are installed by a command of tmax (`agent-hooks-install`), which appends entries of
its own beside the entries that are there (herdr's) and never touches them: each hook writes to the socket its own
integration names, and neither reads the other. The piece is measured on real Claude Code AND Codex, a turn each,
the state read from the report beside the state read from the screen, in a terminal of tmax.

## Decisions of the user (the comments of the issue and WHICH713-ORDER.md)

1. 2026-12-22, about 13:37 (Q-6 of piece 1b, "The way herdr does (Recommended)"): the identity of an agent is the
   program a terminal runs; the state is what it draws, by rules in a manifest of data; **when an integration also
   reports state, the report WINS over the screen**; no "exited" agent is kept in a list.
2. 2026-12-23, about 02:34 ("go with the recommendation"): the hook by which the agents report themselves is the
   piece right after the list — this piece: hook scripts by agent (`claude`, `codex`; `pi` to be checked), called
   at the start of the session and at the end of a turn (Claude Code: `SessionStart`, `Stop`;
   `SubagentStop` ignored as herdr does; Codex: its `notify` hook); a listener on the daemon hands the report to
   the engine of piece 1b; the report wins over the screen when it is there; the session id is kept by the daemon;
   the conflict with herdr's hook is decided and pinned — a hook of tmax is installed by a command of tmax
   (`agent-hooks-install`), writes ONLY to the socket tmax names, and both hooks live side by side, **measured
   once on a real Claude Code**; measured on real Claude Code AND Codex, a turn each.

## Design

- **The facts layer (TypeScript)**.
  - `src/editor/api/agent-reports.ts` — the service (the seam of `confirmation-service.ts`: one singleton the
    daemon handler writes and the T-Lisp primitives read). It holds the socket path of its daemon and the reports:
    per terminal id, the newest report of each kind — the session binding (agent, session id, received-at) and the
    newest event that maps a state. It loads at start and saves on every report, atomically, to
    `${HOME}/.config/tmax/agent-reports.json` (the convention of `last-workspace`). **The daemon keeps agent,
    session id, event and received-at — nothing else of the payload** (a transcript path is not kept).
  - The server names its socket to the service at start; the new RPC method `agent-report` (params: `agent`,
    `terminal`, `payload` — the stdin of the hook, unparsed) parses the payload (Claude Code: `session_id`,
    `hook_event_name`; Codex notify: `type`), records it and answers ok. `SessionStart` (and Codex's session
    event) binds the session; `Stop` (and Codex's turn-complete) maps the state `done`; every other event is
    recorded and maps nothing. A payload that is not JSON, or no `agent`/`terminal`: the error of params.
  - **The terminal names its daemon in its environment**: `TMAX_AGENT_SOCKET` (the socket path) and
    `TMAX_AGENT_TERMINAL` (the terminal's id), set at spawn by `TerminalManager.createTerminal` from what the
    editor hands it. A daemon that names nothing sets nothing (an editor built without the service carries no
    env — the default of every editor that is not a daemon).
  - The client verb: `tmaxclient --not-private --agent-report --agent <name> --terminal <id>` reads its stdin
    and sends ONE `agent-report` request. The hook script never parses anything. `--not-private` is the hook's
    admission that it means the daemon that named its terminal (the guard of #502 would otherwise refuse a call
    whose socket is the default one — a terminal of the user's own editor).
    **The launcher `tmax` hands `--agent-report` to the client's door**, as it hands the diagnostic flags, and
    starts nothing (read at the build, RECORD-811, M-23: on a machine where tmax is installed no `tmaxclient` is on
    the PATH, only `tmax`, and the launcher refused the verb). It is the fourteenth guarded verb of the launcher.
- **The hook script**: `hooks/agent-report.sh` in the tree — ONE script, the agent as its argument, herdr's shape.
  Its guards: `TMAX_AGENT_SOCKET`, `TMAX_AGENT_TERMINAL`, the agent argument, a client of tmax on PATH
  (`tmaxclient`, else the launcher `tmax`); any absent:
  exit 0, nothing written — **the installed hook is harmless outside a terminal of tmax**, which is what makes the
  side-by-side with herdr safe. Embedded in the binary like the MCP bridge (`--asset` in `build:tmax`), extracted
  once to `~/.cache/tmax/` in compiled mode (the seam of `tmax-mcp-bridge-path`: a primitive
  `tmax-agent-hook-path`; source mode points into the tree).
- **The logic layer (T-Lisp)**.
  - The engine (`state.tlisp`) merges: `agent-fact-of` reads the report of the terminal. A session binding puts
    `session` on the fact. A report state (`done`) is the status answered **while the report is the newest
    signal**: a newer report wins; the screen rules take back when the terminal has output newer than the report
    (`output-ago` smaller than the report's age). No report, or a report that maps no state: the screen rules
    answer, as piece 1b built them.
  - `agent-hooks-install` (`src/tlisp/core/agents/hooks.tlisp`, the module `editor/agents/hooks`; an M-x command,
    no key): writes the script beside the agents' own config (claude `~/.claude/hooks/tmax-agent-report.sh`,
    codex `~/.codex/hooks/tmax-agent-report.sh`; the folder made when absent; the script copied from
    `tmax-agent-hook-path`), and appends its entries into `~/.claude/settings.json` and `~/.codex/hooks.json`
    (`read-file-content` → `json-read-from-string` → append entries of its own → `json-encode` →
    `write-file-content`): claude `SessionStart` and `Stop`; codex the events codex actually fires (measured at
    the build; its `notify` is used only if its hooks.json carries no turn-end — the order names notify).
    **Each entry names the script by its ABSOLUTE name** (`file-realpath` of the script just written): a `~`
    between the quotes of a command is expanded by the file primitives of tmax alone, not by the shell of an agent
    (read at the build, RECORD-811, M-24: the first installer wrote `sh '~/.claude/hooks/tmax-agent-report.sh'`).
    An entry of tmax that is already there is not added twice (a second install changes nothing); entries of
    another integration are never touched.
  - `agent-reports` (primitive): the reports as facts — `(agent-reports)` the list, `(agent-reports id)` one or
    nil. Each: terminal, agent, session (or nil), event, state (or nil), age (ms since received).
  - **pi is checked at the build** (its extension events, herdr's pi integration as the example): what pi offers
    is wired, what it does not is said in the record; nothing is installed for pi without both lifecycle points.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | A terminal of a daemon that names its socket carries `TMAX_AGENT_SOCKET` and `TMAX_AGENT_TERMINAL` in its shell's environment; an editor that names none carries neither | `test/unit/agent-hooks-811d.test.ts` rows (the shell writes `env` to a file in its private home; the file read) |
| C-2 | The hook script with the environment set and hook JSON on stdin delivers a report the daemon keeps — `(agent-reports)` answers terminal, agent, session, event; with the environment unset it writes nothing (exit 0) | the same file, rows (the script run as a process with stdin) |
| C-3 | The report wins over the screen: a terminal whose manifest reads `working` but whose newest report is `done` answers `done` while the terminal is quiet; output newer than the report hands back to the screen rules; a session binding puts `session` on the fact; no report: the fact as piece 1b built it | the same file, rows through the real editor |
| C-4 | The daemon keeps the session across a restart: a report delivered, the daemon stopped and started again on the same socket, `(agent-reports)` answers the same session | the same file, a row with two servers on one store file under a private HOME |
| C-5 | `agent-hooks-install` appends beside what is there: with herdr's entries in the fixtures (a private HOME), after the install herdr's entries are unchanged and tmax's are there; a second install adds nothing; the script files exist | the same file, rows (the fixtures read back) |
| C-6 | Real Claude Code in a terminal of tmax, a turn: the state from the report beside the state from the screen, and herdr's hook firing beside tmax's (both sockets get their reports; neither reads the other) | `(record)` — the measure and its capture in the record |
| C-7 | Real Codex in a terminal of tmax, a turn: the state from the report beside the state from the screen. Measured with a LOCAL STAND-IN for the model (no credential of the account: Q-5); a turn on the model of the account is the user's to allow | `(record)` |
| C-8 | The inventories and the manuals: every new callable in the four inventories; the reference entries and the section of the manual | the neighbour rows green (`command-docstrings-429`, `tlisp-repl-393`, the frozen list, the registry, `424`, `425`, `469`, `470`) |
| C-9 | The cost: the merge reads the reports where the list reads the agents (the opening cost as piece 2 measured it: a read of the store, no process table added), and the daemon answers `agent-report` in milliseconds | `(record)` — the measure under the lock |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| Agents wired by the piece | 2 (`claude`, `codex`); pi checked at the build | the design; herdr's integrations as the model |
| Hook events consumed | claude `SessionStart`, `Stop` (`SubagentStop` ignored); codex session start + turn end (hooks.json, or notify — measured at the build) | the hook wiring of the install |
| Files the piece touches | `src/core/terminal-manager.ts` (env), `src/editor/api/agent-reports.ts` (new), `src/editor/api/agent-ops.ts` (no change expected), `src/server/rpc/types.ts` + `src/server/rpc/handlers/agents.ts` (new) + the router set + the server wiring, `src/client/cli.ts` (the verb), **`src/cli/launcher.ts` (the verb in its pass-through: no auto-start; its fourteenth guarded verb, pinned by `daemon-call-guard` and `daemon-call-guard-live` and by the census of SPEC-502 — RECORD-811, M-23)**, `package.json` (the asset), `hooks/agent-report.sh` (new), `src/tlisp/core/agents/state.tlisp` (the merge), `src/tlisp/core/agents/hooks.tlisp` (new), `rules/daemon-client.md` (the method table), the four inventories, `docs/tmax/tlisp.texinfo` + `docs/tmax/tmax.texinfo` (+ their `.info`); **read at the build (RECORD-811, M-19, M-20)**: `src/cli/daemon-call-guard.ts` (the three flags of the verb classed: `--agent-report` guarded, `--agent` and `--terminal` modifiers), the four test files that pin the sizes of its lists, and the census of SPEC-502 (its two rows say what the code holds) | the design above; the readers of the seams |
| New callables (the inventories) | `agent-reports` (primitive), `agent-hooks-install`, `tmax-agent-hook-path` (primitive), plus the defuns of the hooks module that are exported | `rg -n 'api.set\|defun'` at the build |
| Files that read the whole tree (the neighbours before round 1) | 429, 393, the registry, the frozen list, 428, 447, 469, 424, 425, 445, 448, 470, 428-info-nodes — every one run ALONE on the branch BEFORE its first round | lesson 112 of the tab; `rg -l 'page\|help\|apropos\|describe\|info\|manual\|reference\|standalone\|inventory\|docstring\|registry' test/unit` |
| Neighbours of the seams | TEN by name: `architecture-boundaries`, `test-suite-contracts`, `daemon-call-guard`, `daemon-call-guard-live`, `daemon-call-guard-scripts`, `daemon-call-guard-505`, `-505-doors`, `-505-live`, `server-rpc-router`, `server-frame-sync`; and `description-rules-447` (its name matches no word of the search of the whole-tree readers, so that search does not find it). **Since the launcher routes the verb (RECORD-811, M-23): every test file that reads `src/cli/launcher.ts` or `src/main.ts` — twenty by `rg -l`** (`cli-launcher`, `cli-launcher-daemon-dir`, `default-socket-guard`, `stop-sequence`, `stop-sequence-deps`, `capture-size-411`, `capture-tab-bar-411`, `capture-meta-411`, `adw-launch`, `server-daemon`, `server-sweep`, `legacy-scaffolding-removed`, `terminal-view-681`, `terminal-repaint-640`, `shell-resume-641`, `chore44-baseline-inventory` beside the five of the guard) | the files that read the changed surfaces: `ls test/unit \| grep -E 'architecture-boundaries\|test-suite-contracts\|daemon-call-guard\|router\|rpc\|protocol\|sync\|method'`; `rg -l 'src/cli/launcher.ts\|src/main.ts' test/unit` |

## Open (proposals, until the user decides)

- **Q-1 (asks)** The precedence of a report. (a) The newest signal wins: a newer report beats the screen, and
  output on the terminal newer than the report hands back to the screen rules (no state machine — herdr's
  "a blocker remembered, a working seen" is out of this piece). (b) A report wins until the next report of the
  same terminal; the screen never takes back within a session. Recommended: (a). State: open — built on (a).
- **Q-2 (asks)** The events of Codex: hooks.json carries `SessionStart` (herdr wires it); whether it fires a
  turn-end (`Stop`) or only the classic `notify` does is measured at the build, and the wiring uses what codex
  actually fires (both: hooks.json, one mechanism; hooks.json without a turn-end: `notify` for the turn-end).
  Recommended: as said. **Measured in part (RECORD-811, M-13)**: Codex 0.178.0 on this machine has a hooks system
  of its own — `~/.codex/hooks.json`, the SAME shape as the file of Claude Code, its events named in CamelCase
  (`SessionStart`, `Stop`, `PreToolUse`, `PostToolUse`, `UserPromptSubmit`, read from `[hooks.state]` of its
  `config.toml`) — so the wiring is `SessionStart` and `Stop` for BOTH agents, one mechanism, and `notify` is not
  used. **What is NOT measured yet**: what the stdin of a Codex hook holds (the key of its session id, the key of
  its event), and that Codex fires `Stop` in a real turn. Both are read in the measure of C-7 on the real agent;
  until then the payload of Codex is read by the keys of Claude Code and by `type`. **ANSWERED BY THE MEASURE (RECORD-811,
  M-29)**: the stdin of a hook of Codex 0.178.0 carries `session_id`, `hook_event_name` (`SessionStart`, `Stop`),
  `transcript_path` and `cwd` — the keys of Claude Code — and `turn_id` on Stop; Codex fires `Stop` at the end of a real
  turn. So the wiring is `SessionStart` and `Stop` for BOTH agents, and the service reads Codex by the keys of Claude
  Code rightly. State: CLOSED by the measure — built as said.
  **Codex keeps a TRUST by hook** (`trusted_hash` in `[hooks.state]`, and `~/.codex/.hook-trust`): an installer
  that rewrote a script or a config that were already right would ask the user for the trust again. So the
  installer WRITES NOTHING when there is nothing to add — the script included (RECORD-811, M-14).
- **Q-3 (asks)** pi: its extension events are checked at the build; wired only if both lifecycle points exist.
  Recommended: as said. State: open.
- **Q-4** The store file (`~/.config/tmax/agent-reports.json`) and its shape. Recommended: leave. State: open.
- **Q-5 (asks)** The model of the turn of Codex in the measure of C-7. **Measured (RECORD-811, M-29)**: Codex 0.178.0
  starts no session with a login whose refresh token was taken out (its screen of login), and a copy of the login
  whole can turn the login of the account (its token is refreshed and rotated); the `OPENAI_API_KEY` of the
  environment of the account is a credential the tab was not given for this. (a) The real Codex with a LOCAL
  STAND-IN for the model: its TUI, its hooks and a real turn, the model a server of the walk that answers one word —
  no credential used, nothing leaves the machine; (b) a turn on the model of the account, in a private HOME: the
  login of the account copied whole, or its API key; (c) the user runs one turn by hand in a terminal of tmax after
  the landing. Recommended: (a) is the measure of this piece; (c) once at the landing if the user wishes. State:
  open — built on (a).
- **Q-6 (asks)** The hook holds the end of a turn of the agent for the length of its own chain. **Measured (RECORD-811,
  M-28)**: Claude Code draws its screen again only after its Stop hooks end — the last output of its terminal came
  2.05 s after its Stop hook ran with the hook of tmax, and 0.58 s BEFORE it without; the chain of the hook was 2.0
  to 2.2 s in the walks (under their own load), and the chain of the hook is 146 to 155 ms in a tree of sources on a
  quiet daemon (RECORD-811, M-31; compiled: not measured). (a) The hook stays synchronous, as herdr's is: the report is in the
  store before the agent goes on, and the agent waits for it; (b) the hook returns at once and its client delivers
  in the background. Recommended: (a). State: open — built on (a).

## Out of this piece

- The virtual rows of the ended in the list: the user's word of 2026-12-22 stands ("No 'exited' agent is kept in
  a list"); the possibility the piece-2 spec left under its Q-1 stays closed.
- The `*Agents*` buffer and its slow timer (piece 5); the 17 dropped rules (piece 4, #884).
- Acting on a report (ending a terminal, resuming a session by its id): the family of #702.
- The state machine of herdr (a blocker remembered, a working seen): a report of this piece carries no state
  machine; the mapping is the two events.
- The agents reporting more than the two lifecycle points (per-tool events, permission requests): later.
- **pi**: it has both lifecycle points, by a TypeScript extension it loads from `~/.pi/agent/extensions/`
  (`pi.on("session_start")`, `pi.on("agent_settled")`) — a third mechanism, not a hook file. Not wired here; whether
  it is its own piece is Q-3 (RECORD-811, M-16).
- **A row of the file of piece 2 is red in the worktree of this tab and green from a copy of the same commit**
  (`agent-list-811c.test.ts`, "C-4, C-5, C-6 through the real client"): green five times from a disposable copy
  (main three times; this branch at `80f0942f` and at `81f08581`), red four times in the worktree — at a load of
  11 too. It reads how the shell echoed one long line on the terminal behind the prompt. Not the commits of this
  piece, not the load; what the place changes is not found (RECORD-811, M-17). For the lead.
- **A Claude Code that reads its settings from another folder** (`CLAUDE_CONFIG_DIR` set): the installer writes
  `~/.claude/settings.json` whatever that variable names (not measured).
- **A home folder whose name holds an apostrophe**: the entry of the hook quotes the path between single quotes, as
  herdr's entry does; `sh` would read it as two words (not measured).
- **The first screens of Codex read `idle`** by the fallback of the screen rules (measured, RECORD-811, M-29: its
  screen of login, nothing selected), where the first screens of Claude Code read `blocked` by three rules of piece
  1b: for piece 4 (#884). For the lead.
- **The hook reaches the daemon by `tmax` where no `tmaxclient` is on the PATH** (RECORD-811, M-23): the binary the
  lead installed must be built again after the landing for the verb to be known to it; until then the hook ends 0
  and writes nothing.

## Where the rest is

- The record of the run: `RECORD-811-the-agent-hooks.md`.
- The order of the tab: `WHICH713-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/811d/` (not committed).
