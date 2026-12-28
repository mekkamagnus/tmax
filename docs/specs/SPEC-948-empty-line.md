# SPEC-948 — In a prompt buffer of a program, `Enter` on an empty input line sends the empty line (#948)

Status: **landed on main `15b01347e` on 2026-12-27 at 22:11**, grade 9 at round 1 (glm-5.4[1m], 2026-12-27 at 19:19:35);
the branch `issue-948`, from main `4b116f07a`, rebased none (main did not move). **#948 CLOSED** at 22:12:45 by one comment
(https://github.com/mekkamagnus/tmax/issues/948#issuecomment-8122313733) and the close command. The finding MINOR of round 1
(a line of the record) is fixed after the 9. The walk of the mutants (12 of 12 killed by rows), the chain of the end (no
row of the piece red in the suite of the head that lands) and the Evidence are in the record. The nine points under Open
stay proposals.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-948-empty-line.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In a prompt buffer of a program (#908), `Enter` on an empty input line sends the empty line to the
program. Python runs a statement written over several lines only after it receives a line with
nothing on it: `for i in range(3):`, `Enter`, a line indented, `Enter`, `Enter`, and the block
runs. The rule is the program's: a program that waits on the input of its buffer (a REPL, which
`comint-run` starts) receives the empty line; a console, where each input line is one call
(`comint-console`, #909), receives nothing and runs nothing. The empty line is not kept in the
history of the inputs. In a window of a client of the daemon the block runs the same, the keys
typed as a user types them.

This reverses Q-4 of #908, where the piece of #908 was built on option (a) ("nothing is sent").
The option (b) of that point is what is built here, with the line of the transcript that the
order of this tab names (a new empty input line opens under the one sent).

## Decisions of the user

- 2026-12-27: "Send the empty line (Recommended)" (the dialog of the lead at about 16:27, on the
  open point Q-4 of #908: "what should Enter do when the input line is empty?"; the issue #948).
  The issue says where it holds: in a buffer of comint for a REPL (`run-python`) the empty line is
  sent; in the console of `gh` (#909, Q-8 of its spec) an empty line sends nothing, as built.
- 2026-12-17: "Recommended options at once": a question no longer stops a piece (RFC-059, word 26 of the lead).

## What is built

**The rule is a property of the program of the buffer.** The manager of comint
(`src/editor/api/comint-ops.ts`) keeps it on each of its instances: `run` (the door `comint-run`,
by which a REPL is started) makes an instance whose empty line is sent; `openConsole` (the door
`comint-console`) makes one whose empty line sends nothing. The primitive
`comint-sends-empty-line-p` answers it for a buffer by its name. Nothing is read in the name of
the buffer, and the module holds no list of names.

**`comint-send-input`** (`src/tlisp/core/commands/comint.tlisp`), in the `insert` state and in the
`normal` state (through `comint-copy-input`, with the cursor on the input):

- When the program has exited, nothing is sent and the status line says so, on an empty input too
  (as on main).
- When the input is empty and the program's empty line sends nothing (a console), nothing is sent,
  the buffer and the history are as they were, and the cursor is on the input line (as on main in
  every buffer).
- When the input is empty and the program's empty line is sent (a REPL), the empty line is sent
  through the one door of a send, `comint-send-line`: the empty line becomes a line of the
  transcript, a new empty input line opens under it, the cursor is at its start, and the editor is
  in the state it was in. The line is given to `comint-send` with `t` as its third argument, the
  one that says a text is not an input: the history of the inputs keeps nothing of it.
- A line of spaces only is not an empty input: it is sent as it is and it is an input of the
  history, as on main.

**The primitive `comint-send`** does not change: an empty line given through it is kept as an
input (the rule of C-4 of #908, pinned by its rows), save when it is given with `t`.

**The rows of #908 that said the other rule** (`test/unit/comint-prompt-908.test.ts`) are
rewritten on the purpose that is theirs, or removed when their purpose was the rule reversed:

- `C-5: a block of Python waits for an empty line, which Enter on an empty input does not send;
  C-c C-c ends the block without running it` keeps its body and is retitled on the interrupt.
- `C-11: a compound statement of Python waits for an empty line, written on one line too: Enter
  on the empty input line sends nothing, so nothing runs, and C-c C-c ends the block` is rewritten
  on the interrupt of a block written on one line; the press of `Enter` on the empty input line
  leaves its body.
- `C-11: Enter on an empty input sends nothing: the buffer and the history are as they were` is
  removed: its purpose was the rule the user reversed. The rows of the rule as it stands are those
  of C-1, C-2 and C-3 here.

**The papers** say what the code does: the manual (`docs/tmax/tmax.texinfo`: the section of the
prompt buffer of a program and the section of the console), the reference of T-Lisp
(`docs/tmax/tlisp.texinfo`: the entry of `comint-sends-empty-line-p`; the entry of `comint-send`),
the docstring of `comint-send-input`, and the two specs that said the other rule (SPEC-908: its
point Q-4, its criterion C-11 and its paragraph of `comint-send-input`; SPEC-909: its point Q-8).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | In a buffer of a program that waits on its input (a REPL: `run-python`, a buffer `comint-run` made), `Enter` on an empty input line sends the empty line, in the `insert` state and in the `normal` state with the cursor on the input: the empty line becomes a line of the transcript, a new empty input line opens under it with the cursor at its start, and the editor stays in the state it was in. In Python: `for i in range(3):`, `Enter`, a line indented, `Enter`, `Enter`: the block runs (`0`, `1`, `2` are in the buffer under the empty line); a `def` block written so is called after it; a compound statement written on one line runs too | `test/unit/comint-empty-line-948.test.ts`, the rows `C-1 …` |
| C-2 | The empty line is not kept in the history: after `Enter` on an empty input line, `M-p` gives the inputs before and the empty line is never recalled. A line of spaces only is not empty: it is sent as it is and it is an input of the history (a row that guards what must not change) | the same file, the rows `C-2 …` |
| C-3 | In a console, where each input line is one call, `Enter` on an empty input line sends nothing and runs nothing: the buffer, the calls and the history are as they were. In the console of `gh`, and in a console of another program (rows that guard what must not change) | `test/unit/gh-console-909.test.ts`, the row `C-2: Enter on an empty input runs nothing …`; `test/unit/comint-empty-line-948.test.ts`, the row `C-3 …` |
| C-4 | The rule is the program's, read through ONE door: the primitive `comint-sends-empty-line-p` takes one string and answers `t` for a buffer `comint-run` made and `nil` for a console `comint-console` opened, for a buffer that is not of comint and for a name that is misspelled; a wrong count and a wrong type are refused. The command reads that door alone: no test on the name of the buffer and no list of names is in the key command — a REPL named `*gh*` sends the empty line and a console named `*python-repl*` sends nothing | `test/unit/comint-empty-line-948.test.ts`, the rows `C-4 …` |
| C-5 | The manual, the reference and the docstrings say what the code does: the section of the prompt buffer of a program says that `RET` on an empty input line sends the empty line and that a block of Python runs after one, and no sentence of the manual says that an empty input of a prompt buffer sends nothing; the section of the console says that an empty line runs nothing; the reference has the entry of `comint-sends-empty-line-p` with examples that give what they say, and its entry of `comint-send` says that the empty line `Enter` sends is not kept; the docstring of `comint-send-input` says the rule; every reader of the manual, of the keys, of the reference and of the docstrings passes, and the readers that count the callables and the names of the API count the name of the piece | `test/unit/comint-empty-line-948.test.ts`, the row `C-5 …`; `test/unit/manual-keys-470.test.ts`, `test/unit/manual-mode-keys-470.test.ts`, `test/unit/tlisp-reference-469.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`, `test/unit/editor-api-registry.test.ts` |
| C-6 | No row of the suite says that `Enter` on an empty input line of a program that waits on its input sends nothing: the three rows of #908 that said it are rewritten on the purpose that is theirs or removed, and the two that stay are green on main and on the head (they pin the interrupt) | `test/unit/comint-prompt-908.test.ts`, the rows `C-5 …` (two); `rg -n 'empty input[^"]*sends nothing|sends nothing, so' test/unit` answers four lines and no title of a row says it: the title of the row `C-5 …` of the file of this piece (which reads the manual), its two assertions, and the comment of the file of #908 that says which row left |
| C-7 | The specs that said the other rule say the decision: SPEC-908 (Q-4 `DECIDED`; C-11 and the paragraph of `comint-send-input` amended) and SPEC-909 (Q-8 `DECIDED`) | `docs/specs/SPEC-908-comint-prompt-buffer.md`, `docs/specs/SPEC-909-gh-console.md` |
| C-8 | Every new row is seen red before the change with the files of code of main `4b116f07a` as the base of the branch holds them, save the rows that guard what must not change (green there by design), and green on the head of each round `(record)` | the table of the record |
| C-9 | Through the real client in a pseudo-terminal: `M-x run-python`, `for i in range(3):`, `Enter`, `    print(i)`, `Enter`, `Enter`, each key written to the terminal of the client: `0`, `1` and `2` are on the screen under the block, the empty line between them, and the cursor of the terminal is on the input line under them | `test/unit/comint-prompt-client-908.test.ts`, the row `C-9 (#948) …` |
| C-10 | The three typechecks pass | `bun run typecheck:src`, `typecheck:test`, `typecheck` |
| C-11 | The landing holds the checks the order names and their evidence is read `(record)` | the Evidence of the record |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

Every member is found by a search of the code on main `4b116f07a`.

| Class | Count | Where the list comes from |
|---|---|---|
| The primitives of comint on main | 10: `comint-buffer-p`, `comint-console`, `comint-history-next`, `comint-history-prev`, `comint-kill`, `comint-list`, `comint-process-status`, `comint-run`, `comint-send`, `comint-signal` | `rg -o 'api\.set\("comint-[a-z-]+"' src/editor/api/comint-ops.ts` |
| The primitives of comint after the piece | 11: the ten, and `comint-sends-empty-line-p` | the same |
| The doors that make a buffer of comint (the starters) | 2: `ComintManager.run`, by the primitive `comint-run` (called twice by `comint-run-program`); `ComintManager.openConsole`, by the primitive `comint-console` (called by `gh`) | `rg -n 'comint-run\b|comint-console\b' src` |
| The callers of `comint-send` under `src` on main | 2: `comint-send-line`, `comint-eof` | `rg -n '\(comint-send ' src` |
| The commands of the module `editor/commands/comint` exported | 12 before and after the piece: the piece exports none | `(export …)` of `comint.tlisp` |
| The keys bound under `comint-mode` | 6 before and after the piece: the piece binds none | `rg -n 'key-bind .*comint|keymap-set-key comint-keymap' src` |
| The lines of the module that decide of an empty input on main | 1: the branch of `comint-send-input` (`comint.tlisp:182-183`) and the comment above it | the same file |
| The rows on main whose title says that `Enter` on an empty input line sends nothing in a prompt buffer | 4: three in `test/unit/comint-prompt-908.test.ts` (`C-5: a block of Python waits …`, `C-11: a compound statement …`, `C-11: Enter on an empty input sends nothing …`) and one in `test/unit/gh-console-909.test.ts` (`C-2: Enter on an empty input runs nothing …`, the console: it stays) | `rg -n 'test.*empty input' test/unit/comint-prompt-908.test.ts test/unit/gh-console-909.test.ts` |
| The sentences of the manual that say the other rule | 2, both in the section of the prompt buffer of a program (`docs/tmax/tmax.texinfo:1925-1927` and `:1958`); the section of the console says nothing of an empty line | `rg -n 'empty input line|An empty input sends nothing' docs/tmax/tmax.texinfo` |
| The callables of the editor, and its commands | 311 commands and 1849 callables at `4b116f07a`; with the piece 311 and 1850 (the primitive `comint-sends-empty-line-p`; no command enters `M-x`) | `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts` |
| The names in the inventory of the API | 507 on main `4b116f07a`; 508 with the piece | `.chore44-baseline/api-names-static.txt`; `test/unit/editor-api-registry.test.ts` |
| The methods of the Editor | unchanged: the piece adds none | `.chore44-baseline/editor-methods.txt` |
| The files under `test/` that name comint | 15 on main `4b116f07a`; 16 with the piece (the file of rows of the editor of the process) | `git grep -l comint 4b116f07a -- test`; the same on the head |
| The files of code of the piece | 2: `src/tlisp/core/commands/comint.tlisp`, `src/editor/api/comint-ops.ts` | `git diff --name-only 4b116f07a..HEAD -- src` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. By the rule of the user of 2026-12-17 the piece is built on the recommended options and goes on; the
lead brings the questions to the user. Points 1 to 4 are those the order of the tab names.

- **Q-1 (asks)** Where the rule lives. (a) A property of the program of the buffer, set where the
  program is made: `comint-run` makes a program whose empty line is sent, `comint-console` a console
  whose empty line sends nothing; the command asks it through the primitive
  `comint-sends-empty-line-p`. (b) A property kept by the module of comint, which the starters of
  the core (`run-python`, `run-node`) set by the name of the buffer. (c) An argument of
  `comint-run`. Recommended: (a): a buffer made by a call of the primitive alone has the rule of its
  door, and nothing is keyed by a name. Never a test on the name of the buffer, never a list of
  names in the key command. State: open; built on (a).
- **Q-2 (asks)** A line of spaces only. (a) It is not empty: it is sent as it is and it is an input
  of the history (Python ends a block on it too). (b) It is an empty line. Recommended: (a): the
  issue says "empty". State: open; built on (a).
- **Q-3 (asks)** The history. (a) The empty line `Enter` sends is not an input of the history. (b)
  It is kept, as an input. Recommended: (a), as the issue says. State: open; built on (a).
- **Q-4 (asks)** The prompt after the send. (a) As after any input: the empty line is a line of the
  transcript, a new empty input line opens under it, the cursor at its start. (b) Nothing is written
  in the buffer (Q-4 of #908, its option (b)). Recommended: (a). State: open; built on (a).
- **Q-5 (asks)** A program started with a file (`run-python` and `run-node` with a file). It is a
  program of `comint-run`: while it runs its empty line is sent; when it has exited nothing is sent
  and the status line says so. (a) So. (b) A program started with a file sends no empty line.
  Recommended: (a): the rule follows the door, not what the program does of its file. State: open;
  built on (a).
- **Q-6 (asks)** The draft kept for `M-n`. A draft typed before the first `M-p` is kept until an
  input is sent; (a) an empty line sent forgets it too, as any input does. (b) It is kept.
  Recommended: (a). State: open; built on (a).
- **Q-7 (asks)** The primitive `comint-send`. (a) An empty line given through the primitive is
  kept as an input, as #908 built it; only the line `Enter` sends is not kept. (b) The primitive
  keeps no empty line either. Recommended: (a): the rows of C-4 of #908 pin it, and a program can
  be given an empty line that is an input. State: open; built on (a).
- **Q-8 (asks)** A setting for a user who wants the other rule in a REPL. (a) None in this piece.
  (b) A variable of the module. Recommended: (a). State: open; nothing built.
- **Q-9** The prompts of Python (`>>> `, `... `) are not in the buffer, and the block that waits
  shows nothing of its own before its empty line is sent. Recommended: leave to #525. State: open;
  nothing built. **AMENDED by piece 2 of SPEC-523 (2026-12-28):** the prompts are in the buffer on lines of their own
  (`SPEC-523-comint-bugs.md`, its piece 2).

## Out of this piece

- The six bugs of comint that are their own rows: #523, #525, #528, #623, #651, #524. The end of
  file on a pipe (#523): `C-d` on an empty input line sends a byte, not an end of file.
- A line the program before wrote as it was ended lands in the buffer of the program started after
  it under the same name (`RECORD-948`, M-2: `>>> ... ... ` above the banner of the new Python):
  the family of #623 and #651.
- The command menu of a program (#949).
- RFC-059 (parked): the starter table, a pseudo-terminal by program, the keys that send a block
  from a file.
- A setting of the rule for a user (Q-8).

## Where the rest is

- The record of the run: `RECORD-948-empty-line.md`.
- The order of the tab: `COMINT948-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/948/` (not committed).
- The issue: #948.
