# RECORD-690 — the record of the run of the narrowing by a level (#690)

The history of the rounds of `SPEC-690-narrowing-by-a-level.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-11 | MINOR | The first example of `buffer-index-style` in the reference answers `"spans" ((10 12))` where the grader read `((11 13))` from the code | refused after round 1: measured (`probe-example.log`), the example is what the editor answers |
| F-2 | 1 | none | MINOR | The last sentence of M-6 in this record says three runs and names four numbers | corrected after round 1 by the line "M-6, a correction" (a record is not reworded), closed round 1 |
| F-3 | 1 | none | MINOR | A comment of the row C-9 is written twice (`narrow-by-a-level-690.test.ts`) | fixed after round 1, closed round 1 (`028f4317`, "a comment of the row C-9 is written once (F-3)") |

## Measured before round 1

Each line names the tree it was read on. The logs are under `GRADE/690p3/logs/` (not committed).

- **M-1 — what the completion stack offers today for a level** (main `88d4d03b`, the branch at its first
  commit: no file of `src/` differs from main; `probe-level-1.test.ts` in an editor of the process, on a file
  of 500 headings in the shape of a manual: 10 of level 1, 49 of level 2, 147 of level 3, 294 of level 4; the
  load of the machine 10.32; log `m1-m3-main-2.log`). The list opens with 500 rows. Nothing narrows it by a
  level: `&^` (2 keys) keeps the 500 rows; `&^    ` (6 keys) keeps the 500 rows — the blanks are separators
  of components (`input.split(" ")`, `src/tlisp/stdlib.ts:960`), so the indentation of a row cannot be typed;
  `&^    [^ ]` (10 keys) keeps 0 rows (its parts are read as three components); `^` keeps 0 rows. A digit typed
  keeps the rows whose NUMBER OF LINE holds it, at every level: `3 ` keeps 149 rows (3, 15, 40 and 91 of
  levels 1 to 4), `2 ` 148 rows, `1 ` 260 rows. The stack has no group and no narrow key (`rg -n -i
  'group|narrow' src/tlisp/core/completion/` answers nothing). What it has for a category: a completion style of
  its own (`completion-register-style`, `completion-set-category-styles`; the files use it for the category
  `file`, `file-table.tlisp:170`). That is the way of the piece (Q-1 (a)).
- **M-2 — the keys to reach a heading of the third level in the file of 500, each way DRIVEN** (the same
  run: every key sent to the editor of the process, the selected row read after each move; Down by one row,
  PageDown when ten rows or more separate the selection from the heading; Enter counted). Three headings of
  level 3 — the first (`Configuration`, line 7), the 76th (`Terminal`, line 772) and the last (`Terminal`,
  line 1492) of the 147.
  - Way A, the word alone: 14 keys, 12 keys and 15 keys after `g O` (13, 8 and 8 typed; 0, 2 Down and 1
    PageDown, 4 Down and 2 PageDown; Enter). The word is the text of 25 headings; its place among them is
    1, 13 and 25.
  - Way B, the regexp of the stack as it is (`&^    [^ ] ` and the word): 0 rows after the typing; the
    heading is NOT REACHED by it (24 and 19 keys typed for nothing).
  - Way C, the level typed as one digit before the word, on main: the digit is that of a line number. The
    rows after the typing are 4 and 8, of levels 1 and 4 or 3 and 4; the three headings are NOT REACHED.
  - Way C on the code of the piece is M-5.
- **M-3 — a count typed before the key** (the same run): `3 g O` opens the prompt with an empty input and
  500 rows; the count reads 0 after. The count does nothing: the prompt cannot be opened narrowed by a
  count (Q-3).
- **M-4 — RED FIRST** (main `88d4d03b`, no file of `src/` changed; `test/unit/narrow-by-a-level-690.test.ts`
  alone through `GRADE/690p3/one.ts`; log `red-first-3.log`, 18:42): 12 rows, 8 fail and 4 pass, by name.
  Red: C-1, C-2, C-5, C-6, C-7 (the index of another mode), C-9, C-11 and C-8 (the real client: the screen
  never shows `1/7`). Green on main, as meant (they pin what stays as before and are red for a wrong
  narrowing): C-3, C-4, C-7 (the tags) and C-10. Two runs went before it, kept: `red-first.log` (the file
  did not parse: a quote of a T-Lisp string was written without its backslash) and `red-first-2.log` (8
  fail, 3 pass: its helper sent `g O` while the prompt of the line before was open, so the keys of the
  second line of a row went into that prompt; the helper closes an open prompt first; C-3 was red there
  for nothing: `probe-space.log` reads the same inputs through the table and lists the row).
- The first run of the probe (`probe-level-1.log`, 18:33) made 510 headings (no cut at 500) and read the
  level of a row from 0; the second (`m1-m3-main.log`, 18:35) ended on an error of its own (the 148th
  heading of level 3 asked: the file has 147; its lines M-1 hold). `probe-level-1b.log` reads why the file
  has 49, 147 and 294: the cut at 500 falls in the subsections of the last chapter.
- **M-5 — way C on the code of the piece, and moving only** (the branch at `6e892d0a`, its commit of the code; the
  row C-9 of `test/unit/narrow-by-a-level-690.test.ts` with its four ways, the file ALONE, the lock of the machine free
  and the load 3.97 at the start and after; log `m5-m6-head.log`, 19:06). The same three headings of level 3.
  - A, the word alone: 14 keys, 12 keys and 15 keys after `g O` (as M-2: 25 rows after the word, its place 1, 13 and 25).
  - B, the level typed before the word: 16, 13 and 17 keys (15, 10 and 10 typed; 0, 2 and 6 moves). The rows after
    the typing are 8, 7 and 7, every one of the third level; its place among them 1, 3 and 7. With a word typed the
    narrowing SHORTENS NOTHING: the digit and its blank cost two keys, and the moves saved are at most one (the
    heading in the middle of the file).
  - C, no word typed, moving only from the whole list: 3, 33 and 57 keys (2, 32 and 56 moves; its place among the
    500 rows 3, 258 and 498).
  - D, no word typed, the level typed and moving only from the rows of the level: 3, 15 and 23 keys (147 rows; its
    place among them 1, 76 and 147; 0, 12 and 20 moves). Moving with no word typed is where the narrowing pays: 18
    and 34 keys less for the two headings far in the file.
- **M-6 — what it costs at 500 headings** (the same run, the row C-10: the least of three): the opening 17.4 ms; the
  key `3` 3.6 ms; the key after it 2.9 ms. Three runs under the load of other tabs read 46.5, 50.2, 92.6 and 123.1 ms
  for the opening at loads of 28.5 to 37.8 (`step4-second.log`, `step4-third.log`, `step5-batch-1.log`,
  `step5-batch-b.log`): no time under the lock of another is a time.
- **M-7 — a defect of the stack that the piece is the first to meet** (the branch with the table and its style and the
  stack as on main). With the digit `6` typed (a level the buffer does not have) the list kept its seven rows on every
  key (`step4-second.log`, C-4 red; `probe-level-3.log`, key by key), and `(completion-all-completions "6 " …)` threw
  `hashmap-get second argument must be a string` (`probe-level-3b.log`). Read in `completion-apply-styles`
  (`src/tlisp/core/completion/completion.tlisp`): a style that answers no row falls through to the style after it, and
  asks for it with `(cdr styles)` — the empty list when the category names ONE style, and an empty list is truthy in
  T-Lisp, so `hashmap-get` is asked with `nil`. `completion-apply-styles` with a list and a candidate throws in the
  same way (`probe-level-3c.log`). No category named one style before (the only one, `file`, names two). The piece
  changes that one condition; its row ("the class in the stack") is green on main, where no category names one style,
  and its red is that of C-4 on the branch before the condition changed; the mutant S1 takes the condition out again.
- **M-6, a correction of its last sentence** (written at 19:11, read again from the five logs): the runs under the
  load of other tabs are FIVE, not three. The opening read 124.4 ms (load 28.51; `step4-first.log`), 46.5 ms (33.07;
  `step4-second.log`), 123.1 ms (32.45; `step4-third.log`), 50.2 ms (36.11; `step5-batch-1.log`) and 92.6 ms (37.77;
  `step5-batch-b.log`). What that sentence says stands: no time read under the load of another is a time.

## Round 1 — 2026-12-21

- **Head:** `15ea69f5`, `docs(specs): RECORD-690 — a correction of one sentence of M-6 (five runs under load, not three)`.
  **Grader:** glm-5.4[1m].
- **Verdict:** C-1 to C-10 MET; C-11 MET (finding 1); C-12 DEFERRED; C-13 DEFERRED. `GRADE: 9/10`. The bar is
  reached at round 1.
- **Coach:** none (a round at the bar has no coach). Its whole answer is `GRADE/690p3/round-1/grade.md`.
- **Classes:** none in the code. (1) A NUMBER read by the grader from the code and not from a run: the example of the
  reference was measured (`GRADE/690p3/probe-example.test.ts`, `logs/probe-example.log`, 19:18: both examples answer
  what the reference says, `(10 12)` and `(4 6)`; in `    Third deep  5` the `d` of `deep` stands at 10 — four blanks,
  `Third`, ONE blank — where the grader counted two blanks). F-1 is refused by that log; nothing is changed. (2) A
  sentence of the record that its own correction supersedes (F-2): the correction was committed at 19:10, before the
  grader read; a record is not reworded (`rules/specs.md`). (3) A comment written twice in a row (F-3).
- **Fix:** F-3 alone, the commit `028f4317`, `test(completion): #690 piece 3, round 1 — a comment of the row C-9 is
  written once (F-3)`. F-1 and F-2: no change.
- **A fault of the kit of the tab, read at 19:18:** the prompt of this round named main `71d385f0` (`MAIN` of
  `GRADE/690p3/lib.ts`, typed by hand from a log read wrong: `88d4d03b` was the first line of that log and `71d385f0`
  its fourth). The merge base of the branch is `88d4d03b`: the prompt showed three commits of #797 among those of the
  piece and a `git diff --stat` that holds them. The verdict names only lines of the files of the piece. `MAIN` is
  `88d4d03b` from here.
- **Tokens (bytes / 4):** prompt 7785, spec 2790, verdict 627, coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** once under the lock (the chain e2, on `3bb69364`, started 19:24:36, 24m20s): 9634 pass,
  10 skip, 19 fail, across 490 files (9664 rows). Against the baseline of `b09bd781` — the nearest ancestor of main
  `88d4d03b` that has one; none has been made for the 27 commits after it — compared by name: 15 AS ON MAIN, 4 NEW,
  2 GONE. Of the four NEW: three are in files the piece does not touch (`#308 … SIGNAL-KILLED rg` in
  `grep-backend.test.ts`, and two rows of #497 in `hscroll-497-client.test.ts`), green ALONE on the tree of the
  baseline and on the branch (25 pass and 24 pass; `logs/e2-new-alone.log`): red in the suite alone. One was OF THE
  PIECE: `test-suite contracts > editor key handling uses the current one-argument contract` — red alone on the
  branch, because the row C-9 named the key inside the call of `handleKey`; fixed in `8a8b6ae7`, and the file is
  green alone after it (2 pass; `logs/e2-new-alone-2.log`). The two GONE: a row of #428 (`deftest`) and a row of
  #497 (`tab-ts4-zs`), red on main at `b09bd781` and not on the branch. Logs: `GRADE/690p3/landing/e2-chain-suite.log`
  and `e2-compare-b09bd781.log`. The suite did NOT run again after `8a8b6ae7`: that commit changes the file of rows
  alone, and no file of `src/` differs from the head the suite ran on; what ran after it is written below.
- **Sweep:** once under the lock (e2): 62 passed, 2 failed — `eval-27` and `eval-47`, the two known — in 6m17s.
  Log: `GRADE/690p3/landing/e2-chain-sweep.log`. Not run again after `8a8b6ae7`, for the same reason.
- **Mutations:** two walks. The first (e2, on `3bb69364`): 15 of 17 killed; L4 and R2 SURVIVED — no row typed a
  single letter and a blank, and the entry of the style was read under any text after its name. The second (e3, on
  `8a8b6ae7`, with the two rows strengthened): 17 of 17 killed; the control green, each file of rows alone. Logs:
  `landing/e2-chain-mutations.log` and `landing/e3-walk.log`.
- **After `8a8b6ae7`:** the file of the piece alone (13 pass) and the file of the contract (2 pass), the second
  walk, and the typechecks (src, test, whole: exit 0) at the landing.
- **The measure under the lock** (e2, the file alone, the load 6.71; `logs/e2-piece.log`): at 500 headings the
  opening 19.6 ms, the key `3` 4.5 ms, the key after it 3.7 ms; the keys are those of M-5.
- **The chain e1** (19:18:49) counts for nothing: it was started inside a tool call and the tab stopped it at two
  minutes by the pids of its processes, read with their start times; its take ended its four processes itself (the
  receipt in `landing/e1-take.log`) and its disposable copy was removed by its exact name.
- **Typechecks:** src, test and whole: exit 0 in the chain e2 and again on `8ed09b58` before the landing
  (`landing/landing-typecheck-*.log`). The content check from `origin/main` to the head: exit 0.
- **Landing:** main `8ed09b58`, on 2026-12-21 at 20:11 — a fast-forward from `88d4d03b` (main had not moved: no
  rebase), the push `issue-690-p3:main` without force. Grade 9 at round 1. The comment on the issue:
  `issuecomment-7911914710`; #690 is CLOSED as completed at 20:25 (the last piece).
- **The same suite against the baseline of `88d4d03b`** (made by another tab while this chain ran; the compare at
  20:29, with a clone of that sha; `landing/e2-compare-88d4d03b.log`): 15 AS ON MAIN, 4 NEW, 4 GONE. The four NEW are
  the same four: three in files the piece does not touch, green alone on `88d4d03b` and on the branch; the contract
  row, which was of the piece and is fixed in `8a8b6ae7`. The four GONE: two rows of #426, one of #428 and one of
  #497 — red on main at `88d4d03b` and not on the branch.
