# RECORD-884 — the 17 rules of herdr that the translator dropped

The record of the run of SPEC-884-the-seventeen-rules-of-herdr.md. The history of the rounds is
here; the spec holds the goal, the decisions, the criteria and Open. Rule: `rules/specs.md`.

## Measured before round 1

- **M-1 — the 17 rules, named by the translator of main.** On main `a4b7a988`
  (`scripts/translate-agent-manifests.ts`, run on the fixture): claude 5
  (`background_agents_working`, `live_blocked_form`, `live_prompt_box`,
  `generic_permission_prompt`, `osc_progress_idle`), codex 5 (`transcript_viewer`,
  `trust_directory`, `live_strong_blocker`, `weak_blocker`, `screen_working_fallback`), copilot 1
  (`selection_blocker`, a pattern), kiro 2 (`tool_approval_edit`, a pattern; `osc_progress_working`),
  letta 1 (`osc_progress_blocked`), grok 2 (`osc_progress_working`, `osc_progress_idle`), qwen 1
  (`osc_tool_progress_working`). 127 carried, 17 dropped.
- **M-2 — how herdr reads what it names.** The sources of herdr on master
  (`src/detect/manifest.rs`, read on 2026-12-24 through the API of GitHub): `region()` cuts each
  region from the screen; the functions `top_non_empty_lines`, `after_last_prompt_marker`,
  `before_current_prompt_marker`, `whole_recent_without_current_prompt_marker`, `prompt_box_body`,
  `above_prompt_box` / `last_non_empty_line`, `after_last_horizontal_rule`, `is_horizontal_rule`;
  a prompt of Codex is a line `›` alone or begun `› `; a marker of a block is a line begun `•`,
  `■`, `✗` or `✓`; the current prompt is the last prompt with no marker after it. The progress is
  the last OSC 9 payload after `9;`, sanitized (no character of control, 256 characters) —
  `src/pane/osc.rs`, `AgentOscStateTracker` and its tests. The test vectors of the regions are in
  `src/detect/manifest/tests.rs` (`screen_regions_extract_structure_without_classifying_agent_state`,
  `top_non_empty_lines_uses_top_occurrence_for_repeated_text`,
  `bottom_non_empty_lines_uses_bottom_occurrence_for_repeated_text`).
- **M-3 — the two patterns that did not compile, read.** copilot `selection_blocker`: the flag
  `x` (the extended mode) inside the pattern — JavaScript has no flag in the middle. kiro
  `tool_approval_edit`: `\z` under the flag `m` — under m, `$` matches at every line, so the
  anchor of the end of the TEXT must be a look-around.
- **M-4 — RED, seen on a tree of main.** A detached worktree of `a4b7a988`
  (`/tmp/h811e-probe-home/tree-main`, its own `bun install`): the file of the piece run whole —
  **0 pass, 37 fail** (the count of the translator, the seven regions, the progress, the two
  patterns, the refusal). The file of piece 1b as the piece leaves it, on the same tree — **29
  pass, 7 fail** (the key `progress`, the count of claude, the byte-for-byte run, the moment of the
  raw capture, the six moments with and without the title, the cost). Logs: GRADE/811e/
  (red-on-main.txt).
- **M-5 — the regions cut as herdr cuts them: 28 vectors green.** The vectors of the three tests
  of herdr above, and the edge of each region (nothing, every row, a box of corners, a rule of a
  text, a rule of two characters). One deviation from a first reading of the vectors, corrected:
  `last_non_empty_above_prompt_box` reads above every row when there is NO box (herdr:
  `above_prompt_box` answers the whole content there).
- **M-6 — the progress is a region.** A rule of the manifest of claude
  (`osc_progress_idle`, `^4;0`) reads `4;0;` from the PROGRESS; with none the same screen is the
  fallback; `4;3;;` matches no rule of the progress. The terminal keeps the payload through the
  same reader that keeps the title (the tests of the cut of a chunk apply to it).
- **M-7 — the two patterns, through the engine.** copilot: the footer of a selection in either
  order, cut by the ends of the rows, with the borders of a box; the hint of cancel ALONE is a turn
  that goes on (`working_cancel_hint`, 100). kiro: the dialog on the rows with and without the
  blank rows the program draws; a row under the footer or another verb (`run request`) does not
  read it. The sentence of the dialog is `requires approval · modify request` (the words of the
  rule; a first screen written with `your` did not match — corrected, the row of the first attempt
  is in the log).
- **M-8 — the five rules of the progress of the agents without a login here** (qwen, kiro, letta,
  grok): each from the words of its rule (`^4;3(?:;|$)` twice with `;` and once without; `^4;1;-1`;
  `^4;0;0` and its negation by one character more).
- **M-9 — the captures of a real Claude Code** (GRADE/811e/, the papers
  `capture-claude-<scenario>-<clock>.json`, every one on the MANUAL mode, a private HOME, socket,
  temp folder and folder of work; the raw stream of the terminal kept whole, every OSC read):
  - `permission` (055619 and the earlier runs): the prompt of permission of Bash
    (`Do you want to proceed?` with the numbered options) — the engine reads it by the rules
    CARRIED in this piece (`live_blocked_form` through `after_last_horizontal_rule`,
    `generic_permission_prompt`); the captures of 053944 and 054819 (the auto mode) show the turn
    RUNNING (no prompt stood); the screen of each moment is in the paper.
  - `fetch` (055945): the prompt of WebFetch (the same form, options 1/2/3 with `esc` in the
    third); the footer of the modes and the sentence of the check of the gateway on the same
    screen; read `idle` by `live_prompt_box` before the piece, read by the rules of
    `after_last_horizontal_rule` with them.
  - `question` (061709): AskUserQuestion — `Enter to select · ↑/↓ to navigate · Esc to cancel`
    under the options; `live_blocked_form` reads it (the variant `enter to select` with
    `↑/↓ to navigate`).
  - `background` (062941): two agents in the background — the line
    `✻ Waiting for 2 background agents to finish` above the box; `background_agents_working`
    (965) reads it through `last_non_empty_above_prompt_box` (the box on the same screen):
    **measured, the engine answers `working` by `background_agents_working`** on the rows of the
    paper (a probe of the session on the exact rows).
  - `modes` (055422): what shift+tab does — auto (`⏵⏵ auto mode on`) → manual (`⏸ manual mode
    on`) → accept edits (`⏵⏵ accept edits on`) → plan (`⏸ plan mode on`), and back; a press lands
    as one key; the footer of the manual mode is where a tool asks.
  - `plan` (063322): the plan written and its end of turn; the approval of the plan did not stand
    in this run (the third shift+tab landed on `accept edits`; the screen of the end is in the
    paper).
  - **NO OSC 9 in any turn of Claude Code 2.1.329** on the gateway of the account (Q-2): 0 of 62
    sequences of OSC in the run of the agents in the background are OSC 9; the setting
    `terminalProgressBarEnabled` (default true) draws the bar only for long operations — none of
    these turns drew it. The rules of the progress stand by their words and the vectors; a turn
    that draws the bar can be captured later (Q-2).
- **M-12 — the cost of the carried rules, measured.** A first measure of the row of the cost of
  piece 1b read 98 ms by call for the 21 rules of claude on the screen of the end of a turn (the
  bar was 40 ms). The read of the rules alone found the three regions of the box and the walk by
  character of `agent-rule-line-p` (2.6 ms by a line of 120 characters of the rule character). The
  walk became a read by a regexp (`string-match` and `match-string`; measured 0.007 ms against
  2.585 ms): 6.68 ms warm by the probe of the session, 15.08 ms by the row of the suite (a machine
  with another suite on it), under the bar. Nothing of the behaviour changed: the same 28 vectors
  and the rows of the two patterns stand green.
- **M-10 — the neighbourhood.** Piece 1b 35 pass (after the updates), piece 4 37 pass, the list
  and the hooks 40 pass each, the ledger green; the manual rebuilt (`makeinfo`), the rows of C-10
  green.
- **M-11 — the private folders of the measures** are named in `.private-folders-of-811e.txt` of
  the worktree (the kit reads it); the folder of the tree of main of M-4 is on the list too.

## Rounds

*(written after each round)*

### Round 1

- Prompt: GRADE/811e/round-1/prompt.txt (tokens: …)
- Verdict: GRADE/811e/round-1/grade.md (tokens: …)
- Coach: none
- Findings and fixes: …

## Evidence

*(the runs of the end: the suite under the lock, the sweep, the mutation walk)*
