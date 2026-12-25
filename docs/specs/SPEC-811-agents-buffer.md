# SPEC-811 — the `*Agents*` buffer and its slow timer: the second surface of the agents, drawn and kept up to date without stopping the editor (#811, piece 5)

- **Issue**: [#811](https://github.com/mekkamagnus/tmax/issues/811) — piece 5 of it. The pieces before:
  [SPEC-811-the-list-of-the-agents.md](SPEC-811-the-list-of-the-agents.md) (landed `c11a2d12`, the list on `SPC x a`),
  [SPEC-811-the-agent-hooks.md](SPEC-811-the-agent-hooks.md) (landed `5b93fc59`) and
  [SPEC-884-the-seventeen-rules-of-herdr.md](SPEC-884-the-seventeen-rules-of-herdr.md) (landed `fed3de1a`), whose
  reading this piece reuses. pi is [#888](https://github.com/mekkamagnus/tmax/issues/888).
- **Status**: planned (2026-12-25, 11:05); measured before round 1 (RECORD-811-agents-buffer, M-1 to M-9); BUILT
  the same day; graded: round 1 **7** (14:48), round 2 **9** (21:38) — the bar; the six findings of round 2, all
  MINOR, fixed at the bar; **landed on main `06ec3f75c` on 2026-12-26 at 07:16; #811 stays OPEN** (pi reports
  itself: #888) (RECORD-811-agents-buffer). Branch `issue-811-f`, from `origin/main` `c9dde429`, rebased
  onto `029398ec` before the first round. What the building changed in this text is said in the record (M-10, M-11).
- **The order of the lead** (WHICH713-ORDER.md, 2026-12-25 at 09:58): the measure of what is slow today first, then
  the spec; five open points with its recommended options — none decided by the user.

## Goal

`SPC x A` opens the buffer `*Agents*`: a drawn list with one row by agent that runs in a terminal of the editor —
its program, its state, the name of the view of its terminal, its folder. While the buffer is shown a timer keeps
the rows up to date and the editor is not stopped to do it: the table of processes is read in a child process the
editor does not wait for, the state of an agent is read again by its rules only when what it draws changed, one
agent by tick, and a tick stays under the budget of a frame. When the buffer is not shown nothing wakes. Enter shows
the view of the terminal of the row, `k` asks and ends it, `g` reads everything again now, `q` closes the buffer.
The list on `SPC x a` is as piece 2 built it.

## What is slow today (the measure, under the lock; RECORD, M-1 to M-5)

- **One read of the agents** is the table of processes and the rules: `(terminal-facts)` 113 to 200 ms whatever the
  number of terminals; the rules 8.9, 16.2, 44.4 and 85.5 ms (medians) for 1, 2, 4 and 8 agents. The screen of a
  terminal costs 0.2 ms to read and its report nothing.
- **A timer built on the code of today stops the editor at every tick**: through the real client a key waited up to
  185 ms when a tick fell on it (M-4), and the read of the table costs about 0.12 s of the processor (M-3).
- **A read by row** (`(agent-of-terminal id)` for each row) reads the table once by row: 1.37 s for eight (M-1).
- **A change made by a timer reaches a client as TEXT of the buffer shown, at its next poll (200 ms)**; a status
  line set by a timer reaches no frame, and a timer gives no frame a cursor (M-5, M-8).

## Design

- **The command** `agent-buffer` (the module `editor/agents/buffer`, `src/tlisp/core/agents/buffer.tlisp`): asks
  `(agent-of-terminal)` ONCE, as the list does — one synchronous read, 150 to 200 ms — makes the buffer if it is not
  there, draws the rows and arms the timer. The key is bound in the module: `(key-bind "SPC x A" "(agent-buffer)"
  "normal")`.
- **A row** is one agent, in the order of the terminals (the order of `terminal-facts`: it does not change while the
  buffer is shown, so the rows do not move under the cursor): the program, the state, the name of the view of its
  terminal (or `-` when it has none) and its folder, in columns. The first line is a header: how many agents and the
  keys. It names no time: T-Lisp has no clock of the place (`editor-time-now` is the clock of the system in
  milliseconds), and an hour on the buffer would mislead. With no agent the buffer opens and its one line says
  `No agent runs in a terminal.` The buffer is read-only, never marked modified, in the major mode
  `agent-buffer-mode`.
- **The keys of the buffer** (its own keymap, the way of `*Stagehand*`): Enter, `k`, `g`, `q`, `n` (the next row),
  `p` (the previous row). Every other key is the key of the normal state.
- **Enter** (`agent-buffer-enter`): the view of the terminal of the row (`terminal-view-preview`, what the module of
  the shell exports: the normal state on
  the view, its cursor on its last line; `i` there gives the keys back). A terminal whose view is gone or was never
  made gets the keys (`shell-resume`); a terminal that ended starts nothing and the status line says so. With the
  cursor on the header nothing happens.
- **`k`** (`agent-buffer-end`): opens ONE question that names the agent and its folder — `End claude in
  <folder>? Type y: ` — with an EMPTY input. Only the answer `y` ends the terminal (`shell-kill`: its process and
  every process it started); Enter on the empty input, `n`, `yes` and anything else end nothing and say so on the status line (`Not ended:
only y ends an agent`); Escape ends nothing and says nothing. What
  the question promised (the id of the terminal, the program, the folder) is kept in a record PRIVATE to the module
  and bound to the opening of its question by the number the minibuffer gives it: a handler called by hand, or
  after its question was cancelled or replaced, ends nothing. At `y` the table is read again and the terminal must
  still run, alive, the program the question named in the folder it named; if not, nothing is ended and the status
  line says so. After the end the table is read again in the background and the row leaves.
- **`g`** (`agent-buffer-refresh`): reads everything again now (one synchronous read of the table, the rules for
  what changed), draws, and the cursor stays on the row of the same agent (on its line when that agent is gone).
- **`q`** (`agent-buffer-quit`): stops the timer, gives back the buffer that was shown when the buffer of the agents
  was opened — by its identity (`buffer-id`), its cursor where it was, the way `q` leaves `*Help*` and `*Info*`
  (`bury-buffer-and-switch`) — and kills the buffer of the agents. A buffer killed leaves the cursor of the editor on
  its line, and the buffer shown next is the next of the order of recency: without this, `q` from the row of an agent
  shows the file on the line of that row (M-11). Opened again while the buffer is shown, the buffer of the first
  opening is kept, with the cursor it had there; when that buffer is gone, `*scratch*` is shown.
- **The read of the table in the background** (TypeScript, facts alone, `src/editor/api/agent-ops.ts`):
  `(terminal-facts-refresh FORM)` reads the table of processes in a child process and answers `t`; when the table
  has answered it is the table read last and FORM (a string) runs once, in the scope of the chain that asked. It
  answers `nil` and starts nothing when a read is already on its way. `(terminal-facts-last)` answers the facts of
  the terminals built from the table read last — by either primitive — with their title, progress, time of last
  output and life as they are NOW; `nil` before any read. A read that fails leaves the table before it in place.
  The synchronous `terminal-facts` changes nothing in what it answers and keeps its table as the last one.
- **The rules keep what did not change** (T-Lisp, `editor/agents/state`): the state read for a terminal is kept with
  what it was read from — its programs, its title, its progress and the lines of its screen; while those are the
  same the kept state is answered and no rule runs. `(agents-of-facts FACTS &optional ONE-CHANGED)` answers the
  agents of facts given: with ONE-CHANGED nil every agent whose screen, title, progress or programs changed is read
  again; with ONE-CHANGED at most ONE such agent is read again by its rules in the call (the first in the order of the
  facts) and the others keep the state read last — WITH the key it was read from: kept with the new key, the old state
  would answer "same" at every call after and the agent would never be read again; an agent with no state yet is
  always read. `(agent-of-
  terminal)` is `(agents-of-facts (terminal-facts) nil)`: it answers what it answered before. `(agent-manifests-set)`
  forgets every kept state.
- **The timer** (one chain of `run-after`, the primitive of #807): `agent-tick` runs every `agent-tick-ms` (1000)
  while the buffer `*Agents*` is the buffer shown. Every tick armed carries the number of its generation and runs only
  with the number of now: a chain that is stopped leaves a tick that does nothing, and a chain armed again never makes
  two (`agent-tick` called by hand while the timer runs arms no second timer). A tick reads every screen once, has at most ONE changed agent
  read again by its rules, and draws the rows when a line of the buffer would change (nothing is written when
  nothing changed: the cursor and the view of the frame stay). When the table read last is `agent-read-ms` (5000)
  old, the tick asks for a read in the background; when the table has answered, the rows are drawn again from it
  (an agent that started or ended, a terminal that ended). A tick does no work while a prompt is open. When the
  buffer is not the buffer shown the tick stops the chain: after the last tick nothing wakes. A key of the buffer
  (`n`, `p`, `g`, Enter, `k`) arms the timer again.
- **The budget of a frame**: one frame at 60 Hz is 16.7 ms. A timer may take at most ONE FRAME of the editor's time
  in one second: the worst tick must take 60 × less than its interval, and the interval is the shortest that
  holds. The measure of C-9 (the record, under the lock): the MEDIAN tick with a changed screen is 10.1 to 13.9 ms
  at 1, 2, 4 and 8 agents — 1000 ms holds the budget ten times over, and the budget is read at the median. The
  worst ticks of the run sit at 16.7 to 44.5 ms, carried by outliers of the load of the machine (5.4 to 7.1 under
  the lock): at the max no interval holds the budget but one long enough to be useless, so the interval is not read
  at the max. `agent-tick-ms` is 1000. The read of the table is slower still: it
  costs the processor 0.12 s each time (M-3), so it is asked every 5000 ms, in the background.
- **What a tick may change**: the text of the buffer, and nothing else. The frame of a client keeps its own cursor,
  its viewport and its status line (M-5, M-8): a tick moves no cursor and sets no status line, and the buffer names
  no time.
- **The list on `SPC x a`** changes nothing: its rows are read once, at its opening, as piece 2 built it (Q-2).
- **The manual**: the entry of each new callable in `tlisp.texinfo`, the key in the table "The Keys SPC x" and the
  buffer in the section "The List of the Agents" of `tmax.texinfo`; both `.info` are rebuilt.

## Decisions of the user (the issue and WHICH713-ORDER.md)

1. 2026-12-21, about 15:57 (the issue): "an agent buffer and/or a minibuffer list that will show the running agents
   with their status" — no sidebar.
2. 2026-12-21, about 15:58 (the first comment of the issue): "sort of like a buffer list but for running agents
   'SPC x b'-like but for agents" — the minibuffer list is the first surface; the `*Agents*` buffer is the second.
3. The issue, "What the user wants": "An `*Agents*` buffer (a drawn list, like `*Stagehand*`/Dired): one row per
   terminal running an agent — the agent (claude, codebuddy), its state (working / waiting / done), where it is
   (the terminal's view buffer), the folder. Keys: Enter switches to that terminal's view, `k` ends it, `g`
   refreshes."
4. 2026-12-22, about 13:37 (Q-6 of the first piece: "The way herdr does"): "No 'exited' agent is kept in a list".
5. 2026-12-25 (the task file of the user, by the lead): the row "the `*Agents*` buffer and its slow timer".

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The key, measured BEFORE it is bound `(record)`: `A` was free under `SPC x` — in the sources, in the popup of the model and on the screen of the real client. After the binding: the popup after `SPC x` lists `A : agent-buffer`, and `SPC x A` opens the buffer through the real client at the cuts a keyboard makes (`SPC`, `x`, `A`; `SPC x` then `A`). | RECORD, M-6; `test/unit/agent-buffer-811f.test.ts` rows `C-1` |
| C-2 | The buffer `*Agents*`: read-only, not modified, in the mode `agent-buffer-mode`; a header (the count, the keys; no time) and one row by agent in the order of the terminals — the program, the state, the name of the view of its terminal (`-` without a view), the folder; a terminal that runs a shell alone is no row. With no agent the buffer opens with the one line `No agent runs in a terminal.` Through the real client its rows are on the screen. The table of processes is read ONCE at the opening. | rows `C-2` |
| C-3 | Enter: the view of the terminal of the row is shown, the normal state, the cursor on its last line, and `i` there gives the keys to the program; with no view (or a view whose buffer is gone) the keys go to the terminal; a terminal that ended starts nothing and the status line says so; on the header nothing happens and the buffer is as it was. | rows `C-3` |
| C-4 | `k`: the question names the agent and its folder and opens with an empty input. `y` ends the terminal and every process it started (the stand-in is gone from the table of processes) and the row leaves. Enter on the empty input, `n` and `yes` end nothing — the agent still runs, the buffer is still shown — and the status line says so; Escape ends nothing and says nothing. The record of the question is bound to its opening: a handler called by hand ends nothing; a question cancelled and then answered by hand ends nothing; a question opened for one agent and replaced by the question for another ends the second alone. At `y` the terminal must still run, alive, the program the question named in the folder it named: an agent that ended, or a terminal that now runs another program, is refused and the status line says so. On the header `k` opens nothing. | rows `C-4` |
| C-5 | `g` reads everything again now: the table is read once, the rules run for what changed, the rows are those of now, and the cursor stays on the row of the same agent; the timer still runs. `q` kills the buffer, stops the timer (no tick runs after) and gives back the buffer that was shown when the buffer of the agents opened, its cursor where it was; opened again while it is shown, the first buffer is kept; when that buffer is gone `*scratch*` is shown. `n` and `p` move between the rows and stop at the first and the last. | rows `C-5` |
| C-6 | The read in the background: `(terminal-facts-refresh FORM)` answers `t` and starts one read; a second call while the first is on its way answers `nil` and starts nothing; when the table answered, `(terminal-facts-last)` answers the facts built from it (title, progress, output and life as they are now) and FORM ran once; `nil` before any read; a read that fails leaves the table before it; the synchronous `terminal-facts` keeps its table as the last one. The editor is not stopped by the read: a form evaluated while the read is on its way is answered before the read ends. | rows `C-6` |
| C-7 | The rules keep what did not change: `agents-of-facts` answers what `agent-of-terminal` answers for the same facts; a screen, a title, a progress or a program that changed is read again, one that did not is not (the rules are counted); with ONE-CHANGED at most one changed agent is read again by call and an agent with no state yet always is; `agent-manifests-set` forgets every kept state. | rows `C-7`; `test/unit/agent-state-manifest-811b.test.ts`, `agent-state-dropped-rules-884.test.ts` |
| C-8 | The timer: while the buffer is shown a tick runs every `agent-tick-ms`; a tick reads every screen once, has at most ONE changed agent read again, asks for a read of the table when the last is `agent-read-ms` old, and writes nothing when no line would change; a state that changed on a screen is on the buffer within (the changed agents + 1) ticks and the poll of a client; an agent that started is on the buffer and one that ended leaves it. After the buffer stops to be shown (or `q`) NO tick runs: the reads and the rules are counted after. Two chains are never armed. A tick does no work while a prompt is open and goes on after it. Through the real client: a row that changed on a screen is on the screen of the client with no key pressed, and the cursor of the client stays where it was. | rows `C-8` |
| C-9 | The cost `(record)`: under the lock, with 1, 2, 4 and 8 agents at work: the WORST tick (the time of `agent-tick` as the daemon clocks it) takes at most one frame of the editor's time in one second — 60 × its worst time is at most `agent-tick-ms` — read at the MEDIAN of the ticks with a changed screen (the design says why the max is not the reading: the outliers of the load); a tick that changes nothing takes less than a frame (16.7 ms) alone. Through the real client, keys `n`/`p` in the buffer while the timer runs: their slowest first byte adds less than one frame (16.7 ms) to the slowest of the same keys with the timer stopped, over at least eight ticks. | RECORD; rows `C-9` |
| C-10 | The four inventories (429, 393, 428, the pages of 424 and 425), the reference (469), the keys (448, 470), the rules of docstrings (447), the registry and the frozen lists tell the fifteen new callables and the key; both `.info` are built from their source. | the files named, each alone |
| C-11 | The suite compared by name with main; every NEW name run alone on the head and read. | `(record)` |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The keys bound under `SPC x` before the piece | 10: `C-c`, `a`, `b`, `f`, `n`, `p`, `r`, `s`, `u`, `z` | `(key-bindings)` and the popup after `SPC x` (M-6); `rg -n '"SPC x' src` |
| `SPC x A` anywhere in the tree before the piece | 0 bindings | `rg -n 'SPC x A' src test docs/tmax --glob '!*.info'` answers nothing |
| Callables added | 15: twelve of the module of the buffer (`agent-buffer`, `agent-buffer-refresh`, `agent-buffer-enter`, `agent-buffer-end`, `agent-buffer-end-accept`, `agent-buffer-quit`, `agent-buffer-next`, `agent-buffer-prev`, `agent-tick`, `agent-timer-stop`, `agent-tick-ms-set`, `agent-read-ms-set`), one of the engine (`agents-of-facts`), two primitives (`terminal-facts-last`, `terminal-facts-refresh`) | the export list of `editor/agents/buffer` and of `editor/agents/state`; the docstrings of `agent-ops.ts` |
| Primitives of TypeScript added | 2 | `src/editor/api/agent-ops.ts` |
| Modules added | 1: `src/tlisp/core/agents/buffer.tlisp` | required beside `editor/agents/list` in `bindings/normal.tlisp` |
| A function of another module changed | `agent-fact-of`, `agent-of-terminal`, `agent-manifests-set` (`state.tlisp`); `createAgentOps` takes a host; `terminalFacts` is built from a table given | `state.tlisp`, `agent-ops.ts`, `tlisp-api.ts` |
| The timers of T-Lisp before the piece | 3: the transient layer (200 ms), the follow of the ADW view (1 s), the pause of the completion at point (`run-after`) | `src/editor/tlisp-api.ts:241,271`; `completion/at-point.tlisp:294` |

## Open (proposals, until the user decides)

- **Q-1 (asks)** How long a tick takes and how often the table is read. (a) A tick every 1000 ms, the table every
  5000 ms: the shortest tick under the budget of a frame with the worst tick measured, and the table — 0.12 s of
  the processor by read — read four times less often; (b) a tick every 250 ms and the table every 1000 ms: a
  buffer nearer to live, a timer that takes up to four frames of the editor's time in a second and 12 per cent of
  a processor. Recommended: (a). Both are variables with a function to set them (`agent-tick-ms-set`,
  `agent-read-ms-set`). State: open — built on (a).
- **Q-2 (asks)** What `k` accepts. (a) The lead's recommendation: `y` once, with an EMPTY input (Enter on nothing
  changes nothing); (b) the word `yes`, as the destructive confirms of the files do (the decision of the user of
  HELP2, quoted in `file-ops.tlisp`). Recommended: (a) — the order of the lead names it. State: open — built on (a).
- **Q-3 (asks)** The buffer is live while it is SHOWN. The user leaves it for another buffer and comes back: (a)
  nothing wakes while it is not shown; on return its rows are those of the last tick (the header names no time:
  M-10), and the first key of the buffer (`n`, `p`, `g`, Enter, `k`) arms the timer again — the way `*Stagehand*`
  keeps its status until `g`; (b) the way of the view of the ADW: the timer keeps looking while the buffer is open
  (one wake by tick, no read and no rule), so the buffer is live at once on return. The lead's recommended option
  says that nothing wakes while the buffer is not shown; no hook tells a module that its buffer is shown again
  (M-8). Recommended: (a). State: open — built on (a).
- **Q-4 (asks)** Enter on a row goes to the VIEW of the terminal (the normal state on it; `i` gives the keys
  back), as the issue says for the buffer; the list on `SPC x a` gives the keys to the terminal, as piece 2 built
  it. (a) The two as they are; (b) Enter in the buffer gives the keys too. Recommended: (a). State: open — as built.
- **Q-5** The list on `SPC x a` stays as read at its opening (Q-2 of piece 2, still open): its rows are the most
  recent activity first, and rows read again would move under the cursor while the user types. Recommended: leave.
  State: open.

## Out of this piece

- **The rules cost 8 to 11 ms by agent whose screen changed**: every rule of the manifest is evaluated, and each
  pattern is compiled at its call (`regexp-test`, `src/tlisp/stdlib.ts:716`). A cache of compiled patterns, or a
  rule of the title that ends the search, may cut it: `src/tlisp/core/agents/state.tlisp`, `agent-state-of`.
- **A key of the buffer does not make the buffer live again by itself**: only `n`, `p`, `g`, Enter and `k` arm the
  timer; a switch of buffer runs no hook (`src/editor/api/buffer-ops.ts:141`), so a module cannot be told that its
  buffer is shown again.
- **A timer gives no frame a cursor, a viewport or a status line** (`frameToEditorState`, `src/server/server.ts:1596`):
  when rows leave, the cursor of a client stays on its LINE, which may be the row of another agent; `g` puts it
  back on the row of the same agent.
- **The opening of the list and of the buffer reads the table on the thread of the editor** (150 to 310 ms through
  the real client, M-4): a table read in the background less than a second before could be used; the list would
  answer at its key.
- **`ps -o … -p` with a pid that is gone is no way to read a family**: 3.0 to 7.1 s a call under a load of 60,
  nothing under the lock (M-2).
- **The buffer shown in one frame while another frame works**: "shown" is the buffer current in the editor, that of
  the frame that synced last (the same limit as the follow of the ADW view). The same holds while NO client is
  attached: a tick goes on while the buffer is current and no frame shows it — no primitive of the editor names
  the frames or the clients (finding 1 of round 2: said here, not changed).
- **The primitives of a buffer killed** (measured on the head with the piece, an editor of the process and none of the
  modules of the piece loaded; `GRADE/811f/logs/probe-kill-3.log`): (1) the buffer shown is killed: the buffer shown
  next is the next of the order of recency and the CURSOR OF THE EDITOR stays on the line and the column it had — the
  file is shown on the line of the list that was closed; (2a) a buffer killed while ANOTHER is shown moves the editor
  to the next of its order too. The first is what `q` of this piece works around (M-11); the second is what its
  second step works around. The view of the ADW kills its buffers after `bury-buffer-and-switch`
  (`src/tlisp/core/adw/view.tlisp`, `adw--leave`): whether it lands on the buffer it gives back when that buffer is
  not the next of the order was not read.
- **A row red alone on the tree of main `349047285`, on the head of this piece as on a clone of main** (the last
  chain; `GRADE/811f/logs/landing-r4-alone-head.log` and `-main.log`): in `test/unit/buffer-default-directory.test.ts`,
  the row of #374 "the daily note from a buffer in another folder — the file created and the buffer opened are the
  same" (47 pass, 1 fail in its file on both trees). It came with the landing of #839 p3 item 6 (it is not in the
  baseline of `029398ec`): not of this piece; the lead files it.
- pi reports itself: #888.

## Where the rest is

- The record of the run: `RECORD-811-agents-buffer.md`.
- The order of the tab: `WHICH713-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/811f/` (not committed).
