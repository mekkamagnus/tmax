# SPEC-826 — the agenda shows the headlines that carry a state tag (RFC-063, piece 1) (#826)

Status: landed on 2026-12-22, grade 9 at round 5 (glm-5.4[1m]); the code head `d4b71a32`, the heavy runs of the end on `d5bcf202`; the branch `issue-826`

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-826-agenda-headlines.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

`M-x markdown-agenda` opens the buffer `*Agenda*`: one row by heading of the Markdown files of a
set of folders that carries a state tag, grouped by state (`Todo`, `Next`, `Doing`, `Completed`,
`Cancelled`). The files are read from the disk; a tag is a whole word after `#`; a checkbox line is
never a task. `Enter` opens the file of the task on its heading, `g` reads the files again, `q`
closes the view. No key is bound: the command is reached by `M-x` alone.

The logic is T-Lisp (`src/tlisp/core/commands/markdown/agenda.tlisp`). TypeScript decides nothing
new and nothing of TypeScript was added: the module asks the primitives that stand (`read-dir`,
`read-file-content`, `file-canonical-path`).

## Decisions of the user

- 2026-12-21, at about 18:40: "I see the headlines looking like '## Something Something #todo
  #other-tags #etc': if the keyword is found in the list of tags then it just applies to the agenda
  parsing" (message; RFC-063, section 10).
- 2026-12-21, at about 18:57: "true checkboxes shouldn't count. Also let's keep the date below the
  headline like in org-mode." (message; RFC-063, section 11).
- 2026-12-21, at about 19:16: "For now let's focus on the tags and headline showing in agenda view.
  Due Date Sch we can work on later. I want just enough to see the current state of headlines that
  have the keyword tags." (message; the issue #826 quotes it; the order of the tab narrows piece 1
  on it).
- 2026-12-22, at about 00:27, a dialog of the lead: "Follow the setting (Recommended)". Q-1 is closed
  on its option (b): the folder the agenda reads by default follows the variable of the editor
  `markdown-journal-dir`. The lead put Q-2 to Q-6 to the user as built on their recommended options: the
  user chose to answer otherwise on none of them, they stand as built (the block of the order
  `AGENDA826-ORDER.md` quotes the label and the hour).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | A heading is a task when one of the state tags is anywhere in its tag list (first, last, beside another tag); its text is the heading without its tags (where a tag stood between two blanks, the blank after it goes with it; the blanks the heading itself holds stay as they were); a character outside the BMP (an emoji) before a tag, beside it or right against it is read whole; a heading made of its marks alone is a heading with no name, and the scan goes on; the five states are read | `test/unit/markdown-agenda-826.test.ts`: the first two rows of the scan of a text, and the four rows that follow the row of the case |
| C-2 | A tag is a whole word after `#`: `#todolist` is another tag; `C#` and `issue#12` are no tag; the marks of a heading are no tag; a tag is read as it is written (`#TODO` is not `#todo`) | the same file, four rows |
| C-3 | A checkbox line is never a task, with a state tag or without, and is no parent | the same file, the row of the checkbox |
| C-4 | ONE definition of a heading, to the letter: every heading the scanner of the buffer (`scanHeadings`) reads in files of the repository is a heading of the agenda, at its line, its level and its name; on lines written to catch the rule (the marks that close a heading after a blank that is not a space, after a tab, blanks before the marks, a heading made of its marks alone) the two answer the same headings each way; a line inside a fenced block is not a heading (backticks, tildes, more marks, an information with a backtick); the carriage return at the end of a line of a file written on Windows is no part of the heading, and one in the middle of a line is a character of the line | the same file: the two rows of parity (values compared, no sum pinned), three rows of fences and the row of the file of CRLF |
| C-5 | The tree: a subtask is a task under a task heading at any deeper level; a heading without a state tag and deeper than the task does not break the tree; a heading of a level at or above the task ends its family; the depth is that of the nearest task above, by level | the same file, three rows of the scan |
| C-6 | The folders are read from the disk at each scan: every `.md` under the folder and under the folders below it, `.git` and `node_modules` left out, in the order of the names; a folder that is not there answers no task; a file written with the line endings of Windows is read at its lines; the folders are read in the order of the list; a task typed after a scan is in the next | the same file, the rows of the scan of folders |
| C-7 | The folders and the state tags are the user's (`markdown-agenda-folders-set`, `markdown-agenda-state-tags-set`); the setters refuse a path or a name that is not theirs and keep what stood (a name that no tag can spell is refused: from then no heading could be a task; a set of folders made empty reads no folder and follows no journal); with no folder set, the agenda follows the journal of the editor: it reads the folder `markdown-journal-dir` names, as it stands at each build (an empty path is the working folder, as the journal reads it), the literal path of a user's journal is typed in no file of the change, and the line M-x shows says it | the same file, four rows |
| C-8 | `markdown-agenda` opens `*Agenda*`: read-only, not modified, in the mode `agenda` and the normal state; no file is opened in a buffer; a row names its file from the folder of the set (the start of the path is cut once); the first line names the folders and the count (a folder that is not there, that is a file or that cannot be listed is said `cannot read`; beside the count, the files and the folders under a folder that could not be read are named `not read`); the groups stand in the order of the states with their count and a state with no task has no group; a row shows the state, the other tags, the file and its line, and the text; a subtask is indented; the cursor stands on the first task | the same file, the rows of the view |
| C-9 | `Enter` on a row opens the file on its heading line; a file is ONE buffer, whatever the spelling that opened it (a relative path, as the daily note is opened under the journal by default; `~`; a link): the buffer that holds the file is shown as it is, with its changes not saved, and no second buffer is made; a file no buffer holds is opened; `g` builds the view again from the disk and the cursor stays on its line; `q` closes the view; the command called again rebuilds the one buffer | the same file, nine rows, by the keys of the editor of the process |
| C-10 | The rows are built ONCE by each build of the view and no key reads a file: `j`, `k` read none; `Enter` reads the one file it opens; `g` reads the files of the set again | the same file: the row of the counter, which proves that it sees a build |
| C-11 | Every scanned file, with a task on the disk or without, that has a buffer with changes not saved is said in the first lines of the view, whatever the spelling that opened the buffer; a file the walk does not read is not named; with none, the line is not there; each buffer is asked for ITS OWN flag, never the one flag of the editor | the same file, four rows |
| C-12 | No key opens the agenda: the module calls `key-bind` nowhere; the keymap of the view holds `Enter`, `g` and `q` alone | the same file, two rows |
| C-13 | Through the real client as a user does: `SPC ;`, `markdown-agenda`, Enter opens the view; `j`, `k` move; `Enter` opens the file on its heading; `g` reads a task typed on the disk; `q` closes the view | `tmax-use/tests/agenda-826.tmax-use.ts`, one measure |
| C-14 | The manual has a chapter of the agenda: the statement of the mode `agenda`, the rule of a task, the table of its three keys with their commands, the settings; it says that until the folders are set the agenda follows the journal of the editor; its examples name folders of their own, never the path of a user's journal; its `.info` is built from it | the same unit file, the row of the manual; `test/unit/manual-mode-keys-470.test.ts` (the keymap `agenda` classed), `test/unit/manual-keys-470.test.ts` |
| C-15 | Nothing of TypeScript was added: the three primitives of the file system are those the editor had; the inventory of the primitives of the editor is unchanged; the eight names of the module are in the three inventories of the callables | `test/unit/editor-api-registry.test.ts`, `test/unit/chore44-baseline-inventory.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts` |
| C-16 | The cost is measured and is in the record: the scan of the journal of the user, the growth with greater sets, a line by its kind, the keys of the view `(record)` | the record, M-4 to M-7 |
| C-17 | The rows of the change are SEEN red on the source of main `88d4d03b`, by name `(record)` | the record, M-2 |
| C-18 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the three typechecks; the content check `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The functions of the module `editor/commands/markdown/agenda` | 46: 8 public (`markdown-…`) and 38 helpers (`agenda-…`) | `rg -c '^\(defun ' src/tlisp/core/commands/markdown/agenda.tlisp` (read on 2026-12-22, after round 4) |
| The commands that enter M-x | 4: `markdown-agenda`, `markdown-agenda-jump`, `markdown-agenda-quit`, `markdown-agenda-refresh` (the two setters and the two scans are no commands) | the export of the module; the list `COMMANDS_OF_826` of `test/unit/command-docstrings-429.test.ts` |
| The variables of the module | 7: the name of the buffer, the folders (nil until the user sets them: the agenda then follows the journal of the editor), the state tags, the folders the walk leaves out, the rows, the search for the marks that close a heading, a carriage return | `rg -c '^\(defvar ' …` on the file; the variable of the journal, `markdown-journal-dir`, is that of `markdown/knowledge`, exported for the modules that follow it |
| The major modes registered by the module | 1: `agenda`, with no extension and no syntax language | `rg -n 'major-mode-register "agenda"' src/tlisp` |
| The keymaps initialised by the module and their keys | 1: `agenda`, with 3 keys (`Enter`, `g`, `q`) | `rg -o 'keymap-set-key kmap "[^"]*"' …` on the file; classed in `KEYMAPS_OF_A_SECTION` of `test/unit/manual-mode-keys-470.test.ts` |
| The calls of `key-bind` in the module | 0 | `rg -c 'key-bind' …` on the file answers 0 |
| The primitives of TypeScript the module asks for the files | 3: `read-dir`, `read-file-content`, `file-canonical-path` (`buffer-*`, `cursor-line`, `message`, `find-file-open`, `jump-to-line` and the rest were there) | `rg -n 'api.set\("' src/editor/api/file-ops.ts` (18 primitives; none added); `directory-files` and `getenv` are of the standalone profile alone (M-1) |
| The rows of the piece | 56 in the editor of the process (`test/unit/markdown-agenda-826.test.ts`), and one measure through the real client | `grep -c '^  test(' …` on the file (read on 2026-12-22, after round 5) |
| The files of the change | 11: the module, the aggregator that loads it, the module of the knowledge (its variable `markdown-journal-dir` exported), the file of rows, the e2e file, the manual and its `.info`, the baseline of the functions of the markdown, the two inventories of the callables and the table of the keymaps | `git diff --name-only f5c1a5f5 -- .` on the branch (the spec and the record beside them) |
| What a new command, a new defun and a new mode turned red, and where each was written | 4 files: `command-docstrings-429` (2 rows: the list of the commands and the count of the callables), `tlisp-repl-393` (1 count), `chore44-baseline-inventory` (the list of the functions of the markdown), `manual-mode-keys-470` (3 rows: the keymap classed nowhere and a table of keys read in the chapter of the mode `markdown`) | `GRADE/826/logs/neighbors-1/` (run at 20:14: 4 files red before the inventories and the chapter were written; the fifth red there, `markdown-module-boundaries`, is red on main) |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece goes on at once on the recommended option.

- **Q-1 (asks)** The folder the agenda reads by default. DECIDED 2026-12-22: "Follow the setting
  (Recommended)" (the option (b): the first folder of the set follows `markdown-journal-dir`). Built on it
  since (C-7); it was built on (a), the literal path, until the decision.
- **Q-2 (asks)** A task whose parent stands in another group (a subtask `#todo` under a task
  `#next`) keeps its indent in its own group, where its parent is not shown. (a) keep the indent;
  (b) no indent when the parent is not in the group; (c) the name of the parent at the end of the
  row. Recommended: (a): the tree is read at its place, and the view stays one line by task. Built
  on (a). State: open.
- **Q-3 (asks)** A scanned file that is open with changes not saved: the scanner reads the disk,
  so a heading typed and not saved is not in the view until it is saved. Recommended by the lead
  (the order, 12.3): the first lines of the view say so. Built on it (C-11). State: open.
- **Q-4 (asks)** A heading with two state tags (`#next #todo`): the first of the list of the
  states wins (`todo` before `next`), and the other is shown as a tag. (a) the order of the list of
  the states; (b) the order of the heading. Recommended: (a). Built on (a). State: open.
- **Q-5 (asks)** A tag is read as it is written: `#TODO` is not `#todo`. (a) as written;
  (b) without regard to the case. Recommended: (a): a tag is a word, and the other tags of the
  buffer are read so. Built on (a). State: open.
- **Q-6 (asks)** The cost grows with the set: the scan is about linear (0.16 ms of the processor
  by a heading, 0.02 by a line of text) and the view more than that (0.68 s on 1000 tasks, 6.3 s
  on 5000: M-5). The journal of the user holds 66 headings today. (a) leave: a later piece if the
  journal grows (a bulk primitive of TypeScript for the headings of a text, rows held without a
  copy by each one); (b) the piece takes it now. Recommended: (a): the order asks for the measure
  and not for a bound. Built on (a). State: open.
- **Q-7** A link of the set is not followed: `read-dir` tells a link neither file nor folder, so a
  note reached by a link is not read and a folder reached by a link is not entered (as the walk of
  the notes of a vault does). Recommended: leave. State: open.
- **Q-8** A hidden folder of the set other than `.git` and `node_modules` is entered. Recommended:
  leave. State: open.

## Out of this piece

- In an editor of the process `buffer-modified-p` answers the ONE flag of the model, and a switch of buffer does not reload it (M-23 of the record; the same on main `f5c1a5f5`; `reload.tlisp` reads the list of the buffers for it, #406): `kill-buffer` of a buffer that is not current switches to it and asks that flag. The agenda reads the list of the buffers (`buffer-list-details`) and asks no flag. To file.
- The index of a buffer reads NO heading of a file written with the line endings of Windows: the lines of the buffer keep the carriage return, and the scanner of the buffer (`src/editor/api/markdown-headings.ts`) is given them so (measured in round 1, `GRADE/826/probe-6a.test.ts`). The agenda reads the file; the two disagree there, on purpose in this piece.
- The dates (`Due:`, `Sch:`, `Closed:`) and every grouping by day (RFC-063, 11.2).
- The view that follows the changes of the files (the live refresh).
- A change made from the view (a state changed, a checkbox toggled).
- A whole note as one task (the frontmatter of a note).
- A key for the agenda (measured in a real client against the which-key census).
- The growth of the cost on a great set (Q-6).
- `test/unit/markdown-module-boundaries.test.ts` is red on main `88d4d03b` (2 rows: the inventory
  counts 153 where the row says 131, and the aggregator requires `src-blocks`, which the row's
  pattern of a name does not read). The branch adds its eight names to the first and its require
  to the second; the rows stay as on main. Not changed here.

## Where the rest is

- The record of the run: `RECORD-826-agenda-headlines.md`.
- The order of the tab: `AGENDA826-ORDER.md` (not committed).
- The evidence (logs, measures, verdicts, coaches): `GRADE/826/` (not committed).
