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
| (none before round 1) | | | | | |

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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
