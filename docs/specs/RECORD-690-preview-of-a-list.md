# RECORD-690 — the record of the run of the preview of a list: piece 2 (#690)

The history of the rounds of `SPEC-690-preview-of-a-list.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round before, and the table of
findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of their
round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-9 | MAJOR | The measure alone that C-9 names is written nowhere: the record holds no time at 500 headings with and without the preview, no line that says the lock or the load; the only numbers are those the row of piece 1 prints among its 13 rows (`round-1-piece.log:210`, `step5-batch-1.log:75`), the least of three, not a measure alone | fixed after round 1 (M-8) |
| F-2 | 1 | C-9 | MINOR | The window of the row of the keys on the real path begins at the key and not at the first sign of its effect: the client draws five times a second while nothing is pressed (M-5), so a screen drawn between the mark and the effect of the key shows the line of before the key and is refused — a red that is false, never a green that is false (seen twice of three keys in `probe-screens-2.log:16` and `:27`) | fixed after round 1 |

## Measured before round 1

What was measured to write the spec, on main `b09bd781` (the branch `issue-690-p2` starts there; piece 1 is
landed there and there is no preview). The scripts are `GRADE/690p2/` (not committed); their output is in
`GRADE/690p2/logs/`.

- **M-1 — the two ways of a preview on the real path (the issue, point 3).** `GRADE/690p2/probe-preview-1.test.ts`
  through `GRADE/690p2/one.ts`, at 13:16 (`logs/probe-preview-1.log`). The daemon of the process, the terminal client
  in a pseudo-terminal of 100 by 30, a Markdown buffer of 161 lines (the buffer of piece 1 and 150 lines of body), the
  cursor on line 120 (read from 0), column 5, the top of the viewport 80, then `g O`.
  - Scrolling the viewport ALONE does not show a heading that is far from the cursor. With the list open and the top
    set to 10 by a command, the cursor staying on line 120: the screen began at line 98 (`viewport-top-get` said 10).
    The client draws from the top clamped so that the line of the cursor stays in the window
    (`getVisibleViewportTop`, `src/core/viewport.ts`). The top moves the window only while the cursor is inside it:
    set to 100 with the cursor on line 120, the screen began at line 101.
  - Moving the cursor shows its line. The cursor set to line 2 by a command: the screen began at line 3
    (`## Second`), while the top stored stayed 80.
  - Today `C-g` gives nothing back. After `C-g` the editor read `2:0:80`: the cursor where the command put it, and
    the top stored out of date (the screen followed the cursor, not that top). M-3 of RECORD-690 said it in an editor
    of the process; this is the real path.
  - A key draws two to three screens (a screen is one erase of the display in the output of the client since a mark).
    One key of the list (`Down`) made the client draw 3 screens (11,967 bytes of output); one `j` in the normal state
    drew 3; a command that moves the cursor drew 2; a command that sets the top drew 2.
  - So the preview that can work moves the cursor and puts it back, and it must put the TOP back too. "Flicker" is
    measured as the screens a key draws WITH the preview against these numbers, not against zero (C-9).
- **M-2 — the scanner of tags of Markdown, for the one other list (Q-1).** `GRADE/690p2/probe-tags-2.test.ts`, at
  13:30 (`logs/probe-tags-3.log`): the scan line by line, each line the only line of a buffer.
  - A tag is answered again and again. `# Top #top-of-title` answers `[0 7 "top-of-title"]` seven times;
    `see #beta here and #alpha again` answers beta five times and alpha eleven; `one #one and #two end` answers one
    five times and two ten; the document of `markdown-spec-039` answers `important` eighteen times and `review` twelve.
  - The scan THROWS on a line where `#name` follows a character that is not a blank. `word#gamma glued to a word`
    and the document of thirteen lines answer nothing inside a `condition-case`; without one the first probe gave the
    error (`logs/probe-tags-2.log`, 13:30): `EvalError/TypeError: substring start and end must be numbers`.
  - `markdown-tag-list` is right today because it drops the duplicates: on `one #one and #two end` it says
    `Tags: one two`. The place of a tag is the column of the first letter of its name (7 for `#top-of-title`, whose
    `#` is the sixth character of its line, read from 0).
  - The command is bound to no key: no key of the editor holds a command of a tag except `] t` and `[ t`, which go to
    the next and the previous tag.
- **M-2b — a correction of M-2 (the first draft of this record said that one rule gives every count: "a tag is
  answered once for each character before it"; it does not give `two`, ten times, and the sentence is gone).** The
  mechanism, measured: `GRADE/690p2/probe-tags-4.test.ts` at 13:36 (`logs/probe-tags-5.log`), in an editor of the
  process.
  - The string of the check is `\s` (two characters), as the reader makes it from the file: it matches a blank at 0
    and a literal `\s` not.
  - A tag found at `[4, 9]` in `see #beta here`, then a check that SUCCEEDS: the match data is `[0, 1]` — the match
    of the blank took the place of the match of the tag. So the cut of the loop (`substring text (match-end 0)`)
    takes ONE character off the line, not the tag, and the tag is found again.
  - A tag found, then a check that FAILS: the match data is `[nil, nil]`; the cut reads `nil` and throws.
  - The scanner on four lines: `see #beta here` five times; `see #beta here #gamma end` beta five and gamma seven;
    `word#gamma glued` nothing (the throw); `x #a\sy end` three times.
  - A probe that wrote the loop of the scanner again with a trace by iteration (`probe-tags-3.test.ts`) threw on its
    own first line and proved nothing; it was removed by its exact name. `probe-tags-1.test.ts` failed twice on its
    own text before `probe-tags-2.test.ts` gave M-2.
- **M-3 — the census (the table of the spec), read on `b09bd781` at 13:33.** The tables that answer a `metadata`
  action are 24 in 16 files (`rg -c`); the metadata of a table is read in two places, `completion-all-completions`
  (`completion.tlisp:51`) and `completing-read` (`minibuffer.tlisp:101`), each for its `category` alone (both files
  read whole); the searches for `"preview-function"` and `"preview-return"` in `src` and `test` give nothing. `minibuffer-replace-session` has seven callers, in
  `minibuffer.tlisp` and `vertico.tlisp` alone; `minibuffer-close` has two callers, `minibuffer-cancel` and
  `minibuffer-accept`; `minibuffer-cancel` has one caller besides its own defun, the dispatch of `C-g` and `Escape`.
  `completing-read` is called on 7 lines and `read-from-minibuffer` on 16; no line changes in the piece. The items
  of `g O` are at `tmax.texinfo:3280` and `:4453`; the entry `buffer-index-pick` at `tlisp.texinfo:3020`.
  - Read for the place of return: the session of a prompt is carried to the frame of the client and set back into
    the editor at the next key, as JSON (`src/server/server.ts:1215` and `:1242`, `cloneJsonValue`). So the place is
    three numbers in a list in the session, a JSON value, and the rows through the real client prove that it
    survives the trip.
- **M-4 — the red of the rows on the code of today (C-11).** The file `test/unit/preview-of-a-list-690.test.ts`,
  twelve rows, through `GRADE/690p2/one.ts` on `31b02a39` (the branch holds the spec and the record; no file of `src/`
  differs from main `b09bd781`; `logs/red-first-2.log`, 13:42): 10 fail, 2 pass.
  - Red by name: through the real client, "while the selection moves the screen shows the heading" (the wait for the
    first heading on the first row of the window timed out: the screen began at line 98, the cursor on line 120);
    "Enter puts the cursor on the heading picked" (after `Down` the editor read `120:5:80` where the row asks
    `2:0:2`: no preview moved the cursor); "the one other list" (after `M-x markdown-tag-list` the screen held the
    message `Tags: important review` and no list: the wait for `Tag:` timed out). In the editor of the process: "a
    table that declares a preview is asked with the value" (the session names no preview function: `nil`); "the
    opening and each move of the selection put the cursor and the top" (`120:5:80` for `0:0:0`); "`C-g` and `Escape`
    each give the line, the column and the top back" (`120:5:80` for `2:0:2` after `Down`); "a prompt without a
    preview opened over a previewed one" (the same read); "the one other list" (no session: `nil`); "a buffer with no
    tag" (the status line says `Tags: ` and not `No tags found`); "the manual says at its two items `g O`" (the
    items do not say that the buffer shows the heading).
  - Green on that code: two rows that pin what stays. "With the preview one key of the list draws at most four
    screens": without a preview one `Down` drew 3 screens (11,448 bytes; a screen is one `ESC [ 2 J` in the output
    of the client since the mark) — the same number as M-1, counted here by the erase alone. "A prompt WITHOUT a
    preview is as before": its session holds neither key, `Down` moves nothing, and a cursor moved by a command
    stays moved after `C-g`.
  - A first run of the same file (`logs/red-first.log`, 13:40) gave 12 fail, and two of them were not the red of
    the defect: the row of the tags through the real client waited for a word (`intro`) that its buffer does not
    hold, so its setup failed before the command ran; and the row of the prompt without a preview read a key the
    session does not hold as `undefined` where the editor answers `nil`. Both were changed and the file ran again
    under a new name: the red above is the second run.

- **M-5 — the screens the client draws: what "any flicker" (the issue, point 3) can mean, and the change of C-9.**
  On the code of the piece (the previews in), the daemon of the process, the terminal client in a pseudo-terminal,
  the buffer of M-1; `GRADE/690p2/probe-screens-1.test.ts` to `probe-screens-4.test.ts`, 13:49 to 13:53
  (`logs/probe-screens-1.log` to `probe-screens-4.log`).
  - A screen is one erase of the display (`ESC [ 2 J`) in the output of the client since a mark. The first count,
    in a window of 600 ms after one key of the list: 4 screens with the preview, each holding the same text; 4
    without it, for a key of M-x (`probe-screens-1.log`). In windows of 700 ms: 4 or 5, and the FIRST screen of a
    window sometimes held the state BEFORE the key (`probe-screens-2.log`) — the count depends on when the window
    begins, not on the key.
  - The cause, measured: the client redraws while NOTHING is pressed. Three windows of 600 ms in the normal state:
    3 screens each; the same three windows with the list open: 3 each; after `C-g`: 3 each
    (`probe-screens-3.log`). Two windows of 2000 ms: 10 screens each (`probe-screens-4.log`).
  - The mechanism, read in the code: the poll of the client compares the render-state of every 200 ms
    (`src/client/tui-client.ts:417`); `bufferRevision` of that state is `Date.now()` on every response
    (`src/server/serialize.ts:370`; its comment at `:95` says "a per-response counter"), so the comparison always
    says changed and the whole screen is drawn again five times a second. The reading of the state while idle
    shows it: five readings 300 ms apart, five different `bufferRevision` (`probe-screens-4.log`).
  - So a count of the screens in a window after a key measures the idle cadence plus the key: it cannot show the
    flicker of the preview, and a bound on it (4) passes or fails by the alignment of the window. C-9 changed in a
    commit of its own (`47640f69`): after one key, every screen shows the heading under the cursor and no screen
    shows a state in between. Measured for `Down`, `Down` again and `Up`: 5 screens in 800 ms each, every one with
    the new first line (3, 3, 3 then 5, 5, 5 then 3, 3, 3 — read in the log of the row of the piece,
    `round-1-piece.log`).
- **M-6 — the neighbours on the code of the piece, the playbook, the typechecks.** Each file alone through
  `GRADE/690p2/one.ts`, on the head `47640f69` (the manual in; the code not yet committed) — the heads are named by
  each log.
  - `logs/step5-batch-1.log` (13:55): the file of the piece (12 pass), `pick-a-heading-690` (13 pass),
    `markdown-spec-039` (55 pass), `command-docstrings-429` (20 pass, 2 fail: the 1682 refused, the diff named
    `markdown-tag-table`), `tlisp-repl-393` (24 pass, 1 fail: the same refusal). Both inventories green at the 1683
    in `logs/step5-inventories.log` (13:57), with `description-rules-447` (15 pass), `variable-page-425` (32 pass),
    `daemon-call-guard-scripts` (11 pass).
  - `logs/step5-batch-a.log` (13:58): 17 files of the completion stack and the prompts (`minibuffer-*`, `mx-*`,
    `orderless-*`, `vertico-*`, `protected-source-confirm-387` 150 pass, `unwind-protect` 37 pass,
    `buffer-completion`, `file-completion`, `describe-*`, `buffer-index-691` 31 pass): all green.
  - `logs/step5-batch-b.log` (13:58): 16 files (`tlisp-completion-*`, `architecture-boundaries` 7 pass,
    `evaluator-module-boundaries`, `module-system`, `markdown-commands`, `markdown-mx-discoverability`,
    `special-forms-428` and `-real`, `info-reader`, `help-text-424`, `helpgrep`, `which-key-major-prefix-713` 14
    pass, `manual-keys-470`, `manual-mode-keys-470`): all green but `markdown-module-boundaries` (3 fail, below).
  - `logs/step5-batch-c.log` (14:02): 14 files (`dired*` 4, `stagehand*` 9, `fikra-workflows`): all green.
  - `logs/step5-batch-d.log` (14:02): 12 files (the help pages: `help-mode`, `help-scroll-449`, `help-search-451`,
    `help-capture-446`, `help-faces-446`, `help-wrap-449`, `help-page-faces`, `help-page-languages`,
    `help-prefix-cheatsheet`, `help-quit`, `terminal-view-manuals-681`): green but `mode-page-445` (36 pass, 3
    fail, each by its own limit of 5000 ms, the class of the lesson 7 of the tab: red under the load of the chain
    of another tab that held the lock; it runs alone under the lock in the chain of the end).
  - `markdown-module-boundaries` red on three rows, two of them of the piece and fixed before the commit of the
    code: the two helpers of the tags were defuns named `markdown-*` in a feature file without being exported
    (AC11.2: every public `markdown-*` defun is exported); they are renamed `tag-known-p` and `tag-rows-build`
    (they are not commands), and the frozen baseline takes the ONE new public name `markdown-tag-table`
    (`.chore44-baseline/markdown-fns.txt`, the note in its style). After that (`logs/step5-boundaries.log`,
    14:01): 3 pass, 2 fail — the same two rows as on main `b09bd781` by themselves: AC11.1's count frozen at 131
    (the file holds 152 names on main, 153 on the branch) and AC11.2's require of `src`. Under "Out of this piece"
    of the spec since piece 1.
  - The playbook of Markdown through the harness (`GRADE/690p2/playbook.ts`, `logs/playbook-markdown-1.log`,
    14:05, on `47640f69`): 56 tests, 0 failures (its JUnit report) — its three steps of `g O` and its two steps of
    the tags pass unchanged.
  - The typechecks on the tree of `04de83a8` (the code committed): `typecheck:src`, `typecheck:test` and
    `typecheck` exit 0.
- **M-7 — a correction of M-3 (the census), read from the inventories (M-6, batch 1).** The census said ONE name
  enters the callables; the change answers 1683 where the census gave 1681 + 1: the stack finds a TABLE by name,
  so `markdown-tag-table` enters beside `buffer-index-preview`. The spec's census names both since
  (`bd80f3f8`), with the search that gives them.
- **M-8 — the measure alone that C-9 names (round 1, F-1): the opening and each of the two keys, at 500 and at
  10,000 headings, WITH the preview and WITHOUT it, side by side.** `GRADE/690p2/measure-preview.test.ts` run TWICE
  inside ONE take of the lock of the machine (`GRADE/690p2/measure-c9-chain.sh`; the take held the lock from 14:59:28
  to 14:59:42, `landing/c9-1-c9.log`: the holder was this take, the load 15.47 at the start of the head and 14.63 at
  the start of the clone, 13.78 at the end; the queue of other tabs waited behind it and no tab loaded the machine
  during the runs). The logs: `logs/c9-1-head.log` (on `8e213f8d`, the branch, the preview in) and
  `logs/c9-1-main.log` (on a clone of main `b09bd781` at the literal folder
  `/var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/c690p2`, the preview out); medians of 5, the least beside.
  - 500 headings, WITH the preview: the opening 35.1 ms (least 18.2); the key `4` 7.1 ms (least 6.1); the key `9`
    4.6 ms (least 4.5); `C-g` at most 1.0 ms; the cursor and the top back after every `C-g`.
  - 500 headings, WITHOUT the preview (main `b09bd781`): the opening 30.7 ms (least 26.8); the key `4` 7.2 ms
    (least 5.5); the key `9` 4.7 ms (least 3.9).
  - So the preview adds about 4 ms to the opening at 500 and nothing measurable to a key, and the bound of C-9
    holds on both sides (each under 50 ms).
  - 10,000 headings, WITH: the opening 692.2 ms, the keys 144.6 and 64.0 ms. WITHOUT: 704.4 and 115.9/105.2 ms.
    No limit is proposed (as in piece 1, the 10,000 is measured and written, and no row asks for less).
- **M-9 — a correction of the section of round 1 (round 2, its finding 2).** The first line of a log of `one.ts`
  names its start by the UTC clock (`new Date().toISOString()`), and the section of round 1 read it as local: the
  run of `logs/fix-rows-1.log` started at 06:26:10Z, which is 14:26 local, not the 14:24 written there; and the
  numbers of M-8 were read at 06:59:28Z, which is 14:59:28 local, as its line says. The lines of M-8 and of the
  section of round 1 that name 14:59 are right; the 14:24 of the section of round 1 reads as 14:26.
## Round 1 — 2026-12-21

- **Head:** `a4c28678` (the code as `04de83a8`, "feat(completion): #690 piece 2 — the preview of a list: a hook in the completion stack, the headings and the tags show what is under the cursor"; the rows as `78d73a04`). **Grader:** glm-5.4[1m].
- **Verdict:** C-1 to C-8 and C-10 MET; C-9 NOT MET (findings 1 and 2); C-11 and C-12 DEFERRED. `GRADE: 8/10`. The whole answer is `GRADE/690p2/round-1/grade.md` (40 lines; started 14:12:06, ended 14:17:46).
- **Coach:** glm-5.4[1m], two lines by finding and two members (`GRADE/690p2/round-1/COACH.md`, 4 lines; 14:19 to 14:22). Each line was read against the code before the fix; all four confirm.
- **Classes:** two in the piece. (1) A number that a criterion names has no measure alone, written (F-1, MEMBER-1: the script of the measure was written but never run, measured WITH the preview only, headed its lines "M-5" — a name the record gives to the measure of the screens, timed two keys as one, and printed a least where the comparison prints medians). (2) The window of a read on the real path begins at the key and not at the first sign of its effect (F-2, MEMBER-2: the row of Enter slept a fixed 300 ms and then read the place, with no frame waited for).
- **Fix after round 1, by class:**
  1. `GRADE/690p2/measure-preview.test.ts` is the measure of C-9 (its lines are headed "M-8"), one number by key, the median beside the least, every line naming the tree it was read on by its head; `GRADE/690p2/measure-c9-chain.sh` runs it twice INSIDE one take of the lock of the machine: on the head of the branch (the preview in) and on a clone of main `b09bd781` at the literal folder `/var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/c690p2` (the preview out), so the two numbers stand side by side (M-8). The Evidence of C-9 in the spec names M-8.
  2. The reader of the screens is `readScreens`, taken out of the row of the keys: the screens at the head of the window that still show the state before the key are the idle cadence and are left out; what is refused is a screen AFTER the first one of the key whose first line is another. Three rows pin it (the idle head then three of the key reads no state in between; new, old, new reads one in between; a window where the key never shows counts nothing). The row of Enter waits for the frame that shows the second heading on the first row of the window, where it slept a fixed 300 ms.
- **The red of the fix:** the fix changes rows of the real client and adds a row; the file ran whole on the fix (`logs/fix-rows-1.log`, 14:24): 13 pass, 0 fail. What the fix guards was SEEN in the probes (`probe-screens-2.log:16` and `:27`: the first screen of a window held the state before the key, on two keys of three).
- **A trial of the script of the mutation run** (`logs/mutations-trial-control-3/`, 14:13): the copy is made and checked, the control started — and hit its own limit of ten minutes (exit 124 at 607 s) under the load of the baseline of another tab that held the lock. The trial proves the mechanics of the script, not a green control; the control green is the first line of the chain of the end, which runs under the lock of the piece itself.
- **Commits of the fix:** `2d3f58d4`, "test(completion): #690 piece 2 — after round 1: the window of a read on the real path begins at the first sign of the key"; then the commit of the Evidence of C-9 in the spec and the commit of this record.
- **Tokens (bytes / 4):** prompt 10671, spec 3960, summary 1045, measured 3674, verdict 780, coach 1329.

## Round 2 — 2026-12-21

- **Head:** `781f4ab8` (the code as `2d3f58d4`; the papers as `781f4ab8`). **Grader:** glm-5.4[1m] (no change of grader).
- **Verdict:** the two rows carried are closed (F-2 by `readScreens`); C-1 to C-10 MET; C-11 and C-12 DEFERRED; two findings, both MINOR and neither on the code of `src/`. `GRADE: 9/10`. The bar is reached at round 2: the loop stops. The whole answer is `GRADE/690p2/round-2/grade.md` (started 15:02:10, ended 15:08:35).
- **Coach:** none (a round at the bar carries no coach).
- **Classes:** two in the papers. (1) The end of the window of the row of the keys is a fixed 800 ms from the write of the key, where its beginning is read from the first sign of the key: a key handled late under load draws fewer than two screens of the key inside the window and the row goes red for nothing (finding 1). (2) A time read from the first line of a log of `one.ts` is the UTC clock, read as local (finding 2, M-9).
- **Fix after round 2, with no new round:** finding 1: the row waits for the frame whose first line is the line of the key (the limit of 20 s, as the other rows of the real client), then sleeps 400 ms and reads the window from the mark taken before the key; `readScreens` leaves the head out as before. Finding 2: M-9, a new line.
- **Commits of the fix:** the rows, then this record. No file of `src/` changes.
- **Tokens (bytes / 4):** prompt 11619, spec 3957, summary 339, measured 4075, verdict 582, coach 0.

## The chains of the end (not a round: the runs the order asks at 9)

Every number is read from a log under `GRADE/690p2/landing/` or `GRADE/690p2/logs/`.

- **The rebase, before the chain.** Main had moved from `b09bd781` to `709dbb18` (the rewrite of RFC-059: docs
  only, no file of `src/`, of `test/`, of the manual or of `tmax-use/`). `git rebase origin/main` at about 15:12: no
  conflict, twelve commits replayed; the head `050665ea`. **The shas this record named were renamed by the rebase**;
  by subject, the old and the new: "docs(specs): SPEC-690 and RECORD-690 — piece 2 …" `31b02a39` → `dc143c2b`;
  "test(completion): … twelve rows …" `78d73a04` → `c8452c68`; "docs(specs): SPEC-690 — C-9 changes …"
  `47640f69` → `2a17cb0f`; "feat(completion): #690 piece 2 — the preview of a list …" `04de83a8` → `cd3c634e`;
  "docs(specs): SPEC-690 — the census corrected …" `bd80f3f8` → `1286b14b`; "docs(specs): RECORD-690 — M-4 to M-7 …"
  `a4c28678` → `5c83bc94`; "test(completion): … after round 1 …" `2d3f58d4` → `ba76200f`; "docs(specs): SPEC-690 —
  the Evidence of C-9 names M-8 …" `d6c384f0` → `bea49fd7`; the head of round 1 (`8e213f8d`) → `c99d045d`;
  "docs(specs): RECORD-690 — M-8 …" `781f4ab8` → `3421deb4`; "test(completion): … after round 2 …"
  `a719ad44` → `ec466d13`; the head of round 2 (`fded0569`) → `050665ea`. The remote branch `issue-690-p2` is stale
  since (the lead drops it; never force).
- **The chain e1, on `050665ea`** (queued at 15:11:52 behind three takes; the lock held from 16:20:25 to 17:14:53;
  `landing/e1-chain.log`): the mutation run once, the full unit suite once, the sweep once, the typechecks, the two
  files alone, the measure of C-9 again on the head that lands.
  - The mutation run (16:20:25 to 16:43:06, `landing/e1-chain-mutations.log`): **27 mutants, 27 killed** — but its
    CONTROL was red: the four files of rows whole in ONE process gave 89 pass, 26 fail in 349 s, every failure a
    row at its own limit of 5000 ms (`logs/mutations-e1/mutation-control.log`), each of them green ALONE in the
    batches and in `round-1-piece.log`. The control did not run the files in the shape the mutants meet them (a
    mutant runs the one or two files that can see it, one command). The control is REWRITTEN to run each file of
    rows alone and the walk runs WHOLE again as the chain e2 (below): the verdict of the piece is the verdict of
    e2.
  - The full unit suite (16:43:06 to 17:05:26, `landing/e1-chain-suite.log`): 9625 rows across 488 files, 9598
    pass, 10 skip, 1 todo, 16 fail, in 1339.38 s. Compared by name with the baseline of the merge base `b09bd781`
    (made by another tab's take; `landing/e1-compare-b09bd781.log`): **15 AS ON MAIN, 1 NEW, 2 GONE**.
    - NEW, not of the piece: `#426 — the real path … THE PROOF (M10): SPC h f shows the page of help-follow …` — a
      row of the real client; green alone on the branch (`logs/e1-new-alone.log`: 2 pass, 0 fail), the class of the
      lesson "a row that sleeps a fixed time and reads a terminal is red in a full suite and green alone".
    - GONE: `#428 … SPC h f, deftest, Enter …` and `#497 … tab-ts4-zs …`, two rows of the real client red on main
      and green in this suite.
  - The sweep (17:05:26 to 17:12:13, `landing/e1-chain-sweep.log`): 62 passed, 2 failed in 405.90 s —
    `playbooks/eval-27-eval-last-sexp-buffer.yaml` and `playbooks/eval-47-tabs-viewport-misc.yaml`, the two known
    on main (RECORD-690-pick-a-heading says the same two).
  - The typechecks: `typecheck:src` exit 0 (17:12:21), `typecheck:test` exit 0 (17:12:43), `typecheck` exit 0
    (17:13:51). `adws/` is not touched by the piece: the PureScript tests did not run.
  - The two files alone (17:13:51 to 17:14:46, `landing/e1-alone.log`): `mode-page-445` 39 pass, 0 fail;
    `special-forms-428-real` 2 pass, 0 fail — the two that were red under load in the batch d of M-6.
  - The measure of C-9 on the head that lands (17:14:46 to 17:14:53, `logs/e1-c9.log`): at 500 headings the opening
    22.3 ms (median of 5; least 19.2), the keys 18.5 and 5.5 ms; at 10,000, 741.5 ms and 166.3/77.1 ms; the cursor
    and the top back after every C-g. The measure alone remains M-8 (both trees, side by side).
- **The chain e2 — the second walk** (the take queued at 17:18:29 behind the sweep of the engine tab and two takes
  of RFC-054; the walk ran at 17:34 to 17:53 on `35b2b55d`, whose `src/` is that of `050665ea`;
  `landing/e2-walk.log`, `logs/mutations-e2/mutations.log`): the CONTROL GREEN — each file of rows alone,
  the shape of a mutant: the file of the piece 13 pass, 0 fail (24.0 s); `markdown-spec-039` 55 pass, 0 fail;
  `command-docstrings-429` 22 pass; `tlisp-repl-393` 25 pass.
  - **26 mutants killed; T6 SURVIVED** — and T6 had survived in e1 too (its e1 line reads SURVIVED as well; the
    red of e1's control masked it). The rows of the piece never pinned that the list of the tags takes a ROW and
    not free text: Enter on an input that no tag row matches was an answer, and the accept function read a place
    out of it. The same class as the eleventh row of piece 1.
  - **The row that kills T6**, committed as `5ed5733e` ("test(completion): #690 piece 2 — a row for the mutant
    that makes the list of the tags take free text …"): after the narrowing, the input `zz` matches no row; Enter
    leaves the list open with the input as typed (`mx`, the input `revzz`), and `C-g` gives the line, the column
    and the top of the opening back. SEEN red on the mutant and green on the head in ONE trial
    (`logs/mutations-trial-t6-3/`, 17:55, on `5ed5733e`): T6 killed (12 pass, 1 fail), the control green, each
    file alone (the file of the piece 13 pass, 0 fail on the head).
  - **The verdict of the mutations: 27 of 27 killed** — the 26 of e2 on the rows as they were, T6 by the row of
    `5ed5733e`. A first trial of T6 against the UNCOMMITTED row proved nothing (the copy is of HEAD:
    `logs/mutations-trial-t6-2/`); the row was committed and the trial run again.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines.

- **C-11 (red seen first):** MET. M-4: the file of twelve rows on the branch with no `src/` change gave 10 fail,
  2 pass, by name (`logs/red-first-2.log`); the first run's two false reds are said in M-4. After the change the
  file is green (13 rows on the fix of round 1; 13 on the head that lands, with the row for T6 added to the row of
  the tags: `logs/mutations-trial-t6-3/`, the control of the trial).
- **Mutations (C-12):** 27 of 27 killed (the chain e2, 26, on `35b2b55d`; T6 by the row of `5ed5733e`, tried alone:
  `logs/mutations-trial-t6-3/`). The control green, each file of rows alone — the shape of a mutant. Logs:
  `GRADE/690p2/logs/mutations-e2/`, `landing/e1-chain-mutations.log` (the first walk: 27 killed against a control
  red by its own timeouts, four files whole in one process; superseded by e2).
- **Full unit suite (C-12):** 9625 rows across 487 files: 9598 pass, 10 skip, 1 todo, 16 fail, in 1339.38 s under
  the lock (the chain e1, 16:43:06 to 17:05:26, on `050665ea`). Compared by name with the baseline of the merge
  base `b09bd781`: 15 AS ON MAIN, 1 NEW, 2 GONE (`landing/e1-compare-b09bd781.log`). The NEW is a row of the real
  client of #426, green alone on the branch (`logs/e1-new-alone.log`: 2 pass, 0 fail); the GONE are two rows of the
  real client red on main and green here.
- **Sweep (C-12):** 62 passed, 2 failed in 405.90 s (the chain e1, 17:05:26 to 17:12:13): the two known on main,
  `playbooks/eval-27-eval-last-sexp-buffer.yaml` and `playbooks/eval-47-tabs-viewport-misc.yaml`.
  Log: `GRADE/690p2/landing/e1-chain-sweep.log`.
- **Typechecks (C-12):** `typecheck:src` exit 0 (17:12:21), `typecheck:test` exit 0 (17:12:43), `typecheck` exit 0
  (17:13:51), on `050665ea`; and again on the head that lands, just before the push (the line of the landing below).
  The PureScript tests: none, by the rule (the piece does not touch `adws/`).
- **The measure (C-9):** M-8, both trees, side by side (the take c9-1, the lock held by the piece): at 500 headings
  the opening 35.1 ms and the keys 7.1/4.6 ms WITH the preview; 30.7 and 7.2/4.7 WITHOUT it (main `b09bd781`); the
  bound of 50 holds on both sides. Again on the head that lands in the chain e1 (`logs/e1-c9.log`): 22.3 ms and
  18.5/5.5 ms at 500.
- **Landing:** main `38348188` (the push `issue-690-p2:main`, a fast-forward from `709dbb18`, without force, at
  17:58 on 2026-12-21; the three typechecks on that head at 17:57: exit 0 each; the content check over
  `origin/main..HEAD`: exit 0), grade 9 at round 2. One rebase under the landing (`709dbb18`). The comment on the
  issue is written from this record. The issue #690 stays open: piece 3 (the narrowing by a level) remains. The
  commits of the branch as they landed, oldest first: `dc143c2b` the spec and the record; `c8452c68` the twelve red
  rows; `2a17cb0f` C-9 changes; `cd3c634e` the change; `1286b14b` the census corrected; `5c83bc94` M-4 to M-7;
  `ba76200f` after round 1; `bea49fd7` the Evidence of C-9 names M-8; `c99d045d` round 1 in the record;
  `3421deb4` M-8; `ec466d13` after round 2; `050665ea` round 2 in the record; `35b2b55d` the chains of the end;
  `5ed5733e` the row for T6; `38348188` the second walk and the Evidence — the head that lands.
- **What did NOT run again on the head that lands, and why.** After the chain e1 and the walk e2, two commits land:
  the papers of the chains (`35b2b55d`, docs only) and the row for T6 (`5ed5733e`, one test file). The suite, the
  sweep and the walks ran on `050665ea`, whose `src/` is the code that lands. The file of the piece and the three
  other files of the control ran green ALONE on `5ed5733e` (the control of `mutations-trial-t6-3`); the three
  typechecks and the content check run on the head that lands just before the push. A whole chain again would have
  held the lock of the machine for over an hour more behind two other tabs.
