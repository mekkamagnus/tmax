# SPEC-860 — the datatable, piece 2b: edit the tags of a row in the minibuffer (`t`; completion over every tag; Enter writes the heading; `x` and `X` mark rows) (#860)

Status: grade 9 at round 1 (glm-5.4[1m]) on `fc037976`; the fix of the round is committed (`8f3bd427`); the chain of the end is read (the whole suite once, the walk, the sweep; then the LIGHTER SET on the head that lands — the decision of the lead of 2026-12-25 at 04:55); landing on main on 2026-12-25, a fast-forward of `issue-860` on main `ce3bf118` (the piece was rebased twice under the chain: from `29449c88` onto `817aa0d6`, then onto `ce3bf118`; the record names the commits by their first names and by theirs at the head that lands); branch `issue-860`, from main `29449c88`

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-860-datatable-edit-tags.md` beside this file. This file changes only when the
goal, a criterion, a decision, the census, a point under Open, a point under "Out of this piece"
or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In the datatable view, `t` opens the minibuffer with THE TAGS OF THE ROW AS WORDS, the state tag
first: `todo tmax`. The prompt completes while you type: every tag the view scanned is offered
against the last word, the states first; a new word is taken as typed. Enter WRITES the tags back
to the line of the heading: the state tag stays first. The write is ONE edit of the ONE line: every
other byte of the file as it was; it undoes in one step; the row keeps its place. `x` marks a row
and `X` unmarks it; with rows marked, `t` edits the tags of every marked row at once. An empty
answer changes nothing. The logic is T-Lisp; nothing of TypeScript is added.

## Decisions of the user

- 2026-12-23: "The minibuffer and global todo view is most valuable right now" (message; the
  order of the pieces, RFC-063, section 13.6).
- 2026-12-23 at about 02:50: "editing the tags via the minibuffer" (message; the issue #860).
- "let each piece land separately so that I can use it as things land" (message; this piece
  lands alone).
- 2026-12-23 at about 03:02 and 03:10: the table of the keys of the mode names `t` (edit the tags
  of the row), `x` / `X` (mark / unmark; then `t` acts on every marked row) and says that nothing
  saves the file from the view: "The view edits tags only; the file is the truth." (RFC-063,
  sections 16.1 and 16.4).
- 2026-12-25: the row of this piece first among the rows `#todo` of the task file of the user
  (the order of the tab, `DT860-ORDER.md`); the lead marked it `#doing` at 00:48.
- 2026-12-25 at 00:55: "Into the open buffer (Recommended)" — to the question "When that task's
  file is open in the editor with changes you have not saved, where should the tag change go?";
  the option said: "The heading changes in the open buffer, and the file is written only when you
  save it. Nothing is saved behind your back; you can undo it there." (a dialog
  `/ask-user-question` of the lead; the last block of `DT860-ORDER.md`). So a file open in the
  editor is changed in its buffer, which stays with changes not saved; a file that is not open is
  written on the disk.
- 2026-12-25, written in the order at 01:14 (the lead wrote 01:00 before it read the clock): "Ask y
  once (Recommended)" — to "What should happen when you remove every tag of a task and press
  Enter?"; the option said: "When you remove every tag and press Enter, the editor asks for y once.
  With y the heading is written without tags and leaves the list. Anything else changes nothing."
- The same dialog: "Write the shared set (Recommended)" — to "How should that one edit apply to
  the marked rows?"; the option said: "The prompt shows the tags the marked rows share, and Enter
  writes that set to every marked row. Tags a row had on its own are replaced. The first line of
  the list says how many rows will change." (both in a second dialog `/ask-user-question` of the
  lead; the last block of `DT860-ORDER.md`).
- 2026-12-25, written in the order at 03:10: "Show at once (Recommended)" — to "When you change the
  tags of a task whose file is open with unsaved changes, the change goes into that buffer and the
  file is not saved. What should the datatable row show then?" (a third dialog `/ask-user-question` of
  the lead). Q-7 is decided as the piece was built (C-9): the row shows the tags written at once.
- The same dialog: "Write hidden rows too (Recommended)" — to "A filter can hide some of the rows you
  marked. Should the edit also change the marked rows you cannot see?". Q-10 is decided as the piece
  was built (C-13): `t` writes the marked rows a filter keeps out too, and the first line of the view
  says how many marked rows are not shown.

The file of the user is living: between the two copies of M-1 (00:47 and 00:54 on 2026-12-25) the
lead changed it. A count of it in this piece names the hour of its copy.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | **The keys.** `t`, `x` and `X` are keys of the view, bound in the keymap of the buffer under the names a press gives. The keymap holds twenty-three keys of its own, each to ONE command; the take-over leaves them; the page of the help has one line by key; the doc of the mode names them | `test/unit/markdown-datatable-860.test.ts`: the rows of the keymap (twenty-three; `t`, `x`, `X` left by the take-over), the rows of each key pressed; the rows of #851 and #852 that pinned the twenty keys are rewritten to twenty-three (C-1 of SPEC-852 says five rows: the keymap row, the take-over row's bound, the candidates row, the help-page row and the row of the manual), and the row of #851 that pressed `x` as a key of the normal state presses another key (its playbook too: `tmax-use/tests/datatable-851.tmax-use.ts`, found red by the sweep of the end); `tmax-use/tests/datatable-860.tmax-use.ts` presses the three |
| C-2 | **The prompt.** `t` opens the minibuffer: the editor goes to the mode `mx` with the focus `command`, the buffer of the view stays shown behind with its mode. The input the prompt starts with is the tags of the row under the cursor as words, the state first, a blank between two. `C-g` and `Escape` cancel: no file, no buffer, no mark and no row of the view changes, and the editor is back in the state it came from | the same unit file: the rows of the open, of the initial input, of the cancel |
| C-3 | **The completion.** The prompt offers the state tags, in the order of the list, then every scope tag of the last scan, in the order of first appearance — the tags the prompt of the filter knows, read by the same function; no file is read. The match is against the LAST word of the input only, fuzzy and case-insensitive; a candidate's value is the input with its last word replaced by the tag. An EMPTY input offers none, so Enter takes the empty answer as typed; an input that ends with a blank or with a hash offers every tag. A `#` typed before a word is no part of the word. A new word is taken as typed (no require-match); Enter takes the candidate under the selection, or the input as typed when no candidate is offered | the same unit file: the rows of the candidates (the order; the last word only; fuzzy; case-insensitive; an empty input; a word after a hash; a new word), the row of `Tab` through the minibuffer |
| C-4 | **The answer, read.** `(markdown-datatable-parse-tags "<answer>")` answers `("ok" (the words))` or `("no" why)`. Blanks part the words; one `#` before a word is dropped; every word must be a name a tag can spell, by the rule of the scanner (letters, digits, a hyphen or an underscore), else the answer is refused and why names the word; a word given twice is written once, where it was typed first; the state stands FIRST: the first of the state tags that is among the words is the state (a heading with two state words has the first of the list as its state, as the scanner reads it) and the others follow in the order typed | the same unit file: the rows of the parse (each shape taken, each refusal with the word named; a word twice; two state words; a hash before a word) |
| C-5 | **The line written.** `(markdown-datatable-heading-line <line> <tags>)` is the new line of a heading: the indent, the marks and the blanks after them AS THEY WERE; the text of the heading (its name without its tags, by the rule of the scanner); one blank; the tags, each with its hash, the state first; the closing marks of a heading (`Title ###`) and a carriage return at the end of the line are kept. A hash inside a word (`C#`) is no tag and stays in the text | the same unit file: the rows of the line (a plain heading; a heading indented or with several blanks after its marks; closing marks; a carriage return; `C#`; a tag that stood in the middle of the name; no scope tag) |
| C-6 | **The write to a file no buffer holds.** The line of the heading is replaced IN THE FILE and nothing else is: the file before and the file after differ in that line alone (compared as bytes, line by line). The heading is read from the file AT THE WRITE and compared with the one the view scanned (its name): when the file changed there since the view was built, that file is refused with a message that names it and nothing is written to it. An answer that is already the tags of the heading writes nothing (the file is not touched) | the same unit file: the rows of the bytes (a file with no newline at its end; one with a carriage return at the end of its lines; one whose last line is a heading), of the refusal (a line that is no heading on the scanned line; ANOTHER heading on it — the walk of the end found no row held that case: W3), of the answer that changes nothing |
| C-7 | **The write through the buffer.** A file that a buffer of the editor holds is changed in ITS BUFFER, under whatever spelling the file was opened: the line is replaced there and the buffer keeps its changes NOT SAVED — the view never saves a file. The disk is not written under an open buffer. A read-only buffer is refused with a message and nothing is written. The buffer of the file is the current one only while its lines are written: when the command ends, on every exit, the view is the buffer current again with its cursor on its task | the same unit file: the rows of the buffer (the line changed in the buffer; the disk as it was; the buffer with changes not saved), of the read-only buffer, of the editor back in the view, of ANOTHER heading on the scanned line in the buffer (W3) |
| C-8 | **The undo.** A write through a buffer is ONE step of the history of that buffer: every marked row of that buffer is one step; `u` in that buffer gives every line back at once and `redo` writes them again. A file no buffer holds has NO undo in this piece: the first line of the prompt says, BEFORE the write, how many of the files it will write are not open in the editor (`Tags (1 file not open in the editor: no undo): `); the prompt of a file that is open says nothing of it | the same unit file: the rows of the history (one row; three rows of one buffer; the count before and after; undo; redo), the rows of the prompt (a file not open; a file open; rows marked over the two) |
| C-9 | **The view after the write.** The row shows the tags written and the task does not move: the cursor is on the row of the task it was on (the same file and the same line), wherever the order of the view puts it now — a task whose state changed stands with its new state. The lines written are read again by the scanner and kept in the scan the view holds (no other row changes); the line → task map holds (a wrapped task is still one row to the keys). With a filter standing, a row the filter keeps no more leaves the view | the same unit file: the rows of the view (the row and its place; a state changed, the cursor on the task; a wrapped task after the write; a filter that keeps the row no more; every other row as it was) |
| C-10 | **A wrong word is refused at the door.** An answer with a word no tag can spell is refused with a message that names the word: nothing is written, and the prompt opens again with the answer as the input, for another try. The refused answer is not kept in the history | the same unit file: the rows of the refusal through the minibuffer (the message, the prompt open again with the answer, the file and the view unchanged), of the history |
| C-11 | **An answer with no state tag asks ONCE.** An EMPTY answer (every tag taken off the row) and an answer whose words are scope tags alone would make the heading no task: nothing is written at once. ONE second prompt asks: `No state tag: the heading is no task any more and leaves the view. y writes it; anything else changes nothing: `. `y` writes the answer to every row the prompt was opened for, and the row leaves the view; anything else, `C-g` and `Escape` change nothing — so an empty answer changes nothing unless it is confirmed. The question is bound to its opening: its accept function writes only for the dispatch of its own opening (a call by hand writes nothing). An answer that was not confirmed is not kept in the history, and the confirm keeps none | the same unit file: the rows of the confirm (the empty answer asks; an answer of scope tags alone asks; `y` writes and the row leaves the view; another answer, `C-g`, `Escape` change nothing; a call by hand writes nothing; the history) |
| C-12 | **The marks.** `x` marks the row under the cursor; `X` unmarks it. A marked row shows `*` in the first cell of its first line. When rows are marked the first line of the view says how many: `Marked: 3 rows`, and under a filter that keeps one of them out, `Marked: 3 rows (1 not shown)`. `x` on a marked row and `X` on a row not marked say so and change nothing. A mark belongs to a task by its file and its line: it holds over `g` (while the task is in the scan) and over the filter; a task gone from the scan is unmarked; `q` clears the marks with the view | the same unit file: the rows of each key, of the `*`, of the first line, of `g`, of the filter, of `q` |
| C-13 | **`t` with rows marked.** The prompt starts with the tags the marked rows SHARE, the state first when they share one, and names the count: `Tags of 3 rows: `. Enter writes that set to EVERY marked row, the state tag of the set first (the way of org on a region); the marks are cleared after the write — an answer that changes nothing clears them too, for the question is answered — and a task whose file refused keeps its mark; they are kept after a cancel. With rows marked, `t` on a row that is not marked edits the marked rows alone. Rows marked that the filter keeps out are written too: the first line of the view says how many are not shown | the same unit file: the rows of the shared tags (three rows; two states; nothing shared), of the write to every marked row (in two files), of the marks cleared and kept, of `t` on a row not marked, of the rows not shown |
| C-14 | **The history.** The answers that were written are kept under `markdown-datatable-tags-history`: `M-p` and `M-n` walk them in a later prompt; an answer that was not written is taken off | the same unit file: the row that writes, opens the prompt again and walks the history |
| C-15 | **The logic is T-Lisp.** Nothing of TypeScript is added: the primitives the module asks are those the editor had. The commands that enter M-x are eleven: the eight of pieces 1 and 2, and `markdown-datatable-edit-tags`, `markdown-datatable-mark`, `markdown-datatable-unmark`; each has the docstring a command must have. The inventories of the callables name the functions of the module the piece adds | the four inventories green at the head (`GRADE/860/logs/e2-docstrings.log`): `test/unit/editor-api-registry.test.ts`, `test/unit/chore44-baseline-inventory.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`; and the rows that read every docstring: `test/unit/variable-page-425.test.ts`, `test/unit/description-rules-447.test.ts`, `test/unit/special-forms-428.test.ts` |
| C-16 | **The manual.** The chapter of the datatable gains the three keys in its table of keys and a section on the edit of the tags: the prompt, the completion, what is written and where (a buffer, or a file no buffer holds), the undo, the marks, the answer with no state tag; its examples name no path of a user's journal; its `.info` is built from it | the row of the manual in `test/unit/markdown-datatable-860.test.ts`, the row C-19 of #851 that reads the table of the keys; `test/unit/manual-mode-keys-470.test.ts`, `test/unit/manual-keys-470.test.ts`, `test/unit/major-mode-docs.test.ts` green |
| C-17 | **Measured through the client door of the harness.** `tmax-use/tests/datatable-860.tmax-use.ts`: `t` opens the prompt with the tags of the row; an edit and Enter write the heading — the file on the disk holds the new tags, the state first, and every other line of the file is as it was (compared with a copy kept before); the row of the view shows them, the cursor on its task; an empty answer changes nothing; a file open in a buffer is changed in the buffer and `u` gives the line back in one step; `x`, `X` and `t` on rows marked | `tmax-use/tests/datatable-860.tmax-use.ts` green |
| C-18 | **The file of the user.** On a COPY of `~/Documents/md-journal/tmax-task.md` (read and copied, never written), `t` on rows of the copy writes the heading and nothing else: the copy after is compared line for line with the copy before — the lines that are not the heading edited are equal, and the heading holds the tags the answer gave `(record)` | the record, the measure of the file of the user |
| C-19 | The rows of the change are SEEN red on the source of main `29449c88`, by name `(record)` | the record, "Measured before round 1" |
| C-20 | At 9: the mutation run once (every mutant killed, or a survivor measured equivalent); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the three typechecks; the content check `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The keys of the view, after this piece

| Key | The command | Does |
|---|---|---|
| `t` | `markdown-datatable-edit-tags` | the tags of the row (of every marked row) in the minibuffer; Enter writes |
| `x` | `markdown-datatable-mark` | marks the row under the cursor |
| `X` | `markdown-datatable-unmark` | unmarks the row under the cursor |
| the twenty of pieces 1 and 2 | unchanged | SPEC-851 and SPEC-852, "The keys of the view" |

## The census of each class

The counts of main are read on `29449c88` (pieces 1 and 2 landed), and again on `ce3bf118`, the head of main
the piece is rebased on before it lands; the counts of the piece are read again at the head that goes to round
1, and at the head that lands (the record).

| Class | Count | Where the list comes from |
|---|---|---|
| The functions of the module | 114 on main → 160 at the head that lands (read again there: the module was not changed by the two rebases): the 46 of the piece (47 written; the helper no code read went with the change of the marks, and the fix of round 1 added `markdown-datatable-write-written`). 11 names are exported with them: 3 commands, 7 functions and 1 variable | `rg -c '^\(defun ' src/tlisp/core/commands/markdown/datatable.tlisp`; the names are the lines the regenerated `.chore44-baseline/markdown-fns.txt` adds (282 → 328) |
| The variables of the module | 21 on main → 24 at the head: the marks, the write that waits for its confirm, the name of the history | `rg -c '^\(defvar ' src/tlisp/core/commands/markdown/datatable.tlisp` |
| The keys the keymap of the view holds | 20 on main → 23 (`t`, `x`, `X`), each to ONE command | `rg -o 'keymap-set-key kmap "[^"]*"' src/tlisp/core/commands/markdown/datatable.tlisp` answers 23 |
| The commands that enter M-x | 8 on main → 11; the callables of the editor: 1791 on main `29449c88`, 1792 on `ce3bf118` → 1802 at the head that lands (the ten exports of the piece that are functions; its exported variable is no callable); the commands of the editor as the list of S-3 holds them: 292 on `ce3bf118` → 295 | the `(interactive)` of the module; `COMMANDS_OF_860` and `OF_860` in `test/unit/command-docstrings-429.test.ts`; the count in `test/unit/tlisp-repl-393.test.ts` (green at the head that lands, `GRADE/860/logs/counts-titles-efa96f3c.log`); the lengths of the two lists of S-3 and S-4, measured in a disposable copy of the head and of `ce3bf118` (`probe-counts-efa96f3c.log`, `probe-counts-ce3bf118.log`): a number is what the list holds, never a sum over the titles |
| The rows of #851 and #852 the piece rewrites | in `test/unit/markdown-datatable-851.test.ts`: the keymap row, the candidates row of the take-over (`x` and `t` left its list), the help-page row, the row of the manual (its list `keys`) and the row of the real path (it presses `d` where it pressed `x`); in `test/unit/markdown-datatable-852.test.ts`: the keymap row. On the tree of main `29449c88` (`GRADE/860/logs/red-on-main-tree-rewritten.log`) four of them are red: the keymap row, the help-page row and the row of the manual of #851, and the keymap row of #852; the candidates row and the row of the real path are green there — they are rows of piece 1 that this piece adapts, not rows that prove it. The PLAYBOOK of piece 1 (`tmax-use/tests/datatable-851.tmax-use.ts`) presses `d` where it pressed `x` among the keys of the normal state that change nothing in the view: the sweep of the end found it red on the branch and green on the tree of main, alone on both | `git diff --name-status ce3bf118..HEAD -- test/unit/markdown-datatable-851.test.ts test/unit/markdown-datatable-852.test.ts tmax-use/tests/datatable-851.tmax-use.ts` |
| The histories of the minibuffer | 44 on main → 45 (`markdown-datatable-tags-history`; the confirm leaves none) | `rg -o --no-filename '"[a-z0-9-]+-history"' src/tlisp \| sort -u \| wc -l` |
| The categories that have a list of styles of their own | 3 on main (`file`, `buffer-index`, `markdown-datatable-filter`) → 4: `markdown-datatable-tags`, whose list is EMPTY. The search named here answers 5 lines on main and 6 at the head that lands: two of them are the definition of the function and its export, and one is a call written through `funcall`; the calls are the four | `rg -n 'completion-set-category-styles' src/tlisp` |
| The primitives of TypeScript the module asks | those the view already asked and, for the write: `read-file-content`, `write-file-content`, `buffer-replace-range`, `buffer-switch-silent`, `undo-begin`, `undo-commit`; none added | `rg -n -o -e 'api\.set\("[a-z-]+"' src/editor/api` (each of the six names is answered) |
| The files of the change | 14 with the spec and the record: the module, the frozen inventory of the markdown functions, the manual and its `.info`, the file of rows of the piece, the playbook of the piece, the playbook of piece 1, the two files of rows of pieces 1 and 2, and the three files of the inventories (`command-docstrings-429`, `tlisp-repl-393`, `special-forms-428`) | `git diff --name-status ce3bf118..HEAD` |
| The file of the user | 6 distinct at the copy of 2026-12-24 16:4x (the count of the record of #852, M-1: `tmax`, `next`, `todo`, `parked`, `doing`, `landed`); the file is LIVING and was not counted again for its tags. At the copy of 2026-12-25 00:54 (10,447 bytes, mtime 2026-12-25 00:48:46): 283 lines, 73 headings, 41 task headings — every one of them the marks, one blank, the text, then the tags at the end; no closing marks, no carriage return, no BOM, the state first in all 41 | the record, M-1 |
| The rows of the piece | 51 in `test/unit/markdown-datatable-860.test.ts` at the head that lands (48 at round 1; the fix of F-1 and F-5 adds one; the walk of the end found W3 standing — no row held ANOTHER heading on the scanned line — and two rows pin the comparison by name, one by door), and one measure in the harness of tmax-use (`tmax-use/tests/datatable-860.tmax-use.ts`) | the log of the file under `GRADE/860/logs/round-1-piece.log`: 48 pass; `lighter-ce3bf118-a.log`: 51 pass; `e2e-round-1-playbook.log`: 1 passed |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece goes on at once on the recommended option
(the rule of the user, 2026-12-17: "Recommended options at once"). Q-2, Q-5 and Q-6 are the open
points of the order of the tab that stand on the recommended options of the lead; Q-1, Q-3 and Q-4
were its points too, and the user decided them. Q-7 and Q-10 were points of this tab: the user
decided them on 2026-12-25. Q-8 and Q-9 stand on their recommended options.

- **Q-1** Where the write goes when the file is open in the editor. DECIDED 2026-12-25 at 00:55:
  "Into the open buffer (Recommended)" (under "Decisions of the user"). Built on it — C-6, C-7.
- **Q-2 (asks)** The undo. (a) one step of undo by open buffer (one row, or every marked row of
  that buffer); a file no buffer holds is written on the disk and has no undo in this piece — the
  first line of the prompt says, before the write, how many files are not open; (b) a file written
  on the disk is opened in a buffer to have an undo. Recommended: (a). Built on (a) — C-8.
- **Q-3** Removing every tag: the issue says both "refused with a message … ask for `y`" and "an
  empty answer changes nothing". DECIDED 2026-12-25: "Ask y once (Recommended)" (under "Decisions
  of the user"). Built on it — C-11.
- **Q-4** `t` with rows marked. DECIDED 2026-12-25: "Write the shared set (Recommended)" (under
  "Decisions of the user"): the prompt holds the tags the marked rows share; Enter writes that set
  to every marked row, the state of the set first; the marks are cleared after the write and kept
  after a cancel; on a row not marked, `t` edits the marked rows alone; the first line of the view
  says how many rows a write will change. Built on it — C-12, C-13.
- **Q-5 (asks)** A tag no file has, and a `#` typed before a word. (a) a new word is taken (a tag
  is made by writing it; completion only offers); a `#` before a word is dropped; a tag named
  twice is written once, in the order typed; a state word typed becomes the state of the row when it is the only state word of the answer — with two state words the first of the list is the state, as the scanner reads a heading (C-4);
  (b) only the tags the files already have. Recommended: (a). Built on (a) — C-3, C-4.
- **Q-6 (asks)** The tags the completion offers. (a) the tags of the last scan of the view, as the
  prompt of the filter knows them, the states first; no scan of the disk; (b) a scan of its own.
  Recommended: (a). Built on (a) — C-3.
- **Q-7** What the row shows after a write into a buffer that is not saved (the order says where
  the write goes, not what the view draws). DECIDED 2026-12-25 at 03:10: "Show at once
  (Recommended)" (under "Decisions of the user"). Built on it — C-9.
- **Q-8 (asks)** An answer with scope tags but NO state tag (`tmax` alone): the heading is no task
  any more, as when every tag is removed. (a) the same confirm as the empty answer (Q-3) asks for
  it too; (b) it is written without a question. Recommended: (a): the row leaves the view either
  way. Built on (a) — C-11.
- **Q-9 (asks)** Where the count of the files not open is said. (a) in the first line of the
  PROMPT, before the write (the view itself has no row to name before `t` is pressed); (b) in the
  first line of the view at all times. Recommended: (a). Built on (a) — C-8.
- **Q-10** Rows marked that a filter keeps out of the view. DECIDED 2026-12-25 at 03:10: "Write
  hidden rows too (Recommended)" (under "Decisions of the user"). Built on it — C-13.

## Out of this piece

- The refile `R`: #862. The saved views: #853. The live refresh: #855.
- The key `y` of the table of the mode (copy the text of the heading, or its file and line): the
  lead files it.
- Anything that saves the file from the view, and any key that deletes from the file: not bound,
  on purpose (RFC-063, 16.1).
- A file written on the disk has no undo here (Q-2). An undo for it would be a file of the edits
  of the view, or a visit of the file: a piece of its own.
- The view reads the disk, never a buffer with changes not saved (Q-4 of SPEC-851, as landed): the
  scan of a file from its buffer belongs to the live refresh (#855).

## Where the rest is

- The record of the run: `RECORD-860-datatable-edit-tags.md`.
- The order of the tab: `DT860-ORDER.md` (not committed).
- The evidence (logs, measures, verdicts, coaches): `GRADE/860/` (not committed).
- The design: `docs/rfcs/RFC-063-markdown-agenda.md`, section 13.4, 13.6 (piece 5), 16.
- The issue: #860. The specs of pieces 1 and 2 and their records: `docs/specs/SPEC-851-*.md`,
  `docs/specs/RECORD-851-*.md`, `docs/specs/SPEC-852-*.md`, `docs/specs/RECORD-852-*.md`.
