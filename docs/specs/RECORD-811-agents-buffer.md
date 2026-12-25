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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** none yet.
- **Sweep:** none yet.
- **Mutations:** none yet.
- **Typechecks:** none yet.
- **Landing:** none yet.
