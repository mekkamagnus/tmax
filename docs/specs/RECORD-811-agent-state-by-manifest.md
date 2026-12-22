# RECORD-811 — the record of the run of the state of an agent by a manifest (#811, piece 1b)

The spec: [SPEC-811-agent-state-by-manifest.md](SPEC-811-agent-state-by-manifest.md). The branch `issue-811-b`,
from `origin/main` `202b0631`, rebased on `2a4df20a` on 2026-12-23 at 00:05 (M-3, below). The tab `work-811-agents-reading`
(WHICH713). The grader: glm-5.4[1m], headless;
the bar 9; the coach before the fix of every round below the bar; the cap ten. The kit and the logs are outside
the tree (`GRADE/811b/`, untracked).

## Before the first row (2026-12-22, 21:15 to 21:45)

- Read: the issue with its comments, the spec of the first piece whole, `terminal-manager.ts`, `agent-ops.ts`
  whole, the signatures of `shell-ops.ts`, the head of the record of the first piece.
- **The license of herdr**: herdr.dev — "The app, herdr-core and Herdr TUI are open source under Apache 2.0".
- **The census of the manifests** (READ ONLY; `GRADE/811b/census-manifests.ts`, `census-shapes.ts`):
  22 files, 144 rules, version `2026.10.11.1` for claude and codex. Regions: `bottom_non_empty_lines(N)` ×69,
  `whole_recent` ×41, `osc_title` ×19, `osc_progress` ×6, seven others ×9. States: blocked ×62, working ×56,
  idle ×19, unknown ×7 — no `done`. Keys of a rule beyond the four of its head: `visible_blocker` ×59,
  `contains` ×56, `visible_working` ×56, `any` ×49, `line_regex` ×34, `regex` ×30, `not` ×21, `visible_idle`
  ×18, `all` ×10, `skip_state_update` ×4.
- **The regexes of T-Lisp**: `string-match-spans` alone, with `gu` or `giu`; no flags given by a caller — hence
  `regexp-test` (C-9). *(Read then; half true — measured in M-3a, below: a modifier group goes through.)*
- **The title**: nothing in `src/core/terminal-screen.ts` or `terminal-history.ts` reads an OSC title.
- **The RegExp of Bun 1.4.5**: the modifiers `(?i:…)` compile; `\x{…}` and `\A` do not (the Unicode mode) —
  `GRADE/811b/probe-flags.ts`.

## The rows before a line (21:50 to 22:05)

22 rows written first, on a tree where nothing of the piece stood; a stub that answers nothing was put in for the
one export the file names, so that the file loads and each row is red BY NAME: **22 red, 0 green**
(`GRADE/811b/red-1.log`). The file of the first piece (`agent-of-terminal-811.test.ts`, 15 rows) is removed: nine
of its rows pinned the trace on the screen and the status `exited`, which this piece replaces; the others are
carried into the new file.

## The build (22:05 to 23:25) — `a0f4f013`, `fd60856d`

TypeScript: `terminal-facts` in place of `agent-of-terminal` (`src/editor/api/agent-ops.ts`), the title kept by the
terminal (`keepTitle` in `src/core/terminal-manager.ts`), `regexp-test` (`src/tlisp/stdlib.ts`). T-Lisp:
`src/tlisp/core/agents/state.tlisp` (the engine) and 23 files of data beside it, written by
`scripts/translate-agent-manifests.ts`: **127 rules of 144 carried, 17 dropped** (the translator prints each with
its reason: a region tmax does not read, or a pattern that cannot be written for JavaScript — 5 of the 17 are of
claude, 5 of codex; *(counted again against the files of herdr in M-3c, below: the first count said 4 of claude)*). Three rules of tmax for claude (`tmax_turn_done`,
`tmax_trust_dialog`, `tmax_first_run_continue`) and a manifest without a rule for codebuddy. Required at startup in
`bindings/normal.tlisp`.

The file of the piece: `test/unit/agent-state-manifest-811b.test.ts`, **27 rows**. The three inventories: 429 (23),
the registry (12), 393 (25) — the callables are the 1729, the primitives of the registry stay 496 (`terminal-facts`
in the place of `agent-of-terminal` in `.chore44-baseline/api-names-static.txt`). The manual: six pages
(`agent-of-terminal`, `agent-state-of`, `agent-manifest-for`, `agent-manifests-set`, `terminal-facts`,
`regexp-test`) and `tlisp.info`.

### What the first green run taught (each fault read from its own error)

- **F-1 — the body of a module stands INSIDE its `defmodule`.** The first files closed the form on the export line:
  the variables landed outside the module and a qualified name found nothing. Both writers (the translator, the
  engine) were fixed.
- **F-2 — `nil` is not a list in T-Lisp.** `dolist`, `append`, `car`, `nth`, `cadr` refuse it, and an empty list is
  true: the first loops never ended. Every list is guarded before it is read, a list is built by `filter`, a loop
  ends on `(not (null x))`.
- **F-3 — a key a rule does not have must hold by itself.** `regex` and `any` absent were read as "does not hold":
  nine of ten red rows were this one fault.
- **F-4 — `screen` is a string too.** The region of the title was told by `stringp`: every rule of the screen was
  read on the title.
- **F-5 — a backslash that a pattern keeps is written FOUR times in a file of T-Lisp** (the escapes of a string are
  decoded twice; the convention "#151" of the modules) and twice through a code string given to `executeTlisp`.
  The translator wrote two: every pattern of the 23 files had lost its backslashes, silently. A row that hands a
  pattern back to T-Lisp must double them too (`lispPattern` in the file).
- **F-6 — the match of the HIGHEST priority wins**, whatever the order of the file (a manifest made by an init is
  not sorted; a rule without a priority has none).
- **F-7 — a variable of a module cannot be set by `setq` from outside.** The piece has the setter the other
  modules have: `agent-manifests-set` (C-7).
- **F-8 — a region is one string** (`"title"`, `"(bottom 12)"`, `"screen"`), as the files write it; the title is
  read as one line by a rule of a line.
- **F-9 — an empty screen is not an error**: `agent-state-of` with no list of lines reads the empty text (found by
  the measure of the cost).
- **F-10 — the capture of the first piece holds 19 TITLES**: `✳ Claude Code` at the prompt (set at the bytes 7973,
  19523, 29755), `◐`/`◑ Claude Code` during a turn. It holds too `]7501;` (the protocol by which an agent reports
  itself: a later piece), `]11;` and `]8;`. On it the engine answers `idle` at the prompt (12288), `done` at
  20480 and `working` at 28672 — by the rule of the TITLE, `osc_title_working`, not by the rule of the screen.

### M-2 — the measure on the real agent (22:45 to 23:10; `GRADE/811b/real-agent.test.ts`)

A REAL Claude Code (v2.1.329) in a terminal of a PRIVATE editor through the REAL client: a daemon of the process on
a private socket, the client in a pseudo-terminal of 120 × 40, a private HOME with a copy of the settings of Claude
Code alone (the provider), `SPC !` for a shell, `claude` typed, a turn typed. Every 120 ms the editor was asked
`agent-of-terminal`, `terminal-facts` and the lines of the screen. Ten runs (the first nine taught the walk through the first screens
and the converter of the answers of the daemon); the
paper of the last is the fixture `test/fixtures/terminal-811b/claude-real-811b.json` (six moments; the path of the
folder of work cut to `<work>`; no name or path of the user — checked by the script that curates it).

- **A** — the shell alone: no agent.
- **B — the first run in a HOME that never ran it, three screens before the prompt**:
  1. an animated welcome (`Syntax theme: Monokai Extended (ctrl+t to disable)`): it goes on by itself after Enter;
  2. `Security notes … Press Enter to continue`: the program WAITS for a key;
  3. the dialog of trust of the folder: `❯ No, exit` / `Yes, I trust this folder` / `Enter to confirm · Esc to
     cancel`, with **No, exit selected** — Enter there ends the program (measured: the walk pressed Enter and the
     agent was gone). It WAITS for a key.
  **No rule of herdr knows the two that wait**: the engine answered `idle`, `default_known_agent_idle_fallback`,
  for both (the fixture keeps it as `measured`). Two rules of tmax were written on these two screens
  (`tmax_first_run_continue`, 900; `tmax_trust_dialog`, 980) and the rows pin `blocked` for both.
- **The title comes after the dialog of trust**: before it the title is `nil`; then `✳ Claude Code`.
- **C — a turn** (`Reply with the single word pong and nothing else.`): `idle` by `osc_title_idle`; then
  `working` by `osc_title_working` (`◐ Claude Code`, `◑ Claude Code`); then `done` by `tmax_turn_done` on
  `✻ Sautéed for 5s · done 11:09 PM` with the title back to `✳` (250). The answer was `⏺ pong`.
  At the FIRST sample read working the screen holds `✢ Gitifying…` and no `esc to interrupt` yet: without the
  title the screen still says `working`, by `live_turn_working` of herdr (a line of thought). A row pins it — the
  sentence first written there ("the screen does not know yet") was false, and the row said so.
- **E — the end**: `/exit`: the title is set to the EMPTY string, then the program is gone and the terminal is no
  agent. `/exit` + Enter typed in ONE write reached Claude Code as `/` alone once its menu of commands had opened;
  the measure types in three writes. Not a fault of this piece (the terminal of tmax gave the bytes as they came);
  noted for the tab that owns the terminal mode.
- **The cost** (`GRADE/811b/cost.test.ts`, 23:20, a machine under the load of another tab): `terminal-facts`
  140 to 170 ms by call (the one read of `ps`); the engine alone 2.6 ms on an empty screen, 4.0 on a turn, 6.0 on
  the end of a turn (fifteen rules, the patterns compiled by call); `agent-of-terminal` 177 to 196 ms. A list of
  ten agents would cost about 60 ms of engine and one read of `ps`: asked when a list opens, never at a key.

## Measured before round 1 (2026-12-23, 00:05 to 00:13) — M-3

The session that took the piece on measured the three points this record held as READ in the source, and the one the
spec held as unmeasured (Q-5). The file: `GRADE/811b/measure-read.test.ts`; the logs `round-1-measure-read-6.log` (the run that is whole; its five runs before are `measure-read-dev-N.log`),
`red-title-1.log`, `round-1-green-title-2.log` under `GRADE/811b/logs/`. Its first three runs were red by
faults of the MEASURE (a screen handed as one string where the engine takes a list; a private HOME that holds no
folder of herdr; a rule of the title given its strings in the lines): read from its own errors, one by one.

- **The rebase** on main `2a4df20a` (the thirteen commits of #839 piece 2): one conflict, the line of the count of the
  callables in `tlisp-repl-393` (main 1726; the branch 1729 on the old base). The row read **1731** on the head
  (`GRADE/811b/logs/after-rebase-tlisp-repl-393.log`): the 1726 of main and the five callables of this piece
  (`agent-state-of`, `agent-manifest-for`, `agent-manifests-set`, `regexp-test`, `terminal-facts`; `agent-of-terminal`
  was counted by the first piece).
- **M-3a — a flag to a pattern of the interpreter.** Read: "`string-match-spans` alone … no flags given by a caller —
  hence `regexp-test`". **Measured: half true.** No builtin takes a flag as an argument (the one other RegExp of the
  stdlib is built with `gu` or `giu`, `src/tlisp/stdlib.ts:70`); but a modifier group goes through: `(?i:abc)` matches
  `ABC`, `(?s:a.c)` matches across a newline, `(?m:^c)` on the second line. So `regexp-test` is not the only way to a
  flag: it is the way that keeps the flags APART from the pattern, as the manifests of herdr write them
  (`line_flags = "i"`, a list beside the list of the patterns), with no surgery on the patterns carried. The spec
  says so now (Design).
- **M-3b — the title at every cut (C-2). A defect, found and fixed.** The row of C-2 cut the stream once (after `ab`).
  Measured at every cut of two sequences (OSC 2 ended by BEL; OSC 0 ended by ST): **53 cuts; the title was lost at
  one — the cut between the ESC and the bracket** (a chunk that ends on the ESC and a chunk that begins with the
  bracket: neither holds the start of a sequence). The row is in the file of the piece ("AT EVERY CUT"), seen RED by
  name on the head before the change (`red-title-1.log`), green after (`round-1-green-title-2.log`: 28 rows).
  The fix has two halves, and the first alone left the row red: the scanner keeps an ESC that ends a chunk, AND the
  door that calls it lets through every chunk that holds an ESC (it let through a chunk that holds a whole start, or
  a chunk after a tail).
- **M-3c — the translation read back THROUGH the interpreter (Q-5).** The row of C-3 compiles every pattern, but it
  takes each pattern from the file of tmax: a round trip. A pattern that lost its backslashes compiles all the same
  (`d+` where herdr wrote `\d+`). Measured: for each of the 22 files of herdr (READ ONLY,
  `~/.local/state/herdr/agent-detection/remote`), rule by rule, what the INTERPRETER holds beside what the translator
  writes from the source (`patternOf` and `TMAX_OWN` taken from the TEXT of the translator, never copied): id, state,
  priority, region, every pattern with its flags, `contains`, `any`, `all`, `not`, and the four hints not carried.
  **127 carried, 17 dropped, 130 rules in the interpreter (the 3 of tmax): 0 differences**; carried + dropped is the
  144 of herdr.
  - **claude, counted against its file**: 17 rules; 5 dropped — `background_agents_working` (a region above the box
    of the prompt), `live_blocked_form` and `generic_permission_prompt` (the region after the last horizontal rule),
    `live_prompt_box` (the body of the box of the prompt), `osc_progress_idle` (OSC 9;4) —; **12 carried, and the 3 of
    tmax: 15.** Two sentences of this record and one of the spec were wrong (13 carried; 4 dropped; and
    `bash_permission_prompt` named among the dropped: it is CARRIED, its region is the screen). They are corrected
    here and in the spec, and the row of C-3 pins 15 and 12.
  - The 17 dropped: claude 5, codex 5, copilot 1, grok 2, kiro 2, letta 1, qwen 1.
- **M-3d — the engine over the 23 manifests (Q-5).** Every rule of every manifest runs on an empty screen, and once
  with the first 40 lines of the real capture under a title, without an error; the **27 rules of `contains` alone** each
  fire on their own strings or are beaten by a rule of a higher priority. **letta is the one exception to "no rule
  matched → `idle`"**: its manifest of herdr ends with a catch-all, `no_live_state_evidence` (priority 0,
  `(?s)^.*$`, the state `unknown`), which matches the empty text too; so letta with nothing on its screen answers
  `unknown`, by its own data. The 22 others answer `idle`, `default_known_agent_idle_fallback`.
- **The neighbours of the door** (it lets more chunks through): 12 files of the terminal, each alone
  (`round-1-neighbours-terminal-1.log`, 15 of 16 green with the file of the piece and the three inventories). Two rows of
  `shell-integration.test.ts` were red there ("editor resize resizes the active PTY", "the active-terminal getter
  resolves without boundp"). **Not the change: the runner.** Five samples: four runs through `one.ts` red; the same
  file green on a copy of main `2a4df20a`, on a copy of the head before the change (`333ce928`) and on the worktree
  WITH the change — each with the environment of the account inherited (`one-on-tree.ts`, `one-here.ts`). `one.ts`
  hands a test five settings and no `SHELL`, and these rows start the shell of the account (the lesson of #634
  written in `suite-in.ts`); they are not among the 17 failures of the baseline of main. A file whose rows start a
  shell runs through `one-here.ts`.
- **Not measured still**: the suite of the branch, the sweep, the mutations (the chain at the 9); the 22 agents on a
  screen of THEIR program (no capture of them exists: Q-5).

## Findings

(none from the grader yet: round 1 has not run)

## Round 1

(not yet)
