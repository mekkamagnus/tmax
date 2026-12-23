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

## Round 1 — not yet run

## Evidence

Written once, at the end.
