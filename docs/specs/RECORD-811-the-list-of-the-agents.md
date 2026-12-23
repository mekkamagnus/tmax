# RECORD-811 — the record of the run of the list of the agents on `SPC x a` (#811, piece 2)

The history of the rounds of `SPEC-811-the-list-of-the-agents.md`. A section is added after each round, and a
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

Every measure was made on main `a08440b0` (the branch `issue-811-c` at its start), by a probe of the kit
(`GRADE/811c/probe-census.test.ts`, `probe-prompt.test.ts`), through `one-here.ts` and `one.ts`; a number below is
read from the log named beside it. The clock is local.

- **M-1 — the census of the key, in the editor of the process** (2026-12-23 at 12:34; `logs/census-4.log`):
  `(key-binding-resolve "SPC x a")` → `nil`. The keys bound under `SPC x` (`(key-bindings)`): nine — `n`
  (next-buffer), `p` (previous-buffer), `z` (bury-buffer), `r` (rename-buffer-interactive), `f` (find-file),
  `s` (quick-save), `b` (switch-buffer), `u` (undo), `C-c` (editor-quit). The popup of which-key after `SPC`
  ("SPC — leader") holds 14 rows; after `SPC x` ("SPC x — leader") the nine keys above and no `a`.
- **M-2 — the same through the REAL client** (the same run; the daemon of the process on a private socket, the
  client in a pseudo-terminal of 120 × 30): after the space bar the popup is on the screen; after `x` it lists
  the nine commands; the rows whose key is `a`: none. The three keys with no binding, at three cuts — `SPC`, `x`,
  `a` (40 ms between two), `SPC x` then `a`, and `SPC x a` in one write — open no list, and the mode line then
  reads `--INSERT--` at `L1 C2`: the third key ran as `a` alone (append). The first draft of the probe wrote the
  four letters `SPC` to the client: they were typed as text (`logs/census-3.log`).
- **M-3 — the stack under a prompt** (2026-12-23 at 12:38; `logs/probe-prompt-4.log`): with the prompt of
  `SPC x b` open, `(buffer-switch-silent "*Messages*")` leaves the prompt open (the mode `mx`); the key `e` goes
  to the prompt (its input `e`); after `C-g` the buffer shown is `*Messages*`: the stack returns to no buffer, and
  the place of return of a list with a preview is the line, the column and the top alone
  (`src/tlisp/core/completion/minibuffer.tlisp:154`). After `shell-start` the view is `*terminal*`; a terminal
  of the primitive `shell` alone has no view (`(terminal-view-name id)` → `nil`).
- **M-4 — the cost of one call** (the same run; the lock of the machine held by "ADW: the unit suite of e78d84f6",
  the load about 29): `(agent-of-terminal)` 183 ms with no terminal, 197, 252 and 220 ms with one, two and three;
  `(terminal-facts)` 183, 163 and 355 ms. The read is `Bun.spawnSync` (`src/editor/api/agent-ops.ts:36`): the
  editor WAITS for it. Alone, the record of piece 1b holds 115.4 ms and 140 to 170 ms.
- **M-5 — the contract of piece 1b**: an agent is a hashmap with the keys `id`, `agent`, `status`, `label`,
  `folder`, `alive`, `title`; the facts hold `output-ago`, the engine drops it.
- **M-6 — the tables that name a preview** (`rg -n '"preview" "' src/tlisp`): two on main — the pick-list of #690
  (`buffers.tlisp:404`) and the `g O` of a Markdown buffer (`markdown/navigation.tlisp:264`), the same preview.
- **Correction of M-4** (2026-12-23, 13:20): its numbers are those of `logs/probe-prompt-3.log`, not of the run M-3
  names (`probe-prompt-4.log`). The second run gives `(agent-of-terminal)` 377, 481, 274 and 240 ms with zero, one,
  two and three terminals, and `(terminal-facts)` 384, 275 and 268 ms. So, in two runs under the suite of another
  tab: `(agent-of-terminal)` 183 to 481 ms, `(terminal-facts)` 163 to 384 ms. The spec (Q-2) said "240 to 481 ms":
  the range is wider.
- **M-7 — three keys in ONE write through the real client** (2026-12-23 at 13:03, on the branch with the binding;
  `logs/cuts-2.log`): ` x b` (a binding of main) and ` x a` written as three bytes in one write to the terminal of
  the client run as three keys of their own — no prompt after ` x b`, the mode line `--INSERT--` at `L1 C2` after
  ` x a` (the key `a` alone: append). The same two keys with a pause between two writes open their prompt. Before
  each key of a request the server puts the frame back (`src/server/rpc/handlers/editing.ts:364`): the prefix of
  the key before is lost when the next request is already there.
- **M-8 — a prompt opened over another** (`logs/over-5.log` on the branch; `logs/over-on-main-1.log` on a
  disposable copy of main `a08440b0`): a prompt opened over another one, by any path, leaves the editor in the mode
  `mx` with no prompt when it is closed by `C-g` or by `(minibuffer-cancel)`: its mode of return is the mode at its
  opening, which was `mx` (`"return-mode" (editor-mode)`, `minibuffer.tlisp`). The same on main and on the branch.
- **M-9 — a title set by a feed is an output** (`logs/step1b.log`, the row of the narrowing; `logs/sort-4.log`):
  `feed` on a terminal sets the time of its last output; two feeds in one millisecond leave two terminals with the
  same time, and the order of the list is then the order of the terminals.

## The build (2026-12-23, 12:50 to 13:16)

- **Red first, on main `a08440b0`** (`logs/red-2.log`): 14 rows red by name. Twelve by `Module 'editor/agents/list'
  not found`. The row C-1 of the real client at the popup after `SPC x`: no row `a : agent-list`. The row of C-4,
  C-5 and C-6 through the real client: `timed out waiting for the list`. (`logs/red-1.log` is the first run: its two
  rows of the real client were red by the module too — the `require-module` stood at the top level of the file.)
- **In two steps, to see the red of the stack alone.** The module, the engine (`output-ago`) and the shell
  (`terminal-view-preview`) changed, the stack not yet (`logs/step1b.log`): the two rows of C-5 red by their own
  reason — after `C-g` the buffer shown stayed the view (`*terminal*<7>`) or `*Messages*`. With the stack changed:
  14 rows green (`logs/step4.log`, 24.3 s under the lock of another tab).
- **One fault of the piece, seen by a row.** The sort was asked on the ROWS, which hold no time: every comparison
  said no, and the list kept the order of the terminals (`logs/step1b.log`, the row of the narrowing: the order
  received was the order of the opening; `logs/sort-4.log`: every sort outside the module gave b, a, c; the table
  of the module answered a, b, c). The sort is asked on the agents now. The row of the order as first written saw
  nothing: its terminals wrote in the order in which they were opened, and the list was right by chance. It makes
  the terminal opened SECOND write last now, and reads the facts before the list.
- **Faults of the rows, each read in its log:** a folder the rows name was never made (`one`: `logs/step1.log`);
  an agent no manifest knew (`tm-agent` before the manifest of the test was set); a history `nil`, which
  `completing-read` refuses (the hash of the histories is read by name); the row of the narrowing guessed an order
  (M-9); the line of the command in the view is longer than the 120 cells of the screen and wraps on two rows
  (`logs/step3.log`); and two rows pressed `C-g` after a prompt opened over another (M-8): they read the buffer
  and stop there now.
- **The cost of an opening, with the table of processes given by the test** (so the read of `ps` is not in it):
  48 and 40 ms with two agents (`logs/step4.log`), under the lock of another tab. The eight keys typed in the
  prompt and 1.5 s open: one read of the table, the one of the opening.

## Round 1 — not yet run

## Evidence

Written once, at the end.
