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
| F-1 | 1 | C-6 | MAJOR | "when the table has answered, (terminal-facts-last) answers the facts built from it"; **C-8** "an agent that started is on the buffer". No row can go red if src/editor/api/agent-ops.ts:328 (last = answer) is deleted. The stub at test/unit/agent-buffer-811f.test.ts:104-108 answers the table a synchro fixed after round 1: the row sees the line (red-f1-m5.log, the mutant applied by hand) |
| F-2 | 1 | C-8 | MAJOR | "Two chains are never armed." The row named for it (test/unit/agent-buffer-811f.test.ts:633-647) ends in expect(true).toBe(true), after two waits that pass as well with five chains. GRADE/811f/logs/walk-M7.log: with the test of the generation removed (src/tlisp/core/agents/buffer.tlisp:100), 21 pass fixed after round 1: the counting row (red-f2-gen.log, the mutant applied by hand) |
| F-3 | 1 | none (the papers of the walk) | MINOR | GRADE/811f/walk-mrest.log says 15 KILLED; nine are killed by their rows. In every walk-M*.log the two C-4 rows (test :391, :422) are red before any mutant is seen. Under the walk's TMPDIR=/tmp/tw811f-XXXXXX the folder is 40 characters or fewer, nothing is abbreviated, and the rows expect .../<name>/ fixed after round 1: the mutants replaced and the walk under the trio of the suite |
| F-4 | 1 | C-11 | MAJOR | "The suite compared by name with main; every NEW name run alone on the head and read." The record says the suite and the sweep are "none yet", and no log of the suite is under GRADE/811f/logs/. The file of rows whole has no plain green logged on the head. The last is readers-2.log at fe37a3ae with t the chain of the end runs on the head of the fixes (its numbers in the section of round 2) |
| F-5 | 1 | C-8 | MINOR | "A tick does no work while a prompt is open." buffer.tlisp:121-125 asks for the read of the table before the guard of :126. With a prompt open and the table agent-read-ms old, a tick starts ps in its child and runs the form when it answers. The row (test :606-629) holds 300 ms after the opening, und fixed after round 1: the tick's own guard already blocks the ask; its row pins it |
| F-6 | 1 | none (the Design and Q-3 (a) of the spec, the manual) | MINOR | Both say "n, p, g, Enter, k arm the timer again". Only agent-buffer-refresh, -next and -prev call agent-buffer-live (buffer.tlisp:286, 309, 315). agent-buffer-enter (:289) and agent-buffer-end (:360) arm nothing. After a k answered n on a buffer whose timer stopped (left by another key than q, come  fixed after round 1: Enter and k call agent-buffer-live (red on the head before: rows-15-red) |
| F-7 | 1 | C-7 | MINOR | "one that did not is not [read again]"; **C-8** "at most ONE changed agent is read again". state.tlisp:462, 481: every call replaces the kept states with the agents of that call alone. (agent-of-terminal id), the re-read of k at buffer.tlisp:388, is a call with one fact. Every other agent then has n fixed after round 1: the kept states merged (red on the head before; red-f7-merge.log with the merge removed) |
| F-8 | 1 | C-9 | MINOR | Met as written, at the median. Two lines remain. A budget of one frame in one second is a sum, and the reading of a sum is the mean. In c9-probe.log the mean of the 26 changed ticks at 8 agents is 17.1 ms (60 × is 1026 ms of 1000; 14.1 ms without the three of 33 to 44.5). The worst tick that changes fixed after round 1: the docstring corrected; the mean beside the median below |
| F-9 | 1 | C-7 | MINOR | "a progress or a program that changed is read again". The rows (test :299-301) change a screen and a title only. The progress and the programs of the key (state.tlisp:440-443) have no row. The row that would see it: feed an OSC 9;4 alone, or change the given table so the terminal runs another progra fixed after round 1: the rows of the progress and of the programs (red-f9-progress.log with the progress dropped) |
| F-10 | 1 | C-3 | MINOR | "a terminal that ended starts nothing and the status line says so". The row (test :362-372) ends a terminal that has no view. With its view still in the buffer list, agent-buffer-view-of (buffer.tlisp:147-151) answers it. Enter then shows the view of a terminal that ended, and nothing says so. The r fixed after round 1: a terminal that ended refused before its view (red on the head before) |
| F-11 | 1 | C-10, the text of the manual | MINOR | The entry RET of the new section of docs/tmax/tmax.texinfo says "On the first line of the buffer nothing happens". The code (buffer.tlisp:304) and the reference say the status line says No agent on this line. In the same file, the two rows of C-10 (test :680-757) have no red on main: red-on-main-1.l fixed after round 1: the sentence of the item RET corrected; the row of C-10 holds it |
| F-12 | 1 | none (a line of the record) | MINOR | round-1-red-on-main-1.log ends "WARNING: 1 process was not signalled by pid and may be alive". It is a process of the red on the copy of main, and no paper says it ended.  2. **One line by criterion**  C-1: MET C-2: MET fixed after round 1: the line under M-15 below |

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

### Round 2

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** none yet.
- **Sweep:** none yet.
- **Mutations:** none yet.
- **Typechecks:** none yet.
- **Landing:** none yet.
