# SPEC-862 — the datatable, piece 2c: refile (`R` moves a heading with its whole subtree to a file of the folder set, chosen in the minibuffer; marked rows together) (the issue of the refile)

Status: done — grade 9 at round 3 (2026-12-25, glm-5.4[1m]); landing on main on 2026-12-26; branch `issue-862`, built from main `d5e203bf` and rebased three times, the last on `f87d1ea5` (the record, the sections of the rebases)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-862-datatable-refile.md` beside this file. This file changes only when the
goal, a criterion, a decision, the census, a point under Open, a point under "Out of this piece"
or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In the datatable view, `R` opens the minibuffer for a DESTINATION: a file of the scanned folder set,
or `file :: heading`. The list of the files is under the input from the start, through the door of
the minibuffer that SPEC-900 landed; after `::` the list is that of the headings of the file. Enter
MOVES the heading with its whole subtree — its notes and its subtasks — to the destination: at the
end of the file, or at the end of that heading, where its level becomes the destination's level plus
one. The task keeps its tags; in the `tasks` view it changes file, so it moves in the sort. Rows
marked with `x` refile together. A file a buffer of the editor holds is changed in its buffer, which
stays with changes not saved; a file no buffer holds is written on the disk, and a destination at
the end of such a file is appended. Refile moves the text and nothing else: a file is not a tag. The
logic is T-Lisp; nothing of TypeScript is added.

## Decisions of the user

- 2026-12-23 at about 03:10: "also what about 'refile'" → "file it" (a message; the model is org's
  `org-refile`). The design above is the lead's proposal, accepted by the user's "file it"
  (RFC-063, section 16.4).
- "let each piece land separately so that I can use it as things land" (a message; this piece lands
  alone).
- 2026-12-23 at about 03:02: the table of the keys of the mode names `R` (refile) and says that
  nothing saves the file from the view: "The view edits tags only; the file is the truth."
  (RFC-063, sections 16.1 and 16.4).
- 2026-12-25 at 00:55: "Into the open buffer (Recommended)" — said of the edit of the tags (SPEC-860),
  to the question "When that task's file is open in the editor with changes you have not saved,
  where should the tag change go?"; the option said: "The heading changes in the open buffer, and the
  file is written only when you save it. Nothing is saved behind your back." The lead reads it as
  holding for the refile too (Q-1): the piece is built on that reading and the lead tells the user.
- 2026-12-25 at 03:09: "Write hidden rows too (Recommended)" — said of the edit of the tags (SPEC-860):
  "A row you marked stays marked even when a filter hides it". The refile reads it the same way
  (C-12).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | **The key.** `R` is a key of the view, bound in the keymap of the buffer under the name a press gives, to ONE command, `markdown-datatable-refile`. The keymap holds twenty-four keys of its own; the take-over leaves `R`; the page of the help has one line by key; the doc of the mode names the refile. Outside the view the command says `Not in the datatable` and opens nothing; on a line that is no task and with nothing marked it says `No task on this line` and opens nothing | `test/unit/markdown-datatable-862.test.ts`: the rows of the keymap (twenty-four), of the key pressed, of the help page, of the doc; the rows of #851, #852 and #860 that pinned twenty-three are rewritten to twenty-four; `tmax-use/tests/datatable-862.tmax-use.ts` presses the key |
| C-2 | **The prompt.** `R` opens the minibuffer: the editor goes to the mode `mx` with the focus `command`; the buffer of the view stays shown behind with its mode. BEFORE any key, the list of the FILES of the folder set is under the input, cut to the room (SPEC-900, C-7): every file the last build read, each once, in the order of the folders and of their files, spelled as the rows spell a file (its path from the folder of the set); the input is empty and no row is under the cursor. The prompt line reads `Refile: `; with rows marked, `Refile 3 rows: `; when a file of the rows is not open in the editor it says how many, before the move: `Refile (1 file not open in the editor: no undo): `; when a marked row stands under another marked row: `Refile 2 rows (1 row under them goes along): `. In the list, a file a buffer holds is shown alone; a file no buffer holds carries `not open: no undo`. `C-g` and `Escape` cancel: no file, no buffer, no mark and no row of the view changes, and the cursor of the view is where it was | the same unit file: the rows of the open, of the list at the opening (the candidates, their order, their display, their annotation; the selection), of the prompt line (one row; rows marked; files not open; a row under another), of the cancel; the playbook: the list read before a key |
| C-3 | **The completion.** A text typed narrows the files: fuzzy and case-insensitive over the spelling, the matched part highlighted; the value of a candidate is the spelling. After the first `::` of the input the part before it names a file (blanks around it are not read) and the part after it names a heading of that file: the candidates are then the headings of that file as the scanner reads them (outside every fenced block; each name once, in the order of the file; a heading with a state and one without alike), the list whole — no part matched, no row under the cursor — while the part after `::` is empty, and narrowed, fuzzy and case-insensitive over the name, as that part is typed; the value of a candidate is `file :: name`, its display the name; `Tab` puts the value under the cursor into the input. A part before `::` that names no file of the set offers none. The headings of a file are read ONCE for a file while the prompt is open — from the buffer that holds it, else from the disk — never at each key: a file of 5,000 lines costs about 150 ms to scan (the record, M-1) | the same unit file: the rows of the candidates for an empty input, a narrowing, a case, a text that names no file; the rows after `::` (the list whole; the order; a name once; a heading inside a fence not offered; a narrowing; the value; a file not of the set); the row that counts the readings of a file while `::` is typed (a builtin of the TEST's editor answers for the primitive, and its calls are counted); the row of `Tab` through the minibuffer |
| C-4 | **The answer, read.** `(markdown-datatable-parse-refile "<answer>")` answers `("ok" <the path of the file> <the name of the heading, or nil>)` or `("no" why)`. It is refused, with why naming the cause: an answer that is empty; a file that names no file of the set; a spelling that two files of the set share (Q-10); `file ::` with no name after it (Q-15); a name no heading of that file has. At the door (Enter) three refusals more, which need the rows: the destination is the file of a row (nothing moves, the marks stay); a file of the rows or the destination cannot be read; a heading of the rows is not the one the view scanned, or a buffer that holds one of the files is read-only (C-13). Every refusal says why on the prompt, which opens again with the answer as the input; nothing moves; the marks stay; the refused answer is taken off the history | the same unit file: the rows of the parse (each shape taken; each refusal with its cause), of the refusals through the minibuffer (the message; the prompt open again; the files, the view and the marks unchanged), of the history |
| C-5 | **What moves.** The subtree of the heading: from its line to the line before the next heading OUTSIDE every fenced block whose level is the same or higher; when there is none, to the end of the file. Its notes and its subtasks go along, byte for byte, and a line of hashes inside a fenced block is no heading: it moves as text and ends nothing | the same unit file: the rows of the move of a heading with notes, a subtask, a heading without a state and a deeper heading under it; of a subtask that does NOT move when an organising heading of the same level stands between; of a block fenced; of a heading that is the last of the file; the file after compared line by line with what the tables of the fixture say |
| C-6 | **Where it lands: the end of the file.** The answer names a file alone: the subtree lands AFTER the last line of the file (before the empty line that is the final newline of the file, when it has one). A blank line parts it from the line before when there is one and it is not blank; the subtree never lands with blank lines at its end. The level of the heading is unchanged. A file that did not end with a newline still does not | the same unit file: the rows of a destination with a final newline and without, empty, ending with blank lines, whose last line is not blank; the level unchanged |
| C-7 | **Where it lands: under a heading.** The answer is `file :: heading`: the first heading of that file with that name, outside every fenced block. The subtree lands at the end of THAT heading's subtree (the line before the next heading of the same or a higher level; else the end of the file); a blank line parts it from the line before and from the line after, whenever there is one and it is not blank. The heading's level becomes the destination's level plus one, and every heading under it keeps its distance from it: each is shifted by the same difference, none past six marks and none under one. The indent of the line and what follows its marks stay as they were | the same unit file: the rows of the place (the end of the subtree of the heading; before the next heading of the same level; at the end of the file), of the blanks around, of the level (deeper; higher; a subtask shifted with it; a heading at six marks; an organising heading under the task shifted too) |
| C-8 | **The source after the move.** The lines of the subtree are gone from its file and nothing else changes: every line before and every line after is as it was. The blank lines that stood before the heading go with it and the blank lines that stood after it stay (Q-9); when nothing but blank lines stands after it — it was the last of the file — those go too, and the file ends as it ended (with its final newline, or without). A file left without a task is left as it is: never deleted, never emptied of its other text | the same unit file: the rows of the source (a heading between two others; the first of the file; the last; blanks before and after; a file that holds the subtree alone) compared line by line with the tables of the fixture; the rows of the ending (a final newline kept; none added) |
| C-9 | **Where the move goes.** A file a buffer of the editor holds is changed in ITS BUFFER, under whatever spelling the file was opened: the buffer keeps its changes NOT SAVED and the disk is not written under it. A file no buffer holds is written on the disk. The view never saves a file. A source open with changes not saved asks nothing: the move is made in its buffer, as any edit is (Q-3). A destination at the end of a file no buffer holds is APPENDED: the other lines of the file are not rewritten (`append-file`, and no write of the whole file); any other write to a file no buffer holds writes the whole file | the same unit file: the rows of the source in a buffer (the buffer changed and not saved; the disk as it was), of the destination in a buffer, of the four pairs (each of the source and the destination in a buffer or not), of the source open with changes not saved, of the append (builtins of the TEST's editor answer for `append-file` and for `write-file-content`: the one is asked, the other is not) |
| C-10 | **The undo.** A move through a buffer is ONE step of the history of that buffer: the source and the destination are two steps, in two buffers; every row of one buffer is one step. `u` in that buffer gives its lines back at once and redo makes the move again. A file no buffer holds has NO undo in this piece: the prompt says, before the move, how many of the files of the rows are not open in the editor, and the list says of each destination file whether it is open (C-2) | the same unit file: the rows of the history (the count before and after; the source; the destination; two rows of one buffer are one step; undo; redo), of the prompt and of the list |
| C-11 | **The view after the move.** The scan the view keeps is read again from the text of each file that changed — its buffer, else the disk — and the view is drawn from it: the row stands under its new file at its new line, its subtasks under it with their lines and their depth; the rows of the source after the cut stand at their new lines; every other row is as it was. The first line names a buffer not saved, as after the edit of the tags. The cursor is on the row of the FIRST task refiled. A filter that keeps the row no more hides it, as after any change | the same unit file: the rows of the view (the row under its new file; its place in the sort; its subtasks; the rows after the cut in the source; the other rows; the cursor; the first line; a filter standing) |
| C-12 | **Marked rows refile together.** `x` on rows, then one `R`: every marked row moves to the destination, in the order they were marked; the marks are cleared after the move. Rows of one file are one edit of that file. A row marked that stands UNDER another marked row moves once, with the outer row: it is not taken on its own, and the prompt says how many go along (Q-4). With rows marked, `R` on a row that is not marked refiles the marked rows alone. Rows marked that the filter keeps out of the view are refiled too | the same unit file: the rows of two marked rows (in two files; in one file, at their order in the destination; one edit of the file), of the marks cleared, of a row under another (moved once; the prompt; the status line), of `R` on a row not marked, of rows not shown |
| C-13 | **Nothing moves on a refusal; a failure loses nothing.** Each heading of the rows is read AT THE MOVE, from the buffer that holds its file or from the disk, and compared with the one the view scanned (its name): when the file changed there since the view was built, the WHOLE refile is refused — in every file — and why names the file and the line, with what ends the refusal. A read-only buffer that holds one of the files refuses the whole refile. Everything is checked before the first write. Then the destination is written first and the sources after: a write that fails between the two leaves the text in both places and in none lost. The marks stay after a refusal and after a cancel (Q-7) | the same unit file: the rows of the heading changed on the disk (another heading on the line; a line that is no heading), of the heading changed in a buffer, of two files where the second refuses (nothing moves in the first), of the read-only buffer, of the marks kept, of the order of the writes (builtins of the TEST's editor answer for the two primitives of the write and for the edit of a buffer: the names of the files, in their order) |
| C-14 | **The status line after the move.** `Refiled: 1 heading to note.md`; `Refiled: 2 headings to tmax.md`; under a heading: `Refiled: 1 heading to tmax.md (under Work)`; when a file of the move is a buffer not saved: ` (in 2 buffers not saved: save them, then g reads the files again)`; when a row went along with another: ` (1 row under them went along)`. The file is named as the rows spell it | the same unit file: the rows of the status line in each case |
| C-15 | **The history.** The destinations that moved something are kept under `markdown-datatable-refile-history`: `M-p` and `M-n` walk them in a later prompt. An answer that was refused, or that moved nothing, is taken off | the same unit file: the row that moves, opens the prompt again and walks the history; the rows of the refusals |
| C-16 | **The logic is T-Lisp.** Nothing of TypeScript is added. The primitives the module asks are those the editor had: for the refile `read-file-content`, `write-file-content`, `append-file`, `buffer-replace-range`, `buffer-insert`, `buffer-switch-silent`, `buffer-read-only-p`, `undo-begin` and `undo-commit`; none is new. The commands that enter M-x are twelve: the eleven before and `markdown-datatable-refile`; each has the docstring a command must have | the ten files of the inventories green at the head (`GRADE/862/logs/r2-inventories-2.log` (the green after the fix of round 1)): `test/unit/editor-api-registry.test.ts`, `test/unit/chore44-baseline-inventory.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`; and the rows that read every docstring: `test/unit/variable-page-425.test.ts`, `test/unit/description-rules-447.test.ts`, `test/unit/special-forms-428.test.ts` |
| C-17 | **The manual.** The chapter of the datatable gains the key in its table of keys and a section on the refile: the destination and its two forms, the completion, what moves, where it lands and at what level, what becomes of the source, where the move goes (a buffer, or a file no buffer holds — appended at the end of the file), the undo, the marked rows; its examples name no path of a user's journal; its `.info` is built from it | the row of the manual in `test/unit/markdown-datatable-862.test.ts`; the rows of the table of the keys of #851 and #860; `test/unit/manual-mode-keys-470.test.ts`, `test/unit/manual-keys-470.test.ts`, `test/unit/major-mode-docs.test.ts` green |
| C-18 | **Measured through the client door of the harness.** `tmax-use/tests/datatable-862.tmax-use.ts`: `R` opens the prompt and the list of the files is on the screen before a key, under the input line and above the status line; a destination taken with the arrows and `Tab`, then Enter: both files on the disk hold the move, compared with a copy kept before; the row stands under its new file and the cursor is on it; `R` under a heading changes the level; two rows marked refile together and the marks are cleared; a file open in a buffer is changed in its buffer and `u` gives its lines back in one step; Escape changes nothing | `tmax-use/tests/datatable-862.tmax-use.ts` green |
| C-19 | **The file of the user, and the cost on a large file.** On a COPY of `~/Documents/md-journal/tmax-task.md` (read and copied, never written), a refile of a heading with its subtree: every line of the copy that is not of the subtree is equal before and after, in the source and in the destination. The cost on files of 5,000 lines: the destination appended without a rewrite of its other lines; the time of each step read with the lock free and written in the record `(record)` | the record, the measures |
| C-20 | The rows of the change are SEEN red on the source of main `d5e203bf`, by name `(record)` | the record, "Measured before round 1" |
| C-21 | At 9: the mutation run once (every mutant killed, or a survivor measured equivalent); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the three typechecks; the content check `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The keys of the prompt of the destination

| Key | Does |
|---|---|
| `Down`, `Up`, `C-n`, `C-p`, `PageDown`, `PageUp` | move in the list, as the door of SPEC-900 lands them; from no row, the first |
| `Tab` | the value under the cursor into the input (`daily.md`, or `daily.md :: Work`); the prompt stays open |
| `Enter` | with a row under the cursor, the refile to that value; with no row, to the input as typed (an empty input is refused: nothing moves) |
| `M-p`, `M-n` | the destinations that moved something before |
| `C-g`, `Escape` | cancel: nothing changes |

No key is bound by this piece in the prompt: they are bound in `minibuffer-dispatch-key` (`Enter` is
the name of the key; `RET` is no key).

## The census of each class

The counts of main are read on `d5e203bf` (pieces 1, 2, 2b and the list from the start landed); the
counts of the piece are read again at the head that goes to round 1 and at the head that lands (the
record).

| Class | Count | Where the list comes from |
|---|---|---|
| The functions of the module of the datatable | 161 on main → at the head: the record (the functions of the refile, most of them not exported; the names are the lines the regenerated `.chore44-baseline/markdown-fns.txt` adds) | `rg -c '^\(defun ' src/tlisp/core/commands/markdown/datatable.tlisp` |
| The variables of the module of the datatable | 24 on main → 26 at the head: the headings of a file read for the prompt, and the name of the history | `rg -c '^\(defvar ' src/tlisp/core/commands/markdown/datatable.tlisp` |
| The functions of the module of the minibuffer | 32 on main → 32 at the head: the piece adds none; it uses the door of SPEC-900 as it stands | `rg -c '^\(defun ' src/tlisp/core/completion/minibuffer.tlisp` |
| The keys the keymap of the view holds | 23 on main → 24 (`R`), each to ONE command | `rg -o 'keymap-set-key kmap "[^"]*"' src/tlisp/core/commands/markdown/datatable.tlisp` answers 24 |
| The commands that enter M-x | 11 on main → 12; the callables of the editor: 1802 on main → at the head (the record) | the `(interactive)` of the module; `COMMANDS_OF_862` and `OF_862` in `test/unit/command-docstrings-429.test.ts`; the count in `test/unit/tlisp-repl-393.test.ts` |
| The tables that answer the two keys of the door | 2 on main → 3: `markdown-datatable-refile-table` | `rg -n '"list-from-start" t' src/tlisp/core/commands` answers three lines, one by table |
| The histories of the minibuffer | 45 on main → 46 (`markdown-datatable-refile-history`) | `rg -o --no-filename '"[a-z0-9-]+-history"' src/tlisp \| sort -u \| wc -l` |
| The categories that have a list of styles of their own | 4 on main → 5: `markdown-datatable-refile`, whose list is EMPTY | `rg -n 'completion-set-category-styles' src/tlisp` |
| The annotators of the marginalia | 4 on main (`buffer`, `command`, `file`, `fikra-skill`) → 5: the annotator of the files of the refile | `rg -n 'marginalia-register-annotator "' src/tlisp` |
| The primitives of TypeScript the module asks | those the view already asked and, for the refile: `append-file` and `buffer-insert` (the view already asked `buffer-insert`; `append-file` is new to the module); none added | `rg -n -o -e 'api\.set\("[a-z-]+"' src/editor/api` (each name is answered) |
| The rows of #851, #852 and #860 the piece rewrites | the rows that pin the twenty-three keys of the keymap and the twenty-six lines of the page of the help: in `test/unit/markdown-datatable-851.test.ts` (three), in `test/unit/markdown-datatable-852.test.ts` (one), in `test/unit/markdown-datatable-860.test.ts` (two) | `git diff --name-status d5e203bf..HEAD -- test/unit/markdown-datatable-851.test.ts test/unit/markdown-datatable-852.test.ts test/unit/markdown-datatable-860.test.ts` |
| The files of the change | beside the spec and the record: the module, the frozen inventory of the markdown functions, the manual and its `.info`, the file of rows of the piece, the playbook of the piece, the three files of rows of pieces 1, 2 and 2b, and the files of the inventories (`command-docstrings-429`, `tlisp-repl-393`, and `special-forms-428`, whose row holds the doc of the mode of the datatable word for word). Nothing of `src/` that is TypeScript; no primitive; no command of another module enters M-x | `git diff --name-status origin/main..HEAD` |
| The rows of the piece | in `test/unit/markdown-datatable-862.test.ts`: the record; and one measure in the harness of tmax-use (`tmax-use/tests/datatable-862.tmax-use.ts`) | the log of the file under `GRADE/862/logs/` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece goes on at once on the recommended option
(the rule of the user, 2026-12-17: "Recommended options at once"). Q-1 to Q-7 are the open points
of the order of the tab, on the recommended options of the lead; Q-8 to Q-16 are points of this tab.

- **Q-1 (asks)** Where the writes go. The issue was written before the user decided the edit of the
  tags: it says "the destination file is read from disk, appended, saved; a buffer open on the
  destination is reloaded". (a) the decision of the user on the edit of the tags is read as holding
  for the refile too: a file OPEN in the editor is changed in its buffer, which stays with changes
  not saved; a file NOT open is written on the disk; the view never saves a file; (b) as the issue
  says. Recommended: (a). State: the piece goes on on (a); the lead tells the user — C-9.
- **Q-2 (asks)** The undo. (a) one step of undo by open buffer (the source and the destination are
  two steps); a file that is not open has no undo in this piece; the prompt says, before the move,
  how many files are not open; (b) a file written on the disk is opened in a buffer to have an undo.
  Recommended: (a). Built on (a) — C-10.
- **Q-3 (asks)** A source open with changes not saved. (a) no question: the move is made in the
  buffer, as any edit is; nothing is saved; (b) a question first, as a save asks. Recommended: (a).
  Built on (a) — C-9.
- **Q-4 (asks)** A row inside a marked row. (a) the inner one moves once, with the outer; the first
  line of the prompt says how many go along, and the status line after the move says it too; (b)
  both are taken on their own (the inner one would be looked for at a line that moved). Recommended:
  (a). Built on (a) — C-12, C-2, C-14.
- **Q-5 (asks)** The destination is the file of a row. (a) refused with a message; nothing moves;
  the marks stay; (b) allowed under another heading of the same file. Recommended: (a): a move
  inside one file is a piece of its own (the lines of the rows of that file move under the user).
  Built on (a) — C-4.
- **Q-6 (asks)** The source after the move. (a) a file that is left without a task is left as it
  is: never deleted, never emptied of its other text; (b) org's way: a buffer left empty is killed.
  Recommended: (a). Built on (a) — C-8.
- **Q-7 (asks)** The marks after a refused or cancelled refile. (a) kept; cleared only after a
  move; (b) cleared by the key. Recommended: (a). Built on (a) — C-13.
- **Q-8 (asks)** The headings under the refiled one. (a) every heading of the subtree keeps its
  distance from it: each is shifted by the same difference as the heading, none past six marks and
  none under one (org's `org-paste-subtree` shifts the whole subtree); (b) only the heading's level
  changes. Recommended: (a): under (b) a subtask becomes a brother of its task as soon as the task
  goes one level deeper. Built on (a) — C-7.
- **Q-9 (asks)** The blank lines around the subtree. (a) the blank lines that stood before the
  heading go with it and the blank lines that stood after it stay; the subtree never lands with
  blank lines at its end, and one blank line parts it from the line before and from the line after
  when there is one; (b) org's cut: everything to the next heading, blank lines included, pasted as
  it was cut. Recommended: (a): under (b) a file whose last heading is refiled keeps blank lines at
  its end, and two blank lines can come together in the source. Built on (a) — C-6, C-7, C-8.
- **Q-10 (asks)** Two files of the set spelled alike (two folders of the set, the same path from
  each: the rows of the view spell them alike too). (a) the list offers the spelling once and the
  answer is refused, naming both files; (b) the first in the order of the set is taken. Recommended:
  (a): under (b) text can go to a file nobody chose. Built on (a) — C-4. A spelling that names the
  folder of the set is to file.
- **Q-11 (asks)** Two headings of one file with one name. (a) the first in the file is the
  destination; the list offers the name once; (b) refused. Recommended: (a). Built on (a) — C-7.
- **Q-12** The order of marked rows at the destination: the order they were marked. Recommended:
  leave. State: open; the piece goes on so.
- **Q-13 (asks)** How the user is told, before Enter, that a destination will be written on the
  disk. (a) the prompt says how many of the FILES OF THE ROWS are not open, as the prompt of the
  tags does, and in the list a file no buffer holds carries `not open: no undo`; (b) the count of
  the files of the rows alone. Recommended: (a): under (b) nothing is said of the destination, and
  it is the file that takes the text. Built on (a) — C-2.
- **Q-14** The cursor after the move: on the row of the first task refiled, under its new file.
  Recommended: leave. State: open; the piece goes on so — C-11.
- **Q-15 (asks)** `file ::` typed with no name after it. (a) refused: `file ::` names no heading
  (erase it to refile to the end of the file); (b) it means the file itself. Recommended: (a):
  under (b) a Enter pressed to see the list files the text where it may not be wanted. Built on
  (a) — C-4.
- **Q-16 (asks)** A file written with a carriage return at the end of its lines. (a) the subtree
  lands with the line ends of the destination: the carriage returns of its lines go, and each line
  gets one when the destination is written so; (b) the lines land as they were cut. Recommended:
  (a): under (b) a destination gets line ends of two kinds. Built on (a) — the record, the row of
  the line ends.
- **Q-17** A heading of the setext kind (`Title` under a line of `===`): the scanner reads ATX
  headings alone, so such a line is not a destination and a setext heading inside a moved subtree
  moves as text, at its level as written. Recommended: leave (the scanner's rule, SPEC-851). State:
  open.

## Out of this piece

- The destination chosen from a list of all the headings of the folder set (org's
  `org-refile-targets` over many files): a later piece. The saved views: #853. The live refresh:
  #855. The key `y`: #899.
- A move inside ONE file (under another heading of the file of the row): Q-5 refuses it; a piece of
  its own.
- An undo for a file written on the disk (Q-2).
- A spelling of a file that names the folder of the set, so that two files of the set are never
  spelled alike (Q-10). To file.
- The first line of the view after a move into a buffer not saved reads `Not saved, so not in the
  datatable (the view reads the disk)`, the words of SPEC-851: the row moved IS in the view, read
  from its buffer. To file, with the edit of the tags that shows the same line.
- **A defect of a primitive, measured (the record, M-3):** `buffer-replace-range` refuses an EMPTY
  range at the very end of a buffer (`Delete position out of bounds`), on an empty buffer too
  (`(buffer-replace-range 0 0 0 0 "x")`). The refile goes round it (its edit of a buffer never
  names an empty range there: the line before goes with the block, and an empty buffer takes
  `buffer-insert`). The primitive is not changed here. To file.
- After `g`, a move that lives in buffers not saved is not on the disk: the view reads the disk
  (SPEC-851, Q-4, as landed); the scan of a file from its buffer belongs to the live refresh (#855).

## Where the rest is

- The record of the run: `RECORD-862-datatable-refile.md`.
- The order of the tab: `DT862-ORDER.md` (not committed).
- The evidence (logs, measures, verdicts, coaches): `GRADE/862/` (not committed).
- The design: `docs/rfcs/RFC-063-markdown-agenda.md`, section 13.6 (piece 2c), 16.
- The issue: the issue of the refile. The specs of the pieces this one builds on and their records:
  `docs/specs/SPEC-851-*.md`, `docs/specs/SPEC-852-*.md`, `docs/specs/SPEC-860-*.md`,
  `docs/specs/SPEC-900-*.md`, and the records beside them.
