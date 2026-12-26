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
| (none before round 1) | | | | | |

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

## Round 1

(not yet)

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** (to come)
- **Sweep:** (to come)
- **Mutations:** (to come)
- **Typechecks:** (to come)
- **Landing:** (to come)
