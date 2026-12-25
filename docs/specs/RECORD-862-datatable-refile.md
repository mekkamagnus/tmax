# RECORD-862 — the record of the run of the datatable: refile (`R` moves a heading with its whole subtree to a file of the folder set; marked rows together)

The history of the rounds of `SPEC-862-datatable-refile.md`. A section is added after each round, and
a line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| | | | | | |

## Measured before round 1

What was measured to write the spec. One line by measure: what was measured, by what command, what
was observed. A sentence that a round finds without a measure is measured in that round: its row
joins this section and names the round. A row is not changed.

- **M-1 — the cost of each step on a file of 5,000 lines, before the design was fixed** (2026-12-25
  at 11:43 and at 11:49; the lock FREE at both, `GRADE/862/logs/m1-lock-at-the-measure.log`;
  `GRADE/862/probes/cost.test.ts` through `scripts/run-bounded.ts`, three calls by line, the logs
  `m1-probe-cost.log`). A file of 5,000 lines and 451,390 bytes, every tenth line a heading (500
  headings), once with a final newline and once without. Observed, in ms, by call:
  - `read-file-content`: 1.4, 1.1, 0.9 (and 1.3, 1.3, 1.3 without the final newline).
  - `string-split` of that text: 1.5 to 3.4 (once 19.6).
  - `markdown-datatable-scan-text`, every heading: 285.8, 165.6, 150.1 at 11:43; 244.5, 157.2,
    136.5 and 424.6, 276.2, 180.3 at 11:49; 133.0, 150.8, 133.3 and 167.6, 173.7, 222.2 without
    the final newline. **The scanner is the cost: 133 to 425 ms for 5,000 lines.** The same scanner
    on 500 lines: 11.0 to 21.1; on 283 lines (the size of the file of the user at the copy of the
    record of #860): 6.7 to 15.1.
  - `string-split` and `string-join` of the whole file (a rewrite of every line): 0.9 to 8.0. A cut
    by `list-slice`, twice, and `string-join`: 0.9 to 2.9.
  - `write-file-content` of the whole file: 1.0 to 8.4. `append-file` of four lines: 0.1 to 0.5.
  - `nth` in a `while` loop over the 5,000 lines: 14.7 to 23.6.
  - In a buffer of that file (5,001 lines by `buffer-line-count`): `buffer-text` 0.1; with the
    split 0.3 to 0.4; `buffer-replace-range` of three lines in the middle, in or out: 0.1 to 1.0;
    at the end of the buffer: 0.1 to 0.2.
  **So the headings of a destination cannot be scanned at each key of the prompt (C-3), and a
  destination at the end of a file no buffer holds is appended (C-9): the rewrite of a whole file
  costs no more than its reading, but it rewrites what it need not.**
- **M-1b — what the buffer of a file holds, and what `buffer-replace-range` takes** (2026-12-25 at
  11:40 and at 11:48; the lock free; `GRADE/862/probes/facts2.test.ts` and `end.test.ts`, the logs
  under `GRADE/862/logs/`). In an editor of the process, a file opened with `find-file-open`:
  1. A file `l0\nl1\nl2\n` is held as FOUR lines by `buffer-line-count` (`l0`, `l1`, `l2`, and an
     EMPTY last line) and `buffer-text` gives `l0\nl1\nl2\n`: **the final newline of a file is an
     empty last line of its buffer.** So `string-split` of a text and of the text of its buffer
     give the same list, and the lines of a file can be cut and joined the same way on the disk and
     in a buffer.
  2. `(buffer-replace-range 1 0 2 0 "x\ny")` on `l0\nl1\nl2\n` gives the lines `l0`, `x`, `y`, `l2`,
     ``: a new text of several lines is split into lines.
  3. `(buffer-replace-range 3 0 3 0 "x\ny")`, an insertion at the START of that empty last line,
     is REFUSED (`Delete position 9 is out of bounds (0-8)`): the line cannot be named.
  4. **An EMPTY range at the very END of a buffer is refused**, on a buffer of nine lines
     (`(buffer-replace-range 9 2 9 2 "\na\nb")`), on a buffer without a final newline
     (`2 2 2 2`), and on the buffer of an EMPTY file (`0 0 0 0`): always `Delete position … out of
     bounds`. The same text at the start of a real line is taken (`(buffer-replace-range 0 0 0 0
     "x\ny")`, `2500 0 2500 0`), and so is a range that is not empty and ends at the end of the
     text (`7 0 9 2`) or at the start of the empty last line (`7 0 9 0`, `9 2`).
  **So the edit of a buffer by the refile never names an empty range at the end of a buffer: when
  the block lands after the last line, the line before is replaced together with it (a range that
  is never empty), and an empty buffer takes `buffer-insert`** (C-9; the defect is under "Out of
  this piece" of the spec).
  5. `length` counts the units of UTF-16 (`(length "a😀")` is 3), the units of the columns of the
     primitives.
- **M-2 — the rows and the playbook are SEEN red on the source of main `d5e203bf`** (C-20): written
  when the rows exist.
- **M-3 — the census on main `d5e203bf`** (2026-12-25 at 11:45; the searches of the spec): the
  module of the datatable holds 161 `defun`, 24 `defvar`, 23 keys of its keymap and 11 commands;
  the module of the minibuffer 32 `defun`; 45 histories; two tables that answer the two keys of the
  door; four categories with a list of styles; four annotators of the marginalia; the frozen list
  `.chore44-baseline/markdown-fns.txt` holds 329 lines.
