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
| — | — | — | — | No round yet. | — |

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
  **The question this leaves**: the interval of the tick is the shortest whose WORST tick stays under the budget,
  and the worst is carried by outliers the load of the machine brings (a take of the lock does not take them away:
  the load was 5.4 to 7.1). At the median the tick is 10 to 14 ms at every count and 1000 ms holds the budget ten
  times over; at the max, 8 agents, no interval holds it but one long enough to be useless. The spec says what the
  criterion is read as; the interval stays 1000 ms.
- **The cost of a tick outside the lock is no number of the record**: `rows-14.log` prints, with 1, 2, 4 and 8
  agents (median / max ms): 1: 16.1 / 17.2; 2: 2.5 / 12.3; 4: 3.8 / 21.1; 8: 9.3 / 24.2. C-9 is measured under the lock.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** none yet.
- **Sweep:** none yet.
- **Mutations:** none yet.
- **Typechecks:** none yet.
- **Landing:** none yet.
