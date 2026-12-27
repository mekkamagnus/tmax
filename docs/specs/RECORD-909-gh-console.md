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
| F-1 | 1 | C-10 | MAJOR | **F-1 — C-10 — MAJOR — `test/unit/gh-console-909.test.ts:667`.** C-10 says a folder that is not there is refused, with nothing started and no buffer made; the row of the refusals (667-682) gives a number in place of the folder and stops, and no row of the two files gives a path that is not there, so M27 names a row that does not exist; the code is right (src/editor/api/comint-ops.ts:372-381 refuses before `createBuffer` at :385). | fixed after round 1 |
| F-2 | 1 | none (census) | MINOR | **F-2 — none (census) — MINOR — `docs/specs/SPEC-909-gh-console.md:127`.** the line says "5 files on main, 7 after the piece" and names `rg -ln comint test`; that search answers 12 files on `f3f3c5e84` and 15 on the head (`test/fixtures/help-429/callables-of-main.json`, `debugger-sites`, `editor-api-registry`, `help-text-424`, `manual-mode-keys-470`, `variable-page-425`, `tlisp-repl-393` and the two of the piece besides the five listed). | fixed after round 1 |
| F-3 | 1 | none (record) | MINOR | **F-3 — none (record) — MINOR — `docs/specs/RECORD-909-gh-console.md:47`.** M-20 names `round-1-typecheck-src.log` and `round-1-typecheck-test.log`; the files under `GRADE/909/logs/` are `round-1-typecheck-typecheck:src.log` and `round-1-typecheck-typecheck:test.log`; every other log the record names is under its name. | fixed after round 1 |
| F-4 | 1 | C-12 | MINOR | **F-4 — C-12 — MINOR — `docs/tmax/tlisp.texinfo:7865`.** 7865-7867 "The commands of the core do not open a console: `gh` opens one over `gh`" says two things, since `gh` is a command of the core (it means `run-node` and `run-python`); 7868-7871 leaves out a program that is not a string, which the code refuses (src/editor/api/comint-ops.ts:350-351, the row at gh-console-909.test.ts:674, M30); docs/tmax/tmax.texinfo:1990 "C-c C-c ends the command that runs" says nothing of the limit measured in M-19 (a command a shell started with an ampersand ignores the interrupt and what it started stays in the background; `comint-signal` with `SIGTERM` reaches the group). | fixed after round 1 |
| F-5 | 1 | C-8 | MINOR | **F-5 — C-8 — MINOR — `test/unit/gh-console-909.test.ts:439`.** the rows at 439 and 445 are titled "in a buffer of a file" and run in the buffer `test` of the fixture, which has no file (the row at 311 reads `(buffer-filename)` as nil) and whose major mode is not set; no row of the piece guards a buffer that is in another major mode. | fixed after round 1 |
| F-6 | 1 | C-9 | MINOR | **F-6 — C-9 — MINOR — `src/editor/api/comint-ops.ts:165`.** `if (open())` at :165 and at :169 has no mutant among M1 to M46 and no row: the rows that close a console use the word `tree`, which writes nothing more, and no row reads a line of the buffer after `comint-kill`. | fixed after round 1 |
| F-7 | 2 | C-12 | MINOR | **F-7 — C-12 — MINOR — `docs/tmax/tmax.texinfo:1990-1993`.** the sentence says `C-c C-c` ends the command that runs and only what it left in the background stays; the measure it stands on (M-19) says other: on `tree` nothing was ended and no line of exit came. Said the same way in the spec (two lines) and in a comment of the row of the group. | fixed after round 2 |
| F-8 | 2 | none (the code) | MINOR | **F-8 — none (the code) — MINOR — `src/editor/api/comint-ops.ts:145-153`.** a spawn in a folder that is not there throws inside the callback of the queue and nothing catches it: the promise of the queue is refused, every line after is skipped without a word, and the console takes no line again. Reached by a console opened from a file of a folder removed later. | fixed after round 2 |
| F-9 | 2 | none (census) | MINOR | **F-9 — none (census) — MINOR — `docs/specs/SPEC-909-gh-console.md:123`.** the search of the doors names four sites, not three: the fourth is the rename (`Editor.renameBuffer`), which is no door, and the line does not say so. | fixed after round 2 |
| F-10 | 2 | none (record) | MINOR | **F-10 — none (record) — MINOR — `docs/specs/RECORD-909-gh-console.md`, M-21.** "05:59:51 to 06:35:16" leaves out the run again alone that the row names (it began at 06:35:37 and ran 1201.9 s). And `fixed-lines-393` is not green on the head of the round: it must pass at a load below 50 before the Evidence. | the line fixed after round 2; the file runs again before the Evidence (C-15) |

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
| M-21 | the runs of round 2 on the head `2ac3231ca`, 05:59:51 to 06:35:16 | The rows: 43 and 5 pass. `round-2-readers-a.log`: 19 files of 19 exit 0. `round-2-readers-b.log`: 17 of 19: `buffer-default-directory` has its row of main red (M-20), and `fixed-lines-393` was ended BY ITS BOUND of ten minutes (601 s, no row counted) under a load of 115 to 143, the chain of another tab holding the lock; run again alone under a bound of twenty minutes it was ended by that bound too, at a load of 236 (`round-2-fixed-lines-393-again.log`). No file of code changed since round 1, where the same file passed in 347 s (`round-1-readers-b.log`): a time under a load is no verdict (docs/learnings.md); the file runs again at a load below 50 before the Evidence. The three typechecks: exit 0 (`round-2-typecheck-src.log`, `-test.log`, `-whole.log`). | `round-2-rows.log`, `round-2-readers-a.log`, `round-2-readers-b.log`, `round-2-fixed-lines-393-again.log` |

Correction (round 2, finding 4): M-21 gives the hours of its three logs (05:59:51 to 06:35:16); the run again alone that it names began at 06:35:37 and ran 1201.9 s (`round-2-fixed-lines-393-again.log`).

Correction: M-13 says "the head that lands"; it measured the first head on which every row was green (the tree before
its commit), not the head that lands. The rows of the head before round 1 are M-16.

An incident of the tab at 05:24 (said the same hour): the wrapper shell of the runs of round 1 was ended by its pid
by a `kill` typed for a WAITER. Two processes carried the words `DONE-ROUND1-RUNS` on their command line with one start
(05:02:49: the wrapper of the runs); the start time was read and compared with nothing. The command under the wrapper
went on and ended whole: the batch of nineteen files printed its line `END RED: 18 of 19` at 05:24:03 and the three
typechecks theirs at 05:24:12, 05:24:34 and 05:25:15; nothing was cut, and no run was made again. Since: a waiter is
ended by the pid the tab read when it STARTED the waiter, never by a pid found by the words of a command line.

Correction (round 1, finding 3): M-20 names `round-1-typecheck-src.log`, `round-1-typecheck-test.log` and `round-1-typecheck-typecheck.log`; the files are `round-1-typecheck-typecheck:src.log`, `round-1-typecheck-typecheck:test.log` and `round-1-typecheck-typecheck.log`.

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
seven files of code of the piece as main holds them at the base `05664b52d` (`p909-red-on-main-9-both.log`, head `ddebbdcc4`: `src/tlisp/core/commands/comint.tlisp`,
`src/tlisp/core/bindings/normal.tlisp`, `src/editor/api/comint-ops.ts`, `src/editor/tlisp-api.ts`, `src/editor/editor.ts`,
`src/editor/runtime/editor-api-context.ts` read
from the commit by `git show`, and `src/tlisp/core/commands/gh.tlisp`, new in the piece, removed; by `GRADE/909/red-on-main.sh`), and the same two files on the head (`round-end2-rows.log`).

49 rows: 45 red on main and green on the head; 4 green on main by design (the rows that guard what must not change: 1 of C-1 and 3 of C-8); 0 not green on the head.

| Row | What it received on main | On the head |
|---|---|---|
| `gh-console-909.test.ts` — C-1: the gh the console runs is the stand-in: its log holds the call with the words of the line and nothing else (the hook proved the door before this row) | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-1: M-x gh opens one buffer *gh* in the major mode comint-mode, in the insert state, its cursor on the input line, and it is a buffer of comint | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-1: no key is bound to gh: no binding of the table of the keys names it, no key of the keymap of comint, and no module of the core binds a key to it (a row that guards what must not change) | green by design (a row that guards what must not change) | pass |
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
| `gh-console-909.test.ts` — C-7: the history is kept for the session only: after lines were sent and recalled, the private HOME and the folder of the editor hold no file they did not hold, and no file of a history is born under the temp folder | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-8: in a buffer with no file Enter in the insert state is a newline, as before | green by design (a row that guards what must not change) | pass |
| `gh-console-909.test.ts` — C-8: in a buffer with no file M-p and M-n are bound to nothing, as before | green by design (a row that guards what must not change) | pass |
| `gh-console-909.test.ts` — C-8: in a buffer opened from a file, in the major mode of its file, Enter in the insert state is a newline and M-p and M-n are bound to nothing, as before | green by design (a row that guards what must not change) | pass |
| `gh-console-909.test.ts` — C-9: the console closed with buffer-kill while a command runs: the command and the process it started are ended, and comint-list no longer names the console | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: the console closed while a command runs: the lines that waited are not run | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: the console's buffer removed by a state set from outside (the door of the command kill-buffer of the protocol): the command is ended too | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a workspace that does not hold the console is applied: the command is ended too, and the next M-x gh opens a new console | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: C-c C-c in the insert state ends the command that runs with its line [exit 130]; the console stays and takes the next line | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: C-c C-c in the normal state ends the command that runs too | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a command that asks a question reads nothing of the editor: it gets no answer and ends at once | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a line given while a command runs waits for it: the commands run one after the other, in the order of their lines | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: the folder of the console is gone while it is open: a line then says what the system said with [exit 127], the console stays, and a line answers again when the folder is back | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: gh is not on the PATH: what the system said lands in the buffer with [exit 127], and the console stays | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a line and an exit that come after comint-kill land nowhere: the buffer, which stays, gains no line and no line of exit | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: the same, and a second M-x gh before the end: the new console holds its input line alone | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-5: a last text with no end of line is a line of its own under the lines before it, and the line of exit follows it | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-10: a console opened again under the name of one whose command runs ends that command and the process it started, and a line then answers once | T-Lisp failed: (comint-console "/var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-iujH8p/c909-home-kLZN5S/bin/gh" (list) "*c909-x*" "/var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-iujH8p/c909-repo-bSaVA7"): EvalError/UndefinedSymbol: | pass |
| `gh-console-909.test.ts` — C-9: comint-kill ends the command that runs, the lines that waited, and forgets the console; Enter in its buffer then sends nothing | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-7: a console whose buffer was renamed is not the console that is open: the next M-x gh ends its command, forgets it, and opens a new console | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a signal given with comint-signal reaches the command that runs AND the process it started (its group) | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a state set from outside that KEEPS the console ends nothing: the command that runs goes on | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-9: a workspace that HOLDS the console is applied: the command that runs goes on, and the console is still the one open | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-909.test.ts` — C-10: the primitive comint-console takes a program, a list of strings, a buffer and a folder: a wrong count, a wrong type or a folder that is not there is refused, and nothing is started and no buffer is made | expect(received).toBe(expected)  | pass |
| `gh-console-909.test.ts` — C-10: a console of another program: each line runs it with the words of the line AFTER the arguments it was given, in the folder it was given, in a buffer of comint | T-Lisp failed: (comint-console "/var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-iujH8p/c909-home-Mhf4YA/bin/gh" (list "zzz") "*c909-first*" "/var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/mb-iujH8p/c909-repo-ywaW5C"): EvalError/Undefi | pass |
| `gh-console-909.test.ts` — C-10: comint-process-status of a console is running, with no command and with one; comint-buffer-p names it while it is open | T-Lisp failed: (funcall "gh"): EvalError/RuntimeError: Undefined function: gh  | pass |
| `gh-console-client-909.test.ts` — C-2: through the real client: M-x gh, a line, Enter: the output of gh is on the screen under the line, and the cursor of the terminal is on the next input line | timed out waiting for the console in the insert state, in its major mode comint-mode; the screen when the wait ended:  | pass |
| `gh-console-client-909.test.ts` — C-3: through the real client: the command runs in the folder of the file that was shown when M-x gh ran | timed out waiting for the console open from the buffer of the file; the screen when the wait ended:  | pass |
| `gh-console-client-909.test.ts` — C-4: through the real client: a line that fails shows its message and [exit 1] on the screen under the line | timed out waiting for the console in the insert state, in its major mode comint-mode; the screen when the wait ended:  | pass |
| `gh-console-client-909.test.ts` — C-7: through the real client: M-p puts the line before on the input line of the screen, and Enter sends it again | timed out waiting for the console in the insert state, in its major mode comint-mode; the screen when the wait ended:  | pass |
| `gh-console-client-909.test.ts` — C-9: through the real client: the console closed by the command kill-buffer of the protocol while a command runs: the command and the process it started are ended | timed out waiting for the console in the insert state, in its major mode comint-mode; the screen when the wait ended:  | pass |

## Round 1 — 2026-12-27 (the verdict at 05:33:52, the coach at 05:37:14)

- **Head:** `ee19c0f1c`, `docs(specs): RECORD-909 — the measures of the runs of round 1 (M-20), and an incident of the tab`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1: MET; C-2: MET; C-3: MET; C-4: MET; C-5: MET; C-6: MET; C-7: MET; C-8: MET; C-9: MET; C-10: NOT MET — finding 1; C-11: MET; C-12: MET; C-13: MET (record); C-14: MET; C-15: (record); C-16: MET; GRADE: 8/10. Its whole answer is `GRADE/909/round-1/grade.md`.
- **Coach:** 6 lines by finding and 4 by member; its whole answer is `GRADE/909/round-1/COACH.md`. The lines, as the coach wrote them:
  - `F-1 \| C-10 \| MAJOR \| test/unit/gh-console-909.test.ts:667 \| CLASS: a clause of a criterion with no row in the file the criterion names \| STATE: open: C-10 says a folder that is not there is refused, with nothing started and no buffer made; the row of the refusals (667-682) gives a number in place of the folder and stops, and no row of the two files gives a path that is not there, so M27 names a row that does not exist; the code is right (src/editor/api/comint-ops.ts:372-381 refuses before `createBuffer` at :385) \| DOOR: the check `isFolder` of `comint-console`, src/editor/api/comint-ops.ts:372-381 \| ROW: in the row of the refusals: `(comint-console "gh" (list) "*gh*" "<repo>/no-such-folder")` answers `comint-console requires a folder for argument at position 4: … is not a folder`, and `(buffer-list)`, `(comint-list)` and `calls()` are as before; it joins the red of that row on main in the table of C-13`
  - `F-2 \| none (census) \| MINOR \| docs/specs/SPEC-909-gh-console.md:127 \| CLASS: a count of the census that the search it names does not give \| STATE: open: the line says "5 files on main, 7 after the piece" and names `rg -ln comint test`; that search answers 12 files on `f3f3c5e84` and 15 on the head (`test/fixtures/help-429/callables-of-main.json`, `debugger-sites`, `editor-api-registry`, `help-text-424`, `manual-mode-keys-470`, `variable-page-425`, `tlisp-repl-393` and the two of the piece besides the five listed) \| DOOR: that line of the census \| ROW: the command it names, run on `f3f3c5e84` (`git grep -l comint f3f3c5e84 -- test`) and on the head, read beside the count: 12 and 15, or a search that gives the five and the seven, named in its place`
  - `F-3 \| none (record) \| MINOR \| docs/specs/RECORD-909-gh-console.md:47 \| CLASS: a measure that names a log by a name that is not the name of its file \| STATE: open: M-20 names `round-1-typecheck-src.log` and `round-1-typecheck-test.log`; the files under `GRADE/909/logs/` are `round-1-typecheck-typecheck:src.log` and `round-1-typecheck-typecheck:test.log`; every other log the record names is under its name \| DOOR: the Evidence cell of M-20 \| ROW: none of code: each of the three names of that cell is read in `ls GRADE/909/logs` beside it (it does not hold the grade below the bar)`
  - `F-4 \| C-12 \| MINOR \| docs/tmax/tlisp.texinfo:7865 \| CLASS: the reference and the manual say other or less than the code does \| STATE: open: 7865-7867 "The commands of the core do not open a console: `gh` opens one over `gh`" says two things, since `gh` is a command of the core (it means `run-node` and `run-python`); 7868-7871 leaves out a program that is not a string, which the code refuses (src/editor/api/comint-ops.ts:350-351, the row at gh-console-909.test.ts:674, M30); docs/tmax/tmax.texinfo:1990 "C-c C-c ends the command that runs" says nothing of the limit measured in M-19 (a command a shell started with an ampersand ignores the interrupt and what it started stays in the background; `comint-signal` with `SIGTERM` reaches the group) \| DOOR: the entry `comint-console` of the reference (the sentence of the commands of the core and the paragraph of the errors) and the sentence on `C-c C-c` in the section of the console, docs/tmax/tmax.texinfo:1990 \| ROW: `test/unit/tlisp-reference-469.test.ts`, with the example of the entry gaining `(comint-console 5 (list) "*console*" (process-cwd))  ; => error "comint-console requires a string for argument at position 1"`; `test/unit/manual-keys-470.test.ts` for the manual: green before and after (a row of paper: no red on main)`
  - `F-5 \| C-8 \| MINOR \| test/unit/gh-console-909.test.ts:439 \| CLASS: a row whose title claims a setup its body does not make \| STATE: open: the rows at 439 and 445 are titled "in a buffer of a file" and run in the buffer `test` of the fixture, which has no file (the row at 311 reads `(buffer-filename)` as nil) and whose major mode is not set; no row of the piece guards a buffer that is in another major mode \| DOOR: the block `// ── C-8` of the file (the piece binds no key and changes no keymap: the guard is the row alone) \| ROW: the two rows renamed for the buffer they run in ("in a buffer with no file"), and one row more: `find-file-open` of `notes.txt` of the private repo (proved by `(buffer-filename)`), in the major mode its file gives it, where `Enter` in the `insert` state inserts a newline and `M-p` and `M-n` answer what they answer on main (`key-binding-resolve` of the two, beside the pressing of the keys): a row of guard, green by design on main, named in C-13 with the other two`
  - `F-6 \| C-9 \| MINOR \| src/editor/api/comint-ops.ts:165 \| CLASS: a guard of the piece with no mutant and no row \| STATE: open: `if (open())` at :165 and at :169 has no mutant among M1 to M46 and no row: the rows that close a console use the word `tree`, which writes nothing more, and no row reads a line of the buffer after `comint-kill` \| DOOR: `runLine`, its two `open()` (src/editor/api/comint-ops.ts:165 and :169) \| ROW: a word of the stand-in that writes a line after a delay (`printf 'first\n'; sleep 1; printf 'late\n'; exit 3`); `comint-kill` on `*gh*` after `first` and before the delay ends: the buffer, which stays, gains no `late` and no `[exit 3]`, and `(comint-list)` is `()`; the same with a second `M-x gh` before the end: the new console holds `[""]` alone; red on main (no `comint-console`)`
  - `MEMBER-1 \| C-1 \| MINOR \| test/unit/gh-console-909.test.ts:236 \| CLASS: a clause of a criterion with no row in the file the criterion names \| STATE: open: "no key is bound to it" (C-1, its evidence "the census") is read by no row of the two files (neither `key-binding-resolve` nor a table of the keys is asked there); a `(key-bind "g" "(gh)" "normal")` added to the module would stay alive \| DOOR: the module `editor/commands/gh`, src/tlisp/core/commands/gh.tlisp:1-43 (it exports `gh` and binds no key) \| ROW: a row of C-1 in gh-console-909.test.ts: no binding of the tables of the keys (`key-table-other-modes` asked for each major mode) and of the keymaps (`keymap-all-keys`) names `(gh)`: a row of guard, green by design on main, named in C-13`
  - `MEMBER-2 \| C-5 \| MINOR \| src/editor/api/comint-ops.ts:62 \| CLASS: a guard of the piece with no mutant and no row \| STATE: open: `if (buf) onLine(buf)` of `readLines` (a last text without an end of line), which the piece took out of `readStream` and now gives to the console too, has no mutant among M1 to M46; the stand-in ends every line it writes, so no row of the piece reaches it \| DOOR: `readLines`, src/editor/api/comint-ops.ts:62 \| ROW: a word of the stand-in that writes a text with no end of line (`printf 'line\n'; printf 'tail'; exit 3`): the buffer holds `["<the word>", "line", "tail", "[exit 3]", ""]`, with `tail` a line of its own under the line of exit's predecessor; red on main`
  - `MEMBER-3 \| C-10 \| MINOR \| src/editor/api/comint-ops.ts:127 \| CLASS: a guard of the piece with no mutant and no row \| STATE: open: `this.kill(bufferName)` at the head of `openConsole` (the reference says "a console or a program of the same buffer name is ended first", docs/tmax/tlisp.texinfo:7858) has no mutant among M1 to M46 and no row: the row of the renamed console (gh-console-909.test.ts:601) ends the old console in `gh-forget-gone` before the primitive is called \| DOOR: `openConsole`, src/editor/api/comint-ops.ts:127 \| ROW: a console `*c909-x*` on the word `tree`, its two pids read; `(comint-console "<the stand-in>" (list) "*c909-x*" "<repo>")` again: both pids are dead after it, `(comint-list)` is `("*c909-x*")` alone, and a line sent then answers once; red on main`
  - `MEMBER-4 \| C-7 \| MINOR \| test/unit/gh-console-909.test.ts:427 \| CLASS: a row whose title claims more than its body reads \| STATE: open: the row is titled "the history is kept for the session only: … no file it did not hold before" and reads the private HOME alone (435); a history written under the folder of the editor or under the temp folder of the run would not be seen, and the row runs with the autosave off \| DOOR: the block `// ── C-7` of the file (the history is the manager's: src/editor/api/comint-ops.ts, `history: []` of the instance) \| ROW: the same row reads the files under `process.cwd()` and under `tmpdir()` before and after the lines are sent and recalled, beside those of the HOME: a row of guard, green by design on main, named in C-13`
- **Classes:** the classes of the findings not met.
  1. A clause of a criterion with no row in the (F-1, MEMBER-1).
  2. A count of the census that the search it names does not give (F-2).
  3. A measure that names a log by a name that is not the name of its file (F-3).
  4. The reference and the manual say other or less than the code does (F-4).
  5. A row whose title claims a setup its body does not make, or more than its body reads (F-5, MEMBER-4).
  6. A guard of the piece with no mutant and no row (F-6, MEMBER-2, MEMBER-3).
  The coach added 4 members (MEMBER-1 to MEMBER-4); each was fixed with its class.
- **Fix:** by class.
  1. The rows (`a671424fe`): the row of the refusals gives a folder that is not there and a file where a folder is asked
     (F-1); a row of guard reads that no binding names `gh` (MEMBER-1).
  2. The census (`a246b783b`): the line gives what its search answers, run on the base and on the head: 12 and 15.
  3. The log names: a line of correction under the table of the measures (the commit of this section).
  4. The reference and the manual (`233f1bc04`): the commands named, the errors complete, the limit of `C-c C-c` said.
  5. The titles and the body of the rows (`a671424fe`): the two guards of C-8 say the buffer they run in, one guard more
     runs in a buffer opened from a file, and the history is read under the folder of the editor and the temp folder.
  6. The guards (`a671424fe` and the generator of the mutants): three rows for the two `open()` of a line, for a last text
     with no end of line and for a console opened again under its name; the mutants M47 to M50 are on the list.
  The criteria C-1, C-5, C-8, C-9, C-10 and C-13 say what these rows measure (`a246b783b`).
- **Tokens (bytes / 4):** prompt 16235, spec 5047, verdict 979, coach 2089.

## Round 2 — 2026-12-27 (the verdict at 07:00:39)

- **Head:** `64eaa43fc`, `docs(specs): RECORD-909 — M-21: what the runs of round 2 showed, and one reader ended by its bound under a load`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1: MET; C-2: MET; C-3: MET; C-4: MET; C-5: MET; C-6: MET; C-7: MET; C-8: MET; C-9: MET; C-10: MET; C-11: MET; C-12: MET — finding 1 (MINOR); C-13: MET (record) — 48 rows in the table and in the logs: 44 red on main, 4 green by design, all green on the head; C-14: MET — the three logs hold their command and no error; C-15: (record); C-16: MET; GRADE: 9/10. Its whole answer is `GRADE/909/round-2/grade.md`.
- **Coach:** none (the loop stops at its first 9, and a round without a coach runs none). Its whole answer is `GRADE/909/round-2/grade.md`.
- **The rows carried** (the grader): F-1: closed (the row of the refusals gives `no-such-folder` and a file where a folder is asked; M27 names it). F-2: closed (12 and 15; the search gives the same two numbers on the base and on the head). F-3: closed (the line of correction is under the table; the three logs of M-21 are under the names it writes). F-4: NOT closed in its third point — finding 1. The two points of the reference are closed. F-5: closed (the two guards say the buffer they run in; one guard more runs in a buffer opened from a file). F-6: closed (two rows; M47 and M48).
- **Classes:** the classes of the four findings, all MINOR.
  1. A text that says other than the measure it stands on (F-7: the manual, the spec and a comment of a row against M-19).
  2. A throw of the process layer that nothing catches (F-8: the queue of a console refused, and the console silent).
  3. A census whose search gives more than its count and does not say what the more is (F-9).
  4. An interval of a measure that leaves out a run it names (F-10).
- **Fix:** by class, AFTER the 9: no round followed (the loop stops at its first 9, and what the round named is MINOR);
  the runs of the end (the walk, the chain) are made on the head that holds these fixes.
  1. The texts (`978d81848`, and `2209cdc5a` for the comment of the row): the manual says that a command a shell
     left in the background ignores `C-c C-c` with what it started: nothing is ended and no line of exit follows; the
     spec says what M-19 measured.
  2. The throw (`f8dbf36ab`, the row `2209cdc5a`): the throw of Bun is caught; what is wrong is said under the line with
     the code of 127 (the folder is read first: Bun's words name the program where the folder is gone), and the console
     goes on. The row was SEEN RED on the head of the round before the fix (`p909-r2-row-red.log`: the row threw ENOENT)
     and green after (`p909-r2-row-green.log`). The mutants M51 and M52 are on the list (52).
  3. The census (`978d81848`): the line says four sites, three doors, the rename apart.
  4. The interval: a line of correction under the table of the measures (the commit of this section).
- **Still open from the round:** `fixed-lines-393` is not green on the head of this round (ended by its bound under a
  load of 115 to 236: M-21). It passes at a load below 50 before the Evidence (C-15), or the Evidence says it did not.
- **Tokens (bytes / 4):** prompt 20845, spec 5241, verdict 1005, coach 0.

file the criterion names

## The walk of the mutants (w1)

The list is `GRADE/909/mutations.ts` (52 mutants), written by `make-mutations.ts` from the files as they stand: a
mutant is named by an ANCHOR that stands once in its file and the step to the line changed; the walker finds the block
from the one to the other and changes one line of it. The generator parses every file of T-Lisp by the real parser WITH
its mutant, and (since w1) every file of TypeScript by the transpiler of Bun; `mutations-shape.ts` proves that every
mutant stands once in its file and changes one line. The runner (`walk-one.sh`) saves the file under a name of the
mutant BEFORE it applies it, refuses a tree with a tracked change, runs the rows of the mutant alone through
`scripts/run-bounded.ts` with a private trio, puts the saved file back and proves it at HEAD. The walk is a heavy run
(rules/machine.md): it went under the lock (`under-lock-w1.sh`, proven whole with its heavy step replaced by nothing
at 05:28). The reader of a walk (`read-walk.ts`) tells a kill from a stand and both from a fault: a KILL is a red row
in a run that ended whole; a run that ended by its bound is a fault of the run, a file that did not load is a fault of
the mutant.

the walk of #909 at dc7080f3d, 07:55:01; mutants: M1 M2 M3 M4 M5 M6 M7 M8 M9 M10 M11 M12 M13 M14 M15 M16 M17 M18 M19 M20 M21 M22 M23 M24 M25 M26 M27 M28 M29 M30 M31 M32 M33 M34 M35 M36 M37 M47 M48 M49 M50 M51 M52 M38 M39 M40 M41 M42 M43 M44 M45 M46


SUMMARY: 52 mutants; killed by rows 48; stood 1; fault of a mutant 1; fault of a run 2; no log 0 (`walk-w1.read.txt`, `walk-w1.log`, `logs/walk-M*-w1.log`: 52 logs)

- **48 killed by rows**, each a red row in a run that ended whole (`Ran 44 tests across 1 file`).
- **M19 STOOD, and it is an EQUIVALENT mutant by measure**: the line `stdin: "ignore"` dropped leaves the command with
  the pipe Bun gives by default, and on Bun 1.4.5 that pipe ends at once: the row of a command that asks a question
  (C-9) passed under the mutant (44 pass). The line stays: it says what the command is given, and it does not depend
  on what Bun does with a pipe nobody writes to.
  M19 src/editor/api/comint-ops.ts: STOOD (Ran 44 tests across 1 file. [76.53s]; 44 pass, 0 fail)
- **M28 and M35: a fault of the RUN, not a proof**: under each, the witness of the stand-in failed in the hook of every
  row (39 rows red by what each received), and 44 rows at fifteen seconds passed the bound of ten minutes: the runner
  ended the run. They are walked again under a bound of twenty minutes (w2).
  M28 src/editor/api/comint-ops.ts: FAULT OF THE RUN (ended by its bound) (; -1 pass, 39 fail)
  M35 src/editor/api/comint-ops.ts: FAULT OF THE RUN (ended by its bound) (; -1 pass, 39 fail)
- **M36: a fault of the MUTANT**: its line did not parse (`args.slice(0, 0)` without its key: `Expected "}" but found
  "."`), the file of rows loaded not, and its red proved nothing. Corrected (`args: args.slice(0, 0)`), and the
  generator parses TypeScript since. Walked again (w2).
  M36 src/editor/api/comint-ops.ts: FAULT OF THE MUTANT (not loaded) (Ran 1 test across 1 file. [105.00ms]; 0 pass, 0 fail)

The walks again (w2 and w3), each mutant whose run of w1 was no proof:

| Walk | Head | When | The mutants | Result | Log (`GRADE/909/`) |
|---|---|---|---|---|---|
| w2 | `f3f0d917c` | 11:16:50 to 11:28:07 on 2026-12-27, under the lock | M28 alone: the call gave three ids as three arguments where the walker takes them as one, and the guard of the take stopped it before the chain | M28 killed by rows (Ran 44 tests across 1 file. [677.04s]; 0 pass, 44 fail) | `walk-w2.log`, `logs/walk-M28-w2.log` |
| w3 | `f3f0d917c` | 11:30:55 to 11:43:54 on 2026-12-27, under the lock | M35 and M36 (one argument) | M35 killed by rows (Ran 44 tests across 1 file. [677.02s]; 0 pass, 44 fail); M36 killed by rows (Ran 44 tests across 1 file. [100.93s]; 43 pass, 1 fail) | `walk-w3.log`, `logs/walk-M35-w3.log`, `logs/walk-M36-w3.log` |

So, of the 52 mutants: **51 killed by rows**, each in a run that ended whole (48 in w1, M28 in w2, M35 and M36 in w3), and **M19 is an equivalent mutant by measure** (it stood in w1). No file of code of the piece changed after w1: the diff of each of the seven files of code of the piece against the main under it, the places apart, is ONE text at the three bases (`f3f3c5e84`, `9ef7ce59f`, `05664b52d`; the maker of the Evidence compares them and refuses any other). No mutant names the file of the real client (the one file of rows that changed after the walks): every mutant's rows are the file of the editor, which did not change.

## The rebase on main `9ef7ce59f` (09:41 to 09:44 on 2026-12-27)

Main had moved by 41 commits from `f3f3c5e84` (the word completion, #931; the saved views of the datatable, #853). The
branch was rebased on `origin/main` `9ef7ce59f`; its twenty commits were renamed:

| Before | After | The subject begins |
|---|---|---|
| `975ac529a` | `c9a2e74d9` | docs(specs): SPEC-909 and RECORD-909 — the GitHub console ov |
| `3413a6aad` | `9d5de3a17` | feat(comint): a console of a program run by line, and the co |
| `e48eb6a42` | `60bbdc523` | test(comint): the rows of the GitHub console over gh, and th |
| `2b5b4e66c` | `7b37746e5` | docs(tmax): the GitHub console in the manual, and the entry  |
| `ab3cf0ae7` | `254046eba` | docs(specs): SPEC-909 — C-7 and C-9 say what the rows added  |
| `869c8dddd` | `b90dd3064` | test(comint): the rows the list of the mutants asks for (the |
| `c9d7926ff` | `1dc345886` | test(comint): two rows the list of the mutants asks for (bla |
| `6852d32e9` | `671500ddf` | docs(specs): RECORD-909 — the rows seen red on main (42 rows |
| `2fc226a53` | `c25e7afe0` | docs(specs): SPEC-909 — the census says the counts after the |
| `ee19c0f1c` | `1570ab027` | docs(specs): RECORD-909 — the measures of the runs of round  |
| `a671424fe` | `702f40310` | test(comint): the rows the fix of round 1 asks for, by class |
| `233f1bc04` | `5ec696b86` | docs(tmax): the entry of comint-console and the section of t |
| `a246b783b` | `92f24826a` | docs(specs): SPEC-909 — after round 1: six criteria say what |
| `2ac3231ca` | `ea463d6db` | docs(specs): RECORD-909 — round 1 (grade 8 at 05:33, glm-5.4 |
| `64eaa43fc` | `0b66a48e8` | docs(specs): RECORD-909 — M-21: what the runs of round 2 sho |
| `f8dbf36ab` | `097b71d01` | fix(comint): a command of a console that cannot be started i |
| `2209cdc5a` | `3e99f1d40` | test(comint): the row of the folder of a console that is gon |
| `978d81848` | `4153d7a35` | docs(tmax): the manual and the reference say what was measur |
| `2fd2cd982` | `c3c7a2024` | docs(specs): RECORD-909 — round 2 (grade 9 at 07:00, glm-5.4 |
| `dc7080f3d` | `9bdf7c19d` | docs(specs): RECORD-909 — the section of round 2 stands befo |

- The delta of main shares NO file of code with the piece: `src/tlisp/core/commands/execute-extended-command.tlisp`,
  `src/tlisp/core/commands/markdown/datatable.tlisp`, `src/tlisp/core/completion/at-point.tlisp`,
  `src/tlisp/stdlib.ts` (`comm -12` of the two lists of files: six files in both, none under `src/`). Six files were
  in both: the two manuals with their two built Info files, and the two readers that count the callables.
- The two readers were resolved FROM MAIN'S OWN TEXT (`GRADE/909/resolve-rebase-1.ts`: the file read by `git show
  origin/main:<file>`, the names of the piece added after those main holds) and proved afterwards: `git diff origin/main
  -- <file>` holds the hunks of the piece alone (the block of `OF_909`; `COMMANDS_OF_909` at the end of the line of the
  commands and `OF_909` at the end of the line of the callables; two numbers in the titles of S-3 and S-4; one number
  and its comment in `tlisp-repl-393`). Main's two readers said 310 commands and 1846 callables (the title of its S-3
  still said 1838); with the piece: 311 and 1849.
- The two built Info files were taken from main in the three commits that carry the manuals and built again from the
  merged sources (`make -B info`); at the head a build changes nothing.
- The content check over the commits of the rebase (`bun scripts/git-hooks/check-content.ts --from origin/main --to
  HEAD`): exit 0 (`git rebase --continue` runs no hook).
- The kit reads the new base: `GRADE/909/lib.ts` (`MAIN`), `red-on-main.ts`; the table of the rows seen red is made
  again at `9ef7ce59f` for the rows as they land.
- The table of the rows seen red was made AGAIN at `9ef7ce59f` for the rows as they land (`p909-red-on-main-8`, head `9bdf7c19d`: 49 rows, 45 red on main and green on the head, 4 green on main by design).
- The runs on the rebased head `9bdf7c19d` (`round-end1-*.log`, 09:45:07 to 10:27:33): the two files of the piece green (44 and 5 pass); `END GREEN: 19 of 19 files exit 0` in the first list of readers (`round-end1-readers-a.log`: the two that count the callables say 311 and 1849); `END RED: 13 of 19 files exit 0` in the second (`round-end1-readers-b.log`), under a load of 50 to 93 while another tab held the lock. Its six files are red each by a BOUND: `t1`, `t2` and `t3-major-modes` and one row of `completion-at-point-807` by the bound of five seconds; `comint-prompt-client-908` by its row of the prompt of M-x (the name never reached the prompt under the load); `fixed-lines-393` by the bound of ten minutes. None is called the piece's or main's before it runs ALONE: they are the first step of the take of the end (`GRADE/909/under-lock-end.sh`), and a file red alone on the branch runs on a disposable copy of main. The three typechecks: typecheck:src at exit 0 at 10:22:05; typecheck:test at exit 0 at 10:24:14; typecheck at exit 0 at 10:27:33.

## The second rebase, on main `05664b52d` (14:53 to 14:53 on 2026-12-27)

Between the second chain and the landing main had moved again, by 32 commits from `9ef7ce59f` (the landings of #869 and #912). The branch was rebased on `origin/main` `05664b52d`; its 23 commits were renamed:

| Before | After | The subject begins |
|---|---|---|
| `c9a2e74d9` | `c7c3ccdee` | docs(specs): SPEC-909 and RECORD-909 — the GitHub console ov |
| `9d5de3a17` | `d8830a7ea` | feat(comint): a console of a program run by line, and the co |
| `60bbdc523` | `4ca1967d3` | test(comint): the rows of the GitHub console over gh, and th |
| `7b37746e5` | `67efd0cd0` | docs(tmax): the GitHub console in the manual, and the entry  |
| `254046eba` | `0973838cf` | docs(specs): SPEC-909 — C-7 and C-9 say what the rows added  |
| `b90dd3064` | `3af8e5216` | test(comint): the rows the list of the mutants asks for (the |
| `1dc345886` | `25e565371` | test(comint): two rows the list of the mutants asks for (bla |
| `671500ddf` | `f4416998e` | docs(specs): RECORD-909 — the rows seen red on main (42 rows |
| `c25e7afe0` | `dadcb6b35` | docs(specs): SPEC-909 — the census says the counts after the |
| `1570ab027` | `1cfc76d92` | docs(specs): RECORD-909 — the measures of the runs of round  |
| `702f40310` | `d4d502879` | test(comint): the rows the fix of round 1 asks for, by class |
| `5ec696b86` | `04b57c082` | docs(tmax): the entry of comint-console and the section of t |
| `92f24826a` | `0179b3bd4` | docs(specs): SPEC-909 — after round 1: six criteria say what |
| `ea463d6db` | `6ab84bd67` | docs(specs): RECORD-909 — round 1 (grade 8 at 05:33, glm-5.4 |
| `0b66a48e8` | `fed4ae86e` | docs(specs): RECORD-909 — M-21: what the runs of round 2 sho |
| `097b71d01` | `d20fe1882` | fix(comint): a command of a console that cannot be started i |
| `3e99f1d40` | `45c0a03d9` | test(comint): the row of the folder of a console that is gon |
| `4153d7a35` | `e9a885d3f` | docs(tmax): the manual and the reference say what was measur |
| `c3c7a2024` | `c019a66cf` | docs(specs): RECORD-909 — round 2 (grade 9 at 07:00, glm-5.4 |
| `9bdf7c19d` | `0161e472d` | docs(specs): RECORD-909 — the section of round 2 stands befo |
| `9fc2876de` | `cd1d8cc66` | docs(specs): SPEC-909 — after the rebase on main 9ef7ce59f:  |
| `f3f0d917c` | `31e964ce5` | docs(specs): RECORD-909 — the walk w1 (52 mutants: 48 killed |
| `10db34a07` | `ddebbdcc4` | test(comint): the row of the folder through the real client  |

- **The delta of main shares a file of CODE with the piece:** `src/editor/editor.ts` (and `docs/tmax/tmax.info`, `docs/tmax/tmax.texinfo` outside `src/`). So the lighter set was NOT the tab's to take (the order of the tab: only when the delta shares no file of code), and the whole chain ran a third time on the head that lands. The tab did not post `WAITING FOR THE LEAD`: the whole rule needed no leave.
- `src/editor/editor.ts` merged with no conflict: the delta of main touches an import and a function of the view (lines 83 and 2944 on `9ef7ce59f`), the piece seven other places. The hunks of the piece in that file are the SAME line for line at the two bases (compared by this maker).
- The two built Info files were taken from main in the three commits that carry the manuals and built again from the merged sources; the content check over the commits of the rebase: exit 0 (`git rebase --continue` runs no hook).
- The census of the spec is counted again at `05664b52d`: 310 commands and 1846 callables on main, 311 and 1849 with the piece; 506 names in the inventory of the API, 507 with the piece.


## The chains of the end (11:43:54 on 2026-12-27 to 16:51:06)

3 chains under the lock of the machine (`GRADE/909/heavy-chain-in-lock.sh`, inside the takes of the end: the full unit suite once, the sweep once, the three typechecks, the compare by name with the baseline of main `f87d1ea52`, the nearest head of main below the piece that has one), each on the head of its hour; the logs are under `GRADE/909/landing/` (not committed). After the first chain one row of the piece was red in the suite BY THE LENGTH OF ITS FOLDER (a row of the real client that waited for a whole path on the screen): fixed, and the chain ran again. After the second chain MAIN MOVED a second time (the landings of #869 and #912: their delta touches `src/editor/editor.ts`, a file of code of the piece): the branch was rebased on `05664b52d`, and the chain ran a third time on the head that lands (the lighter set was not the tab's to take).

| Chain | Head | Under the lock | Suite | Sweep | Typechecks | Compare by name |
|---|---|---|---|---|---|---|
| c1 | `f3f0d917c` | 11:43:54 to 12:58:50 | 10,913 pass, 46 fail, 10 skip, 1 todo (10,970 tests across 536 files, 65 min) | 72 passed, 1 failed (498 s) | exit 0 (three) | 23 as on main, 23 new, 9 gone |
| c2 | `10db34a07` | 13:25:00 to 14:35:49 | 10,916 pass, 43 fail, 10 skip, 1 todo (10,970 tests across 536 files, 61 min) | 72 passed, 1 failed (504 s) | exit 0 (three) | 27 as on main, 16 new, 5 gone |
| c3 | `08735adf7` | 15:36:47 to 16:41:33 | 10,951 pass, 36 fail, 10 skip, 1 todo (10,998 tests across 538 files, 56 min) | 72 passed, 1 failed (476 s) | exit 0 (three) | 21 as on main, 15 new, 11 gone |

- **The sweep, each time:** playbooks/eval-47-tabs-viewport-misc.yaml — the failure known on main (#344: the records of #839 item 5, #900, #811 piece 5, #862, #905, #907 and #908 say so of their sweeps).
- **c1, read.** Of its 46 failures (in 24 files, 46 rows), ONE was a row of the piece: C-3: through the real client: the command runs in the folder of the file that was shown when M-x gh ran — red by the length of its folder (the screen cuts a path at its edge under the private folder of the wrapper; green alone where the folder is short). FIXED in `10db34a07`: the row reads the start of the folder as the screen holds it, and is green alone under a temp folder of 123 bytes (`logs/p909-client-long-tmp-1.log`) and of 58 bytes (`logs/p909-client-short-tmp-1.log`). The 24 files ran ALONE on the branch in the take (`logs/landing-c1-alone-*.log`): 17 green, 7 red; the red ran on a disposable copy of main `9ef7ce59` and are red there with the same counts: main's.
- **c2, read.** Of its 43 failures (in 21 files, 43 rows), none was a row of the piece. The 21 files ran ALONE on the branch in the take (`logs/landing-c2-alone-*.log`): 15 green, 6 red; the red ran on a disposable copy of main `9ef7ce59` and are red there with the same counts: main's.
- **c3, read (the head that lands).** 10,951 pass, 36 fail, 10 skip, 1 todo. **The rows of the piece: the wrapper gave bun 538 files (every file of test/unit one level deep save adw-* and the tabled one, counted at 08735adf7) and the line Ran of the suite names 538: the two files of the piece are among them; no line of the log names a row of the piece as (fail), (skip), (todo) or (only): its 49 rows stand in the two files, none red.** Of its failures (in 21 files, 36 rows), every file ran ALONE on the branch in the take (`logs/landing-c3-alone-*.log`): 15 green, 6 red (confirmation-mediate.test.ts, editor-fixture-isolation.test.ts, helpful-rich-help.test.ts, markdown-module-boundaries.test.ts, save-as-mode-detect.test.ts, test-core-bindings-split.test.ts); each ran on a disposable copy of main `05664b52` (`logs/landing-c3-alone-main.log`; the tool prints the head and the folder of the tree it ran in) and is red there with the same counts: main's.
  - the tree: a disposable copy of 05664b52, made by git archive at 2026-12-27T08:50:48.239Z
  - test/unit/confirmation-mediate.test.ts	exit 1	2 pass	8 fail	4005 ms
  - test/unit/editor-fixture-isolation.test.ts	exit 1	9 pass	1 fail	3536 ms
  - test/unit/helpful-rich-help.test.ts	exit 1	9 pass	1 fail	3918 ms
  - test/unit/markdown-module-boundaries.test.ts	exit 1	3 pass	2 fail	739 ms
  - test/unit/save-as-mode-detect.test.ts	exit 1	4 pass	1 fail	2145 ms
  - test/unit/test-core-bindings-split.test.ts	exit 1	4 pass	1 fail	2201 ms
- **The readers that a bound ended under a load** ran ALONE first under the lock (11:03:18 to 11:16:50, a load of 4 to 17): END GREEN: 8 of 8 files exit 0
  - test/unit/fixed-lines-393.test.ts	exit 0	39 pass	0 fail	300965 ms
  - test/unit/tlisp-reference-469.test.ts	exit 0	30 pass	0 fail	394838 ms
  - test/unit/buffer-default-directory.test.ts	exit 0	48 pass	0 fail	24543 ms
  - test/unit/comint-prompt-client-908.test.ts	exit 0	8 pass	0 fail	39759 ms
  - test/unit/t1-major-modes.test.ts	exit 0	7 pass	0 fail	4643 ms
  - test/unit/t2-major-modes.test.ts	exit 0	9 pass	0 fail	6263 ms
  - test/unit/t3-major-modes.test.ts	exit 0	8 pass	0 fail	6361 ms
  - test/unit/completion-at-point-807.test.ts	exit 0	46 pass	0 fail	34341 ms
- The head of the last chain is the head that lands (the maker refuses any other). The lighter set was not used: the whole chain ran on the head that lands.
## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not make is written `none`,
with its reason in a clause. The logs are under `GRADE/909/` (not committed); the section above tells each chain.

- **The rows SEEN red on main:** the section "The rows seen red on main" — 49 rows as they land (44 in the editor of the
  process, 5 through the real client): 45 red with the files of code of main `05664b52d` as the base of the branch holds
  them (`logs/p909-red-on-main-9-both.log`), 4 green by design (the guards: three of C-8, one of C-1); all
  49 green on the head (`logs/round-end2-rows.log`: 44 and 5 pass).
- **Full unit suite:** 3 times under the lock — c1 on `f3f0d917c`: 10,913 pass, 46 fail, 10 skip, 1 todo (10,970 tests across 536 files, 65 min); c2 on `10db34a07`: 10,916 pass, 43 fail, 10 skip, 1 todo (10,970 tests across 536 files, 61 min); c3 on `08735adf7`: 10,951 pass, 36 fail, 10 skip, 1 todo (10,998 tests across 538 files, 56 min); the last on the head that lands. **No row of the piece is red in c3:** the wrapper gave bun 538 files (every file of test/unit one level deep save adw-* and the tabled one, counted at 08735adf7) and the line Ran of the suite names 538: the two files of the piece are among them, and no line of its log names a row of the piece as `(fail)`, `(skip)`, `(todo)` or `(only)`. Compared by name with the baseline of main
  `f87d1ea52`: c1 23 as on main, 23 new, 9 gone; c2 27 as on main, 16 new, 5 gone; c3 21 as on main, 15 new, 11 gone. The baseline is older than the landings of #862, #839 item 7, #905, #907, #908, #931, #853, #869 and #912, so a name that is new is not thereby the piece's: every file with a failure ran ALONE on the branch, and every file red alone on the branch ran on a disposable copy of main `05664b52` (red there as well, with the same counts: main's).
- **Sweep:** 3 times, once by chain — c1 72 passed, 1 failed (498 s); c2 72 passed, 1 failed (504 s); c3 72 passed, 1 failed (476 s). The failure each time is `playbooks/eval-47-tabs-viewport-misc.yaml`, the one known on main (#344), read above.
- **Mutations:** 51 of 52 killed BY ROWS, each in a run that ended whole (w1: 48 of 52 on `dc7080f3d`, M19 an equivalent mutant by measure; w2: M28; w3: M35 and M36, on `f3f0d917c`). No file of code of the piece changed after w1, and no mutant names the file of rows that changed after the walks.
- **Typechecks:** typecheck:src exit 0; typecheck:test exit 0; typecheck exit 0 — under the lock in each chain (c1: typecheck:src at 12:57:30, typecheck:test at 12:58:02, typecheck at 12:58:48; c2: typecheck:src at 14:34:47, typecheck:test at 14:35:11, typecheck at 14:35:48; c3: typecheck:src at 16:40:27, typecheck:test at 16:40:55, typecheck at 16:41:32).
- **The readers that a bound ended under a load:** green ALONE under the lock (8 of 8 files exit 0): read in the section of the chains.
- **The rows of the real client under a load of their own:** `none` as a run apart — the five rows through the real client ran in the suite of c3, under the load of the whole tree, and none is red there.
- **Landing:** **Landed on main `51ac18da3` on 2026-12-27 at 16:55**: the push `issue-909:main` without force, a
  fast-forward over `05664b52d` (origin/main read equal to the head after it: 16:55:19); the content
  check of the commits of the branch at exit 0 just before the push (16:54); no subject of the branch begins with a
  closing keyword and names an issue, and none names #909: **#909 OPEN after the push**. One comment then (16:55:54,
  https://github.com/mekkamagnus/tmax/issues/909#issuecomment-8116359472: what changed, the checks of the end, the decisions, the questions that stay open and what is out
  of the piece), then `gh issue close 909`: **#909 CLOSED at 16:56:03** (closed / completed).
  The head that lands holds the head of the last chain (`08735adf7`) and two commits of papers after it. The binary of
  the user is not rebuilt by the tab and the tab is not closed by the tab: the lead's.
- **Where the papers are:** the scripts and the logs of the tab under `GRADE/909/` (not committed); copies at each safe point under `~/.cache/tmax-tabs/work-909-gh-console/papers/`.

Made by `GRADE/909/make-record-evidence.ts` at 2026-12-27 at 16:53 from the logs; the head at the making: `08735adf7`.
