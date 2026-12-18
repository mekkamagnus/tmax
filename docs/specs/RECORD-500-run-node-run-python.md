# RECORD-500 — the record of the run of `run-node` and `run-python` take a file; `comint-run` reads the name of the buffer (#500)

The history of the rounds of `SPEC-500-run-node-run-python.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-10 | HIGH | Before the end, the record holds no line on the unit suite, on the sweep or on the mutations (the order places those runs at 9); and the evidence of round 1 named four logs of typecheck under names that are not those of the files (`built-1-typecheck-src.log`; the files are `built-1-typecheck:src.log`) | fixed after round 1 (the names), closed round 2; the runs wait for the 9 as the order says |
| F-2 | 1 | C-1, C-2 | MEDIUM | `src/editor/tlisp-api.ts:2462`, `:2473`: the name of the buffer was put into the text of a form without an escape; a quote or a backslash in the name of a file left the buffer unmade, with the program running | fixed after round 1, closed round 2 |
| F-3 | 1 | C-7 | LOW | `src/editor/api/comint-ops.ts:37-38`, `:48-49`: after the change no caller gave `cwd` or `env` to `ComintManager.run` | fixed after round 1, closed round 2 |
| F-4 | 1 | C-9 | LOW | `docs/tmax/tlisp.texinfo:6817-6818`: "made when it does not exist" said less than the code: `buffer-create` replaces a buffer of that name by an empty one | fixed after round 1, closed round 2 |
| F-5 | 1 | C-1 | LOW | `src/tlisp/core/commands/comint.tlisp:10-11` and the title of a row: "a second file does not end the program of the first" is false for two files with one name in two folders | fixed after round 1, closed round 2 |
| F-6 | 1 | C-3 | LOW | `src/tlisp/core/commands/comint.tlisp:31` and `:28`: the docstring and the message said "REPL" for `node`, which is not one under a pipe | fixed after round 1, closed round 2 |
| F-7 | 2 | C-4 | LOW | `test/unit/run-commands-500.test.ts:263-266`: the row of a third argument that is not a string compared `comint-list` alone; the entry promises that no buffer is made | fixed after round 2 |
| F-8 | 2 | C-3 | LOW | `test/unit/run-commands-500.test.ts:224-228`: the title said "starts node"; the assertions hold for any program that waits on its input | fixed after round 2, closed round 3 |
| F-9 | 3 | C-3 | LOW | `test/unit/run-commands-500.test.ts:226-228`: the reading of the children split each line on whitespace and kept it only at three fields; on macOS `comm` is the whole path, so a path with a space dropped the line and the row went red with no defect | fixed after round 3, closed round 4 |

## Measured before round 1

The base of the branch is main `1c4fd690`. Every run of tmax was made on a daemon of this process on a
socket of its own, under the private environment of `GRADE/500/run.ts` (its own `TMAX_SOCKET`, `TMPDIR`
and `HOME`). The change is the commit `200d6a02`, "fix(comint): #500 — run-node and run-python take an
optional file; comint-run reads its third argument".

| # | What was measured | By what | What was observed |
|---|---|---|---|
| M-1 | The defect, `(run-node)` | `GRADE/500/probe-main.ts` through `run.ts`; log `GRADE/500/logs/probe-main.log` | the error `-32010` "T-Lisp evaluation error: comint-run requires exactly 2 arguments"; `(comint-list)` stays `()` |
| M-2 | The defect, `(run-node "<file>")` and `(run-python "<file>")` | the same | "lambda expects 0-0 arguments, got 1" |
| M-3 | A third argument to `comint-run` | the same, `(comint-run "node" (list "<file>") "*probe-500*")` | "comint-run requires exactly 2 arguments"; the buffer `*probe-500*` is not found afterwards |
| M-4 | An element of the list that is not a string | the same, `(comint-run "sleep" (list 30))` and `(comint-run "echo" (list 5))` | `*sleep*` and `*echo*`: both programs started, with the empty word for the number |
| M-5 | `node` under a pipe as its input | outside tmax, 10:02: `(sleep 3; echo "1+1") \| node` | nothing written, exit 0. `python3 -i` under the same pipe answers `>>> 2` |
| M-6 | The versions of the machine | `node --version`, `python3 --version`, `bun --version` | node v24.13.1 (`/Users/mekael/.nvm/versions/node/v24.13.1/bin/node`), Python 3.13.7 (`/usr/local/bin/python3`), Bun 1.4.5 |
| M-7 | The class of the calls of `comint-run` | `rg -n "comint-run" src` | 6 lines: 4 of the primitive (`comint-ops.ts:183`, `:184`, `:186`, `:188`) and 2 calls (`comint.tlisp:12`, `:19`) |
| M-8 | The class of the calls of the two commands | `rg -n "run-node\|run-python" src test tmax-use bin scripts` | `src`: 3 lines (`comint.tlisp:2`, `:9`, `:16`); `test`: 4 lines, the two names twice in `test/fixtures/help-429/callables-of-main.json`; `tmax-use`, `bin`, `scripts`: 0. No call anywhere |
| M-9 | The four test files that hold the names, on the base | `sh GRADE/500/tests-of-the-names.sh main`, one file by run | exit 0 for the four: `comint-mode` 7 pass, 0 fail (3.55 s); `debugger-sites` 14 pass, 0 fail (5.44 s); `tlisp-reference-469` 30 pass, 0 fail (169 s); `command-docstrings-429` 22 pass, 0 fail (7 s). Logs `GRADE/500/logs/main-<file>.log` |
| M-10 | The new rows on the sources of the base, before the change | `run.ts red-1 bun test test/unit/run-commands-500.test.ts`; log `red-1.log` | 13 rows: 12 fail, 1 pass. The 12 fail on the defect: 7 on "lambda expects 0-0 arguments, got 1" (a file given), 4 on "comint-run requires exactly 2 arguments", 1 on the text of the error of the count; the row of an element that is not a string fails because `(comint-run "sleep" (list 30))` answered `*sleep*` where the row asks an error. The row that passes pins the contract of two arguments (`*COMMAND*`), which the base already keeps |
| M-11 | The new rows on the changed sources | `run.ts green-2 …`; log `green-2.log` | 13 pass, 0 fail |
| M-12 | The five files on the changed sources, first run | `sh GRADE/500/tests-of-the-names.sh built-1` | `run-commands-500` 13/0, `comint-mode` 7/0, `debugger-sites` 14/0, `command-docstrings-429` 22/0; `tlisp-reference-469` 29 pass, 1 fail: "no successful checked line is a call with its 2 required words and 1 of its 1 optional words". The entry held the call of three arguments under `let` alone; a plain call `(comint-run "sleep" (list "30") "*sleepy*")` was added to its example |
| M-13 | The reference test after that line; the typecheck of the tests after the last edit of the new file | `run.ts built-2-tlisp-reference-469 …`, `run.ts built-2-typecheck-test …` (the label of the log is `built-2-typecheck:test`) | 30 pass, 0 fail (185 s); `typecheck:test` exit 0 |

## Round 1 — 2026-12-17

- **Head:** `0da4832d`, "docs(specs): SPEC-500 — the decisions of the user …". **Grader:** glm-5.4[1m], headless and
  read-only (13:20:18 to 13:25:25; `GRADE/500/round-1/grade.md.launcher.log`). The evidence of the round:
  `GRADE/500/round-1/evidence.md` (the logs of the red on the base, of the green after the change, of the five files
  and of the three typechecks).
- **Verdict:** C-1 to C-9 MET; C-10 NOT MET. `GRADE: 7/10`. Six findings (one HIGH, one MEDIUM, four LOW),
  `GRADE/500/round-1/grade.md`. What it attacked and found holding: a third argument ignored; an element passed as
  the empty string; the check of the third argument after the buffer was made; a relative path given to the
  program; two programs at once; the text of the reference; the socket, the temp folder and the home of the user.
- **Read against the code by the tab before the coach:** the six are TRUE. F-1 is a finding on the record, not on the
  fix: `BUG500-ORDER.md` places the suite, the sweep and the mutations at the 9, and C-10 is marked `(record)`. The
  four names of logs are a slip of the tab.
- **Coach:** glm-5.4[1m], read only, with the verdict of the grader (`GRADE/500/round-1/COACH.md`, 13:26:07 to
  13:29:08; its lines, one by finding):
  - F-1, C-10, HIGH, `RECORD-500:18-39`: TRUE; the three runs once behind the gate at the 9, a line by measure with
    the name of each log; the three names spelled as the files are. Members: the section Evidence, still empty.
  - F-2, C-1 and C-2, MEDIUM, `tlisp-api.ts:2462`, `:2473`: TRUE; one helper that escapes `\` and `"` as `:2469`
    does for the text, used at `:2462` and at both places of `:2473`; a row on `a"b.js` and one on `a\b.js`. Members:
    the second `name` of `:2473` (after `string=`), the helpers of the rows (`:73`, `:82`, `:110`, `:240`), and any
    third argument of `comint-run` that holds a quote.
  - F-3, C-7, LOW, `comint-ops.ts:37-38`, `:48-49`: TRUE; drop the two parameters of `run`, the lines of the spawn
    and the two `undefined` at each call. Members: the eight calls of `test/unit/comint-mode.test.ts`.
  - F-4, C-9, LOW, `tlisp.texinfo:6817-6818`: TRUE; a new, empty buffer of that name at each call; rebuild the info.
    Members: `:6823-6824` (the sentence on the two commands does not say that they show the buffer).
  - F-5, C-1, LOW, `comint.tlisp:10-11`: TRUE; "a second file of another name"; a folder in the name is a question
    for the user. Members: the title of the row at `:148`.
  - F-6, C-3, LOW, `comint.tlisp:31`: TRUE; word the docstring as C-3 does. Members: the message of `:28` (" REPL: ").
- **Classes:** (1) a value put into the TEXT of a form as if it were a word of the language (F-2); (2) what the
  change left behind with no caller (F-3); (3) a sentence wider or narrower than the code, in a comment, a title, a
  docstring, a message and the reference (F-4, F-5, F-6); (4) the evidence of the end asked for before the end, and
  the names of four logs (F-1).
- **Fix:** `40351a46` (the code, the rows and the reference) and `88903d48` (the spec). By class: (1) ONE helper,
  `literal`, in `src/editor/tlisp-api.ts`, for the name at `buffer-create`, the two names of the form that appends,
  and the text; four rows red on the wiring of `0da4832d` and green after (`GRADE/500/logs/red-r1-fix-wiring.log`:
  4 fail, 14 pass; `red-r1-fix.log`: 3 fail before the helper was written; `green-r1-fix-3.log`: 18 pass, 0 fail). A
  fact measured in the class: a backslash in a string of T-Lisp reads back only from FOUR in the source (two layers
  read the escapes; `GRADE/500/probe-escape.ts`), so the helper writes four; the spec says so under "Out of this
  piece". The four rows: a file of node whose name holds a quote, a backslash and an end of line (one row, three
  files), a file of python with a quote, a third argument of `comint-run` with a quote, and the text of a program. One
  more row pins what a second run of one file does (a row of a pin: it passes on the head of round 1, by design). (2) `cwd` and `env` gone from `ComintManager.run`,
  the spawn and the eight calls. (3) the entry says that a new, empty buffer is made at each call and that the two
  commands show their buffer, with `tlisp.info` built again; the comment and the title say "of another name"; the
  docstrings and the message say what the code does. (4) the names of the logs are right in the evidence of round 2;
  the three runs stay at the 9.
- **On F-5 and the decision of the user:** a folder in the name of the buffer would change Q-2 ("All first options",
  the name of the file without its folder). The spec says the limit under "Out of this piece"; the lead brings it to
  the user.
- **The five files on the fix:** `sh GRADE/500/tests-of-the-names.sh r1fix`: `run-commands-500` 18/0, `comint-mode`
  7/0, `debugger-sites` 14/0, `tlisp-reference-469` 30/0 (318 s, under a load of 10 to 18), `command-docstrings-429`
  22/0. The three typechecks: exit 0 (`r1fix-typecheck:src.log`, `r1fix-typecheck:test.log`,
  `r1fix-typecheck.log`).
- **Tokens (bytes / 4):** prompt 5540, spec 1942, verdict 2032, coach 1280.

## Round 2 — 2026-12-17

- **Head:** `02ac74f8`, "docs(specs): RECORD-500 — round 1 …". **Grader:** glm-5.4[1m], headless and read-only
  (13:50:20 to 13:58:40; `GRADE/500/round-2/grade.md.launcher.log`). The evidence of the round:
  `GRADE/500/round-2/evidence.md`.
- **Verdict:** C-1 to C-7 and C-9 MET; C-8 and C-10 DEFERRED (a criterion marked `(record)` is judged once, at the
  end); F-1 to F-6 of round 1 closed. `GRADE: 8/10`. Two findings (two LOW), `GRADE/500/round-2/grade.md`. What it
  attacked and held: the helper `literal` against the two readers; the order of the checks in `comint-run` before the
  buffer is made; a relative path or `~`; a second run of one file; two programs at once; the reference entry; the
  socket, the temp folder and the home of the user.
- **Read against the code by the tab before the coach:** the two are TRUE. The grader named one more thing without
  counting it: the parameter `access` of `createComintOps` is read nowhere (it is so on main; the spec says so under
  "Out of this piece" from this round on).
- **Coach:** glm-5.4[1m], read only, with the verdict of the grader (`GRADE/500/round-2/COACH.md`, 13:59:06 to
  14:01:33; its lines, one by finding):
  - F-7, C-4, LOW, `run-commands-500.test.ts:263-266`: TRUE; compare `buffer-list` before and after the call. Members:
    the row of the refusal of `run-python` (`:292-297`: no comparison of `buffer-list`); the row of the count holds
    (the entry promises nothing of a buffer there).
  - F-8, C-3, LOW, `run-commands-500.test.ts:224-229`: TRUE; a clause of the finding is wrong (a mutant at
    `comint.tlisp:35` is killed by the rows with a file; the one that survives gives another program to the branch
    without a file). The coach asked to narrow the title.
- **Classes:** (1) a refusal that makes no buffer, not checked by the list of buffers (F-7 and a member of the
  class under C-6); (2) a title that claims more than its assertions can tell (F-8).
- **Fix:** `bf2b7414`. By class: (1) the two rows compare `buffer-list` before and after (the title of the row of
  `run-python` says now what it checks: "starts nothing and makes no buffer"). (2) ONE DEPARTURE from the coach on
  F-8: the title is not narrowed, it is PROVEN: C-3 says that the command starts `node`, and a narrowed title would
  leave that with no row. The row reads with `ps` the pids of the children of this process named `node`, before and
  after the call, and asks for one that was not there. The row of python keeps its proof by its banner: the name of
  the program under `ps` is not the same on every machine (measured 2026-12-17 14:10: `python3` of this machine runs
  as `…/Python.app/Contents/MacOS/Python`; the row with the same reading for python failed once,
  `green-r2-fix.log`: 17 pass, 1 fail).
- **The measures of the fix:** `GRADE/500/logs/green-r2-fix-2.log`: 18 pass, 0 fail. The sources, the reference and
  the three other files did not change since `40351a46` (`git diff --stat 40351a46 HEAD -- src docs/tmax …` prints
  nothing), so the logs `r1fix-*` of round 1 stand for them; `typecheck:test` after the change: exit 0
  (`typecheck:test-r2.log`). The rows of the fix are changes of assertions and of a reading; they have no red of
  their own before the mutation run, which holds the mutant that gives another program to the branch without a file.
- **Tokens (bytes / 4):** prompt 8924, spec 2296, verdict 1664, coach 615.

## Round 3 — 2026-12-17

- **Head:** `33961660`, "docs(specs): RECORD-500 — round 2 …". **Grader:** glm-5.4[1m], headless and read-only
  (14:07:49 to 14:20:07; `GRADE/500/round-3/grade.md.launcher.log`). The evidence of the round:
  `GRADE/500/round-3/evidence.md`.
- **Verdict:** C-1 to C-7 and C-9 MET; C-8 and C-10 DEFERRED; F-1 to F-8 closed (the departure of round 2 on F-8 is
  read on its merits and holds: "the title claims `node`, and a new child of this process named `node` is what the row
  checks"). `GRADE: 8/10`. One finding (one LOW), `GRADE/500/round-3/grade.md`. What it attacked and held: the helper
  `literal` against the two readers, with an odd count of backslashes, a backslash before a quote, one at the end of a
  name, backslash and `n` as two characters, a raw tab and a raw carriage return; the order of the checks in
  `comint-run`; a relative path and `~`; a second run of one file; two files of other names at once; the reference
  entry and the `.info` beside it; the socket, the temp folder and the home of the user; that the logs are of the
  committed rows.
- **Read against the code by the tab before the coach:** TRUE. The path of `node` is the one the PATH of the machine
  resolves, so a path with a space is possible (`~/.nvm` under a home folder with a space), and the source starts the
  program by name.
- **Coach:** glm-5.4[1m], read only, with the verdict of the grader (`GRADE/500/round-3/COACH.md`, 14:20:32 to
  14:21:17; its lines, one by finding):
  - F-9, C-3, LOW, `run-commands-500.test.ts:226-228`: TRUE; read pid and ppid from the left and take the rest of the
    line as the name, the form the sweep already uses (`src/server/sweep.ts:369`). Members: the caller at `:231`; no
    other member (the sweep reads the same three columns and already cuts from the left).
- **Classes:** (1) a reading of a line of `ps` that assumes no space in the last column (F-9; the class is closed by
  the same cut at its one other door, which the sweep already does).
- **Fix:** `df04e7d4`. The reading cuts the two numbers from the left and takes the whole rest of the line as the path;
  the comment of the helper says why. The pair of readings is separated on a line whose path holds a space before the
  run (`GRADE/500/round-3/red-f9.ts`: the old reading keeps `null`, the new one keeps `node`), and the rows run on the
  fixed sources (`GRADE/500/logs/green-r3-fix.log`: 18 pass, 0 fail; `typecheck:test-r3.log`: exit 0). The change is
  one reading; the mutant it serves (the branch without a file starts another program) is held for the mutation run.
- **Tokens (bytes / 4):** prompt 8504, spec 2352, verdict 1532, coach 372.

## Round 4 — 2026-12-17

- **Head:** `cd0cdcd7`, "docs(specs): RECORD-500 — round 3 …" (the launcher log names it: the record of round 3 was
  committed while the grader read; the sources, the rows and the reference are those of `df04e7d4`, the fix of round 3,
  and the verdict says it checked that). **Grader:** glm-5.4[1m], headless and read-only (14:22:48 to 14:29:21;
  `GRADE/500/round-4/grade.md.launcher.log`). The evidence of the round: `GRADE/500/round-4/evidence.md`.
- **Verdict:** C-1 to C-7 and C-9 MET; C-8 and C-10 DEFERRED; F-1 to F-9 closed. `GRADE: 9/10`. No finding,
  `GRADE/500/round-4/grade.md`. What it attacked and held: the helper `literal` against the two readers (an odd count
  of backslashes, four then `n`, four then a quote, one at the end of a name, backslash and `e`, a raw tab, a raw
  carriage return); the order of the checks in `comint-run`, every refusal before the buffer and the program; a
  refusal after the start; the removal of `cwd` and `env` from the spawn; `file-realpath` on the path of the daemon,
  with `~` and with the empty string; a wrong implementation of each row (the file passed raw, the text appended to an
  old buffer, one buffer for every file, a non-string element passed as the empty string, another program in the
  branch without a file); the reading under `ps`; the margins of time of two rows; the entry line by line with the
  `.info` beside it; the socket, the temp folder and the home of the user; that the logs are of the committed rows.
- **Coach:** none (a round at the bar has none).
- **Classes:** none open.
- **Fix:** none. The loop stops at the first 9, as the order says.
- **Tokens (bytes / 4):** prompt 8270, spec 2343, verdict 2330, coach 0.

## The rebase — 2026-12-18 at 06:58

Main had moved by 22 commits (to `b2d85d64`). The branch was rebased onto it BEFORE the heavy runs of the end, so
each runs once, on the tree that lands. A commit keeps its patch; its sha is another:

| Was | Is | The subject of the commit |
|---|---|---|
| `9d0d0b85` | `484ebca7` | docs(specs): SPEC-500 and RECORD-500 — the spec of the piece, the census and the measures before round 1 |
| `200d6a02` | `7b898978` | fix(comint): #500 — run-node and run-python take an optional file; comint-run reads its third argument |
| `48a53475` | `b782eb69` | docs(specs): SPEC-500 and RECORD-500 — the measures of the build before round 1; a point out of the piece |
| `0da4832d` | `68b2976c` | docs(specs): SPEC-500 — the decisions of the user |
| `40351a46` | `5f53e0fc` | fix(comint): #500 — round 1: a name or a text reaches its buffer as it is; the dead parameters of the manager go |
| `88903d48` | `1c1371d5` | docs(specs): SPEC-500 — after round 1 |
| `02ac74f8` | `c559ec62` | docs(specs): RECORD-500 — round 1 |
| `bf2b7414` | `00f1df05` | test(comint): #500 — round 2: a refusal is proven by the list of buffers; the program of the REPL row of node is read among the children |
| `e00d5ecf` | `27d65247` | docs(specs): SPEC-500 — a parameter read nowhere goes under "Out of this piece" |
| `33961660` | `2466744f` | docs(specs): RECORD-500 — round 2 |
| `df04e7d4` | `39d3effd` | test(comint): #500 — round 3: the reading of the children cuts the pid and the ppid from the left |
| `cd0cdcd7` | `8dfa944c` | docs(specs): RECORD-500 — round 3 |
| `7cee129a` | `b1963a4b` | docs(specs): RECORD-500 — round 4 |

The sections above keep the shas they were written with. One file was in conflict, `docs/tmax/tlisp.info`, a built
file, at the two commits that build it: rebuilt from the merged texinfo each time. Measured: `makeinfo --no-split`
builds the committed `tlisp.info` byte for byte (its first line, which names its output file, excepted).

What ran after the rebase, on `b1963a4b`:

- The three typechecks: exit 0 (`GRADE/500/logs/rebased-typecheck:src.log`, `rebased-typecheck:test.log`,
  `rebased-typecheck.log`, the last over the four projects).
- Four of the five files, one by one: `run-commands-500` 18/0, `comint-mode` 7/0, `debugger-sites` 14/0,
  `command-docstrings-429` 22/0 (`rebased-<file>.log`).
- The fifth, `tlisp-reference-469`, alone at 07:06 while the load of one minute was 162: a row timed out after
  300 s. The tab stopped that run by its pid. It is not evidence about the code
  (`GRADE/500/logs/load162-tlisp-reference-469.log`); the file runs alone at the turn of the tab.
- The content check of the commits, `scripts/git-hooks/check-content.ts --from origin/main --to HEAD`: exit 0
  (`GRADE/500/logs/rebased-check-content.log`).

The stopped run of 2026-12-17 at 14:47 (`GRADE/500/end/suite-when-quiet.sh`) left nothing: it was still at its
gate when the system stopped the background commands of every tab for low memory at about 04:48; no suite had
started.

## The second rebase and the runs of the end — 2026-12-18

- **The turn of the tab on the machine** came at 18:29 (the lead; RFC-060: no condition of the load, one heavy run
  at a time, from one script: `GRADE/500/end/tonight.sh`).
- **The second rebase (18:30).** Main had moved again, by 33 commits, to `200263b4`, and touched no file of the piece.
  The branch was rebased onto it before the runs, so that each ran once on the tree of the landing. No conflict; the
  built `tlisp.info` builds byte for byte from the merged source. Every commit keeps its patch; the shas of that
  moment: the fourteen commits of the table above became, from the first to the last, `a322a848`, `1d5c084f`,
  `721f8b2e`, `034f900e`, `d18583e9`, `d23e6c1e`, `292b9d88`, `17c31357`, `330237ab`, `9899de7d`, `9c5c3591`,
  `b3027c8e`, `bd57f5a0`, and the record of the first rebase `068d51b8` became `8835ffdd`. On `8835ffdd`: the three
  typechecks exit 0 (`end-typecheck:src.log`, `end-typecheck:test.log`, `end-typecheck.log`), and the content check
  `--from origin/main --to HEAD` exits 0 (`end-check-content.log`).
- **The runs (18:31 to 19:40, each through `GRADE/500/run.ts`):**

| Run | On | Result | Log |
|---|---|---|---|
| The reference test alone | `8835ffdd` | 30 pass, 0 fail (18:31:39 to 18:36:06) | `end-tlisp-reference-469.log` |
| The full unit suite | `8835ffdd` | 8979 pass, 10 skip, 1 todo, 31 fail; 9021 tests across 459 files (1967.67 s; 18:36:07 to 19:08:54) | `full-suite.log` |
| The full unit suite | main `200263b4`, a `git archive` in a folder of its own | 8970 pass, 10 skip, 1 todo, 22 fail; 9003 tests across 458 files (1173.32 s; 19:08:56 to 19:28:29) | `full-suite-main.log` |
| The sweep | `8835ffdd` | 62 passed, 2 failed (354.96 s; 19:28:29 to 19:34:26) | `sweep.log` |
| The sweep | main `200263b4` | 62 passed, 2 failed (354.46 s; 19:34:26 to 19:40:21) | `sweep-main.log` |

- **The sweep by name:** the same two playbooks on both trees, `eval-27-eval-last-sexp-buffer.yaml` ("status line
  shows => 3": `3` not found) and `eval-47-tabs-viewport-misc.yaml` ("the github remote resolves": `has-remote`
  not found). Red on the head and not on main: 0.
- **The suite by name** (`GRADE/500/end/compare.sh`; the lists `failures-end.txt`, `failures-main-end.txt`,
  `failures-new-unit.txt`, `failures-main-only-unit.txt` under `GRADE/500/end/`): 31 names red on the head, 22 on
  main; 12 red on the head and not on main; 3 red on main and not on the head (three rows of `#497`: `tab-g$`,
  `tab-wrap-after-g$`, `tab-zl`).
- **The 12, each file ALONE on the head** (`GRADE/500/end/alone.sh`, 21:59 to 22:25; the load of one minute was
  read at 31 and at 44, of five minutes at 77):
  - Six files green alone: `test-suite-contracts` 2/0, `key-names-448` 14/0, `languages` 37/0,
    `server-test-exit-regression` 2/0, `process-ops` 5/0, `alt-chord-399` 40/0. Seven names of the suite. Those
    whose line was read in its log are waits that ended under its load (a timeout at 15 s, one at 30 s, one at 60 s).
  - Three files of the real client in a pseudo-terminal stayed red alone THEN, every failure a wait that ended
    ("the client of the test never took a key", "timed out waiting for the page"): `definition-source-426-real` 0/2,
    `special-forms-428-real` 0/2, `hscroll-497-client` 20/4. Four names of the suite. **Run alone again at 22:27 to
    22:30, under a load of one minute from 18 to 26, all green on the head**: `special-forms-428-real` 2/0,
    `definition-source-426-real` 2/0, `hscroll-497-client` 24/0, `alt-chord-399` 40/0 (`again-<file>.log`). And
    alone on a CLEAN TREE of main at 22:26 to 22:27, under a load of one minute read at 40 and at 30, the same
    three green: 2/0, 2/0, 24/0 (`GRADE/500/end/alone-on-main.sh`, `main-alone-<file>.log`). So a name red alone on
    the head and not on main: none, once the loads were alike.
- **The twelfth is a failure of the piece, found by the suite alone**: `description-rules-447`, the row "D5 R1: every
  command has a first sentence, and it begins with an act" (1978 ms in the suite: no wait). The row keeps a list of
  first words a reader accepted; the docstrings written in the fix of round 1 began with "Run", which is not in it
  (`alone-description-rules-447.log`: 14 pass, 1 fail on the head; the copy of the file in the folder of main ran
  beside it and passed, 15/0). None of the five files of the census holds this rule: it holds every command, and the
  full suite was the first run that met it. **The fix `7e02544a`**: the two docstrings begin with "Start", as they
  did on main, and say what the commands do now ("Start Node.js with a file in a comint buffer, or start Node.js
  without a file"; "Start python3 with a file in a comint buffer, or start a Python REPL without a file"). After it,
  alone: `description-rules-447` 15/0, `command-docstrings-429` 22/0, `run-commands-500` 18/0, `comint-mode` 7/0
  (`fix447-<file>.log`). The spec says the rule in its census.
- **The word of the lead (22:26)** to the question of the tab: "THE SUITE ONCE MORE on the head that lands (the
  evidence is made on the tree that lands)". The rerun waits in the line of the machine; its lines are written under
  Evidence when it has run.
- **What the runs left, removed by their literal names:** `daily/2026-12-18.md`, `test-markdown-full.tex` and the
  empty folder `daily/` in the worktree (made by the sweep at 19:33); the folder `GRADE/500/main-tree` (made twice:
  for the suite and the sweep of main, and again for the three files alone on main; its logs copied beside the
  others first).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

Written on 2026-12-18: the mutations and the typechecks at 07:25; the suite and the sweep at 23:30, after the rerun
on the head that lands.

- **The third rebase (22:42).** Main had one commit more (`8207b55a`, #481); the branch was rebased onto it before
  the rerun: no conflict, no file of the piece. The shas are renamed again; the landing names each commit by its
  subject, and `git log origin/main..HEAD` at the landing holds them. The fix of the docstrings is `29f372c4` at the
  landing (written `7e02544a` above); the suite of the landing ran on `6431aa76`, the head of that moment.

- **Mutations:** the run was once, at the first 9 (2026-12-17, 14:30:07 to 14:42:21; `GRADE/500/end/mutate.ts`; the
  logs `GRADE/500/logs/mutate-end-m1.log` to `m9.log`): nine mutants of the piece, one line each, each run against
  the 18 rows through a private environment. **Eight killed** — m1 the count accepts one argument (1 row red), m2 an
  element that is not a string passed as nil (1), m3 no check of the type of the third argument (1), m5 the helper
  `literal` gone (5), m6 a backslash written twice instead of four (2), m7 another program in the branch without a
  file (2), m8 the name of the buffer not built from the file (8), m9 the refusal of a missing file gone (2). **One
  survived: the first m4** (the buffer made before the checks), 18 pass, 0 fail. Its construction is not accounted
  for by the tab, and its answer is not read as evidence that a row is blind: the same defect, written again as m4-2
  (`GRADE/500/end/mutate-m4-2.ts`, 14:44:28 to 14:45:32, `mutate-end-m4-2.log`), is KILLED, by the row of F-7 (the
  list of buffers holds `"5"` after the call; `test/unit/run-commands-500.test.ts:286`). The whole account:
  `GRADE/500/end/why-m4-survived.md`. The runs were made on the tree of `df04e7d4`: the five files of the code and of
  the rows are the same on the head after the rebase (main touched none of them:
  `git diff --name-only 1c4fd690 b2d85d64 -- <the five files>` prints nothing). The mutants of F-7 and F-8 that the
  section of round 2 held for this run are m4-2 and m7.
- **Typechecks:** `typecheck:src`, `typecheck:test` and `typecheck` (the four projects): exit 0 on `b1963a4b`
  (`GRADE/500/logs/rebased-typecheck:src.log`, `rebased-typecheck:test.log`, `rebased-typecheck.log`), on
  `8835ffdd` (`end-typecheck:src.log`, `end-typecheck:test.log`, `end-typecheck.log`) and on the head that lands
  `6431aa76` (`landing-typecheck:src.log`, `landing-typecheck:test.log`, `landing-typecheck.log`). The content check
  `scripts/git-hooks/check-content.ts --from origin/main --to HEAD`: exit 0 on each of the three
  (`rebased-check-content.log`, `end-check-content.log`, `landing-check-content.log`).
- **Full unit suite:** by the word of the lead (22:26), "THE SUITE ONCE MORE on the head that lands (the evidence is
  made on the tree that lands)".
  - **On the head that lands** (`6431aa76`; the commits after it change this record alone): `GRADE/500/logs/
    full-suite-landing.log`, 22:43:48 to 23:19:01 (2113.06 s; the load of one minute read at 21 at the start, the
    averages of five and of fifteen minutes at 57 and 88 under it): **8977 pass, 10 skip, 1 todo, 35 fail; 9023 tests
    across 459 files.**
  - **On main `200263b4`**, a `git archive` of it in a folder of its own: `full-suite-main.log`, 19:08:56 to 19:28:29
    (1173.32 s): **8970 pass, 10 skip, 1 todo, 22 fail; 9003 tests across 458 files.** Main moved by one commit after
    that run (#481, `8207b55a`), which was not run again.
  - **By name** (`GRADE/500/end/compare-landing.sh`; the lists `failures-landing.txt`, `failures-landing-new.txt`,
    `failures-landing-main-only.txt`): 35 names on the head, 22 on main. **Red on main and not on the head: 2**
    (`#497` `tab-g$`, `tab-zl`). **Red on the head and not on main: 15.** In the log six say it themselves, in the
    line under the name (a row that timed out after 20 s, 30 s or 60 s; a hook that timed out); the others are the
    real client in a pseudo-terminal and the guard of a call of the daemon. The set is not the set of the first run
    (twelve names then, another set): a set that changes from one run to the next is the mark of rows of time under
    a load.
  - **The rule of the lead: "a name red ALONE on the head and not on main stops the landing."** Each of the eleven
    files ran alone on the head that lands, one after the other (`GRADE/500/end/alone-landing.sh`, 23:20 to 23:24;
    the load of one minute from 21 down to 11): `vim-dispatch` 24/0, `key-names-448` 14/0, `server-observability`
    6 tests 5 pass 0 fail, `server-memory-pressure` 3/0, `server-test-exit-regression` 2/0, `fikra-capture` 10/0,
    `reconnect-tui` 19/0, `daemon-call-guard-live` 25/0, `definition-source-426-real` 2/0, `special-forms-428-real`
    2/0, `hscroll-497-client` 24/0 (`landing-alone-<file>.log`). **A name red alone on the head and not on main:
    none.**
  - **The first run**, on `8835ffdd` (before the fix of the docstrings; `full-suite.log`, 18:36:07 to 19:08:54,
    1967.67 s): 8979 pass, 10 skip, 1 todo, 31 fail; 9021 tests across 459 files. By name 31 against the 22 of
    main: 12 new, 3 the other way; eleven are green alone (the section above) and the twelfth was the failure of the
    piece, the rule of the docstrings, fixed since and gone from the run on the head that lands.
  - **So C-10 on the suite:** MET under the rule of the lead. Stated plainly: the suite on the head has 15 names red
    that the suite on main has not, in a run that took 2113 s against 1173 s; every one of them is green when its
    file runs alone on the head, and three of their files are green alone on a clean tree of main too.
- **Sweep:** on `8835ffdd` (`GRADE/500/logs/sweep.log`, 19:28:29 to 19:34:26, 354.96 s): **62 passed, 2 failed.** On
  main `200263b4` (`sweep-main.log`, 19:34:26 to 19:40:21, 354.46 s): **62 passed, 2 failed.** The same two
  playbooks on both, by name without their times: `eval-27-eval-last-sexp-buffer.yaml` and
  `eval-47-tabs-viewport-misc.yaml`. Red on the head and not on main: 0. **On the head that lands the sweep was not
  run again: `none`**, because the line of the lead for the rerun named the suite alone and nothing heavy was to
  start after it; between `8835ffdd` and the landing the code changed by the two docstrings of the commands alone
  (`29f372c4`), and main by what it gained.
- **The five files on the head that lands**, alone: `description-rules-447` 15/0, `command-docstrings-429` 22/0,
  `run-commands-500` 18/0, `comint-mode` 7/0 (`fix447-<file>.log`, on the tree of the fix), and
  `tlisp-reference-469` 30/0 (`end-tlisp-reference-469.log`, 18:31:39 to 18:36:06, on `8835ffdd`; its inputs, the
  reference and the sources, did not change after).
- **What the runs left, removed by their literal names:** named in the two sections above.
- **Landing:** main `88c715c6` (the branch `issue-500` pushed as `issue-500:main` without force at 23:34 on 2026-12-18,
  a fast-forward of `8207b55a`; the content check `--from origin/main --to HEAD` exit 0 on that tree,
  `GRADE/500/logs/push-check-content.log`), grade 9 at round 4. The comment on the issue:
  https://github.com/mekkamagnus/tmax/issues/500#issuecomment-7844914032. This line is the one commit after it
  (`docs/specs/` alone), pushed the same way.
