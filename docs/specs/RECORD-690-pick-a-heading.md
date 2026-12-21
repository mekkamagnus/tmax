# RECORD-690 — the record of the run of `g O` picks a heading: piece 1 (#690)

The history of the rounds of `SPEC-690-pick-a-heading.md`. A section is added after each round, and a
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
| — | — | — | — | none before round 1 | — |

## Measured before round 1

What was measured to write the spec, on main `730030b7` (the branch `issue-690-p1` starts there). The
scripts are `GRADE/690/` (not committed); their output is in `GRADE/690/logs/`.

- **M-1 — the index against the disk on the ten real Markdown files (the issue, point 1: checked).** `GRADE/690/measure-1.test.ts` through `GRADE/690/one.ts`, at 10:32. On each file: the lines shaped like a heading (`^ {0,3}#{1,6}` and a space or the end of the line), the entries of `(buffer-index)` (flattened), the lines shaped and not in the index, the entries not shaped. TOTAL: shaped 818, in the index 516, look-alikes 302, entries not shaped 0. By file (shaped / index / look-alikes): RFC-002 156 / 55 / 101; SPEC-022 85 / 44 / 41; tmux-send-keys-guide 103 / 45 / 58; adr-workflow 70 / 39 / 31; README 61 / 45 / 16; adws/engine/README 63 / 38 / 25; CLAUDE 44 / 31 / 13; RFC-005 45 / 41 / 4; ROADMAP 127 / 127 / 0; SPEC-056 64 / 51 / 13. The files grew since RECORD-691 (M-30: 809, 511, 298). The first look-alikes are lines of shell inside fenced blocks (`# Use as $EDITOR`, `# Clone the repository`).
- **M-2 — the time at 500 and at 10,000 headings (the issue, point 5).** `GRADE/690/measure-2.test.ts`, at 10:32. A buffer with a heading and five lines of body by heading; the rows built by a walk of `(buffer-index)` in T-Lisp (a hashmap `value`, `display`, `annotation` by entry, `buffer-get-line` for the display); the filter is `completion-all-completions` with a table that answers the rows built.
  - 500 headings (2996 lines): `(buffer-index)` 1 ms (median of 5); the walk 8.1 ms (median of 5); the filter with the input empty 4.4 ms (median of 3); with one letter 13.3 ms.
  - 10,000 headings (59,996 lines): `(buffer-index)` 11 ms; the walk 433.9 ms; the filter with the input empty 69 ms; with one letter 79.7 ms; with `heading 4` 73.7 ms; with `###` 47.9 ms.
  - So the opening costs about 14 ms at 500 and about 514 ms at 10,000; a key costs from 4 to 13 ms at 500 and from 48 to 80 ms at 10,000. No limit is proposed (C-10 says the 500; the walk at 10,000 is under "Out of this piece").
- **M-3 — the cursor and the viewport while a prompt is open (the issue, point 3: for piece 2).** `measure-1.test.ts`, third row, at 10:32. In an editor of the process, buffer of 480 lines, in the state `normal` at line 0, column 0, top 0: `completing-read` opens (the state `mx`; line 0, top 0); `cursor-move 100 0` moves the cursor (line 100) and the top stays 0; `viewport-top-set 0` changes nothing to read; `minibuffer-cancel` returns to the state `normal` with the cursor STILL on line 100. A preview that moves the cursor must put it back at the cancel; whether the viewport follows the cursor on the real path is not measured here.
- **M-4 — the entries of an index; the modes that answer one.** `measure-3.test.ts`, at 10:35. An entry of the index of Markdown: `name` (the text without its marks and without its closing hashes: `Closed` for `## Closed ###`), `line`, `column`, `level`, `children`. In an editor of the process just started, `(buffer-index)` answers nil for every mode tried (fundamental, text, lisp, typescript, python, go, json, yaml, html, css, rust, java, c, cpp, conf): the index of a mode of code reads a tree the editor parsed (SPEC-691, Q-6), and nothing had. A first run of this measure took an error for an answer (`(length nil)`): corrected in the script, run again.
- **M-5 — the red of the rows on the code of today (C-13).** The file `test/unit/pick-a-heading-690.test.ts`, ten rows, through `GRADE/690/one.ts` on main `730030b7` (the branch had only the spec and the record; `GRADE/690/logs/red-first.log`, run at 10:39): 9 fail, 1 pass. Red by name: the two rows of the real client by their wait for the list (`g O` opens no list: today it writes one message on the status line); the rows of the editor of the process by the session of the prompt that is empty (no row of the list) or by the message and the mode of today. Green on that code: "a buffer with no heading answers a message and opens no prompt" — today `g O` already answers `No headings found` there: the row pins what stays. The rows were changed after this run only as the rendering of the real client asked; the final red is under M-6.
