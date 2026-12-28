# SPEC-523 — The six bugs of comint: #523, #525, #528, #623 with #651, #524, in five pieces

Status: **PIECE 1 landed on main `f3351b3be` on 2026-12-28 at 08:48**, grade 9 at round 3 (glm-5.4[1m], 2026-12-28 at 03:06; rounds 1 and 2
said 7 and 8, their findings fixed); the branch `issue-523`, cut from main `fe512888b`, was rebased four times, the last time on main `dcf100e97`.
**#523 CLOSED** at 08:49:10 by one comment (https://github.com/mekkamagnus/tmax/issues/523#issuecomment-8134759802) and the close command. The walk of the mutants (28 of 28 killed by rows), the sweep
once (73 passed, 1 failed: the playbook known on main) and the LIGHTER SET on the head that lands are in the record, under "Evidence".
Open: the twelve points stay proposals (Q-4, Q-11 and Q-12 are asked of the user). The row goes on: **pieces 2 to 5 are not started** (the
branch is rebased on origin/main after this landing, and the criteria of piece 2 are written before its build).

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
| 2 | #525 | The prompt `>>> ` of Python is on the screen when Python writes it, through a real client | written before its build |
| 3 | #528 | `run-node a/x.js` and `run-node b/x.js`: two buffers, two programs; the second ends neither the first nor its program | written before its build |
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

## The criteria of pieces 2 to 5

Written in this file before the build of each piece, in a commit of its own: piece 2 when piece 1 has landed.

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
| The sentences of the manual that the pieces change | piece 1: 1 (`tmax.texinfo:1917-1918`, "Node.js started with no file is not a REPL on the pipe …") | `rg -n 'not a REPL\|stays empty' docs/tmax/tmax.texinfo` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the text. By the rule of
the user of 2026-12-17 the piece is built on the recommended options and goes on; the lead brings the questions to the
user. Points 1 to 3 are those the order of the tab names; points 4 to 12 are those of piece 1.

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
  Recommended: leave. State: open; nothing built.
- **Q-10 (asks)** `run-node` with a file. (a) The file runs as on main; the end of its input can be sent to it like
  to any program of comint. (b) `-i` with a file too. Recommended: (a): measured on 2026-12-27, `node -i <file>` runs the file and exits 0 (`RECORD-523`, M-13). State: open;
  built on (a).
- **Q-11 (asks)** What the history keeps when a text did not reach the program (round 1, finding 1). (a) ONE rule: a text that reached the program is kept as an input, a text that did not is not — a buffer that is not of comint, a program that has exited, an input whose end was sent. The rule of #908 for a program that has ended changes with it, and the second block of examples of the entry of `comint-send`. (b) As on main for a program that has ended (kept), and nothing for a closed input. Recommended: (a): the rule is one, and by the keys a line that was not sent was never kept (the command refuses it before the primitive). State: open; built on (a).

- **Q-12 (asks)** Is `comint-eof` a command of `M-x`? (round 2, finding 1: the criterion said `M-x comint-eof`, and the function did not
  declare `(interactive)`.) (a) It is: it declares `(interactive)`, the commands of the editor are 312, and a user in the normal state
  reaches the end of the input by `M-x`. (b) It is not: `C-d` in the insert state alone sends it, and the papers drop `M-x`.
  Recommended: (a): the papers promised `M-x`, and in the normal state no key sends the end. State: open; built on (a).

## Out of this piece

- RFC-059 (parked by the user): the starter table, a pseudo-terminal by program, the echo ruled by the editor, the
  two streams read in their order.
- The command menu of a program (#949); the list of GitHub issues (#950).
- #952, unless piece 4 shows that it comes from the cause of #623 (Q-2).
- What SPEC-500 and ADR-0197 still say of `run-node` and `comint-eof` (that the buffer of Node.js stays empty; that no key sends the end of
  the input): piece 5 of this row (#524) amends them (round 2 of piece 1, finding 4).

## Where the rest is

- The record of the run: `RECORD-523-comint-bugs.md`.
- The order of the tab: `BUGS523-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/523/` (not committed).
- The issues: #523, #525, #528, #623, #651, #524.
