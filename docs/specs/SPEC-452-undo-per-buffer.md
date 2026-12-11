# SPEC-452: The history of the undo is one a buffer; the message of an undo is true

**Status:** Proposed 2026-12-11. Branch `rfc054-u1`, from `main` `9f3a1ce6`. Row U1 of the order of the lead (RFC054-ORDER.md, "THE UNDO FIRST"), after the word of the user.

**Issue:** #452.

## Goal

A person who deletes a line gets it back with `u`, in the buffer where it was deleted, and the editor never says that nothing can be undone while it undoes something.

## The rule

### The words of the user

1. "I deleted a line and tried to replace it by undo but it said that we were already at the earliest version." (2026-12-11)
2. The undo is fixed "First, in the RFC-054 tab" (the label of the option the user chose).

Nothing else is a decision of the user. The design below is a PROPOSAL of this tab, with the goal of the issue; Vim is the model (its undo history is a buffer's).

### What was wrong, measured on `main` `9f3a1ce6`

In an editor with the real core bindings, the keys through the handler (`GRADE/452/probe-1b.log`, `probe-3.log`):

- **The history was one list for the editor.** `dd` on line 2 of `a.txt`, then `dd` on line 2 of `b.txt`. `u` in `b.txt`: the line of `b.txt` stays deleted. A second `u`: **the buffer `b.txt` holds the old text of `a.txt`** (`a1`, `a2`, `a3`), `a.txt` keeps its line deleted, and the message says "Already at oldest change". The state of `b.txt` before its first edit was in no item of the history: one item held the state of the first buffer edited, for the whole editor. (`src/editor/api/undo-redo-ops.ts` on `main`: `history` at line 43; `undo` put the snapshot of the previous item in the place of the current buffer, of whichever buffer, at line 222.)
- **The message was false.** In one buffer, `dd` then `u`: the line comes back and the message says "Already at oldest change". The same words were returned when nothing could be undone.
- **A redo said nothing.** After an undo, `(redo)` brought the edit back and left the old message in place.

### The design (a proposal of this tab)

**One history a buffer.** `UndoRedoDomainState` (`model.session.undoRedo`) holds `histories`, a map by the NAME of the buffer, and `pending`, the edit begun and not committed. The history of a buffer (`UndoRedoState`) holds:

| Field | What it holds |
|---|---|
| `items` | its edits in order: the text of the buffer AFTER each edit, the text of the buffer as it was WHEN THE EDIT BEGAN (`before`), the cursor after it, the cursor before it, and the description its caller gave |
| `index` | the edit made last: the one `u` undoes next; `-1` before the first edit |
| `initial` | the first state of the buffer given by hand (`setInitialBuffer`): read only in a history made by `undo-history-push` alone. The state of the buffer before its first edit is kept by that first edit itself (`before`) |

**The name of a buffer is the key.** The buffer that is current is found by its object among the registered buffers (`src/editor/tlisp-api.ts`): that is the name under which it is registered. A buffer is known by its object, not by a filename: two buffers that show one file have two histories (Open, 3).

**An edit is recorded where it began and ended.** `undo-begin` keeps the buffer and its name; `undo-commit` records the edit in the history of that name with the buffer it began from, and only when the buffer changed and the buffer that is current still has that name. An edit that changes nothing is not recorded (as before). An edit that began in one buffer and ended in another is not recorded: the state before it is not known (before, it was recorded as an edit of the wrong buffer). The first edit of a buffer keeps the state before it, as every edit does.

**`u` acts on the buffer that is current.** `undo` reads the history of that buffer and no other: it puts back the buffer as it was when the edit began and the cursor where it was before it, and stays in that buffer.

**The state before an edit is the state when the edit began.** `undo-commit` keeps with each edit the buffer as it was at its `undo-begin`. That state holds what the person made of the buffer before the edit, recorded or not: a letter typed in the insert mode before `dd` is still there after `u` brought the line back. (Before, an undo put back the text after the previous recorded edit: what was made of the buffer between two recorded edits was lost.) What is made AFTER the edit and before `u` is not kept, as in every undo that undoes one change. A new edit after an undo clears what could be redone in that buffer. `C-r` (`redo`) is the same the other way.

**The messages.**

| What happens | The message |
|---|---|
| an edit is undone | `Undid: ` and the description the edit gave (`Undid: dd`, `Undid: x`) |
| an edit is made again | `Redid: ` and its description |
| there is nothing to undo in this buffer | `Already at oldest change` |
| there is nothing to redo in this buffer | `Already at newest change` |
| the buffer is read-only | `Buffer is read-only` (unchanged, #341) |

**A buffer that dies takes its history with it; a renamed buffer keeps it; a buffer made under a name that has one is another buffer.** Three places give a name another buffer, and each forgets the history of that name and the edit begun in it:
- `editor.createBuffer` (`src/editor/editor.ts`), the primitive through which a tab (`tab-new`), a file attached and the first buffer of the editor are made: when the name already has a buffer, the history of that name dies with the old one. The one exception is an argument used at one line: the splash put back into an emptied `*scratch*` (`showSplashIfEmpty`) is the same buffer shown again, and its history stays, because `u` is what brings the text of `*scratch*` back. A buffer made by `buffer-create` under the name `*scratch*` is another buffer, as under any other name.
- the primitive `buffer-create` (`src/editor/api/buffer-ops.ts`), under a name in use: "a new identity" (SPEC-420); it calls the hook `forgetUndoHistory`.
- `editor.killBuffer`, which forgets the history of that name as it forgets the mode state of that buffer (#334).
`editor.renameBuffer` moves the history to the new name and leaves none under the old.

**`undo-history-count`** answers the edits in the history of the current buffer (before: of the whole editor). `undo-history-clear` forgets the history of every buffer and the edit begun in any of them. `undo-history-push` pushes to the history of the current buffer without the state before the edit and without a first state: in a history made so, an undo puts back the text after the edit before it; at the first item nothing, unless a first state was given by `setInitialBuffer`: then its text and its cursor. A commit without a begin records nothing.

**Every caller still records its edit.** No caller changed: `undo-begin` and `undo-commit` keep their names and their contract (58 calls, 29 of each, in 8 files under `src/tlisp/core` and `src/editor/handlers`). The descriptions are what each caller wrote: `x`, `D`, `C`, `p`, `P`, `J`, `C-a`, `visual-change`, `visual-p` (edit-commands), `>>`, `<<`, `>`, `<`, `~` (indent-ops), the combo of an operator (`dd`, `dw`, `cw`, …), `o`, `O`, `substitute`, `r` and its key, `R`, and the combo of a repeat.

### What is not this piece (Open, 1): edits that leave no item in the history

Measured on `main` `9f3a1ce6` with the keys through the handler (`GRADE/452/probe-3.log`), and the same after this piece (they record nothing, before and after):

- typing in the insert mode: a character, Backspace, Enter — `i`, `Z`, `Escape`, then `u`: nothing is restored;
- the delete of the visual mode: `v l l d`, and `V d` (a whole line);
- `S` (a line changed whole).

The issue names two defects, and this piece closes them. These edits are a third: they are written under Open, for the user to decide.

## Completion Criteria

Each is checked by a row of `test/unit/undo-per-buffer-452.test.ts` unless said.

1. **U-1: what was made of the buffer before the edit stays.** A letter typed in the insert mode (an edit that records nothing), then `dd`, then `u`: the line is back and the letter is there. On a new branch (everything undone, a letter typed, `x`, `u`): the same. The cursor: after `u` it is where it was before the edit, not where the edit left it, nor where an edit before it left it (`dd` on line 2, then `J` on line 1: `[0, 0]`), and the same when only the column differs (`dd`, then `x` on the second letter of line 2: `[1, 1]`); after `C-r` it is where the edit left it (`[0, 2]`).
2. **U-1: two buffers.** `dd` in `a.txt`, `dd` in `b.txt`: `u` in `b.txt` restores the text of `b.txt`, stays in `b.txt`, and the cursor is where it was before the edit; `u` again says "Already at oldest change" and changes nothing; `a.txt` keeps its line deleted until `u` in `a.txt` restores it.
3. **U-1: three buffers, interleaved.** Each buffer undoes its own edits, in their order, and no other; `undo-history-count` answers the edits of the buffer that is current.
4. **U-1: a redo after an undo in another buffer.** `C-r` in a buffer with nothing to redo says so and changes nothing; `C-r` in the buffer that was undone restores its edit.
5. **U-1: the first state of each buffer.** After edits in two buffers, `u` to the oldest change gives each buffer the text it had before it was first edited.
6. **U-2: the messages.** The first edit of a buffer: `u` restores the text and says "Undid: dd"; `u` again says "Already at oldest change"; `C-r` says "Redid: dd" and brings the edit back; `C-r` again says "Already at newest change". In a buffer that was never edited, `u` and `C-r` say that there is nothing to do and change nothing.
7. **U-2: the message names the description the edit gave.** For ten edits made by the keys (`x`, `dd`, `dw`, `D`, `J`, `>>`, `~`, `o`, `p` after `yy`, `r`): the edit is recorded, `u` restores the text before it and says `Undid: ` and its description; `C-r` brings it back and says `Redid: ` and its description.
8. **U-3: the branch.** A new edit after an undo (everything undone) is made on the text the undo restored; nothing can be redone then; `u` undoes the new edit, and then there is nothing more. With an edit that can still be undone behind it, a new edit takes the place of what was undone and only that: two edits remain, nothing can be redone, and `u` twice undoes both.
9. **U-4: a buffer that dies, takes another name, or is made under its name.** A killed buffer takes its history with it, and the edit begun in it: a buffer made again under that name has nothing to undo, and the edit begun in the buffer that died is not recorded there. A buffer made anew under a name in use (`buffer-create`) has nothing to undo of the buffer that had the name, under the name `*scratch*` as under any other. A tab opened under a name in use (`tab-new`) is another buffer in the same way, under the name `*scratch*` too, and the edit begun in the buffer that had the name is forgotten. The splash put back into an emptied `*scratch*` is the same buffer: after `showSplashIfEmpty`, `u` brings back the text that a recorded edit emptied. A renamed buffer keeps its history, the edit begun in it is recorded under the new name, and a buffer made again under the old name has a history of its own.
10. **U-5: what does not change.** `u` with nothing to undo changes no buffer and no register, and stays in the buffer shown. A read-only buffer refuses `u` with "Buffer is read-only" and its history stays; when it can be written again, `u` undoes. A read-only buffer refuses `C-r` with the same message and changes nothing; when it can be written again, `C-r` redoes.
11. **U-7: the primitive.** With two buffers known by name: each undoes and redoes its own edits with their descriptions, two redos after two undos. An edit that begins in one buffer and ends in another is not recorded. An edit that changes nothing is not recorded, and a commit without a begin records nothing. `undo-history-clear` forgets the history of every buffer and the edit begun in any of them. Two primitives made from two fresh states share nothing, and a fresh primitive has no edit begun (a change committed without a begin records nothing). A history made by `undo-history-push` alone puts back the text after the edit before it. At its first item, when no first state was given, undo restores no buffer text and answers "Already at oldest change". Each coordinate of the cursor takes the coordinate the item was given before the edit, else the one it was given after the edit; a coordinate it was not given on either side stays where it is. With a first state given by `setInitialBuffer`: its text, and its cursor, the cursor the first state was given and not the cursor of the moment. A first state given by hand with no edit at all has nothing to undo. Two editors share no history, and a fresh editor has no edit begun.
12. **U-8: THE REAL PATH.** The terminal client in a pseudo-terminal of 80 by 24, on a daemon of this process: `a.txt` and `b.txt` are open; `j`, `d`, `d` in `a.txt`; the prompt of the buffers (`SPC x b`) to `b.txt`; `j`, `d`, `d`; `u`: the line of `b.txt` is on the screen again, the status line says "Undid: dd" and the buffer shown is still `b.txt`; `u` again says "Already at oldest change"; `C-r` deletes the line again and says "Redid: dd"; back in `a.txt` its line is still deleted, and `u` brings it back.
13. **The tests that read the old answer change, and why** (below).
14. **No docstring of the change says what the code does not** (SPEC-424, H-10).
15. **The attack.** Sixty-five mutations (`GRADE/452/mutations/452all.ts`), each killed by the test named for it. `GRADE/452/mutations/LINES.md` is made from the diff of the piece by `lines.ts`: every line the piece added or changed that is not a comment, a bracket, a declaration of a type or a signature stands opposite its mutation, or the reason none does (a line read through one function that is mutated, a line as it was on `main`, two readings that answer the same). In that table an explicit entry wins over the exemption of the declarations: an initializer (a fresh map, a fresh `pending`) and a field of the begun edit are mapped, not exempted. One mutation is retired (`RETIRED.md`): it stood on a line that no reader reached; the line is out of the code.
16. **The checks.** Typecheck, the four projects; the tests of the piece and the files beside it; the full unit suite and the sweep once, behind the gate, at the end.
17. **The live proof, recorded** (`GRADE/452/evidence/`): before (a binary of `main`) and after (a build of the branch), through the daemon on a private socket, with the T-Lisp the keys run: the case of the issue, and the first edit of a buffer; a capture of the screen after `u`.
18. **U-6: a limit that is as on `main` (Open 6).** An edit that leaves the text as it was is recorded when the buffer object changed: after `x`, `u`, `<<` on a line at its first column, the history holds one step (the `<<`, in the place of the `x` that could be made again), `C-r` says "Already at newest change", and `u` says "Undid: <<" and puts the same text back.


### The tests that read the old answer change, and why

- `test/unit/undo-redo.test.ts`: no row changed. Its rows drive the factory with one buffer and no name (every buffer is one then); they pass as they were.
- `test/unit/command-docstrings-429.test.ts`: the descriptions of `undo` and `redo` in its record, and the two rows S-6 that read them. The description of `undo` said "at the oldest change the status line says 'Already at oldest change'": it said so at the first edit too, which was the defect. The rows now read `Undid: edit two`, `Undid: edit one`, `Redid: edit one`, `Redid: edit two`, and the boundary words only at the boundary.
- `src/editor/api/documentation.ts`: the two descriptions.
- `tmax-use/playbooks/eval-41-undo-tree.yaml`: six steps added, on two buffers: the bookends of an edit in each, `u` in the second says what it undid and its line is back, the first keeps its line deleted, a second `u` has nothing left, `C-r` deletes the line again and says what it redid. The steps that were there are as they were (their `(buffer-insert "A")` records no edit: see Open, 1).
- `docs/tmax/tmax.texinfo`: the two lines of `u` and `C-r` say what they do; the Info file is rebuilt.

### The read before grading round 1 (codex, read-only: `GRADE/452/preread-1/READ.md`)

Five defects were named; each was read against the code before anything changed:

1. A buffer made anew under a name in use inherited the history of the buffer that had the name. True: closed at `buffer-create` (criterion 9).
2. An undo could discard text made before the edit: it put back the text after the previous recorded edit. True, and the most serious: closed by keeping the state when each edit began (criterion 1). With it, the first state that the first commit of a buffer kept had no reader any more: that line was taken out, and the mutation that stood on it is retired.
3. An edit whose text did not change was recorded. True, and as on `main`; it is measured and written under Open 6 with a row, not changed: to know whether a text changed costs a reading of the whole buffer at each edit, and that is a decision.
4. The rename row never read the old name. True: the row reads it now (criterion 9).
5. The read-only row never pressed `C-r`. True: a row presses it (criterion 10).

### Grading round 1 (8 of 10 by codex) and its coach (codex)

`GRADE/452/round-1/grade.md`, `GRADE/452/round-1/COACH.md`. What each finding changed:

1. **HIGH, a tab under a name in use kept the old history.** The spec said that `editor.createBuffer` replaced no buffer that has a history: wrong. The class is "a name gets another buffer": closed at the shared primitive of the editor (`createBuffer`), with the splash of `*scratch*` kept by an argument used at that one line only (the coach's way: better than exempting the name). Rows: a tab under a name in use; the splash; a buffer made by `buffer-create` under the name `*scratch*`.
2. **HIGH, the claim of a mutation for each changed line was wider than the attack.** The first-state cursor of a history made by hand was never proved, and more lines had no mutation. The rows that see them were written (the clear of every history, a commit without a begin, a first state given by hand and its cursor, a first state with no edit, the branch behind an edit that can still be undone, the cursor after `C-r`, a second redo); `lines.ts` reads the diff and names, for every changed line, its mutation or the reason none (criterion 15).
3. **LOW, a comment said more than its assertion.** The comment says what the row asserts.

### Grading round 2 (8.5 of 10 by codex) and its coach (codex)

`GRADE/452/round-2/grade.md`, `GRADE/452/round-2/COACH.md`. What each finding changed:

1. **HIGH, criterion 11 said the cursor does not move at the first item of a history made by `undo-history-push` alone.** The code takes the coordinates the item was given (it is the behaviour of `main`, which `test/unit/undo-redo.test.ts` keeps). Followed the coach: the criterion says what the code does (before the edit, else after it; an axis given on neither side stays), and the row pushes an item with the cursor after it and an item with a line on both sides and a column on one only. The comment in the code is scoped the same way.
2. **MEDIUM, four lines that give a fresh state its start were classed as declarations and had no mutation.** The coach asked to narrow the claim to the recorded kills and to label the four lines "executable initializer; no listed mutation". Not followed as asked: four mutations and four rows were added (two fresh primitives share nothing; a fresh primitive has no edit begun; two editors share no history; a fresh editor has no edit begun), and `lines.ts` now lets an explicit entry win over the exemption of the declarations. The sentence of criterion 15 says what the table is; the count at its head says only that the inventory is complete.
3. **LOW, Open 5 pointed at criterion 12.** It points at criterion 11.

## Open (proposals, until the user decides)

1. **Edits that leave no item in the history.** Typing in the insert mode (a character, Backspace, Enter), the delete of the visual mode (`v … d`, `V d`), and `S` change the buffer and record nothing: `u` after them says "Already at oldest change" and restores nothing. The issue names two defects; these are a third, and may be how the line of the user was lost. A proposal: an insert session is one step of the history, as in Vim (the edit begins when the insert mode is entered and is committed when it is left), and the delete of the visual mode and `S` are wrapped in the bookends as the other edits are.
2. **An edit that begins in one buffer and ends in another is not recorded.** No caller of the editor does so today (the 58 calls begin and commit in the buffer that is current); a module of the user could. Before this piece such an edit was recorded as an edit of the wrong buffer.
3. **Two buffers that show one file have two histories.** The history is kept by the name of the buffer; the minor modes are kept by the filename (two buffers of one file share them). A proposal: as it is built here.
4. **A history grows without a bound.** `maxUndoLevels` (100) is in the configuration of the editor and is read by the validation of that configuration and by no history, before and after this piece: each edit keeps the whole text of its buffer in the history.
5. **A history made by `undo-history-push` alone has no state before its edits.** It puts back the text after the edit before, and at its first item the first state given by `setInitialBuffer`, or nothing (then `u` says "Already at oldest change"). No caller in the editor uses the primitive; its rows are in `test/unit/undo-redo.test.ts` and in criterion 11.
6. **An edit that leaves the text as it was is recorded.** The history knows an edit by its buffer object, which changes even when the text does not. Measured with the keys (`GRADE/452/probe-7.log`): `r` with the letter that is already there, `<<` on a line at its first column, `gUU` on an upper-case line, `guu` on a lower-case line, `~` on a digit: each is a step, `u` says "Undid: …" and puts the same text back, and a step that could be made again is gone. It is as on `main`. To record only a change of text, `undo-commit` would read and compare the whole text of the buffer at each edit: a cost to measure, and a decision.
7. **A file attached again under the name of a buffer that exists loses that buffer's history.** `openFile` attaches a file only when no buffer has its name; a command that attaches a file under a name in use would make another buffer of it, with no undo of the edits of the first.
