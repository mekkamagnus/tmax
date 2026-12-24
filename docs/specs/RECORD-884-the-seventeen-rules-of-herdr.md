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
  - `permission` (080544, on the manual mode; the earlier runs 053944/054819 were the AUTO mode
    and their turn RAN without a prompt — 053944 keeps 0 bytes and 0 OSC, its writer never wrote
    the stream): the prompt of permission of Bash for a command the rules cannot allow (curl),
    `Do you want to proceed?` with `Esc to cancel · Tab to amend`. What the samples of the paper
    ANSWER is `working osc_title_working` or `idle live_prompt_box` (the labels of piece 1b):
    NOT ONE of the rules carried reads this screen — `live_blocked_form` asks the lower-case
    `esc to cancel` and the case is kept (C-4 of the spec of piece 1b). The fix of the round 1
    (F-2): three rules of tmax (`tmax_bash_permission`, 960) written for the footers 2.1.329
    writes; the row of the suite reads the fixture `test/fixtures/terminal-884/claude-real-884.json`.
  - `fetch` (055945): the prompt of WebFetch, `Do you want to allow Claude to fetch this
    content?`. The samples answer `working osc_title_working` / `idle osc_title_idle`: no rule
    carried asks for this sentence. Fixed by `tmax_fetch_permission` (960) the same way.
  - `question` (061709): AskUserQuestion, `Enter to select · ↑/↓ to navigate · Esc to cancel`.
    The samples answer `working live_turn_working` / `idle live_prompt_box`: herdr's
    `live_blocked_form` asks the LOWER-CASE `enter to select`. Fixed by `tmax_ask_question` (960).
  - `background` (062941): two agents in the background, the line
    `✻ Waiting for 2 background agents to finish` above the box; `background_agents_working`
    (965) reads it through `last_non_empty_above_prompt_box` — measured on the rows of the paper
    (a probe of the session on the exact rows: `working` by `background_agents_working`). The
    samples of the paper answer `working osc_title_working` because the TITLE of a turn (1100)
    stands over the rule of the line (965) — herdr's own ranking; the line is read when the title
    is at rest (✳, 250).
  - THE FOOTERS OF THE MODES: the samples of the question paper at 06:18:48–49 hold
    `⏵⏵ auto mode on` in the footer of one moment (the shift+tab of the launch loop ran on the
    first screens); every moment a screen of a dialog stands was captured on the MANUAL mode
    (`⏸ manual mode on` on its screen).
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
- **M-10 — the neighbourhood.** At the head after the fixes of round 1 (the commit `cd293611`),
  one file alone through `GRADE/811e/one.ts`, the logs
  `GRADE/811e/logs/round-1-r2-*.log`: piece 4 (`agent-state-dropped-rules-884`) **41 pass,
  0 fail**; piece 1b (`agent-state-manifest-811b`) **39 pass, 0 fail**; the list
  (`agent-list-811c`) **21 pass, 0 fail**; the hooks (`agent-hooks-811d`) **40 pass, 0 fail**;
  the ledger (`agent-ledger-schema`) green (26 pass, log `round-1-r1-agents`). The manual
  rebuilt (`makeinfo`), the rows of C-10 green.
- **M-11 — the private folders of the measures** are named in `.private-folders-of-811e.txt` of
  the worktree (the kit reads it); the folder of the tree of main of M-4 is on the list too.

## Rounds

### Round 1

- Prompt: GRADE/811e/round-1/prompt.txt (38,124 bytes / 9,531 tokens)
- Verdict: GRADE/811e/round-1/grade.md (grade 7/10; 11 findings: 2 MAJOR, 9 MINOR)
- Coach: GRADE/811e/round-1/COACH.md (11 lines, one by finding; 5,698 bytes; every line read
  against the code — all 11 held)
- Fixes: GRADE/811e/round-1/FIXES.md (one line by finding, with what was changed); the commits
  `eee34272` (F-9), `cd293611` (F-1 to F-8, F-10, F-11)
- What the round found, in one line each: the progress of the terminal had no row that saw it
  (F-1); not one of the four papers answered `blocked` by a rule carried — herdr's `contains`
  keeps the case and 2.1.329 writes the footers with capitals (F-2, the big one); four sentences
  of the record did not hold against their own papers (F-3); the counts of M-10 were stale (F-4);
  the list had no run at the head (F-5); a region of the screen that is nothing read as the empty
  text (F-6); a match key a later herdr adds would be dropped without a word (F-7); the spec said
  "the ends trimmed" where herdr trims nothing but the horizontal rules (F-8); a no-op line and a
  stale comment (F-9); the manual said "eight regions" and "the manifest of the agent" (F-10); a
  comment said done where the engine answers idle (F-11).

### Round 2

- Prompt: GRADE/811e/round-2/prompt.txt (38,005 bytes / 9,501 tokens)
- Verdict: GRADE/811e/round-2/grade.md — **GRADE: 9/10**, every criterion MET, 8 findings all MINOR;
  the bar is met and the loop stops here (WHICH713-ORDER.md: stop at the first 9)
- Coach: none (a round at the bar runs none)
- The findings and what was done (each read against the code before anything was changed):
  1. (C-4) The join row was missing — a progress fed to a REAL terminal and read through
     `agent-of-terminal`. ADDED (the row of C-4/C-5 at the end of the file of the piece).
  2. (C-9) The three fixture moments carry a spinner title; the answer at the title at rest (what
     most samples of the papers hold) was not read. ADDED: the row reads each moment three times
     (no title, ✳ at rest, ◐ spinner). The comment that said "the dialog stood while the turn ran"
     was FALSE for the Bash prompt — corrected (the papers hold mostly samples of the title at
     rest; the fixture keeps the title of the moment the rows were taken).
  3. (none) The three rules of tmax sit under the title of a turn: a point for the user that was
     not under Open. ADDED as Q-2 of the spec, recommended (a) leave.
  4. (C-10) The manual said `-` and `>` where the engine reads `─` and `›`, named the markers in
     words, and still said "its eight regions" and "the lines at the end of its screen". FIXED,
     the .info rebuilt; the row reads the characters now.
  5. (C-8) Eight rules carried were shown by no row (codex five, claude three). ADDED: one screen
     written from the words of each rule, the rule alone against it.
  6. (none) Three rows read less than their titles: the class row ran a pattern without the class
     (REWRITTEN: it reads the rule the DATA holds and runs it on the screens of between-rows); the
     hers row of the fixtures never ran without a title (the rewritten C-9 row does); the third
     row said "still read blocked BEFORE" and asserted strings (rewritten to what it checks). The
     vector of an indented `› input` was missing (ADDED).
  7. (none) `[─-]` is NOT an out-of-order range — a dash first or last in a class is a member, in
     JavaScript as in Rust; the conclusion stands, the words corrected (the spec, the translator
     comment, M-13 of the record written; the citation fixed). The dead `dropped` field stays as
     the shape of the header (it is printed only when a drop could happen, which the refusal makes
     never).
  8. (none) Six lines of the record did not hold against their own papers. CORRECTED as new lines
     under "Corrections", each saying what it corrects; the duplicate empty "Rounds" block of the
     template removed.
- The commit of the fixes: `1a83ec4a` (+ the record corrections and M-13 in the same commit).

## Corrections (after round 2; each says what it corrects)

- M-9, the permission bullet: it said the samples answer `working osc_title_working` or
  `idle live_prompt_box`. CORRECTED: the 88 samples of the dialog in the permission paper
  (080544) answer `idle osc_title_idle` (the title at rest, ✳); the turn before the prompt is the
  one that answered `working`. The label `live_prompt_box` belongs to the samples of the fetch
  and question papers (ten and ten, the box of the prompt over an empty screen while the dialog
  stands above it).
- M-9, the heading sentence: it said "every one on the MANUAL mode"; two of the papers (054819,
  055619) are runs of the AUTO mode named nowhere. CORRECTED: the papers of the dialogs of the
  round 1 fixture are the manual-mode ones (080544, 055945, 061709); 053944, 054819 and 055619 are
  the earlier runs of the auto mode kept for the screens they show (the turn, the check of the
  gateway); 055619 shows a turn that ran without a prompt.
- M-9, the background bullet: it said "the line is read when the title is at rest (✳, 250)". The
  one sample at rest with the line on the screen (06:32:42.954) answers `idle live_prompt_box`:
  the turn had ENDED above the box by then. CORRECTED: the line is read (working, 965 over the
  title at rest) in the samples the probe of the session fed (the rows of the paper with the title
  ✳ given by hand); no sample of the paper itself holds that combination.
- M-9, the fetch bullet: the ten samples `idle live_prompt_box` of the WebFetch paper (06:01:34
  to 06:01:59) were not said. SAID: the box of the prompt (950) reads idle over an empty screen
  while the dialog stands above the box — herdr's own answer, the reason the rules of tmax sit at
  960.
- M-9, the titles: a title in a sample is read in a call APART from its state
  (`GRADE/811e/capture.test.ts`): three samples hold a spinner title beside the answer of the
  title at rest. The reading of a sample is the state of ONE call, its title of ANOTHER.
- M-12: the numbers stand; the row of the suite read 5.22 ms by call at the head after the fixes
  (log `round-2-agents`), under the bar of 40.
- **M-13 — the class that a dash ends, measured.** A first reading said `[─-]` under the flag u
  is an out-of-order range that matches its two ends only. WRONG WORDS, right conclusion: a dash
  FIRST or LAST in a class is a literal member in JavaScript as in Rust — `[-─]` is the two
  characters, no range, nothing between. Measured on 2026-12-24 (`K` 0x4B does not match `[-─]`;
  `-` and `─` do). The rows of kiro/tool_approval_edit pin it; the no-op line the first commit
  carried (`replaceAll("─-]", "─-]")`) is gone (F-9 of round 1, the round 2 grader confirmed the
  wording).

## The walk of the end (at the bar)

The mutants of the piece (GRADE/811e/mutations.ts, 14 written, one obsolete): every one run at the
head `1a83ec4a` by GRADE/811e/walk-one.sh (one at a time, the rows alone, a private trio; a mutant
of the translator regenerates the data before the rows run). Thirteen killed, one DROPPED:

- **T4 — DROPPED, its line no longer exists.** It mutated the no-op `replaceAll("─-]", "─-]")`,
  which the fix of round 1 (F-9) removed; a mutant of a line that is not there is refused by the
  applier. Nothing stood.
- Killed (the row that saw each): T1 the count of the translator (the row of C-2 runs the
  translator itself); T2 the refusal exits green (the same row reads the exit); T3 the refusal
  names nothing (the same row reads the stderr); T5 `\z` under m becomes `$` (the kiro row of the
  dialog with a row under the footer); T6 the seven regions refused by the translator (the count
  row); T7 the progress not kept (the row of C-5 of 811b); T8 the sanitizer gone (the same row
  feeds a payload with U+0001/U+007F); T9 the facts name no progress (the row of C-1 reads the
  key); T10 the progress no argument of the engine (the rows of the progress throw); T11 the
  region without the current prompt answers everything (its vector); T12 the body of a box never
  cut (its vectors); T13 any run of dashes a rule (the row of the horizontal rule: `─x`, `── text`);
  T14 an unknown region answers every row (the row of the unknown region); T15 with no box the
  last above is nothing (the vector of `no box`).
- The first pass of the walk (GRADE/811e/walk-all.log, on the head before the fixes of round 2)
  found T5 standing: the walker applied the mutant to the translator but did not regenerate the
  data the rows read. The walker was fixed (it regenerates and restores the data for a mutant of
  the translator) and T5 was run again — killed by the row of the dialog with a row under the
  footer. The logs of every mutant: GRADE/811e/logs/walk-<id>.log.

## Evidence

The runs of the end, each number read from its log under `GRADE/811e/landing/` and
`GRADE/811e/logs/` (not committed; a copy is with the papers of the tab).

### The chain c1 (under the lock, 2026-12-24 from 19:26:58 to 20:12:43, on `dea68378`)

- The lock was taken at 19:26:58 after a wait behind the baseline of `b7bafeb7` and the two runs of
  the DT852 tab. **The load when the suite began was 10.16, 22.70, 28.73** (`c1-chain.log`).
- **The full unit suite once** (`c1-chain-suite.log`): 10,274 pass, 32 fail, 10 skip; 10,317 rows
  across 514 files in 2,245 s.
- **The compare by name** with the baseline of `c72dab54` (the nearest ancestor of the branch point
  with a baseline; `c1-compare-c72dab54.log`): **18 as on main, 14 new, 4 gone**. Every one of the
  14 new names ran ALONE on a tree of `c72dab54` under the runner: **0 red there**. Thirteen of them carry the mark "green
  alone on c72dab54: red only with its file" (a row red beside the rest of its file, green alone).
- **The 14 new names ran alone on the branch too** (`logs/chain-c1-new-alone.log`: the ten files
  that hold them, each alone): nine green; **one file red, and it was the piece's**: the two rows R2
  of `description-rules-447.test.ts` — two docstrings of `editor/agents/state` named `#884` ("the
  seven of #884", "or nil: #884"). A description names no issue (R2). FIXED in `e32ad148` (two
  words); the row green after it. The other 12 names are rows of chance under that load, green
  alone on the branch and on main: three of `#497` (the horizontal scroll through the real client),
  three of `#807` (the completion at point through the real client), one of `#341`, one of
  `#447`, one of `#839`, one of `SPEC-448`, the file of `BUG-16`, the contract of the awaited
  startup — **and the row of the cost of piece 1b** (`C-7b`, under 40 ms): red under a load of
  28, 5 to 15 ms by call when the file runs alone (the bar is 40).
- **The sweep once** (`c1-chain-sweep.log`): 66 passed, 1 failed — `eval-47-tabs-viewport-misc`,
  red on main since the record of piece 3 (not this piece's).
- **The three typechecks**: exit 0 each (`c1-chain-typecheck-*.log`).
- The sweep left two untracked files in the worktree (`daily/2026-12-24.md` and
  `test-markdown-full.tex`, both written at 20:09): removed by their literal names. A point for the
  lead (under "Out of this piece").

### The rebase and the lighter set (2026-12-25, on `e32ad148`)

Main moved twice while the piece ran: `b7bafeb7` (the engine) before the chain, and `29449c88`
(#852, the filter of the datatable) after it. The delta `b7bafeb7..29449c88` (13 files) has **no
file in common with the piece**. So the landing is on the LIGHTER SET (the word of the lead of
2026-12-23 at 10:25, B), not the whole suite again:

- **Fifteen files alone, each through the runner** (`logs/landing-lighter-e32ad148.log`): the
  five files of the agents (piece 4 45 pass; piece 1b 39; the list 21; the hooks 40; the ledger 26),
  the descriptions (447: 15), the two test files #852 brought (49 and 31), the four readers of the
  inventories (429: 23; 428: 19; 393: 25; 425: 32), the registry (12), the guard of the scripts (11)
  and the control of the agents (14): **15 of 15 files exit 0**.
- **The four checks**: `typecheck:src`, `typecheck:test`, `typecheck` exit 0;
  `bun run build` exit 0; `bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD`
  exit 0.
- **The sweep once under the lock** on the rebased head `e32ad148` (`s2-chain-sweep.log`,
  2026-12-25 from 00:59 to 01:05): **67 passed, 1 failed** — `eval-47-tabs-viewport-misc`, the
  one failure of main. The two untracked files the sweep leaves were removed again by their literal
  names.
- **The whole unit suite did NOT run again on `e32ad148`**: said here, with why (the delta of the
  rebase touches nothing of the piece; the fix after the chain is two words of two docstrings, and
  the row that reads descriptions is green).

### The commits of the piece (rebased: the shas the record named before the rebase are gone)

The record names commits by their sha as it read them. Two rebases moved every one of them; by
subject, on the head that lands: the first change `b4dea176` (was `95dca849`), the spec and the
record `57d8290e` (was `2be32146`), the regexp read of a rule line `ea9a197b` (was `22a38e80`),
M-12 `fd0f5906`, the class measured `1ccb4022`, F-9 `5f6e27f1` (was `eee34272`), the fixes of
round 1 `f57a8749` (was `cd293611`), the rounds in the record `5a362010` and `22494281`, the
walk `a3676f4b` (was `dea68378`), the fix of the two docstrings `e32ad148`.

### What this piece did not do (said once, here)

- No turn of Claude Code 2.1.329 drew its progress bar in the captures: **no OSC 9 was ever fed by a
  real program** in this piece. The six rules of the progress stand by the rows that feed the bytes
  by hand (the terminal, the facts, the engine) and by the words of each rule.
- kiro, copilot, letta, grok and qwen were not run: no login on this machine for qwen, the four
  others are not installed (Q-1 of the spec).
- Codex was not run in this piece: its five carried rules are proven from the words of each rule
  (the row of C-8), not on a real capture.
