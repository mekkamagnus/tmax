# SPEC-523 — The six bugs of comint: #523, #525, #528, #623 with #651, #524, in five pieces

Status: **PIECE 1 (#523) LANDED on main `f3351b3be` on 2026-12-28 at 08:48** (the commit of the landing `a54732f89`), grade 9 at round 3
(glm-5.4[1m]; rounds 1 and 2 said 7 and 8, their findings fixed); #523 CLOSED at 08:49 by one comment and the close command; the branch was
rebased four times under the piece. **PIECE 2 (#525) LANDED on main `bbf38015a` on 2026-12-28 at 19:05**, grade 9 at round 1
(glm-5.4[1m]; its nine minors fixed after the 9); #525 CLOSED by one comment and the close command; the branch was rebased THREE times
under the piece (the landings of #872, of #863 piece 2 and of #892: the LIGHTER SET each time). What it built: the reader gives a part of a
line after a pause of 50 ms, at an input sent and before a line of the other stream, with its stream and a mark; the module shows it as a
provisional line of the transcript, rewritten while it is the last line. Its rows are seen red on main (22 of 23; the record). **PIECE 3 (#528) LANDED on main `538e21b47` on 2026-12-29 at 01:28**, grade 9 at round 1 (glm-5.4[1m]; its
four minors fixed after the 9); #528 CLOSED by one comment and the close command; the branch was NOT rebased under the piece (main `51e919f0c` did
not move: the push is a fast-forward). What it built: the buffer of a file is `*LABEL:NAME*`, and `*LABEL:NAME*<N>` for another file of that
name (the first N from 2 that no buffer has), in T-Lisp alone; a buffer belongs to its file (the table keeps the path and the identity of the
buffer that ran it). Its rows are seen red on main (17 rows as they land: 12 red, 5 guards; the record, under "The rows seen red on main
(piece 3)"). Pieces 4 and 5 Pieces 4 and 5
are not started. The walk of the mutants, the sweep once and the LIGHTER SET of piece 1 are in the record, under "Evidence". The twelve points of
piece 1 under Open stay proposals (Q-4, Q-11 and Q-12 are asked of the user); the four of piece 2 (Q-13 to Q-16) and the three of piece 3 (Q-17 to
Q-19) are asked of the user.

The fixed part of a row that goes through a grading loop, in five pieces. The history of the rounds is in the record
file: `RECORD-523-comint-bugs.md` beside this file. This file changes only when the goal, a criterion, a decision, the
census, a point under Open, a point under "Out of this piece" or "Where the rest is" changes, or its Status. Rule:
`rules/specs.md`.

## Goal

Six faults of comint, found by the tabs of #500, #496 and #498, are mended, each by a piece that lands alone at 9 on
the branch `issue-523`:

1. **#523 — a REPL on a pipe.** `M-x run-node` starts a REPL of Node (its buffer is not empty any more), and the end
   of the input of a program is a real end: `comint-eof` ends a REPL, and `C-d` sends it from an empty input line.
2. **#525 — a prompt that has no end of line** is shown when the program writes it.
3. **#528 — two files with one name** in two folders get two buffers.
4. **#623 with #651 — the end of a program has one owner:** the end is made by the pid the run owns, its liveness
   read after a delay, and the list no longer names a buffer whose program is ended.
5. **#524 — the papers say what the code does:** the ADR and the spec say what the code did at the decision and
   what changed since (a documentation piece).

A piece that an earlier one makes smaller or larger is sized again here, in a commit of its own that says why.

## Decisions of the user

- 2026-12-17: "Insert-mode RET sends the input region; normal-mode Enter on a prompt line copies that line into a
  fresh input region; C-c interrupt / C-d EOF work in insert mode." (the four questions on the keys of comint, quoted
  in RFC-059, D1; `SPEC-908-comint-prompt-buffer.md`, "Decisions of the user"). Piece 1 binds the `C-d` of that
  decision, which #908 left unbound because of #523.
- 2026-12-17: "Keep the shipped `comint-*` T-Lisp names; grow keyword arguments." (RFC-059, D2). The piece adds one
  primitive and changes no name.
- 2026-12-17: the name of the buffer of a program says the file without its folder (Q-2 of #500, quoted in #528).
  Piece 3 keeps the folder out of the name.
- 2026-12-17: "Recommended options at once": a question no longer stops a piece.
- 2026-12-27: the row "The six bugs of comint" is the next row `#todo` of the task file, in pieces on one branch
  (`BUGS523-ORDER.md`, the order of the lead).

## The pieces, in their order

Each piece lands alone: its own rows seen red on main, its own loop (bar 9, the first 9 stops it, cap ten; the grader
`glm-5.4[1m]`), its own walk of the mutants, its own chain of the end, ONE comment on its issue that closes that issue
alone.

| Piece | Issue | What it shows | Its criteria |
|---|---|---|---|
| 1 | #523 | A REPL of Node started without a file is a REPL; the end of the input of a program is a real end of file; `C-d` sends it; `comint-eof` is a command of `M-x` | C-1 to C-11 (below, written before the build; C-3 and C-4 amended after rounds 1 and 2) |
| 2 | #525 | A text that does not end a line (the prompt `>>> ` of Python) is shown when the program writes it, as a provisional line of the transcript that takes the whole line when its end comes; through a real client | C-12 to C-21 (below, written before the build) |
| 3 | #528 | `run-node a/x.js` and `run-node b/x.js`: two buffers, two programs; the second ends neither the first nor its program | C-22 to C-29 (below, written before the build) |
| 4 | #623, #651 (and #952 when its rows show that it comes from the cause of #623) | `comint-kill` and the end of the editor end the program and what it started; `comint-list` names no buffer whose program is ended; the end of a program is one code path | written before its build |
| 5 | #524 | ADR-0197 and SPEC-100 say what the code did at the decision and what each landing since changed (a documentation piece: bar 9, at most three rounds) | written before its build |

## Piece 1 — #523: a REPL on a pipe, and the end of the input

### What is built

**A REPL of Node.** `run-node` without a file starts `node -i`: Node is told to be a REPL although its input is not a
terminal. Measured on main (`RECORD-523`, M-2): it prints its banner, answers each input under it (`1+1` gives
`> 2`) and keeps what was defined. `run-node` with a file runs the file, as on main (Q-5 of #948).

**The end of the input is a real end of file.** The program is started with pipes, as on main. The end of its input
is the closing of the pipe it reads: the primitive `comint-send-eof` (one string, the name of the buffer) gives it.
It answers a word:

| Answer | When |
|---|---|
| `"sent"` | the end of the input was written now; nothing more can be written to the program |
| `"closed"` | the end was sent before |
| `"exited"` | the program has exited |
| `"console"` | the buffer is a console: its program reads nothing of the editor |
| `nil` | the buffer is not a buffer of comint |

A REPL ends by itself when it reads the end (`run-python`, `run-node`: exit 0; measured, M-8). A program that reads
nothing of its input stays running. A wrong count and a wrong type are refused.

**`comint-send` answers what it did.** `t` when the text was written to the program (or queued in a console), `nil`
when it was not: a buffer that is not of comint, a program that has exited, an input whose end was sent. Before this
piece it answered `nil` always. On Bun 1.4.5 a write after the end of a pipe throws nothing and writes nothing
(measured, M-8): the manager alone knows that the input is closed, and it says it here. The history keeps ONE rule with it: a text that reached the program is kept as an input; a text that did not is not (a buffer that is not of comint, a program that has exited, a closed input). Before this piece the primitive kept such a text for a program that had ended, as the entry of the reference said and its example pinned (round 1, finding 1).

**`comint-eof`** (`M-x`, and `C-d` in the `insert` state, bound in `comint-mode` alone):

- On an empty input line of a program of comint, the end of the input is sent and the status line says so.
- With text on the input line, nothing is sent and the status line says that the end is sent from an empty line — unless the cause is the program's: a program that has exited and a console are named before the input line is read (one sentence by cause, round 2, finding 2).
- `comint-eof` is a command of `M-x` (it declares `(interactive)`): the commands of the editor are 312 with it (round 2, finding 1; Q-12).
- In a console nothing runs: the status line says that a console has no input to end. (On main the byte `\x04` was
  one word of a line of the console, and the command ran with it as an argument: measured, M-5.)
- When the program has exited, when the end was sent before, or the buffer is not of comint: nothing is sent and the
  status line says which.
- The history of the inputs keeps nothing of it.

**After the end of the input**, a line typed and sent by `Enter` is not sent: it stays on the input line, the
transcript gains no line, the history keeps nothing, and the status line says that the input of the program is
closed.

**The papers** say what the code does: the manual (`docs/tmax/tmax.texinfo`: the section of the prompt buffer of a
program), the reference of T-Lisp (`docs/tmax/tlisp.texinfo`: the entry of `comint-send-eof`; the entry of
`comint-send`, whose answer changes), the docstrings of `comint-eof`, `run-node` and `comint-send-input`, and the point
Q-5 of SPEC-908 (which left `C-d` unbound because of this issue).

### The criteria of piece 1

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `M-x run-node` without a file starts a REPL: the banner of Node is in the buffer with the cursor on the input line under it, the editor in the `insert` state, the program running; `1+1`, `Enter`: the answer `2` is in the buffer under the input, a new empty input line under it with the cursor at its start; the REPL keeps what was defined (`x = 5` then `x`: `5`). `run-node` with a file runs the file and the program exits, as on main (a row that guards what must not change) | `test/unit/comint-repl-523.test.ts`, the rows `C-1 …` |
| C-2 | The primitive `comint-send-eof` takes one string and answers by its table: `"sent"` for a program whose input is open, `"closed"` the second time, `"exited"` for a program that has exited, `"console"` for a console, `nil` for a buffer that is not of comint; a wrong count and a wrong type are refused | the same file, the rows `C-2 …` |
| C-3 | `M-x comint-eof` on an empty input line ends a REPL by itself: Python and Node exit with the code 0, `comint-process-status` says `exited:0`, the status line says that the end was sent, the command writes no byte in the buffer, and the history keeps nothing of it. (A REPL writes its last prompt as it ends: that line is the program's, and its showing is with #525.) A program that reads nothing of its input stays running | the same file, the rows `C-3 …` |
| C-4 | After the end of the input, `Enter` sends nothing: the text stays on the input line, the transcript gains no line, the history keeps nothing, and the status line says that the input of the program is closed. `comint-send` answers `t` when the text was written and `nil` when it was not (a buffer that is not of comint, a program that has exited, a closed input); in a console it answers `t` and the command runs. ONE rule for the history (AMENDED after round 1, finding 1: the criterion said nothing of a program that has exited, and the primitive kept such a text): a text that reached the program is kept as an input, a text that did not is not, for a program that has exited as for a closed input | the same file, the rows `C-4 …`; `test/unit/comint-prompt-908.test.ts`, its row `C-4 …` as amended on its purpose |
| C-5 | In a console `comint-eof` runs nothing: no command is started, the buffer and the history are as they were, and the status line says that a console has no input to end | the same file, the rows `C-5 …` |
| C-6 | `C-d` in the `insert` state of a buffer of comint is bound to `comint-eof`, in `comint-mode` alone: on an empty input line it sends the end of the input (the REPL exits with the code 0); with text on the input line nothing is sent, the text stays, the program still runs and the status line says so. In a buffer of another mode `C-d` in the `insert` state is as on main (a row that guards what must not change), and in the `normal` state it is half a page down, as on main (a row that guards what must not change) | the same file, the rows `C-6 …` |
| C-7 | Through the real client in a pseudo-terminal: `M-x run-node`, `1+1`, `Enter`: `2` is on the screen under the input; `C-d` on the empty input line: the status line of the screen says that the end was sent and the program is `exited:0`; `2+2`, `Enter`: nothing is sent, the text stays on the input line of the screen | `test/unit/comint-prompt-client-908.test.ts`, the row `C-7 (#523) …` |
| C-8 | The manual, the reference and the docstrings say what the code does: the section of the prompt buffer of a program says that Node.js started with no file is a REPL and what `C-d` does, and no sentence of it says that the buffer of Node.js stays empty; `C-d` is an item of the table of its keys; the reference has ONE entry of `comint-send-eof` and each line of its examples gives what it says; the entry of `comint-send` says its answer and each of its examples gives what it says; the docstrings of `comint-eof` and `comint-send-input` say the rule; Q-5 of SPEC-908 says that `C-d` is bound since #523; every reader of the manual, of the keys, of the reference and of the docstrings passes, and the readers that count the callables and the names of the API count the name of the piece | `test/unit/comint-repl-523.test.ts`, the rows `C-8 …`; `test/unit/manual-keys-470.test.ts`, `test/unit/manual-mode-keys-470.test.ts`, `test/unit/tlisp-reference-469.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`, `test/unit/editor-api-registry.test.ts`, `test/unit/chore44-baseline-inventory.test.ts` |
| C-9 | Every new row is seen red before the change with the files of code of main `fe512888b` as the base of the branch holds them, save the rows that guard what must not change (green there by design), and green on the head of each round; and, for the rows AS THEY LAND, again with the files of code of the main the branch is rebased on at the landing (AMENDED after round 3, finding 2: two rows of round 2 had no red on a copy of main; and after each move of main that followed, on the main it is rebased on at the landing: `fb6a7e321`, `c27dfe93e`, then `dcf100e97`) `(record)` | the table of the record |
| C-10 | The three typechecks pass | `bun run typecheck:src`, `typecheck:test`, `typecheck` |
| C-11 | The landing of the piece holds the checks the order names and their evidence is read `(record)` | the Evidence of the record |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit of its own
that says why.

## Piece 2 — #525: a text that has no end of line is shown when the program writes it

### What is built

**The reader** (TypeScript, `src/editor/api/comint-ops.ts`, a fact of the stream): each stream of the program is read as before, and every
character of it is given to the buffer ONCE, with the name of its stream (`"out"` or `"err"`). A text that does not end a line is no
longer held back until its line ends: when nothing more came on that stream for a short pause (50 ms), what it wrote since its last end of
line and was not given yet is given as a PROVISIONAL text (marked so); when more of it comes, that again, the same way; when its end of
line comes, the rest of the line is given as a line (nothing, when all of it was given already), as before for a line. A part still there
when the stream closes is given as a line, as on main. A part of zero characters is never given, and nothing more is given when all of
the text of the stream was given already. The pause is also
what keeps the order of the two streams in what they wrote in one burst: a result written on one stream and the prompt that follows it
on the other (Python writes both in the same millisecond) land in the order they were written, because the line waits for nothing and
the tail waits for the pause. **The pause ends at an input.** When an input, or its end, is sent to the program, what the two streams hold
at that moment is given at once, the same way (marked provisional): nothing the program wrote BEFORE it read an input can be the beginning
of a line it wrote after. Without it two prompts met in one text when an input was sent inside the pause — the prompt of Python written
before the input and the prompt written after its answer were shown as `>>> >>> ` on one line, under the answer (`RECORD-523`, M-32). **The pause ends at a line on the other stream too.**
What the program wrote on one stream before it wrote a line on the other is given before that line: two pipes carry no order but the
time each text arrived, and it is kept as far as that tells. An input sent before Python wrote its first prompt met the two prompts the
same way, and the answer the program wrote between them on its other stream tells them apart (M-32). What the pause still joins is a
text that grows on ONE stream with nothing between its pieces.

**The module** (`src/tlisp/core/commands/comint.tlisp`, the rule): `comint-output` takes a third argument, the stream of a provisional
text (`nil` for a line).

| What the program's stream gave | What the buffer does |
|---|---|
| a provisional text, and that stream has no provisional line in the buffer | the text becomes a new line of the transcript above the input (the cursor follows as for any line the program writes); the buffer keeps the line for that stream |
| a provisional text, and that stream has a provisional line that is STILL THE LAST LINE OF THE TRANSCRIPT | the text is joined to the text of that line: the line is the module's, so the count of the fixed lines is lowered by one while its text is replaced, and raised again |
| a provisional text, and that stream's provisional line is no longer the last line of the transcript (an input was sent under it, or the program wrote on the other stream) | that line stays as it is; the text becomes a NEW provisional line at the end of the transcript, which the buffer keeps for that stream |
| a line, and that stream's provisional line is still the last line of the transcript | the rest of the line is joined to the text of the provisional line, which is a line of the transcript like any other; the buffer forgets it |
| a line, and that stream's provisional line is no longer the last line of the transcript | that line stays as it is; the rest of the line is a new line of the transcript, as on main — NOTHING when the rest is empty: the provisional line stands whole as it is, and no empty line is added for the end of its line (a program that asks, reads a line and ends the line of its prompt after it, as `input` of Python does on a pipe; round 1, finding 6); the buffer forgets the provisional |
| a line, and that stream had no provisional line | as on main: a new line of the transcript |
| a line or a provisional text without a stream (a call of `comint-output` by hand) | a text that ends with its line break is a line, as on main |

"Still the last line": the line the buffer kept for that stream is the line before the first line of the input (the count of the fixed lines less one) when the next text of that stream comes. The rule was other in the first text of this spec (the provisional line always took the whole line): read against two sessions of Python, it put the first line of a traceback ABOVE the input that caused it (`>>> Traceback (most recent call last):`, then the input, then the rest of the traceback) and the next prompt ABOVE the results of a block (`... ... >>> `, then `0`, `10`).

When a buffer is opened for a program (`comint-buffer-open`), the provisional lines its name kept are forgotten: a program started
under the name of one that is gone rewrites nothing of the old one.

**What a person sees.** In the prompt buffer of Python the prompt `>>> ` stands on its own line above the input as soon as Python
writes it, and again under the answer of each input; the input sent is a line under the prompt, as in a terminal where the prompt heads
the line of the input:

```text
>>> 
1+1
2
>>> 
```

While a block waits for its empty line each continuation prompt `... ` stands on a line of its own under the line that made it (the
inputs stand between them), and the prompt `>>> ` comes under the results of the block:

```text
>>> 
for i in range(2):
... 
    print(i * 10)
... 

0
10
>>> 
```

A traceback begins under the input that caused it, and the prompt comes under its last line. A text that grows while nothing else
happens (a prompt that appears in pieces, a progress bar) is ONE line that grows (`a prom`, `a prompt> `, `a prompt> after one second`):
it is rewritten while it is the last line of the transcript, and takes its end of line when that comes. Nothing the program writes is
held back until its line ends, and nothing the program writes on one line is shown on two lines unless an input was sent in between.

One limit of the pipes stays: an input sent BEFORE its prompt is shown stands above that prompt (the prompt comes under the input, on
its own line), and when the empty line that ends a block is sent in the pause before Python wrote its continuation prompt `... `, the
prompt `>>> ` that answers the empty line joins it (`... >>> `): the two prompts are one line of the stream, and nothing stands between
them (`RECORD-523`, M-31). A pseudo-terminal would echo the end of line of the user (RFC-059, parked).

The order of the two streams is the order in which the reader READ them, as far as that goes. A line on one stream gives what the other
holds first; when a program writes a line on one stream and at once a prompt on the other (Python: the answer, then its prompt), and the
prompt is read before the line, the two are inverted — the prompt above the answer. Nothing on two pipes tells the written order apart.
Seen once, in twelve runs of a script that writes on its two streams in three bursts under loads of 4 to 10 — two prompts of the errors
read in ONE read, after the line written between them (`RECORD-523`, M-36) — and never in 200 inputs of Python read in a row (M-34): a
limit of the pipes like the one before (round 1 of piece 2, finding 5).

**The papers** say what the code does: the manual (`docs/tmax/tmax.texinfo`: the paragraph of the prompt of Python in the section of
the prompt buffer of a program), the reference of T-Lisp (`docs/tmax/tlisp.texinfo`: the introduction of the section of the comint
buffers, which says what `comint-run` gives and when), the docstring of `comint-output`, and the two points that left the prompt to this
piece (SPEC-908, Q-6; SPEC-948, Q-9).

### The criteria of piece 2

| ID | Criterion | Evidence |
|---|---|---|
| C-12 | In the prompt buffer of Python the prompt `>>> ` is a line of the transcript above the input, shown when Python writes it: after the banner a line `>>> ` with the cursor on the input line under it (the `insert` state); after `1+1`, `Enter`: `1+1`, `2`, then a line `>>> `, the cursor on the input line under it; so after each input | `test/unit/comint-prompt-525.test.ts`, the rows `C-12 …`; `test/unit/comint-prompt-client-908.test.ts`, the row `C-12 (#525) …` |
| C-13 | A block of Python: after `for i in range(2):`, `Enter` a line `... ` is shown while the block waits; after the line indented a line `... ` again, under it (the first stays: the input stands between); after the empty input line the results `0` and `10` are under the empty line, and a line `>>> ` under them. A traceback begins UNDER the input that caused it (`Traceback (most recent call last):` on its own line), its other lines follow, and a line `>>> ` is under its last line | the same file, the rows `C-13 …` |
| C-14 | A text that does not end a line is shown when the program writes it, whatever the program: a program that writes `a prompt> ` and one second later `after one second` with its end of line: `a prompt> ` is on the screen (a provisional line) before the second is over, and the buffer holds ONE line `a prompt> after one second` after it; the tail is never held back and never shown as two lines; a program that asks, reads a line and ends the line of its prompt after it leaves no empty line (the prompt, the input, what follows) | the same file, the rows `C-14 …` |
| C-15 | The reader, at its door: the callback of `ComintManager.run` receives every character of a line of the stream once: a line as its end of line comes, at once, with the name of its stream (`"out"`, `"err"`) and no mark of a tail; a part of a line after the pause, with its stream and the mark of a tail; the part that follows the same way; the rest of the line when its end of line comes (nothing when all of it was given); a part still there when the stream closes as a line; a part of zero characters is never given; an input, or its end, sent inside the pause gives what the streams hold at once, the same way, before the input is written; a line that comes from one stream inside the pause gives what the other stream holds first, before it | the same file, the rows `C-15 …` |
| C-16 | Two streams: a result written on one stream and the prompt that follows it on the other, in one burst, land in that order (`2` before `>>> `) — read five times in a row in Python; and in a program that writes on its two streams in three bursts everything written is in the buffer: each line of the output alone and in its order, three prompts made of the piece `err> ` alone, the empty input line under them, and no line of the output inside a prompt line. The ORDER of the two streams is the order of their reads, which two pipes do not promise (AMENDED after round 1: the criterion asked for an alternation that a read of two prompts together breaks; M-36 of the record) | the same file, the rows `C-16 …` |
| C-17 | The provisional line is the module's: a change of it is refused as of any line of the transcript; while it is the last line of the transcript, the text that continues it is joined to it (the buffer gains no line, the cursor stays where it was: its column, on the input or on the transcript); once an input was sent under it, it stays and what continues it on that stream goes under the input (the buffer gains a line); a provisional text that arrives in a buffer that is not shown changes neither the buffer shown nor its cursor; a program started under the name of one that kept a provisional line rewrites nothing of it | the same file, the rows `C-17 …` |
| C-18 | The manual, the reference and the docstrings say what the code does: the section of the prompt buffer of a program says that the prompt of Python is shown when Python writes it, and no sentence of the manual says that it does not reach the buffer; the introduction of the comint buffers in the reference says what the reader gives and when; the docstring of `comint-output` says the rule; Q-6 of SPEC-908 and Q-9 of SPEC-948 name this piece; every reader of the manual, of the keys and of the reference passes, and the readers that count the callables and the names of the API count no new name (the piece adds none) | the same file, the rows `C-18 …`; `test/unit/manual-keys-470.test.ts`, `test/unit/manual-mode-keys-470.test.ts`, `test/unit/tlisp-reference-469.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`, `test/unit/editor-api-registry.test.ts` |
| C-19 | Every new row is seen red before the change with the files of code of main as the base of the branch holds them, save the rows that guard what must not change (green there by design), and green on the head of each round `(record)` | the table of the record |
| C-20 | The three typechecks pass | `bun run typecheck:src`, `typecheck:test`, `typecheck` |
| C-21 | The landing of the piece holds the checks the order names and their evidence is read `(record)` | the Evidence of the record |

## Piece 3 — #528: two files with one name in two folders get two buffers

### What is built

**The module** (`src/tlisp/core/commands/comint.tlisp`, the rule). TypeScript changes not at all: no primitive enters, and
`comint-run` makes a new, empty buffer under the name it is given, as before. `run-node` and `run-python` with a file choose the
name of the buffer before the program starts. The name says the file without its folder, by the decision of the user (Q-2 of
#500): `*LABEL:NAME*`. A buffer of ANOTHER file of that name makes the name `*LABEL:NAME*<N>`, for the first N from 2 — the way
the views of a terminal are named (`terminal-view-free-name`, #681). **A buffer belongs to its file.** The module keeps the path
of the file by the name of the buffer (`comint-paths`), written by the run that takes the name. A run of a file reads the names in
their order (`*LABEL:NAME*`, `*LABEL:NAME*<2>`, `*LABEL:NAME*<3>`, …) and:

| The name it reads | What the run does |
|---|---|
| no buffer has it | takes it: a new buffer, and its program in it |
| a buffer has it, and the table says it is the buffer of THIS file | takes it: the program of the run before is ended and the buffer is new and empty, as on main (the row of #500, "a second run of one file") |
| a buffer has it, and it is NOT the buffer of this file: the table names another file, names no run, or was written for a buffer that is gone | reads the next name: that buffer keeps its name, its text and its program |

The table is read only for a name a buffer has. It keeps, by the name, the path AND THE IDENTITY of the buffer the run made
(`buffer-id`, #375: a number per live name, which dies with a kill and with a `buffer-create`). A buffer killed, one renamed, and one
made anew under the name by hand are another buffer: a record whose buffer is gone does not make the buffer of the name the file's
(round 1, finding 2). The table is the interpreter's, as the provisional lines of piece 2 are (`comint-tails`). It is written when the
run succeeded: a start that fails (the program is not found) leaves the empty buffer it made with no record, and the next run of the file
takes a numbered name.
Without FILE the two commands start their REPL in `*node-repl*` and `*python-repl*`, as before.

**What a person sees.** The status line names the buffer the command opened, and the mode line shows it:

```text
(run-node "~/a/x.js")   node: *node:x.js*
(run-node "~/b/x.js")   node: *node:x.js*<2>      (a/x.js goes on running in *node:x.js*, and what it wrote stays there)
(run-node "~/c/x.js")   node: *node:x.js*<3>
(run-node "~/a/x.js")   node: *node:x.js*         (the buffer of a/x.js again: new and empty; its run before is ended)
```

A file is given to the two commands as their argument. The prompt of `M-x` asks for none: from the keyboard a file is run by a
form at `M-:` (Q-19), and the manual says so in one sentence, where it said nothing of a file before this piece.

### The criteria of piece 3

| ID | Criterion | Evidence |
|---|---|---|
| C-22 | `run-node a/x.js`, then `run-node b/x.js`, the two programs running: the second answers `node: *node:x.js*<2>` and shows that buffer, which holds what `b/x.js` writes; `*node:x.js*` keeps what `a/x.js` wrote, its program still runs and answers a line sent to it; `comint-list` names the two buffers; no name holds a folder | `test/unit/comint-buffer-name-528.test.ts`, the rows `C-22 …` |
| C-23 | The numbers: a third file of that name gets `*node:x.js*<3>`; the first name that no buffer has is taken (when the buffer `<2>` is gone, the next file of that name gets `<2>`); `run-python` names `*python:x.py*` and `*python:x.py*<2>` the same way; the name is that of the file, whatever characters it holds (a quote); a file of another name has its own buffer, as before (a row that guards what must not change) | the same file, the rows `C-23 …` |
| C-24 | A buffer belongs to its file: the same file run again takes the buffer it had — its program before is ended, the buffer is new and empty and holds the output of the second run alone, while the first runs and after it has exited; a file whose program has exited keeps its buffer and what it wrote when another file of that name is run (the second takes `<2>`); without a file the two commands open `*node-repl*` and `*python-repl*` as before (a row that guards what must not change) | the same file, the rows `C-24 …` |
| C-25 | Through the real client in a pseudo-terminal: `M-:`, the form `(run-node "~/a/x.js")`, `Enter`: the screen holds `started a/x.js` and its mode line shows `*node:x.js*`; Escape, `M-:`, the form `(run-node "~/b/x.js")`, `Enter`: the screen holds `started b/x.js` alone and its mode line shows `*node:x.js*<2>`; the daemon names the two buffers, the program of the first running | the same file, the row `C-25 …` |
| C-26 | The papers say what the code does: the comment of `comint-run-program` and of the function that names the buffer say the rule; the entry `comint-run` of the reference says what names the two commands give, and its Info file is built again; the manual says, in the section of the prompt buffer of a program, how a file is run, the name of its buffer, the numbered names and that a buffer belongs to its file; the line of SPEC-500 that said the two files have one buffer names this piece; every reader of the manual, of the keys and of the reference passes, and the readers that count the callables, the commands and the names of the API count what they counted before the piece (it adds none) | the same file, the rows `C-26 …`; `test/unit/tlisp-reference-469.test.ts`, `test/unit/manual-keys-470.test.ts`, `test/unit/manual-mode-keys-470.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`, `test/unit/editor-api-registry.test.ts` |
| C-27 | Every new row is seen red before the change with the files of code of main `51e919f0c` as the base of the branch holds them, save the rows that guard what must not change (green there by design), and green on the head of each round `(record)` | the table of the record |
| C-28 | The three typechecks pass | `bun run typecheck:src`, `typecheck:test`, `typecheck` |
| C-29 | The landing of the piece holds the checks the order names and their evidence is read `(record)` | the Evidence of the record |

## The criteria of pieces 4 and 5

Written in this file before the build of each piece, in a commit of its own.

## The criteria of the row

| ID | Criterion | Evidence |
|---|---|---|
| R-1 | The pieces land on main in the order of the table above, each alone at 9, each with ONE comment on its issue that closes that issue alone; no commit of a piece names the issue of another `(record)` | the Evidence of the record |
| R-2 | A row that a piece makes green without its fix is kept as the guard of what must not change, and the issue is closed by a comment that names the landing that mended it | the record, the comment on the issue |

## The census of each class

Every member is found by a search of the code on main `fe512888b`.

| Class | Count | Where the list comes from |
|---|---|---|
| The issues of the row | 6, all OPEN on 2026-12-27: #523, #525, #528, #623, #651, #524 | `gh issue view <n> --json state` |
| The primitives of comint on main | 11: `comint-buffer-p`, `comint-console`, `comint-history-next`, `comint-history-prev`, `comint-kill`, `comint-list`, `comint-process-status`, `comint-run`, `comint-send`, `comint-sends-empty-line-p`, `comint-signal` | `rg -o 'api\.set\("comint-[a-z-]+"' src/editor/api/comint-ops.ts` |
| The primitives of comint after piece 1 | 12: the eleven, and `comint-send-eof` | the same |
| The calls of `Bun.spawn` under `comint-ops.ts` | 2, both with pipes after piece 1 too: no pseudo-terminal is started by comint | `rg -n 'Bun.spawn' src/editor/api/comint-ops.ts` |
| The callers of the manager's `send` | 1: the primitive `comint-send`, called by `comint-send-line` and (on main) by `comint-eof` | `rg -n 'manager\.send\(|\(comint-send ' src` |
| The keys bound under `comint-mode` on main | 6: `Enter` and `C-j` in the table of the editor; `Enter`, `M-p`, `M-n`, `C-c C-c` in the keymap of the buffer | `rg -n 'key-bind .*comint\|keymap-set-key comint-keymap' src` |
| The keys bound under `comint-mode` after piece 1 | 7: the six, and `C-d` in the `insert` state | the same |
| The rows on main that read the answer of `comint-send` | 1: `test/unit/comint-prompt-908.test.ts:415` (it expects `nil` where the text was written) | `rg -n 'expect\(evalTlisp.*comint-send' test/unit` |
| The places on main that keep in the history a text the program did not receive | 1: the primitive `comint-send` keeps every text but those given with `t`, written or not; the entry of the reference says it and its second block of examples pins it for a program that has ended. With piece 1: 0 (one rule, Q-11) | `rg -n 'pushHistory' src/editor/api/comint-ops.ts`; `rg -n 'kept also after' docs/tmax/tlisp.texinfo` on main |
| The examples of the reference where `comint-send` answers | 9: 6 where the text was written or queued (`tlisp.texinfo:7769`, `:7792`, `:7793`, `:7797`, `:7799`, `:7941`) and 3 where it was not (`:7767`, the line before its buffer is made; `:7770`, a buffer that is not of comint; `:7782`, a program that has ended) | `rg -n 'comint-send .*; => nil' docs/tmax/tlisp.texinfo` |
| The commands of the module `editor/commands/comint` exported | 12 before and after piece 1: the piece exports none | `(export …)` of `comint.tlisp` |
| The commands of the editor, and its callables | 311 commands and 1850 callables on main; with piece 1: 312 and 1851 (the primitive `comint-send-eof`; `comint-eof` declares `(interactive)` since round 2) | `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts` |
| The names in the inventory of the API | 508 on main; 509 with piece 1 | `.chore44-baseline/api-names-static.txt`; `test/unit/editor-api-registry.test.ts` |
| The files under `test/` that name comint | 16 on main; 17 with piece 1 (the file of rows of the editor of the process) | `git grep -l comint fe512888b -- test`; the same on the head |
| The places on main that end a program of comint with one signal | 2: `ComintManager.kill` (`SIGTERM` alone, `alive` set to false at once) and `ComintManager.destroyAll` (called by nothing under `src`) — piece 4 | `rg -n 'SIGTERM|destroyAll' src`; `rg -n 'destroyAll' src` |
| The calls of the reader of a stream (`readLines`) and what it gives | 2 calls (the output and the errors of the program), 2 arguments to the callback (the buffer, a line) on main; with piece 2: FOUR arguments always (the buffer, the text, the name of its stream, the mark of a tail); a part of a line is marked so | `rg -n 'readLines\(' src/editor/api/comint-ops.ts`; `rg -n 'manager.run\(' src/editor/api/comint-ops.ts` |
| The arguments of `comint-output` in the module and in the wiring of the editor | 2 (the buffer, a text that ends with a line break) on main; 3 with piece 2 (the stream of a provisional text, or `nil`) | `rg -n 'comint-output' src` |
| The sentences of the manual that the pieces change | piece 1: 1 (`tmax.texinfo:1917-1918`, "Node.js started with no file is not a REPL on the pipe …") | `rg -n 'not a REPL\|stays empty' docs/tmax/tmax.texinfo` |
| The places that build the name of the buffer of a FILE for a program of comint (piece 3) | 1 on main `51e919f0c`: `comint-run-program` (`comint.tlisp:41`, `*LABEL:NAME*` always); with piece 3: 1, in `comint-buffer-name-for` (the line of `comint-run-program` no longer builds it: it calls the function) (AMENDED after round 1, finding 3: the row said 2) | `rg -n 'last \(string-split path "/"\)' src` |
| The names numbered after a first of one name in the core, before piece 3 | 2: `terminal-view-free-name` (`*terminal*<N>`, N from 2, the first that is free: `shell.tlisp:115-123`) and `help-source-new` (`BASE <N>`, a page of the source of a definition: `describe.tlisp:1923-1931`). Piece 3 takes the first form (a buffer of the editor) | `rg -n -F '<" (number-to-string' src` |
| The rows on main that pin a name `*node:…*` or `*python:…*` | 22 lines in 2 files: `test/unit/run-commands-500.test.ts` (20) and `test/unit/comint-repl-523.test.ts` (2); each names the FIRST name of a file, which piece 3 keeps | `git grep -c -e '\*node:' -e '\*python:' HEAD -- test` |
| The papers on main that say what the name of the buffer of a file is | 2: the comment of `comint-run-program` (`comint.tlisp:24-33`) and the entry `comint-run` of the reference (`tlisp.texinfo:7934-7950`: the commands "give the name of their buffer as the third argument"); the manual says nothing of a file (`rg -n 'run-node' docs/tmax/tmax.texinfo`: its REPL alone), and SPEC-500 says in "Out of this piece" (`:82`) that two files of one name have ONE buffer | the same searches |
| The files under `test/` that name comint | 19 on main `51e919f0c`; 20 with piece 3 (the file of rows of the piece) | `git grep -l comint HEAD -- test`; the same on the head |
| The primitives, the commands and the callables after piece 3 | on main `51e919f0c` and with piece 3, the same: 12 primitives of comint, 1919 callables (`tlisp-repl-393.test.ts`, its line of the count), 509 names in the inventory of the API (`editor-api-registry.test.ts`); the commands of the editor are compared by their list, not by a number, and the piece declares no `(interactive)`: it adds no name | `rg -o 'api\.set\("comint-[a-z-]+"' src/editor/api/comint-ops.ts`; `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts`, `test/unit/editor-api-registry.test.ts` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the text. By the rule of
the user of 2026-12-17 the piece is built on the recommended options and goes on; the lead brings the questions to the
user. Points 1 to 3 are those the order of the tab names; points 4 to 12 are those of piece 1; points 13 to 16 are those of piece 2;
points 17 to 19 are those of piece 3.

- **Q-1 (asks)** The pieces, their order and what each lands. (a) The five pieces of the table above, in the order of
  the row of the task file, each landing alone at 9 on this branch. (b) Other pieces, or another order. Recommended
  (the lead): (a). State: open; built on (a).
- **Q-2 (asks)** #952 (a line that the program before wrote as it was ended lands in the buffer of the program
  started after it under the same name). (a) It is IN piece 4 when its rows show that it comes from the cause of
  #623. (b) Its own issue. Recommended (the lead): (a), read with piece 4. State: open; read with piece 4.
- **Q-3 (asks)** A row that a piece makes green without the fix. (a) The row is kept as the guard of what must not
  change, the issue is closed by a comment that names the landing that mended it, and the piece is not built.
  Recommended (the lead): (a). State: open; built so if it comes.
- **Q-4 (asks)** How a REPL is started and how its input is ended (the order recommends the pseudo-terminal). 
  (a) A pseudo-terminal for every REPL, as the order recommends: `\x04` is then an end of file by the line discipline
  of the terminal. (b) The pipes stay; `run-node` starts `node -i`; the end of the input is the closing of the pipe
  (`comint-send-eof`). Recommended: **(b)**, on the measures of the record (M-2, M-8, M-9, M-10) and on the findings
  1 to 3 of section 0 of RFC-059: on a pseudo-terminal each REPL echoes the typed line by its own line editor
  (`stty -echo` on the slave changes nothing: measured), so the line would stand twice in the buffer that #908 built;
  Python 3.13 sends escape sequences there under a full terminal type (837, RFC-059, 1.7); and a pseudo-terminal by
  program is a part of RFC-059, which is parked and is not in this row. On a pipe `node -i` is a REPL and a closed
  pipe ends every REPL measured with the code 0. State: open; built on (b). The option of a terminal for a program
  that needs one stays with RFC-059.
- **Q-5 (asks)** `C-d` in the `insert` state with text on the input line. (a) Nothing is sent: the end of the input is
  sent from an empty line (the way of a shell), and the status line says so. (b) The end is sent as on an empty line;
  the text stays unsent. (c) `C-d` deletes the character under the cursor when one follows it, as the comint of
  Emacs does, and sends the end at the end of the input. Recommended: (a). State: open; built on (a).
- **Q-6 (asks)** After the end of the input, a line sent by `Enter`. (a) It is not sent: it stays on the input line and
  the status line says that the input is closed. (b) The buffer becomes read-only. Recommended: (a). State: open;
  built on (a).
- **Q-7 (asks)** How the module knows that a send did not reach the program. (a) The primitive `comint-send` answers
  `t` or `nil`. (b) It answers `nil` always, as on main, and a second primitive says whether the input is open.
  Recommended: (a): the fact is had at the door that needs it, and one name enters the API, not two. It amends one
  row of #908 on its purpose, and six examples of the reference say `t` where they said `nil`. State: open; built on (a).
- **Q-8 (asks)** The refusals of `comint-eof` on the status line. (a) One sentence by cause: the program has exited,
  the end was sent before, a console has no input to end, the input line is not empty. (b) One sentence for all.
  Recommended: (a). State: open; built on (a).
- **Q-9** The REPL of Node on a pipe prints no prompt, and each answer of an expression carries the prefix `> ` that
  Node writes (measured, M-2). A prompt of the mode's own, and the prompts of Python, are with RFC-059 and #525.
  Recommended: leave. State: open; nothing built of a prompt of the mode's own. **AMENDED by piece 2 of SPEC-523 (2026-12-28):** since
  the piece the prompt `> ` of Node is a line of the transcript above the input and under each answer, and an answer stands on its own
  line without the prefix (the row C-1 of `comint-repl-523.test.ts`, amended; `RECORD-523`, M-32 and the round 1 of piece 2).
- **Q-10 (asks)** `run-node` with a file. (a) The file runs as on main; the end of its input can be sent to it like
  to any program of comint. (b) `-i` with a file too. Recommended: (a): measured on 2026-12-27, `node -i <file>` runs the file and exits 0 (`RECORD-523`, M-13). State: open;
  built on (a).
- **Q-11 (asks)** What the history keeps when a text did not reach the program (round 1, finding 1). (a) ONE rule: a text that reached the program is kept as an input, a text that did not is not — a buffer that is not of comint, a program that has exited, an input whose end was sent. The rule of #908 for a program that has ended changes with it, and the second block of examples of the entry of `comint-send`. (b) As on main for a program that has ended (kept), and nothing for a closed input. Recommended: (a): the rule is one, and by the keys a line that was not sent was never kept (the command refuses it before the primitive). State: open; built on (a).

- **Q-12 (asks)** Is `comint-eof` a command of `M-x`? (round 2, finding 1: the criterion said `M-x comint-eof`, and the function did not
  declare `(interactive)`.) (a) It is: it declares `(interactive)`, the commands of the editor are 312, and a user in the normal state
  reaches the end of the input by `M-x`. (b) It is not: `C-d` in the insert state alone sends it, and the papers drop `M-x`.
  Recommended: (a): the papers promised `M-x`, and in the normal state no key sends the end. State: open; built on (a).
- **Q-13 (asks)** How a text that does not end a line is shown (piece 2, #525). (a) As a PROVISIONAL line of the transcript above the
  input, rewritten as the rest of it arrives; a line of the transcript when its end of line has come. (b) Joined to the input line (a
  prompt that is part of the input, as prompts are in the comint of Emacs: a prompt that joins the input line is with RFC-059). (c) Not
  shown until its line ends (main). Recommended: (a): the buffer of #908 reads no prompt and keeps no marker, and a provisional line
  asks for neither. State: open; built on (a).
- **Q-14 (asks)** When a tail is shown. (a) After a pause of 50 ms with nothing more on its stream (a tail that grows is shown again
  after each pause); a line waits for nothing. (b) At once, on every chunk. Recommended: (a): the pause is what keeps a result on one
  stream before the prompt that follows it on the other (C-16), and a text that streams without an end of line is rewritten once by
  pause, not once by chunk. State: open; built on (a).
- **Q-15 (asks)** The line that ends a tail that is shown, or continues it. (a) INTO the provisional line while it is still the last line of
  the transcript (a tail that grows with nothing between is one line that grows, and takes its end of line); once an input was sent under
  it, the provisional line STAYS and the rest goes under the input (the line of the stream is then on two lines of the buffer, with what
  was sent between: the first line of a traceback under the input that caused it, the next prompt under the results of a block). (b) The
  provisional line always takes the rest, whether or not an input was sent under it (the first text of this spec: it put the first line
  of a traceback above the input that caused it, and the next prompt above the results of a block). (c) The provisional line never
  takes the rest (a tail that grows in pieces is shown on as many lines). Recommended: (a). State: open; built on (a).
- **Q-16 (asks)** What the user may do to a provisional line. (a) Nothing more than to any line of the transcript: a change is refused
  while the program runs and after it (it is a line of the transcript). (b) It stays editable. Recommended: (a). State: open; built on (a).
- **Q-17 (asks)** How two files with one name in two folders are told apart (piece 3, #528). (a) A number after the first name, as the
  views of a terminal are named: `*node:x.js*`, `*node:x.js*<2>`, `*node:x.js*<3>`. (b) The folder in the name (`*node:a/x.js*`,
  `*node:b/x.js*`). (c) The number between the stars (`*node:x.js<2>*`). Recommended: (a): the decision of the user of 2026-12-17 is that
  the name says the file without its folder, and a buffer of the editor is named so already (`terminal-view-free-name`). State: open;
  built on (a).
- **Q-18 (asks)** When a name is taken (piece 3, #528). (a) A buffer belongs to its file: the same file takes the buffer it had — its
  program before is ended and the buffer is emptied, as on main (M-38 of the record); another file of that name takes a numbered
  name, whether the program of the first runs (M-37) or has exited (M-39), and what the first wrote stays in the buffer of the first.
  (b) A name is taken while its program runs alone: a run after the program exited takes the buffer, and what it held is lost (M-39).
  (c) A name is taken while its buffer is there, for the same file too: the same file run twice has two buffers and two programs.
  Recommended: (a): nothing changes for one file (a file run again takes the buffer it had, as on main), and what a program wrote is
  never lost by the run of another. State: open; built on (a).
- **Q-19 (asks)** How a file is given to `run-node` and `run-python` from the keyboard (found by the measure M-41 of the record).
  `M-x run-node` asks for no file: the two commands are declared `(interactive)` without a spec, so a file is given only by a form, at
  `M-:` (`(run-node "~/a/x.js")`); no key runs the file of the buffer shown; the manual said nothing of a file before piece 3, which
  says in one sentence how a file is run. (a) The prompt of `M-x` asks for a file, and an empty answer starts the REPL. (b) A key runs
  the file of the buffer shown in its program. (c) As now: by a form. Recommended: not in this row — its own issue, and there (a), the
  smallest: it changes what `M-x run-node` does for every user. State: open; built on (c).

## Out of this piece

- RFC-059 (parked by the user): the starter table, a pseudo-terminal by program, the echo ruled by the editor, the
  two streams read in their order. With the pipes: the prompt `>>> ` that answers the empty line of a block sent before its
  continuation prompt `... ` joins it (`... >>> `, M-31 of the record) — nothing on a pipe tells the two prompts apart. And the order of two streams is the order of
  their reads: a prompt read before the line written before it is shown above it, and two prompts read together are one text (M-34 and M-36 of the record).
- The command menu of a program (#949); the list of GitHub issues (#950).
- #952, unless piece 4 shows that it comes from the cause of #623 (Q-2).
- #958: on the real client, after an answer longer than the window the input line (the line of the cursor) is under the status line
  and is not on the screen. On main without the piece (`RECORD-523`, M-33); the row `C-3 … an answer longer than the window` of #908
  was retitled by piece 2 to pin what is on the screen.
- What SPEC-500 and ADR-0197 still say of `run-node` and `comint-eof` (that the buffer of Node.js stays empty; that no key sends the end of
  the input): piece 5 of this row (#524) amends them (round 2 of piece 1, finding 4).
- `M-x run-node` and `M-x run-python` ask for no file (Q-19): a file is given by a form at `M-:`. A door by key for a file is its own issue.
- `test/unit/helpful-rich-help.test.ts` is red on main `51e919f0c` by its row "help-source-location is nil for a TS primitive (no .tlisp
  source)", and red alone on the branch with the same row (#566; M-17 of the record): it is not of this row, and no criterion names it.
- What the end of a program is and who owns it (`comint-kill`, a buffer killed while its program runs, the list that names a buffer whose
  program has ended): piece 4 of this row (#623 with #651). Piece 3 keeps what a buffer holds when another file is run; it does not change
  how a program is ended.

## Where the rest is

- The record of the run: `RECORD-523-comint-bugs.md`.
- The order of the tab: `BUGS523-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/523/` (not committed).
- The issues: #523, #525, #528, #623, #651, #524.
