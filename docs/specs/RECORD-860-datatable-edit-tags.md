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

## After round 1 — the first chain of the end (e1), and what it found (2026-12-25, 02:57 to 05:24)

A fresh session of the tab took the piece at 02:57. Every log is under `GRADE/860/` (not committed).

- **The baseline `b1` of main `29449c88` was ended by the limit of the runner** (40 minutes; 01:58:15 to
  02:38:24): `make exit 1 … nothing is written`. The load of the machine read 73 while it ran. Two processes
  its receipt could not verify were gone at 02:57; no daemon of it was left.
- **Main had moved under the piece** (`git fetch origin main` at 02:57: `origin/main` is `817aa0d6`, 22
  commits after `29449c88`: the landing of #884 and a rule of `CLAUDE.md`; no file of the delta met a file of
  the piece). So the piece was REBASED FIRST, onto `817aa0d6`: the rebase was clean (`e14bcf78`, 21 commits;
  the files the piece changes were byte for byte those of `12124c47`), then the commit of the decisions Q-7
  and Q-10 (`1c25ed4d`). On that head, before the chain: nineteen files green, each alone — the piece 49,
  #852 31, #851 49, #826 55, #840 52, `command-docstrings-429` 23, `tlisp-repl-393` 25,
  `special-forms-428` 19, `chore44-baseline-inventory` 7, `editor-api-registry` 12, `description-rules-447`
  15, `variable-page-425` 32, `docstring-reader-448` 10, the two files the delta of #884 touched 45 and 39,
  `major-mode-docs` 3, `documentation` 18, `tlisp-reference-473` 3, `tlisp-reference-469` 30 — and the three
  typechecks exit 0 (`rebase-817aa0d6-files.log`, `typecheck-*-rebase-817aa0d6.log`).
- **The baseline `b2` of `817aa0d6` was ended by the limit a second time**, UNDER the lock (03:40:57 to
  04:21:05): the load averages read 22, 57 and 57 at 04:22 on 8 cores; their cause was not read. Nothing is
  written. The lead decided at 04:55 that no third baseline is measured by this tab.
- **The order of the runs on the lock**, by arrival: `b2` (02:59:45), the chain `e1` (03:10:56). `e1` took
  the lock at 04:21:05 on `1c25ed4d` and gave it back at 05:23:53. Its steps (`landing/e1-chain.log.part`):
  the walk 04:21:05 to 04:36:50; the sweep to 04:43:38; the suite to 05:23:52.
- **The walk** (`landing/e1-walk.log`, `logs/mutations-e1/`): the control GREEN (the rows of the piece 49
  pass, those of #851 49 pass, each file alone); **41 of 43 killed; W3 and P3 stood.** Each was measured
  before anything was written (`logs/probe-w3-p3-2/`, the rows `measures/w3-p3-rows.ts`, in a disposable copy
  of the head):
  - **W3 is a gap of the ROWS, not of the code**: W3 takes the comparison by name out of the write. The two
    rows that refused a changed line put a line that is NO heading on the scanned line, so the write was
    refused there without the name. With ANOTHER heading on the scanned line (a heading inserted above on the
    disk; a heading typed above in the buffer) the head refuses, and under W3 both probe rows went red
    ("Tags written to 1 heading"). Two rows were written, one by door (C-6, C-7); the file of the piece holds
    51 rows. W3 alone, on the rebased head that holds them, in the shape of the walk: KILLED (2 fail of 51;
    `logs/mutations-e1-w3-2/`).
  - **P3 is EQUIVALENT**: with the length of the input before the word not read, the clause after it still
    reads the last character of that input — for an empty input the read answers `""` (`(substring "" -1 0)`:
    no error), which is neither a blank nor a hash — so the empty word offers nothing. Under the mutant the
    rows stayed 49 pass. P3 is out of the list with this measure; the list holds 42 mutants.
- **The sweep** (`landing/e1-sweep.log`): 67 passed, **2 failed** in 407 s. One is `eval-47-tabs-viewport-misc.yaml`,
  at the step the record of #852 names red on main. **The other was NEW and real**: `datatable-851.tmax-use.ts`,
  "a key of the normal state fired inside the view". The playbook of piece 1 pressed `x` among the keys that
  change nothing in the view, and `x` marks a row since this piece. Run ALONE on both trees with the runner of
  each (`logs/e2e-e1-851-alone-branch.log`: 0 passed, 1 failed on the branch;
  `e2e-e1-851-alone-main-817aa0d6.log`: 1 passed on the tree of main). Fixed as the unit row of #851 was: the
  keys `i`, `d`, `:` and `v` are pressed; green alone on the rebased head (`e2e-e1-851-fixed-probe.log`). The
  playbook of the piece passed in the sweep.
- **The suite** (`landing/e1-suite.log`): 10,355 pass, 10 skip, 1 todo, **31 fail**, 10,397 rows across 516
  files in 2,414 s. No file of the piece and no file of the datatable is among them. The 31 by name are under
  "Evidence".
- **What did NOT run inside `e1`: the three typechecks and the compare by name.** The script the launcher
  wrote under the lock stopped at the line of the typechecks (`landing/e1-take.log`: `BUN: unbound
  variable`): the tab had rewritten that loop and left in it a name the inside script never had. So `e1` says
  nothing of the typechecks and nothing of the compare. The typechecks of the code that suite ran are those
  of the rebase (exit 0; the commit between the two changes the spec alone). The compare could not have run
  far in any case: no baseline stood. The launcher is corrected.
- **The rows of #341 and of #469 in the suite of `e1`** (two names of the 31) were read by their runs alone,
  with the other names: see "The full unit suite" under "Evidence".

## After round 1 — main moved again; the second rebase; the lighter set (2026-12-25, 04:55 to 07:00)

- **Main moved a second time**, to `ce3bf118` (the landing of #839, piece 3, item 4: a command that clears
  the REPL). Its delta shares FOUR files with the piece: `test/unit/command-docstrings-429.test.ts`,
  `test/unit/tlisp-repl-393.test.ts` (both pieces add to the same lines: main `tlisp-repl-clear`, the piece
  its names), `docs/tmax/tmax.texinfo` and the built `docs/tmax/tmax.info`. It holds no line of the datatable.
- **THE LEAD decided at 04:55** (the last block of `DT860-ORDER.md`, answering a `DT860: WAITING FOR THE
  LEAD` of 04:24): the LIGHTER SET on the rebased head — the files that can see both, alone; the three
  typechecks; the sweep once — and NOT the whole suite again; the whole suite of `e1` stands in the Evidence;
  no third baseline (the one of `ce3bf118` is the tab of #900's, read when it is written; each name it does
  not know red on main runs alone on both trees). This is the decision of the lead of 2026-12-18 at 23:25,
  read as it was for #811 piece 1b, #839 item 2 and item 4. The tab asked with that recommendation and went
  on at once on it.
- **The rebase was made first in a disposable clone** (`git rebase --onto ce3bf118 817aa0d6 1c25ed4d`: 22
  commits) while the suite of `e1` held the worktree. Its conflicts: the built `.info` at the commit of the
  manual and again at the fix of round 1 (main's copy taken at each, then the file BUILT again from the merged
  text: `makeinfo --no-split`, the way of `docs/tmax/Makefile`; the tool gives back the committed file of
  `ce3bf118` and of `1c25ed4d` byte for byte, and the build of the merged text holds the section of the edit
  of the tags and the section of the clear of the REPL); the two counting files at the commit of the
  inventories (both sides taken). The commits were then taken into the worktree (`git status --short` read
  first: no tracked file changed).
- **The commits after the rebase**, each through the hook of the tree (a clean index passes; a staged marker
  is refused by name): `be016014` the built `.info`; `4f364712` the two rows of W3; `efa96f3c` the playbook
  of #851; `574b9355` the titles of S-3 and S-4 of `command-docstrings-429` — they now say what the two lists
  HOLD at the head (295 commands, 1802 callables; on main `ce3bf118` the lists hold 292 and 1792, and their
  titles said 290 and 1785), each measured in a disposable copy (`logs/probe-counts-efa96f3c.log`,
  `probe-counts-ce3bf118.log`). The numbers this piece wrote in that title before (292, then 293 and 1795)
  were sums over prose that was short already, and S-4 had not been raised by the ten callables of the piece.
- **The lighter set on the rebased head** (`efa96f3c`, in the clone; `logs/lighter-ce3bf118-a.log`, `-b.log`,
  `typecheck-*-lighter-ce3bf118.log`): the nineteen files and the files that read what #839 changed
  (`repl-clear-839` 28, `repl-clear-client-839` 3, `manual-mode-keys-470` 6, `manual-keys-470` 6, `repl` 16).
  **23 of 24 files green** — the piece 51, #852 31, #851 49, #826 55, #840 52, the inventories 23, 25, 19, 7
  and 12, `description-rules-447` 15, `variable-page-425` 32, `docstring-reader-448` 10, the two files of
  #884 45 and 39, `major-mode-docs` 3, `documentation` 18, `tlisp-reference-473` 3, and the five of #839. The
  three typechecks exit 0. RED: `tlisp-reference-469` — ended by the limit of one file (ten minutes; 0 pass,
  0 fail). After `574b9355`: `command-docstrings-429` 23 pass, `tlisp-repl-393` 25 pass
  (`counts-titles-efa96f3c.log`), `typecheck:test` exit 0 (`typecheck-test-counts-titles.log`).
- **The sweep once on the rebased head** (`s1`, under the lock): its lines are under "The sweep" in the
  Evidence.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
 The logs are under `GRADE/860/` (not committed), copied outside the worktree at each safe point.

### The head that lands

The head that lands is on main `ce3bf118`, a fast-forward of `issue-860`. The piece was rebased TWICE under
the chain: from `29449c88` onto `817aa0d6` (clean), then onto `ce3bf118` (three conflicts, "the second
rebase" above). The suite of `e1` read `1c25ed4d`, on main `817aa0d6`. Between that head and the head that
lands there are: the delta of main `817aa0d6` → `ce3bf118` (nine files: the two counting files, the manual
and its `.info`, the module of the REPL, two new files of rows, the spec and the record of #839 — no line of
the datatable); and the commits of the piece after the chain — `be016014` (the built `.info`),
`4f364712` (the two rows of W3), `efa96f3c` (the playbook of piece 1), `574b9355` (the titles of S-3 and
S-4), `5ecb32b8` (this record), `e8dec98a` (the census of the spec), and the commit of the Status. **No line
under `src/` changed after the fix of round 1** (`git diff c8713316 HEAD -- src/` is empty). Measured at
the head that lands: the module holds 160 `defun`, 24 `defvar`, 23 keys, 11 `(interactive)`; the frozen
inventory of the markdown functions 328; the callables of the editor 1802, its commands 295 as the list of
S-3 holds them; the file of the piece 51 rows. The three typechecks exit 0 at `efa96f3c`
(`typecheck-*-lighter-ce3bf118.log`), `typecheck:test` again at `574b9355` (`typecheck-test-counts-titles.log`),
and the three at the head of the push (`typecheck-*-landing.log`).

### The rounds

Round 1 only: 9/10 at the bar (its section above: the tokens, the verdict). No second round: a 9 stops the loop.

### The mutation walk (`GRADE/860/mutants-list.ts`; the logs under `GRADE/860/logs/mutations-<name>/`)

| Walk | Head | Read |
|---|---|---|
| e1 (inside the chain) | `1c25ed4d` | the control green (49, 49); **41 of 43 killed; W3 and P3 stood** |
| W3 alone, after its two rows | `efa96f3c` | the control green (51, 49); **W3 KILLED** (2 fail of 51) |

- **W3 was a gap of the rows.** The two rows that refused a changed line put a line that is no heading on the
  scanned line. Two rows were written — a heading inserted above on the disk (C-6), a heading typed above in
  the buffer (C-7) — green on the head, red under W3 (`logs/probe-w3-p3-2/`), and W3 is killed by them. The code
  was not changed: it compared the name from the first build.
- **P3 is out of the list, measured EQUIVALENT.** With the length of the input before the word not read, the
  clause after it still reads the last character of that input; for an empty input that read answers `""`,
  which is neither a blank nor a hash, so the empty word offers nothing (`(substring "" -1 0)` answers `""`:
  `logs/probe-w3-p3-2/under-P3.log`, 3 pass under the mutant). The list holds 42 mutants from now on.
- The walk is not made again after the second rebase: the module is byte for byte what the walk read
  (`git diff 1c25ed4d HEAD -- src/tlisp/core/commands/markdown/datatable.tlisp` is empty), and its two files
  of rows ran alone at the head that lands (the rows of the piece with the two that kill W3).

### The sweep (once by head)

| Run | Head | Read |
|---|---|---|
| e1 | `1c25ed4d` | 67 passed, **2 failed** in 407 s: `eval-47-tabs-viewport-misc.yaml`, and `datatable-851.tmax-use.ts` — NEW, fixed |
| s1 (the lighter set) | `e8dec98a` | **68 passed, 1 failed** in 418.87 s: `eval-47-tabs-viewport-misc.yaml` |

- **The playbook of piece 1** was red in the sweep of `e1` by a claim this piece made false: it pressed `x`
  among the keys of the normal state that change nothing in the view. Alone with the runner of each tree:
  red on the branch, green on the tree of main `817aa0d6` (`e2e-e1-851-alone-branch.log`,
  `e2e-e1-851-alone-main-817aa0d6.log`). Fixed (`efa96f3c`: `d` where it pressed `x`), green alone
  (`e2e-e1-851-fixed-probe.log`) and in the sweep of `s1`. The playbook of the piece passes in both sweeps,
  with those of #826, #852 and #840.
- **`eval-47-tabs-viewport-misc.yaml`** fails at its step "when run inside the tmax repo the github remote
  resolves" (`"has-remote"` not found). Run ALONE on both trees with the runner of each
  (`e2e-s1-eval47-alone-branch.log`: 0 passed, 1 failed on the branch;
  `e2e-s1-eval47-alone-main-ce3bf118.log`: 0 passed, 1 failed on the tree of main `ce3bf118`): the same step.
  The records of #851 and #852 name it red on main. Its cause was not looked for here: no file of the piece is
  near a remote of git.

### The full unit suite (once: in e1)

| Chain | Head | Ran | Fail | By name |
|---|---|---|---|---|
| e1 | `1c25ed4d` | 10,397 rows across 516 files in 2,414 s | 31 (10,355 pass, 10 skip, 1 todo) | 24 in the baseline of main `ce3bf118`; **7 green alone on both trees; none NEW** |

- **The whole suite was run ONCE, in `e1`, on a head that is not the head that lands.** It stands here by the
  decision of the lead of 04:55: the head that lands differs from it by the delta of main and by commits that
  change no line under `src/`; on the head that lands ran the lighter set (below). The suite on the head that
  lands: `none` (that decision).
- **The baseline the names are read against** is that of main `ce3bf118`, measured by the tab of #900 from a
  log with a limit of three hours (`tmax-lead-captures/baselines/ce3bf118….json`: ran 10,379, pass 10,336,
  fail 32, 2,577 s). The suite of `e1` ran on a head whose base is `817aa0d6`; the names were ALSO read against
  the partial log of the suite of main `817aa0d6` (the run of `b2`, cut at forty minutes: 24 of the 31 are
  red in it) and against the baseline of `b7bafeb7`, the nearest complete one before (18 of the 31 are in it).
- **The 7 that are in no baseline** are rows of load in the suite: each is GREEN alone on both trees —
  `completion-at-point-client-807` ("the popup of the trigger appears on the frame that typed"),
  `hscroll-497-client` (`tab-g$-cut`, `tab-zl`), `process-ops` ("chunks arrive in order and the sentinel runs
  after ALL filter calls"), `reconnect-tui` ("a daemon that refuses the re-attach with a protocol mismatch is
  PERMANENT at once", "guard: two outages in a row", "an escape sequence that BEGINS under the banner"),
  `selection-colour-432` (S-7, the real path).
- **The runs alone** (`GRADE/860/alone.ts`: each file alone, the environment of the account inherited with a
  private `HOME`, `TMPDIR` and `TMAX_SOCKET`; the 18 files on the tree of main `817aa0d6` first,
  `e1-names-alone-main-817aa0d6.log`, 05:49 to 06:27 — the load averages read 32, 34 and 40 at its start —
  then on the branch `efa96f3c`, `e1-names-alone-branch-efa96f3c.log`, 06:28 to 06:51; the names compared
  whole, from the output of each run). Of the 31 names: **15 are red alone on BOTH trees** (the eight of
  `confirmation-mediate`, `buffer-default-directory`, `editor-fixture-isolation`, `helpful-rich-help`, the
  two of `markdown-module-boundaries`, `save-as-mode-detect`, `test-core-bindings-split`); **9 have no red name
  on either tree** (the seven above, `heavy-run`, and one of `reconnect-tui` — eight green on both, and
  `tlisp-reference-469`, ended by the limit on both); **6 are red on main alone and green on the branch** (the
  two of `definition-source-426-real`, `server-test-exit-regression`, the two of `special-forms-428-real`, one
  of `reconnect-tui`); **1 was red alone on the branch once and green alone on main once** (below).
- **`read-only-operators`, "after a refused operator the editor is as one that never got the keys"**, was red
  alone on the branch once (245.9 s) and green alone on main once. It is a row with a limit of 240 s that runs
  past it in a whole file and in a suite on MAIN as well: it timed out in the suites of main at `29449c88`
  (245.7 s, the log of `b1`) and at `817aa0d6` (245.6 s, the log of `b2`), it is in the baseline of
  `ce3bf118`, and in the suite of `e1` (246.8 s). BY ITS NAME, in a file of its own, it passed four times in
  about 25 s — twice on the branch, twice on the tree of main, one after the other
  (`ro341-branch-2`, `ro341-main-2`, `ro341-branch-3`, `ro341-main-3`). No file of the piece is near an
  operator in a read-only buffer. This is what was measured.
- **`tlisp-reference-469`**, "piece 5, the last names of the editor API: the signature line of an entry fits the
  form that names it": red in the suite of `e1` at 300,313 ms and in the baseline of `ce3bf118`. Alone with the
  whole file it did not end within ten minutes on EITHER tree (exit 124, 0 pass, 0 fail); it passed once alone
  at the first rebased head in 303,086 ms (`rebase-817aa0d6-files.log`). Its 48 names are fixed and none is of
  this piece.
- The load of the machine (the one, five and fifteen minute averages on 8 cores), read at: 02:57 — 9, 10 and
  30; 03:10 — 11, 10 and 17; 04:22 — 22, 57 and 57; 04:24 — 11, 42 and 51; 04:55 — 27, 26 and 25; 05:15 —
  39, 37 and 32; 05:49 — 32, 34 and 40; 06:55 — 7, 18 and 35. It was not read during the suite of `e1` (04:43
  to 05:23); its causes were not read at any time.

### The lighter set on the head that lands (the decision of the lead of 04:55)

- **The files that can see both, alone** (`lighter-ce3bf118-a.log`, `-b.log`, in a clone of the rebased head
  `efa96f3c`; 05:15 to 05:43): the nineteen files of the first rebase and the files that read what #839
  changed. **23 of 24 green**; the one red is `tlisp-reference-469` (ended by the limit of one file: in the
  baseline of main, above). After the last change to a file of rows (`574b9355`): `command-docstrings-429` 23
  pass, `tlisp-repl-393` 25 pass (`counts-titles-efa96f3c.log`). **A file red alone on the rebased head that
  is not in the baseline of main would have stopped the landing: there is none.**
- **The three typechecks**: exit 0 (`typecheck-src-`, `typecheck-test-`, `typecheck-whole-lighter-ce3bf118.log`),
  and at the head of the push (`typecheck-*-landing.log`).
- **The sweep once**: `s1`, 68 passed, 1 failed (above).

### The baselines of main

- `29449c88` (`b1`): ENDED BY THE LIMIT of a suite in the runner (40 minutes, 01:58 to 02:38, under a load of
  73) — `nothing is written` (`landing/b1-baseline.log`).
- `817aa0d6` (`b2`): ENDED BY THE LIMIT a second time, under the lock (03:41 to 04:21; the load averages 22,
  57 and 57 at 04:22) — `nothing is written` (`landing/b2-baseline.log`). The lead decided that this tab
  measures no third one.
- `ce3bf118`: measured by the tab of #900 from the log of a suite with a limit of three hours — ran 10,379,
  pass 10,336, fail 32, 2,577 s. It is the baseline the 31 names of `e1` are read against.

### The rebases (a rebase renames the commits: `rules/specs.md`)

| First name (before any rebase) | Name at the head that lands | Subject |
|---|---|---|
| `b61cdc5a` | `aa79b2b2` | `test: a row pins the clearing of the marks by an answer that changes nothing…` |
| `8feab4d0` | `e9baf42b` | `docs(specs): SPEC-860 — C-13 says when the marks are cleared…` |
| `fc037976` | `126e513d` | `docs(specs): RECORD-860 — what was measured before round 1 is whole…` (the head of round 1) |
| `e66e280b` | `b8c45d0e` | `docs(specs): SPEC-860 — the sentence of Q-5 agrees with C-4…` |
| `8f3bd427` | `c8713316` | `fix: round 1 of the datatable, piece 2b (the seven findings, all MINOR)…` |
| `12124c47` | `6f14002d` | `docs(specs): RECORD-860 — round 1 written…` |

The shas in the table of findings and in the sections before "After round 1" are the first names; the
subjects are whole in `git log`. The content of every commit is that of its first name: the rebase onto
`817aa0d6` was clean, and the rebase onto `ce3bf118` touched the built `.info` and the two counting files alone.

### The rows seen red on the previous commit (C-19)

As measured before round 1 (M-9): on the SOURCE of main `29449c88` 1 green of 47, on the TREE of main **0
green of 47** (`red-on-main-tree-860.log`); the playbook red on both; the 48th row red by its first key
(`red-on-main-860-row48.log`). The three rows added after (the one of F-1 and F-5, the two of W3) are rows of
behaviour the module of main does not have: the file is red there by its first key, as every row was.

### The file of the user (C-18)

`~/Documents/md-journal/tmax-task.md` was read and COPIED; the file of the user was never written. M-1 and
M-8: the edit on a copy of 01:52 compared line for line — four lines differ of 282, the six headings edited
hold what an independent reader says their answer writes. The file is living (three states were copied in
one night); the copy is named by its hour.

### What the piece does not make

- A second round: `none` (a 9 stops the loop). A coach: `none` (the coach runs in a round below the bar).
- The whole unit suite on the head that lands: `none` — the lighter set is the decision of the lead of
  2026-12-18, answered for this piece at 04:55; the whole suite ran once, in `e1`.
- The compare by name of a suite on the head that lands: `none` (same decision); the 31 of `e1` were read
  by name against the baseline of `ce3bf118` and by runs alone on both trees.
- A third baseline of main by this tab: `none` (the decision of the lead).
- A terminal in a pseudo-terminal driven for this piece: `none`. The keys `t`, `x` and `X` are pressed by
  `handleKey` in the rows of the unit file and through the client door of the harness in the playbook.
- A real client on the copy of the file of the user: `none` (M-8 drives an editor of the process).

### The content check

`bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD`: exit 0 at the head of the push, just
before it (`GRADE/860/logs/content-check-landing.log`). Every commit of the piece after the first rebase was
made through the hook of the tree.

### The slips of the tab in the chain of the end (each was corrected before the push)

- A commit was typed with `--no-verify`, so the hook did not run; it was made again through the hook at once,
  unpushed (`6350ee7b` became `1c25ed4d`).
- The inside script of the launcher was edited by the tab and left with a name unbound there: the three
  typechecks and the compare did not run inside `e1`. The launcher is corrected; nothing is claimed for them
  inside `e1`.
- Two numbers in the titles of S-3 and S-4 were sums over prose that was short already (292, then 293 and
  1795; the lists hold 295 and 1802): corrected by a measurement (`574b9355`).
- The playbook of piece 1 was believed untouched by the piece before the first sweep; the sweep found it red
  (it pressed `x`). The unit row had been adapted; the playbook had not.
- Two wrong git commands inside a disposable clone (a name that is no ref of a clone; a reset before the
  status was read); a file written beside the worktree (removed by its exact name); a reader that compared
  names cut at 200 letters and matched nothing (read again from the whole output); a probe row that read the
  prompt before `t` opened it (its own red, corrected).
- The sweep leaves two entries in the working folder (`daily/`, `test-markdown-full.tex`): untracked, never
  staged, removed at the clean.
