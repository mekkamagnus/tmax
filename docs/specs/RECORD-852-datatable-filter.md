# RECORD-852 — the record of the run of the datatable, piece 2: the filter in the minibuffer (#852)

The history of the rounds of `SPEC-852-datatable-filter.md`. A section is added after each round,
and a line by finding in the table; nothing that is written is reworded, but for the Status of a
finding, which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the
round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|

## Measured before round 1

- **M-1 — the file of the user, read and COPIED, never written** (2026-12-24, about 16:45;
  `GRADE/852/measures/m1-user-file.ts`). The source
  `~/Documents/md-journal/tmax-task.md` (10,290 bytes, mtime 2026-12-24T05:41:25Z) copied under a
  private temp folder. 284 lines, 73 headings. The tags, by the landed rule
  (`markdown-datatable-spans-of`'s search, outside the fenced blocks), in order of first
  appearance: `tmax` (6 headings), `next` (state, 1), `todo` (state, 40), `parked` (2), `doing`
  (state, 3), `landed` (19) — 6 distinct tags, none with a hyphen. 44 headings carry a state tag
  under the default list (`todo next doing completed cancelled`): `todo` 40, `next` 1, `doing` 3.
  The set of strings the proof of C-14 runs on the copy is read from this list.

The census searches of the spec were run on main `b7bafeb7` (2026-12-24): the module as landed
holds 97 `defun` and 17 `defvar`; the keymap of the view binds the eighteen keys of piece 1; the
module enters M-x with six commands; the minibuffer holds two histories; the four rows of #851
that pin the eighteen keys or press `/` stand at `test/unit/markdown-datatable-851.test.ts` lines
793–810, 864–865, 874–880 and 1108–1116. The grader of the rounds is glm-5.4[1m]
(`scripts/verifier-glm.sh`), as piece 1's was; the order of this piece names no grader, and the
standing one of the datatable pieces is taken.
