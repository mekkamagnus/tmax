# SPEC-811 — the state of an agent by a manifest of data: the program is the identity, the title is read first (#811, piece 1b)

- **Issue**: [#811](https://github.com/mekkamagnus/tmax/issues/811) — the second piece of it; the first is
  [SPEC-811-agent-of-terminal.md](SPEC-811-agent-of-terminal.md) (landed `d130172b`).
- **Status**: proposed (2026-12-22, 21:40) — not built.
- **Branch**: `issue-811-b`, from `origin/main` `202b0631`.

## Goal

`agent-of-terminal` answers what an agent in a terminal of tmax is doing — `idle`, `working`, `blocked`, `done` or
`unknown` — as the user decided on Q-6 of the first piece: **the program a terminal RUNS is the identity**, and
**the state is what the program draws, by rules in a manifest of data** that the T-Lisp side loads and an init can
correct without a new build.

This piece REPLACES **C-5 of the first piece** (the trace on the screen as an identity): a footer printed by a
shell makes NO agent. The removal is said in ONE comment on #811.

## Decisions of the user (WHICH713-ORDER.md, the block of 13:37; Q-6 "The way herdr does")

1. **The identity** is the program a terminal runs: the command the terminal started and its process, alive or
   ended. The programs that are agents are known BY NAME (`claude`, `codex`, `gemini`, `pi`, …), as herdr knows them.
2. **A footer printed by a shell makes no agent.** The trace on the screen is removed from the identity.
3. **The state is what it draws, by rules in a manifest of data**: one file by agent under the tree of tmax, loaded
   by the T-Lisp side, correctable without a new build. The TITLE the program sets on the terminal first (tmax
   reads the stream of the pty and keeps the last title), then the live bottom lines. No rule matched = `idle`,
   said so (`default_known_agent_idle_fallback` in herdr). `blocked` is strict on purpose.
4. The models are the manifests of herdr, `~/.local/state/herdr/agent-detection/remote/*.toml` — **READ ONLY**:
   their shape and their rules are copied for the agents tmax names; the license of herdr is named here since its
   rules are carried over.
5. The states as herdr names them: idle, working, blocked, done, unknown. **No "exited" agent is kept in a list.**
6. The agents report themselves: later, NOT in this piece.
7. Measured in a real client with a real agent (Claude Code) in a terminal of tmax.

## The license of herdr

herdr.dev says: "The app, herdr-core and Herdr TUI are open source under Apache 2.0" (read 2026-12-22). The rules
of the manifests that are carried over are a translation of data distributed with herdr 0.9.5 (the `version` of
each manifest is kept in the file of tmax): Apache 2.0, the copyright of its authors. A file that holds carried
rules says so in its first lines.

## Design

- **TypeScript carries facts alone.** A new primitive `terminal-facts` (no argument → a list; one id → a hashmap
  or `nil`) answers per terminal `{id, folder, alive, title, output-ago, programs}` with ONE read of `ps` by call:
  - `programs`: the names of the programs of the family of the terminal (the shell the pty started and its
    children, alive or ended — the walk of the first piece), nearest first, each by the NAME of its program (the
    first word, or under an interpreter the program it runs). TypeScript holds no name of an agent.
  - `title`: the last title the program set on the terminal (OSC 0 or 2 in the stream of the pty), or `nil`.
- **The title is kept by the terminal** (`src/core/terminal-manager.ts`): a scan of each chunk for OSC 0/2, with
  the tail of a sequence cut by a chunk kept for the next chunk. The screen is fed as before.
- **The manifests are T-Lisp data**: one file by agent under `src/tlisp/core/agents/` — `program`, `aliases`,
  `source`, and `rules` in the order of their priority (the highest first). A rule: `id`, `state`, `priority`,
  `region` and its match — `regex` with `regex-flags` (the text of the region as a whole), `line-regex` with
  `line-flags` (one line at a time), `contains` (every string, in the text), `any`/`all`/`not` of sub-conditions.
  Three regions are read: `title`; `(bottom N)`, the last N lines of the screen that are not blank; `screen`.
- **The translator is kept** (`scripts/translate-agent-manifests.ts`): it reads the folder of herdr, writes the
  data files and prints what it dropped; the update of the rules is one run. The keys `visible_blocker`,
  `visible_working`, `visible_idle` and `skip_state_update` are hints of the state machine of herdr and are not
  carried; the rules that used them are carried as plain rules.
- **The engine is T-Lisp** (`src/tlisp/core/agents/state.tlisp`): the first manifest whose `program` or alias is
  the first known name in `programs` names the agent; its first rule that matches (the order is the priority) gives
  the state and its `label`; none matched → `idle`, `default_known_agent_idle_fallback`. The bottom lines come from
  `shell-get-lines`. One builtin is added to the interpreter for the flags of a pattern: `regexp-test`.
- **The answer** of `agent-of-terminal` (no argument → a list; one id → a hashmap or `nil`):
  `{id, agent, status, label, folder, alive, title}`.

## Criteria

- **C-1** Facts alone. `terminal-facts` answers the facts of every terminal (or of the one named; `nil` for an id
  that is not there), with one read of `ps` by call; a program is named by its name under an interpreter
  (`node …/claude` → `claude`; `bun run x.js` → `x`); the name of an agent is nowhere in TypeScript.
- **C-2** The title. A terminal keeps the last title set by OSC 0 or OSC 2, ended by BEL or ST; a sequence cut
  between two chunks is read whole; a title of another kind (OSC 1, OSC 8, OSC 133) changes nothing; the title is
  in the facts; the screen does not show the sequence.
- **C-3** The manifests. One data file by agent; the agents of the manifests of herdr are carried (22, with the
  version of each); the three regions above; a file says its source.
- **C-4** The engine. The order is the priority; a rule of the title beats a rule of the screen of a lower
  priority; a line rule is tried on each line; `any` needs one, `all` needs every, `not` refuses; `contains` is on
  the text and does not fold the case; no rule matched → `idle` with `default_known_agent_idle_fallback`.
- **C-5** The program is the identity, and the trace is nothing (C-5 of the first piece REPLACED): a terminal
  whose family runs a shell alone is not an agent, whatever its screen holds — the footer of claude included.
- **C-6** No `exited`. The list holds the agents whose program is alive; an agent whose program ended is not in
  the list and `(agent-of-terminal <id>)` answers `nil` for its terminal.
- **C-7** An init can correct a rule without a new build: a manifest is a variable; a rule added to it is
  honoured at the next call.
- **C-8** Measured on the real agent: a capture of Claude Code in a terminal of a private editor, through the
  real client — the title it sets and its bottom lines at the prompt, during a turn and after it — is a fixture
  (`test/fixtures/terminal-811b/`) and the rows read it.
- **C-9** `regexp-test` (`pattern text &optional flags` → `t` or `nil`; a pattern that does not compile → an
  error), in the inventories (429, 393, the frozen list, the registry).
- **C-10** The TS `agent-of-terminal` of the first piece is removed; the four inventories and the page of the
  manual tell the new contract; the rows of the first piece that pinned the trace are replaced.
- **C-11** The suite compared by name with main; every NEW name run alone on the head and read.

## The census of each class

- Callables removed from TypeScript: `agent-of-terminal` (1). Added to TypeScript: `terminal-facts`, `regexp-test`.
  Added to T-Lisp: `agent-of-terminal`, `agent-manifest-for`, `agent-state-of`, `agent-rule-matches-p`.
- Modules added: `src/tlisp/core/agents/state.tlisp` and 23 files of data. Neighbours: the four inventories, the
  page readers (424, 425) if a module calls `key-bind` (none does), the page of `agent-of-terminal` in
  `docs/tmax/tlisp.texinfo`, the test file of the first piece.
- Patterns from herdr that the RegExp of JavaScript cannot compile are dropped by the translator and counted
  (the record holds the number).

## Open (proposals, until the user decides)

- **Q-1** A terminal whose agent ended. Recommended (as built, C-6): not in the list, `nil` for its id; the facts
  still name its programs, for piece 3 if a list of the ended is wanted.
- **Q-2** `done`. The manifests of herdr have no rule of `done` (their states are blocked, working, idle, unknown);
  the marker of the first piece for claude (`· done m:ss` on a bottom line, without `esc to interrupt`) becomes
  a rule of tmax in the manifest of claude, below the rules of `working`. Recommended: as built, measured on the
  real agent (C-8).
- **Q-3** The regions tmax does not read (`osc_progress`, `after_last_horizontal_rule`,
  `after_last_prompt_marker`, `last_non_empty_above_prompt_box`, `prompt_box_body`,
  `whole_recent_without_current_prompt_marker`, `before_current_prompt_marker`, `top_non_empty_lines`) — their
  rules are dropped and counted; `whole_recent` is read as the lines of the screen. Recommended: as built.
- **Q-4** An agent herdr does not know (`codebuddy`, named by the first piece): a manifest of tmax without a
  rule → `idle` by the fallback, said so. Recommended: as built; a rule comes when a capture of it is made.
- **Q-5** The 22 agents carried are measured for claude alone (C-8). Recommended: the others stand on the
  translation (a row by file: the translation of the manifest is the data of the file).

## Out of this piece

The list on `SPC x a` (piece 2), the `*Agents*` buffer (piece 3), the report of an agent by itself (OSC 7501),
the progress of a title (OSC 9;4), the state machine of herdr (a blocker remembered, a working seen), the scrollback
of a terminal as a region, a manifest under `~/.config/tmax/`.
