# RECORD-908 — the record of the run of the prompt buffer of a program (#908)

The history of the rounds of `SPEC-908-comint-prompt-buffer.md`. A section is added after each round, and a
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
| none | | | | No finding before round 1. | |

## Measured before round 1

On main `352eaa04e`, on 2026-12-26 between 12:36 and 13:20, in a private HOME, a private socket and a private
temp folder (typed in each command), by the probes of `GRADE/908/` (not committed). The load of the machine was
not read during the probes: at 13:53 its averages were 35, 31 and 28. Every number below is read again from its log by `GRADE/908/numbers-of-the-measures.ts`.

| Measure | By what | What was observed | Log (`GRADE/908/logs/`) |
|---|---|---|---|
| M-1 | the real client in a pseudo-terminal on a daemon of the process: `SPC ;`, `run-python`, `Enter` | The buffer is `*python-repl*`, its major mode `fundamental`, the editor in the state `normal`, the cursor on line 0 at column 0, 3 lines (the two of the banner and an empty one). No `>>> ` in the buffer. | `probe-main-3.log` |
| M-2 | the same, the keys pressed in the buffer | In the `insert` state: `M-p` and `M-n` answer `Unbound key in insert mode`; `C-c` answers `Unbound key: C-c`. In the `normal` state: `Enter` answers `Unbound key: Enter`, `M-p` `Unbound key: M-p`, `C-c C-c` `Unbound key: C-c C-c`. | `probe-main-3.log` |
| M-3 | the same, the table of the keys and the keymaps of the states read on the daemon | Under `Enter` the table holds 7 rows (4 of pages of help in the `normal` state, `tlisp-repl-enter` in the `insert` state, 2 of the prompt); under `M-p` and under `M-n` 1 row each, `tlisp-repl-recall` in the `insert` state of `tlisp-repl-mode`; under `C-c C-c` no row. The keymap of the `normal` state has `C-c` for a prefix; the keymap of the `insert` state binds neither `C-c` nor `C-j` nor `Enter`. | `probe-main-3.log` |
| M-4 | `(major-mode-list)` on the daemon | 41 modes; `comint-mode` is not among them. | `probe-main-3.log` |
| M-5 | Python on a pipe, the input sent by the primitive `comint-send` | `1+1` writes the line `2`; `print('hello from tmax')` its line; after `SIGINT` the line `>>> >>> >>> Traceback (most recent call last):` opens a traceback that ends `KeyboardInterrupt`: the prompts held arrive on one line with it. `1/0` is answered by a traceback that begins `>>> Traceback`. | `probe-stream-2.log` |
| M-6 | the cursor of the buffer of Python after each of its 8 readings, and the buffer shown when a line arrives in a buffer that is not shown | The cursor is on line 0 at column 0 after every line (8 readings). Through a frame, with `docs/learnings.md` shown on line 9, its view at 5 and 3, a line that arrives in `*python-repl*` leaves it there (the callback of main switches and comes back); a switch there and back with no edit puts its view at its origin. In the editor of a process the form of main puts the cursor and the view of the buffer shown at 0; a silent switch under `unwind-protect` with the cursor and the view put back by hand gives them back; `buffer-append-to` by name changes nothing of the buffer shown. | `probe-stream-2.log`, `probe-facts-3.log`, `probe-inprocess-b-1.log` |
| M-7 | the rule of the fixed lines on the buffer of Python | An insert on a fixed line, at its start and at its end, a delete in it and a join with the line under it are refused; the message ends `are fixed and keep their text and the breaks between them`. | `probe-facts-3.log` |
| M-8 | Python: a block and an empty line | `for i in range(3):` then `    print(i)`, and no empty line: nothing is written. After an empty line is sent: `0`, `1`, `2`. `def f():`, `    return 7`, `f()` with no empty line: `SyntaxError`. | `probe-facts-3.log` |
| M-9 | the editor of a process: a line inserted at the first line of the input; the door of the keymaps; a binding that names a mode | The cursor in the input goes down one line, its column the same. `keymap-init`, `keymap-set-key` and `buffer-set-keymap` make `C-c` a prefix and `C-c C-c` a command of the buffer in the chain; in another buffer the same key resolves to nothing; a binding that names the mode in the `normal` state resolves to `("major" MODE "command" FORM)`. | `probe-inprocess-2.log` |
| M-10 | the module as changed, through the real client, before the door `linesMoved` | After `M-x run-python` and the banner the mode line of the client reads `L1 C1`: the cursor of the frame stayed on line 0 while the editor of the process followed. A frame keeps its own cursor. | `p908-cl-1.log` |
| M-11 | the mode line of the client in the buffer of Python | It writes the major mode without its suffix: `[comint]`. | `p908-cl-1.log` |
| M-12 | Python on a pipe, by hand in a shell: `for i in range(3): print(i)` on one line, then `print(6*7)` | Python answers `>>> ... ` and does not run the block: a compound statement waits for a line with nothing on it, written on one line or on several; the input after it is taken for its continuation (`SyntaxError`). With `Enter` on an empty input sending nothing (Q-4, option a), no compound statement of Python runs from the buffer. | `m12-python-block-one-line.log` |

Three facts of the editor of a key, read in the code: the handler of the `insert` state takes `Enter` before it
asks any keymap, and gives it to a binding of the major mode in the table (`src/editor/handlers/insert-handler.ts`);
the handler of a key gives `C-j` to `Enter` unless a binding of the table holds it (`src/editor/editor.ts`,
`handleKey`: measured on the first head of the module, where `C-j` sent the input, `probe-after-3.log`); the keymap
of a buffer is asked by the chain in both states, before the table in the `insert` state.

Three runs of this tab that prove nothing, kept under their names. `p908-red-on-main-2.log` (14:17) is named
a red and ran the piece (a list in a variable that zsh does not split left the changed files in place).
`p908-red-on-main-10.log` (16:02) is named a red and ran the piece too: its files were read from HEAD, which held
the piece since the first commit, and not from the base of the branch. Since the second: the swap is made by
`GRADE/908/red-on-main.sh`, in bash, from the base `352eaa04e`; it proves that the tree under `src/` is the base's
(`git diff --quiet 352eaa04e -- src`) before a row runs; and `red-on-main.ts` refuses a log whose first lines do not
show the five files changed against a HEAD that is not the base (both runs are refused by it). The runs
`p908-red-on-main-3.log` to `-9.log` are red runs of earlier states of the two files of rows. The red of the rows as
they stand before round 1 is `p908-red-on-main-11.log` (16:12 to 16:14), with `p908-green-8.log` for the head.

Rows of other pieces red by their own bound under a load: the load of the machine was read by hand eight times
between 13:53 and 14:14, from 35 to 175 (the chain of the end of COMP905 held the lock from 13:33). `t1-major-modes`, `t2-major-modes`,
`t3-major-modes` (four editors started under a bound of five seconds), `run-commands-500` (a hook that starts a
daemon under the bound of five seconds: `connect ENOENT`), `server-frame-sync` (a hook) and `tlisp-reference-469`
(ended by the limit of ten minutes, nothing printed: exit 124) were red by time alone
(`p908-readers-a.log`, `p908-readers-b.log`, `p908-readers-c.log`, `p908-readers-c2.log`). Run alone at a load
below 20, all were green (`p908-readers-d.log`: 9 files; `p908-reference-469.log`: 30 rows in 6 minutes 36 seconds).
The three typechecks on the head before the first commit: `before-commit-1-typecheck.log`,
`before-commit-1-typecheck:src.log`, `before-commit-1-typecheck:test.log`, exit 0 each.

## The rows seen red on main

Made by `GRADE/908/red-on-main.ts` from two logs of `GRADE/908/one.ts`: the two files of rows run with the
five files of code of the piece as main holds them (`p908-red-on-main-11.log`, head `e8f33e0ff`: `src/tlisp/core/commands/comint.tlisp`,
`src/editor/tlisp-api.ts`, `src/editor/editor.ts`, `src/editor/runtime/editor-api-context.ts`, `src/server/server.ts` read
from the commit by `git show`, by `GRADE/908/red-on-main.sh`), and the same two files on the head (`p908-green-8.log`).

43 rows: 41 red on main and green on the head; 2 green on main by design (the rows of C-7 that
guard what must not change in a buffer of another mode); 0 not green on the head.

| Row | What it received on main | On the head |
|---|---|---|
| `comint-prompt-908.test.ts` — C-1: a buffer comint-run makes is in the major mode comint-mode, and the mode is registered with its description | expect(received).toBe(expected)  | pass |
| `comint-prompt-908.test.ts` — C-1: run-python and run-node put their buffer in the major mode comint-mode | expect(received).toBe(expected)  | pass |
| `comint-prompt-908.test.ts` — C-1: run-python opens its buffer in the mode, in the insert state, the cursor at the end of the input line, and follows the banner | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-1: M-x comint-mode puts the buffer that is current in the mode, with the keymap of the mode | T-Lisp failed: (comint-mode): EvalError/UndefinedSymbol: Undefined symbol: comint-mode  | pass |
| `comint-prompt-908.test.ts` — C-1: the keys of the keymap comint are bound in a buffer of comint-mode alone | expect(received).toEqual(expected)  | pass |
| `comint-prompt-908.test.ts` — C-1: two bindings of the table name comint-mode: Enter and C-j; that both act in the insert state alone is measured by the rows of C-2, C-6 and C-10 | expect(received).toEqual(expected)  | pass |
| `comint-prompt-908.test.ts` — C-2: Enter in the insert state sends the input, and the answer of the program is under it | timed out waiting for the answer of the program: the buffer holds ["1+1",""]; the process is "running"; the status line says "Welcome to tmax"  | pass |
| `comint-prompt-908.test.ts` — C-2: with run-python, 1+1 then Enter is answered by 2 under the input, and the cursor is on the next input line | timed out waiting for the answer of Python: the buffer holds ["Python 3.13.7 (v3.13.7:bcee1c32211, Aug 14 2025, 19:10:51) [Clang 16.0.0 (clang-1600.0.26.6)] on darwin","Type \"help\", \"copyright\", \"credits\" or \"license\" for more infor | pass |
| `comint-prompt-908.test.ts` — C-2: Enter sends the input whole, where the cursor is on it | timed out waiting for the answer of the program: the buffer holds ["ab","cdef"]; the process is "running"; the status line says "Welcome to tmax"  | pass |
| `comint-prompt-908.test.ts` — C-2: Enter in the insert state with the cursor on the transcript sends the input and brings the cursor back to the input line | timed out waiting for the answer of the program: the buffer holds ["o","ne","two"]; the process is "running"; the status line says "Welcome to tmax"  | pass |
| `comint-prompt-908.test.ts` — C-3: the cursor is on the input line when the buffer opens, and follows the lines the program writes | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-3: a line that arrives after an answer leaves the cursor on the input line, after what was typed | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-3: a cursor on the transcript does not move when a line arrives | timed out waiting for the late line of the program: the buffer holds ["ne",""]; the process is "running"; the status line says "Welcome to tmax"  | pass |
| `comint-prompt-908.test.ts` — C-9: a line that arrives in a buffer that is not shown changes neither the buffer shown nor its cursor | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-4: M-p puts the input before at the input line and M-n the input after, in the insert state; the input typed before the first M-p comes back after the last; before any input was sent they change nothing | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-4: in the normal state M-p and M-n recall too, and the cursor is on the last character of the input | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-4: an input recalled and sent is the newest input of the history: the next M-p gives it | expect(received).toEqual(expected)  | pass |
| `comint-prompt-908.test.ts` — C-5: C-c C-c in the insert state interrupts Python: KeyboardInterrupt is in the buffer and the program still runs | timed out waiting for the interrupt of Python: the buffer holds ["mport time; time.sleep(30)","Python 3.13.7 (v3.13.7:bcee1c32211, Aug 14 2025, 19:10:51) [Clang 16.0.0 (clang-1600.0.26.6)] on darwin","Type \"help\", \"copyright\", \"credits | pass |
| `comint-prompt-908.test.ts` — C-5: C-c C-c in the normal state interrupts Python too | timed out waiting for the interrupt of Python: the buffer holds ["mport time; time.sleep(30)","Python 3.13.7 (v3.13.7:bcee1c32211, Aug 14 2025, 19:10:51) [Clang 16.0.0 (clang-1600.0.26.6)] on darwin","Type \"help\", \"copyright\", \"credits | pass |
| `comint-prompt-908.test.ts` — C-5: a block of Python waits for an empty line, which Enter on an empty input does not send; C-c C-c ends the block without running it | timed out waiting for the interrupt of Python: the buffer holds ["Pyth in range(3):"," print(i)"," n 3.13.7 (v3.13.7:bcee1c32211, Aug 14 2025, 19:10:51) [Clang 16.0.0 (clang-1600.0.26.6)] on darwin","Type \"help\", \"copyright\", \"credits\ | pass |
| `comint-prompt-908.test.ts` — C-11: a compound statement of Python waits for an empty line, written on one line too: Enter on the empty input line sends nothing, so nothing runs, and C-c C-c ends the block | expect(received).toEqual(expected)  | pass |
| `comint-prompt-908.test.ts` — C-6: Enter in the normal state on a line of the transcript copies it to the input line, the cursor on the input, and sends nothing | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-6: Enter in the normal state with the cursor on the input sends it | timed out waiting for the answer to the copied input: the buffer holds ["ab",""]; the process is "running"; the status line says "Unbound key: Enter"  | pass |
| `comint-prompt-908.test.ts` — C-6: a copy replaces what the input line held | expect(received).toEqual(expected)  | pass |
| `comint-prompt-908.test.ts` — C-7: in a buffer of another mode Enter in the insert state inserts a newline, and C-j too, as before | green by design (a row that guards what must not change) | pass |
| `comint-prompt-908.test.ts` — C-7: in a buffer of another mode M-p, M-n and C-c C-c are bound to nothing, as before | green by design (a row that guards what must not change) | pass |
| `comint-prompt-908.test.ts` — C-7: the commands of the mode change nothing in a buffer that has no program, and the status line says so | T-Lisp failed: (comint-mode): EvalError/UndefinedSymbol: Undefined symbol: comint-mode  | pass |
| `comint-prompt-908.test.ts` — C-9: a change of a line of the transcript is refused: an insert, a delete, and a join of the input with the line above it | expect(received).toMatch(expected)  | pass |
| `comint-prompt-908.test.ts` — C-9: the last text a program writes without a line break is a line of its own, and the input line is empty under it | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-9: a program started while another buffer is shown leaves that buffer shown, its cursor where it was | expect(received).not.toBeNull()  | pass |
| `comint-prompt-908.test.ts` — C-10: C-j adds a line to the input, and Enter sends the input whole | timed out waiting for the answer of cat: the buffer holds ["a","bc",""]; the process is "running"; the status line says "Welcome to tmax"  | pass |
| `comint-prompt-908.test.ts` — C-10: a line that arrives goes above an input of several lines, and the cursor follows | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-11: Enter on an empty input sends nothing: the buffer and the history are as they were | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-11: when the program has exited, Enter sends nothing and the status line says so | expect(received).toEqual(expected)  | pass |
| `comint-prompt-908.test.ts` — C-12: what the section of the manual says of the keys of every buffer holds: in the normal state G then A come to the end of the input line, in the insert state | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — the undo never takes back a line of the transcript: after a send, u in the normal state changes nothing | expect(received).toEqual(expected)  | pass |
| `comint-prompt-client-908.test.ts` — C-8: M-x run-python, 1+1, Enter: 2 is on the screen under the input, and the cursor is on the next input line | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |
| `comint-prompt-client-908.test.ts` — C-3: through the real client, a cursor of the window on the transcript stays there when a line arrives | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |
| `comint-prompt-client-908.test.ts` — C-3: through the real client, an answer longer than the window: the input line stays on the screen, the cursor on it | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |
| `comint-prompt-client-908.test.ts` — C-9: with two clients, a line that arrives in the buffer of the program moves the cursor of the window that shows it and no other | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |
| `comint-prompt-client-908.test.ts` — C-8: M-p puts the input before on the input line of the screen, and Enter sends it again | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |
| `comint-prompt-client-908.test.ts` — C-5: C-c C-c in the insert state interrupts the program: KeyboardInterrupt is on the screen, and the cursor is on the input line | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |
| `comint-prompt-client-908.test.ts` — C-6: in the normal state Enter copies a line of the transcript to the input line on the screen, and Enter again sends it | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |

## The walks of the mutants

The list is `GRADE/908/mutations.ts` (31 mutants), written by `make-mutations.ts` from the files as they stand:
a mutant is one line changed or removed; the generator refuses a line of T-Lisp whose depth of parentheses would
change. The runner (`walk-one.sh`) saves the file under a name of the mutant BEFORE it applies it, refuses a tree
with a tracked change, runs the rows of the mutant alone through `scripts/run-bounded.ts` under a private trio, puts
the saved file back and proves it at HEAD; a kill is a red row in a run that ended whole. It was proven by hand on M11
first (`logs/walk-proof-M11.log`: 17 pass, 18 fail, the file at HEAD) and on a tree that held a
tracked change (refused): the first version of its check of the tree was VOID (bash answered `missing ]` and the run
went on); the check reads the tracked changes into a variable first since.

| Walk | Head | When | Result | Log (`GRADE/908/`) |
|---|---|---|---|---|
| w1 | `e8f33e0ff` | 15:13:55 to 15:51:12 on 2026-12-26 | 32 mutants: 30 killed; M16, M31 stood | `walk-w1.log`, `logs/walk-M*.log` |
| M31 again | `75f946db7` | 16:16 on 2026-12-26 | killed (Ran 7 tests across 1 file; 6pass, 1fail; the file is at HEAD) | `walk-m31.log`, `logs/walk-M31.log` |

- **M16 stood because it was an EQUIVALENT mutant**: the primitive `comint-run` adds the line break to each piece of
  what the program writes, the last one without a break of its own included (`src/editor/api/comint-ops.ts`), so the
  branch of `comint-output` that added one was never taken (`probe-m16.test.ts`: the buffer holds the same under the
  mutant and on the head). The dead branch was removed (the commit "refactor(comint): comint-output takes the line as
  the primitive gives it") and M16 left the list: 31 mutants remain, every one killed.
- **M31 stood because its row was weak**: in the row of two clients the cursor of the second client stood on its
  second line, above the third line of the buffer of the program, which the lines go in from: a door that forgot the
  buffer moved nothing there. The second client now stands on the fifth line of a file of six (the commit
  "test(comint): the rows of the real client press Enter when the name is on the screen …"), and M31 is killed.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** (to come)
- **Sweep:** (to come)
- **Mutations:** (to come)
- **Typechecks:** (to come)
- **Landing:** (to come)
