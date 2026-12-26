# RECORD-853 — the record of the run of saved views with blocks (#853)

The history of the rounds of `SPEC-853-saved-views.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-18 | MAJOR | Every line under Evidence reads "(to come)": the walk of the mutants, the full unit suite and the sweep are not run; the three typechecks ran with no exit code written | fixed after round 2 (the runs of the end, made before round 3), closed round 3 |
| F-2 | 1 | C-3 | MINOR | The guard of the code `t` asked `fboundp` alone: a builtin passed (`tcar:View: `) and a number threw the error of `fboundp`; neither named the command and the table | fixed after round 1, closed round 2 |
| F-3 | 1 | C-6 | MINOR | A filter standing on a view none of whose blocks selects a task kept the line of the view, which C-6 did not say; no row pressed the case | fixed after round 1, closed round 2 |
| F-4 | 1 | C-8 | MINOR | No row pressed Tab or Space on a row of the second block, nor did the playbook | fixed after round 1, closed round 2 |
| F-5 | 1 | C-10 | MINOR | Three of the four ways back of the rule of the cursor had no row | fixed after round 1, closed round 2 |
| F-6 | 1 | C-11 | MINOR | The row of the buffer with no state behind it pressed no `j` and no `k` before `g` | fixed after round 1, closed round 2 |
| F-7 | 1 | C-5 | MINOR | The face `help-heading` of a header was read in the editor of the process alone: the playbook stripped every colour of the screen | fixed after round 1, closed round 2 |
| F-8 | 1 | C-14 | MINOR | The manual said "a view of one block draws no header" twice and never said the rule of Q-10 (the blocks counted are those the view defines) | fixed after round 1, closed round 2 |
| F-9 | 1 | C-4; Q-14 | MINOR | The count of the title line is the count of the scan, not of the rows of the view: a view whose block selects nothing says `(7 tasks)` | answered in the spec (Q-14): the count of the scan |
| F-10 | 1 | C-13 | MINOR | The census of the spec said 15 functions in the module of M-x at the head; it holds 17 then, 18 after the fix | fixed after round 1, closed round 2 |
| F-11 | 1 | C-17 | MINOR | M-14 says every row is red on main and stops there: by their first errors 32 of the 38 are red at the setup, where the views of the fixture are defined, and their body is never reached (the correction is M-24) | fixed after round 1, closed round 2 |
| F-12 | 1 | C-1 | MINOR | A run with a hyphen in the match string of a block is one tag only while the scan knows it: the meaning of a block can change with what the files hold | answered in the spec (Q-18) |
| F-13 | 2 | C-10 | MINOR | No row pressed the filter or R with a task drawn in two blocks and the cursor on its second row; the second filter of the row of C-9 read no cursor | fixed after round 2, closed round 3 |
| F-14 | 2 | C-1 | MINOR | Two refusals the criterion names had no row: a header of several lines, and a header that is not a string | fixed after round 2, closed round 3 |
| F-15 | 2 | C-17 | MINOR | The record named 38 rows red on main; the file held 44, and the six added after round 1 were named nowhere (the line is M-26) | fixed after round 2, closed round 3 |
| F-16 | 2 | C-18 | MINOR | The prompt of round 2 said 46 mutants where the list holds 60: its counter read one shape of line and missed the fourteen a helper makes | fixed after round 2, closed round 3 |
| F-17 | 3 | C-3 | MINOR | A text before the colon that is not a whole form (`t(:View: `) threw the error of the reader, which names neither the command nor the table, though the docstring said such a text throws nothing | fixed after round 3 |
| F-18 | 3 | C-18 | MINOR | The content check had no line under Evidence | fixed after round 3 (the line under Evidence) |
| F-19 | 3 | C-17 | MINOR | M-26 named 46 rows red on main; the file held 47: the row added for the four mutants that stood was not seen red there (the line is M-28) | fixed after round 3 |
| F-20 | 3 | C-7; C-16 | MINOR | The measures on the copy of the file of the user were made before the two rebases; the criteria named the first main alone; a search of the census answered 2 at the head (the lines are M-29 and the commit of the spec) | fixed after round 3 |

## Measured before round 1

The head of main is `9f819d8b4` (the branch starts there; nothing of the piece is built). The
measures are made in an editor of the process (`GRADE/853/probes/measure-main-853.test.ts`: nothing
asserted, one line by fact), each file run alone through `scripts/run-bounded.ts` with a private
HOME, TMPDIR and socket. The clock was read at 16:17 on 2026-12-26; the lock of the machine was
free; the load of the machine was 5.61, 8.47 and 13.52 (one, five and fifteen minutes) when the
first run began, and was not read in the runs after. The log of the run that ended whole is
`GRADE/853/logs/measure-main-4.log` and its facts are in `GRADE/853/logs/measure-main.txt`. Three
runs before it ended before their end (a dotted pair the reader refuses, written without a catch; a
text taken for a list of lines; an insert into a buffer read-only) and prove nothing.

- **M-1 The census on main, by the searches the spec names:** the module of the datatable holds 222
  defuns, 26 defvars, 60 names exported, 24 keys, 12 commands `(interactive)`, 16 comparisons
  `string=` of the buffer current against the one name of the buffer, 24 calls of
  `markdown-datatable-drop-count`; the module of M-x holds 15 defuns and 6 defvars; NO command of
  `src/tlisp/core` declares a string spec (`rg -n '\(interactive "' src/tlisp/core` answers comments
  alone); 48 names of a history; 5 categories with a list of styles of their own; 5 annotators of
  the marginalia; 3 tables that answer `list-from-start`; the frozen inventory of the markdown
  functions holds 390 names, 221 of the datatable; the ceiling of `test/unit/interactive.test.ts`
  is under 400. Observed by the searches, each run once on `9f819d8b4`.
- **M-2 The reader takes no dotted pair.** `(length '("To Refile" . "todo"))` answers
  `Unexpected character '.'`; `tokenizer.ts` has no token for a dot alone. `'(("To Refile" "todo")
  ("Next" "next"))` reads as a list of two lists of two strings (`length` 2, `length` of the first
  2). The form of the issue and of the RFC cannot be read: a block is a list of two strings (Q-9).
- **M-2 `(string= "x" nil)` throws** (`string= requires string arguments`): a name that may be nil
  is asked with `null` before it is compared. `(hashmap-set h k v)` answers a NEW hashmap and leaves
  the first as it was. A defun whose only parameter is `&optional` is called with no argument (nil)
  and `invoke-command` gives it the list it is given (none: nil; one: the string).
- **M-3, M-4 The interactive spec of M-x as it stands.** With `(interactive "sView: ")` declared by
  a command of the probe: M-x opens (`M-x `, the state `mx`); after Enter on the command the
  minibuffer opens again with the prompt `View: `, the input empty and the table
  `minibuffer-empty-table` (no candidates); a name typed and Enter give the command `("gtd"
  *scratch*)`; Enter on the EMPTY input gives it `""`. The state of a prompt holds `prompt`, `input`,
  `table`, `require-match`, `history`, `accept-function`, `selection`, ….
- **M-5 M-x today with a name typed after the command.** `markdown-datatable gtd` typed in the
  prompt of M-x: no candidate answers the whole input (`[]`); Enter leaves the prompt open with
  `M-x `: the name of a view cannot be given in the prompt of M-x (require-match).
- **M-6 A table no module exports.** `completing-read` with the name of a table that is not bound
  throws at the call (`Undefined function: probe-853-no-such-table`); no prompt opens.
- **M-7 The default view on main.** On the fixture of two files of seven tasks (the tables of
  SPEC-852), 80 columns: 10 lines with the final empty one — `Datatable: <the folder> (7 tasks)`, a
  blank line, then the seven rows from line 2 to line 8, the cursor on line 2; the rows
  `(first line, last line, the file, the line of the task)`: `(2 2 daily.md 0) (3 3 note.md 2)
  (4 4 daily.md 1) (5 5 note.md 0) (6 6 daily.md 3) (7 7 daily.md 2) (8 8 note.md 1)`. After `q`
  the buffer is gone, the rows are empty, and the keymap stays attached by the NAME of the buffer.
  On the COPY of the file of the user (made at 16:16:27, equal by `cmp`, sha-256 `2a4080b3da5646a9`
  …): 51 lines, 39 rows, the cursor on line 2; the lines are kept in
  `GRADE/853/papers/default-view-on-user-copy-main.txt` (never committed) for the guard of C-7.
- **M-8 The default view follows the state list on main.** Under the states `(doing todo)` the rows
  are `daily.md:3`, `daily.md:0`, `note.md:2`; under NO state at all the view says `No task: no
  heading of these files carries a state tag ().` A default view fixed at the load of the module
  would not follow (Q-13).
- **M-9 A buffer of the view with no state behind it.** A buffer created under the name `*Datatable*`
  after `q` is read-only (the flag is kept by the name), in the mode `fundamental`, and the keymap
  of the name is bound in it; in it `j` moves and `g` builds the view again (7 rows) and `q` closes
  it. A buffer a saved workspace brings back is healed by `g` on main: the piece keeps that (C-11).
- **M-10 The doors of a buffer.** `buffer-create` makes the buffer and does not show it;
  `buffer-kill` of the buffer shown shows another buffer; `member` over `buffer-list` answers a
  buffer that is there.
- **M-11 The line of a face.** `buffer-set-face-line` takes `(start end "help-heading")`; a face
  that is not one is refused and the message names the nine faces: `help-heading`, `help-link`,
  `help-path`, `help-count`, `help-mode-name`, `help-key`, `help-text`, `help-note`, `error`.
- **M-12 The file of the user (a copy, read and copied, never written):** 330 lines, 15,480 bytes,
  86 headings; the tags of its headings `todo` 35, `landed` 34, `tmax` 8, `doing` 4, `parked` 3; no
  heading with a state tag carries another tag. So on this file the block `todo/FILE=…` of the issue
  is `todo`, and blocks over `tmax` and `parked` select NO task (their headings carry no state).
- **M-13 The playbooks of the pieces before.** Six playbooks open the view by the keys of M-x
  (`datatable-826`, `851`, `852`, `860`, `862`, `900`): each writes the name of the command and ONE
  Enter, then expects the view. A spec that asks the view adds one Enter to each (Q-11).

- **M-14 RED ON MAIN, by name (C-17).** The file of the piece, `test/unit/markdown-datatable-853.test.ts` (38 rows),
  run alone on a disposable copy of main `9f819d8b4` (by `git archive`; the file copied in): **0 pass, 38 fail — every
  row red.** The log: `GRADE/853/logs/red-on-main-2.log` (the run began under the lock of DT907, the load of the
  machine read at 220 before it); the paper that names each row and its first error: `GRADE/853/red-on-main.txt`. A
  first run of the file as it was before two rows were joined (`red-on-main-1.log`) answered 37 red and ONE GREEN: the
  row "the default view follows the list of the state tags" pinned what main does already (M-8); it was joined to THE
  GUARD, so that no row of the change is green on main.
- **M-15 THE GUARD on the copy of the file of the user, at the head (C-7, C-16).** The measure of M-7 run again at
  the head (the tree of the worktree with the piece, `GRADE/853/logs/measure-head.txt`), and on a disposable copy of
  main by the same probe (`measure-main-tree-1.log`): the default view draws **51 lines on each, equal from line 2 to
  the end** (`cmp`), and the first lines equal with the private folder of the measure aside — the papers:
  `GRADE/853/papers/default-view-on-user-copy-main.txt` and `-head.txt` (never committed). The copy of the user is
  that of 16:16:27 (sha-256 `2a4080b3da5646a9` …), read and copied, never written. On the fixture the row THE GUARD
  pins the lines of main and is green at the head (`GRADE/853/logs/r7-853.log`).
- **M-16 A saved view on the copy of the file of the user (C-16).** At the head (`GRADE/853/logs/measure-head-views-head.txt`,
  17:59): the view `gtd` of five blocks — To Refile `todo`, Doing `doing`, Tmax `tmax`, Parked `parked`, Landed
  `landed` — opens `*Datatable: gtd*`: **54 lines; two blocks are drawn: `To Refile (35)` on line 2 and `Doing (4)` on
  line 47**; the other three select no task (their headings carry no state tag, M-12) and are not drawn; one blank
  line parts the two blocks (lines 1 and 46); the cursor on line 3; `End` goes to line 53, `Home` to the first row;
  `Enter` on a row of the second block opens the copy on its heading (the line under the cursor begins with a mark
  of heading). The view `tasks` opened by its name opens `*Datatable*`: 51 lines, 39 rows. The paper of the screen:
  `GRADE/853/papers/gtd-on-user-copy-head.txt` (never committed).
- **M-17 Through the client door of the harness (C-15).** `tmax-use/tests/datatable-853.tmax-use.ts` green:
  `GRADE/853/logs/e2e-p6.log` (33 s under the lock of DT907; the load of the machine read at 220 before a run of the
  same file and not in it). Its screens are kept under `GRADE/853/e2e-out-p6/artifacts-*/`: the prompt `View: ` with
  `tasks` and `gtd` under the input line; the view `gtd` with `To Refile (2)`, `Next (2)`, `Done (1)` and no
  `Waiting For`; the view `both` with a star on each of the two rows of one task. Five runs before it were red by the
  hand of the tab (a boolean read as `t` where the door answers `true`; a prompt read after it closed; a buffer named
  by its path) — the measures `GRADE/853/logs/measure-main-4.log`, `e2e-m-client-*.log` and `e2e-m-client-4` name the
  facts. The six playbooks of the pieces before gain one Enter: not run at the head when this line was written.
- **M-18 The census at the head (the searches of the spec, run once on the tree of the worktree with the piece):**
  the module of the datatable holds 250 defuns (222: thirty added, two gone — `markdown-datatable-ensure-buffer` and
  `markdown-datatable-row-of-task`), 31 defvars (26: the name of the default view, the views, the view current, the
  buffer shown, the state kept), 65 names exported (60), 24 keys, 12 commands `(interactive)`; NO comparison `string=`
  of the buffer current against the one name of a buffer is left (16): the reader `markdown-datatable-in-view-p` is
  asked in their place; the 24 commands of the keys begin with `markdown-datatable-enter`. The module of M-x holds 17
  defuns (15) and exports 10 names (9: `interactive-spec-parse`). One command of `src/tlisp/core` declares a string
  spec; the spec takes five codes. 48 names of a history; 5 annotators; 4 tables that answer `list-from-start` (3);
  the frozen inventory of the markdown functions holds 418 names (390). The callables of the editor: 1839 (1833),
  `test/unit/tlisp-repl-393.test.ts`.
- **M-19 A slip of the tab, said here.** The probe of M-7 writes the lines of the default view on the copy of the
  user to a paper; run at the head it WROTE OVER the paper of main (the name of the paper was fixed in the probe):
  the rule "a log is never written over" was broken for a paper. The paper of the head was put under its own name; the
  paper of main was made again by the same probe on a disposable copy of main (M-15); the probe now refuses a paper
  that is there. The copy of the file of the user was never touched.

- **M-20 What the rows of the pieces before found at the first head (`aeed2a118`; the batch of eleven files,
  `GRADE/853/logs/batch-2.log`, run under a load of 300 to 394).** Twenty-eight rows were red by their time (the
  bound of five seconds of bun under that load): every one was green when its file ran alone at a load under 30
  (`GRADE/853/logs/batch-3.log`, `batch-4.log`). Four were red by what they received:
  1. **A defect of the piece** (a row of piece 1: "a tag outside the list is a scope tag, never a state, until the
     list names it"): with the default view OPEN, a change of the list of the state tags and a new opening left the
     rows of the old list — the default view was built when the view took the module and kept as it was. The view is
     read again at each build now (`markdown-datatable-render`), and THE GUARD has the row: the list changes while
     the view is open, `g`, the rows are theirs.
  2. The row of piece 0 (#826) that pins the signature of the command in the source: `(&optional name)`.
  3. and 4. The two rows of the real terminal of #900: the view opened by M-x with ONE Enter; they wait for the frame
     of the prompt of the view and press Enter again.
  `markdown-module-boundaries` is red on main too (SPEC-852, "Out of this piece").
- **M-21 After the repair, alone, at a load under 30** (the lock of DT907 still held): the unit file of the piece 38
  pass; the files of pieces 0, 1, 2, 2b, 2c and of the list under the prompt green (`batch-3.log`: 55, 31; `batch-4.log`:
  49, 31, 51, 72); the six playbooks of the pieces before, each with the Enter of the prompt of the view: green
  (`GRADE/853/logs/e2e-r1e-826.log` … `e2e-r1e-900.log`, 7 to 15 s each).

- **M-22 The rebase.** On 2026-12-26 at 18:40 the branch was rebased on `origin/main` `6dc3a200c` (one commit of
  docs: RFC-065, #913; `git diff --name-only 9f819d8b4..6dc3a200c` names `docs/rfcs/` alone: no file of the piece).
  The commits renamed: `aeed2a118` → `fb1827bfa`, `69e779a5c` → `c06725df3`, `f2d39b1ee` → `a2106fa1e`,
  `c66ffe547` → `533541b9f`. The red on main (M-14) was read on `9f819d8b4`: the code of main did not change.

- **M-23 A correction of M-22.** M-22 says that the rebase was made "at 18:40": the hour was written before the clock
  was read. The clock read 18:28 after the push of the rebased branch: the rebase was made at about 18:26.

- **M-24 A correction of M-14 (finding 11 of round 1).** M-14 says that the 38 rows of the file are red on main `9f819d8b4`; it does
  not say WHERE each is red. Read again in `GRADE/853/red-on-main.txt`, by the first error of each row: 28 are red at the setup that
  defines the views of the fixture (`markdown-datatable-define-view "gtd" "GTD"`), 4 at another setup that defines a view (rows 16,
  17, 19, 22): 32 of the 38 never reach their body on main. Six are red in their body: 2 (`markdown-datatable-view-of`), 8 (the parse of
  the code `t`), 10 (the message that names the table), 14 (`markdown-datatable-buffer-name-of`), 21 (the default view asked by its
  name) and 38 (the section of the manual). THE GUARD is row 20, red at the setup by design (M-14 says so). So the red on main proves
  that every row needs what the piece adds; for 32 rows it proves no more, and what they pin is read by the walk of the mutants at the
  end (each mutant killed by the rows that see its behaviour).
- **M-25 The second rebase.** On 2026-12-26 at 19:29 the branch was rebased on `origin/main` `1652d5ebd`: main had moved by the landing of
  #907 (the prompt of the tags, sixteen commits), whose delta SHARES files of code with the piece: `datatable.tlisp`, the frozen
  inventory, the manual and its `.info`, `command-docstrings-429`, `tlisp-repl-393`, the rows and the playbooks of #860 and #900. So the
  lighter set is NOT the tab's: the whole chain runs on the rebased head. Four files conflicted in the commit of the code: the export of
  the module (both lists kept: the annotator of #907, the five names of the piece), the two inventories (the callables 1834 on main, 1840
  at the head; the row S-4 of `command-docstrings-429` counts the 1840) and `tmax.info` (the file of main taken and built again from the
  merged source by `makeinfo --no-split`). The frozen inventory holds 423 names (395 on the new main, 418 at the first head). The commits
  renamed: `fb1827bfa` → `660f267b0`, `c06725df3` → `017034490`, `a2106fa1e` → `cfcfb47be`, `533541b9f` → `3141cb66b`,
  `0943031b7` → `3839a6bf2`, `56824e8a4` → `280943c2a`. The playbook of #907 opened the view with ONE Enter: on the rebased tree it is
  red (`GRADE/853/logs/e2e-r2-907-red.log`: "expected the view") and green with the Enter of the prompt of the view (`e2e-r2-907.log`); the
  unit file of #907 opens the view by a call in code and asks nothing: 38 pass (`rebase2-907.log`), as the file of the piece (38 pass).
- **M-26 RED ON MAIN, by name, the file as it stands after round 2** (finding 4 of round 2; the six rows added after round 1 are rows 9, 21, 25, 37, 38 and 39 at the head). The file of the piece (46 rows) run alone on a disposable copy of main `1652d5ebd` (by `git archive`; the file copied in by `ONE_COPY`): **0 pass, 46 fail — every row red** (`GRADE/853/logs/red-on-main-r2.log`, 21:25, the load of the machine 7). By the first error of each row: 40 are red at the setup that defines a view of the fixture (`markdown-datatable-define-view`), six in their body — 1 (`markdown-datatable-view-of`), 7 (the parse of the code `t`), 9 (a builtin taken for a table: the row received `car requires exactly 1 argument`), 13 (`markdown-datatable-buffer-name-of`), 21 (the default view asked by its name) and 45 (the section of the manual). The eight rows added after round 1 are red on main as the first 38 are; for those that reach only their setup, what they pin is read by the walk of the mutants.
- **M-27 The census at the head that lands** (`16cf650ed`; the searches of the census of the spec, run once on the tree of the worktree; beside each, the same search on main `1652d5ebd`): the module of the datatable holds 255 defuns (222 on the first main; 250 at the first head: the fix of round 1 added none, the landing of #907 its five), 31 defvars (26), 66 names exported (60; 65 at the first head and the annotator of #907), 24 keys, 11 commands `(interactive)` and one string spec (12 on main); NO comparison of the buffer current against the one name of a buffer (16); 24 commands of the keys begin with `markdown-datatable-enter`. The module of M-x holds 18 defuns (15) and 6 defvars, and exports 10 names (9). One command of `src/tlisp/core` declares a string spec; the spec takes five codes. 48 names of a history (48); 4 categories with a list of styles of their own (4 on this main, with the search of the census: the first measure said 5); 6 annotators of the marginalia (6: the one of #907); 4 tables that answer `list-from-start` (3); the frozen inventory of the markdown functions holds 423 names (395), 253 of the datatable; the callables of the editor 1840 (1834), `test/unit/tlisp-repl-393.test.ts` green (`GRADE/853/logs/r2-census.log`).
- **M-28 RED ON MAIN, by name, the file of 47 rows** (finding 3 of round 3). The file as it stands at `3880a0c54` (47 rows) run alone on a
  disposable copy of main `1652d5ebd` (`GRADE/853/logs/red-on-main-r3.log`, 00:50 on 2026-12-27): **0 pass, 47 fail.** By the first error of
  each row: 41 are red at the setup that defines a view, six in their body — rows 1, 7, 9, 13, 21 and 46.
- **M-29 The measures on the copy of the file of the user, again at the head that lands** (finding 4 of round 3; the same copy of
  2026-12-26 at 16:16, sha-256 `2a4080b3da5646a9` …, read and copied, never written; the user's file itself is not read by a row).
  **The default view** (`GRADE/853/papers/default-view-on-user-copy-head-3880a0c5.txt`, `logs/measure-default-2.log`): 51 lines. **A
  control made now on the new main**: the same probe on a disposable copy of main `1652d5ebd` (`papers/default-view-on-user-copy-
  main-1652d5ebd.txt`, `logs/measure-default-main-1652d5ebd.log`): 51 lines. `cmp` from line 2 to the end: **the head and the new main
  are EQUAL; the new main and the first main (`9f819d8b4`, the paper of M-15) are EQUAL**; line 1 differs by the private folder alone.
  **The view `gtd`** of five blocks (`papers/gtd-on-user-copy-head-3880a0c5.txt`, `logs/measure-head-views-2.txt`): 54 lines; `To Refile
  (35)` on line 3 and `Doing (4)` on line 48; no other block drawn; `cmp` from line 2 to the end: EQUAL to the paper of the first head
  (M-16).
- **M-30 The third and the fourth rebase.** On 2026-12-27 at about 04:10 the branch was rebased on `origin/main` `f3f3c5e84` (the landing of
  #908, the prompt buffer of a program: 26 commits) and at about 04:55 on `47bc8fb1a` (the landing of #931, the word completion:
  17 commits). Each delta shares with the piece NO file of code: the manual and its `.info`, and files of inventories
  (`command-docstrings-429` and `tlisp-repl-393`; the fourth also `special-forms-428`). So the LIGHTER SET is the tab's (the
  decision of the lead of 2026-12-18 at 23:25): the files that can see both, alone; the sweep once; the typechecks — not the whole
  suite again. The callables of the editor: 1846 at the head (1840 on the last main; the six of the piece). The commits renamed, by
  their subjects and their names at the head that lands: the module and its rows `6dce23947`; the spec and its record `516c436ad`;
  the repair of the first head `d907f326e`; M-20 and M-21 `94d0ed2df`; the Status and M-22 `db68ae7fe`; M-23 `7392a5f73`; C-6
  `fa823b24a`; the census `b0bf7da78`; the three points under Open `a917c9445`; the manual `ae9cf7883`; the fix of round 1 `e72d62d0d`;
  the playbooks `f51552130`; the record of round 1 `822c3c7e4`, then `45fdf2cad`; the rows of the doors `47986c96b`, then `14d8e1acc`;
  the rows of round 2 `2aadc8fd7`; the record of round 2 `5c7ad5ff3`; the rows of the four mutants `4255293cb`; the Evidence
  `cc3cccc44`; the fix of round 3 `9dfe801e9`; the spec at the head `e725905dc`; the decisions `c8b31c330`; the record of round 3
  `562883fd5`. **Two slips of the tab in the rebases, said here.** (1) In the second, the line of the callables in `tlisp-repl-393`
  got the clause of #907 twice and no clause of the piece; since the third it is main's own line, the clause of the piece first. (2)
  In the third, the script that resolved the three conflicts of `command-docstrings-429` kept the lines BETWEEN them at the end of
  the file: the file failed between its rows (`ReferenceError: GONE_OF_445 is not defined`, `GRADE/853/logs/lighter-b.log`) and
  `typecheck:test` answered exit 2 (`lighter-typecheck-test.log`). It was rebuilt from main's own file with the three changes of the
  piece; in the fourth rebase the tree held the right file before the commit of that repair, which had nothing left to add. Since:
  a conflict is resolved from main's own text, and the file is read afterwards as `git diff <main> -- <file>`, which must hold the
  hunks of the piece alone.

## Round 1 — 2026-12-26

- **Head:** `56824e8a4` (before the second rebase; since M-25: `280943c2a`). **Grader:** glm-5.4[1m] (headless, read only; `GRADE/853/round-1/grade.log`: start 19:07:09, end 19:18:06, exit 0).
- **The evidence of the live half, on that head** (`GRADE/853/logs/round-1-*.log`, one take of the lock 18:57:59 to 19:05:22, the load of the machine 6 to 13): the three typechecks exit 0 (`round-1-typecheck-src.log`, `-test.log`, `round-1-typecheck.log`, run by hand at 18:56); 21 unit files, each alone through `scripts/run-bounded.ts`: every one exit 0 (`round-1-unit.log`: the file of the piece 38 pass, then 826 55, 851 49, 852 31, 860 51, 862 72, 900 31, tags-840 52; `round-1-papers.log`: 23, 25, 7, 12, 32, 15, 19, 17, 9, 28, 6, 6, 3); the file of the piece once under a temp folder of 133 bytes: 38 pass (`round-1-long-853.log`); the seven playbooks, each 1 passed (`round-1-e2e-853.log`, `-826`, `-851`, `-852`, `-860`, `-862`, `-900`). `GRADE/853/round-1/SUMMARY.md` is read from those logs by `summarize.ts 1`.
- **Verdict:** C-1 to C-17 MET (eleven with a finding MINOR); C-18 NOT MET — its runs are not made. `GRADE: 8/10`.
- **Coach:** glm-5.4[1m] (`GRADE/853/round-1/coach.log`: start 19:18:19, end 19:27:30): twelve lines by finding and three MEMBER (C-11: `R`, `Tab` and `Space` in the buffer without a state; C-2: the selection of the prompt at its start; C-4: no numbers of lines).
- **Classes:** a guard that asks less than the criterion says (F-2: the code); a criterion that says less than the code does, on a case no row presses (F-3); keys and ways of a rule a criterion names with no row (F-4, F-5, F-6, MEMBER-1, MEMBER-2, MEMBER-3); a measure read where the criterion does not put it (F-7); a sentence of the manual said twice and a rule not said (F-8); papers not read again at the head (F-10, F-11); points for the user asked again (F-9, F-12).
- **Fix after round 1 (the tab), on the tree rebased by M-25:**
  - F-2: `interactive-spec-table-bound-p` asks three things of the text before the colon: it reads as ONE symbol (`symbolp`, and `symbol-name` gives the text back), a function is bound under it, and a module of the editor exports it (`interactive-spec-table-exported-p`, over `module-list`). The refusal says "names a completion table that no module exports". A builtin, a function the init file alone defines and a number are the error at the call now, naming the command and the table: the row was RED before the fix (`GRADE/853/logs/r1-fix-1.log`: `car requires exactly 1 argument`). Q-19 says so. The commit `48df076a5`.
  - F-3: the sentence of C-6 (`52e481a1e`); the row pins the lines of the view `waiting` under the filter `doing` (`Filter: doing (0 of 0 tasks)`).
  - F-4: a row presses Space then Tab on `note.md:0` in the second block of `both`: the other window holds that file on its heading; after Space the cursor is on the first line of the same task, as the view is drawn in the narrower window; after Tab the buffer current is the file. A first draft of the row went BACK to the view and read line 8: the turn redraws the view at the width of its half window and the rows wrap (`GRADE/853/logs/probe-tab-853b.log`); the row reads the line of the task by its rows, not a number.
  - F-5: a row presses `t` three times in `both`: the task keeps one block (the cursor on its one row: 6), leaves the view from the second row of the list (the cursor on the row at the same place: 6), leaves it from the last row (the cursor on the first row: 3). Two expectations of mine were wrong before the right ones (`r1-fix-2.log`, `r1-fix-3.log`, `r1-fix-4.log`): the place of the cursor was counted from 1, not from 2; the last row was `daily.md:2`. The code was right each time.
  - F-6 and MEMBER-1: the row of the buffer without a state presses `j` and `k` on line 0 and on the stale header, then `R`, `Tab` and Space: the cursor does not move, no prompt opens, no window is split, the status is `No task on this line`, and the files of the folder are compared before and after.
  - F-7: the playbook keeps a capture with its colours (`datatable-853-gtd-colours.json`) and reads that the lines of the view which carry bold are its three headers, in their order (`9c53dff78`).
  - F-8: the manual says the rule of the header once, and that the rule counts the blocks the view defines; the row of the manual reads the phrase; the `.info` built again (`d829f3430`).
  - F-9 and F-12: answered under Open, Q-14 (the count in the title line) and Q-18 (`e2f505b9d`); Q-19 is added with them.
  - F-10: the census of the spec (`692dc3577`): 18 functions at the head.
  - F-11: the line M-24.
  - MEMBER-2 and MEMBER-3: the selection of the prompt of the view is -1 at its start and 0 (`tasks`) after the arrow down; `line-numbers` is not among the minor modes active in `*Datatable: gtd*`.
  - **The file of the piece holds 41 rows; green at `48df076a5` with the manual** (`GRADE/853/logs/r1-fix-5.log`: 41 pass, then `r1-fix-manual2.log`: 41 pass). The playbook of the piece with its capture: 1 passed (`e2e-r1-fix-853c.log`). The three typechecks after the fix: exit 0 (`r1-fix-typecheck-src.log`, `r1-fix-typecheck-test2.log`, `r1-fix-typecheck-whole.log`).
- **Tokens (bytes / 4):** prompt 16075, spec 6821, verdict 1920, coach 2861 (its prompt 9920).

## Round 2 — 2026-12-26

- **Head:** `90a1f3635`, on main `1652d5ebd` (the second rebase, M-25). **Grader:** glm-5.4[1m] (headless, read only; `GRADE/853/round-2/grade.log`: start 21:05:57, end 21:12:02, exit 0).
- **The evidence of the live half, on that head** (`GRADE/853/logs/round-2-*.log`; one take of the lock, waited behind the chain of COMINT908 from 19:58 to 20:59, held 20:59:15 to 21:05:16, the load of the machine 6 to 9): the three typechecks exit 0 (`round-2-typecheck-exits.log`: at `1e4266386`, and `typecheck:test` again at `cab6606ba` and `90a1f3635`); 22 unit files, each alone through `scripts/run-bounded.ts`: every one exit 0 (`round-2-unit.log`: the file of the piece 44 pass, 826 55, 851 49, 852 31, 860 51, 862 72, 900 31, 907 38, tags-840 52; `round-2-papers.log`: 23, 25, 7, 12, 32, 15, 19, 17, 9, 28, 6, 6, 3); the file of the piece under a temp folder of 133 bytes: 44 pass; the eight playbooks (the one of #907 among them), each 1 passed (`round-2-e2e-853.log`, `-826`, `-851`, `-852`, `-860`, `-862`, `-900`, `-907`).
- **Verdict:** F-2 to F-8, F-10 and F-11 closed; C-1 to C-17 MET (three with a finding MINOR); C-18 NOT MET. `GRADE: 8/10`. The grader named the deadlock of the plan of the tab: the walk, the suite and the sweep waited for a 9 that needs them. They run before round 3.
- **Coach:** glm-5.4[1m] (`GRADE/853/round-2/coach.log`: start 21:12:46, end 21:16:51): four lines by finding and four MEMBER (C-8: the space bar on the second row of a task of two blocks; C-9: g under a filter with the cursor in the second block; C-6: a block left with no row by the filter while another draws; C-13: the census at the head).
- **Classes:** keys and ways of a rule a criterion names with no row (F-2, F-13 with MEMBER-1 to MEMBER-3); a refusal with no row (F-3, F-14); papers not read again at the head (F-4, F-15; MEMBER-4); the runs of the end (F-1).
- **Fix after round 2 (the tab):**
  - F-13, MEMBER-1, MEMBER-2, MEMBER-3: four parts of the rows of the piece (`16cf650ed`). A task that two blocks select with the cursor on its SECOND row: the filter `tmax` keeps it in both blocks and the cursor stays on line 7; `g` under that filter keeps it there; `R` moves it to another file, it is drawn in both blocks still (the second row of Todo, the first of Tmax) and the cursor is on the row of Tmax. The space bar on that second row: the other window holds its file and the cursor is on its second row as the half window draws them. The filter `completed`: Todo is left with no row and is not drawn while Tmax draws. **The code was right: no line of it changed.** I had read `markdown-datatable-draw` as reading the rank on the plain path alone; the accept of the refile draws with keep AND with the task, so the rank is read there: the row of the refile was green at the head. Three expectations of mine were wrong first (a file of the fixture still holding a task an earlier step of the same row had added; the line of a task moved by that; a prompt that opens with the filter standing): `GRADE/853/logs/r2-fix-1.log`, `r2-fix-2.log`, then green `r2-fix-3.log` (46 pass).
  - F-14: a header of two lines and a header that is not a string are refused, the part named (`16cf650ed`).
  - F-15 and MEMBER-4: the lines M-26 and M-27.
  - F-16: the counter of the prompt now reads the two shapes of the list (60).
  - **A slip of the tab, said here:** twice a commit of the rows was made while `typecheck:test` answered exit 2 (two cells typed without their mark): the command chained the commit to an `echo`, not to the exit of the check. The commit was not pushed; the cells were marked, the check answered exit 0 (`r2-fix-typecheck-test3.log`) and the commit was amended. Since: a commit stands in the `if` of the exit of the check.
  - The three typechecks at `16cf650ed`: `typecheck:test` exit 0; the two others unchanged since `90a1f3635` (no file of `src` changed); they run again in the chain.
- **Tokens (bytes / 4):** prompt 19999, spec 7418, verdict 1447, coach 1875 (its prompt 10063).

## Round 3 — 2026-12-27

- **Head:** `e7fd3e85d` (the Evidence of the first chain in the record). **Grader:** glm-5.4[1m] (headless, read only; `GRADE/853/round-3/grade.log`: start 00:33:32, end 00:43:18, exit 0).
- **The evidence of the live half, on that head** (`GRADE/853/logs/round-3-*.log`, run outside the lock: one file and eight playbooks are not heavy; the load of the machine 8 to 9): the three typechecks exit 0 (`round-3-typecheck-exits.log`); the file of the piece 47 pass (`round-3-unit.log`), and once under a temp folder of 133 bytes: 47 pass (`round-3-long-853.log`); the eight playbooks, each 1 passed (`round-3-e2e-853.log`, `-826`, `-851`, `-852`, `-860`, `-862`, `-900`, `-907`).
- **Verdict:** F-1, F-13, F-14, F-15 and F-16 closed; **C-1 to C-18 MET**; four findings MINOR. **`GRADE: 9/10`. The loop stops at its first 9: no round 4.**
- **Coach:** `none` (a round at the bar).
- **Classes:** a guard that asked the reader before it could refuse what the reader cannot read (F-17: the code); papers not brought up to the head that lands (F-18, F-19, F-20).
- **The decisions of the user** (a dialog of the lead, 2026-12-27 at 01:19; the block "THE USER DECIDED" of the order of the tab): "Ask which view (Recommended)", "Several at once (Recommended)", "Marks belong to one view (Recommended)", "Hide the empty block (Recommended)". All as built: nothing changes in the code. The other points stand as built, on the recommended option. Written in the spec (`f24b5094f`): under "Decisions of the user", and under Open one line by point.
- **Fix after round 3 (the tab):**
  - F-17: `interactive-spec-table-bound-p` asks the reader under `condition-case`; a text the reader cannot read (a form not whole, a string not closed) is refused as a table no module exports, the message naming the command and the table (`3880a0c54`). The row was RED before the fix (`GRADE/853/logs/r3-fix-2.log`: the status received `[TL0001] Unmatched opening parenthesis`) and green after it (`r3-fix-3.log`: 47 pass; with it `interactive-spec-839`, `command-docstrings-429`, `description-rules-447`, `interactive`: green). The docstring said the truth again.
  - **A change of the code after the chain makes the runs of the end again**: the walk `w3` and the chain `c3` ran on `f24b5094f` (the Evidence below). The list holds 61 mutants: X6 is the new class.
  - F-19: the line M-28. F-20: the lines M-29, and the spec brought up to the head (`aa2678819`: C-7 and C-17 name the new main beside the first; the census names the search that gives the twenty-four commands of the keys). F-18: the line "Landing" under Evidence.
  - The three typechecks at `3880a0c54`: exit 0 (`r3-fix-typecheck-src.log`, `-test.log`, `r3-fix-typecheck.log`).
- **Tokens (bytes / 4):** prompt 18508, spec 7455, verdict 1193, coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

The runs of the end were made on 2026-12-26 and 27, on `3bfa978ef` (the head of the chain; the commits after it
change the spec and its record alone). Their logs are under `GRADE/853/` (not committed). Each number here is read from its log.

- **Full unit suite:** ONCE, under the lock (the chain `c2`, taken 23:15:58 on 2026-12-26; the suite from 23:15:58 to
  00:12:08; the load of the machine 8 at its start and 45 at its fifth minute). `GRADE/853/landing/c2-chain-suite.log`: 10,842 rows
  across 530 files — 10,797 pass, 10 skip, 1 todo, **34 fail**; 56 min 9 s; its own last line `# exit 1`. **Compared by name**
  with the baseline of `f87d1ea52`, the nearest ancestor of main that has one under `tmax-lead-captures/baselines/`
  (`c2-compare-f87d1ea5.log`, run by hand at 00:21 after the take, since the script under it stopped before it): **24 AS ON MAIN,
  10 NEW by name, 8 GONE.** The ten NEW are in seven files, none of the piece: `completion-at-point-client-807` (1),
  `completion-key-905` (1), `confirm-empty-answer` (1), `definition-source-426-real` (1), `hscroll-497-client` (4),
  `key-names-448` (1), `repl-completion-client-839` (1) — rows of the real client and of time. **Each of the seven files ran
  alone, on the branch (`logs/c2-new-on-branch.log`) and on a clone of main `1652d5ebd` (`logs/c2-new-on-main.log`), at a load
  under 11: all seven exit 0 on BOTH** (13, 18, 14, 2, 24, 14 and 10 pass on the branch; 13, 18, 14, 2, 24, 14 and 10 on main). So
  no name is the piece's: the ten were red by their time in the suite, under its load. The tool of the baseline did not run
  them alone itself: its tree must stand at the sha of the baseline, and the clone stands at the head of main. The 24 AS ON MAIN
  stand in `confirmation-mediate` (8), `hscroll-497-client` (3), `tlisp-reference-469` (2), `special-forms-428-real` (2),
  `markdown-module-boundaries` (2: red on main too, SPEC-852), and one each in `test-core-bindings-split`,
  `server-test-exit-regression`, `save-as-mode-detect`, `read-only-operators`, `helpful-rich-help`,
  `editor-fixture-isolation` and `agent-state-manifest-811b`.
- **Sweep:** ONCE, under the same take (00:12:08 to 00:19:10). `GRADE/853/landing/c2-chain-sweep.log`: **72 passed, 1 failed**;
  7 min 2 s; its own last line `# exit 1`. The failure is `eval-47-tabs-viewport-misc.yaml`, the step "when run inside the
  tmax repo the github remote resolves": **#344, open since 2026-11-24**, red in a linked worktree (the record of #907, "The end",
  has the control: the same step 1 passed in a plain clone whose origin is the GitHub URL). Not the piece's: `git diff
  --name-only 1652d5ebd..3bfa978ef -- src` names two modules of T-Lisp alone.
- **Mutations:** the walk was made BEFORE the round that grades it, not after a 9 (finding 1 of rounds 1 and 2: C-18
  cannot wait for a 9 that needs it). The list holds **60 mutants** (`GRADE/853/mutants-list.ts`; `--check` before
  each walk: every find found as the list holds it, every mutated file parsed by the real parser, no parenthesis dropped). **The
  walk `w1`** (ONE take, 21:35:14 to 22:02:37 on 2026-12-26, on `f6398275f`; the load 76 at its start, 9 at its end;
  `logs/walk-w1-run.txt`, one log by mutant `logs/walk-w1-<id>.log`): the control 46 pass; **56 KILLED, 4 STOOD** (K2, K3, K10,
  K12), no run ended by a bound, none that did not end whole, the tree clean after it. Each kill was read with `read-walk.ts w1`:
  a row RED BY WHAT IT RECEIVED, never a row ended by the bound of five seconds of bun. The four stood for want of rows (j and k on
  a header or a blank line where the cursor is put by code; End and X pressed at once after a switch of buffer by code): the rows
  are `3bfa978ef`, and between the two heads no file of `src` changed. **The walk `w2`** (ONE take, 23:14:04 to 23:15:58, on
  `3bfa978ef`): the control 47 pass; **the four KILLED**, each by one row (`read-walk.ts w2`). **So each of the 60 mutants was
  killed by a row red on what it received.** A proof of the walker by hand before the walks, outside the lock and under a load of
  66 to 273, had D6 with 16 rows red and every one ended by the bound: no kill (`logs/walk-proof1-D6.log`); the reader tells the
  two apart since.
- **Typechecks:** the three, `typecheck:src`, `typecheck:test`, `typecheck`: **exit 0** at `3bfa978ef` — run by hand at 00:20
  to 00:21 on 2026-12-27, AFTER the take: the script under the take stopped at its line of the typechecks (`BUN: unbound
  variable`: a variable escaped once too many in the script written the hour before; the lesson of #907 on a script written in
  the minute before a lock). `GRADE/853/landing/c2-chain-typecheck-src.log`, `c2-chain-typecheck-test.log`,
  `c2-chain-typecheck.log`, the exits in `c2-typechecks-by-hand.txt`. And again at the head of this record: the line under.
- **The chain `c1`, CUT:** it began at 22:02:38 on `f6398275f`, queued behind the walk before the walk was read, two minutes
  after four mutants stood; the tab ended it (its shell, then the runner of its suite, by pid after their start times were read;
  the lock was given back at 22:05:01). It proves nothing; its logs stay under `GRADE/853/landing/c1-*`. Two servers of tmax that
  its suite had started were ended by pid, their private folder and their sockets read first.
- **The runs made AGAIN on the head that lands** (the fix of F-17 changed the code after `c2`; the head `f24b5094f`: the code of `3880a0c54`, the spec and its decisions; the commits after it change the record alone). **The walk `w3`** (ONE take, 02:50:23 to 02:53:46 on 2026-12-27; the load 6): the control 47 pass; the six mutants of the module of M-x, X1 to X6, **KILLED**, each by rows red on what they received (`read-walk.ts w3`). **So the list holds 61 mutants and each is killed**: 55 in `w1` and `w2` on heads whose module of M-x differs from the head that lands by the fix of F-17 alone, and the 6 of that module in `w3`. **The chain `c3`** (ONE take, 02:53:47 to 03:55:31; the load 13 at its start): **the suite** (`GRADE/853/landing/c3-chain-suite.log`) 52 min 59 s: 10,842 rows across 530 files — 10,797 pass, 10 skip, 1 todo, **34 fail**; `# exit 1`. **Compared by name** with the baseline of `f87d1ea52` (`c3-compare-f87d1ea5.log`, run by hand at 03:56 after the take): **21 AS ON MAIN, 13 NEW by name, 11 GONE.** The thirteen are in eight files, none of the piece: `buffer-default-directory` (1), `completion-at-point-client-807` (3), `definition-source-426-real` (2), `hscroll-497-client` (3), `key-names-448` (1), `languages` (1), `run-bounded` (1) and `server-daemon-hardening` (1). **Each file ran alone on the branch (`logs/c3-new-on-branch.log`) and on the clone of main `1652d5ebd` (`logs/c3-new-on-main.log`), at a load under 11**: six exit 0 on BOTH (13, 2, 24, 14, 36 and 17 pass); `buffer-default-directory` (47 pass, 1 fail) and `languages` (35 pass, 2 fail) are red alone on BOTH by the same rows — the row `#374 … the daily note from a buffer in another folder`, and the two rows `SPEC-423 F2-3` — which are failures main `1652d5ebd` has itself and the baseline of an older main does not list. **So no failure of the suite is the piece's.** **The sweep** (`c3-chain-sweep.log`) 7 min 34 s: **72 passed, 1 failed**; `# exit 1`; the failure is the step of #344 again. **The three typechecks: exit 0** under the take (`c3-chain-typecheck-typecheck:src.log`, `c3-chain-typecheck-typecheck:test.log`, `c3-chain-typecheck-typecheck.log`: their names carry the word whole, for a form of bash stood in the script under `sh`), and the line of their exits in `c3-chain.log.part`. **Two faults of the script under the take, said here**: it stopped after the typechecks (`CLONE: unbound variable`: five variables of its block of the clone escaped once too many — the repair made after `c2` covered the line of the typechecks alone), so the compare ran by hand after the take; and the whole script under a take was never proven with its heavy steps replaced by nothing. The suite, the sweep and the typechecks — the heavy steps — ran under the lock as the order asks.
- **The LIGHTER SET after the third rebase** (`896ac91ae` on `f3f3c5e84`; ONE take, 04:31:36 to 04:46:29; the load 6 to 9; `GRADE/853/logs/lighter-a.log`, `lighter-b.log`, `lighter-e2e-*.log`, `lighter-sweep.log`, `lighter-typecheck-*.log`): 24 unit files, each alone — 23 exit 0 (the file of the piece 47 pass) and `command-docstrings-429` RED by the slip (2) of M-30; the eight playbooks 1 passed each; the sweep 72 passed, 1 failed (the step of #344), `# exit 1`; `typecheck:src` exit 0, `typecheck:test` exit 2 and `typecheck` exit 2: the same file.
- **The LIGHTER SET after the fourth rebase, on the head that lands** (`562883fd5` on `47bc8fb1a`; ONE take, 04:52:35 to 05:17:24; the load 15 at its start and 13 at its end; `logs/lighter2-a.log`, `lighter2-b.log`, `lighter2-c.log`, `lighter2-e2e-*.log`, `lighter2-sweep.log`, `lighter2-typecheck-{src,test,whole}.log`, `lighter2-typechecks.txt`): **30 unit files, each alone, every one exit 0** — the nine of the datatable (the file of the piece 47 pass), the two of the delta of #908, the thirteen of the inventories (`command-docstrings-429` 23 pass, `tlisp-repl-393` 25, `special-forms-428` 19, …) and the six of the delta of #931; **the eight playbooks, 1 passed each**; **the sweep: 72 passed, 1 failed**, 8 min 8 s, `# exit 1` — the step of #344 again; **the three typechecks: exit 0**. So what the two last deltas of main can reach is green on the head that lands, with the one failure that is not the piece's.
- **Landing:** the content check `bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD`: **exit 0** at `aa2678819` (00:54 on 2026-12-27) and run again JUST BEFORE the push of the landing, at the head pushed; the push and the head of main are written in the comment on #853 and in the line of Status of the spec at the landing.
