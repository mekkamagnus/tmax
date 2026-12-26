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

Runs of this tab that prove nothing, kept under their names. `p909-red-on-main-1.log` and
`p909-red-on-main-client-1.log` (03:44) are named reds and ran no row: the first file did not parse (a regular
expression closed by hand) and the second failed in its hook, whose witness asked `Bun.which` (which reads the PATH of
the start of the process: M-3). `p909-green-2.log` (04:04) ran before a typecheck (`existsSync` not imported). `p909-green-4.log`
(04:07) ran a file that did not parse: VOID. `p909-green-3.log` (04:06) has 27 pass and 5 fail, the five rows of numbers
wrong where the code was right (the eighth line of a buffer, a list not sorted on both sides, the cursor that follows
the line of exit down, the output of the first command that lands above the input line after the second line was sent,
a console whose arguments answer every line). `p909-green-client-1.log` (04:11) has 4 pass and 1 fail: the stand-in of
that file had no word `tree`.

The witness of the stand-in, and why it is the door: the first witness of the hook asked `Bun.which("gh")` and
received `/usr/local/Cellar/gh/2.69.0/bin/gh`, the REAL `gh`, with the folder of the stand-in first on the PATH. No
row had run. Since then the hook opens, through the primitive, a console of a program that is only in the folder of the
stand-in, asks it for a line, and reads its answer; the code gives a spawn the environment of the editor as it stands
(M-6), so the stand-in is the `gh` that is reached.

## The rows seen red on main

(Made by `GRADE/909/red-on-main.ts` from two logs once the piece is committed: the two files of rows run with the
files of code of main as the base of the branch holds them, and on the head.)

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not make is written `none`,
with its reason in a clause.
