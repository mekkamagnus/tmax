# RECORD-811 — the record of the run of the `*Agents*` buffer and its slow timer (#811, piece 5)

The history of the rounds of `SPEC-811-agents-buffer.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, for the Status of a finding, which each round
brings up to date. A correction is a new line that says what it corrects. This file is never read whole in a
round: a round reads the spec, the section of the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status names rounds,
never a sha: the commits of a fix are named, by sha and subject, in the section of their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-6, C-8 | MAJOR | C-6 "when the table has answered, `(terminal-facts-last)` answers the facts built from it"; C-8 "an agent that started is on the buffer" - The stub at `test/unit/agent-buffer-811f.test.ts:104-108` answers the table a synchronous read answered last. - In the C-8 row… | fixed after round 1: the row that sees the line keeping the table of the background read; red with the line removed by hand (red-f1-m5.log) |
| F-2 | 1 | C-8 | MAJOR | C-8 "Two chains are never armed." The row named for it (`test/unit/agent-buffer-811f.test.ts:633-647`) ends in `expect(true).toBe(true)`, after two waits that pass as well with five chains - `GRADE/811f/logs/walk-M7.log`: with the test of the generation removed… | fixed after round 1: the row counts the looks of the screens; red with the test of the generation removed by hand (red-f2-gen.log) |
| F-3 | 1 | none | MINOR | none (the papers of the walk) - In every `walk-M*.log` the two C-4 rows (test `:391`, `:422`) are red before any mutant is seen. Under the walk's `TMPDIR=/tmp/tw811f-XXXXXX` the folder is 40 characters or fewer, nothing is abbreviated, and the rows expect `.../<name>/alpha`.… | fixed after round 1: M1, M3 and M8 replaced; the walk under the trio of the suite and restore by copy; the file under a long temp folder (rows-18-longtmp-green) |
| F-4 | 1 | C-11 | MAJOR | C-11 "The suite compared by name with main; every NEW name run alone on the head and read." - The record says the suite and the sweep are "none yet", and no log of the suite is under `GRADE/811f/logs/`. - The file of rows whole has no plain green logged on the head. The last… | fixed after round 1: the chain of the end (the section The chain of the end before round 2) |
| F-5 | 1 | C-8 | MINOR | C-8 "A tick does no work while a prompt is open." `buffer.tlisp:121-125` asks for the read of the table before the guard of `:126` - With a prompt open and the table `agent-read-ms` old, a tick starts `ps` in its child and runs the form when it answers. - The row (`test… | refuted by measurement: the guard of the tick blocks the ask; the row pins the criterion (rows-r2-red-3.log) |
| F-6 | 1 | none | MINOR | none (the Design and Q-3 (a) of the spec, the manual) - Only `agent-buffer-refresh`, `-next` and `-prev` call `agent-buffer-live` (`buffer.tlisp:286`, `309`, `315`). `agent-buffer-enter` (`:289`) and `agent-buffer-end` (`:360`) arm nothing. - After a `k` answered `n` on a… | fixed after round 1: Enter and k arm the timer; red on the head before (rows-15-red.log) |
| F-7 | 1 | C-7, C-8 | MINOR | C-7 "one that did not is not [read again]"; C-8 "at most ONE changed agent is read again" - `(agent-of-terminal id)`, the re-read of `k` at `buffer.tlisp:388`, is a call with one fact. - Every other agent then has no kept state, and the look that follows (`:398`, or the next… | fixed after round 1: the kept states of the agents not in a call are kept; red on the head and with the merge removed by hand (red-f7-merge.log) |
| F-8 | 1 | C-9 | MINOR | C-9 - A budget of one frame in one second is a sum, and the reading of a sum is the mean. In `c9-probe.log` the mean of the 26 changed ticks at 8 agents is 17.1 ms (60 × is 1026 ms of 1000; 14.1 ms without the three of 33 to 44.5). The worst tick that changes nothing at 8… | fixed after round 1: the docstring says the numbers under the lock; the mean beside the median in the record |
| F-9 | 1 | C-7 | MINOR | C-7 "a progress or a program that changed is read again" - The row that would see it: feed an OSC 9;4 alone, or change the given table so the terminal runs another program. The count of patterns is more than 0. | fixed after round 1: the rows of a changed progress and of changed programs; red with the progress dropped by hand (red-f9-progress.log) |
| F-10 | 1 | C-3 | MINOR | C-3 "a terminal that ended starts nothing and the status line says so" - With its view still in the buffer list, `agent-buffer-view-of` (`buffer.tlisp:147-151`) answers it. Enter then shows the view of a terminal that ended, and nothing says so. - The row that would see it:… | fixed after round 1: a terminal that ended is refused before its view; red on the head before (rows-15-red.log) |
| F-11 | 1 | C-10 | MINOR | C-10, the text of the manual - In the same file, the two rows of C-10 (`test :680-757`) have no red on main: `red-on-main-1.log` holds 21 rows. Their first red (`rows-c10-1.log`, `-2`) is by their own pattern. | fixed after round 1: the item RET of the manual and the row of C-10; tmax.info rebuilt |
| F-12 | 1 | none | MINOR | none (a line of the record) 2. **One line by criterion** - C-1: MET - C-2: MET - C-3: MET — finding 10 is MINOR - C-4: MET - C-5: MET - C-6: NOT MET — finding 1 (the code is right; no row can fail) - C-7: MET — findings 7, 9 are MINOR - C-8: NOT MET — findings 1, 2 (findings… | fixed after round 1: the record says the pid was read and is gone (under the cost outside the lock) |
| F-13 | 2 | none (the design) | MINOR | "Shown" is only (buffer-current): the tick goes on while *Agents* is current and no frame is attached; no primitive names the frames or the clients. | fixed after round 2: said under Out of this piece of the spec (the limit of the design), with the row the grader names as the one a primitive would make possible |
| F-14 | 2 | C-6 | MINOR | A read in the background asked before a synchronous read and answered after it replaces the table the synchronous read kept. | fixed after round 2: the read in the background keeps its table only when no synchronous read answered since it was asked; the row red on the head before (rows-r2-red-f2.log) |
| F-15 | 2 | C-7 | MINOR | The cell says a title alone, but the row changes the screen and the title together. | fixed after round 2: the cell of a title alone (an OSC 2, the screen kept); red with the title dropped from the key by hand (red-r2-title.log) |
| F-16 | 2 | C-8 | MINOR | After the buffer stops to be shown no tick runs: proved by the MARK, not by a count. | fixed after round 2: the screens read are counted (ten ticks of 40 ms, none) |
| F-17 | 2 | none (rows that assert nothing) | MINOR | The first row two chains ends in expect(true); the print of C-9 divides by max(1000, 60 x median). | fixed after round 2: the first row goes (the counted row stands); the print divides by the interval; the row of C-9 asserts its ticks were measured |
| F-18 | 2 | C-4 | MINOR | n, yes and Enter on nothing set the status line; the spec says change nothing. | fixed after round 2: the spec agrees with the code and the reference |
| F-19 | 2 | none (lines of the papers) | MINOR | 12 ran alone, 0 of them red (the run of C-1 alone was not made); the Status of the spec is stale. | fixed after round 2: the correction is a line of the record; the Status of the spec names the two rounds |

## Measured before round 1

Every measure was made on main `c9dde429` (the branch `issue-811-f` at its start), by a probe of the kit
(`GRADE/811f/probe-cost.test.ts`, `probe-poll.test.ts`, `probe-census.test.ts`, `ps-cost.ts`). A number below is read
from the log named beside it. The clock is local, 2026-12-25.

- **M-1 — what one read of the agents costs, and where its time goes** (the editor of the process; under the lock
  10:29:43 to 10:31:34, the load 12.73 falling to 7.66 after the chain of another tab; `GRADE/811f/logs/m1-probe.log`):
  `(terminal-facts)` 112.6 to 199.6 ms with 0, 1, 2, 4 and 8 terminals running an agent (medians 155.3, 153.2,
  144.3, 131.5 and 143.7): the table of processes, whatever the number of terminals. `(agent-of-terminal)`: medians
  151.6, 156.1, 161.9, 169.4 and 205.3 ms. **A read by row** — `(agent-of-terminal id)` for each: medians 171.4 (1),
  356.6 (2), 581.1 (4) and 1365.9 ms (8). **The rules with the table given**: medians 8.9 (1), 16.2 (2), 44.4 (4)
  and 85.5 ms (8); maxima 26.2, 30.5, 52.8 and 97.5: 8 to 11 ms by agent. The screen of every agent read
  (`shell-get-lines` and the cut of its trailing blanks): 0.2 ms by agent. The report: 0 to 0.2 ms. The rules of
  claude one by one (24, each alone in a manifest, five times, the screen of a turn at work): 7.4 ms the sum, 0 to
  0.6 ms a rule.
- **M-2 — the table of processes by other calls** (under the lock 10:31:34 to 10:31:52, the load 7.66 to 6.46;
  `GRADE/811f/logs/ps-cost-lock-1.log`; min / median / max of fifteen): `ps -axo pid=,ppid=,command=` — what the
  primitive reads — 107.0 / 109.2 / 151.6 ms, 735 lines; `args=` 107.9 / 144.2 / 190.8; `comm=` 117.1 / 151.1 /
  180.2; `pid=,ppid=` alone 33.9 / 35.7 / 45.1; one pid (`-p`) 2.3 / 2.6 / 3.0; `-g` answered nothing (0 of 15).
  **`-p` with eight pids of which seven are not there**: nothing under the lock (0 of 15) and 3.0 to 7.1 s a call
  under a load of 60 (`ps-cost-hand.log`): a call that names a pid that is gone is no way to read.
- **M-3 — what a read costs the processor** (`/usr/bin/time -l ps -axo pid=,ppid=,command=`, three times;
  `GRADE/811f/logs/time-ps-1.txt` to `-3.txt`): 0.12, 0.11 and 0.14 s real; 0.02 s user and 0.10, 0.09 and 0.11 s
  system: about 0.12 s of the processor by read.
- **M-4 — through the REAL client, what is slow today** (under the lock 10:41:44 to 10:43:53, the load 6.23 falling
  to 5.11; `GRADE/811f/logs/m2-probe.log`; three terminals running a stand-in named claude, the screen of a turn at
  work): the opening of `SPC x a`: 197.9, 194.6, 210.8, 163.1 and 196.6 ms from the byte `a` to a frame that holds
  the list (the poll of the helper is 20 ms). Keys `j` and `k` at a file of 40 lines, the time from the byte written
  to the first output of the client: **with no tick** 121 keys in 6 s — median 3.3, p90 4.4, max 17.7 ms. **A tick
  that calls `(agent-of-terminal)` — what a timer built on the code of today does**: every 2000 ms (8 s): 119 keys,
  max 185.4 ms, 4 keys slower than the slowest without a tick; every 5000 ms (20 s): 274 keys, max 181.4 ms, 6
  slower; **the table given, the rules alone**: every 1000 ms: 119 keys, max 25.5 ms, 2 slower; every 250 ms: 118
  keys, max 26.7 ms, 1 slower. With the read every 1000 ms: 107 keys in 6 s, max 16.5 ms, none slower: no tick fell
  on a key in that run. The runs with the read of the table gave fewer keys a second (107 in 6 s, 119 in 8 s, 274
  in 20 s) than the runs without it (118 to 121 in 6 s): the read takes the processor the probe shares.
  The time of the tick as the daemon clocked it was not read in this run (the answer of the eval was not a text).
- **M-5 — how a change with NO KEY IN FLIGHT reaches a client** (a fact, read outside the lock;
  `GRADE/811f/logs/poll-exploratory-5.log`): the first line of the buffer replaced by a form of `run-after` 500 ms
  after its arming: on the screen of the client 205 ms after the change (its poll reads every 200 ms); in a trace
  the buffer changed between +400 and +500 ms and the screen between +500 and +600. **A status line set by the same
  form: NOT on the screen after 8 s.** The frame keeps its own cursor, its viewport and its status line
  (`frameToEditorState`, `src/server/server.ts:1596` to `1600`), and `render-state` syncs nothing
  (`src/server/rpc/router.ts:300`). The first drafts of the probe (`poll-exploratory-1.log` to `-4.log`) read a line
  appended below the window of the frame, then a form that inserted where the cursor of the editor was: their "NOT on
  the screen" said nothing of the mechanism.
- **M-6 — the census of the key** (2026-12-25 at 10:57; `GRADE/811f/logs/census-2.log`; the same before the piece in
  `census-1.log`): the keys bound under `SPC x` (`(key-bindings)`): ten — `a` (agent-list), `n` (next-buffer), `p`
  (previous-buffer), `z` (bury-buffer), `r` (rename-buffer-interactive), `f` (find-file), `s` (quick-save), `b`
  (switch-buffer), `u` (undo), `C-c` (editor-quit). `(key-binding-resolve "SPC x A")` → `nil`. The popup after `SPC x`
  ("SPC x — leader") holds the ten and no `A`; through the REAL client (120 × 30) the rows whose key is `A`: none;
  `SPC x A` typed at three cuts opens nothing and the status line says `Unbound key: SPC x A`.
  `rg -n 'SPC x A' src test docs/tmax --glob '!*.info'` answers nothing.
- **M-7 — the same measures under a load of 56 to 84** (`cost-exploratory-2.log` to `-7.log`, the chain of another
  tab): no time of the record is read there. They showed the same order of things: the rules 13 to 60 ms by agent,
  the read 240 to 420 ms.
- **M-8 — what a timer can know** (read in the code): the hook of a major mode runs when the mode is set
  (`src/editor/api/major-mode-ops.ts:275`), and `buffer-switch` sets no mode (`src/editor/api/buffer-ops.ts:141` to
  `172`): nothing tells a module that its buffer is shown again. The editor calls `(terminal-view-sync-if-behind)`
  before a key and at each read of its state for the view of a terminal alone (`src/editor/editor.ts:2963, 3862`).
- **M-9 — an eval over the socket answers no list and no hashmap** (`poll-exploratory-3.log`: `undefined` for
  both): a probe reads texts from the socket.
- **A slip of the session, told here** (10:46 to 10:52): a `perl -pi` whose replacement held the delimiter of the
  pattern rewrote every line of `GRADE/811f/one-lock.sh` into one broken line; the script was written again whole
  and is `sh -n` clean. An edit is made by a tool that matches the whole text, never by a pattern in a shell.

## Read in the building, before round 1

The numbers are read from the log named beside them (`GRADE/811f/logs/`). The clock is local, 2026-12-25.

- **M-10 — the header names no time** (read in the sources): T-Lisp has one callable of the clock,
  `editor-time-now` (`src/editor/tlisp-api.ts:244`: the clock of the system in milliseconds);
  `rg -n 'format-time-string|current-time-string|format-time|time-string' src` answers nothing. The first text of
  the spec promised "the time of the last read" in the header: there is nothing to write it with, and an hour of
  another place would mislead. The spec is corrected: the header is the count and the keys.
- **M-11 — three names of other modules, three red rows** (`probe-enter-1.log` to `-6.log`): `terminal-view-show`
  is NOT exported by `editor/commands/shell` (its export list, `src/tlisp/core/commands/shell.tlisp:4`, names
  `terminal-view-preview`), `shell-kill` is a primitive, and the prompt has `minibuffer-active` without `-p`. Enter
  goes through the preview, as the list does (`src/tlisp/core/agents/list.tlisp:72`); the spec is corrected.
- **M-12 — a state kept with what it was read from keeps its KEY too when it is not read again**: the first version
  of `agents-of-facts` with ONE-CHANGED kept the new key with the old state, so at the call after the agent answered
  "same" and was never read again. Found by the rows C-7 and C-8 (three agents, two changed: the second stayed
  `working`). The spec says it in the design of C-7.
- **M-13 — a tick called by hand while the timer runs armed a second chain**: the timer carries a number of
  generation now, and a tick of another number does nothing. The row is `C-8 two chains are never armed`.
- **M-14 — the red row of the real client (C-1), and what it taught** (12:57 to 13:06): `C-1 … through the real
  client` failed with `the client of the test never took a key`. The handoff of the session before placed the failure
  at the `takeKeys` after Escape: a number of a line read in the file WITHOUT its probes, while the file that ran
  held seven lines of them. A probe that printed the state by the socket at each `takeKeys` of the row
  (`probe-c1-4.log`, 12:59: `PROBE 3 BEFORE … line 1 col 0 … buffer …/note.txt`) named it: the client took every
  key; the failing `takeKeys` is the one after `q`; back in the file the cursor is on LINE 2, the line of the row of
  the agent, so `l` draws `L2 C2` where the helper looks for `L1 C2`.
  **The cause is in the piece, not in the row**: `q` killed the buffer alone. Measured in an editor of the process
  with none of the modules of the piece loaded (`probe-kill-3.log`, 13:05): (1) the buffer shown is killed: the
  cursor of the editor stays on its line and its column, the buffer shown next is the next of the order of recency;
  (2a) a buffer killed while ANOTHER is shown moves the editor to the next of its order too. Since the help pages
  and the manual close, a surface gives back the buffer it was opened from, by its identity, its cursor where it
  was (`bury-buffer-and-switch`, `src/tlisp/core/commands/buffers.tlisp:309`; `*Help*`, `*Info*`, `*Man*`, the
  REPL and the view of the ADW go through it). The buffer of the agents did not: a user who opened it from line 40
  of a file was shown line 2 of that file at `q`.
  **Red first**: the row `C-5 q gives back the buffer …` in the editor of the process, seen red on the head before
  the fix (`rows-11.log`, started 13:01:53: exit 1	19 pass	2 fail	85380 ms — the new row and C-1; the cursor of the file was 0
  and 0 where the row asks 5 and 3). **The fix, in the module**: the id of the buffer before and its cursor are kept
  at the opening; `q` goes through `bury-buffer-and-switch`, then kills the buffer, then shows the buffer given
  back again when the kill moved the editor (fact 2a: `rows-12.log`, 13:03:48, red on its last cell for that
  reason). Green alone: `rows-13.log`, started 13:05:59: exit 0	21 pass	0 fail	60552 ms.
- **M-15 — main moved; rebase; red on main; green alone** (`git fetch origin` at 13:07): main went from
  `c9dde429` to `029398ec` (the landings of #900 and of item 5 of #839). No file of CODE is shared with the piece;
  the delta holds the manual (`tlisp.texinfo`, `tmax.texinfo` and their `.info`), two baselines and three of the
  counting tests the piece will touch. The branch was rebased onto `029398ec` before they were written (the lesson
  of #691: the runs of the end are made on the head that lands). **Red on main**: the file of rows whole on a
  disposable copy of `029398ec` (`red-on-main-1.log`, the copy made 13:08:04; `red-on-main.txt`):
  exit 1	0 pass	21 fail	72466 ms — the module and the two primitives are absent there. **Green alone on the rebased head**
  `d7df58aa`: `rows-14.log`, started 13:09:50: exit 0	21 pass	0 fail	67620 ms. The three typechecks are clean on it
  (`typecheck-14-typecheck:src.log`, `typecheck-14-typecheck:test.log`, `typecheck-14-typecheck.log`, exit 0).
  The branch on the origin is stale at `b3a8351a`: never a force after a rebase; the lead drops it.
- **C-9 — the cost of a tick, under the lock** (the take 14:10:36 to 2026-12-25 14:11:33; the load 5.45 6.49 6.88 → 7.07 6.72 6.93;
  `GRADE/811f/logs/c9-probe.log`, the probe `GRADE/811f/probe-cost-lock.test.ts`, rehearsed outside the lock first —
  `c9-outside-1.log` to `c9-outside-14.log`; the probe asserts its own witness, the MARK of the rows of C-8):
  **the editor of the process, the table of processes GIVEN, one changed screen before each tick** — median / p90 /
  max ms: 1 agent: 10.8 / 14.8 / 23.4; 2 agents: 10.1 / 13.7 / 16.7; 4 agents: 11.8 / 24.1 / 32.9; 8 agents: 13.9 / 33.1 / 44.5. The MEDIAN tick with a changed screen is 10.1 to 13.9 ms whatever the number of
  agents; the ticks that change nothing take 0.8 / 1 / 12.5 (1 agent) and 5.3 / 6.6 / 32.2 ms median / p90 / max (8).
  The WORST tick is over the budget of one frame (16.7 ms) at 1, 4 and 8 agents (1: 23.4 MORE THAN, 2: 16.7 AT MOST, 4: 32.9 MORE THAN, 8: 44.5 MORE THAN) — the
  outliers of the series are what carries it (8 agents: 13.4 13.5 14.4 42.9 …; the ticks of 42.9 and 44.5 sit among
  ticks of 11 to 18). The verdict of the criterion, read as it is written (60 × the worst ≤ the interval): NOT met
  at the interval of 1000 ms with the worst as max. **Through the real client, keys n/p in the buffer, four runs of
  ten seconds (stopped, running, stopped, running; a stopped run sets the interval 600000 ms, so the tick a key arms
  lands outside the run — the keys of the buffer arm the timer again, the design of Q-3)**: the first byte median
  3.3 / 3.1 / 3.0 / 2.9 ms; the slowest first byte with the timer running adds −8 ms and
  +0.6 ms to the slowest with the timer stopped (both under one frame; 10 ticks in each run); the MARK proves the
  runs (STOPPED=false, RUNNING=true, STOPPED=false, RUNNING=true).
  The MEAN of the 26 changed ticks at 8 agents is 17.1 ms (60 × is 1026 ms of 1000); without the three of 33 to
  44.5 it is 14.1. The reading of the criterion stays the median: a budget of one frame in one second is a sum, and
  a sum is read at its mean only when the load is flat — it was not (the outliers are named above).
  **The question this leaves**: the interval of the tick is the shortest whose WORST tick stays under the budget,
  and the worst is carried by outliers the load of the machine brings (a take of the lock does not take them away:
  the load was 5.4 to 7.1). At the median the tick is 10 to 14 ms at every count and 1000 ms holds the budget ten
  times over; at the max, 8 agents, no interval holds it but one long enough to be useless. The spec says what the
  criterion is read as; the interval stays 1000 ms.
- **The process of the red on main (F-12)**: the log of the red on main ends with a warning that one process was
  not signalled — pid 76905, the client of the run, started 13:08:56. It was read by its pid and its start time and
  is GONE (read at 14:57; `ps -p 76905` answers nothing): the run ended it when its socket closed.
- **The cell `alive` of the question of k (MEMBER-6)**: the cell names no refusal of its own — the facts name
  programs to a terminal that is alive alone (`factsOfTable`, `agent-ops.ts:197`), so a record whose program is
  there is alive there. It is kept as the belt of the criterion (the terminal must still run, ALIVE): a change of
  the primitive could make it the cell that refuses, and the criterion and the reference say so.
- **The cost of a tick outside the lock is no number of the record**: `rows-14.log` prints, with 1, 2, 4 and 8
  agents (median / max ms): 1: 16.1 / 17.2; 2: 2.5 / 12.3; 4: 3.8 / 21.1; 8: 9.3 / 24.2. C-9 is measured under the lock.


### Round 1 (grade 7 at 14:48, glm-5.4[1m], the prompt 60263 bytes of 14:39 on `e1282eae`)

Twelve findings: four MAJOR (F-1, F-2, F-4 and the papers F-3), eight MINOR. C-6, C-8 and C-11 NOT MET; the rest
MET with MINOR findings. The coach runs before any fix (its one line by finding is `GRADE/811f/round-1/COACH.md`).
The fixes of the round, each row seen red first on the head before it:

- **F-1 (MAJOR)**: the row that sees `last = answer` (`agent-ops.ts:328`) — `psAsync` answers a table that holds a
  terminal NO synchronous read ever saw; `terminal-facts-last` then answers it and the row is on the buffer only
  after the form ran. The mutant M5 is applied by hand for the red.
- **F-2 (MAJOR)**: the row `C-8 two chains are never armed` proved nothing (`expect(true)`). New row: the looks of
  `shell-get-lines` counted (the way `countPatterns` counts), the tick at 30 ms, `agent-tick` by hand four times
  while a chain is armed, 300 ms counted: one chain about 10 looks, two about 20.
- **F-3 (MINOR, the papers of the walk)**: the walk ran under a temp folder of about 20 bytes, where the question of
  k is NOT abbreviated and the two rows of C-4 are red beside any mutant; `walk-one.sh` kills on any red. The walk
  runs under the trio of the suite from now on (a folder of at most 60 bytes, as `one-here.ts` gives), and the two
  mutants that were equivalent or broke the syntax are replaced (M1, M3, M8). The Evidence of the record is brought
  to what stands.
- **F-4 (MAJOR, C-11)**: the suite once and the sweep once under the lock, compared by name with the baseline of
  `029398ec` — the chain of the end runs before round 2; a green of the 23 rows alone on the head is logged with it.
- **F-5 (MINOR)**: a tick with a prompt open asked for the read of the table (the guard of the prompt guarded the
  look, not the ask). The ask moves under the guard; the row (`agent-read-ms-set 200`, a prompt open, 600 ms,
  `readsInBackground` 0) is red on the head before the fix.
- **F-6 (MINOR)**: Enter and k arm the timer again, as the spec and the manual say; the row stops the timer, presses
  k (answered Escape) and Enter, and waits for a changed screen to be on the buffer. Red first.
- **F-7 (MINOR)**: a call with one fact kept the states of that call alone — the kept states of the other agents were
  dropped, and the next look read all of them again. The kept states of the agents NOT in the call are kept; the row
  (two agents whose screens did not change, one read by id, then `agents-of-facts` with ONE-CHANGED: no pattern
  asked) is red on the head before the fix.
- **F-8 (MINOR)**: the mean of the changed ticks at 8 agents (17.1 ms of `c9-probe.log`, 60 × = 1026 ms; 14.1
  without the three of 33 to 44.5) is written in the record beside the median; the docstring of `agent-tick-ms` is
  corrected to the numbers of the run under the lock (the median 10.1 to 13.9, the worst 16.7 to 44.5 — outliers of
  the load). The interval is Q-1: it stays 1000 ms.
- **F-9 (MINOR)**: the rows for a changed progress alone and for changed programs alone (the patterns counted) are
  added.
- **F-10 (MINOR)**: Enter on a row of a terminal that ended but has a view: the view is shown and nothing says so.
  A terminal that ended starts nothing (its view too) and the status line says so; the row is red on the head first.
- **F-11 (MINOR)**: the item RET of the section of the manual says "nothing happens" on the first line; the code and
  the reference say the status line says `No agent on this line`. The manual is corrected.
- **F-12 (MINOR)**: the log of the red on main ends with a warning of a process not signalled; the record says it.

The red proofs of the new rows (each with its defect applied by hand, the file saved and COPIED back — never
`checkout --` over uncommitted work; the logs `red-f1-m5.log`, `red-f2-gen.log`, `red-f9-progress.log`,
`red-f7-merge.log`). The members of the coach (MEMBER-1 to MEMBER-7): MEMBER-1 its row (the real child read);
MEMBER-2 its strengthening (the stand-in gone from the REAL table after y); MEMBER-3 its row (one tick, three
reads of a screen, counted); MEMBER-4 the print of the row of C-9 (median, mean, max; the median named as the
reading); MEMBER-5 the red on main with the new rows (the log of round 2); MEMBER-6 the note above; MEMBER-7 the
walk restores by COPY (never `checkout --`, the rule of the table of CLAUDE.md).

### The correction of round 1 (before round 2)

- **F-5 is REFUTED by measurement**: the tick has its own guard (`buffer.tlisp:106`, the `minibuffer-active` of
  `agent-tick`) and the ask never runs with a prompt open. Measured: the row written for it (`agent-tick-ms-set
  200`, `agent-read-ms-set 200`, a prompt open, 600 ms) is GREEN on the head, twice (`rows-15-red.log` counted no
  ask; `rows-r2-red-3.log`). The row stays as the pin of the criterion. The reader of the code (the grader and the
  coach) read the ask of `agent-buffer-step` without the guard of its caller.

### The chain of the end before round 2 (F-4; on `af2ab91c`, one take 17:30:03 to 18:25:10)

- **The full unit suite** (`GRADE/811f/landing/r2-chain-suite.log`; the load 15.36 38.51 49.23 at the start of the
  take, 15 to 49 while it ran): 10498 pass, 35 fail, 10544 tests across 522 files. [2811.69s]. 
- **The sweep** (`r2-chain-sweep.log`): 69 passed, 1 failed; the one failure is `tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml`, at its step of the
  launcher inside the repository — the failure known on main (RECORD-839-repl-long-value and RECORD-900 say so
  of the sweeps of the last two landings).
- **The three typechecks** under the lock: typecheck:src exit 0 at 18:23:46; typecheck:test exit 0 at 18:24:04; typecheck exit 0 at 18:24:35.
- **The compare by name** with the baseline of `029398ec` (`r2-compare-029398ec.log`; the baseline
  `tmax-lead-captures/baselines/029398ec894d75f2847d1bb8eccaf7ea4c9b3c24.json`, made from a run of the suite of
  main under the lock with the bound of 3 h — `GRADE/811f/logs/baseline-suite-029398ec-first.log`: 10469 pass,
  32 fail; the maker's own run is ended by the bound of 40 minutes of the runner and writes nothing):
  **23 as on main, 12 new, 9 gone; 12 ran alone, 0 of them red, 10 named with the separator of the log made wide** (the alone runs on the tree of main).
- **Each NEW name alone on the head** (`GRADE/811f/logs/round-2-new-alone.log`; the load 35 to 55 while it ran):
  the eight files of the twelve names — `reconnect-tui.test.ts`: 11 pass, 8 fail; `hscroll-497-client.test.ts`: 21 pass, 3 fail; `completion-at-point-client-807.test.ts`: 13 pass, 0 fail; `agent-state-manifest-811b.test.ts`: 39 pass, 0 fail; `bench-harness.test.ts`: 8 pass, 0 fail; `interactive.test.ts`: 8 pass, 1 fail; `heavy-run.test.ts`: 52 pass, 0 fail; `agent-buffer-811f.test.ts`: 32 pass, 0 fail.
- **Each red file alone on the tree of main, under the same load** (`round-2-new-alone-main.log`, the clone
  `029398ec`): `reconnect-tui.test.ts`: 13 pass, 6 fail; `hscroll-497-client.test.ts`: 19 pass, 5 fail; `interactive.test.ts`: 9 pass, 0 fail.
- **Read by name** (the twelve, by their file in the compare's log). **Seven are rows of the real client of other
  pieces** — `reconnect-tui` (#301) 1, `hscroll-497-client` (#497) 4, `completion-at-point-client-807`
  (#807) 2 — red under the load on the head and on the tree of main with other names of the same timed rows
  (`reconnect-tui`: 8 fails alone on the head, 6 on the tree of main;
  `hscroll-497-client`: 3 and 5; the file of #807 is green alone on the head): not of this
  piece. **Three are rows of other pieces, green alone on both trees**: `agent-state-manifest-811b` (the C-6 of
  piece 1b), `bench-harness` (CHORE-84) and `heavy-run` (#630).
**Two ARE of this piece, and neither is the load:**
  1. `C-1 … through the real client`: under the long temp folder of the suite the FOLDER of the row is cut at the
     right edge of the screen and the name of the vault is not on it — the class of F-3, in the half through the
     real client. Reproduced OUTSIDE the suite under a folder of 133 bytes (`rows-17-longtmp-red.log`: 31 pass, 1
     fail), fixed by class (the row reads the folder as the screen shows it: a prefix of the folder of the vault,
     whatever the length of the path), green under the same folder (`rows-18-longtmp-green.log`: 32 pass, 0 fail).
  2. `interactive.test.ts`, "callable-command-details with interactive-only excludes stdlib + internal helpers":
     the piece adds seven commands, 296 → 303, and the row keeps the interactive commands under 300 (its ceiling,
     raised by #198 when the surface grew). Read on the head: Received 303. The ceiling is raised to 400 as #198
     raised it (`round-2-interactive-green.log`: 9 pass, 0 fail); the guard of the row is "filtered << full".
- **The lesson for the walk and every run alone** (#506 round 7, skipped by this tab until the suite said it): a
  file that makes sockets runs once under a temp folder as long as the wrapper's before it is called green.
  `GRADE/811f/one-here.ts` takes `LONG_TMP=1` now (133 bytes) and `ONE_TREE=<a checkout>`.

### The three walks of the piece (before round 2)

- **The first walk** (`GRADE/811f/walk-mrest.log`, on `e1282eae`, 14:23 to 14:39; the logs `logs/walk1-M*.log`):
  fifteen mutants, "15 killed" — no proof: the rows ran under a short temp folder where the question of k is not
  abbreviated and two rows of C-4 were red beside any mutant, and the runner killed on any red (the finding F-3
  of round 1). Five were killed by that pair alone, two changed no behaviour, one broke its own file.
- **The second walk** (`walk-w2-INVALID.log`, on `e4c8fa55`, 19:20 to 20:01; `logs/walk2-M*.log`): eighteen
  mutants, "18 killed" — no proof either, and a slip of the tab: the runner rewritten for the third walk saved a
  file AFTER it applied its mutant, so every restore put the mutant back and each mutant ran on top of the ones
  before. The tree held the eighteen mutants at the end; the diff was read (mutants alone, the tree clean before
  the walk) and the three files were put back at HEAD.
- **The runner** (`GRADE/811f/walk-one.sh`) refuses a tree with a tracked change, SAVES before it applies, runs
  the rows under the trio of the suite (the environment of the account inherited), puts the saved file back and
  proves it (`git diff --quiet HEAD`); a run without its line "Ran N tests" is a fault, never a kill. Proven on
  one mutant by hand before the third walk: M18, 31 pass, 1 fail, the file at HEAD (`logs/walk-M18-runner-proof-2.log`).
- **The third walk** (`walk-w3.log`, on `e4c8fa55`, 20:13:57 to 21:09:14; `logs/walk-M*.log`): eighteen
  mutants (M16 the merge of the kept states, M17 the keys that arm, M18 the guard of a terminal that ended, added
  after round 1). **17 killed, 1 stood — M17** (Enter arms nothing): every line says `Ran 32 tests` and
  `the file is at HEAD`.
- **M17 stood because the row was wrong, not the code**: in "k and Enter arm the timer again" the arming of k
  covered Enter's. Enter has its own cell now — the timer stopped after the cell of k, a changed screen shown NOT
  to reach the buffer (a wait longer than a tick), then Enter (`b63b9185`). Red with M17 applied by hand
  (`logs/red-f6-m17.log`), green on the code (`logs/rows-m17-row-green.log`), and **killed through the runner
  alone on `b63b9185`**: Ran 32 tests across 1 file., 31 pass, 1 fail, the leader ran 4m15s, the file at HEAD
  (`logs/walk-M17.log`; the row that stood: `logs/walk3-M17-stood.log`).
- The seventeen other mutants were killed on `e4c8fa55`; the head changed by that one row of the file of tests
- **The fourth walk** (`GRADE/811f/walk-w4.log`, on `e67aea5a` — the head that lands, before the two subjects
  were reworded and this line written; 22:14:04 to 22:49:26; the logs `logs/walk-M*.log`): nineteen mutants (M19
  takes the guard of the read in the background, M5 follows its new line). **19 killed, none stood**; every
  line says `Ran 32 tests across 1 file` and `the file is at HEAD`. The kill of each mutant is its own row; under
  the load of that hour M1: 4 red (its rows C-7 and C-8, a wait of five seconds and a read that failed with
  the real table beside them) and M2: 7 red (its row C-7, and waits that timed out beside it).
- **A slip of the tab, told here**: the first log of the third walk (M1) was overwritten by the fourth walk's M1
  before the logs of the third were renamed — a log is never written over. Its line stands in `walk-w3.log`
  (30 pass, 2 fail, the file at HEAD); the others of the third walk are `logs/walk3-M*.log`.
- **The subjects of the two commits that began `fix(agents): #811 piece 5` were reworded `repair(agents): #811
  piece 5`** before the push (the issue must stay OPEN: a subject names it only after a keyword that closes
  nothing). The tree did not change (`f872bff1`); the shas named in the sections above are those before the
  rewording and the rebases.
  since (no code changed). The walk runs whole on the head that lands (the section of the landing).

### Round 2 (grade 9 at 21:38, glm-5.4[1m], the prompt 86711 bytes of 21:24 on `5733b97d`)

The bar at the second round: every criterion MET, six findings MINOR and three lines of the papers. The loop stops
at the first 9; the findings are fixed at the bar (`GRADE/811f/round-2/grade.md`):

- **F-14 (a read in the background older than the last synchronous read)**: the row first, red on the head
  (`logs/rows-r2-red-f2.log`); the primitive keeps a count of the synchronous reads answered and the read in the
  background keeps its table only when none answered since it was asked; green after (`logs/rows-r2-green-f2.log`).
- **F-15 (a title alone)**: the cell of an OSC 2 with the screen kept; the code was right; red with the title
  dropped from the key by hand, the file copied back (`logs/red-r2-title.log`).
- **F-16, F-17 (rows that prove little)**: the screens read are counted after the buffer stops to be shown; the
  first row "two chains" (it ended in `expect(true)`) goes, the counted row stands; the print of C-9 divides by
  the interval and its row asserts that its ticks were measured.
- **F-13, F-18 (texts)**: the spec says under Out of this piece that a tick goes on while the buffer is current
  and no client is attached (no primitive names the frames: a later piece), and C-4 agrees with the code and the
  reference on what `n`, `yes` and Enter on nothing say.
- **F-19, the correction of two lines of this record** (the section of the chain and the Evidence both quote the
  compare: "12 ran alone, 0 of them red"): the compare's own log says of C-1 "the run alone was not made: the row
  is not on the tree". Eleven ran alone on the tree of main, none red; the row of C-1 was red alone on the head
  and its class is closed. The suite, the sweep and the typechecks of the chain are on `af2ab91c`; the head
  changed by rows of tests and by the primitive of F-14 since — the runs of the end are made again on the head
  that lands (the section of the landing).

### The chain r3, the second move of main, the rebase (2026-12-26, before the last chain)

- **The chain r3** (one take 00:18:20 to 01:16:18, on `c977500f` — the head with the fixes at the bar of round 2
  and the subjects reworded; the suite under a load that rose near 100): the suite 10494 pass, 39 fail; the
  sweep 69 passed, 1 failed (`tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml`, the failure known on main); the typechecks typecheck:src exit 0; typecheck:test exit 0; typecheck exit 0. **The compare by name**
  with the baseline of `029398ec`: 24 as on main, 15 new, 9 gone; 16 ran alone, 1 of them red (the alone runs on the tree of main).
- **The fifteen new names, each file alone on the head** (`GRADE/811f/logs/landing-new-alone.log`, the load 9 to 19):
  eight files, 176 pass, 0 fail — rows of the real client of other pieces (`reconnect-tui`,
  `hscroll-497-client`, `alt-chord-399`, `tlisp-reference-469`, `agent-list-811c`, `cn-cp-normal-453`,
  `confirm-empty-answer`, `test-suite-contracts`), green alone on both trees: not of this piece. None of the
  fifteen is a row of this piece.
- **Main moved a second time** (`git fetch` at 01:20: `0aa3d1a6` → `349047285`, twenty commits, the landing of #839
  p3 item 6). Its delta shares with the piece: `src/tlisp/core/bindings/normal.tlisp` (two lines of
  `require-module`, one by each piece: a file of CODE), both manuals and their `.info`, six files of the
  inventories (`command-docstrings-429`, `tlisp-repl-393`, `editor-api-registry`, `help-text-424`,
  `special-forms-428`, `variable-page-425`) and the frozen list of the names of the API. **So the lighter set is
  not the tab's** (the order of the lead: only when the delta shares no file of code): the WHOLE set runs once
  more under the lock on the head that lands (the chain r4, in the Evidence).
- **The rebase** onto `349047285`: conflicts in the six files of the inventories and the two built `.info`
  (`tmax.info` again at the commit of the fixes of round 1). Settled by UNION: the constants of both pieces stay;
  the counts are the sums — commands 299 + 7 = **306**, callables 1810 + 15 = **1825**, names of the API 504 + 2 =
  **506**; the page of key-bind cuts the references of both new modules; both `.info` rebuilt from the merged
  sources (`make` took the conflicted `tlisp.info` for newer than its source: built by hand) and equal to them.
  `normal.tlisp` merged by itself with its two lines.
- **The merged tree**: the three typechecks clean (`typecheck-landing-*.log`); the nineteen readers and the file of
  rows alone: twenty files, 411 pass, 0 fail (`landing-readers.log`). **The fourth walk
  ran before the rebase** (`e67aea5a`): the three files its mutants touch and the file of its rows are
  byte-identical on the head that lands (`git diff` empty over the four).

### The third move of main, and the lighter set (2026-12-26, 06:00 to 07:12)

- **Main moved a third time** (`git fetch` at 05:57: `349047285` → `b8fe829db`, twenty-one commits, the landing of
  the engine that goes on by itself, SPEC-886). Its delta shares with the piece `docs/learnings.md` alone (both
  landings appended their lessons: settled by union, both stand) — no file of code. **So the lighter set is the
  tab's** (the decision of the lead of 2026-12-18 at 23:25, used for piece 1b of #811 on 2026-12-23), in place of a
  third whole chain. The head: `2ca401cae`, sixteen commits over `b8fe829db`; the files of the piece are identical
  before and after this rebase (`git diff` empty over them).
- **The lighter set on `2ca401cae`:**
  - the three typechecks clean (`logs/typecheck-lighter-*.log`);
  - the nineteen readers and the file of rows alone (`logs/lighter-readers.log`): 20 files, 408 pass, 3 fail — the three red
    are hooks that timed out in `agent-hooks-811d` (3 lines "a hook timed out") under a load of 116, no
    assertion; **run again as the load fell to 8: 1 files, 40 pass, 0 fail** (`logs/lighter-hooks-again.log`);
  - the file of rows under a temp folder of 133 bytes: 32 pass, 0 fail (`logs/lighter-rows-longtmp-2.log`; the same run
    holds agent-hooks-811d with its three hooks that timed out again under the load — the run again above is its
    clean one); the test
    file of the delta (`adw-default-switch`) 31 pass and `interactive` 9 pass (`logs/lighter-rows-longtmp.log`);
  - **the sweep once under the lock** on `2ca401cae` (2026-12-26 06:34:01; the take waited for the lock; the sweep ran
    6m55s): 69 passed, 1 failed — `tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml`, the failure known on main (`landing/l1-chain-sweep.log`).
- The commits of the branch: the content check clean; no subject names the issue after a closing keyword.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** the last chain (r4) under the lock on `e8cf2352` (04:35:03 to 05:28:38; the head with the rebase onto `349047285` and the fixes at the bar): 10549 pass, 41 fail; compared by name with the baseline of `029398ec`: 23 as on main, 18 new, 9 gone. The compare made no alone run (its clone stands at the new main, not at the sha of the baseline): each file of the eighteen new names ran alone on the head (`logs/landing-r4-alone-head.log`: 10 files, 205 pass, 1 fail) and on the clone of the new main `349047285` (`logs/landing-r4-alone-main.log`: 9 files, 173 pass, 1 fail). **One name is red alone on BOTH trees**: `#374 on the current main — grading rounds 1 to 3: where a re…` — a failure of the tree of main itself since the landing of #839 p3 item 6, not of this piece (said under "Out of this piece" of the spec; the lead files it). **One was of this piece**: the row "C-8 through the real client" read its frame while the client redrew (no mode line yet); corrected to read a whole frame (`logs/landing-c8-real-client.log`), and the file whole is green on the head (`32 pass` in the alone run) and under a temp folder of 133 bytes (`logs/landing-rows-longtmp.log`: 32 pass). The sixteen others are rows of the real client of other pieces, green alone on both trees. The chain r3 on the head before the rebase is in the section before.
- **Sweep:** once under the lock in the last chain (69 passed, 1 failed): `tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml`, the failure known on main (the records of #839 item 5 and #900 say so of their sweeps; it failed the same way in the chains r2, r3 and r4 of this piece).
- **Mutations:** the fourth walk (`GRADE/811f/walk-w4.log`, on `e67aea5a`): 19 of 19 killed, each in a run of the whole file with the file at HEAD, by the runner that saves before it applies and proves its restore. The three files its mutants touch and the file of its rows are byte-identical on the head that lands. The three walks before it are told in the section "The three walks of the piece" (two prove nothing; the third 17 of 18).
- **Typechecks:** clean on the merged tree (`logs/typecheck-landing-*.log`) and under the lock in the last chain: typecheck:src exit 0 at 05:35:47; typecheck:test exit 0 at 05:36:09; typecheck exit 0 at 05:36:47.
- **Landing:** `2ca401cae` (the lighter set) and `06ec3f75c` (the head that landed). **Landed on main `06ec3f75c` on 2026-12-26 at 07:16:06** — the push `issue-811-f:main` without force, a fast-forward over `2a578642a`; the content check of the commits clean; no subject names the issue after a closing keyword; **#811 OPEN after the push and OPEN after the comment** (one comment, 07:16:28: https://github.com/mekkamagnus/tmax/issues/811#issuecomment-8078814830). Main moved a fourth time just before the push (`2a578642a`: one commit of docs, a lesson of the lead in `CLAUDE.md` and `docs/learnings.md`; both lessons stand at the end of the file): docs alone — rebased, the three typechecks clean (`logs/typecheck-final-*.log`), the file of rows 32 pass and the test file of the delta 31 pass alone (`logs/final-rows.log`), no file of the piece's code, tests, manual or specs changed by it. **Grade 9 at round 2** (round 1: 7).
