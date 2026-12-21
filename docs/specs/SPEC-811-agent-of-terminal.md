# SPEC-811 — the facts primitive `agent-of-terminal`: the agent of a terminal and its live state (#811)

Status: landed on main `d130172b` on 2026-12-22 at 05:03, grade 9 at round 2 (round 1: 8); piece 1 of #811 — the
issue stays open (piece 2, the minibuffer list on `SPC x a`, waits for the answer of the user on Q-6; piece 3, the
`*Agents*` buffer). The branch was `issue-811`; it started from main `f5c1a5f5` and was rebased twice before the
landing (main `b3caa41e`, then `4c37075d`).

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-811-agent-of-terminal.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or "Where the
rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

`agent-of-terminal` answers a FACT about each terminal of the editor: which coding agent runs in it and what that
agent is doing. The agent is the name of a program of the family of processes of the terminal (the program the shell
started, and what it started); the state is read from the last rows of the screen the editor already keeps for that
terminal. Nothing is decided in TypeScript: the primitive answers `id`, `agent`, `status`, `folder` and `alive`, and
the list of #811 (piece 2) decides what to do with it.

`(agent-of-terminal)` answers the list of the terminals that run an agent now or are KNOWN to have run one; after the
program ended the status is `exited`. A terminal is known to have run an agent in two ways: the primitive was asked
while the agent ran (the terminal keeps it), or the agent left its trace on the screen of the terminal (the footer of
Claude Code stays in its rows). An agent whose trace left the screen and that no call saw while it ran is NOT answered
(round 1: a call sees no start of a process; the promise was wider than the code). `(agent-of-terminal id)` answers one
of them, or `nil`. No key is bound and no timer runs: the piece costs one read of the table of processes by call.

**The split of #811 by meaning** (the lesson of #408: a part too large for one reading): piece 1, this primitive;
piece 2, the minibuffer list on `SPC x a` (the live rows first, the virtual rows, the preview, Enter; the key measured
in a real client); piece 3, the `*Agents*` buffer.

## Decisions of the user

- 2026-12-21, about 15:57: "I'd prefer not to crowd the screen with a sidebar for now… Better to have an agent buffer
  and/or a minibuffer list" (the issue quotes it).
- 2026-12-21, about 15:58: "sort of like a buffer list but for running agents 'SPC x b'-like but for agents" (a
  comment on #811).
- 2026-12-21, about 16:05: "let's get the yes merge the features" (the design of counsel's buffer list: a comment on #811).
- 2026-12-21, about 15:00: "every key is measured in a REAL client before it is bound, never assumed from an Emacs key
  name" (`WHICH713-ORDER.md`): the standing note for piece 2.
- 2026-12-22, about 02:27, a dialog of the lead: **Q-5** "Only when seen running (Recommended)" — the primitive sees
  a process only when it is asked; the timer is measured in piece 3 if its buffer needs it. On **Q-6** the user did
  not choose: they asked how herdr identifies agents; the research of the lead is put to them (it is not a word of
  the user).
- 2026-12-21, at 20:55: the lead sends this tab to #811 ("Go on with the next piece of your order: #811"); #805 is
  the piece of another tab.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The agent of a terminal is the NAME of a program of its family: a program named `claude` started in the shell of a terminal makes it answer the agent `claude`, with its folder and `alive`; a program whose ARGUMENT holds the name of an agent is no agent | `test/unit/agent-of-terminal-811.test.ts`: a stand-in (a LINK named `claude` to `sleep`: a copy of a platform binary is ended by macOS, RECORD M-5) read by the REAL table of processes; the reader of a command line, asked alone |
| C-2 | The state is read from the last rows of the screen, on the REAL capture of Claude Code that is in the tree: waiting at the byte 12288 of the capture, done at 20480, working at 28672 | the rows that feed the capture into a terminal whose family runs the stand-in |
| C-3 | An agent whose markers are not known answers by its output alone: working while it writes, idle when it is quiet; an agent whose markers are known is read by them alone | a stand-in named `codebuddy` (no marker), then one named `claude` with a blank screen and a write just now |
| C-4 | After the program of the agent ended, the terminal answers the agent with the status `exited`, and its folder — also when no call saw it while it ran and it left its trace on the screen; when the table of processes cannot be read, a terminal that is alive answers `unknown` and one that ended `exited` | the stand-in that ends by itself (one second); the stand-in that ends before the first call, with the capture on its screen; a runner of the table that answers nothing (changed in a commit of its own after round 1: the promise was wider than the code) |
| C-5 | A terminal whose family has no agent and whose screen holds no trace of one answers `nil` and is not in the list; a terminal whose screen SHOWS the footer of an agent is answered as that agent, `exited` — the trace is a text on a screen, and a shell that printed it counts (round 2; Q-6) | a shell alone beside a shell that runs the stand-in; a shell that printed the capture of Claude Code (changed in a commit of its own after round 2: the criterion said less than the code answers) |
| C-6 | With an id the primitive answers one hashmap of `id`, `agent`, `status`, `folder`, `alive`; without one, the list; an id that is no terminal answers `nil`; an argument that is not a string is the error of the primitive | the rows of the editor of the process |
| C-7 | The cost: ONE read of the table of processes by call, whatever the number of terminals, and ONE index of it; only the last 48 rows of a view are fetched for the 12 that are read; the time is printed by the row | the rows that count the calls through the runner the module takes and the rows handed by the view of a terminal, and the family read from one index, asked alone; the numbers measured alone are in the record (changed in a commit of its own after round 1: the whole view was read) |
| C-8 | The primitive is in the inventories of the API (the frozen list and the count of the registry); the reference describes it as the code answers it and the `.info` is built from it | `.chore44-baseline/api-names-static.txt`, `test/unit/editor-api-registry.test.ts`, `docs/tmax/tlisp.texinfo`, `docs/tmax/tlisp.info`; a row that reads them |
| C-9 | The rows of the piece are SEEN red on the code before the change `(record)` | the record, "Measured before round 1" |
| C-10 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the typechecks `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The terminals and what they keep | `TerminalInstance` (`src/core/terminal-manager.ts:14`): `id`, `pty` (its pid), `core` (the screen and what it keeps), `feed`, `alive`, `ending?`; the folder is passed to the spawn and not kept; no time of the last output | `src/core/terminal-manager.ts:14-53` |
| The primitives of a terminal | 7: `shell`, `shell-send`, `shell-resize`, `shell-kill`, `shell-get-lines`, `shell-alive-p`, `shell-list` (ids alone); the piece adds `agent-of-terminal` | `src/editor/api/shell-ops.ts`; `rg -n 'api.set\("shell-' src/editor/api/shell-ops.ts` |
| The readers of the table of processes | 3 before: `readProcessTable` (`pid`, `ppid`, start time: NO command line; `src/core/process-tree.ts:148`), the sweep's `callPs` (with command lines; `src/server/sweep.ts:539`) and `cmdline` (`src/cli/stop-sequence-deps.ts:97`); none is exposed to T-Lisp; the piece reads the table with command lines in its own module, through a runner the rows replace | `rg -n '"ps"|ps -' src` |
| The markers of Claude Code, read on the real capture | 3: the footer with `esc to interrupt` (working); a row with `· done ` (done); the footer or the box `❯` without `esc to interrupt` (waiting); nothing of them (idle) | RECORD, M-1; `test/fixtures/terminal-681/agent-claude-code.raw` |
| The capture of an agent in the tree | 1: Claude Code; none of CodeBuddy (the recording the user was to make for #681 never came) | `ls test/fixtures/terminal-681` |
| The programs that are agents | 2 in the table: `claude`, `codebuddy`; on this machine `claude` is a program of its own (29 rows of the table hold the word, one is an editor with a path in its arguments) | RECORD, M-2 |
| The keys of the piece | none: no key is bound (`SPC x a` is the piece 2; it is free today) | `rg -n 'SPC x a' src` (nothing) |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the text.
The piece goes on at once on the recommended option.

- **Q-1 (asks)** How a program is told an agent. (a) by the NAME of the program: the last word of the path of the first
  word of the command line, or — when that first word is an interpreter (`node`, `bun`, `sh`, `bash`, `env`) — the
  name of the script it runs (its options and its assignments of the environment skipped, the extension `.js`,
  `.mjs` or `.cjs` dropped); (b) by a search of the whole command line. Recommended: (a): an editor opened on a path that holds
  the word is not an agent (M-2). Built on (a) (C-1). State: open.
- **Q-2 (asks)** The window of "quiet" for an agent without markers: (a) three seconds; (b) one; (c) ten.
  Recommended: (a). Built on (a). State: open.
- **Q-3** How many rows of a screen are read: the last 12 that are not blank. Recommended: leave (the footer of
  Claude Code stands in the last three; the welcome screen ends with blank rows above which the footer can stand).
  State: open.
- **Q-4** A terminal whose agent ended stays in the list with `exited` as long as the editor lives (the manager keeps
  its terminal): "this session". Recommended: leave. State: open.
- **Q-6 (asks)** The trace is any text on a screen: a terminal where a shell merely printed the footer of an agent
  (`cat` of a capture, a file that holds it, shown on the screen) is answered as that agent with `exited`, and stays
  in the list for the session. (a) leave: the row of the list (piece 2) shows the folder of the terminal, and picking
  it only shows that terminal; (b) read the trace only when the footer is the last row that is not blank (a shell
  prompt printed under it would then hide a real trace); (c) no trace at all: an agent is known only by a call made
  while it ran (Q-5). Recommended: (a). Built on (a) (C-5). State: open — the user did not choose on 2026-12-22 (about 02:27): the lead
  put the question again with a research on how herdr identifies an agent (the program the pane runs; the state by
  rules in a manifest of data; no ended agent in a list). Piece 2 of #811 waits for that answer.
- **Q-5 (asks)** An agent that started and ended between two calls of the primitive, and whose trace left the screen
  of its terminal: (a) not answered — the primitive sees a process only when it is asked (built so; round 1); (b) a
  slow timer asks the primitive while terminals run, so that every agent is seen (the issue names a timer for the
  `*Agents*` buffer, piece 3; it costs one read of the table of processes by tick). Recommended: (a) here, and (b) is
  measured in piece 3 if its buffer needs it. DECIDED 2026-12-22, about 02:27: "Only when seen running
  (Recommended)". State: closed as built.

## Out of this piece

- The minibuffer list on `SPC x a`, the virtual rows, the live preview and Enter: piece 2 of #811.
- The `*Agents*` buffer (Enter, `k`, `g`) and its slow timer: piece 3 of #811.
- The reader under `getViewLines` (`allLines`, `src/core/terminal-screen.ts`: the module of #681) makes the text and
  the spans of every line kept the first time it is asked after the terminal changed (the limit is 10,000 rows): the
  primitive asks for the last 48 rows, and pays that rebuild once by change. A reader of the end of a view that
  walks nothing above is a change in the module of #681. Related: #681, #811.
- What the research of the lead names for the primitive (the program the terminal RUNS, kept by the terminal; the
  title the program sets; the rules of the state in a file by agent): a second piece of the primitive or a reopening
  of piece 1, the choice of the user (Q-6).
- The markers of CodeBuddy: no capture exists. When one is in the tree, a row adds them to the table.
- The state of an agent whose window shows a permission prompt (a question of the agent): not read; it answers
  `waiting` today, as the input box does.
- The alternate screen of Claude Code (its scroll mode): #681, Q-4 of its spec.

## Where the rest is

- The record of the run: `RECORD-811-agent-of-terminal.md`.
- The map, the measures and the design of the three pieces: `GRADE/811/DESIGN.md` (not committed).
- The order of the tab: `WHICH713-ORDER.md` (not committed); the issue: #811.
- The evidence (logs, verdicts, coaches): `GRADE/811/` (not committed).
