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
| ID | Round | Criterion | Severity | The finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-4 | MAJOR | **C-4 — "M-p and M-n recall the inputs before and after" — MAJOR — `src/editor/api/comint-ops.ts:240`, `:285`, `:291` (reached from `src/tlisp/core/commands/comint.tlisp:212` and `:226`).** The recall does not give back the input that was sent, in two cases: - **Spaces around an input are lost.** `comint-send` puts `data.trim()` in the history. The input ` print(i)` is recalled as `print(i)`. For Python that is an in | fixed after round 1 |
| F-2 | 1 | C-11 | MINOR | **C-11 — "when the program has exited, `Enter` sends nothing and the status line says so" — MINOR — `comint.tlisp:182-186`.** The empty input is looked at before the state of the program. Enter on an empty input line of a program that exited sends nothing and says nothing. The row that would see it: `tail.sh`, wait for `exited:0`, press Enter on the empty input: the status line says `The program of this buffer has ex | fixed after round 1 |
| F-3 | 1 | C-9 | MINOR | **C-9 (code) — MINOR — `comint.tlisp:132-138`.** The comment says the rule of the fixed lines refuses text at the start of the first line of the input. That is not the rule (`src/core/buffer.ts:422-425` allows it), and `comint-put-input` inserts at that very place (`comint.tlisp:121`), with lines fixed, in the green rows of C-4. So the two-way form is not needed: `(buffer-insert-at-position first 0 text)` gives the s | fixed after round 1 |
| F-4 | 1 | C-3 | MINOR | **C-3 — "at its end after what was typed" — MINOR (a row missing) — `test/unit/comint-prompt-client-908.test.ts:178-208`.** Through the real client no row has a draft on the input line when a line arrives. The three rows of the client read the cursor at column 0 (`col: 5`). A change at `src/server/server.ts:1297` that puts the cursor of a frame at column 0 would stand. The row that would see it: send `import time; ti | fixed after round 1 |
| F-5 | 1 | none | MINOR | **none — MINOR — `comint.tlisp:235`, `:241`.** `comint-interrupt` and `comint-eof` write the literal `"Not a comint buffer"` beside `comint-not-comint` (`comint.tlisp:157`), which `comint-send-input`, `comint-copy-input`, `comint-prev-input` and `comint-next-input` use. No row sees it. | fixed after round 1 |
| F-6 | 2 | none | MINOR | none — MINOR — a line of the record — `docs/specs/RECORD-908-comint-prompt-buffer.md:158`.** The row "M31 again" of the table of the walks still holds its placeholders: the head is `?` and the time is "? to ?". Its own log `GRADE/908/walk-m31.log` gives 16:16:08 to 16:16:38; the head is not written in that log. No row sees it. | fixed after round 2 |
| F-7 | 2 | none | MINOR | none — MINOR — a line of the spec and a comment — `docs/specs/SPEC-908-comint-prompt-buffer.md:129` and `test/unit/command-docstrings-429.test.ts:174`.** The census says "1834 callables and 308 commands, with the four names of the piece", and the comment above `OF_908` says "the 1834 … the 308". The reader at the head says another number: the name of its row S-3 says "the 310 commands … the 1837 callables" and passes | fixed after round 2 |
| F-8 | 2 | none | MINOR | none — MINOR — a line of the spec — `docs/specs/SPEC-908-comint-prompt-buffer.md:107`.** C-13 says "seen red on main `352eaa04e`". The table it points to was made against `9f819d8b4`: the prompt's header says so, and `GRADE/908/red-on-main.sh:16-17` reads the base from the merge base after the rebase. I read `p908-red-on-main-13.log`: at head `aea03d677` it shows 40 fail and 2 pass in the editor of the process and 8  | fixed after round 2 |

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

A second time, from 17:00 to 18:15, the load was 79 to 350 (the chain of DT907 held the lock): in
`p908-r2-rows-under-load.log` seven files of sixteen were red (the hooks of `run-commands-500` timed out;
`t1` to `t3-major-modes` and `server-frame-sync` by their bound of five seconds; two rows of the real client; three rows
of the docstrings, one a finding and two by time), and
in `p908-r2-reference-under-load.log` four rows of the reference were ended by their bound of five minutes. Run at a
load below 50, all were green (`round-2-rows-2.log`: sixteen files; `round-2-rows-3.log`: the two files of the piece
on the head), save the two rows of the reference that refused the entry of `comint-send`
(`p908-r2-reference-before-its-fix.log`: a finding of the reference, fixed as told under Round 1).

## The rows seen red on main

Made by `GRADE/908/red-on-main.ts` from two logs of `GRADE/908/one.ts`: the two files of rows run with the
six files of code of the piece as main holds them at the base `1652d5ebd` (`p908-red-on-main-14.log`, head `a002e8f0c`: `src/tlisp/core/commands/comint.tlisp`,
`src/editor/api/comint-ops.ts`, `src/editor/tlisp-api.ts`, `src/editor/editor.ts`, `src/editor/runtime/editor-api-context.ts`, `src/server/server.ts` read
from the commit by `git show`, by `GRADE/908/red-on-main.sh`), and the same two files on the head (`p908-head-rows-4.log`).

The table was made a second time before the landing, for the rows AS THEY LAND: the eight rows of the real client were
rewritten after round 2 (they wait on what they read and carry bounds of 180 seconds: the commits `a43a8913e` and `a002e8f0c`),
and their titles are those of the first table. The first table was made at the base `9f819d8b4` (`p908-red-on-main-13.log`,
head `aea03d677`; green: `round-2-rows-3.log`) and read the same 50 rows: 48 red and 2 green by design.

50 rows: 48 red on main and green on the head; 2 green on main by design (the rows of C-7 that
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
| `comint-prompt-908.test.ts` — C-3: in the normal state a cursor on the input follows too: the same text, the same column | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-9: a line that arrives in a buffer that is not shown changes neither the buffer shown nor its cursor | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-4: M-p puts the input before at the input line and M-n the input after, in the insert state; the input typed before the first M-p comes back after the last; before any input was sent they change nothing | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-4: in the normal state M-p and M-n recall too, and the cursor is on the last character of the input | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-4: an input recalled and sent is the newest input of the history: the next M-p gives it | expect(received).toEqual(expected)  | pass |
| `comint-prompt-908.test.ts` — C-4: an input is recalled as it was sent, its blanks kept: `  ab` comes back as `  ab` | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-4: an input of one blank is recalled as that blank: it is an input | expect(received).toEqual(expected)  | pass |
| `comint-prompt-908.test.ts` — C-4: the byte comint-eof sends is not an input of the history: M-p after it gives the input before | expect(received).toEqual(expected)  | pass |
| `comint-prompt-908.test.ts` — C-4: an empty input of the history is an input: it is recalled as an empty input line, and the input typed before comes back after it | expect(received).toMatchObject(expected)  | pass |
| `comint-prompt-908.test.ts` — C-4: the primitive keeps an input as it was given without the line break that ends it, keeps nothing of a text sent with t, and takes two or three arguments | T-Lisp failed: (comint-send "*c908*" "" t): ValidationError/ConstraintViolation: comint-send requires exactly 2 arguments  | pass |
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
| `comint-prompt-client-908.test.ts` — C-3: through the real client, a draft on the input line when a line arrives: the line goes above the draft, and the cursor of the window keeps its column | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |
| `comint-prompt-client-908.test.ts` — C-3: through the real client, an answer longer than the window: the input line stays on the screen, the cursor on it | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |
| `comint-prompt-client-908.test.ts` — C-9: with two clients, a line that arrives in the buffer of the program moves the cursor of the window that shows it and no other | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |
| `comint-prompt-client-908.test.ts` — C-8: M-p puts the input before on the input line of the screen, and Enter sends it again | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |
| `comint-prompt-client-908.test.ts` — C-5: C-c C-c in the insert state interrupts the program: KeyboardInterrupt is on the screen, and the cursor is on the input line | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |
| `comint-prompt-client-908.test.ts` — C-6: in the normal state Enter copies a line of the transcript to the input line on the screen, and Enter again sends it | timed out waiting for the buffer of Python in the insert state, in its major mode; the screen when the wait ended:  | pass |

## The walks of the mutants

The list is `GRADE/908/mutations.ts` (34 mutants), written by `make-mutations.ts` from the files as they
stand: a mutant is one line changed or removed; the generator refuses a line of T-Lisp whose depth of parentheses
would change. The runner (`walk-one.sh`) saves the file under a name of the mutant BEFORE it applies it, refuses a
tree with a tracked change, runs the rows of the mutant alone through `scripts/run-bounded.ts` under a private trio,
puts the saved file back and proves it at HEAD; a kill is a red row in a run that ended whole. It was proven by hand
on M11 first (`logs/walk-proof-M11.log`: 17 pass, 18 fail, the file at HEAD) and on a tree that
held a tracked change (refused): the first version of its check of the tree was VOID (bash answered `missing ]` and
the run went on); the check reads the tracked changes into a variable first since.

| Walk | Head | When | Result | Log (`GRADE/908/`) |
|---|---|---|---|---|
| w1 | `e8f33e0ff` | 15:13:55 to 15:51:12 on 2026-12-26 | 32 mutants: 30 killed; M16, M31 stood | `walk-w1.log`, `logs/walk-M*.log` (61 logs) |
| M31 again | `?` | ? to ? on 2026-12-26 | 0 mutants: 1 killed; none stood | `walk-m31.log`, `logs/walk-M*.log` (61 logs) |
| w2 | `92f1afe74` | 18:27:19 to 18:36:56 on 2026-12-26 | 29 mutants: 7 killed; none stood; 22 fault(s) | `walk-w2.log`, `logs/walk-M*.log` (61 logs) |
| w3 | `aea03d677` | 18:37:48 to 19:04:51 on 2026-12-26 | 22 mutants: 22 killed; none stood | `walk-w3.log`, `logs/walk-M*.log` (61 logs) |
| w5 | `a1b15a449` | 23:49:47 to 00:10:08 on 2026-12-26 and 2026-12-27 | 7 mutants: 7 killed; none stood | `walk-w5.log`, `logs/walk-M*-w5.log` (7 logs) |

Correction (after round 2, finding 1): the row `M31 again` above holds `?` for its head and its time, which the log of that walk does not write: the head was `75f946db7` and the time 16:16:08 to 16:16:38 (`walk-m31.log`, `logs/walk-M31-again.log`).

- **M16 stood in w1 because it was an EQUIVALENT mutant**: the primitive `comint-run` adds the line break to each
  piece of what the program writes, the last one without a break of its own included (`src/editor/api/comint-ops.ts`),
  so the branch of `comint-output` that added one was never taken (`probe-m16.test.ts`: the buffer holds the same
  under the mutant and on the head). The dead branch was removed (the commit "refactor(comint): comint-output takes
  the line as the primitive gives it") and M16 left the list.
- **M31 stood in w1 because its row was weak**: in the row of two clients the cursor of the second client stood on its
  second line, above the third line of the buffer of the program, which the lines go in from: a door that forgot the
  buffer moved nothing there. The second client now stands on the fifth line of a file of six (the commit "test(comint):
  the rows of the real client press Enter when the name is on the screen …"), and M31 was killed in its own walk.
- **The list after the fix of round 1**: 34 mutants; four name lines that the fix changed (M10, M17, M18,
  M19) and three were added for the doors of the primitive (M33 to M35). The mutants of the two files of code that the
  fix changed (the module and `comint-ops.ts`) were walked again: seven in w2 (M1 to M7), then w2 REFUSED its other
  twenty-two because the tree held a tracked change (the correction of the entry of `comint-send` in the reference,
  written while it ran), and w3 walked those twenty-two. The mutants of `src/editor/tlisp-api.ts` and
  `src/server/server.ts` (M28 to M32) were not changed by the fix and keep the result of w1.
- After w4 two commits changed the file of rows of the real client (`a43a8913e`: a prompt of M-x without a row
  decides nothing; `a002e8f0c`: the row of two clients reads the start of the command typed), so the seven mutants whose
  rows are that file (M8, M15, M28 to M32) were walked AGAIN on the head that lands: w5, each killed by red rows in a
  run that ended whole (`Ran 8 tests`). The other mutants — those of the module and of `comint-ops.ts` whose
  rows are the file of the editor — keep the result of w2 and w3: no file under `src/` changed from `b50bfac8d` to the
  head (`git diff --quiet`), and that file of rows is unchanged since `92f1afe74`.
  A first w5 was VOID: its ids were given without `M`, no mutant was found, and its log was removed.
- Every mutant of the list is killed in one of the walks, and on the head that lands for every mutant whose file of
  rows changed after its walk.

## The rebase on main `9f819d8b4` (16:39 to 16:43 on 2026-12-26)

Between round 1 and its fix main had moved by 62 commits from `352eaa04e` (the item 7 of #839 and #905, the completion
key). The branch was rebased on `origin/main` `9f819d8b4`; its seven commits were renamed:

| Before | After | The subject begins |
|---|---|---|
| `4fbacd35d` | `f25a0ad60` | feat(comint): a buffer of comint is a prompt buffer |
| `20ff3767d` | `003c2ae86` | test(comint): the rows of the prompt buffer of a program |
| `e8f33e0ff` | `512087802` | docs(specs): SPEC-908 and RECORD-908 |
| `c25920fa4` | `e074ee4c1` | refactor(comint): comint-output takes the line as the primitive gives it |
| `a9a9c701b` | `79edae8c3` | test(comint): the rows of the real client press Enter when the name is on the screen |
| `75f946db7` | `18798385f` | docs(tmax): the section of comint-mode says what Python does of a compound statement |
| `7ee3dd599` | `a391347c7` | docs(specs): RECORD-908 — the walks of the mutants |

- Three files were in conflict. `test/unit/command-docstrings-429.test.ts` and `test/unit/tlisp-repl-393.test.ts` count the
  callables: the side of main was kept (309 commands, 1833 callables) and the four names of the piece added on it (310
  and 1837) by `GRADE/908/resolve-rebase-1.ts`; its first version kept the two sides of each hunk, and a count of the
  names the file defines refuses that since. It added the four names to the callables and MISSED the commands (the
  line of the commands goes on with a comment on main, and its search stopped at the end of the line): the test of the
  docstrings showed it at the first run after the rebase (S-3 received `comint-mode`, expected none), and the command
  was added in the commit of the rows of round 1.
- `docs/tmax/tmax.info` was taken from main in the two commits that carry the manual, and built again from the merged
  source in a commit of its own (`ec72e201d`): `make` had answered that it was up to date (the file was newer than its
  source), so it was built with `make -B`. The build is the same, byte for byte, as a build made under its own name in a
  private folder.
- Two files of code were merged without a conflict with the change of #905 (`src/editor/editor.ts`,
  `src/editor/tlisp-api.ts`): the delta of main shares a file of code with the piece, so the landing runs the whole
  chain and the lighter set is the lead's to allow.
- The content check over the commits of the rebase (`scripts/git-hooks/check-content.ts --from origin/main --to HEAD`):
  exit 0. A `git rebase --continue` runs no hook, so this is the check of those commits.

## Round 1 — 2026-12-26 (the verdict at 16:29, the coach at 16:36)

- **Head:** `7ee3dd599` (the same commit is `a391347c7` after the rebase), `docs(specs): RECORD-908 — the walks of the mutants: w1 (30 of 32 killed; M16 equivalent, its dead branch gone; M31 killed again with its row strengthened)`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1: MET; C-2: MET; C-3: MET — finding 4 is MINOR; C-4: NOT MET — finding 1; C-5: MET; C-6: MET; C-7: MET; C-8: MET; C-9: MET — finding 3 is MINOR; C-10: MET; C-11: MET — finding 2 is MINOR; C-12: MET; C-13: MET (record: 43 rows in the table, 41 red on main, 2 green by design, the same 36 and 7 that pass on the head); C-14: MET (the logs `before-round-1-typecheck.log`, `-typecheck:src.log`, `-typecheck:test.log`, exit 0 each at 16:05 to 16:08; no file of TypeScript changed after the first commit); C-15: (record) `GRADE: 8/10`.
- **Coach:** `F-1 \| C-4 \| MAJOR \| src/editor/api/comint-ops.ts:240, :285, :291 \| CLASS: the history of the inputs does not hold the inputs as they were sent \| STATE: open — `comint-send` keeps `data.trim()`, so an input sent with spaces around it is recalled without them (`  ab` comes back as `ab`); an input of spaces only is sent (it is not empty for `comint-input-text`), kept as `""` and handed back as none, because `entry ? createString(entry) : createNil()` takes the empty string for no entry, so `M-p` changes nothing; what the primitive is given ends with the line break (`comint.tlisp:168` hands `input\n`), so "as it was given" would put the break in the history too \| DOOR: the history of the manager behind `comint-send`, `comint-history-prev` and `comint-history-next` (`pushHistory`, `historyPrev`, `historyNext`): it keeps the input line as it stood, without its break, and it tells an empty input from no input \| ROW: test/unit/comint-prompt-908.test.ts, C-4, with echo.sh — put `  ab` at the input line, Enter, wait for `[  ab]`, `M-p`: the input line is `  ab` (on the head: `ab`); put one space, Enter, wait for `[ ]`, `M-p`: the input line is that space (on the head: it stays empty)`
  - `F-2 \| C-11 \| MINOR \| src/tlisp/core/commands/comint.tlisp:182-186 \| CLASS: a check placed before the one that speaks: an empty input ends `Enter` before the state of the program is read \| STATE: open — `(string= input "")` is asked at :182 before `comint-process-status` at :184, so `Enter` on an empty input of a program that exited puts the cursor on the input and the status line says nothing \| DOOR: `comint-send-input` (comint.tlisp:177-186) \| ROW: test/unit/comint-prompt-908.test.ts, C-11: tail.sh, wait for `exited:0`, press `Enter` on the empty input: the status line is `The program of this buffer has exited: nothing was sent` and the cursor is on the input line (on the head: the status line stays as it was)`
  - `F-3 \| C-9 \| MINOR \| src/tlisp/core/commands/comint.tlisp:132-138 \| CLASS: a comment that states a rule the code does not have, and a two-way form kept by it \| STATE: open — the comment says the rule of the fixed lines refuses text at the start of the first input line; buffer.ts:419-425 refuses an offset before the END of the last fixed line, and the start of line `first` is one byte past it; `comint-put-input` (:121) inserts at that place with lines fixed in the green rows of C-4; the branch of `(= first 0)` (:135-136) gives the same lines as the other (:137-138) \| DOOR: `comint-transcript-add` (comint.tlisp:128-144) \| ROW: no row is red on the head (a comment, and a form that gives the same lines); the rows that hold the door after the change are C-3 (a line that arrives after an answer) and C-10 (a line that arrives goes above an input of several lines), both in test/unit/comint-prompt-908.test.ts`
  - `F-4 \| C-3 \| MINOR \| test/unit/comint-prompt-client-908.test.ts:178-245 \| CLASS: a row missing: the follow of the cursor of a frame is read at column 0 alone \| STATE: open — through the real client no row has a draft on the input line when a line arrives: the rows read `col: 5` (:174, :207) or the column of a cursor that stands at column 0 (:240), so `column: 0` written at src/server/server.ts:1297 would stand \| DOOR: the rows C-3 of test/unit/comint-prompt-client-908.test.ts \| ROW: after `run-python`, send `import time; time.sleep(3); print(40+2)`, type `dra`, wait for `42`: the cursor of the terminal is one row lower than before the line, at the same column (the first column + 3), and the input line reads `dra` — green on the head, red for a door that puts the column at 0`
  - `F-5 \| none \| MINOR \| src/tlisp/core/commands/comint.tlisp:235, :241 \| CLASS: a text written in two places beside its name \| STATE: open — `comint-interrupt` and `comint-eof` write the literal `"Not a comint buffer"` beside `comint-not-comint` (:157), which the four other commands use \| DOOR: `comint-interrupt` and `comint-eof` (comint.tlisp:231-241) \| ROW: no row is red on the head (the literal and the name hold one text today); the row that pins the name: with `comint-not-comint` bound to another text, `M-x comint-interrupt` in a buffer of the mode with no program says that text on the status line (on the head: `Not a comint buffer`)`
  - `MEMBER-1 \| C-4 \| MINOR \| src/tlisp/core/commands/comint.tlisp:240 \| CLASS: the history of the inputs does not hold the inputs as they were sent (the class of F-1) \| STATE: open — `comint-eof` sends `"\x04"` through `comint-send`, which puts that byte in the history; `M-p` after it writes `\x04` at the input line; the fix of F-1 must not keep it as an input \| DOOR: with F-1 — the history takes the input line alone, and `comint-eof` (comint.tlisp:237-241) puts nothing in it \| ROW: test/unit/comint-prompt-908.test.ts, C-4, echo.sh: send `one`, `(comint-eof)`, `M-p`: the input line is `one` (on the head: it holds the byte `\x04`)`
  - `MEMBER-2 \| C-3 \| MINOR \| src/tlisp/core/commands/comint.tlisp:141 \| CLASS: the follow of the cursor is read in one position alone (the class of F-4) \| STATE: open — `comint-transcript-add` moves the cursor in both states when it is on the input; every row of a cursor on the input when a line arrives is in the insert state (rows C-3 and C-10), and the one row in the normal state has the cursor on the transcript, so a door that moved the cursor in the insert state alone would stand \| DOOR: the rows C-3 of test/unit/comint-prompt-908.test.ts \| ROW: late.sh, send `ne`, type `dra`, `Escape`, `(cursor-move 2 1)`, wait for `late`: the cursor is at line 3, column 1, the state normal, the lines `ne`, `[ne]`, `late`, `dra` — green on the head, red for a door that leaves the cursor or moves it to the end of the line`
  - `MEMBER-3 \| none \| MINOR \| src/tlisp/core/commands/comint.tlisp:170 \| CLASS: a value written beside its name (the class of F-5) \| STATE: open — `(buffer-set-fixed-lines (- (buffer-line-count) 1))` writes by hand what `comint-last-line` (:98) names, in the form that calls that name twice on the line above \| DOOR: `comint-send-line` (comint.tlisp:162-175) \| ROW: no row is red on the head (the two give one number); the rows C-2 and C-10 of test/unit/comint-prompt-908.test.ts read `fixed` and hold the count after the change`. Its whole answer is `GRADE/908/round-1/COACH.md`.
- **Classes:** the classes of the findings not met.
  1. The history of the inputs does not hold the inputs as they were sent (F-1, MEMBER-1).
  2. A check placed before the one that speaks (F-2).
  3. A comment that states a rule the code does not have, and a form kept by it (F-3).
  4. A row missing: the follow of the cursor read at column 0 alone, and in the insert state alone (F-4, MEMBER-2).
  5. A text and a value written beside their names (F-5, MEMBER-3).
  The coach added three members (MEMBER-1 to MEMBER-3); each was fixed with its class.
- **Fix:** by class.
  1. The history (`9d6595845`, with the rows): `comint-send` keeps in the history the input without the line break that
     ends it, its blanks kept; a third argument `t` says the text is not an input (the byte of `comint-eof`), and
     nothing is kept; `comint-history-prev` and `comint-history-next` give an empty input back as an input (only no
     entry is nil). The entries of `comint-send` and `comint-history-prev` in the reference of T-Lisp say so, with
     examples (`9d6595845`; `docs/tmax/tlisp.info` built again). Five rows in the editor of the process and one
     through the primitive. The row of the reference for that entry refused it three times at its runs alone (no
     checked line was the form of its line with three words; the calls of `comint-send` of the new block were not
     checked lines; a checked line called `comint-run`): corrected in `aea03d677` and `765612fa5`, and the row is
     green alone (`round-2-reference-4.log`: 30 rows in 4 minutes 46 seconds at a load below 15).
  2. `comint-send-input` reads the state of the program first (`9d6595845`): a row of the program that exited, on an empty
     input.
  3. `comint-transcript-add` writes the line at the start of the first line of the input in one form, and its comment
     says the rule (`9d6595845`).
  4. The rows (`92f1afe74`): a draft on the input line when a line arrives, through the real client (the column kept); the
     cursor on the input in the normal state when a line arrives. The rows of the real client wait on what they read
     (the row of the screen, the place of the cursor of the terminal, the list of M-x), no more on fixed pauses: under
     a load of 79 to 105 two of them had read the screen between two frames.
  5. `comint-interrupt` and `comint-eof` say `comint-not-comint`; `comint-send-line` names `comint-last-line`
     (`9d6595845`): the row of a buffer that has no program reads the status line for the six commands.
- **Tokens (bytes / 4):** prompt 12366, spec 4717, verdict 1104, coach 1661 (`0` when there is none).

## The second rebase, on main `1652d5ebd` (19:33 to 19:41 on 2026-12-26)

Between round 2 and the landing main had moved by 16 commits from `9f819d8b4` (the prompt of the tags of the datatable landed,
with its record). The branch was rebased on `origin/main` `1652d5ebd`; its fifteen commits were renamed:

| Before | After | The subject begins |
|---|---|---|
| `f25a0ad60` | `797f9ee9a` | feat(comint): a buffer of comint is a prompt buffer |
| `003c2ae86` | `35a1c5ea9` | test(comint): the rows of the prompt buffer of a program |
| `512087802` | `4529ee26d` | docs(specs): SPEC-908 and RECORD-908 |
| `e074ee4c1` | `9143b7e98` | refactor(comint): comint-output takes the line as the primitive gives it |
| `79edae8c3` | `330e490aa` | test(comint): the rows of the real client press Enter when the name is on the screen |
| `18798385f` | `9d9acd107` | docs(tmax): the section of comint-mode says what Python does of a compound statement |
| `a391347c7` | `3410dbbb2` | docs(specs): RECORD-908 — the walks of the mutants |
| `ec72e201d` | `9f0254ab2` | docs(tmax): the built Info file of the manual |
| `2fdb513e2` | `ee96d44eb` | docs(specs): SPEC-908 — after round 1 |
| `9d6595845` | `d3a411ec6` | feat(comint): the history keeps an input as it was sent |
| `92f1afe74` | `c0896d3a7` | test(comint): the rows of the history as it was sent |
| `aea03d677` | `c83b89fb8` | docs(tmax): the entry of comint-send in the reference (the form of its line) |
| `765612fa5` | `90337a085` | docs(tmax): the entry of comint-send in the reference (a line that sets up) |
| `7d210b845` | `08638bb5b` | docs(specs): SPEC-908 — Status: round 1 |
| `b5c379723` | `8b47b2335` | docs(specs): RECORD-908 — round 1 |

- The same three files were in conflict. The two that count the callables were resolved on the side of main (309
  commands, 1834 callables) with the four names of the piece added after those of #907 (310 and 1838) by
  `GRADE/908/resolve-rebase-2.ts`; its first writing cut the comment of main in the middle of a sentence, and the line
  was made again from the line of main read by `git show`. `docs/tmax/tmax.info` was built again at the commit that
  builds it, from the merged source: the build is the same as a build made under its own name in a private folder.
- The delta of main from `9f819d8b4` shares no file of code with the piece (`markdown/datatable.tlisp` and
  `completion/vertico.tlisp`); the chain of the end had not run before this rebase, so it runs whole on the head that
  lands. From the first main (`352eaa04e`) the delta shares two files of code with the piece (#905).
- The content check over the commits of the rebase: exit 0.

## Round 2 — 2026-12-26 at 19:36

- **Head:** `b5c379723` (the same commit is `8b47b2335` after the second rebase), `docs(specs): RECORD-908 — round 1 (grade 8 at 16:29, glm-5.4[1m])`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1: MET; C-2: MET; C-3: MET; C-4: MET; C-5: MET; C-6: MET; C-7: MET; C-8: MET; C-9: MET; C-10: MET; C-11: MET; C-12: MET; C-13: MET (record: 50 rows in the table, 42 in the editor of the process and 8 through the client; 48 red on main, 2 green by design; all 50 green on the head in `round-2-rows-2.log` and `round-2-rows-3.log`); C-14: MET (`round-2-typechecks-3.out`: `typecheck:src`, `typecheck:test` and `typecheck` exit 0 at 19:23 to 19:24, after the last commit that touches `src` or `test`, `92f1afe74` at 18:13); C-15: (record) `GRADE: 9/10`.
- **Coach:** none. Its whole answer is `GRADE/908/round-2/COACH.md` (no coach ran in this round).
- **Classes:** lines of the papers, none against a criterion.
  1. A row of a table with placeholders: the maker of the walks read a head and a time that the log of that walk does
     not hold (finding 1).
  2. A census counted once, and not again after a rebase: the spec and the comment of the reader kept the counts of
     the first main (finding 2).
  3. The words of a criterion that name the main of its first table (finding 3).
- **Fix:** by class.
  1. A line of correction under the table of the walks: the head and the time of the walk of M31.
  2. The census of the spec and the comment above the names of the piece count at the base (310 commands, 1838
     callables): the commit `4544dee44` for the spec, and the commit of the rows as the second rebase renamed it for the
     comment.
  3. C-13 is amended: the rows were seen red with the files of code of main as the base of the branch holds them (the
     commit `4544dee44`).
  No round followed: the loop stops at its first 9, and what the round named is MINOR.
- **Tokens (bytes / 4):** prompt 17360, spec 4826, verdict 1005, coach 0 (`0` when there is none).

## The chains of the end (19:45 on 2026-12-26 to 02:50:22 on 2026-12-27)

Three chains under the lock of the machine (`GRADE/908/heavy-chain.sh`: the full unit suite once, the sweep once, the
three typechecks, the compare by name with the baseline of main `f87d1ea52`, the nearest head of main below the piece that has
one), each on the head of its hour; between the first and the second, one take of files alone. The logs are under
`GRADE/908/landing/` (not committed).

| Chain | Head | Under the lock | Suite | Sweep | Typechecks | Compare by name |
|---|---|---|---|---|---|---|
| c1 | `b50bfac8d` | 19:45:52 to 20:59:14 | 10778 pass, 56 fail, 10 skip (10845 tests across 531 files, 65 min) | 71 passed, 1 failed (434 s) | exit 0 (20:58:18 to 20:59:13) | 24 as on main, 32 new, 8 gone |
| c2 | `ab6c6131a` | 22:07:44 to 23:14:04 | 10798 pass, 36 fail, 10 skip (10845 tests across 531 files, 58 min) | 71 passed, 1 failed (417 s) | exit 0 (23:13:08 to 23:14:02) | 22 as on main, 14 new, 10 gone |
| c3 | `207066404` | 01:50:25 to 02:50:22 | 10800 pass, 34 fail, 10 skip (10845 tests across 531 files, 52 min) | 71 passed, 1 failed (414 s) | exit 0 (02:49:27 to 02:50:21) | 21 as on main, 13 new, 11 gone |

- **The sweep, each time:** eval-47-tabs-viewport-misc.yaml — `when run inside the tmax repo the github remote resolves`, the failure known on main (#344: the records of #839 item 5, #900, #811 piece 5, #862, #905 and #907 say so of their sweeps).
- **c1, read.** Of its 56 failures, three were rows of the piece: the rows of the real client that type at the prompt of
  M-x never saw the name under the load of the suite (175); green alone. FIXED in `7b1835e43` (the name is written once
  and the prompt is read until it holds it). The other 29 files ran ALONE on the branch under one take (21:08 to 21:35 on
  `7b1835e43`; `logs/landing-c1-alone-a.log`, `-b.log`): 21 green, 8 red. The 8 ran alone on a disposable copy of main
  `1652d5ebd` (`logs/landing-c1-alone-main.log`): 6 red on main too (`confirmation-mediate`, `markdown-module-boundaries`,
  `test-core-bindings-split`, `editor-fixture-isolation`, `save-as-mode-detect`, `helpful-rich-help`) and 2 GREEN on main
  and red on the branch — the piece's: `variable-page-425` (V-8) and `help-text-424`. The page of `describe-function
  key-bind` names the module of comint among the references of `key-bind` (the module binds Enter and C-j in the insert
  state of its major mode). FIXED in `ab6c6131a`: the two readers cut that name as they cut the six modules before it;
  green alone (32 and 28 rows).
- **The rows of the real client after c1.** `a43a8913e`: a prompt of M-x with no row on the screen answers null and the row
  decides nothing on null (it refuses a text that is not a prefix of the name, and a prompt unchanged for sixty seconds);
  the rows and their hooks carry 180 seconds. Green alone twice (`logs/p908-r1-fix-cl-21.log`, `-22.log`).
- **c2, read.** Its 36 failures are in 19 files: 16 ran alone on the branch in the take (ten green; six red
  alone on main `1652d5ebd` too), the file of the piece, and `agent-list-811c` and `scratch-buffer-805`, run alone after
  c3 (green on the branch and on main: `logs/landing-c3-alone-b.log`, `logs/landing-c3-alone-main-b.log`). Of its 14 new
  names, 13 are green ALONE on the branch (rows of the real client of other pieces, red by the load of the suite) and one
  is a row of the piece: C-9 with two clients. The screen of the client holds the first hundred cells of
  the command line; under the private folder of the whole suite the path of the file is longer, so the name of the file
  was never on the screen and the row waited for it to its bound. SEEN red alone under a folder as long
  (`logs/p908-longtmp-1.log`: 7 pass, 1 fail), then the row reads the start of what was typed (`a002e8f0c`): green
  alone under the long folder (`p908-longtmp-2.log`) and under the short one (`-3.log`, `-4.log`; 8 pass each); the
  three waits of that file shorter than sixty seconds are at sixty.
- **c3, read (the head that lands).** 10,800 pass, 34 fail, 10 skip; **the 50 rows of the piece ran and none is red** (the
  file of the real client: 8 rows, 8 pass, in the suite of the whole tree). Its 34 failures are in 21 files: 15 ran alone on the branch in the take (nine green; six red
  alone on main too), and 6 ran alone after c3. `major-mode-key-precedence`, `which-key-major-prefix-713`,
  `completion-key-905` and `test-suite-contracts` are GREEN alone on the branch (138, 14, 18 and 2 rows:
  `logs/landing-c3-alone.log`, `logs/landing-c3-alone-b.log`); `buffer-default-directory` and `languages` are red alone
  on the branch and RED ALONE ON MAIN `1652d5ebd` too (`logs/landing-c3-alone-main.log`: the row of the daily note of
  #374, and the rows of the ranges of a language of SPEC-423) — main's. Of its 13 new names, 8 are in the files of the
  take and 5 in those six files: none is the piece's.
- **The table of the rows seen red on main was made again** with the rows as they land (`79fbb11db`), and the seven
  mutants whose rows are the file of the real client walked again (w5).
- **Main did not move** from `1652d5ebd` between the second rebase and the landing (read before each chain): no third
  rebase, and the lighter set was not used. A loaded run of the rows of the real client was made once (twelve copies of
  the file at once under the take, on `7b1835e43`: 0 of 12 green under a load of 140) and NOT again on the head: `none`.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not make is written `none`,
with its reason in a clause. The logs are under `GRADE/908/` (not committed); the section above tells each chain.

- **The rows SEEN red on main:** the section "The rows seen red on main" — 50 rows as they land (42 in the editor of the
  process, 8 through the real client): 48 red with the files of code of main `1652d5ebd` as the base of the branch holds
  them (`logs/p908-red-on-main-14.log`, head `a002e8f0c`), 2 green by design (the guards of C-7); all 50 green on the
  head (`comint-prompt-908.test.ts`: exit 0 42 pass 0 fail 104096 ms; `comint-prompt-client-908.test.ts`: exit 0 8 pass 0 fail 88877 ms; `logs/p908-head-rows-4.log`).
- **Full unit suite:** three times under the lock, each on the head of its hour — c1 on `b50bfac8d`: 10778 pass, 56 fail, 10 skip (10845 tests across 531 files, 65 min); c2 on
  `ab6c6131a`: 10798 pass, 36 fail, 10 skip (10845 tests across 531 files, 58 min); c3 on `207066404`, the head that lands (the chain was started on `a002e8f0c` and took the lock three commits of docs later; the files of code and of rows are the same):
  10800 pass, 34 fail, 10 skip (10845 tests across 531 files, 52 min). **No row of the piece is red in c3:** no line of its log names a row of the piece as `(fail)`, `(skip)` or
  `(todo)`; its 50 rows stand in two files (42 and 8), none skipped, todo or only. Compared by name with the baseline of main
  `f87d1ea52`: c1 24 as on main, 32 new, 8 gone; c2 22 as on main, 14 new, 10 gone; c3 21 as on main, 13 new, 11 gone. The baseline is older than four landings (#862, #839
  item 7, #905, #907), so a name that is new is not thereby the piece's: every file with a failure in c2 or in c3
  ran ALONE on the branch, and every file red alone on the branch ran on a disposable copy of main `1652d5ebd` too (red
  there as well: main's); the two that were green there were the piece's, and are fixed (`ab6c6131a`).
- **Sweep:** three times under the lock, each once: c1 71 passed, 1 failed (434 s); c2 71 passed, 1 failed (417 s); c3 71 passed, 1 failed (414 s). The failure each time
  is `eval-47-tabs-viewport-misc.yaml`, the one known on main (#344), read above.
- **Mutations:** 34 of 34 killed BY ROWS. w1 (30 of 32 on `e8f33e0ff`; M16 an equivalent mutant, gone with its dead
  branch; M31 stood on a weak row), M31 again on a row made stronger (killed), w2 (7 on `92f1afe74`), w3 (22 on
  `aea03d677`), w4 (M28 to M32 on `b50bfac8d`), w5 (M8, M15, M28 to M32 again on `a1b15a449`,
  whose files of code and of rows are those of the landing, after two commits changed the file of rows of the real client). Every kill is a red row in a run that
  ended whole. No file of code of the piece changed after w3; the file of rows of the editor is unchanged since
  `92f1afe74`.
- **Typechecks:** typecheck:src exit 0; typecheck:test exit 0; typecheck exit 0 — under the lock in each chain (c1
  20:58:18 to 20:59:13; c2 23:13:08 to 23:14:02; c3 02:49:27 to 02:50:21).
- **The rows of the real client under a load of their own:** `none` on the head — twelve copies at once were run once, on
  `7b1835e43` (0 of 12 green); the measure that counts is the suite of c3, where the 8 rows pass under the load of the
  whole tree.
- **Landing:** **Landed on main `bc7e918e6` on 2026-12-27 at 03:14:29**: the push `issue-908:main` without force,
  a fast-forward over `1652d5ebd`; the content check of the commits of the branch at exit 0 just before the push
  (`GRADE/908/logs/landing-check-content.log`, 03:13:59); no subject names #908 after a closing keyword; the subject of
  the commit of the Evidence, `bc7e918e6`, says "(closes #650)" and no other commit names #650: **#650 CLOSED at 03:14:27**
  by that subject. The remote branch was at `b50bfac8d`, an ancestor of the head: pushed under its name as a fast-forward,
  with no lease needed. **#908 OPEN after the push; CLOSED after the comment and the close command**: one comment (03:14:56,
  https://github.com/mekkamagnus/tmax/issues/908#issuecomment-8101129754: what changed, the checks of the end, the questions
  that stay open and what is out of the piece), then `gh issue close 908` (the state read after each: `OPEN`, then
  `CLOSED`, `COMPLETED`, closed at 2026-12-26T19:15:14Z). The binary of the user is not rebuilt by the tab and the tab is
  not closed by the tab: the lead's.
