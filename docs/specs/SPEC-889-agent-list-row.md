# SPEC-889 — a row of the agents list is green from a copy and red in the folder of a tab: the cause, and the row made steady (#889)

Status: **at 9** (2026-12-28 at 07:54, by the clock in the command that wrote it): round 1, glm-5.4[1m], 05:50 to 05:56 on 2026-12-28 — C-1 to C-5, C-7, C-9 and C-11 MET; C-6, C-8 and C-10 DEFERRED to the chain of the end; six findings MINOR, fixed at the bar. The chain of the end ran ONCE under the lock, `c1` at `856f8dbaf` (the row and its file alone, the walk of the fifteen mutants, the full unit suite once — the row is green in it —, the three typechecks, the compare by name with the baseline `f87d1ea52` and the runs alone on both trees); no file of code, of test or of script changed after it. **At the end:** C-8 changed after round 1 (`b59583cac`) and is met as it stands (ten of the fifteen killed by the row; five named for what they are); **C-6 is met in two of its three parts — its run at a load above 40 was NOT made: the machine stayed under 40 from the fix on** (RECORD, Evidence). Main moved under the piece, from `fb6a7e321` to `c27dfe93e` (the row engine): the delta shares no file of code with the piece, the branch was rebased, and the LIGHTER SET ran on the rebased head (the file of the piece and the thirteen files of test the delta touched, each alone: 14 of 14 exit 0; the row 3 of 3; the three typechecks) — RECORD, Evidence, where a slip of the tab is said too: the walk ran a second time outside the lock. The landing is by the tab on the head of the branch.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-889-agent-list-row.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

The row "C-4, C-5, C-6 through the real client" of `test/unit/agent-list-811c.test.ts` ran green from a disposable
copy of the tree and red in the worktree of the tab of #811, at a load of 11 too ([#889](https://github.com/mekkamagnus/tmax/issues/889)).
**The cause is the length of the temp folder, and nothing else.** The terminal the row starts is 80 cells wide, the
row types the stand-in by its ABSOLUTE path, and the shell of the terminal cuts that line inside `bin/claude 60`
when the temp folder is 40 to 51 bytes long; the row asks for those words on one row of the screen. The copy was
run under a private trio of 58 bytes (green); the worktree under the temp folder of the account, 48 bytes (red).

When the piece is landed:

- the row types the command by its path from the folder of the shell, so it is green under every temp folder from
  the shortest to 79 bytes — the folder of the account (48), the one the suite gives (58) and those of a trio;
- no assertion of the row is removed or loosened, and the two texts it asks of the view are the same;
- what the row still depends on is said in the row, with its measure;
- the cause, the measure of each difference the issue names, and the second cause of a red of this row in the
  full suite (a time-out of the real client under the load of the suite: out of this piece) are in the record.

**Where the code lives.** One file of test changes: `test/unit/agent-list-811c.test.ts` (the helper `clientOn` of
the describe "the list through the REAL client" and the comments of the row). No line under `src/` changes: a
terminal that wraps a line longer than its width is right; that the row's terminal was 80 cells wide is a fact of
its setup (it is started through the observer before the TUI client is attached).

## Decisions of the user

- 2026-12-17, 13:12 (the word of the user, the rule of the orders): **"Recommended options at once"** — a question
  no longer stops a piece: the tab goes on at once on the recommended option and the lead brings the questions to
  the user.
- 2026-12-28, 05:26 (the order of the lead for this tab, `AGENT889-ORDER.md`: four open points and their
  recommended options; the user decided nothing of them). The piece is built on each recommended option; they are
  under Open, Q-1 to Q-4.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The cause is named with its measure: on the sources of main the length of the temp folder ALONE decides the row on the sources of main — green under 39 bytes, red from 40 to 51, green from 52 to 79 (from 80 the row of the agent is red: C-5) — and the mechanism is read in the code and on the screen (a terminal of 80 cells; the command typed by its absolute path; the cut inside `bin/claude 60`). | RECORD, M-1 to M-3; `GRADE/889/logs/` |
| C-2 | Every difference the issue names is measured and excluded, or named: the tree (a copy by `git archive` against the worktree), the untracked files of the worktree, a folder of a former run, a state left by another test, the private HOME; and the load. | RECORD, M-4 to M-8 |
| C-3 | The row is green on the band that was red and on both sides of it — 39, 40, 48, 51 and 52 bytes, each run alone in the worktree — and it was SEEN red on the sources before the fix at 40, 48 and 51. | RECORD, M-3 and M-11 |
| C-4 | The row keeps what it proves: no assertion is removed or loosened; the two texts it asks of the view (`bin/claude 60`, `sh-3.2$`) are the same before and after. | the diff of the piece |
| C-5 | What the row still depends on is said IN the row, with its measure: the row of the agent is one row of a screen of 120 cells — green at 79 bytes of temp folder, red at 80. | the comments of the row; RECORD, M-12 |
| C-6 | Steady `(record)`: the row green ten times in a row in the worktree, under the temp folder of the account (the folder where it was red), with the whole file green; and once at a load above 40, with its own bound. | RECORD, M-13 and the Evidence |
| C-7 | No line under `src/` changes, and no other row of the file changes its text: the diff names one file of test and the files of docs. | `git diff --name-only main...HEAD` |
| C-8 | The row keeps its teeth `(record)`: the fifteen mutants of the list of piece 2 of #811 whose walk of landing names this row red are run against the row alone after the fix, and each is read by the error of its own log — killed by what the row waits for or asserts, or named for what it is (a red of another cause; a binding that fails to load; a file that does not parse). The tree without a mutant is green under the temp folder of the account. *(The first text asked that every one of the fifteen make the row red: it rested on the count of that walk, and the logs of that walk do not hold it for five of them — RECORD-889, Evidence.)* | RECORD, Evidence |
| C-9 | The three typechecks exit 0. | `bun run typecheck:src`, `bun run typecheck:test`, `bun run typecheck` |
| C-10 | The full unit suite compared by name with the baseline of main `f87d1ea52`; every name that is NEW runs alone on the branch and on a tree of main before it is called new. The row itself is read in the suite by its own error and named in the Evidence. `(record)` | RECORD, Evidence |
| C-11 | A lesson in `docs/learnings.md`: the band of a line cut at the width of a terminal; a private trio of the kit can hide it; a number is measured before it is written in a row. | `docs/learnings.md`, its last section |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| Rows of `agent-list-811c.test.ts` that read the screen of the real client | 2: `C-1`; `C-4, C-5, C-6 through the real client` | the describe "the list through the REAL client" |
| Rows of the tree that type the stand-in `claude` (or `pi`) by its ABSOLUTE path into a terminal started before a client is attached | 3: this row; `agent-buffer-811f.test.ts:1001`; `pi-reports-888.test.ts:410`. One reads those words on a screen (this row); the two others read the family of the terminal | `rg -n 'shell-send' test` |
| Lines changed under `src/` | 0 | — |
| Files changed | 4: `test/unit/agent-list-811c.test.ts`, this spec, its record, `docs/learnings.md` | `git diff --name-only main...HEAD` |
| Mentions of #889 in the tree before the piece | 1: "Out of this piece" of `SPEC-888-pi-reports.md` | `rg -n '#889'` |
| Files of test that start the real client through `startTuiInPty` | 42, beside the file of the helper itself | `rg -l 'startTuiInPty' test` (43 with the helper) |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text.

- **Q-1** The cause lies in a file another tab is changing. Recommended: write the cause and edit nothing there.
  State: closed by the measure — the cause lies in no file of code: the row alone changes (RECORD, M-1 to M-3).
- **Q-2** What "steady" means. Recommended: the row green ten times in a row in the worktree of the tab, with the
  whole file green, at a load under 15; and once at a load above 40 with its bound. State: open — C-6 is that.
- **Q-3** The cause is not found. Recommended: the record says what was excluded and how; the row names what it
  depends on. State: closed — the cause is found (C-1); the row names what it still depends on (C-5).
- **Q-4** The fix changes what a user sees. Recommended: no. State: open — no line under `src/` changes (C-7).
- **Q-5 (asks)** The row is red in the FULL suite by another cause: under the folder the suite gives (58 bytes,
  outside the band) five runs of the papers of the lead name it red by a time-out of the real client — `takeKeys`
  (the key `h` not seen in 10 s; the mode line reads `L1 C2`) in the chain of #870, and the opening of the list
  again (the popup after the space bar not seen in 20 s; the screen has no mode line) in the four chains of #909
  (RECORD, M-10). (a) its own issue: the helper `takeKeys` of `test/helpers/tui-client-pty.ts` is shared by the
  42 other files of test that start the real client (44 calls), and the second signature is not understood; (b) this piece changes the helper. Recommended: (a).
  State: open — built on (a): the cause is named here and in the record, and nothing is changed in the helper.
- **Q-6** The two other rows that type the stand-in by its absolute path (`agent-buffer-811f.test.ts:1001`,
  `pi-reports-888.test.ts:410`). Recommended: leave — they read the family of the terminal, not the line on a
  screen. State: open.

## Out of this piece

- **The second cause of a red of this row, in the full suite** (Q-5): two signatures, both a wait of the helper of
  the real client that ended by its deadline under the load of the suite. The lead files it.
- **A terminal started before any client is attached is 80 x 24** (`src/core/terminal-manager.ts:110`) and the
  client that attaches later is shown its lines as they were drawn at 80 cells. Seen by a person only when a
  terminal is started by an evaluation on a daemon without a client. The lead files it.
- The row `C-1` of the same file depends on the length of the temp folder the same way as the row of the agent
  (`frame.text.includes(vault)`: green under 80 bytes).
- The other rows of the agents list, and the two rows of Q-6.

## Where the rest is

- The record of the run: `RECORD-889-agent-list-row.md`.
- The order of the tab: `AGENT889-ORDER.md` (not committed).
- The evidence (logs, the runner of the row, the scripts of the rounds): `GRADE/889/` (not committed).
