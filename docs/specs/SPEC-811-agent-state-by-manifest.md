# SPEC-811 — the state of an agent by a manifest of data: the program is the identity, the title is read first (#811, piece 1b)

- **Issue**: [#811](https://github.com/mekkamagnus/tmax/issues/811) — the second piece of it; the first is
  [SPEC-811-agent-of-terminal.md](SPEC-811-agent-of-terminal.md) (landed `d130172b`).
- **Status**: built (2026-12-22, 23:25); measured before round 1 (RECORD-811, M-3; one defect of C-2 found and fixed);
  **round 1: 8/10** (C-8 on one MAJOR finding: the welcome of a first run WAITS for a key — measured, M-4); the twenty-two
  findings of the round fixed (RECORD-811, "Round 1"); **round 2: 9/10 — THE BAR** (every criterion met; its four MINOR
  findings fixed at the bar); 36 rows green alone. **LANDED on main `630270e4` on 2026-12-23 at 11:51** (the code head
  `22ced1cd`), grade 9 at round 2; piece 1b of the three before the list: **the issue stays open** (piece 2: the list on
  `SPC x a`; piece 3: the `*Agents*` buffer; and the later piece of Q-8, its own issue, filed by the lead). The evidence:
  RECORD-811, "The landing on B" (C-11: the suite by name twice, then the comparison by delta by the decision of the
  lead of 2026-12-23 at 10:25). [The comment on #811](https://github.com/mekkamagnus/tmax/issues/811#issuecomment-7978471344).
- **Branch**: `issue-811-b`, from `origin/main` `202b0631`, rebased four times on 2026-12-23 (the last: `02af526f`).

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
  - `programs`: the names of the programs alive UNDER the shell of the terminal — its children and theirs, the
    nearest first, each named once, each by the NAME of its program (the first word, or under an interpreter —
    `node`, `bun`, `sh`, `bash`, `zsh`, `env` — the program it runs, the quotes of a word dropped). The shell itself
    is not among them (it is the process of the pty), nor is a program that ended: after it ended nothing names it
    (F-5, round 1: the first text said "the shell the pty started and its children, alive or ended"; the code never
    did, and a list of the ended is piece 3's — "Out of this piece"). TypeScript holds no name of an agent.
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
- **The translator is kept** (`scripts/translate-agent-manifests.ts`): it reads a folder of manifests of herdr (by
  default the one of the machine; a second argument names the folder the files are written to), writes the data
  files and prints what it dropped; the update of the rules is one run. **The source is a fixture in the tree**
  (`test/fixtures/terminal-811b/herdr-remote`: the 22 manifests of herdr 0.9.5, a copy, with the text of the Apache
  2.0 licence), because the folder of herdr is hot (herdr rewrites it when it checks its updates): a row of the suite
  runs the translator on the fixture and reads that the 23 files of the tree are what it writes, byte for byte — a
  file of data edited by hand is red. An alias with a space in it ("letta code" beside "letta-code") is not carried
  and is printed: a command line is cut on its spaces. The header of a file counts what it names (12 rules carried and
  4 of tmax for claude). The rules of tmax for claude are four: a turn that ended, and the THREE screens of a first
  run, each asking for two strings of ITS screen. The keys `visible_blocker`,
  `visible_working`, `visible_idle` and `skip_state_update` are hints of the state machine of herdr and are not
  carried; the rules that used them are carried as plain rules.
- **The engine is T-Lisp** (`src/tlisp/core/agents/state.tlisp`): the first manifest whose `program` or alias is
  the first known name in `programs` names the agent; of its rules that match, the one with the highest priority gives
  the state and its `label`; of two of one priority that both match, the first in the manifest; none matched →
  `idle`, `default_known_agent_idle_fallback`. A rule that THROWS (a pattern of an init that does not compile) gives
  `unknown`, and the label begins with `tmax_rule_error:` and carries the message: one manifest does not end the list
  (MEMBER-6, round 1). The bottom lines come from `shell-get-lines`. One builtin is added to the interpreter: `regexp-test`. Its reason is not that a pattern of T-Lisp
  cannot carry a flag — a modifier group goes through `string-match-spans` (measured, RECORD-811 M-3a: `(?i:…)`,
  `(?s:…)`, `(?m:…)`) — but that the flags stay APART from the pattern, as the manifests of herdr write them
  (`line_flags` beside `line_regex`): no surgery on the patterns carried, and a flag is data an init can change.
- **An init corrects the data through the setter** `agent-manifests-set` (the convention of the other modules): a
  variable of a module cannot be set by `setq` from outside (measured). `agent-manifests` is a variable, read by its
  qualified name: `(agent-manifests-set (cons mine editor/agents/state/agent-manifests))` — the example of the manual
  first wrote `(agent-manifests)`, a call of a variable (round 1: a new row wrote the example and it threw).
- **The answer** of `agent-of-terminal` (no argument → a list; one id → a hashmap or `nil`):
  `{id, agent, status, label, folder, alive, title}`.

## Criteria

- **C-1** Facts alone. `terminal-facts` answers the facts of every terminal (or of the one named; `nil` for an id
  that is not there), with one read of `ps` by call; a program is named by its name under an interpreter
  (`node …/claude` → `claude`; `bun run x.js` → `x`; `bun run x.ts` → `x`), and never from the command text an
  interpreter is asked for by `-c` (the shell becomes one simple command, or each command has a line of its own: a
  name read from that text would outlive the program); the name of an agent is nowhere in TypeScript.
- **C-2** The title. A terminal keeps the last title set by OSC 0 or OSC 2, ended by BEL or ST; a sequence cut
  between two chunks is read whole, AT EVERY cut of the stream — between the ESC and the bracket included (measured,
  RECORD-811 M-3b: 53 cuts, a defect at that one, fixed); a title of another kind (OSC 1, OSC 8, OSC 133) changes
  nothing; the title is in the facts; the screen does not show the sequence.
- **C-3** The manifests. One data file by agent; the agents of the manifests of herdr are carried (22, with the
  version of each); the three regions above, each a string; every rule has a number for its priority; a file says
  its source and counts what it names; every alias is one word. The 23 files are what the translator writes from the
  fixture of herdr (a row runs it and compares byte for byte): they are never edited by hand.
- **C-4** The engine. The order is the priority; a rule of the title beats a rule of the screen of a lower
  priority (of two of one priority, the first in the manifest); a line rule is tried on each line, and of the
  patterns of one key SOME match; `any` needs one, `all` needs every, `not` refuses; `contains` is on the text and
  does not fold the case; the lines are those of the screen that are not blank; no rule matched → `idle` with
  `default_known_agent_idle_fallback`; a rule that throws → `unknown`, said in the label, and the other agents are
  still answered.
- **C-5** The program is the identity, and the trace is nothing (C-5 of the first piece REPLACED): a terminal
  whose family runs a shell alone is not an agent, whatever its screen holds — the footer of claude included.
- **C-6** No `exited`. The list holds the agents whose program is alive; an agent whose program ended is not in
  the list and `(agent-of-terminal <id>)` answers `nil` for its terminal.
- **C-7** An init can correct a rule without a new build: `agent-manifests-set` makes a list of manifests the
  one the engine reads, and the first that names a program wins.
- **C-7b** The cost: the engine answers for the screen of claude and its sixteen rules in under 40 ms (measured
  2.6 to 6.0); the time of the one read of `ps` is printed.
- **C-8** Measured on the real agent (Claude Code v2.1.329 in a terminal of a private editor, through the real
  client): six moments are a fixture (`test/fixtures/terminal-811b/claude-real-811b.json`) and the rows read it —
  the welcome of a first run, its security notes, its dialog of trust, the prompt, a turn, the end of a turn; with
  the title the program set and without it, on a terminal of the shape the paper was captured on (120 × 40). The
  THREE screens of a first run wait for a key and answer `blocked` by three rules of tmax (no rule of herdr knows
  them: measured, the engine said `idle`): the welcome — the selector of the theme, MEASURED to wait: nothing typed,
  it stood 82 seconds (RECORD-811, M-4) —, the security notes, the dialog of trust. Each rule asks for two strings of
  its screen: a rule of `blocked` is strict on purpose.
- **C-9** `regexp-test` (`pattern text &optional flags` → `t` or `nil`; a pattern that does not compile → an
  error), in the inventories 429 and 393. It is a builtin of the stdlib, as `string-join` is: it enters neither the
  frozen list of the API nor the registry, which stay as they are (F-7, round 1: the first text named the two).
- **C-10** The TS `agent-of-terminal` of the first piece is removed; the four inventories and the page of the
  manual tell the new contract; the rows of the first piece that pinned the trace are replaced.
- **C-11** The suite compared by name with main; every NEW name run alone on the head and read.

## The census of each class

- Callables removed from TypeScript: `agent-of-terminal` (1). Added to TypeScript: `terminal-facts`, `regexp-test`.
  Added to T-Lisp: `agent-of-terminal`, `agent-manifests-set`, `agent-manifest-for`, `agent-state-of` (the callables of
  the list are the 1731 on main `2a4df20a`: the 1726 of main and these five; the primitives of the registry stay 496).
- Modules added: `src/tlisp/core/agents/state.tlisp` and 23 files of data; a fixture: the 22 manifests of herdr under
  `test/fixtures/terminal-811b/herdr-remote` (with the text of the Apache 2.0 licence). Neighbours: the four inventories,
  the page readers (424, 425) if a module calls `key-bind` (none does), the page of `agent-of-terminal` in
  `docs/tmax/tlisp.texinfo`, the rules of docstrings (447: no string of data names a reference — round 1, F-20), the reference of the standalone
  (469: it counts the names the standalone binds; a builtin of the stdlib is one — F-21), the pages of apropos (428: a
  piece declares the rows it adds to a page of the record — F-22), the test file of the first piece. **The census of
  the neighbours was too short at the build**: three files that read the whole tree were red on the branch for a day
  because none had been run on it.
- Patterns from herdr that the RegExp of JavaScript cannot compile are dropped by the translator and counted
  (the record holds the number).

## Open (proposals, until the user decides)

- **Q-1** A terminal whose agent ended. Recommended (as built, C-6): not in the list, `nil` for its id. The facts then
  name NO program: nothing keeps the name of a program that ended (the first text said the facts still name its
  programs; F-5, round 1). A list of the ended, if piece 3 wants one, would need the terminal to keep the last names
  it saw — under "Out of this piece" until then.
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

- **Q-6** The first run of Claude Code (measured, M-2 and M-4): its welcome screen — the selector of the syntax theme
  —, its security notes (`Press Enter to continue`) and its dialog of trust (`No, exit` is selected) each WAIT for a
  key and answer `blocked` by three rules of tmax. (The first text said the welcome goes on by itself: the walk of
  the measure pressed Enter on it; a run that typed nothing found it still standing 82 seconds later.)
  DECIDED by the user (2026-12-23 at about 02:31; WHICH713-ORDER.md, its last block): **"Waiting for you (Recommended)"** — CLOSED, as built.
- **Q-7** `done` stays as long as the line of the end is on the screen (measured: a slash typed at the prompt
  opens the menu of the commands and the state is still `done`). DECIDED by the user (2026-12-23 at about 02:31; WHICH713-ORDER.md, its last block): **"Until the next turn
  (Recommended)"** — CLOSED, as built: it changes when the next turn starts or the line leaves the screen; a rule
  that ends it sooner is an init's.
- **Q-8** The 17 rules of herdr that tmax drops (8 regions not read, patterns not portable): claude 5, codex 5, seven
  others. The five of claude: `background_agents_working`, `live_blocked_form`, `generic_permission_prompt`,
  `live_prompt_box`, `osc_progress_idle`. *(The first text of this point named `bash_permission_prompt` among them
  and said three: wrong — it is CARRIED, its region is the screen; counted against herdr's file, RECORD-811 M-3c.)*
  Two prompts of permission of claude are among the dropped, by their region (`after_last_horizontal_rule`).
  **Counted against the manifests (read on 2026-12-23): of the 17, FIFTEEN read one of the eight areas not read yet
  and TWO use a pattern the RegExp of JavaScript cannot compile** (`kiro/tool_approval_edit`,
  `copilot/selection_blocker`, on an area tmax reads). By area: `osc_progress` 6; `after_last_horizontal_rule` 2;
  `after_last_prompt_marker` 2; `last_non_empty_above_prompt_box`, `prompt_box_body`, `top_non_empty_lines(20)`,
  `whole_recent_without_current_prompt_marker`, `before_current_prompt_marker`: 1 each.
  DECIDED by the user (2026-12-23 at about 02:31; WHICH713-ORDER.md, its last block): **"Later piece (Recommended)"** — CLOSED: the 17 rules come in a LATER piece, its own issue (the comment
  on #811 at the landing names it; the lead files it). The user asked beside it whether herdr uses the hooks of the
  agents: yes — when an integration is installed, the report of the agent WINS over the screen; that is the step
  after the eight areas (the report of an agent by itself, below), asked of the user when its piece comes.
- **Q-9** A title that is the EMPTY string (measured: Claude Code sets it at its exit): the facts answer `""`, and
  no rule of the title matches it. Recommended: as built.

## Out of this piece

The list on `SPC x a` (piece 2), the `*Agents*` buffer (piece 3), the report of an agent by itself (OSC 7501),
the progress of a title (OSC 9;4), the state machine of herdr (a blocker remembered, a working seen), the scrollback
of a terminal as a region, a manifest under `~/.config/tmax/`, the facts keeping the names of the
programs that ended (for a list of the ended: piece 3), **the eight areas of the screen not read yet and the two
patterns not portable — the 17 rules of herdr that the translator drops (a later piece, its own issue: Q-8)**.
