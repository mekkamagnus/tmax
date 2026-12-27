# RECORD-523 — the record of the run of the six bugs of comint (#523, #525, #528, #623 with #651, #524)

The history of the rounds of `SPEC-523-comint-bugs.md`. A section is added after each round, and a line by finding
in the table; nothing that is written is reworded, but for the Status of a finding, which each round brings up to
date. A correction is a new line that says what it corrects. This file is never read whole in a round: a round reads
the spec, the section of the round before, and the table of findings. Rule: `rules/specs.md`.

The row is five pieces. Each piece has its own rounds, its own walk and its own chain; a section of this record names
its piece in its title (`Piece 1 — Round 1`, and so on).

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status names rounds,
never a sha: the commits of a fix are named, by sha and subject, in the section of their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| (none before round 1) | | | | | |

## Measured before round 1 (piece 1)

On main `fe512888b` (the head of the branch before its first commit; `src/` is main's: the only files not tracked are
the order, `GRADE/` and the list of the private folders), on 2026-12-27. The tree of the editor is main's.

**In the editor of the process**, by the probe `GRADE/523/probe-main.test.ts` (not committed) through `GRADE/523/one.ts`:
a private HOME, a private socket and a private temp folder, typed by the runner. Node is v24.13.1 and Python 3.13.7.
The load of the machine was 6.4 at 22:29 and 4.7 to 5.9 at 22:40 and 22:42; at 22:40 and 22:42 the lock was held by PI888 (taken at 22:39:27). Every measure prints what it
read. `p523-probe-main-2.log` (22:37:57 to 22:38:20) is the run the table reads; `p523-probe-main-1.log` (22:36:06
to 22:37:25) holds the same M-1 to M-4 and M-6 and three rows red by faults of the PROBE, told under the table.

| Measure | By what | What was observed | Log |
|---|---|---|---|
| M-1 | `run-node` without a file (the command of the module, as `M-x` runs it); the buffer after three seconds; then `1+1`, `Enter`, one second and a half; then `console.log(6*7)`, `Enter`, one second and a half | After three seconds the buffer holds one empty line: 0 fixed lines, the program `running`, the state `insert`. After `1+1`: the buffer is `["1+1", ""]`, nothing under the input. After `console.log(6*7)`: `["1+1", "console.log(6*7)", ""]`: Node reads the whole script from the pipe before it runs any of it, and it has no end. | `p523-probe-main-2.log` |
| M-2 | `node -i` on a pipe (`comint-run "node" (list "-i")`), each line read when its answer is in the buffer | A REPL. At the start: `Welcome to Node.js v24.13.1.` and `Type ".help" for more information.`, the cursor on the input line under them (line 2, column 0). `1+1`: `> 2`. `x = 5`: `> 5`. `x`: `> 5`. `for (const i of [1,2]) console.log(i*10)`: `> 10`, `20`, `undefined`. The line typed is NOT written back; 0 escape character. | the same |
| M-3 | `comint-eof` in the prompt of Python (`python3 -i`): the status before, one second and three seconds after; the history | `running` before, `running` one second and three seconds after; the buffer holds its two lines of banner and the input line, nothing more; the history is empty (the byte is not kept, since #908). | the same |
| M-4 | `comint-eof` on `node -i` on a pipe: the status three seconds after | `running` before and three seconds after; the buffer holds the banner and the input line. | the same |
| M-5 | `comint-eof` in a console of a stand-in that writes its arguments (`comint-console`, the buffer `*c523p5*`) | The command RAN, once, with the byte as its argument: the buffer holds `[args:  x 0 4  ]` (`od -c` of `\x04`); the history is empty. | the same |
| M-6 | `C-d` in the `insert` state of the prompt of Python, with `1+` on the input line, then on the empty input line; `(key-binding-resolve "C-d")` | `Unbound key in insert mode: C-d` on the status line each time; the buffer unchanged; the binding answers `nil`. | the same |
| M-7 | `(if (fboundp 'comint-send-eof) t nil)`; `(comint-send "*no-such-buffer*" "x")` | `nil`: no door of that name is on main. `comint-send` answers `nil`. | the same |
| M-8 | Bun 1.4.5, outside the editor: three programs on pipes, `stdin.end()`, a write after the end | `node -i`: exit 0; `python3 -i`: exit 0 (it writes its prompts held on its error stream, `>>> >>> >>> `, before its results: two loops, RFC-059, 1.3); `cat`: exit 0, having written `1+1\n2+2\n`. A write after the end throws nothing and writes nothing: a door cannot know a closed input by an error. | the same |
| M-13 | `node -i <file>` with a script that prints one line, outside the editor | `ran the file`, exit 0: `-i` with a script runs the script. | the line of the shell, 22:41 |
| M-14 | the three typechecks on the tree of `089579a58` (the first two began at `a91ddc661`, nine seconds before its last commit, which changed no file of code) | typecheck:src exit 0 (23:51:21 to 23:51:30); typecheck:test exit 0 (23:51:30 to 23:51:58); typecheck exit 0 (23:51:59 to 23:52:46) | `p1-round-1-typecheck-typecheck:src.log`, `-typecheck:test.log`, `-typecheck.log` |
| M-15 | the three files of rows and three readers on the head `089579a58`, each alone, 23:52:46 to 00:00:37 | 6 files, 110 pass, 0 fail: comint-repl-523.test.ts 17 pass; comint-prompt-908.test.ts 41 pass; comint-prompt-client-908.test.ts 10 pass; tlisp-reference-469.test.ts 30 pass; manual-keys-470.test.ts 6 pass; manual-mode-keys-470.test.ts 6 pass | `p1-round-1-rows.log` |
| M-16 | twenty readers on the tree with the build, each alone, 23:36:27 to 23:43:22 | 18 green (comint-empty-line-948.test.ts, gh-console-909.test.ts, gh-console-client-909.test.ts, comint-mode.test.ts, run-commands-500.test.ts, debugger-sites.test.ts, manual-keys-470.test.ts, manual-mode-keys-470.test.ts, command-docstrings-429.test.ts, tlisp-repl-393.test.ts, editor-api-registry.test.ts, chore44-baseline-inventory.test.ts, help-text-424.test.ts, variable-page-425.test.ts, search-keys-431.test.ts, interactive.test.ts, key-names-448.test.ts, description-rules-447.test.ts); 2 red (helpful-rich-help.test.ts 9 pass 1 fail; test-core-bindings-split.test.ts 4 pass 1 fail): help-source-location is nil for a TS primitive (no .tlisp source) / should load normal mode bindings from normal.tlisp | `p523-head-4-readers-a.log` |
| M-17 | those two files on a DISPOSABLE COPY of main `fe512888b` (`one-on-tree.ts`; its first line names the copy), 23:43:32 to 23:43:42 | red there with the same counts and the same rows: main's (helpful-rich-help.test.ts 9 pass 1 fail; test-core-bindings-split.test.ts 4 pass 1 fail: help-source-location is nil for a TS primitive (no .tlisp source) / should load normal mode bindings from normal.tlisp) | `p523-main-red-check-1.log` |
| M-18 | three long readers alone under a bound of twenty-five minutes, before the commit `089579a58` (the lock was taken by ROWS863 at 23:45:32 during the run), 23:36:28 to 23:49:59 | tlisp-reference-469.test.ts 28 pass 2 fail; fixed-lines-393.test.ts 39 pass; special-forms-428-real.test.ts 2 pass. The two red rows of `tlisp-reference-469` are the rows of piece 5 on the examples of the entry of `comint-send`: a checked line that calls `comint-send-eof`, and the first call of two words and the first of three read ALONE in a fresh editor, where they answer `nil` and the entry said `t`. Mended in `089579a58`; green in M-15. | `p523-head-4-readers-b.log` |
| M-19 | the witness AS THE ROWS LAND: the three files of rows on two DISPOSABLE COPIES of main `fe512888b` with the files copied in (`p523-red-on-main-2.log`, 00:00:53 to 00:09:57, under a load of 100; the file of the real client again alone, `p523-red-on-main-3-client.log`, 00:55:32 to 00:57:50, the load 7.9 at its end) | comint-repl-523.test.ts 2 pass 15 fail; comint-prompt-908.test.ts 39 pass 2 fail; comint-prompt-client-908.test.ts 8 pass 2 fail; then comint-prompt-client-908.test.ts 9 pass 1 fail. The neighbour `C-9 (#948)` of the real client was red by its own bound in the first run, under the load: the section below reads that file from the second. | the section "The rows seen red on main" |

**Outside the editor, on a pseudo-terminal** (Bun 1.4.5, `Bun.spawn({ terminal })`, `TERM=dumb`), by
`GRADE/523/probes/pty-probe.ts`, `pty-probe-2.ts` and `pty-probe-3.ts`, each through `scripts/run-bounded.ts` with a
private HOME and TMPDIR typed on its command line:

| Measure | By what | What was observed | Log |
|---|---|---|---|
| M-9 | Node, then `python3 -i`, on a pseudo-terminal: what they write at the start; after `1+1\n`; after `\x04` on an empty line | Node: `Welcome to Node.js v24.13.1.\r\nType ".help" for more information.\r\n> `; after `1+1\n`: `1+1\r\r\n2\r\n> `; after `\x04`: it exits with the code 0. Python: its banner, `warning: can't use pyrepl: terminal doesn't have the required clear capability; TERM=dumb\r\n>>> `; after `1+1\n`: `1+1\r\n2\r\n>>> `; after `\x04`: it exits with the code 0. The lines end in `\r\n`. | `pty-probe-1.log`, read with `-2` and `-3` (three runs, 22:30:11, 22:31:11, 22:31:35) |
| M-10 | The same two, started through `/bin/sh -c 'stty -echo; exec "$@"'`: is the typed line still written back? | Yes: `1+1\r\n2\r\n>>> ` for Python and `1+1\r\r\n2\r\n> ` for Node. The echo is the REPL's own (its line editor), not the terminal's: `stty -echo` on the slave changes nothing. | `pty-probe-1.log`, `-2`, `-3` |
| M-11 | When the output reaches the callback: a program that writes every 300 ms; the REPL of node after one line | Each write of the ticker is a callback 250 to 300 ms after the one before; the echo and the answer of the REPL come 1 to 3 ms after the write. | `pty-probe-2.log` (22:30:53), `pty-probe-3.log` (22:32:33) |
| M-12 | The counts of the census of the spec, by the commands of its table | The primitives of comint 11; the keys under `comint-mode` 6; the commands of the editor 311 and its callables 1850; the names of the API 508 (559 lines in the file of the baseline, 51 of comment); the files under `test/` that name comint 16; the examples of the reference where `comint-send` answers 9; the row that reads its answer 1. | the commands of the spec, 22:40 |

What the measures say of the open point Q-4 (a pseudo-terminal or the pipes): the pseudo-terminal gives Node a REPL
and makes `\x04` an end of file (M-9), and `node -i` on a pipe and a closed pipe give the same two (M-2, M-8). What
the pseudo-terminal adds is the line typed, written back a second time by every REPL (M-10; RFC-059, 1.7: four
programs of five), which the buffer of #908 would hold twice. The piece is built on the pipes (Q-4, option b).

**A reading of the first probe that was wrong, and three rows red by the PROBE.** The first table of `pty-probe-1.log`
read each output in the step AFTER its write, so that for a minute the tab read "nothing arrives for 800 ms after a
line is written": `pty-probe-2.ts` and `pty-probe-3.ts` print inside the callback (M-11) and the reading was wrong.
In `p523-probe-main-1.log` three rows are red and none of main: M-5 (the folder of the stand-in was not made),
M-7 (a form of JavaScript given to T-Lisp) and M-8 (the two streams read to their end BEFORE the end of the input:
the reader waited on a REPL that never ends, and the row ended by its bound of 60 s). They are mended in the probe
(`GRADE/523/fix-probe-1.ts`) and the second run is the one the table reads.

## The rows seen red on main (piece 1)

Made by `GRADE/523/append-record-red-final.ts` from 6 runs, each of one file alone through `scripts/run-bounded.ts` with a
private trio. **The red:** `p523-red-on-main-2.log` and `p523-red-on-main-3-client.log`, by `GRADE/523/one-on-tree.ts` on DISPOSABLE COPIES of main, made by `git archive`
(a disposable copy of fe512888, made by git archive at 2026-12-27T16:00:53.370Z; and a disposable copy of fe512888, made by git archive at 2026-12-27T16:55:32.759Z;), with the three files of rows of the piece copied in from the branch as they land
(`test/unit/comint-repl-523.test.ts`, `test/unit/comint-prompt-908.test.ts` and `test/unit/comint-prompt-client-908.test.ts`: the
files of the commit `089579a58`): there the code AND the papers are main's, and nothing
was swapped in the worktree. **The green:** `p1-round-1-rows.log`, by `GRADE/523/one.ts` on the head
(HEAD 089579a58 (issue-523) in /Users/mekael/Documents/programming/typescript/tmax.wt-523): test/unit/comint-repl-523.test.ts: 17 pass, 0 fail; test/unit/comint-prompt-908.test.ts: 41 pass, 0 fail; test/unit/comint-prompt-client-908.test.ts: 10 pass, 0 fail.
A log of tests prints no line for a row that passes beside rows that fail: a row of the piece is read red on main when it
is among the `(fail)` lines of its file and green on the head when its file ends whole with no failure. Each of the 6
runs ended whole (the line `Ran N tests` of its file equals its pass and its fail: the maker refuses the others).

The rows of the piece are 20: 17 in the new file `test/unit/comint-repl-523.test.ts`, 1 through the real client (in
`test/unit/comint-prompt-client-908.test.ts`) and 2 rows of #908 amended on the purpose that is theirs (in
`test/unit/comint-prompt-908.test.ts`). The other 48 rows of the three files are the neighbours of the piece: green on
main and on the head.

20 rows: 18 red on main and green on the head; 2 green on main by design and green on the head.

| Row | What it received on the code of main | On the head |
|---|---|---|
| `test/unit/comint-repl-523.test.ts` — C-1: M-x run-node without a file starts a REPL of Node: its banner is in the buffer with the cursor on the input line under it, the editor in the insert state, and the program running | timed out waiting for the banner of Node: the buffer holds [""]; the process is "running"; the status line says "node: *node-repl*" | pass |
| `test/unit/comint-repl-523.test.ts` — C-1: 1+1, Enter: the answer 2 is in the buffer under the input and a new empty input line is under it with the cursor at its start; x = 5 then x is answered by 5: the REPL keeps what was defined | timed out waiting for the banner of Node: the buffer holds [""]; the process is "running"; the status line says "node: *node-repl*" | pass |
| `test/unit/comint-repl-523.test.ts` — C-2: the primitive comint-send-eof takes one string and answers sent for a program whose input is open, closed the second time, exited for a program that has exited, console for a console, and nil for a buffer that is not of comint; a wrong count and a wrong type are refused | T-Lisp failed: (comint-send-eof "*c523*"): EvalError/UndefinedSymbol: Undefined symbol: comint-send-eof | pass |
| `test/unit/comint-repl-523.test.ts` — C-3: M-x comint-eof on an empty input line of the Python prompt ends Python by itself: the status line says that the end was sent, the program is exited:0, the command writes no byte in the buffer, and the history keeps nothing of it | expect(received).toContain(expected); expected to contain "The end of the input is sent to the program of this buffer"; received "python: *python-repl*" | pass |
| `test/unit/comint-repl-523.test.ts` — C-3: in the REPL of Node that run-node started, M-x comint-eof on the empty input line ends it: the status line says that the end was sent and the program is exited:0 | timed out waiting for the banner of Node: the buffer holds [""]; the process is "running"; the status line says "node: *node-repl*" | pass |
| `test/unit/comint-repl-523.test.ts` — C-3: a program that reads nothing of its input stays running after the end of its input was sent, and its input is closed | expect(received).toContain(expected); expected to contain "The end of the input is sent to the program of this buffer"; received "Welcome to tmax" | pass |
| `test/unit/comint-repl-523.test.ts` — C-3: comint-eof when the program has exited, when the end was sent before, and in a buffer that is not of comint: nothing is sent, and the status line says which | expect(received).toContain(expected); expected to contain "The end of the input is sent to the program of this buffer"; received "Not a comint buffer" | pass |
| `test/unit/comint-repl-523.test.ts` — C-4: after the end of the input, Enter sends nothing: the text stays on the input line, the transcript gains no line, the history keeps nothing, and the status line says that the input of the program is closed | expect(received).toContain(expected); expected to contain "The end of the input is sent to the program of this buffer"; received "Welcome to tmax" | pass |
| `test/unit/comint-repl-523.test.ts` — C-4: comint-send answers t when the text was written to the program, and nil when it was not: a buffer that is not of comint, a program that has exited, a closed input; in a console it answers t and the command runs | expect(received).toBe(expected); received null | pass |
| `test/unit/comint-repl-523.test.ts` — C-5: in a console comint-eof runs nothing: no command is started, the buffer and the history are as they were, and the status line says that a console has no input to end | expect(received).toContain(expected); expected to contain "console"; received "Welcome to tmax" | pass |
| `test/unit/comint-repl-523.test.ts` — C-6: C-d in the insert state on an empty input line of a REPL is comint-eof: the end of the input is sent, the status line says so, and the REPL ends by itself | expect(received).toContain(expected); expected to contain "The end of the input is sent to the program of this buffer"; received "Unbound key in insert mode: C-d" | pass |
| `test/unit/comint-repl-523.test.ts` — C-6: C-d with text on the input line sends nothing: the text stays, the program still runs, and the status line says that the end is sent from an empty input line | expect(received).toContain(expected); expected to contain "The end of the input is sent from an empty input line"; received "Unbound key in insert mode: C-d" | pass |
| `test/unit/comint-repl-523.test.ts` — C-8: the manual says what run-node starts and what C-d does: the section of the prompt buffer of a program says that Node.js started with no file is a REPL, C-d is an item of the table of its keys in the insert state, and no sentence of the manual says that the buffer of Node.js stays empty | expect(received).toContain(expected); expected to contain "Node.js started with no file is a REPL"; received "@node The Prompt Buffer of a Program @section The Prompt Buffer of a Program @cindex comint @cindex comint-mode @cindex Python REPL @cindex run-python @cindex run-node @kbd{M-x} @code{run-python} starts Python and shows its buffer, @code{*python-repl*}; @kbd{M-x} @code{run-node} starts Node.js and shows its b | pass |
| `test/unit/comint-repl-523.test.ts` — C-8: the reference of T-Lisp has ONE entry of comint-send-eof and each line of its examples gives what it says; the entry of comint-send says what it answers and each of its examples gives what it says | the entries of comint-send-eof | pass |
| `test/unit/comint-repl-523.test.ts` — C-8: the docstrings of comint-eof, run-node and comint-send-input say the rule, and the point Q-5 of SPEC-908 says that C-d is bound since #523 | expect(received).toContain(expected); expected to contain "Send the end of the input to the program of this buffer"; received "Send EOF (C-d) to the comint process." | pass |
| `test/unit/comint-prompt-908.test.ts` — C-1: three bindings of the table name comint-mode: Enter, C-j and C-d; that the first two act in the insert state alone is measured by the rows of C-2, C-6 and C-10 | expect(received).toEqual(expected) | pass |
| `test/unit/comint-prompt-908.test.ts` — C-4: the primitive keeps an input as it was given without the line break that ends it, keeps nothing of a text sent with t, takes two or three arguments, and answers t when it wrote the text | expect(received).toBe(expected); received null | pass |
| `test/unit/comint-prompt-client-908.test.ts` — C-7 (#523): M-x run-node, 1+1, Enter: 2 is on the screen under the input; C-d on the empty input line ends the REPL: the status line of the screen says that the end was sent and the program is exited:0; 2+2, Enter: nothing is sent and the text stays on the input line of the screen | timed out waiting for the banner of run-node: the buffer holds [""]; the status line says "node: *node-repl*" | pass |
| `test/unit/comint-repl-523.test.ts` — C-1: run-node with a file runs the file, and the program exits with its code, as before (a row that guards what must not change) | green by design (a row that guards what must not change) | pass |
| `test/unit/comint-repl-523.test.ts` — C-6: in a buffer of another mode C-d in the insert state is as before, and in a buffer of comint in the normal state it is half a page down: neither sends anything (a row that guards what must not change) | green by design (a row that guards what must not change) | pass |

Each red is the defect's red, by class: the buffer of `run-node` stays empty (four rows wait for the banner of Node);
the door `comint-send-eof` is not on main (one); the status line says nothing of the end of the input, or says
`Unbound key in insert mode: C-d` (seven); `comint-send` answers `nil` where the text was written (two); the table
of the editor has no `C-d` for `comint-mode` (one); and the papers do not say the rule (three).

**The first witness, kept in the history of this file at the commit `a299b0422`** (`git show
a299b0422:docs/specs/RECORD-523-comint-bugs.md`): it was made BEFORE the build, in the worktree itself at HEAD
`fe512888b` with no commit of the branch, on 19 rows (17 red, 2 guards); since then one row of #908 entered the count
(`C-1: three bindings of the table`, amended by the build), the answer of the command is no longer pinned in eight rows, and rows were mended as the build asked (the text of a sentence of the status line, the reader of the docstrings, the blocks of the entry of `comint-send`). **A run that proves
less, kept under its name:** `p523-red-on-main-2.log` (00:00:53 to 00:09:57, under a load of about 100: the suite of ROWS863 under
the lock) holds the same 18 red rows, and beside them the neighbour `C-9 (#948)` of the real client, red by its own bound
(the prompt of M-x held nothing thirty seconds after the name was written three times; `ECONNRESET`): the file of the
real client ran again alone on a copy of main when the machine was calm (`p523-red-on-main-3-client.log`, 00:55:32 to 00:57:50: ## fe512888 test/unit/comint-prompt-client-908.test.ts exit 1 9 pass 1 fail).
