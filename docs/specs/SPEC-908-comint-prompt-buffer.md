# SPEC-908 — A buffer of comint is a prompt buffer: its major mode, Enter sends, the cursor follows the output (#908)

Status: landed on main `bc7e918e6` on 2026-12-27 at 03:14 (the code at `d3a411ec6`, the last rows at `a002e8f0c`, the
Evidence at `bc7e918e6`), grade 9 at round 2 (glm-5.4[1m], 2026-12-26 at 19:29; round 1: grade 8 at 16:29, its findings
fixed); the branch `issue-908` rebased twice before the landing, the last time on main `1652d5ebd`. **#908 CLOSED** at 03:15 by one comment and the close
command (https://github.com/mekkamagnus/tmax/issues/908#issuecomment-8101129754); **#650 CLOSED** at 03:14 by the subject of the
commit of the Evidence. The walks of the mutants (34 of 34 killed by rows), the three chains of the end and the Evidence
are in the record, under "The chains of the end" and "Evidence". The points under Open stay proposals.

**Amended by #948 (2026-12-27).** The user reversed the point Q-4: in a program that waits on the input of its buffer
(a REPL) `Enter` on an empty input line SENDS the empty line. The paragraph of `comint-send-input` under "What is built"
and the criterion C-11 say so where they said the other rule; the rows of the rule as it stands are those of
`SPEC-948-empty-line.md`.

**Amended by #523 (2026-12-28).** The primitive `comint-send` keeps no text that did not reach the program: before, it kept one for a program that had ended (the entry of the reference said it and its example pinned it). One rule now, for a program that has ended as for a closed input (`SPEC-523-comint-bugs.md`, its Q-11). `C-d` is bound to `comint-eof` in the `insert` state since the same piece (its point Q-5 below).

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-908-comint-prompt-buffer.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

A buffer that `comint-run` makes can be used from the keyboard. It is in the major mode
`comint-mode`, and its keys are bound in that mode alone: `Enter` sends the input to the program, `M-p` and
`M-n` recall the inputs before and after, `C-c C-c` interrupts the program, and `Enter` in the normal state
copies a line of the transcript to the input line. The cursor is on the input line, at its end, when the
buffer opens and after each line the program writes, in the editor of a process and in the window of a
client of the daemon: a line that arrives goes above the input, and the text already typed stays where it was
typed. In a buffer of another mode no key changes.

This is the light cut of RFC-059 that issue #908 names. RFC-059 is not accepted: nothing of it beyond
this is built here.

## Decisions of the user

- 2026-12-17: "Insert-mode RET sends the input region; normal-mode Enter on a prompt line copies that line into a fresh input region; C-c interrupt / C-d EOF work in insert mode." (the four questions on the keys of comint, quoted in RFC-059, D1; the issue #908 says these decisions stand).
- 2026-12-17: "Keep the shipped `comint-*` T-Lisp names; grow keyword arguments." (RFC-059, D2).
- 2026-12-27: "Send the empty line (Recommended)" (the dialog of the lead at about 16:27, on the open point Q-4; the
  issue #948: in a REPL the empty line is sent, in the console of `gh` an empty line sends nothing).
- 2026-12-17: "Recommended options at once": a question no longer stops a piece (RFC-059, word 26 of the lead).

## What is built

**The buffer of a program.** Its lines from the first to the line `F - 1` are the transcript, where `F` is
the count the buffer keeps of its fixed lines (`buffer-fixed-lines`): what the program wrote and the inputs
sent. A change of a line of the transcript is refused by the rule of the buffer (the refusal of a fixed line,
the same rule as in the buffer of the REPL). The lines from `F` to the last are the input: what is typed
there, one line, or several when `C-j` adds one. The buffer keeps no marker of its own and reads no prompt: a
program that prints `>>> ` changes nothing in what `Enter` sends.

**The keys** (six bindings, in two places, each in the major mode `comint-mode` alone):

| Key | Where it is bound | The state it acts in | The command |
|---|---|---|---|
| `Enter` | the table of the editor (`key-bind`, which names the mode) | `insert` | `comint-send-input` |
| `C-j` | the table of the editor | `insert` | `(buffer-insert "\n")` |
| `Enter` | the keymap `comint` of the buffer (`editor/keymaps`) | `normal` | `comint-copy-input` |
| `M-p` | the keymap `comint` | `normal` and `insert` | `comint-prev-input` |
| `M-n` | the keymap `comint` | `normal` and `insert` | `comint-next-input` |
| `C-c C-c` | the keymap `comint` | `normal` and `insert` | `comint-interrupt` |

`Enter` in the `insert` state is bound in the table because the handler of that state takes `Enter` before it
asks any keymap, and gives it to a binding of the major mode alone; `C-j` is bound there because the handler
of a key gives `C-j` to `Enter` unless a binding of the mode in the table holds it (the way of
`tlisp-repl-mode`). The binding of `Enter` in the keymap is reached in the `normal` state alone.

**The commands.** Each acts on the input wherever the cursor is, and leaves the cursor on the input line.

- `comint-send-input`: the input is sent to the program with one end of line. It becomes lines of the
  transcript, a new empty input line opens under it, and the cursor is at its start. The editor stays in the
  state it was in. An empty input sends nothing in a console, where a line is one call: the buffer and the
  history are as they were. In a REPL (a program `comint-run` started) the empty line is sent and is not kept in the
  history (AMENDED by #948, which reversed Q-4: before it an empty input sent nothing in every buffer). When the
  program has exited nothing is sent and the status line says so, on an empty input too. The history of the undo of the buffer is
  forgotten: what was sent never comes back with `u`.
- `comint-copy-input` (`Enter`, `normal` state): with the cursor on a line of the transcript, the text of that
  line replaces the input and the cursor goes to the input line, on its last character (at its start when it
  is empty); nothing is sent. With the cursor on the input, the input is sent, as `comint-send-input` does.
- `comint-prev-input`, `comint-next-input`: the input before, the input after, from the history of the
  buffer, replaces the input; the history keeps an input as it was sent, without the line break that ends it
  and with its blanks, and an empty input is an input; the cursor is on the input line: at its end in the `insert` state, on its last
  character in the `normal` state. The input typed before the
  first `M-p` is kept and comes back with `M-n` after the last input of the history. Before the first input
  and after that, nothing changes.
- `comint-interrupt`: `SIGINT` to the program.
- `comint-mode` (`M-x`): the buffer that is current gets the keymap `comint` and the major mode.

**What the program writes** goes into its buffer above the input, one line by line, through
`comint-output`, a function of the module that the primitive `comint-run` calls (`comint-run` also makes the
buffer of a program through `comint-buffer-open`). The cursor follows when it is in the input: its column is
the same and the number of its line grows by the lines inserted; a cursor on the transcript does not move. The window of a client follows the cursor as it
is drawn: after an answer of sixty lines the input line is on the screen, the cursor on it. A
line that arrives in a buffer that is not shown changes neither the buffer shown nor its cursor. After each
line the history of the undo of the buffer is forgotten.

**In the daemon** a frame keeps its own cursor, and a line a program writes reaches no frame by itself. The
module says where the lines went (`comint-output` answers the first line of the input and the lines added),
and the editor hands that to the daemon (`linesMoved`): each frame that shows the buffer and has its cursor
on one of the lines that went down moves its cursor with them. The rule is the module's; the daemon only
moves what it keeps.

**The buffer opens** in the `insert` state (`run-python`, `run-node`): the cursor is at the start of the
empty line of a new buffer, and follows the banner of the program to the input line. `Escape` goes to the
`normal` state as in any buffer.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | Every buffer `comint-run` makes is in the major mode `comint-mode`: the mode is registered, has its description, and `M-x comint-mode` puts the current buffer in it. The four keys of the keymap `comint` (`Enter`, `M-p`, `M-n`, `C-c C-c`) and the two bindings of the table (`Enter`, `C-j`) exist for `comint-mode` alone | `test/unit/comint-prompt-908.test.ts`, the rows `C-1 …` |
| C-2 | `Enter` in the `insert` state sends the input to the program and the program's answer is under it | the same file, the rows `C-2 …`; `test/unit/comint-prompt-client-908.test.ts` |
| C-3 | The cursor is on the input line when the buffer opens, and stays there after a line arrives: at its end after what was typed; never at line 0 unless the input is the first line | the same files, the rows `C-3 …` and `C-8 …` |
| C-4 | `M-p` and `M-n` recall the inputs before and after, in both states; an input is recalled as it was sent, its blanks kept, and an empty input is an input; the input typed before the first `M-p` comes back after the last | the same file, the rows `C-4 …` |
| C-5 | `C-c C-c` interrupts the program (`KeyboardInterrupt` from Python), in both states | the same files, the rows `C-5 …` |
| C-6 | `Enter` in the `normal` state copies a line of the transcript to the input line and sends nothing; on the input it sends | the same files, the rows `C-6 …` |
| C-7 | A buffer of another mode is as before: `Enter` and `C-j` in the `insert` state insert a newline; `M-p`, `M-n` and `C-c C-c` are bound there to nothing they were not bound to on main | `test/unit/comint-prompt-908.test.ts`, the rows `C-7 …` |
| C-8 | Through the real client in a pseudo-terminal: `M-x run-python`, `1+1`, `Enter`, and `2` is on the screen under the input, the cursor on the next input line | `test/unit/comint-prompt-client-908.test.ts`, the rows `C-8 …` |
| C-9 | A line the program writes goes above the input: text typed before it arrives stays on the input line, before the cursor; a change of a line of the transcript is refused; a line that arrives in a buffer that is not shown changes neither the buffer shown nor its cursor | `test/unit/comint-prompt-908.test.ts`, the rows `C-9 …` |
| C-10 | `C-j` adds a line to the input, and `Enter` sends the input whole, its breaks included | the same file, the rows `C-10 …` |
| C-11 | An empty input sends nothing in a console, where a line is one call; in a REPL the empty line is sent and is not kept in the history (AMENDED by #948, which reversed Q-4: before it an empty input sent nothing in every buffer); when the program has exited, `Enter` sends nothing and the status line says so, on an empty input too | `test/unit/comint-empty-line-948.test.ts` and `test/unit/gh-console-909.test.ts` for the empty input (the rows of SPEC-948); the same file, the row `C-11 …` for the program that exited |
| C-12 | The manual has the section of the mode, its six keys are items of its tables, and every reader of the keys and of the modes passes; the entries of the reference of T-Lisp for `comint-send` and `comint-history-prev` say what the code does (AMENDED after round 1: the piece changes these two primitives), and their examples give what they say | `test/unit/manual-mode-keys-470.test.ts`, `test/unit/manual-keys-470.test.ts`, `test/unit/tlisp-reference-469.test.ts` |
| C-13 | Every new row is seen red before the change with the files of code of main as the base of the branch holds them (`352eaa04e` before the first rebase, `9f819d8b4` after it, `1652d5ebd` after the second, for the rows as they land: AMENDED after round 2, finding 3, and before the landing), save the two rows that guard what must not change, and green on the head of each round `(record)` | the table of the record |
| C-14 | The three typechecks pass | `bun run typecheck:src`, `typecheck:test`, `typecheck` |
| C-15 | The landing holds the checks the order names and their evidence is read `(record)` | the Evidence of the record |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

Every member is found by a search of the code on main `352eaa04e`.

| Class | Count | Where the list comes from |
|---|---|---|
| The names a buffer of comint has on main | 5 shapes: `*python-repl*` and `*node-repl*` (the two starters), `*python:<file>*` and `*node:<file>*` (a starter with a file), `*<command>*` (a direct call of the primitive) | `src/tlisp/core/commands/comint.tlisp`, `comint-run-program`; `src/editor/api/comint-ops.ts`, `comint-run` |
| The calls of the primitive `comint-run` under `src` | 2, both in `comint-run-program` | `rg -n 'comint-run' src` |
| The commands of the module exported on main | 7: `run-node`, `run-python`, `comint-send-input`, `comint-interrupt`, `comint-eof`, `comint-prev-input`, `comint-next-input` | `(export …)` of `comint.tlisp` on main |
| The commands of the module exported after the piece | 11: the seven, and `comint-mode`, `comint-copy-input`, `comint-buffer-open`, `comint-output` | the same |
| The files of code of the piece | 6 (since round 1): `src/tlisp/core/commands/comint.tlisp`, `src/editor/api/comint-ops.ts`, `src/editor/tlisp-api.ts`, `src/editor/editor.ts`, `src/editor/runtime/editor-api-context.ts`, `src/server/server.ts` | `git diff --name-only <the base>..HEAD -- src` |
| The primitives of comint the piece changes | 3, since round 1: `comint-send` (a third argument; the history keeps the input as it stood), `comint-history-prev` and `comint-history-next` (an empty input is given back as an input) | `git diff <the base>..HEAD -- src/editor/api/comint-ops.ts` |
| The keys bound under `comint-mode` on main | 0 | `rg -n 'key-bind .*comint' src` answers nothing |
| The keys bound under `comint-mode` after the piece | 6 (the table above) | the same, and `keymap-set-key` in `comint.tlisp` |
| The keymaps initialised under `src` after the piece | one more, `comint`, classed under `comint-mode` | `KEYMAPS_OF_A_SECTION` of `test/unit/manual-mode-keys-470.test.ts` |
| The callables of the editor, and its commands | 310 commands and 1838 callables at the base `1652d5ebd`: the 309 and 1834 that main holds, and the four names of the piece (corrected after round 2, finding 2: 308 and 1834 when the census was counted on `352eaa04e`) | `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts` |
| The tests that name a command of comint on main | 4 files: `comint-mode.test.ts`, `run-commands-500.test.ts`, `debugger-sites.test.ts` (one check), `tlisp-reference-469.test.ts` | `rg -ln comint test` |
| The files that list the callables of the editor | `test/fixtures/help-429/callables-of-main.json` | `rg -ln callables-of-main test` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. By the rule of the user of 2026-12-17 the piece is built on the recommended options and goes on; the
lead brings the questions to the user. Points 1 to 8 are those the order of the tab names.

- **Q-1 (asks)** In which state the buffer opens. (a) The `insert` state, the cursor at the end of the
  last line; `Escape` goes to the normal state of the mode as in any buffer. (b) The `normal` state.
  Recommended: (a). State: open; built on (a).
- **Q-2 (asks)** A key typed while the cursor is above the input line. (a) The cursor is brought to the
  input line first, then the key acts there; nothing is typed into the transcript. (b) A key acts on the line
  of the cursor. Recommended: (a). Built so for the six keys of the mode: each acts on the input and leaves
  the cursor on it. A printable key typed in the `insert` state on a line of the transcript is refused by the
  rule of the fixed lines and the refusal is said; the cursor is not brought to the input. State: open.
- **Q-3 (asks)** A newline inside an input. (a) `C-j` inserts a newline in the input, as in the prompt of
  T-Lisp; `Enter` always sends. (b) `C-j` sends too. Recommended: (a). State: open; built on (a).
- **Q-4 (asks)** `Enter` on an empty input line. DECIDED 2026-12-27: "Send the empty line (Recommended)"
  (#948: `SPEC-948-empty-line.md`).
- **Q-5 (asks)** The end of file and the interrupt. `C-c C-c` interrupts (in the piece). `C-d` on an empty
  input line is not bound here: on a pipe the end of file is a byte, not an end of file (#523).
  Recommended: not bound. State: open; built so. **AMENDED by #523 (2026-12-28):** the end of the input of a program
  is the closing of the pipe it reads (the primitive `comint-send-eof`), and `C-d` is bound to `comint-eof` in the
  `insert` state of `comint-mode` (`SPEC-523-comint-bugs.md`).
- **Q-6** The prompt of Python held back until an interrupt (#525). No cue of the mode's own is drawn: the
  program prints its prompt. Before the first interrupt the buffer of Python shows no `>>> `; the prompts
  held arrive on one line with the first line of the traceback when the program writes an end of line on
  its error stream (`RECORD-908`, M-5). Recommended: leave to #525. State: open; built so.
  **AMENDED by piece 2 of SPEC-523 (2026-12-28):** the prompt is shown when Python writes it, on a line of its own
  above the input (`SPEC-523-comint-bugs.md`, its piece 2).
- **Q-7 (asks)** `run-node`. Its buffer stays empty on main (#523). The rows and the measure are made with
  Python; the mode is written for any program of comint. Recommended: node is #523. State: open; built so. **AMENDED by #523 (2026-12-28):** `run-node` without a file starts a REPL (`node -i`).
- **Q-8 (asks)** Where the name of the mode and its keys are declared once. (a) In the module
  `comint.tlisp`, through `editor/keymaps`; the lists that count the modes and the keys move with it.
  Recommended: (a). State: open; built on (a).
- **Q-9 (asks)** `Enter` in the `normal` state with the cursor on the input itself. (a) It sends the input,
  as in the `insert` state: `Enter`, `Enter` copies a line of the transcript and sends it. (b) Nothing.
  Recommended: (a). State: open; built on (a).
- **Q-10 (asks)** Where the cursor is after a copy. (a) On the input line, on its last character.
  (b) On the line that was copied. Recommended: (a), so that the next `Enter` sends. State: open; built
  on (a).
- **Q-11 (asks)** The lines of the transcript are fixed. (a) A change of a line of the transcript is
  refused (the rule of `buffer-set-fixed-lines`, as in the buffer of the REPL): the place of the input is
  the count of the fixed lines, so `C-j` and a line that arrives need no marker that an edit could move.
  (b) The transcript is text to edit and the input is the last line alone. Recommended: (a). State: open;
  built on (a).
- **Q-12 (asks)** The keys `A` and `o` of the REPL, that go to its prompt. (a) They are not bound in
  `comint-mode`: `G` then `A` reaches the input line. (b) Bound to the input line, as in the REPL.
  Recommended: (a): the piece binds the six keys of the issue. State: open; built on (a).
- **Q-13 (asks)** How the cursor of a client of the daemon follows the output. (a) The module says where
  the lines went and the daemon moves the cursors of the frames that show the buffer (the door
  `linesMoved`); the rule is in the module once. (b) A primitive of T-Lisp moves the cursor of a frame.
  Recommended: (a): nothing of the rule is written twice and no name enters the API of the editor.
  State: open; built on (a).

## Out of this piece

- `run-node` without a file: Node on a pipe is not a REPL and its buffer stays empty (#523). **AMENDED by #523:** it is a REPL since that piece.
- The prompt of Python is held back until its interrupt (#525).
- Two files with the same name in two folders share one buffer (#528); #623, #651, #524.
- `comint-eof`: on a pipe `\x04` is a byte of the input, not an end of file; no key is bound to it (#523). Since round 1 its byte is not kept in the history of the inputs. **AMENDED by #523:** the end of the input is the closing of the pipe, `C-d` is bound to `comint-eof` in the `insert` state, and `comint-eof` is a command of `M-x`.
- The GitHub console over `gh`, the first consumer of this layer (#909).
- The rest of RFC-059: the starter table, a pseudo-terminal by program, a prompt that joins the input
  line, the rule of the echo, a transcript a person edits, the keys that send a block from a file.
- A history file of the inputs (`comint-write-input-ring`, RFC-059 D4).
- In the editor of a process that has no frame, the form of main for a line that arrives in a buffer that
  is not shown put the cursor and the view of the buffer shown at their origin (`RECORD-908`, M-6); the
  piece puts the cursor and the view back by hand in `comint-in-buffer`.

## Where the rest is

- The record of the run: `RECORD-908-comint-prompt-buffer.md`.
- The order of the tab: `COMINT908-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/908/` (not committed).
- The issue: #908; the major mode closes #650.
