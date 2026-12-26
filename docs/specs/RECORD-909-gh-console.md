# RECORD-909 — the record of the run of the GitHub console over gh (#909)

The history of the rounds of `SPEC-909-gh-console.md`. A section is added after each round, and a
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

## Measured before round 1

On main `f3f3c5e84`, on 2026-12-27 between 03:28 and 04:20, in a private HOME, a private socket and a private
temp folder (made by `GRADE/909/one.ts` for every run), by the probes of `GRADE/909/` (not committed). The real `gh`
was run by none of them. Every number below is read again from its log.

| Measure | By what | What was observed | Log (`GRADE/909/logs/`) |
|---|---|---|---|
| M-1 | the rows of the editor of the process on the tree of main (HEAD `f3f3c5e84`, `git diff --quiet f3f3c5e84 -- src` exit 0 before the run), 03:49:36 to 03:49:52 | 32 rows: 30 red and 2 green by design (the two rows of C-8 that guard what must not change). Every red row says `Undefined function: gh`, save three: the page of `gh` is `nil`, the refusals of `comint-console` are not those the row names, and a console of another program does not open (`Undefined symbol`). | `p909-red-on-main-2.log` |
| M-2 | the rows of the real client on the tree of main, 03:49:40 to 03:54:52 | 5 rows: 5 red. Each waits sixty seconds for the console in the insert state: after `M-x` and `gh` no console opens. | `p909-red-on-main-client-2.log` |
| M-3 | Bun 1.4.5, a folder put FIRST on `process.env.PATH` after the start of the process | `Bun.which("ghprobe909")` answers `null` before and after; `Bun.spawnSync(["ghprobe909"])` with no environment throws `Executable not found in $PATH`; the same spawn with `env: { ...process.env }` runs the stand-in. **Bun reads the PATH of the START of the process when no environment is given.** | `probe-which.log` |
| M-4 | Bun 1.4.5, a spawn with `stderr: "stdout"` | Refused at the run: `TypeError: stdio must be an array of 'inherit', 'pipe', 'ignore', Bun.file(pathOrFd), number, or null`. The two streams of a program cannot be one pipe given by Bun. | `probe-which.log` (the end) |
| M-5 | Bun 1.4.5, a command started as `/bin/sh -c 'exec "$@" 2>&1' sh program args…`, `detached: true` | One stream in the order the program wrote it (`o1 e1 o2 e2`); the pid of the spawn is the pid the program prints for itself (the shell is replaced); `process.kill(-pid, 0)` reaches a group of its own; `SIGINT` to the group ends it with 130, `SIGTERM` with 143; a program that is not there gives `sh: line 0: exec: gh909-no-such-program: not found` and the code 127. | `probe-which.log` (the end) |
| M-6 | Bun 1.4.5, a variable put on `process.env` after the start of the process | It reaches the child through `env: process.env` and through `env: { ...process.env }` alike (`GH909_LOG` read by the child). | `probe-which.log` (the end) |
| M-7 | Bun 1.4.5, `Bun.spawn` with a folder that is not there | The same words as for a program that is not there (`Executable not found in $PATH`): the two cannot be told apart after the start. | `probe-which.log` |
| M-8 | the doors by which a buffer leaves an editor, in the code of main | Three: `Editor.killBuffer` (the primitive `buffer-kill`, `src/editor/api/buffer-ops.ts`), `Editor.setEditorState` (its callers under `src`: `server.ts` twice and the handler of the protocol three times, one the case `kill-buffer`), and `Editor.applyWorkspace` (the buffers of the editor are replaced by those of the workspace). None tells a program of comint. `comint-kill` is called by nothing under `src` save the primitive. | `rg -n 'buffers\.clear\(\)|buffers\.delete\(' src/editor/editor.ts`; `rg -n '\.setEditorState\(' src` |
| M-9 | the folder of a buffer, in the code of main | `buffer-default-directory` (`src/tlisp/core/completion/file-table.tlisp`, #374): the folder of the file of the buffer, the working folder of the process for a buffer with no file, absolute. | the same file, lines 71 to 88 |
| M-10 | the end of a tree of processes, in the code of main | `endProcessTree` (`src/core/process-tree.ts`, #498): the family is named by pid and start time, `SIGHUP`, a grace of 1000 ms, `SIGKILL`, a wait of 2000 ms. | the same file |
| M-11 | the commands whose name begins with `gh` on main | Three, and none is `gh`: `ghost-anchor-set`, `ghost-text-clear`, `ghost-text-set`. `rg -n '\bgh\b' src/tlisp/core` answers nothing. | `rg -n '^"gh' test/fixtures/help-429/callables-of-main.json` |
| M-12 | the rows on the first head of the piece, 04:00:49 | 12 pass, 20 fail: every red row was a fault of the ROW (the stand-in answered "unknown command" to a line it was not told of; `send` returned before the answer came: a line sent is one line more by itself; a pid read by a regular expression that did not parse; `existsSync` not imported). None was a fault of the code. | `p909-green-1.log` |
| M-13 | the rows on the head that lands, 04:08:09 to 04:12:25 | The editor of the process: 32 pass, 0 fail (81.9 s). The real client: 5 pass, 0 fail (20.1 s). | `p909-green-5.log`, `p909-green-client-2.log` |
| M-14 | the readers that count the callables, on the first head | The callables are 1841 (1838 and the three of the piece: `gh`, `comint-at-input`, `comint-console`); the commands hold `gh` among them (311). | `p909-readers-a.log` |
| M-15 | the rows of round 1 (42: 37 in the editor of the process and 5 through the real client) with the seven files of code of the piece as main holds them (`GRADE/909/red-on-main.sh`: six read from the base, `gh.tlisp` removed; `git diff --quiet f3f3c5e84 -- src` before a row ran), at head `c9d7926ff`, 04:53:56 to 04:59:08 | 42 rows: 40 red, 2 green by design (the two rows of C-8 that guard what must not change). The editor of the process: 35 red and 2 green in 20.6 s; the real client: 5 red in 312 s. | `p909-red-on-main-5.log`, `p909-red-on-main-5-client.log` (joined: `p909-red-on-main-5-both.log`) |
| M-16 | the same 42 rows on the head `c9d7926ff`, 04:59:38 to 05:01:29 | The editor of the process: 37 pass, 0 fail (92.6 s). The real client: 5 pass, 0 fail (24.8 s). | `p909-green-9.log` |
| M-17 | the readers the piece moves, on the tree of the piece, 04:22:56 to 04:29:30 | `command-docstrings-429`: 23 pass; `chore44-baseline-inventory`: 7 pass; `window-hygiene`: 6 pass; `tlisp-reference-469`: 30 pass (312 s); `gh-console-909`: 32 pass. | `p909-readers-d.log` |
| M-18 | two readers red on the branch, run ALONE on a disposable copy of main `f3f3c5e84` (`GRADE/909/one-on-tree.ts`: its log names the tree and the head) | `test-core-bindings-split`: 4 pass, 1 fail on main too (the key `h`: `(cursor-move-visible -1)` where the row expects a form of `cursor-move`); `markdown-module-boundaries`: 3 pass, 2 fail on main too. Both are main's. | `p909-main-red-check-1.log`, `p909-readers-a.log` |
| M-19 | `C-c C-c` on a command that started a process with an ampersand (the word `tree` of the stand-in) | The signal reached the group and ended nothing: after 15 s the buffer held its three lines and the command was `running`. A command a shell starts with `&` ignores `SIGINT` and `SIGQUIT` (POSIX: a shell without job control gives them to its asynchronous commands); the shell waits on. The row of the group gives `SIGTERM` with `comint-signal`. | `p909-green-6.log` |
| M-20 | the rows and the readers of the piece on the head `6852d32e9` (the runs of round 1), 05:02:49 to 05:25:15 | The rows: `gh-console-909` 37 pass (80.8 s), `gh-console-client-909` 5 pass (18.5 s). `round-1-readers-a.log`: 19 files of 19 exit 0. `round-1-readers-b.log`: 18 of 19: `buffer-default-directory` has 47 pass and 1 fail (the row of the daily note of #374), red ALONE on a disposable copy of main `f3f3c5e84` too (47 pass, 1 fail: the same row): main's. The three typechecks: exit 0 (05:24:12, 05:24:34 and 05:25:15). | `round-1-rows.log`, `round-1-readers-a.log`, `round-1-readers-b.log`, `round-1-main-red-check-1.log`, `round-1-typecheck-src.log`, `round-1-typecheck-test.log`, `round-1-typecheck-typecheck.log` |

Correction: M-13 says "the head that lands"; it measured the first head on which every row was green (the tree before
its commit), not the head that lands. The rows of the head before round 1 are M-16.

An incident of the tab at 05:24 (said the same hour): the wrapper shell of the runs of round 1 was ended by its pid
by a `kill` typed for a WAITER. Two processes carried the words `DONE-ROUND1-RUNS` on their command line with one start
(05:02:49: the wrapper of the runs); the start time was read and compared with nothing. The command under the wrapper
went on and ended whole: the batch of nineteen files printed its line `END RED: 18 of 19` at 05:24:03 and the three
typechecks theirs at 05:24:12, 05:24:34 and 05:25:15; nothing was cut, and no run was made again. Since: a waiter is
ended by the pid the tab read when it STARTED the waiter, never by a pid found by the words of a command line.

Runs of this tab that prove nothing, kept under their names. `p909-red-on-main-1.log` and
`p909-red-on-main-client-1.log` (03:44) are named reds and ran no row: the first file did not parse (a regular
expression closed by hand) and the second failed in its hook, whose witness asked `Bun.which` (which reads the PATH of
the start of the process: M-3). `p909-green-2.log` (04:04) ran before a typecheck (`existsSync` not imported). `p909-green-4.log`
(04:07) ran a file that did not parse: VOID. `p909-green-3.log` (04:06) has 27 pass and 5 fail, the five rows of numbers
wrong where the code was right (the eighth line of a buffer, a list not sorted on both sides, the cursor that follows
the line of exit down, the output of the first command that lands above the input line after the second line was sent,
a console whose arguments answer every line). `p909-green-client-1.log` (04:11) has 4 pass and 1 fail: the stand-in of
that file had no word `tree`. In `p909-readers-c.log` (04:19 to 04:28) `window-hygiene` and `tlisp-reference-469` ran
while `src/editor/editor.ts` stood between two edits of the tab (its method `onBufferKilled` was out of the file for a few
seconds): VOID for those two files; both are green in `p909-readers-d.log`. `p909-readers-b` ran nothing: the runner
refused twenty-one files (more than twenty is a heavy run).

The witness of the stand-in, and why it is the door: the first witness of the hook asked `Bun.which("gh")` and
received `/usr/local/Cellar/gh/2.69.0/bin/gh`, the REAL `gh`, with the folder of the stand-in first on the PATH. No
row had run. Since then the hook opens, through the primitive, a console of a program that is only in the folder of the
stand-in, asks it for a line, and reads its answer; the code gives a spawn the environment of the editor as it stands
(M-6), so the stand-in is the `gh` that is reached.

## The rows seen red on main

Made by `GRADE/909/red-on-main.ts` from two logs of `GRADE/909/one.ts`: the two files of rows run with the
seven files of code of the piece as main holds them at the base `f3f3c5e84` (`p909-red-on-main-5-both.log`, head `c9d7926ff`: `src/tlisp/core/commands/comint.tlisp`,
`src/tlisp/core/bindings/normal.tlisp`, `src/editor/api/comint-ops.ts`, `src/editor/tlisp-api.ts`, `src/editor/editor.ts`,
`src/editor/runtime/editor-api-context.ts` read
from the commit by `git show`, and `src/tlisp/core/commands/gh.tlisp`, new in the piece, removed; by `GRADE/909/red-on-main.sh`), and the same two files on the head (`p909-green-9.log`).

42 rows: 40 red on main and green on the head; 2 green on main by design (the rows of C-8 that
guard what must not change in a buffer of another mode); 0 not green on the head.

| Row | What it received on main | On the head |
|---|---|---|
| `gh-console-909.test.ts` — C-1: the gh the console runs is the stand-in: its log holds the call with the words of the line and nothing else (the hook proved the door before this row) | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-1: M-x gh opens one buffer *gh* in the major mode comint-mode, in the insert state, its cursor on the input line, and it is a buffer of comint | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-1: gh is a command of the editor: it has its page, and the status line says where its commands run | expect(received).not.toBeNull()  | pass |
| `gh-console-909.test.ts` — C-2: a line then Enter: gh runs ONCE with the words of the line as its arguments, nothing added; its output is under the line; the cursor is on the next input line | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-2: the line stays in the buffer as it was typed; its words are split on blanks: two blanks give two words, and a quoted word is two words with their quotes | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-2: a second line runs after the first, and its output is under its own line | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-2: Enter on an empty input runs nothing: the buffer, the calls and the history are as they were | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-3: the command runs in the folder of the file of the buffer that was current when the console opened | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-3: from a buffer with no file the command runs in the folder of the editor (process-cwd) | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-3: the folder is the one at the opening: after another file is shown, a second M-x gh shows the console that is open, and a line still runs in the folder of the first buffer | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-4: a line [exit N] is under the output when the code is not 0, and there is none when the code is 0 | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-4: the line of exit is a line of the transcript: the cursor is on the input line under it, and it cannot be changed | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-5: what the program writes on its error output lands in the buffer too, and in the order it was written | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-5: a command that fails: its message on the error output, then its line of exit | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-6: an output of 200 lines lands in the buffer whole, and the cursor is on the input line under it | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-7: M-p puts the line before at the input line and M-n the line after; the input typed before the first M-p comes back after the last | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-7: a second M-x gh shows the console that is open: the same buffer, its transcript and its history kept, and no second console | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-7: the history is kept for the session only: after lines were sent and recalled, the private HOME holds no file it did not hold before | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-8: in a buffer of a file Enter in the insert state is a newline, as before | green by design (a row that guards what must not change) | pass |
| `gh-console-909.test.ts` — C-8: in a buffer of a file M-p and M-n are bound to nothing, as before | green by design (a row that guards what must not change) | pass |
| `gh-console-909.test.ts` — C-9: the console closed with buffer-kill while a command runs: the command and the process it started are ended, and comint-list no longer names the console | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: the console closed while a command runs: the lines that waited are not run | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: the console's buffer removed by a state set from outside (the door of the command kill-buffer of the protocol): the command is ended too | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a workspace that does not hold the console is applied: the command is ended too, and the next M-x gh opens a new console | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: C-c C-c in the insert state ends the command that runs with its line [exit 130]; the console stays and takes the next line | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: C-c C-c in the normal state ends the command that runs too | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a command that asks a question reads nothing of the editor: it gets no answer and ends at once | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a line given while a command runs waits for it: the commands run one after the other, in the order of their lines | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: gh is not on the PATH: what the system said lands in the buffer with [exit 127], and the console stays | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: comint-kill ends the command that runs, the lines that waited, and forgets the console; Enter in its buffer then sends nothing | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-7: a console whose buffer was renamed is not the console that is open: the next M-x gh ends its command, forgets it, and opens a new console | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a signal given with comint-signal reaches the command that runs AND the process it started (its group) | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a state set from outside that KEEPS the console ends nothing: the command that runs goes on | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a workspace that HOLDS the console is applied: the command that runs goes on, and the console is still the one open | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-10: the primitive comint-console takes a program, a list of strings, a buffer and a folder: a wrong count or a wrong type is refused, and nothing is started and no buffer is made | expect(received).toBe(expected)  | pass |
| `gh-console-909.test.ts` — C-10: a console of another program: each line runs it with the words of the line AFTER the arguments it was given, in the folder it was given, in a buffer of comint | T-Lisp failed: (comint-console "/var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-KkyfdT/c909-home-rkMlj7/bin/gh" (list "zzz") "*c909-first*" "/var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-KkyfdT/c909-repo-Qcqzru"): EvalError/Undefi | pass |
| `gh-console-909.test.ts` — C-10: comint-process-status of a console is running, with no command and with one; comint-buffer-p names it while it is open | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-client-909.test.ts` — C-2: through the real client: M-x gh, a line, Enter: the output of gh is on the screen under the line, and the cursor of the terminal is on the next input line | timed out waiting for the console in the insert state, in its major mode comint-mode; the screen when the wait ended:  | pass |
| `gh-console-client-909.test.ts` — C-3: through the real client: the command runs in the folder of the file that was shown when M-x gh ran | timed out waiting for the console open from the buffer of the file; the screen when the wait ended:  | pass |
| `gh-console-client-909.test.ts` — C-4: through the real client: a line that fails shows its message and [exit 1] on the screen under the line | timed out waiting for the console in the insert state, in its major mode comint-mode; the screen when the wait ended:  | pass |
| `gh-console-client-909.test.ts` — C-7: through the real client: M-p puts the line before on the input line of the screen, and Enter sends it again | timed out waiting for the console in the insert state, in its major mode comint-mode; the screen when the wait ended:  | pass |
| `gh-console-client-909.test.ts` — C-9: through the real client: the console closed by the command kill-buffer of the protocol while a command runs: the command and the process it started are ended | timed out waiting for the console in the insert state, in its major mode comint-mode; the screen when the wait ended:  | pass |

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not make is written `none`,
with its reason in a clause.
