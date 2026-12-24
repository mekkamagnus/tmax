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
- **M-2 — the rows and the playbook are SEEN red on the source of main `b7bafeb7`** (C-15;
  `GRADE/852/logs/red-on-main-852.log`, `GRADE/852/logs/red-on-main-playbook.log`; the module of
  main swapped in, the runs made, the module of the branch put back). The unit file: 29 of its 30
  rows red, 1 green — the green one is the guard of the view with NO filter standing (it pins the
  drawing of piece 1, which this piece must not change; it is green on main by design). The
  playbook: red at its first read of the prompt (on main `/` is no key of the view, the prompt
  never opens, and `minibuffer-state-get` answers nil).
- **M-3 — the proof of the filter on a COPY of the file of the user** (C-14 `(record)`;
  `GRADE/852/measures/m3-user-file.ts`, its paper `m3-user-file.md`; the copy of 17:04, 284 lines,
  a fresh copy of the same source M-1 read). An editor of the process on the copy: the view holds
  44 rows. For seven match strings — `todo`, `-landed`, `tmax`, `parked|next`, `landed -tmax`,
  `todo -tmax`, `cancelled` — the rows the view keeps are EXACTLY those an independent reader of
  the grammar (a mini-matcher written in the script, from the spec, apart from the module) keeps
  of the rows the view drew before the filter, and the first line named the kept and the whole
  each time (`Filter: todo (40 of 44 tasks)`…). On the copy, the scope tags ride on no task
  heading (the headings that carry `tmax`, `parked` or `landed` carry no state tag), so the
  partial keeps the copy gives are the states'; the partial keeps over scope tags are the unit
  rows' (C-14). The refusal door read too: `todo &` refused with the mark named at its place, the
  view kept. The file of the user was read and copied, never written.
- **M-4 — the census at the head** `5f4b9007` (2026-12-24 17:0x): the module holds 114 `defun`
  and 21 `defvar` (the 97 and 17 of main, and the 17 functions and 4 variables of the filter:
  the filter standing, the scan kept, the folders given, and the name of the history); the keymap
  of the view binds 20 keys; the module enters M-x with 8 commands; the callables of the editor
  read 1790 in an editor (the row of `tlisp-repl-393` green at the head). The four rows of #851
  rewritten stand green with the twenty keys.

The census searches of the spec were run on main `b7bafeb7` (2026-12-24): the module as landed
holds 97 `defun` and 17 `defvar`; the keymap of the view binds the eighteen keys of piece 1; the
module enters M-x with six commands; the minibuffer holds two histories; the four rows of #851
that pin the eighteen keys or press `/` stand at `test/unit/markdown-datatable-851.test.ts` lines
793–810, 864–865, 874–880 and 1108–1116. The grader of the rounds is glm-5.4[1m]
(`scripts/verifier-glm.sh`), as piece 1's was; the order of this piece names no grader, and the
standing one of the datatable pieces is taken.
