# SPEC-884 — the 17 rules of herdr that the translator dropped (#884, #811 piece 4)

Status: landed `fed3de1a` on 2026-12-25 at 01:10, grade 9 at round 2 (round 1: 7)

## Goal

The reader of the screen of an agent carries EVERY rule of the manifests of herdr: the count the
translator drops goes from 17 to 0, and a drop can never be silent. Fifteen of the dropped rules
read one of the eight areas of a screen tmax did not read — the progress of OSC 9;4 and seven
regions cut from the rows of the screen as the terminal holds them — and two used a pattern the
RegExp of JavaScript could not compile. Each area is read the way the manifest of herdr reads it
(`manifest.rs`), each of the two patterns is rewritten in a form JavaScript runs and proved to
read the same thing, and the translator itself refuses to write data that dropped a rule.

## Decisions of the user (WHICH713-ORDER.md, Q-8 of 2026-12-23)

- 2026-12-23: "Later piece" — the rules the translator drops come in a piece of their own (the
  dialog of the lead on Q-6/Q-7/Q-8 of piece 1b, written in WHICH713-ORDER.md).

## Design

- **The translator** (`scripts/translate-agent-manifests.ts`) reads every region the 22 manifests
  of the fixture name: `osc_title` → `title` (piece 1b), `whole_recent` → `screen` (piece 1b),
  `bottom_non_empty_lines(N)` → `(bottom N)` (piece 1b), and the eight of this piece: `osc_progress`
  → `progress`, `top_non_empty_lines(N)`, `after_last_prompt_marker`,
  `before_current_prompt_marker`, `whole_recent_without_current_prompt_marker`, `prompt_box_body`,
  `last_non_empty_above_prompt_box`, `after_last_horizontal_rule` (the last seven under the name
  herdr gives them). A rule whose region is not read, or whose pattern cannot be written for the
  RegExp of JavaScript, STOPS the run: the translator names each such rule with its reason, writes
  no file and exits 1. There is no "dropped" any more.
- **The patterns.** A flag given at the head of a pattern becomes the flags of the RegExp; the
  extended mode (x) is un-extended (the whitespace that is not escaped and the comments that begin
  with # are not patterns — outside a class of characters); `\A` and `\z` become `^` and `$`, and
  under the multi-line flag (m), where `^` and `$` match at every line, the two look-arounds
  `(?<![\s\S])` and `(?![\s\S])` that hold at the start and at the end of the text alone. The flag
  u is always kept (an escape `\u{…}` keeps its range: the classes of the spinners). A class
  that a dash ENDS (`[─-]`, the rule of kiro) is two members in JavaScript as in Rust — a dash
  first or last in a class is a literal, never the end of a range; nothing is rewritten for it
  (MEASURED, RECORD-884 M-13).
- **The terminal keeps the progress** (`src/core/terminal-manager.ts`): the last payload of an
  OSC 9, its characters of control dropped and cut at 256 characters (the sanitizer of herdr),
  beside the title; the same reader of the sequences (whole at every cut of the stream) reads it.
  `terminal-facts` carries it as `progress`.
- **The engine** (`editor/agents/state`) cuts the seven regions from the rows of the screen AS THE
  TERMINAL HOLDS THEM — a blank row is the empty string, each row without its trailing blanks — the
  way `manifest.rs`
  cuts them (its test vectors of the regions are rows of this piece; a prompt of Codex is looked
  for on the row as held — herdr trims nothing but the horizontal rules): `top_non_empty_lines(N)` the
  rows up to the end of the Nth from the top that is not blank; `after_last_prompt_marker` the rows
  after the last line of a prompt of Codex; `before_current_prompt_marker` the rows before the
  prompt that is current (a prompt of Codex that a marker row follows is no longer the current
  one); `whole_recent_without_current_prompt_marker` every row when there is no current prompt,
  nothing when there is one; `prompt_box_body` the rows between the second horizontal rule from the
  bottom and the rule under it; `last_non_empty_above_prompt_box` the last row that is not blank
  above the box (above every row when there is no box); `after_last_horizontal_rule` the rows after
  the last horizontal rule. A horizontal rule as herdr reads one: after its blanks, one `─` or more
  and nothing after it, or three or more before a text. The progress is one line, as the title is.
- **A rule that reads the screen stays the FALLBACK once the report exists** (the order of the
  piece 3): the report wins while it is the newest signal, whatever the region; the eight areas are
  the fallback for every agent without a hook, a hook that did not fire, a plain program.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The translator carries every rule: on the fixture of the 22 manifests it writes 144 rules, 0 dropped, and the count is printed by agent | `test/unit/agent-state-dropped-rules-884.test.ts` row "C-2 the 17 rules …", first half |
| C-2 | The translator refuses to drop a rule silently: a folder of manifests with one rule it cannot carry makes it name that rule and its reason on its stderr, write NO file and exit 1 | `test/unit/agent-state-dropped-rules-884.test.ts` row "C-2 the translator REFUSES …" |
| C-3 | The seven regions are cut the way herdr cuts them (its test vectors), from the rows of the screen as the terminal holds them; a region that is nothing is no match; the three regions of piece 1b read from those rows; a horizontal rule as herdr reads one | rows "C-3 the region …" (28 vectors), "C-3 a horizontal rule …" |
| C-4 | The progress of OSC 9;4 is a region: a rule of the manifest of claude reads it from the PROGRESS of the terminal; nothing matches when the program set none | row "C-3 the progress of OSC 9;4 …" |
| C-5 | The terminal keeps the progress as it keeps the title: the last payload, no character of control, cut at 256, whole across the cuts of the stream; a sequence of another kind changes nothing; `terminal-facts` carries it | `test/unit/agent-state-manifest-811b.test.ts` rows of C-1 and C-2 extended, and the row "C-2 a sequence cut …" of the title reader |
| C-6 | The extended mode is un-extended: copilot/selection_blocker reads its footer (either order, cut by the ends of the rows), and does not read a footer that is only the hint of cancel | row "C-2 the extended mode …" |
| C-7 | `\z` under m is the end of the text alone: kiro/tool_approval_edit reads its dialog, and does not read it when a row follows the footer or the verb is another | row "C-2 under the multi-line flag …" |
| C-8 | The rules of the progress of the agents that have no login here (qwen, kiro, letta, grok) are proven from the words of each rule | row "C-2 the five rules of the progress …" |
| C-9 | The rules are applied on the screens of a real Claude Code captured in this piece: the permission of Bash and of WebFetch, a question of AskUserQuestion, two agents in the background | `(record)` the captures of the record, M-x |
| C-10 | The manual describes the regions and the progress as the code answers them, and the .info is built from it | `test/unit/agent-state-manifest-811b.test.ts` row C-10 |
| C-11 | The neighbouring rows stand: piece 1b, the list, the hooks | the runs of the four files in the record |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| Rules dropped by main | 17 | the run of `scripts/translate-agent-manifests.ts` of main a4b7a988 on the fixture (claude 5, codex 5, copilot 1, kiro 2, letta 1, grok 2, qwen 1) |
| Regions of the fixture | 22 distinct | `rg "region =" test/fixtures/terminal-811b/herdr-remote/*.toml`, counted by a probe of the session |
| Rules of the fixture | 144 | the translator: "22 manifests of herdr: 144 rules carried, 0 dropped" |
| The two patterns that did not compile | 2 | copilot `selection_blocker` (the extended mode), kiro `tool_approval_edit` (`\z` under m) |

## Open (proposals, until the user decides)

- **Q-1 (asks)** Four agents are NOT installed on this machine (kiro, copilot, letta, grok) and
  qwen has no login of its own here, so seven rules (the two patterns of copilot and kiro among
  them) cannot be measured on a real capture in this piece. (a) Each rule is proven from the words
  of its rule and the vectors of herdr, and the spec says "not measured on a real agent" for each;
  an issue is filed to measure them where those agents run; (b) the piece waits. **Recommended
  (a)** — the rules are data carried from herdr, the vectors are herdr's own; a capture of each
  agent can be added where it runs. State: DECIDED 2026-12-24 (the line of the tab
  `WHICH713: POINTS FOR THE LEAD #884` at 13:49, go on at once on the recommended option).
- **Q-2 (asks)** The three rules of tmax of this piece (960) sit UNDER the title of a turn
  (1100, the ranking of herdr): on a dialog that waits while the title still spins, tmax answers
  `working` for as long as the spinner turns. (a) leave: herdr reads the same, the state takes
  back at the title at rest (✳, 250); (b) raise the three rules over the title of a turn. That
  changes what herdr says. **Recommended (a)**. State: open.
- **Q-3** The OSC 9 of Claude Code 2.1.329 is emitted only while a progress bar is drawn (the
  setting `terminalProgressBarEnabled`, default true): in the captures of this piece the five
  turns held NO OSC 9 (the bar of the gateway of the account is not drawn). (a) leave: the rules
  read the progress when a program writes it, and claude writes it when its bar runs; (b) find a
  turn of claude that draws the bar and capture it. **Recommended (a)**. State: open.

## Out of this piece

- The `done` of the line of the end of a turn stands UNDER the box of the prompt now (950 over
  500): on the screens of the paper of piece 1b the state of `prompt` and of `done` is `idle` by
  `live_prompt_box`, herdr's own answer for an empty box. The marker of the first piece
  (`tmax_turn_done`) still answers a turn that ended when the box is not on the screen (the raw
  capture of the first piece). Nothing to change: the report of the hook wins over the screen
  (piece 3) where a hook is installed.
- The screens of the auto mode of the gateway of the account (`Auto mode can't check actions in
  this session`) are not a state of the manifest of herdr: they read `idle` by `live_prompt_box`.
  The captures of this piece ran on the manual mode for that reason (GRADE/811e, the runs).
- The three keys the plan mode and the modes of permission take (shift+tab cycle: auto → manual →
  accept edits → plan): the plan mode did not take in two of the runs (the footer stayed
  `accept edits`); the state of a mode of permission is not a rule of herdr. If a user asks for
  it, it is a manifest of tmax of its own (TMAX_OWN), not this piece.

- The sweep leaves two untracked files in the worktree it runs in (`daily/<date>.md` and
  `test-markdown-full.tex`, written at 20:09 by the sweep of the chain): removed by their literal
  names here; a playbook writes into the folder of the tree.
- herdr 2026.10.11.1 reads the three screens of a turn of Claude Code 2.1.329 as `working` or `idle`
  too (its `contains` keeps the case; the footers 2.1.329 writes begin with a capital): upstream
  of tmax; tmax carries three rules of its own for them.
- The cost row of piece 1b (`C-7b`, under 40 ms) is red beside the full suite under a load of 28
  and green alone (5 to 15 ms): a bar that a loaded machine breaks — for the lead, with #497, #807,
  #839 and the others of the 14 names of chance.

## Where the rest is

- The record of the run: `RECORD-884-the-seventeen-rules-of-herdr.md`.
- The order of the tab: `WHICH713-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, the captures): `GRADE/811e/` (not committed).
