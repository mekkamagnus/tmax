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
`red-title-1.log`, `round-1-green-title-2.log` under `GRADE/811b/logs/`. Its first five runs were red by
faults of the MEASURE (two would not even load — a brace, an annotation kept; then a screen handed as one string where the engine takes a list;
a private HOME that holds no folder of herdr; a rule of the title given its strings in the lines): read from its own errors, one by one.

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

The rows of the grader are F-1 to F-9; F-10 to F-18 are the MEMBERS of the coach (a place where the class of a
finding was open and the grader had not named it); F-19 to F-22 were found by the rows and by the neighbours while
the round was fixed. F-23 to F-26 are the four of round 2 (all MINOR, at the bar), fixed without another round. F-27 to F-29
were found by the chain.

| ID | Round | Criterion | Severity | The finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-8 | MAJOR | The welcome screen of a first run was said to go on by itself and to answer `idle`; the walk of the measure pressed Enter on it (it never waited), the screen is a selector (`❯ ✔ Auto (match terminal)`), and no rule knew it | fixed after round 1 |
| F-2 | 1 | C-8 | MINOR | `tmax_first_run_continue` asked for one common string ("Press Enter to continue") on `(bottom 8)`: a rule of `blocked` that is not strict | fixed after round 1 |
| F-3 | 1 | C-2 | MINOR | `instance.titleTail + chunk` joined the text `undefined` when there was no tail: a value read by accident | fixed after round 1 |
| F-4 | 1 | C-3 | MINOR | The row admitted any string for a region, and a list `("bottom" N)`, where the engine reads a string of three shapes and throws on a list | fixed after round 1 |
| F-5 | 1 | C-6 | MINOR | The Design said the shell the pty started and its children, "alive or ended", and Q-1 that "the facts still name its programs"; the code answers the descendants alive at the call, never the shell, and nothing after the end; the name of the row said otherwise | fixed after round 1 |
| F-6 | 1 | C-3 | MINOR | The header of the file of claude said "15 rules carried": 12 are carried and the rest are the rules of tmax | fixed after round 1 |
| F-7 | 1 | C-9 | MINOR | C-9 named "the frozen list, the registry" for `regexp-test`, a builtin of the stdlib that enters neither | fixed after round 1 |
| F-8 | 1 | C-3 | MINOR | Aliases with a space in it ("letta code") were written in five files: a name a program can never have | fixed after round 1 |
| F-9 | 1 | C-8 | MINOR | The rows fed a paper captured at 120 × 40 into a terminal resized to 100 × 30: lines past 100 columns were wrapped again | fixed after round 1 |
| F-10 | 1 | C-8 | MINOR | MEMBER-1: the comment of `TMAX_OWN` said the welcome goes on by itself | fixed after round 1 |
| F-11 | 1 | C-8 | MINOR | MEMBER-2: Q-6, C-8 and the comment of the row said the same, and "the two screens" | fixed after round 1 |
| F-12 | 1 | C-3 | MINOR | MEMBER-3: a comment of the row of C-7 said "the thirteen of the file" | fixed after round 1 |
| F-13 | 1 | C-3 | MINOR | MEMBER-4: the header of the engine said "the rule of tmax" (one) | fixed after round 1 |
| F-14 | 1 | C-3 | MINOR | MEMBER-5: the comment of the count in `tlisp-repl-393` said "the four" and named three | fixed after round 1 |
| F-15 | 1 | C-7 | MINOR | MEMBER-6: a rule of a manifest made by an init that threw (a pattern that does not compile) ended `agent-of-terminal` for EVERY terminal | fixed after round 1 |
| F-16 | 1 | C-1 | MINOR | MEMBER-7: `sh -c "claude -p"` was named `"claude` (the quote kept) and `zsh -c claude` was named `zsh` | fixed after round 1 |
| F-17 | 1 | C-1 | MINOR | MEMBER-8: the page of `terminal-facts`, the docstring of the primitive and its comment said "the family of the terminal" | fixed after round 1 |
| F-18 | 1 | C-3 | MINOR | MEMBER-9: the row "every rule has its head" never read `priority` | fixed after round 1 |
| F-19 | 1 | C-7 | MINOR | The example of the manual for `agent-manifests-set` called a variable as a function (`(agent-manifests)`), and the docstring said the same: a new row wrote the example and it threw | fixed after round 1 |
| F-20 | 1 | C-3 | MINOR | The `source` of the manifest of codebuddy was a string of data that named an issue: `description-rules-447` (R2) red since the build of the piece; the file had never been run on the branch | fixed after round 1 |
| F-21 | 1 | C-9 | MINOR | The standalone binds 172 names since `regexp-test` (a builtin of the stdlib); the row of `tlisp-reference-469` pinned 171: red since the build of the piece, and that file had never been run on the branch either | fixed after round 1 |
| F-23 | 2 | C-1 | MINOR | The extension of a script was dropped for .js, .mjs and .cjs alone: under bun, the runtime of tmax, `bun run tool.ts` named `tool.ts`; the docstring said "the extension of a script dropped" and no row read a .ts script | fixed at the bar |
| F-24 | 2 | C-6 | MINOR | After `-c` the first word of the command text was taken for the program: `sh -c "claude -p; sleep 600"` named claude for as long as the shell lived, so the terminal stayed an agent after claude ended | fixed at the bar |
| F-25 | 2 | C-4 | MINOR | The row of the rule that throws read the prefix of the label alone: a label with the prefix and no message passed it, where the manual and the docstring promise the message | fixed at the bar |
| F-26 | 2 | none | MINOR | A line of the record named 429, the registry, 393 and the frozen list beside a log that does not hold them (their last run was a log renamed out of the name of the round, on the tree before the fixes were committed) | fixed at the bar |
| F-27 | chain | C-9 | MINOR | A second file pins the count of the names the standalone binds: `vectors-reader-440` (S-24) read 171 where `regexp-test` makes 172. A NEW name in the suite by name, red ALONE on the head. The search the night before was by the name of a file and this one's did not match; a search by the NUMBER finds exactly two files | fixed after the chain |
| F-28 | chain | C-1 | MINOR | The mutant F7 survived the walk (`alive: true` for every terminal): the manager keeps a terminal whose SHELL ended, with `alive` false, and no row had ended a shell | fixed after the chain |
| F-29 | chain | C-10 | MINOR | The mutant I6 survived the walk (the BUILT manual names `regexp-test` wrong): the row read `Function: <name>` as a prefix. It reads the whole head of each of the six entries as the source writes it | fixed after the chain |
| F-22 | 1 | C-10 | MINOR | The page of apropos-documentation for `terminal` grew by the three rows of the piece (`agent-of-terminal` is T-Lisp now; a primitive of TypeScript is not on that page); the row S-8 of `special-forms-428` compares that page with the record of main once the rows that later pieces declared are taken out, and the piece had declared none: red since its build | fixed after round 1 |

## Round 1 — 8/10 (2026-12-23, 00:24 to 00:32; the coach 00:32 to 00:38)

glm-5.4[1m], head `d5d8f431`. C-8 NOT MET on F-1; every other criterion MET; eight findings MINOR. The coach
(`GRADE/811b/round-1/COACH.md`) named the class of each and nine members. Every finding was read against the code
before a line was changed: all twenty hold.

### M-4 — the welcome screen of a first run WAITS (00:34 to 00:35; `GRADE/811b/real-agent-welcome.test.ts`)

The coach's door for F-1: "one run of the measure that waits on the welcome with no key". A REAL Claude Code
(v2.1.329) in a fresh private HOME, through the real client; NOTHING typed after `claude`; the editor asked every
120 ms. Three screens in 91 seconds: the shell, its prompt after the command, and the welcome — "Welcome to Claude
Code", "Let's get started.", "Choose the text style that looks best with your terminal", "To change this later, run
/theme", "❯ ✔ Auto (match terminal)" and five alternatives, "Syntax theme: Monokai Extended (ctrl+t to disable)" —
**standing from 8.9 s to 91.2 s: 82 seconds. The prompt was never reached without a key.** (`round-2-welcome-1.log`) The engine answered
`idle`, `default_known_agent_idle_fallback`, for all that time: the paper says what the engine answered
(`GRADE/811b/real-agent-welcome.json`; the fixture of the piece carries `welcomeWaits`).

- The record of the build (M-2, B) said "it goes on by itself after Enter": both things in one sentence, and the
  first was never measured. The welcome is the THIRD screen of a first run that waits for a key.
- **The fix**: a third rule of tmax, `tmax_first_run_welcome` (blocked, 890, the screen, two strings of ITS screen:
  "Let's get started." and "To change this later, run /theme"). The row of the welcome reads `blocked` by it, with
  the title (none yet) and without.

### The fixes, by class (the coach's lines; `7725fa25` is the head before them)

- **A screen said to go on by itself and no run waited on it** (F-1, F-10, F-11): M-4; the third rule; the spec (C-8,
  Q-6), the comment of the translator and the rows say three screens.
- **A rule of `blocked` that is not strict** (F-2): `tmax_first_run_continue` asks for "Security notes:" beside "Press
  Enter to continue", on the screen. A new row hands the sentence ALONE and reads `idle`.
- **A value read by accident** (F-3): `(instance.titleTail ?? "") + chunk`. No row can be red: the change is of the
  type alone (the coach's line).
- **A row that admits a shape the engine throws on** (F-4, F-18): the row reads a region that is a string of the
  three shapes and a NUMBER for every priority.
- **The facts answer other programs than the Design says** (F-5, F-17): the door taken is the TEXTS, not the code.
  Nothing reads the name of a program that ended (no piece does), and a name that ended put in `programs` would make
  the engine name an ended agent again, against C-6. The Design, Q-1, the page of `terminal-facts`, the docstring of
  the primitive and the name of the row now say what the code does: the descendants alive at the call; nothing after
  the end. "The facts keep the names of the ended" is under "Out of this piece" for piece 3.
- **A count written in a text is not the count of what it names** (F-6, F-12, F-13, F-14): the header of a file is
  written by the translator as "12 rules carried and 4 of tmax" (the `own` count is passed to `writeManifest`), and
  the three comments say sixteen, the rules of tmax, and the five callables.
- **A criterion names an inventory the builtin cannot be in** (F-7): C-9 says 429 and 393 alone.
- **Dead data written by the translator** (F-8): an alias with a space in it is not carried and is printed; five files
  changed by their one line.
- **The rows read a screen of another shape than the one captured** (F-9): `answer` resizes the terminal to the
  `cols` and `rows` of the paper (120 × 40) before the screen is fed.
- **A manifest from an init that throws ends the list** (F-15): `agent-fact-of` reads the state under
  `condition-case`; a rule that throws gives `unknown` and a label that begins with `tmax_rule_error:` and carries the
  message. The row sets a manifest of claude with the pattern `(` beside the manifest of tm and reads that tm is still
  answered and claude answers `unknown`. **The row caught the fix twice**: the handler of `condition-case` in T-Lisp
  is `(error (var) body…)` (`evaluator.ts`: the parameter list is a LIST of symbols) — the first form bound a
  variable named `hashmap`, the second bound nothing, and both times `agent-of-terminal` threw; the third form stood.
- **The facts answer other programs than the family runs** (F-16): `zsh` is an interpreter like `sh` and `bash` (a
  shell asked for its options alone names no program: `/bin/zsh -l`, `-zsh`), and the quotes around a word are
  dropped. The page of the manual names the six interpreters.
- **The example of the manual called a variable** (F-19): `(agent-manifests-set (cons my-manifest editor/agents/state/agent-manifests))`
  in the page and in the docstring. Found by the row of the blank lines, which had copied the example.
- **A string of data named an issue** (F-20): the `source` of codebuddy. Found by the run of the neighbours:
  `description-rules-447` was green on main `2a4df20a`, red on the rebased head before any commit of the night
  (`333ce928`) — the previous session had not run that file. `one-on-tree.ts` runs a file on a disposable copy of a
  commit for exactly that reading.

### The source of the translation is a fixture, and a row runs the translator

herdr rewrites its folder of manifests when it checks its updates (`status.toml` changed during the session). A
translation whose source lives on one machine cannot be a row of the suite, and nothing ran the translator: every
mutant in it would have survived by construction. The 22 manifests are a fixture now
(`test/fixtures/terminal-811b/herdr-remote`: a copy made on 2026-12-23, the text of the Apache 2.0 licence beside
them, a README); the translator takes the folder it writes to as a second argument; **a row runs it on the fixture
and reads that the 23 files of the tree are what it writes, byte for byte** (C-3). "Never edited by hand" has a gate.
The 17 files that changed by nothing else were written byte for byte as they stood: the first proof.

### The rows that no finding asked for and a mutant would have found

Read against the drafted list of mutants before the walk: five checks of the code that no row saw. Each has its row:
of the patterns of one key SOME match (the second alone too); of two rules of one priority that both match the first
in the manifest; the blank lines of a REAL screen are not read; a program is named ONCE though two of its processes
run; the three rules of the first run ask for the strings the row names.

### The state of the rows and of the neighbours

- The file of the piece: **34 rows** (`round-2-rows-8.log`; 28 before). Its first runs were red by faults of the ROWS
  (a filter that left a rule out, `^b` on a line that begins with `a`, a list read before a stand-in was seen
  running, "agentOf(tm) is null" taken for a proof that tm runs — the facts name a program, an agent is nothing
  before a manifest names it): `rows-dev-2-1` to `rows-dev-2-7`.
- The inventories and the neighbours, each alone. **On the tree of the fixes at the bar** (`round-3-neighbours-1`, the
  last run of each): 429 (23), the registry (12), 393 (25), the frozen list (7), `special-forms-428` (19),
  `description-rules-447` (15), the terminal manager (8) — all green. Before them, on the tree of the fixes of round 1
  (`neighbours-dev-2-1`):
  the history (22), the view (21), `description-rules-447` (15, after F-20), `tlisp-reference-469` (30, after F-21: 172 names in the standalone), `special-forms-428` (19, after F-22), the file of the
  shell through `one-here.ts` (9): `neighbours-dev-2-1` (where
  the row of 447 was red), `round-2-neighbours-2`. Twenty more that read the modules, the pages and the inventories
  (`neighbours-dev-2-3`: there the row of 469 was red; it is green in `round-2-tlisp-reference-469`), twenty after them
  (`neighbours-dev-2-4`: there the row of 428 was red; it is green in `round-2-special-forms-428`), and the twenty-five
  files of the pages, of apropos, of the manual and of the info, each alone: all green (`round-2-neighbours-5`, `-6`).
- The measure M-3 still holds after the changes (`neighbours-dev-2-1`: the translation beside the folder of herdr,
  0 differences; 23 manifests, 131 rules, 28 rules of `contains` alone).

## Round 2 — 9/10 (2026-12-23, 01:45 to 01:52): THE BAR

glm-5.4[1m], head `4a8c8ec1`. **The bar: every criterion MET (C-11 DEFERRED to the chain); the 22 rows of round 1
closed by the grader, one by one; four findings, all MINOR.** The loop stops at its first 9 (the order). The four
were fixed AT THE BAR, as the pieces before did, without another round:

- **F-23** (C-1): the extension of a script dropped for `.ts` too (`.js`, `.mjs`, `.cjs`, `.ts`): bun, the runtime of
  tmax, runs scripts of TypeScript. A row reads `bun run /work/tool.ts` → `tool`.
- **F-24** (C-6): after `-c` an interpreter names NOTHING. A name read from the command text outlives its program:
  `sh -c "claude -p; sleep 600"` said claude for as long as the shell lived. Nothing needs that name: of one simple
  command the shell BECOMES the program (its line in the table is the program's own), of a compound text each command
  has a line of its own. The two rows that pinned `sh -c "claude -p"` → `claude` at the level of the name now read
  `undefined`, and a row through a real terminal reads the whole corner: `/bin/sh -c "<claude> 3; sleep 12"` is an
  agent while the stand-in runs, and none after it ended, though the shell lives (`programs` is `["sleep"]`). The
  first form of that row expected `programs` to be empty: the facts rightly name what runs (`round-3-rows-1.log`).
- **F-25** (C-4): the row reads the whole label — `tmax_rule_error: Invalid regular expression: missing )` — read
  first by a probe (`probe-label-2.log`), never from a guess.
- **F-26** (a line of the record): the four inventories are said with the log that holds their last run
  (`round-3-neighbours-1`). The grader read the logs closer than the tab had written them.

The file of the piece on the tree of the fixes at the bar: **35 rows** (`round-3-rows-2.log`).

## After the bar: the chain

### The decisions of the user on Q-6, Q-7 and Q-8 (2026-12-23 at about 02:31; WHICH713-ORDER.md, its last block)

All three as built, the labels quoted in the spec: Q-6 "Waiting for you (Recommended)" — the three screens of a first
run read `blocked`; Q-7 "Until the next turn (Recommended)" — `done` stays while its line is on the screen; Q-8
"Later piece (Recommended)" — the 17 rules dropped come in a later piece, its own issue, named in the comment on #811
at the landing and filed by the lead. For that name the 17 were counted against the manifests (not taken from the
label of the dialog, which said "two screen areas"): **eight areas not read yet hold 15 of them, and 2 are dropped for
a pattern** — the table is in the spec (Q-8). The user's question beside Q-8 (the hooks of the agents) is answered by
the lead: the report of an agent by itself is the step after the eight areas.

### The chain e1 — the Evidence (under the lock from 03:51:59 to 05:35:30 on 2026-12-23; on `b4f1f552`)

It waited in the queue of the lock from 02:10 (fifth). `GRADE/811b/landing/e1-*.log`.

- **The mutation run, once** (`e1-chain-mutations.log`; 69 mutants, `GRADE/811b/mutants-list.ts`; the copy of the head is
  made by `git archive HEAD`): the CONTROL green — the five files of rows alone on the head as it is. **67 killed, 2
  SURVIVED.** Each survivor was read at its door:
  - **F7** (`alive: true` for every terminal in `src/editor/api/agent-ops.ts`): no row had ended the SHELL of a terminal.
    The manager keeps a terminal whose shell ended (`terminal-manager.ts`: `alive = false` on exit, the instance stays), so
    the facts CAN answer `alive: false`; the row of C-6 ends a stand-in only. A row was missing → the row "a terminal whose
    SHELL ended is answered by the facts still, with alive false, and names no program".
  - **I6** (the BUILT `.info` names `regexp-test` as `regexp-testx`): the row read `Function: <name>`, a prefix. A row was
    missing → the row reads the whole head of each of the six entries of the piece, as the source writes it (`@r{…}`
    unwrapped).
  - **Seen under their mutants, under the lock** (`landing/w1-walk.log`, on `9da33c19`, the head that lands): the control
    green (36 rows in the file of the piece); **F7 KILLED** (35 pass, 1 fail) and **I6 KILLED** (35 pass, 1 fail), each by
    the row written for it. **The walk ends at 69 of 69.**
- **The full unit suite, once** (`e1-chain-suite.log`): 9,929 rows across 500 files; 9,895 pass, 23 fail (main `2a4df20a`:
  26 of 9,894). **Compared by name** with the baseline of main (`e1-compare-2a4df20a.log`): **17 AS ON MAIN, 6 NEW, 9
  GONE.**
  - **The six NEW names, each run ALONE on the head and read** (`landing-alone-1.log`):
    `reconnect-tui` (19 rows green), `hscroll-497-client` (24 green: its three names `tab-marks-cut`, `tab-ts4-zs`,
    `tab-zl`), `fikra-capture` (10 green; "timed out after 60000ms" in the suite). Five names red only with the suite, by
    time under its load — rows of timing through the real client (#301, #497); on main the suite fails another row of the
    same file of #497 (`tab-zs`: one of the nine gone). Not of this piece.
    **The sixth was real: `vectors-reader-440`, S-24, red ALONE on the head** — the second file that pins the count of the
    names the standalone binds (171; `regexp-test` makes 172). F-27. Fixed; green alone (25 rows).
  - The nine GONE are names red on main and green here (#426 real path ×2, #341, #497 `tab-zs`, #690 piece 2, #807 popup,
    SPEC-448, SPEC-624 ×2): rows of timing and rows main's head fails; nothing of this piece makes them pass.
- **The sweep, once** (`e1-chain-sweep.log`): 64 passed, 1 failed — `eval-47-tabs-viewport-misc`, at the step "when run
  inside the tmax repo the github remote resolves" (`has-remote` not found). **Measured on the clone of main `2a4df20a`:
  the same playbook fails at the same step** (`logs/landing-sweep-eval-47-on-main-3.log`), and it was the one failure of
  the sweeps of #807 piece 2, #713 and #690 piece 3: not of this piece.
  On the rebased head, once more (`landing/s1-sweep.log`, on `9da33c19`): 64 passed, 1 failed — the same playbook at the
  same step.
- **The typechecks**: `typecheck:src` 0, `typecheck:test` 0, `typecheck` 0 (`e1-chain-typecheck-*.log`).
- **The cost under the lock** (C-7b; `logs/e1-measure.log`): the engine 8.81 ms by call for the screen of claude and its
  sixteen rules (the row's limit is 40); the one read of the table of processes 117.9 ms.

### After the chain: the three rows, the rebase, the lighter set

- The three rows (F-27, F-28, F-29): `233f6bba`. The file of the piece: **36 rows**; `vectors-reader-440`: 25.
- **Main moved** under the chain: `2a4df20a` → `a300c1a0` (two commits, `docs/rfcs/RFC-063-markdown-agenda.md` and
  `docs/rfcs/examples/agenda/daily-2026-12-21.md`: nothing of the piece). Rebased clean: sixteen commits, no conflict;
  the head that lands is `9da33c19` and after.
- **What differs between the head the suite ran on (`b4f1f552`) and the head that lands**: `git diff --stat b4f1f552 HEAD`
  names four files — the two of main, and the two test files of the tab (the rows of the piece and the count of 440). No
  file of `src/`, of `scripts/` or of the manual differs. **So the suite of e1 stands for the head that lands**, and the
  lighter set of the lead (2026-12-18 23:25) was run on the rebased head for what the four files can reach:
  - **Sixteen files alone** (`logs/landing-rebased-1.log`): the five test files that read what main gained (`adw-workspace`,
    `browse-url`, `buffer-index-691`, `command-docstrings-429`, `markdown-agenda-826`), the file of the piece,
    `vectors-reader-440`, and the nine files that read the whole tree (447, 469, 428, the registry, 393, the frozen list,
    448, 424, info-nodes): **fifteen green**. The sixteenth, `adw-workspace` ("a new workspace: eight lowercase hex
    characters…"), is red ALONE on the clone of main too (`logs/landing-adw-workspace-on-main-2a4df20a.log`): its row pins
    the creation time of a workspace to `/^2026-12-1\dT/`, a range that ended on 2026-12-19 (written on 2026-12-17 by the
    engine, `4b4d7dc5`); the wrapper of the suite runs every file of `test/unit` BUT `adw-*`, so no suite and no baseline
    ever sees it. Not of this piece; a point for the lead.
  - **The three typechecks** on the rebased head: 0, 0, 0 (`logs/landing-rebased-typecheck-*.log`).
  - **The sweep once on the rebased head** (`landing/s1-sweep.log`): 64 passed, 1 failed — `eval-47-tabs-viewport-misc`
    at the same step, as on main.
  - **The two survivors under their mutants** (`landing/w1-walk.log`): the control green; F7 and I6 KILLED, each by the
    row written for it (35 pass, 1 fail): **69 of 69 mutants killed.**
- The sweep's playbook of Markdown leaves two files in the root of the worktree (`daily/<date>.md`, `test-markdown-full.tex`):
  read, then removed by their exact names.
### The chain e2 — the Evidence on the head after the second rebase (under the lock from 08:05:55 to 09:51:07; on `ab785c52`, main `c3afc0b6`)

Main had moved by CODE in five files the piece changes (the landing of #839 piece 3), so the whole rule stood: the head was
rebased, the baseline of the new main was made (`b2`: 25 failures of 9,922 rows), and the chain ran again whole.
`GRADE/811b/landing/e2-*.log`.

- **The mutation run, once**: the control green (36 rows in the file of the piece); **69 of 69 KILLED**, exit 0.
- **The full unit suite, once**: 9,958 rows across 502 files; 9,928 pass, 19 fail (main `c3afc0b6`: 25 of 9,922). **By name**:
  **16 AS ON MAIN, 3 NEW, 9 GONE** (`e2-compare-c3afc0b6.log`). The three NEW names, each run ALONE on the head and read
  (`logs/landing3-alone-1.log`): `reconnect-ladder` (#301 RemoteEditor.reconnect: 18 rows green), `hscroll-497-client`
  (`tab-ts4-g$`: 24 green), `server-daemon-hardening` (the guard of 150 s on a file: 17 green) — red only with the suite,
  by time under its load. Nothing of the piece.
- **The sweep, once**: 64 passed, 1 failed — `eval-47-tabs-viewport-misc`, at the step of the remote of git, as on main.
- **The typechecks**: 0, 0, 0. **The cost under the lock**: the engine 4.69 ms by call; the one read of the table of
  processes 115.4 ms (`logs/e2-measure.log`).
- On that head, before the chain: the three typechecks 0; eighteen files alone green (`logs/landing2-neighbours-1.log`, and
  `logs/landing2-tlisp-reference-469.log`: that file ended by a limit of 15 minutes beside the suite of the baseline, and
  passed whole alone — 30 rows — with a limit of 40).

### Main moved a THIRD time under the chain e2: `c3afc0b6` → `c759c02d` (the landing of #840, thirty commits, with code)

Six files are touched by both: `.chore44-baseline/api-names-static.txt`, `docs/tmax/tlisp.info`, `docs/tmax/tlisp.texinfo`,
`command-docstrings-429`, `editor-api-registry`, `tlisp-repl-393`. So the whole rule stands once more. **Rebased in two stops**
(the line of the count: **1740 = the 1735 of main + the five of the piece**; the built manual rebuilt from the merged source
and read equal to its build, with no line of difference after the first). The head is `a4057c7d`. Read after the rebase,
since a rebase runs no hook of the commit: no marker of a conflict committed anywhere; the piece differs from main in the
same 67 files; the registry reads 500 (the four primitives of #840; the piece changes no count of it) and the frozen list
names `terminal-facts` beside them. **A near miss is written here**: at the second stop the block was five lines and a first
form of the script indexed it one line short; it refused — and the rest of that command, joined with `;`, STAGED the file
with its three markers. Nothing was committed: the staged copies were read before the rebase went on (0 marker), and the
lesson is in the memory of the tab: a step that can refuse is a command of its own.
- The whole rule on this head: the baseline of `c759c02d` (`b3`, queued at 09:57), the chain `e3` (started when the
  neighbours of the head are green), then the landing. ### The landing on B — the decision of the LEAD (2026-12-23 at 10:25; WHICH713-ORDER.md, "THE LEAD")

The tab had put the question at 10:03: A, the whole rule a third time (the baseline of the new main, then the chain with
its 69 mutants and the full suite); B, the comparison by delta. **The lead took B**, under its own decision of 2026-12-18
at 23:25 (the lighter set after a rebase whose delta does not touch the piece). **The fact it stands on, measured by the
lead:** the delta of main (`c3afc0b6..c759c02d`, the landing of #840) and this piece share NO file of code. What the two
touch in common: three test files (`command-docstrings-429`, `editor-api-registry`, `tlisp-repl-393`), the manual
(`tlisp.texinfo` and its `.info`) and one baseline (`.chore44-baseline/api-names-static.txt`). It is a decision of the
lead, not a word of the user; the lead reports it.

- **The chain `e3` and the baseline `b3` were STOPPED** (both this tab's), by the pids of their processes with their start
  times read first (`GRADE/811b/my-trees.ts`): `e3` while it waited in the queue — "SIGTERM ended this run; it left the
  queue." `b3` had been given the lock at 10:25:14, thirty seconds before the reading (the lead's word said "if it still
  waits"): it is not needed for B and it held the lock against the lead's own rebuild of the binary, so it was ended too,
  the leaves of its tree first, every pid checked against the start time of the reading. The tools cleaned up by their
  own lines: the runner "ended 5 processes"; the script of the baseline "what it had started was ended with it; the trio
  it made is removed." The lock went to the lead's rebuild at 10:27:17. **No baseline of `c759c02d` exists**: the ended
  run left a partial log of 20 KB beside the baselines which named that main on its first line (a `make --from-log` on
  it would have written a false baseline): read, then removed by its exact name.
- **A slip of the tab in the lighter set (10:38 to 10:50), written whole.** `--limit 15m` was typed before the files of
  `one-here.ts`, which takes no option; the two words were taken for names of files. `bun test --limit` is a run with no
  file named, and it discovered and ran every test file it could for twelve minutes, until the limit of the runner ended
  it — among them the probes of the landed pieces #690, #713 and #807 under `GRADE/`, which wrote their papers again.
  **Twenty files of evidence of landed pieces were overwritten and RESTORED** from the cache outside the worktree
  (`GRADE/811b/restore-papers.ts`: each read back equal to its original); three had not changed. Nothing tracked by git
  changed; no process was left; the two measures that start a real Claude Code failed in 3 ms (no settings under the
  private HOME): no agent ran. Both runners of the kit refuse now an argument that is an option they do not know and a
  file that is not there (proven by hand, nothing ran). The lessons are in the memory of the tab (116, 117).
- **The lighter set on `6d67ba43`, the head that lands — NOTHING LEFT OUT**; every file ALONE through the runner, on a
  quiet machine (the files through the real client before anything took the lock):
  - **The files of the piece**: `agent-state-manifest-811b` (36 rows), `vectors-reader-440` (25): green.
  - **The nine test files #840 brought**: `buffer-fontify-840` (29), `face-line-840` (14), `markdown-code-840` (28),
    `markdown-tags-840` (52), `command-docstrings-429` (23), `editor-api-registry` (12), `tlisp-repl-393` (25): green.
    **`faces` (51) and `languages` (37): green alone on the quiet machine.** In the first run, beside the full suite of
    the baseline, five of their rows "timed out after 5000ms" — `faces`: "F1-4 an insertion asked beyond the end of a
    line is made at that end…", "F1-4 an edit that changes no text goes through the same rule…"; `languages`: "F2-2 the
    terminal client: a line before the range changes nothing…", "F2-3 the capture: the tokens of the file stay…", "F2-3
    the terminal client: the tokens of the file stay…" — runs beside a loaded machine, not failures of this piece (the
    lead's word). `languages` is green alone on the clone of `c759c02d` too (37). The tenth,
    `tmax-use/tests/tags-840.tmax-use.ts`, runs in the sweep: passed.
  - **The three test files in common, by name**: 429, the registry, 393: green.
  - **The files that read the whole tree and the manual, the four inventories among them**: `description-rules-447` (15),
    `special-forms-428` (19), `docstring-reader-448` (10), `help-text-424` (28), `info-nodes-428` (5),
    `variable-page-425` (32), `chore44-baseline-inventory` (7), `tlisp-reference-469` (30: alone, a limit of 40 minutes),
    `tlisp-reference-473` (3), `macro-page-428` (13), `tlisp-standalone-module-loader` (3), `tlisp-standalone-profile`
    (3), `module-system` (8), `evaluator-module-boundaries` (12), `reload-module-406` (16), `help-page-faces` (16),
    `help-faces-446` (10), `help-page-languages` (16), `help-capture-446` (9), `help-mode` (7), `help-quit` (34),
    `help-scroll-449` (25), `help-search-451` (18), `help-wrap-449` (7), `apropos` (6), `apropos-command` (8),
    `describe-function` (7), `describe-help-rendering` (5), `describe-key` (7), `helpgrep` (5),
    `function-page-once-rfc054` (2), `help-prefix-cheatsheet` (3), `mode-page-445` (39), `info-keyboard` (26),
    `info-reader` (6), `info-round2` (28), `man-help-defects` (14), `man-page-viewer` (12), `mx-nested-describe-status`
    (1), `server-test-helpers` (10), `terminal-view-manuals-681` (8): green.
  - **The terminal, and the files the deltas of the day brought**: `completion-at-point-807` (46), `repl-completion-839`
    (18), `eval-435` (20), `list-library-438` (34), `symbols-436` (26), `special-forms-428-real` (2),
    `definition-source-426-real` (2), `markdown-agenda-826` (56), `browse-url` (36), `buffer-index-691` (31),
    `terminal-manager` (8), `terminal-history-681` (22), `terminal-view-681` (21), `terminal-view-draw-681` (11),
    `terminal-view-tui-681` (1), `shell-resume-641` (7), `shell-kill-498` (9), `terminal-repaint-640` (4), `pty` (5),
    `terminal` (4), `ansi-parser` (15), `shell-integration` (9, through `one-here.ts`): green.
  - **Red, and on main by name — so not new** (each is among the failures of the baseline of main `c3afc0b6`; none was
    touched by the piece or by the delta of #840): `markdown-module-boundaries` (AC11.1, AC11.2),
    `editor-fixture-isolation` (AC12.2), `test-core-bindings-split` ("should load normal mode bindings from normal.tlisp":
    a stale command string for `h`, read beside main at 00:19), `helpful-rich-help` ("help-source-location is nil for a TS
    primitive"). **No failure is NEW by name on the head that lands**, so nothing had to run alone on both trees beyond
    `languages` (green on both). The logs: `logs/landing3-neighbours-1.log`, `landing3-neighbours-469.log`,
    `landingB-a` to `landingB-d`, `landingB-languages-on-head.log`, `landingB-languages-on-main-c759c02d.log`.
  - **The three typechecks** on the head: 0, 0, 0 (`logs/landingB-typecheck-*.log`).
  - **The six mutants in the shared files** (`landing/w3-walk.log`, under the lock, on `6d67ba43`): the control green (36
    rows in the file of the piece); **I1 to I6 KILLED, each by the row written for it — 6 of 6.** The other 63 of the
    list live in files the delta of main did not touch and were killed by the walk `e2` (69 of 69) on `ab785c52`: their
    files and their rows are the same on this head. **So every mutant of the list is killed on the head that lands.**
  - **The sweep, once** (`landing/s2-sweep.log`, on `6d67ba43`): **65 passed, 1 failed** — `eval-47-tabs-viewport-misc`,
    at the step of the remote of git, as on main (measured on the clone at 05:40: `landing-sweep-eval-47-on-main-3.log`).
- **What stands for the full suite on this head**: the suite of `e2` ran whole on `ab785c52`. Between that head and
  `6d67ba43` there are the delta of #840 — no file of code in common with the piece, by the lead's measure — and the
  papers of the tab. Every test file that delta can reach ran alone on the head that lands; nothing new by name.
### Main moved a FOURTH time, under the sweep `s2`: `c759c02d` → `02af526f` (one commit of docs of the engine)

`adws/engine/README.md`, `docs/learnings.md` (four lines: its rule 6, a text is never handed to an edit from a line
number nobody read) and `test/unit/adw-flow.test.ts` (+21). **No file in common with the piece.** Rebased clean, no
stop: the head that lands is `22ced1cd`. Between `6d67ba43`, where the lighter set ran, and this head there are those
three files of main — which no row of the piece reads — and the papers of the tab.

- **The three typechecks** on this head: 0, 0, 0 (`logs/landingB2-typecheck-*.log`).
- **The test file main changed**, alone: `adw-flow.test.ts` is the engine's, and the wrapper of the unit suite leaves
  `adw-*` out. On the head: **105 pass, 1 fail** — "(unnamed): a beforeEach/afterEach hook timed out for this test"
  (`logs/landingB2-adw-flow.log`). **On the clone of `02af526f`, alone: 103 pass, 3 fail, all by time** (two rows "timed
  out after 5000ms" and the same hook; `logs/landingB2-adw-flow-on-main-02af526f.log`). The head that lands does no
  worse than main: nothing new by name, nothing of the piece.
- **The sweep, once on this head** (`landing/s3-sweep.log`, under the lock): **65 passed, 1 failed** —
  `eval-47-tabs-viewport-misc`, at its step of the remote of git, as on main.

### The landing

- **Landed on main `630270e4` on 2026-12-23 at 11:51**: `git push origin issue-811-b:main`, without force, a fast-forward
  of `02af526f` (the code head `22ced1cd`; the two commits after it are papers). `check-content --from origin/main --to
  HEAD`: exit 0, read alone. Main had not moved a fifth time at the push (read before and after).
- **ONE comment on #811** (`GRADE/811b/comment-811.md`), read whole before it went — four faults of the draft were found
  by that reading (a backtick inside a backtick; 29 findings, not 26; "no suite had ever run" was false: nobody had run
  those files ON THE BRANCH; a range of measures): it says that C-5 of the first piece is REPLACED, names the decisions
  of the user and the later piece of Q-8 by its eight areas, and says the lead files it.
  https://github.com/mekkamagnus/tmax/issues/811#issuecomment-7978471344. **The issue stays open.**
- The stale `origin/issue-811-b` (at `9436d47e`) is the lead's to drop; the local branch is at the head that landed plus
  the Status commit.
