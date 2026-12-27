# SPEC-888 — pi reports itself to the editor: a TypeScript extension, installed by the same door as the hooks (#888)

Status: at 9 (round 1) on 2026-12-27 at 15:45 — landing by the tab on main `fe512888b` (the head that lands `4d0f76874`, rebased twice: the Evidence of the rebased head is in RECORD-888). Round 1: C-1 to C-9 MET, six findings MINOR, fixed or corrected after the round; one of them found a defect of the compiled binary on main (RECORD-888, M-16). On the head that lands: the unit suite once (10,975 pass, 35 fail: 23 as on main, 12 new and green alone on both trees; no row of the piece red), the sweep (72 passed, 1 failed: the failure of main), the built binary 5 pass, the walk 33 killed and 2 equivalent, then the lighter set after the second rebase (RECORD-888, the Evidence)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-888-pi-reports.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

The agent pi reports itself like Claude Code and Codex do since the third piece of #811: at the start of its
session and at the end of a turn it writes the session id and the lifecycle event to the socket of the daemon of
tmax, and the engine answers from that report while it is the newest signal of its terminal. pi has no hooks
in its settings: the two points are events of a TypeScript extension that pi loads from its folder of
configuration. So the piece is a third mechanism of the same hook: ONE extension in the tree
(`hooks/pi-agent-report.ts`), written by `agent-hooks-install` under `~/.pi/agent/extensions/` — the same
door as the hook script, under the trust of the user — beside the extensions that are there, which are never
touched. Its report has the keys the report of a hook has (`session_id`, `hook_event_name`: `SessionStart`
at the start, `Stop` at the end of a turn), so the daemon, the service of the reports and the engine read it
with no change. Outside a terminal of tmax the extension starts nothing. No command and no primitive is
added: `agent-hooks-install` installs the third agent, and `tmax-agent-hook-path` names the extension when
it is asked for pi. Measured on the real pi in a terminal of tmax, with no prompt sent to a model.

## Decisions of the user

- 2026-12-22, about 13:37 (Q-6 of piece 1b of #811, "The way herdr does"): the identity of an agent is the
  program a terminal runs; **when an integration also reports state, the report WINS over the screen**.
- 2026-12-23, about 02:34 ("go with the recommendation", piece 3 of #811): the hook by which the agents
  report themselves is called at the start of the session and at the end of a turn; a hook of tmax is
  installed by a command of tmax (`agent-hooks-install`), writes ONLY to the socket tmax names, and lives
  beside the hook of another integration (herdr's).
- 2026-12-23 (the comment of the issue #888 that filed it, "Filed by the lead from the lines of a tab"): pi
  reports itself like the others — an extension written and installed by the same door as the hooks, under
  the trust of the user; **an installer that writes into the HOME of the user is run by a tab ONLY under a
  private HOME; a tab never answers a prompt of trust in the pane of the user.**

## Design

- **The extension**: `hooks/pi-agent-report.ts` in the tree — a module pi loads as it is (its factory
  exports nothing else). It subscribes to the two points of the API of pi, `session_start` and `agent_settled`
  (the end of a turn as herdr's integration of pi reads it), and reports through the door the hook script
  uses: the client of tmax found by name on the PATH (`tmaxclient`, else the launcher `tmax`), called with
  `--not-private -s <TMAX_AGENT_SOCKET> --agent-report --agent pi --terminal <TMAX_AGENT_TERMINAL>` and the
  report on its stdin. The guards are the guards of the script — the socket of the terminal, its id, a client
  on the PATH: without one nothing is started. A client that fails never fails pi. The extension imports
  nothing from the package of pi (the part of the API it reads is declared in the file: an import of type only
  would be erased, an import of value would tie the file to an installation), and it bakes no path: the script
  is not called by it. Each handler awaits its client, as the hook of the other agents is synchronous: the
  report is in the store before pi goes on (Q-6 of piece 3, built on (a)).
- **The place of the extension**: the seam of the hook script. `(tmax-agent-hook-path)` answers the script, as
  today; `(tmax-agent-hook-path "pi")` answers the extension — in the tree when tmax runs from its sources,
  beside the cache of the binary at `~/.cache/tmax/pi-agent-report.ts` when tmax runs compiled (an asset of
  the binary under its BASENAME, written again when the binary carries another text; the script is read under its
  basename too since round 1 — RECORD-888, M-16). No new callable.
- **The installer** (`src/tlisp/core/agents/hooks.tlisp`): after claude and codex, pi — when `pi` is on the
  PATH (`exec-lookup`: a program that is not installed gets no folder in the HOME). The folder
  `~/.pi/agent/extensions/` is made when absent; the extension is written only when it is not there or is not
  the one of tmax (a second install over the files of the first changes nothing); a file of another name
  beside it is never touched. When pi is not on the PATH the message of the command says so, and claude and
  codex are installed as before. The `~` is expanded by the file primitives against the HOME of the editor
  (a private HOME in a test).
- **What does not change**: the service of the reports (`agent-reports.ts`), the client verb, the engine
  (`state.tlisp`: the report of `pi` counts for the program `pi`, `stop` maps `done`, `session-start` binds the
  session), the launcher. The binary the lead builds embeds the extension beside the script.
- **The manuals**: the entries of the reference for `agent-hooks-install` and `tmax-agent-hook-path`, the
  sentence of the manual of the editor, the line of the verb in `rules/daemon-client.md`.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | Under a private HOME, with `pi` on the PATH, `agent-hooks-install` writes the extension of tmax under `~/.pi/agent/extensions/`, the text of the asset; a file of another name beside it is not changed; a second install over the files of the first changes nothing; an older extension of tmax is replaced and nothing else is touched | `test/unit/pi-reports-888.test.ts`, the rows of the installer (the fixtures read back, the times of change read) |
| C-2 | The extension answers the two lifecycle points through the API of pi, a row by point: `session_start` reports `SessionStart` with the session id pi hands; `agent_settled` reports `Stop` with it — through the client of tmax, started with the arguments of the hook | the same file, rows with a fake `pi` and a stand-in client on the PATH (the real spawn) |
| C-3 | A report of the extension has the keys the report of a hook has: delivered through the real client to the daemon, `(agent-reports id)` names pi, its event and its session; a terminal that runs a program named `pi` is the agent `pi` with that session, and a `Stop` of pi answers `done` by `report:stop` | the same file, rows through the daemon of the process |
| C-4 | Real pi in a terminal of tmax, started under a private HOME and a private folder of configuration (`PI_CODING_AGENT_DIR`), with an environment of its own: after the start of its session the report of the start is on the daemon and the list of the agents shows pi for that terminal through the real client; no prompt is sent to a model; the row ends pi by a pid the run owns | the same file, the row of the real client — skipped, with its reason printed, where pi is not on the PATH (a skip is never a pass) |
| C-5 | With pi not on the PATH: the installer says so for pi, installs claude and codex, and writes nothing under `~/.pi` | the same file, a row with a double of `exec-lookup` in the editor of the row |
| C-6 | The guards: without the socket of the terminal, without its id, without a client on the PATH, the extension starts nothing; a client that fails never fails pi | the same file, rows with canaries |
| C-7 | The extension is an asset of the binary beside the script, and `(tmax-agent-hook-path "pi")` answers it in the tree; a name it does not know is refused, nothing written | the same file, a row; the build line of `package.json` |
| C-8 | The reference and the manual say what the rows proved; the `.info` is built from them; no callable is added (the inventories keep their counts) | the same file, rows of the reference; the readers of the inventories green |
| C-9 | The measures: the end of a turn of a real pi (a local stand-in for the model: no token, nothing leaves the machine); the time from an event of pi to the report on the daemon; the runs of the end | `(record)` — the entries of the record, judged at each round and at the end |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| Agents wired by the installer | 3 (`claude`, `codex` by a hook script and a hooks array; `pi` by an extension) | `agent-hooks-install` in `hooks.tlisp` |
| Lifecycle points of pi consumed | 2: `session_start` → `SessionStart`, `agent_settled` → `Stop` | `EVENTS` in `hooks/pi-agent-report.ts`; `docs/extensions.md` of pi 0.82.1 |
| New callables | NONE. `agent-hooks-install` and `tmax-agent-hook-path` change (the second takes an optional agent) | `rg -n 'api.set\|ops.set\|defun' hooks.tlisp, tlisp-api.ts` |
| Files the piece touches | `hooks/pi-agent-report.ts` (new), `package.json` (the asset), `src/editor/tlisp-api.ts` (the optional argument), `src/tlisp/core/agents/hooks.tlisp`, `docs/tmax/tlisp.texinfo` + `tmax.texinfo` (+ their `.info`), `rules/daemon-client.md`, `test/unit/pi-reports-888.test.ts` (new), the table of the tests that start a door (`daemon-call-guard-scripts`, its census and its count) | the design above |
| Neighbours of the seams | `agent-hooks-811d` (the installer and the entries of the reference it reads), `agent-list-811c`, `agent-state-manifest-811b` (the folder of the agents holds `hooks.tlisp` as CODE), `command-docstrings-429`, `tlisp-repl-393`, `editor-api-registry`, `chore44-baseline-inventory`, `special-forms-428`, `description-rules-447`, `tlisp-reference-469`, `daemon-call-guard-scripts`, the census of SPEC-502, the readers of `package.json` and of `src/editor/tlisp-api.ts` | `rg -l 'agent-hooks\|tmax-agent-hook-path\|bin/tmaxclient\|build:tmax\|tlisp-api.ts' test/unit` |

## Open (proposals, until the user decides)

- **Q-1 (asks)** The form. (a) ONE extension in the tree, installed by `agent-hooks-install` under the trust
  of the user; (b) a script of its own and a command of its own. Recommended: (a). State: open — built on (a).
- **Q-2 (asks)** The two points: `session_start` and `agent_settled`, as herdr's integration of pi wires
  them. `agent_end` fires before pi's retries and follow-ups; `agent_settled` when nothing more comes.
  Recommended: as said. State: open — built as said.
- **Q-3 (asks)** How the extension reaches the daemon: (a) by the same door as the script — the client found
  by name on the PATH, with the guards of the script, nothing baked into the file; (b) the extension runs the
  hook script, whose path the installer writes into it; (c) the extension speaks to the socket itself.
  Recommended: (a): (b) bakes a path that moves with a tree of sources, (c) writes the protocol a second
  time. State: open — built on (a).
- **Q-4 (asks)** Whether a handler of pi waits for its client. (a) It awaits the client: the report is in the
  store before pi goes on, as the synchronous hook of the other agents (the end of a turn is seen `done`
  before pi draws its screen again); a daemon that hangs holds pi for the client's own timeout, as it holds
  the other agents. (b) It returns at once and the report lands in the background: pi never waits, and on a
  redraw of pi within a few milliseconds the `done` of the end of a turn is never seen (the measure of Codex:
  27 to 37 ms). Recommended: (a). State: open — built on (a).
- **Q-5 (asks)** A pi that reads its configuration from another folder (`PI_CODING_AGENT_DIR`): the installer
  writes the default folder, so that pi does not load the extension. Measured: with the variable set, pi
  writes NOTHING under HOME. (a) Leave, named here as the hooks name `CLAUDE_CONFIG_DIR`: the editor has no
  primitive that reads the environment of its process, and nobody is known to run pi so; (b) the installer
  honours the variable (it needs that primitive). Recommended: (a), and (b) as its own piece if a user runs pi
  so. State: open — built on (a).
- **Q-6 (asks)** How the installer knows that pi is installed: (a) `exec-lookup "pi"` — the PATH of the
  daemon when it STARTED (Bun reads it then; an editor started without the PATH of a login shell says that
  pi is not installed); (b) install whatever is on the PATH, as for claude and codex. Recommended: (a) — an
  extension is code pi runs at every start, and a program that is not installed leaves no folder in a HOME.
  State: open — built on (a).
- **Q-7 (asks)** The row of the real pi needs the program. pi is on the PATH of a shell that sourced nvm and
  not on the PATH of the shell of a tab (RECORD-888, M-8). (a) The row looks on the PATH of the run, then among
  the versions of nvm under the HOME of the run — the NAMES of its files alone — and, where neither names one, it is
  skipped and prints its reason; under the private HOME of the wrapper of the suite no `.nvm` is found, so there the
  row is SKIPPED and runs alone only (M-12); (b) a variable of the environment names the pi of the machine;
  (c) the row reads the home of the ACCOUNT (as the guard of the daemon does) and runs in the suite too. Recommended:
  (a) — a skip is never a pass and is printed; (c) would start the real pi in every full suite. State: open — built
  on (a).
- **Q-8** The two other agents of the installer are installed whether they are on the PATH or not (as piece 3
  built it); pi alone is looked up (Q-6). Recommended: leave — changing the two others is another piece.
  State: open.

## Out of this piece

- The other agents that report by another mechanism.
- The reading of the state of pi from its screen beyond what the manifest of herdr carries (the 17 rules of
  #884); the row that is green from a copy and red in a worktree (#889).
- A key for the installer: it is `M-x agent-hooks-install`, run by the user.
- A turn of pi on the model of the account: the measure of C-9 is made with a local stand-in; a turn on a
  real model is the user's to make.
- **A pi that reads its configuration from `PI_CODING_AGENT_DIR`** (Q-5): its extension is not written.
- **The first screens of pi read `idle`** by the fallback of the screen rules (measured: its prompt, with a
  model selected and no key): for piece 4 (#884), with the screens of Codex.
- **pi prints two lines before its screen when `PI_OFFLINE` is set** (`fd not found. Offline mode enabled,
  skipping download.`, `ripgrep not found. …`): a terminal of tmax that runs pi with the variable holds them
  above its screen. For the lead: whether pi without the variable downloads the two programs, and where to,
  was not measured (the row never runs pi without it).
- **Ctrl+D typed through `shell-send` did not end pi in the row of the real pi, nor after a turn** (RECORD-888,
  M-9 and its correction M-15), where it ends pi in a pseudo-terminal of its own and in a terminal whose view stays
  shown. The cause is not found. For the lead.
- **The binary the USER runs fails `M-x agent-hooks-install`** (read from `/usr/local/bin/tmax`, the build of
  `9ef7ce59f`: RECORD-888, M-16): the primitive read its asset under a folder of the tree that the binary does not
  have. The piece mends the primitive; the binary is built again by the lead at the landing.
- **`binary-info-332` is red with the `bun` 1.3.9 of the PATH of a tab**, on main as on the branch
  (`ModuleNotFound resolving "./src/tlisp/core"`); green with the 1.4.5 of the orders (RECORD-888 M-11). For the
  lead.
- **The rule `tmax-*` of `.gitignore` ignores any file named `tmax-…`** (RECORD-888 M-10): a file of the tree can
  never take the name an installed file has here. For the lead: a negation for `hooks/`, or a narrower rule.
- **The end of a turn of pi is never seen `done`**: pi draws its screen again within a few milliseconds of its own
  report (RECORD-888 M-7), as Codex does; it is the case Q-1 of piece 3 put to the user (the report against the
  screen).

## Where the rest is

- The record of the run: `RECORD-888-pi-reports.md`.
- The order of the tab: `PI888-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/888/` (not committed).
