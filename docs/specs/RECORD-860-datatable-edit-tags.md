# RECORD-860 — the record of the run of the datatable, piece 2b: edit the tags of a row in the minibuffer (#860)

The history of the rounds of `SPEC-860-datatable-edit-tags.md`. A section is added after each round,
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

Every measure ran in an editor of the process (the fixture of the tests, `createEditorFixture`),
under a private `HOME`, `TMPDIR` and `TMAX_SOCKET` typed in the command and through
`scripts/run-bounded.ts` (a limit of 3 minutes); no daemon was started and no tmax was called. The
FILE OF THE USER (`~/Documents/md-journal/tmax-task.md`) was read and COPIED under
`~/.cache/tmax-tabs/work-860-edit-tags/private/`, never written. The scripts are under
`GRADE/860/measures/`, their logs under `GRADE/860/logs/`.

- **M-1 — the shapes of the headings of the file of the user, which is LIVING** (2026-12-25;
  `GRADE/860/measures/m1-user-file.ts`). TWO copies, seven minutes apart. The first (00:47, the
  folder `private/m1-0dPf1y`, printed to the pane and not into a log): 10,290 bytes, mtime
  2026-12-24T05:41:25.550Z — the file the record of #852 read; 284 lines, 44 task headings. The
  second (`GRADE/860/logs/m1-user-file.log`, started 00:54:35 on `29449c88`, the folder
  `private/m1-34nyhs`): 10,447 bytes, mtime 2026-12-25 00:48:46 (the clock of the machine, CST) —
  the lead changed the file at 00:48:46 between the two. What the log of the second says: 283
  lines; it ends with a newline; no BOM; no carriage return; the bytes are equal after a UTF-8
  round trip; 73 headings; 41 carry a state tag under the default list. EVERY one of the 41 has
  one shape: no indent, ONE blank after the marks, the text, then the tags at the end, with
  nothing after the last tag. No closing marks; no heading whose tags stand inside its name; the
  state tag is the first tag of all 41. The first copy held the same shape in its 44 (the pane
  of the first run said so; its log was not kept). So the write of the piece changes the tags of a
  heading of this file and no other byte of its line. The tags were not counted again at the
  second copy: the six distinct are those of the record of #852.
- **M-2 — the primitives the write asks** (2026-12-25 at about 00:55;
  `GRADE/860/measures/m2-primitives.test.ts`, `GRADE/860/logs/m2-primitives-7.log`): nothing of
  TypeScript is needed.
  - (a) A file opened by `find-file-open`: its buffer is named by its path; `buffer-list-details`
    gives its name, its file and the flag of its changes; `buffer-read-only-p` answers for it.
  - (b) `buffer-replace-range` replaces ONE line, its end column read as `(length (buffer-line n))`
    counts the units of the text: a line with an emoji round-trips. The flag of the changes of the
    buffer is set.
  - (c) `undo-begin`, the replace, `undo-commit`: the history of the buffer counts one more;
    `undo` gives the line back; `redo` writes it again. The cursor does not move.
  - (d) `buffer-switch-silent` to the buffer of the file and back to the view: the view is the
    buffer current again, its rows and its cursor as they were; the order of `buffer-list` is
    unchanged.
  - (e) The prompt: with candidates offered on an EMPTY input, Enter hands the accept function the
    FIRST candidate (`"todo"`), so an empty input must offer none for the empty answer to be
    reachable; with no candidate, Enter hands it the input (`""`). `Escape` closes the prompt and
    the accept function is not called. An accept function may open another prompt over the one
    that closed. An error thrown by an accept function closes the prompt and its message goes on
    the status line (`[TL4001] "…"`); the promise of the key is not rejected.
  - (f) `write-file-content` of what `read-file-content` read: a file with a BOM, a carriage
    return at the end of a line and no newline at its end is equal byte for byte after the round
    trip.
  - A fact by the way: `completing-read` wants a NAME of a history (a nil history is an error at
    its first read): the prompt of the tags has a history of its own, and the confirm leaves none
    in it.
- **M-3 — the census on main `29449c88`** (the searches of the spec, run as written): the module
  holds 114 `defun`, 21 `defvar`, 8 `(interactive)`; the keymap of the view binds 20 keys; the
  minibuffer holds 44 names of a history; three categories have a list of styles of their own. The
  rows that pin the twenty keys stand where the census of the spec names them.

The grader of the rounds is glm-5.4[1m] (`GRADE/860/verifier-glm.sh`), as those of pieces 1 and 2
were; the order of this piece names no grader, and the standing one of the datatable pieces is
taken.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
