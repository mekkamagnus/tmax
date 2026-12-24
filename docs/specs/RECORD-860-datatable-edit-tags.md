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
| F-1 | 1 | C-14 | MINOR | The history kept two answers that wrote nothing: one whose every write a file refused, and one already the tags of the heading | fixed after round 1 (`8f3bd427`: `markdown-datatable-write-written` takes an answer that wrote nothing off the history; a row pins the two cases) |
| F-2 | 1 | C-7 | MINOR | A buffer with unsaved changes was refused with the remedy of the disk ("g reads it again"), and g cannot end that refusal | fixed after round 1 (`8f3bd427`: the refusal names the buffer — save it, then g; the row reads it) |
| F-3 | 1 | Q-5 (the words of C-4 are met) | MINOR | Two sentences of the spec disagreed: C-4 (the first of the state tags among the words is the state) and the sentence of Q-5 (a state word typed becomes the state of the row); the code follows C-4 | fixed after round 1 (`e66e280b`: the sentence of Q-5 agrees with C-4; the point stays the user's, Q-5) |
| F-4 | 1 | C-5 | MINOR | The evidence of the criterion named a tag inside the name; no row held it | fixed after round 1 (`8f3bd427`: two expectations in the row of the line written) |
| F-5 | 1 | C-12 | MINOR | No row read a mark after a `g` that finds the task still there | fixed after round 1 (`8f3bd427`: a `g` between the clearing of the filter and the change of the file, the marks read after it) |
| F-6 | 1 | C-17 | MINOR | The playbook read the cursor and compared nothing | fixed after round 1 (`8f3bd427`: the cursor compared with the first line of the row written, through the client door) |
| F-7 | 1 | none (a line of the record) | MINOR | The logs of the live half of round 1 name `8feab4d0` with three files modified in the tree: taken before the commits of the change of the marks | answered in the record ("After round 1": the files ran again at the fixed head) |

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

- **M-4 — the census at the head `b61cdc5a`** (2026-12-25 01:55, the searches of the spec): the
  module holds 159 `defun` (the 114 of main and the 45 of the piece: 46 written, and the helper no
  code read gone with the change of C-13), 24 `defvar` (21 and 3), 23 bindings of the keymap and
  11 `(interactive)`; it exports 11 names with the piece (3 commands, 7 functions, 1 variable); the
  frozen inventory of the markdown functions 282 → 327; the callables of the editor 1791 → 1801
  (the row of `tlisp-repl-393`), the commands 289 → 292 (S-3 of `command-docstrings-429`); the
  histories of the minibuffer 44 → 45; the categories with a list of styles of their own 3 → 4.
  The file of the piece holds 48 rows. At this tree (`GRADE/860/logs/round-1-piece.log`): the
  piece 48 pass, #851 49, #852 31, #826 55, and the ten inventories green (23, 25, 7, 12, 32, 15,
  19, 6, 6, 3); the three typechecks exit 0 (`typecheck-*-round-1.log`); the playbook passes
  (`e2e-round-1-playbook.log`).
- **M-5 — the flow of the piece in an editor of the process, before the rows were written**
  (2026-12-25 at about 01:10; `GRADE/860/measures/m5-flow.test.ts`,
  `GRADE/860/logs/m5-flow-4.log`). On a file no buffer holds: the prompt
  `Tags (1 file not open in the editor: no undo): ` with `todo tmax`; a hash typed and a word
  after it; Enter wrote `## fix the parser crash #todo #ne` and no other line; the row showed
  `:ne:`; the history held the answer; the empty answer opened the confirm and an empty confirm
  wrote nothing; `x` put a star in the first cell and `Marked: 1 row` on the first line. Through
  a buffer: the line changed in the buffer, the disk as it was, `u` gave it back, and the first
  line named the buffer not saved.
- **M-6 — a probe of `G` after a silent switch** (`GRADE/860/measures/m6-g.test.ts`,
  `GRADE/860/logs/m6-g-5.log`). `G` holds after `buffer-switch-silent` back to the view. What
  the flow measure read as a fault was its own doing: it had pressed `t` in the buffer of the
  file, where `t` in the normal state is an operator waiting for a motion, and `G` was that
  motion. A fact by the way: the cursor is ONE position of the editor — after the switch back it
  reads where the buffer left had it (line 1 there, where `j` had put it in the file), and no
  per-buffer place is restored by the silent switch; the write does not move it, so the view
  finds it where it was.
- **M-7 — a probe of the completion at the end of an input** (`GRADE/860/measures/m7-probe.test.ts`,
  `GRADE/860/logs/m7-probe-3.log`). It found a wart of the first build, which the row of the
  refusal had met: an input ending in a character no tag can spell (`todo (later)`) offered every
  tag glued to it (`todo (later)todo`) and Enter took that candidate, so the refusal named
  `(later)todo`. From the build on: every tag is offered after a blank or a hash alone; after any
  other character none is, and Enter takes the input as typed. The same rows found that an input
  whose last word was empty offered NOTHING (an empty list is `null` in T-Lisp): fixed before the
  first green run. A write under a filter keeps the row out of the view, as C-9 says.
- **M-8 — the file of the user: the edit on a COPY, compared line for line** (C-18; the copy of
  2026-12-25 at 01:52, `GRADE/860/logs/m8-user-file-6.log`;
  `GRADE/860/measures/m8-user-file.test.ts`). The source at the copy: 10,480 bytes, mtime
  2026-12-24T17:27:09.155Z (01:27 local: the file is living, a third state of it), 282 lines,
  sha256 `240eb8af…b7183f1`; 40 tasks in the view. In an editor of the process on the folder of
  the copy, each answer typed by keys: row 2 (line 24) `todo` → `next`; row 10 (line 56) the tag
  `someday` added; row 20 (line 112) `todo` → `cancelled`; two rows marked (the last two of the
  view, `doing` both) asked `Tags of 2 rows (1 file not open in the editor: no undo): ` with
  `doing` shared, and the set `doing` written; the empty answer on the first task, confirmed with
  `y`: every tag off. THE COMPARISON: the copy before and the copy after hold 283 parts each
  (282 lines and the empty part after the final newline); the lines that differ are 16, 24, 56
  and 112 — four; the six headings edited hold what an independent reader of a heading (written
  in the script, apart from the module) says their answer writes (6 of 6; the two marked rows
  already carried `#doing`, so their lines are equal before and after). The view after: 39 tasks,
  the cursor on the first row. The file of the user was read and copied: 10,480 bytes and the
  same mtime after the measure. The FIRST run of this measure (`m8-user-file-2.log`) found the
  trap that changed C-13: marks left by an answer that changed nothing were the rows the next `t`
  edited, and every tag went off two headings of the copy.
- **M-9 — the rows SEEN red before round 1** (C-19; the module of main `29449c88` swapped into
  the worktree for a run and put back, its sha read at each step; and the tree of main in a clone
  of this tab at that sha, `~/.cache/tmax-tabs/work-860-edit-tags/main-29449c88-git`).
  - The file of the piece as it stands (48 rows at the head; 47 when the last runs were made —
    the 48th pins the change of C-13 and is red on main by its first key, as every row is):
    on the SOURCE of main 1 green of 47 (`red-on-main-860-final.log`), the green one the row of
    the MANUAL, which reads the chapter of the branch and not the module swapped; on the TREE of
    main **0 green of 47** (`red-on-main-tree-860.log`,
    `red-on-main-tree-860.junit.xml`). The first file as it was first written: 0 green of 47
    on the source of main (`red-on-main-860-2.log`, `red-on-main-860.junit.xml`).
  - The playbook: red on the source of main at its first read of the prompt
    (`e2e-red-on-main-playbook.log`); red on the tree of main with the runner of the clone
    (`e2e-red-on-main-tree-2.log`). A first run on the clone started the runner of the WORKTREE
    there and read the playbook green: it ran the code of the branch and says nothing of main.
  - The rows of #851 and #852 that the piece rewrote, on the tree of main
    (`red-on-main-tree-rewritten.log`): four red — the keymap row, the help-page row and the row
    of the manual of #851, and the keymap row of #852; the candidates row of the take-over and
    the row of the real path are green there: they are rows of piece 1 that this piece adapts.
  - `none` for the two playbooks of #851 and #826 in the sweep of a tree of main: the piece does
    not change them.

The grader of the rounds is glm-5.4[1m] (`GRADE/860/verifier-glm.sh`), as those of pieces 1 and 2
were; the order of this piece names no grader, and the standing one of the datatable pieces is
taken.

## Round 1 — 2026-12-25

- **Head:** `fc037976`, `docs(specs): RECORD-860 — what was measured before round 1 is whole`. **Grader:** glm-5.4[1m] (`GRADE/860/round.sh grade`, `verifier-glm.sh`; started 01:58:19, answered 02:05:27).
- **Verdict:** C-1 to C-17 MET — findings 1 to 6 attach to C-14, C-7, Q-5, C-5, C-12 and C-17; C-18, C-19, C-20 DEFERRED. Findings 1 to 7, all MINOR (F-1 to F-7 of the table). `GRADE: 9/10`. The bar is 9 and the loop stops at the first 9.
- **Coach:** none (a 9 at the first round: the coach runs in every round below the bar).
- **Classes:** a sentence wider than the code (F-1, F-3); a refusal whose remedy names another door (F-2); a row named by a criterion and not written (F-4, F-5); a check named by a criterion and not made through the client door (F-6); logs taken before the head was committed (F-7).
- **Fix:** F-1 `markdown-datatable-write-written` — a write that changes no line takes the answer off the history, and a row pins the tags already those of the heading and a file that refused; F-2 the refusal built in `markdown-datatable-new-lines` ends with what REMEDY names: the disk for a file (`g reads it again`), the buffer for a buffer (`save it, then g reads the files again`); F-4 two expectations (`## fix #tmax the crash #todo` with `next` gives `## fix the crash #next`; with `next tmax`, `## fix the crash #next #tmax`); F-5 a `g` after the clearing of the filter, the mark and the star read after it; F-6 `frame.cursor()` compared with the first line of the row written; F-3 the sentence of Q-5. Commits `e66e280b` (the sentence of the spec) and `8f3bd427` (the rest). After the fix: fourteen files green (`GRADE/860/logs/round-1-fix.log`, under a load of 73 while the baseline of main held the lock); the playbook green (`e2e-round-1-fix-2.log`: the first run of the fix was red by a name of mine — the door of the harness names the column `col`); the three typechecks exit 0 (`typecheck-*-round-1-fix-2.log`; the first whole one stopped at that error of type).
- **Tokens (bytes / 4):** prompt 54,996 bytes (13,749; of it spec 6,642, summary 1,449, measured 2,760), verdict 5,088 bytes (1,272, read from `grade.md`), coach 0.

## After round 1 — the head of the fix (2026-12-25, 02:35)

- The head `8f3bd427`: the module holds 160 `defun` (the fix adds `markdown-datatable-write-written`), 24 `defvar`, 23 keys, 11 commands; the frozen inventory 328; the file of the piece 49 rows; 20 commits from main.
- The baseline of main `29449c88` (`b1`) was started detached at 01:58:15 on the clone of this tab (`GRADE/860/landing/b1-baseline.log`): its end line is read by the chain of the end.
- The 48th row was seen red on the source of main ALONE after the record of before round 1 was committed (`red-on-main-860-row48.log`): red by its first key, as every row is.
- The list of mutants of the piece is in the kit (`GRADE/860/mutants-list.ts`: 43 mutants; `mutations.ts --check` at `8f3bd427`: every text found once). The walk is not run at this line.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
