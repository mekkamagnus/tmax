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
| F-1 | 1 | C-5; C-1 | MINOR | The message on a NARROWED list changed and nothing named it: on main `total-count` was 0 for this table, so the message fell back to the row under the cursor of the rows shown (`1/3` for `t`); at the head it reads `4/8`. The record M-4 says the list narrowed "as on main": the message did not | fixed after round 1 (C-1 says what the message says and why it reads otherwise; the row of the narrowing asserts `4/8` and `8/8`; M-4 corrected in the section of round 1) |
| F-2 | 1 | C-3; C-6 | MINOR | The door forced the selection to no row at EVERY refresh: `M-A` (the cycle of the annotations) changes nothing in the input, yet on a whole list it took the cursor off the row it was on. And the text of C-6 (a) read plainly contradicted C-3 and C-4 (the code held C-3) | fixed after round 1 (the cursor is put on no row where the input changes: the opening and each new input, `minibuffer-selection-at-input`; a refresh leaves it; C-6 says when, the keys table names `Left`, `Right` and `M-A`; a row pins the three keys) |
| F-3 | 1 | C-6; C-8 | MINOR | An unstated condition of a shared door: a table opened with `require-match` t got no row under the cursor on a whole list, a state the clamp never gives such a prompt (Enter then did nothing until an arrow) | fixed after round 1 (the door is for a prompt that allows input, in the code: at the opening and at each new input; said in the comment of the door and in C-6; a row opens the table of the test with `require-match` t) |
| F-4 | 1 | C-7 | MINOR | `terminal-height-get` was read as "the size of the one terminal of the editor, the last size it was told", so that frames of different sizes cut each other's room (read in the code, not measured) | said at the bar (not in the code as read: for a key of a frame the terminal of the editor stands in for the terminal of THAT frame, `src/server/frame-terminal.ts`, pinned by `test/unit/frame-terminal-size.test.ts` for `terminal-height-get` with two clients). What holds: the view of a prompt is one for the daemon, so a SECOND frame of another size sees the list cut to the room of the frame whose key was handled last — a point under "Out of this piece" of the spec, to file |
| F-5 | 1 | none (the evidence) | MINOR | The summary of the evidence printed no line of `typecheck-round-1.log` (the log of the whole typecheck ends `typecheck exit 0`: one word fewer than the reader of the summary took) | fixed after round 1 (`GRADE/900/summarize.ts` reads the line of the whole typecheck too; untracked, the kit of the tab) |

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

- **M-2 — the rows and the playbook are SEEN red on the source of main `ce3bf118`** (C-12; 2026-12-25 at 04:25;
  `GRADE/900/red-on-main.ts ce3bf118… m2`, its log `GRADE/900/logs/red-on-main-m2.log` and its report
  `red-on-main-m2.junit.xml`: the two modules, the manual and its `.info` of main swapped in by `git show`, the
  runs made, the four files of the head put back by `git show HEAD:…` in a `finally`; the tree clean after). The
  file of the piece: 20 of its 23 rows red. The 3 green are the GUARDS of what the piece keeps, and their titles
  say it: "a NARROWED list keeps its cursor on its first row after the input changes", "a prompt opened with a
  filter standing starts with that string as its input …", "a table that answers neither key opens its prompt as
  before …". The file of the filter: 29 pass, 2 red — its row of the candidates rewritten by this piece and its
  row of the manual (the sentence of Enter). The playbook: red at its first read of the screen ("expected every
  tag under the prompt before a key"). A first run (`m1`) swapped the two modules alone: the row of the manual
  was green there because it reads the manual from the tree; the second run swaps the manual too.
- **M-3 — the census at the head `0d0901a6`** (04:27): the module of the datatable holds 114 `defun` and 21
  `defvar` (the piece adds none); the module of the minibuffer holds 30 `defun` (29 and `minibuffer-room`, not
  exported) and 4 `defvar`; four keys of the metadata of a table are read by the minibuffer (`category`,
  `preview`, `list-from-start` once at the opening, `whole-list` at each refresh); one table answers the two keys
  (`markdown-datatable-filter-table`); `.chore44-baseline/markdown-fns.txt` holds 282 lines; the module enters
  M-x with eight commands. The piece is four commits past main; it touches, beside the spec and the record, seven
  files: the two modules, the manual and its `.info`, the file of rows of the piece (687 lines, 23 rows), the
  playbook (188 lines) and the file of the filter (two of its rows). Nothing of `src/` that is TypeScript.
- **M-4 — the prompt on the head, on a COPY of the file of the user** (04:26; the script of M-1 run on
  `0d0901a6`; `GRADE/900/logs/e2e-measure-on-the-head.log`; the copy: 10,963 bytes, modified
  2026-12-24T19:27:04Z before and after, untouched). `/` pressed, no key yet: the line `Match: ` on the row 23 of
  a screen of 30 rows with `5/5` at its right end; FIVE rows under it (24 to 28): `todo`, `next`, `doing`,
  `completed`, `cancelled` (the tasks of the file carry no scope tag); the status line on the row 29. The session:
  the input `""`, the selection `-1`, 5 candidates. `Enter` on the empty input: the prompt closes and no filter
  stands. The first character typed (`t`): the list narrowed to `todo`, `next`, `completed` as on main.
- **M-5 — green at the head before round 1** (04:1x to 04:27; the logs under `GRADE/900/logs/`): the file of the
  piece 23 pass (`probe-7.log`); the file of the filter 31 pass and the file of piece 1 49 pass (`probe-6.log`);
  the ten files of the completion green beside the file of the filter (`probe-1.log`, the modules changed and
  the rows of the filter not yet rewritten: its two red were the row of the candidates, which this piece
  rewrites, and the row that reads the docstring of the command `markdown-datatable-filter-ask` — the docstring
  written for the piece was too long and `(interactive)` fell past its 600 characters; the docstring was
  shortened and that row is untouched); the thirteen
  inventories and the files that read every docstring and the manual green (`probe-inventories-1.log`); the
  three playbooks of the datatable green (`playbook-3`, `playbook-852`, `playbook-851`); the three typechecks
  exit 0 (`typecheck-*-round-1.log`).

The census searches of the spec were run on main `ce3bf118` (2026-12-25, 03:4x): the module of the
datatable holds 114 `defun` and 21 `defvar`; the module of the minibuffer holds 29 `defun` and 4
`defvar`; two keys of the metadata of a table are read by the minibuffer (`category`, `preview`);
`.chore44-baseline/markdown-fns.txt` holds 282 lines. The grader of the rounds is glm-5.4[1m]
(`GRADE/900/verifier-glm.sh`), the one the pieces of the datatable take; the order of this piece
names no grader.

## Round 1 — 2026-12-25

- **Head:** `726b18d0`, `docs(specs): SPEC-900 — Q-7 under Open: / pressed while a filter stands keeps the string of
  the filter as the input and shows the list narrowed to it (as SPEC-852 lands it)`. The logs of the evidence were
  made on `5b3eccc4`: the commit between touches the spec alone. **Grader:** glm-5.4[1m] (`GRADE/900/round.sh grade`,
  `verifier-glm.sh`; 04:32:15 to 04:35:31; its answer `GRADE/900/round-1/grade.md`).
- **Verdict:** C-1 to C-11 MET (C-3, C-5, C-6 and C-7 each with a MINOR finding; C-8 MET, its part of the record
  DEFERRED); C-12, C-13 DEFERRED. Findings 1 to 5, all MINOR (F-1 to F-5 of the table). `GRADE: 9/10`. The bar is 9
  and the loop stops at the first 9.
- **Coach:** none (a 9 at the first round: the coach runs in every round below the bar). The fixes were made by
  CLASS, as a coach would have asked: the class is named in each row of the table.
- **Classes:** a change in what a person sees that the spec did not name (F-1); a refresh that changes nothing in
  the input taken for a new input, and beside it a sentence of the spec that contradicted two others (F-2); an
  unstated condition of a shared door (F-3); a limit read for a defect (F-4); a reader that skips a line (F-5).
- **Fix:** F-2 and F-3 in the module of the minibuffer — the cursor is put on no row where the input CHANGES
  (`minibuffer-selection-at-input`, called at the opening in `completing-read` and in `minibuffer-set-input`), never
  by a refresh; and only for a prompt that allows input; `minibuffer-refresh` gives the room alone. Two rows were
  added (a refresh that changes nothing in the input keeps the cursor: `M-A` three times, `Left`, `Right`; a prompt
  that requires a match through the door keeps a row) and the row of the narrowing asserts the message: commit
  `2b88bb88`, `fix-door: the fix of round 1 of SPEC-900 — the cursor is put on no row where the input CHANGES …`.
  The two new rows were SEEN red on the module of the head of the round (`GRADE/900/logs/red-on-main-round-1-fix.log`
  and its report: 23 green of 25 on `726b18d0`; green at the head after: `round-1-fix.log`, 25 pass, with the file of
  the filter and six files of the completion). F-1, F-2 (its text), F-3 and F-4 in the spec: commit `7304c913`,
  `docs(specs): SPEC-900 — after round 1 (five MINOR) …`. F-5 in the kit. Nothing of TypeScript was added.
- **M-4 corrected** (F-1): the sentence "the first character typed (`t`): the list narrowed to `todo`, `next`,
  `completed` as on main" holds for the list and not for the message on the prompt line: on main it read `1/3`, at
  the head it reads `4/8`. Why: the message of a prompt says how many candidates match of the whole count taken at
  the opening, and falls back to the row under the cursor of the rows shown when the whole count is 0 — as it was
  for this table on main, which offered nothing for the empty input.
- **Tokens (bytes / 4):** prompt 50,567 bytes (12,642; of it spec 5,087, summary 2,783, measured 2,543), verdict
  4,559 bytes (1,140, read from `grade.md`), coach 0.

## After round 1 — the chain of the end on `6624d57a`, and the move of main (2026-12-25, 05:24 to 08:21)

Every number of this section is read from its log by `GRADE/900/evidence-numbers.ts` (the tab copies its output
here). The runs are under the lock of the machine, each by its own take (`GRADE/900/landing/`).

- **The baseline of main `ce3bf118`** (`b1`): 10,379 rows across 517 files, 10,336 pass, 32 fail, 10 skip, in
  2,577 seconds (42 min 57 s), under the limit of three hours. The first launcher of the tab asked for exit 0 and
  wrote no baseline (the suite of main exits 1: it has failures); the baseline was written by hand from the log of
  the take with `bun scripts/main-baseline.ts make --from-log` (`b1-suite.log`, cut from `b1-take.log` from its
  line of the head): `tmax-lead-captures/baselines/ce3bf118….json`, `from: log`. The bound of 40 minutes that
  `make` gives its own suite would have ended this one.
- **The mutation walk `w1`** (`GRADE/900/logs/mutations-w1/`): 20 mutants, 20 killed, 0 survived; the control
  green, each file of rows alone (the file of the piece 25 pass, the file of the filter 31 pass). 8 min 12 s.
- **The full unit suite `e1`**: 10,404 rows across 518 files (the 10,379 of main and the 25 of the piece), 10,370
  pass, 23 fail, 10 skip, in 2,050 seconds (34 min 11 s); ended by itself.
- **The compare by name** (`e1-compare.log`, against the baseline of `ce3bf118`): 20 AS ON MAIN, 3 NEW, 12 GONE.
  **The 3 NEW names** are rows of a real client with budgets of time, in two files the piece does not touch (the
  piece changes the module of the minibuffer and the table of the filter): `#301 the real TUI client across a
  socket outage > a daemon that refuses the re-attach with a protocol mismatch is PERMANENT at once …`
  (`test/unit/reconnect-tui.test.ts`) and two rows `tab-g$` and `tab-g$-cut` of `#497 — the real client: the keys
  of a row …` (`test/unit/hscroll-497-client.test.ts`). Each file ran ALONE on the branch and on the tree of main
  (`logs/e2-new-alone-branch.log`, `logs/e2-new-alone-main.log`): 19 pass and 24 pass on both trees. The two names
  of #497 stand red in seven earlier baselines of main (read by a search of the folder of the baselines); the name
  of #301 in none. They are red only when their file runs in the whole suite. **The 12 GONE** names are red on main
  and not on the branch.
- **The three typechecks**: `typecheck:src` exit 0, `typecheck:test` exit 0, `typecheck` exit 0 (`e1-typecheck-*.log`:
  the command alone, no line of an error).
- **The sweep `s1`** (the sweep once, `bun run test:tmax-use`, 393 s): 68 passed, 1 failed. The one failure is the
  known playbook `tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml`, at its step "when run inside the tmax repo
  the github remote resolves" — red on main alone too (the records of #851 and #852 name it). The playbook of this
  piece passed in it. **The sweep did not run in `e1`**: the launcher of the tab kept it inside the block of the
  walk, and the kind `end` ran the suite, the typechecks and the compare alone; the launcher was rewritten and the
  sweep ran under its own take. The sweep leaves two files in the working folder of the repository when it runs
  from it, `test-markdown-full.tex` and `daily/<the date>.md` (both made by `tmax-use/playbooks/markdown.yaml`),
  removed here by their exact names; to file.
- **Main moved under the piece**: `origin/main` was `ce3bf118` at 07:38 and is `2dbfee8d` at 08:21 (the landing of
  #860, the edit of the tags; its head committed at 07:42:28 +0800). The delta of main and the piece share four
  files: `src/tlisp/core/commands/markdown/datatable.tlisp` (a file of code), `docs/tmax/tmax.texinfo`,
  `docs/tmax/tmax.info` and `test/unit/markdown-datatable-852.test.ts`. Read without touching the branch
  (`git merge-tree --write-tree origin/main HEAD`): the three sources merge by themselves and
  `docs/tmax/tmax.info` conflicts (a built file: it is built again from the merged sources). By the order of the
  tab a delta that shares a file of code with the piece is the lead's: `TAGS900: WAITING FOR THE LEAD` was posted
  at 08:2x. **The piece is NOT landed; its chain of the end stands on `6624d57a`, which is not on main's head.**

## After the wait for the lead — the rebase on `2dbfee8d` and the wiring of `t` (2026-12-25, 08:25 to 08:50)

The lead answered the `WAITING FOR THE LEAD` of the tab at 08:29 (TAGS900-ORDER.md, the block of 08:29): way (a),
the chain sized to what changed — the user's decision of 03:09 ("Same list for t"), the table of `t` wired through
the door in this piece; the walk once (with mutants of the wiring), the suite once, the sweep once, the
typechecks; the compare by name on the baseline of `ce3bf118` and the names red in the suite of the landing of
#860, and NO new baseline.

- **The rebase** (08:25): `git rebase origin/main` on `2dbfee8d`; the twelve commits of the piece replayed
  (`693f77bc … 361b36cc`): each has a new sha after the rebase — the shas named in the sections above are those
  before it; on the rebased branch the record commit before the wiring is `5511644d`, the wiring `93048372`, its
  spec `c6a60d73`, this record `57333ee0` (each renamed again by the second rebase, below). One conflict,
  `docs/tmax/tmax.info` (a built file): taken from main, then built again from the merged `tmax.texinfo`; a
  build of the final sources in a private folder is byte for byte the committed `.info` (`cmp`). The three
  sources merged by themselves. The old shas named in the sections above are those before the rebase.
- **The wiring of `t`** (commit `93048372`, `feat: the table of t goes through the door of the list from the
  start (SPEC-900, C-8) …`; the spec: `c6a60d73`): `markdown-datatable-tags-whole-p` (the list is whole while
  the last word is a whole tag the view knows, or is empty after a blank or a hash; an input that is empty
  offers none, as SPEC-860 lands it); on the whole list every tag is offered with no part matched and the value
  ADDS the tag as the next word; the metadata of the table answers `list-from-start` and `whole-list`. Six rows
  in the describe of `t` (the table; the opening with every tag and no row, Enter writing nothing; Tab adding a
  tag and Enter writing it; a word typed narrowing and Tab replacing; the blank; the room); the playbook reads
  the list of `t`; the section of the manual says it, and the `.info` is built. `.chore44-baseline/markdown-fns.txt`
  holds the one new name. The rows of #860 and #852 are untouched by the wiring: 51 pass and 31 pass
  (`logs/rebased-4.log`), and its playbook passes (`e2e-rebased-playbook-860.log`).
- **The rows of the wiring are SEEN red** on the module of the rebased head before it (`5511644d`;
  `GRADE/900/logs/red-on-main-wiring.log` and its report: 24 green of 31; the six rows of `t` and the row of the
  manual red). At the head after: 31 pass, with eleven files of the datatable and the inventories green
  (`logs/rebased-4.log`: 12 of 12).
- **A slip of the tab in the playbook, found by its own run**: a splice of the block of `t` without its newline
  commented the press of `q` out of the last step; the step failed, the state of the editor was probed variant
  by variant (`q` closes the view after every way of leaving a prompt), and the line was written again by hand.
  The probe file is removed.
- **The mutants**: 26 at the rebased head (the 20 of the head of round 1 and W1 to W6 of the wiring: the list
  never whole on a whole tag; Tab replacing instead of adding; the table of `t` not opening the door; whole for
  every input; whole for an input that is empty; the whole list of a whole tag matched by the flex matcher);
  three mutants of the filter take a longer text, for the wiring copied theirs into the table of the tags.

## The chain of the end on the rebased heads (2026-12-25, 09:35 to 10:53)

- **The walk `w2` on `57333ee0`** (09:35 to 09:37 under the lock; 12 min 59 s): 26 mutants, 26 killed, 0
  survived; the control green, each file of rows alone (the file of the piece 31 pass, the file of the filter 31
  pass). The six mutants of the wiring are each killed by the rows of `t`.
- **The sweep of `e2`**: 69 passed, 1 failed in 431 s — the known playbook, at its known step.
- **The suite of `e2`**: 10,461 rows across 519 files, 10,422 pass, 28 fail, 10 skip, in 2,620 seconds
  (43 min 41 s); ended by itself.
- **The three typechecks of `e2`**: `typecheck:src`, `typecheck:test` and `typecheck` exit 0.
- **The 28 red names, read by the two lists the lead named** (`GRADE/900/compare-names.ts` on `e2-suite.log`:
  the baseline of main `ce3bf118`, and the 31 names red in the suite of the landing of #860, copied read-only
  from its papers): 24 are in the baseline; none is in the list of #860 alone; **4 are in NEITHER**, and each of
  their two files ran ALONE on the branch and on the tree of main `2dbfee8d` (the clone of main stood at that sha;
  `logs/e2-neither-alone-branch.log`, `logs/e2-neither-alone-main.log`): `test/unit/hscroll-497-client.test.ts`
  24 pass on both trees (its three names: `tab-zs`, `tab-rows`, `tab-ts4-gM` — rows of a real client with
  budgets of time); `test/unit/run-bounded.test.ts` 35 pass and ONE row red on BOTH trees
  ("endTreeOfPid signals neither a group nor a pid of a leader whose pid reads as another's …"): as on main,
  alone. **No name is new by this measure.** The compare of the tool against the baseline alone said 24 as on
  main, 4 new, 8 gone (`e2-compare.log`).
- **Main moved a SECOND time** while `e2` ran: `origin/main` was `2dbfee8d` at 08:25 and is `c9dde429` at
  10:30 (the landing of the default switch of the engine, SPEC-885). Its delta shares NO file with the piece —
  `git diff --name-only 2dbfee8d origin/main` against `git diff --name-only origin/main HEAD` answers nothing:
  it touches `adws/`, the wrapper of the unit suite (`scripts/run-unit-tests.ts`), `package.json`,
  `CLAUDE.md`, eleven lines of `docs/learnings.md` and three test files of its own. By the order of the tab
  that is the tab's, without asking: the piece was rebased a second time (fifteen commits replayed, no conflict;
  the head `ea4cf00d`), and the LIGHTER SET stood in place of a third whole chain.
- **The lighter set on `ea4cf00d`** (10:35 to 10:53; the logs `round-L-*`, `e2e-round-L-*`,
  `typecheck-*-round-L.log`): 39 files ALONE through the runner, all green — the file of the piece (31 pass); the
  four files of the datatable kept (#852 31, #851 49, #826 55, #840 52); the ten files of the completion; the
  eleven inventories and readers of docstrings and the manual; the three test files the delta touched
  (`adw-default-switch` 29, `adw-process-supervisor` 10, `adw-verify` 10), the file of #860 (51 pass) and
  the nine files that read the documents the delta changed. The four playbooks of the datatable (#900, #852,
  #851, #860) pass. The three typechecks exit 0. **The sweep `s2`** (under the lock, 10:46 to 10:53, 429 s):
  69 passed, 1 failed — the known playbook at its known step. **The rows of the piece on the tree of the new
  main `c9dde429`** (`logs/red-on-main-new-main.log`): 27 red of 31; the 4 green keep what main does with or
  without the door: the three guards of M-2 and the row of a prompt that requires a match, which always has a
  row under the cursor.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. Every number is read from its log by
`GRADE/900/evidence-numbers.ts` and `GRADE/900/evidence-numbers-2.ts`; the tab copied their output.

- **Full unit suite:** on `57333ee0` (the rebased head with the wiring of `t`, its base `2dbfee8d`): 10,461
  rows, 10,422 pass, 28 fail, 10 skip. The 28 names: 24 in the baseline of main `ce3bf118`; 4 in neither of the
  two lists, each file run alone on the branch and on the tree of main — three names green alone on both trees,
  one red alone on both trees (as on main). **No new baseline was measured** (the lead, 08:29). On `ea4cf00d`
  (the head that lands, less the spec and this record; its base `c9dde429`): `none` — the lighter set of 39
  files alone, the typechecks and the sweep, by the order of the tab, for a delta of main that shares no file
  with the piece. Logs: `GRADE/900/landing/e2-suite.log`, `e2-compare.log`, `GRADE/900/logs/round-L-*.log`.
- **Sweep:** `e2` 69 passed, 1 failed; `s2` 69 passed, 1 failed: the known playbook
  `tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml` at its step "when run inside the tmax repo the github
  remote resolves" (red on main alone too: the records of #851, #852 and #860 name it). The playbook of this
  piece passed in each. Logs: `GRADE/900/landing/e2-sweep.log`, `s2-sweep.log`.
- **Mutations:** 26 of 26 killed on `57333ee0` (`w2`); 20 of 20 on the head of round 1 (`w1`). Logs:
  `GRADE/900/logs/mutations-w2/`, `mutations-w1/`.
- **Typechecks:** src, test, whole: exit 0 on `57333ee0` (`e2`) and on `ea4cf00d` (the lighter set).
- **The rows seen red** (C-12): 20 of 23 on main `ce3bf118` (M-2); the two rows of the fix of round 1 on the
  module of the head of the round (2 of 25); the seven of the wiring on the rebased head before it (7 of 31); the
  file of the piece on the tree of the new main `c9dde429` (27 of 31). Each time the green are guards of what
  main does, named in the section that says the count.
- **`t` through the door** (C-8): built in this piece at the rebase, by the word of the lead of 08:29; its six
  rows, its mutants W1 to W6 and its step in the playbook are in the logs above.
- **Landing:** the push of `issue-900:main` without force on 2026-12-25; grade 9 at round 1. The comment on
  the issue closes it and names the head of main.
