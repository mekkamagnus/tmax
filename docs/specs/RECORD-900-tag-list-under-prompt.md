# RECORD-900 — the record of the run of the datatable: the list of tags under the prompt of `/` from the start, and the door of the minibuffer that serves it (#900)

The history of the rounds of `SPEC-900-tag-list-under-prompt.md`. A section is added after each round, and
a line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the round
before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| none | | | | no round has run | |

## Measured before round 1

What was measured to write the spec. One line by measure: what was measured, by what command, what
was observed. A sentence that a round finds without a measure is measured in that round: its row
joins this section and names the round. A row is not changed.

- **M-1 — what the prompt of `/` draws on an EMPTY input on main `ce3bf118`, before the spec** (2026-12-25
  at 03:33; `GRADE/900/measures/measure-empty-input.tmax-use.ts`, run by `GRADE/900/e2e.ts` through
  `scripts/run-bounded.ts`; the log `GRADE/900/logs/e2e-measure-empty-input-2.log`). Through the
  client door of the harness of tmax-use: the capture RPC of the daemon (`src/render/capture-frame.ts`),
  which draws a view of the minibuffer by `renderMinibuffer` (`src/frontend/render/minibuffer.ts`), the
  function the client of the terminal shares. On a COPY of the file of the user (read and copied, never
  written: `/Users/mekael/Documents/md-journal/tmax-task.md`, 10,963 bytes, modified
  2026-12-24T19:27:04Z; 41 rows under the default list; every row carries a state tag and no scope
  tag: the tags the view knows are `todo next doing completed cancelled`). Nothing is asserted: the
  screen and the session are printed, one line by fact. The first run of the script
  (`e2e-measure-empty-input.log`) stopped at its third line: the script asked for
  `markdown-datatable-filter-known-tags`, which the module does not export; the second run reads the
  tags through names the module exports. Observed:
  1. `/` pressed, no key yet: ONE line of the minibuffer, `Match: ` on the row 28 of a screen of 30
     rows, `No match` at its right end; NO row of a list under it; the status line on the last row
     (29). The session: the input `""`, the selection `-1`, 0 candidates, the scroll 0, `max-visible`
     10, `allow-input` true. **So no list is drawn on an empty input, neither from the start nor on
     Tab.**
  2. `Tab` on the empty input: nothing changes (`""`, `-1`, 0 candidates).
  3. `Enter` on the empty input: the prompt closes; no filter stands; the 41 rows are drawn; the
     first line is the title of the view.
  4. The first character typed (`t`): the prompt line moves up to the row 25; THREE rows under it
     (26, 27, 28): `todo`, `next`, `completed`; the message `1/3`; the session: the selection `0`
     (the first row is under the cursor as soon as a character is typed).
  5. `Down`: the selection `1` (`next`); `Tab`: the input `next`, one candidate; `Enter`: the first
     line of the view reads `Filter: next (1 of 41 tasks)`.
  6. `/` with a filter standing: the input starts as `next`; one candidate, `next`, under the prompt;
     the cursor on it (the selection `0`).
  7. A blank typed: the input `next `, 0 candidates, `No match`; a hyphen after the blank
     (`next -`): 0 candidates; the mark `|` after the blank (`next |`): 0 candidates. In the three
     cases the selection is `-1`. **So the list goes away each time a new term begins.**
  8. The room, with three rows of candidates, on screens of 14, 24 and 40 rows and 100 columns (and
     one of 60 columns): the line of the prompt stands on the row `height - 5` (9, 19, 35), the rows
     of the list under it, the status line on the last row. The list is drawn UNDER the input line
     in every size.
  9. `vertico-count` is 10. `(terminal-size)` answers 80 by 24 for the frame of the measure (the
     capture was asked for other sizes: a capture draws with the size it is given and does not
     change the size the editor answers).
- **M-1b — read in the code, not measured** (main `ce3bf118`): the three frontends draw the block of
  the minibuffer from the row `height - 1 - (1 + the rows of the list)` — `src/client/tui-client.ts`
  (`const start = height - 1 - minibuffer.lines.length`), `src/render/capture-frame.ts`,
  `src/steep/assam.ts` — and the buffer keeps `max(1, …)` rows above it. With the ten rows of
  `vertico-count` the line of the input is on the row 0 of a screen of 12 rows and is NOT on a screen
  of 11 rows or fewer. The minibuffer is never the last line of a screen: the status line is.
- **M-1c — #860 at the opening of this piece** (read on 2026-12-25 at 03:4x: `gh issue view 860` and
  `git log -3 origin/issue-860`, read only, nothing checked out): OPEN; its head `12124c47` on
  `origin/issue-860`, three commits past `8f3bd427`; its table `markdown-datatable-tags-table`
  answers the category `markdown-datatable-tags` alone, and its candidates offer none for an input
  that is empty ("so that Enter takes the empty answer as typed") and every tag after a blank or a
  hash. Its chain of the end stands in the queue of the lock. The change of #860 touches
  `src/tlisp/core/commands/markdown/datatable.tlisp` (616 lines), the manual and three inventories:
  a rebase of this piece on a main that holds #860 shares files of code with the piece.
- **M-1d — a slip of the tab, before the lock** (03:31): the first start of the baseline of main gave
  the launcher its two arguments in the other order (the name and the sha); the take stood 41 seconds
  in the queue under the label `main-baseline b1`, was read in the queue of `heavy-run status`, and
  was ended by its pid (33003, its start time read first) before it reached the lock. Its two logs
  stay under `GRADE/900/landing/` by the name they took (`ce3bf118…-baseline.log`,
  `ce3bf118…-take.log`). The second start (03:32:14, pid 38748) stands in the queue under the label
  `main-baseline ce3bf118… (TAGS900: the suite of main on the clone, a limit of 3h)`: the baseline is
  run by `GRADE/900/baseline-suite.ts` on the clone of main this tab made
  (`~/.cache/tmax-tabs/work-900-tag-list/main-ce3bf118-git`), with a limit of three hours, and then
  written from its log by `bun scripts/main-baseline.ts make --from-log`.

The census searches of the spec were run on main `ce3bf118` (2026-12-25, 03:4x): the module of the
datatable holds 114 `defun` and 21 `defvar`; the module of the minibuffer holds 29 `defun` and 4
`defvar`; two keys of the metadata of a table are read by the minibuffer (`category`, `preview`);
`.chore44-baseline/markdown-fns.txt` holds 282 lines. The grader of the rounds is glm-5.4[1m]
(`GRADE/900/verifier-glm.sh`), the one the pieces of the datatable take; the order of this piece
names no grader.
