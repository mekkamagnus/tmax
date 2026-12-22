# SPEC-811 — the state of an agent by a manifest of data: the program is the identity, the title is read first (#811, piece 1b)

- **Issue**: [#811](https://github.com/mekkamagnus/tmax/issues/811) — the second piece of it; the first is
  [SPEC-811-agent-of-terminal.md](SPEC-811-agent-of-terminal.md) (landed `d130172b`).
- **Status**: built (2026-12-22, 23:25; `a0f4f013`, `fd60856d`); measured before round 1 (RECORD-811, M-3; one defect of
  C-2 found and fixed); 28 rows green alone — NOT graded yet.
- **Branch**: `issue-811-b`, from `origin/main` `202b0631`, rebased on `2a4df20a` on 2026-12-23.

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
  Three regions are read, each ONE string: `"title"`; `"(bottom N)"`, the last N lines of the screen that are not blank;
  `"screen"`. The match of the HIGHEST priority wins, whatever the order of a file (measured: a manifest made by an init is not
  sorted); a rule without a priority has none.
- **The translator is kept** (`scripts/translate-agent-manifests.ts`): it reads the folder of herdr, writes the
  data files and prints what it dropped; the update of the rules is one run. The keys `visible_blocker`,
  `visible_working`, `visible_idle` and `skip_state_update` are hints of the state machine of herdr and are not
  carried; the rules that used them are carried as plain rules.
- **The engine is T-Lisp** (`src/tlisp/core/agents/state.tlisp`): the first manifest whose `program` or alias is
  the first known name in `programs` names the agent; of its rules that match, the one with the highest priority gives
  the state and its `label`; none matched → `idle`, `default_known_agent_idle_fallback`. The bottom lines come from
  `shell-get-lines`. One builtin is added to the interpreter: `regexp-test`. Its reason is not that a pattern of T-Lisp
  cannot carry a flag — a modifier group goes through `string-match-spans` (measured, RECORD-811 M-3a: `(?i:…)`,
  `(?s:…)`, `(?m:…)`) — but that the flags stay APART from the pattern, as the manifests of herdr write them
  (`line_flags` beside `line_regex`): no surgery on the patterns carried, and a flag is data an init can change.
- **An init corrects the data through the setter** `agent-manifests-set` (the convention of the other modules): a
  variable of a module cannot be set by `setq` from outside (measured).
- **The answer** of `agent-of-terminal` (no argument → a list; one id → a hashmap or `nil`):
  `{id, agent, status, label, folder, alive, title}`.

## Criteria

- **C-1** Facts alone. `terminal-facts` answers the facts of every terminal (or of the one named; `nil` for an id
  that is not there), with one read of `ps` by call; a program is named by its name under an interpreter
  (`node …/claude` → `claude`; `bun run x.js` → `x`); the name of an agent is nowhere in TypeScript.
- **C-2** The title. A terminal keeps the last title set by OSC 0 or OSC 2, ended by BEL or ST; a sequence cut
  between two chunks is read whole, AT EVERY cut of the stream — between the ESC and the bracket included (measured,
  RECORD-811 M-3b: 53 cuts, a defect at that one, fixed); a title of another kind (OSC 1, OSC 8, OSC 133) changes
  nothing; the title is in the facts; the screen does not show the sequence.
- **C-3** The manifests. One data file by agent; the agents of the manifests of herdr are carried (22, with the
  version of each); the three regions above; a file says its source.
- **C-4** The engine. The order is the priority; a rule of the title beats a rule of the screen of a lower
  priority; a line rule is tried on each line; `any` needs one, `all` needs every, `not` refuses; `contains` is on
  the text and does not fold the case; no rule matched → `idle` with `default_known_agent_idle_fallback`.
- **C-5** The program is the identity, and the trace is nothing (C-5 of the first piece REPLACED): a terminal
  whose family runs a shell alone is not an agent, whatever its screen holds — the footer of claude included.
- **C-6** No `exited`. The list holds the agents whose program is alive; an agent whose program ended is not in
  the list and `(agent-of-terminal <id>)` answers `nil` for its terminal.
- **C-7** An init can correct a rule without a new build: `agent-manifests-set` makes a list of manifests the
  one the engine reads, and the first that names a program wins.
- **C-7b** The cost: the engine answers for the screen of claude and its fifteen rules in under 40 ms (measured
  2.6 to 6.0); the time of the one read of `ps` is printed.
- **C-8** Measured on the real agent (Claude Code v2.1.329 in a terminal of a private editor, through the real
  client): six moments are a fixture (`test/fixtures/terminal-811b/claude-real-811b.json`) and the rows read it —
  the welcome of a first run, its security notes, its dialog of trust, the prompt, a turn, the end of a turn; with
  the title the program set and without it. The two screens of a first run that wait for a key answer `blocked`
  by two rules of tmax (no rule of herdr knows them: measured, the engine said `idle`).
- **C-9** `regexp-test` (`pattern text &optional flags` → `t` or `nil`; a pattern that does not compile → an
  error), in the inventories (429, 393, the frozen list, the registry).
- **C-10** The TS `agent-of-terminal` of the first piece is removed; the four inventories and the page of the
  manual tell the new contract; the rows of the first piece that pinned the trace are replaced.
- **C-11** The suite compared by name with main; every NEW name run alone on the head and read.

## The census of each class

- Callables removed from TypeScript: `agent-of-terminal` (1). Added to TypeScript: `terminal-facts`, `regexp-test`.
  Added to T-Lisp: `agent-of-terminal`, `agent-manifests-set`, `agent-manifest-for`, `agent-state-of` (the callables of
  the list are the 1731 on main `2a4df20a`: the 1726 of main and these five; the primitives of the registry stay 496).
- Modules added: `src/tlisp/core/agents/state.tlisp` and 23 files of data. Neighbours: the four inventories, the
  page readers (424, 425) if a module calls `key-bind` (none does), the page of `agent-of-terminal` in
  `docs/tmax/tlisp.texinfo`, the test file of the first piece.
- Patterns from herdr that the RegExp of JavaScript cannot compile are dropped by the translator and counted
  (the record holds the number).

## Open (proposals, until the user decides)

- **Q-1** A terminal whose agent ended. Recommended (as built, C-6): not in the list, `nil` for its id; the facts
  still name its programs, for piece 3 if a list of the ended is wanted.
- **Q-2** `done`. The manifests of herdr have no rule of `done` (their states are blocked, working, idle, unknown);
  the marker of the first piece for claude (`· done m:ss` on a bottom line, without `esc to interrupt`) is
  a rule of tmax in the manifest of claude (`tmax_turn_done`, 500), below the rules of `working`. **Measured on the
  real agent**: `✻ Worked for 3s · done 11:06 PM` → `done`. Recommended: as built.
- **Q-3** The regions tmax does not read (`osc_progress`, `after_last_horizontal_rule`,
  `after_last_prompt_marker`, `last_non_empty_above_prompt_box`, `prompt_box_body`,
  `whole_recent_without_current_prompt_marker`, `before_current_prompt_marker`, `top_non_empty_lines`) — their
  rules are dropped and counted; `whole_recent` is read as the lines of the screen. Recommended: as built.
- **Q-4** An agent herdr does not know (`codebuddy`, named by the first piece): a manifest of tmax without a
  rule → `idle` by the fallback, said so. Recommended: as built; a rule comes when a capture of it is made.
- **Q-5** The 22 agents carried are measured for claude alone (C-8). Recommended: the others stand on the
  translation (a row by file: the translation of the manifest is the data of the file). **Measured since**
  (RECORD-811, M-3c and M-3d): what the interpreter holds is, rule by rule and pattern by pattern, what the
  translator writes from herdr (127 carried, 17 dropped, 0 differences); every rule of the 23 manifests runs; a rule
  of `contains` alone fires on its own strings. Still not measured: the 22 on a screen of THEIR program (no capture
  of them exists).
- **Q-10** letta and the idle of the fallback. "No rule matched → `idle`" has one exception IN THE DATA: the manifest
  of letta ends with a catch-all of herdr (`no_live_state_evidence`, priority 0, `(?s)^.*$`, `unknown`), which
  matches the empty text; letta with nothing on its screen answers `unknown`. Recommended: as built — the engine
  answers what the data says; a catch-all is the choice of a manifest, not of the engine.

- **Q-6** The first run of Claude Code (measured, M-2): its welcome screen goes on by itself and answers `idle`,
  its security notes (`Press Enter to continue`) and its dialog of trust (`No, exit` is selected) wait for a key
  and answer `blocked` by two rules of tmax. Recommended: as built.
- **Q-7** `done` stays as long as the line of the end is on the screen (measured: a slash typed at the prompt
  opens the menu of the commands and the state is still `done`). Recommended: as built — it changes when the
  next turn starts or the line leaves the screen; a rule that ends it sooner is an init's.
- **Q-8** The 17 rules of herdr that tmax drops (8 regions not read, patterns not portable): claude 5, codex 5, seven
  others. The five of claude: `background_agents_working`, `live_blocked_form`, `generic_permission_prompt`,
  `live_prompt_box`, `osc_progress_idle`. *(The first text of this point named `bash_permission_prompt` among them
  and said three: wrong — it is CARRIED, its region is the screen; counted against herdr's file, RECORD-811 M-3c.)*
  Two prompts of permission of claude are among the dropped, by their region (`after_last_horizontal_rule`).
  Recommended: leave; a capture of a real prompt of permission gives a rule of tmax.
- **Q-9** A title that is the EMPTY string (measured: Claude Code sets it at its exit): the facts answer `""`, and
  no rule of the title matches it. Recommended: as built.

## Out of this piece

The list on `SPC x a` (piece 2), the `*Agents*` buffer (piece 3), the report of an agent by itself (OSC 7501),
the progress of a title (OSC 9;4), the state machine of herdr (a blocker remembered, a working seen), the scrollback
of a terminal as a region, a manifest under `~/.config/tmax/`.
