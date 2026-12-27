# RECORD-948 — the record of the run of the empty line of a prompt buffer (#948)

The history of the rounds of `SPEC-948-empty-line.md`. A section is added after each round, and a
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
| F-1 | 1 | none (the record; the table of C-8) | MINOR | **F-1 — none (the record; the table of C-8) — MINOR — `docs/specs/RECORD-948-empty-line.md:65`, `:69`, `:84`.** the table took its green from `head-1-rows.log` on `4837667ee`, the tree before the commit of the rows, where the row `C-5: the reference of T-Lisp has ONE entry …` was still faulty (12 pass, 1 fail; M-13): line 84 wrote `fail` for that row, line 69 "1 not green on the head", and line 65 named `4837667ee` as the head. Against that: `head-2-rows.log` (13 pass) and `round-1-rows.log` (13 pass on `63121f826`, the same code and rows as the head of the round). No row of the suite is touched. | fixed after round 1 |

## Measured before round 1

On main `4b116f07a` (the head of the branch before its first commit; `git diff --quiet 4b116f07a -- src`
exit 0 just before the run), on 2026-12-27 at 17:48 (17:48:31 to 17:48:56), by the probe
`GRADE/948/probe-main.test.ts` (not committed) through `GRADE/948/one.ts`: a private HOME, a private
socket and a private temp folder of 58 bytes, typed by the runner. The load of the machine was 59
at 17:32 (another tab held the lock and one waited). Every measure prints what it read; the log is
`GRADE/948/logs/p948-probe-main-5.log`. The rows of Python are skipped where `python3` is not
installed; here it is (Python 3.13.7).

| Measure | By what | What was observed | Log |
|---|---|---|---|
| M-1 | the editor of the process, `run-python` by the primitive `comint-run`, the keys through `handleKey`: `for i in range(3):`, `Enter`, `    print(i)`, `Enter`, `Enter` on the empty input line, a wait of 0.9 s | Nothing of the block runs: the buffer holds its two lines of banner, `for i in range(3):`, `    print(i)` and the empty input line; 4 fixed lines, the cursor on line 4 at column 0, the state `insert`, the program `running`; none of `0`, `1`, `2` is in the buffer. The history holds `    print(i)` and `for i in range(3):`. | `p948-probe-main-5.log` |
| M-2 | the same block, and the empty line given by the PRIMITIVE: `(comint-send "<buffer>" "\n")` | Python writes `0`, `1`, `2`: the block runs once an empty line reaches it. The history holds then the empty line as an input (`""`), under `    print(i)` and `for i in range(3):`. | the same |
| M-2b | the empty line given by the primitive with `t` as its third argument: `(comint-send "<buffer>" "\n" t)` | The buffer gains nothing (the primitive writes no line in it) and the history holds the same three entries as before: the third argument is the door by which a text is not an input. | the same |
| M-3 | `def f():`, `Enter`, `    return 7`, `Enter`, `f()`, `Enter`, with no empty line between the block and the call; then the same with `Enter` on the empty input line between them | Without the empty line Python answers `File "<stdin>", line 3` and `SyntaxError: invalid syntax`. With `Enter` on the empty input line between them: the same `SyntaxError` (nothing was sent: the row of the probe ended by its wait for `7`). | the same |
| M-4 | `for i in range(3): print(i)`, `Enter`, then `Enter` on the empty input line, a wait of 0.9 s | The buffer ends with the block and the empty input line; none of `0`, `1`, `2` is in it. | the same |
| M-5 | a REPL of `sh` (a script that answers each line with the line in brackets): `one` sent, then `Enter` on the empty input line in the `insert` state, then `Escape` and `Enter` in the `normal` state with the cursor on the input | Both times the buffer is as it was: the line sent before, its answer and the empty input line; 3 fixed lines, the cursor on line 3 at column 0, the state the one it was in. The history holds `one` alone. | the same |
| M-5b | the third argument of `comint-send` given the answer of `string=` | `(comint-send "<buffer>" "x\n" (string= "a" "a"))` is accepted and keeps nothing; `(comint-send "<buffer>" "x\n" (string= "a" "b"))` is accepted and keeps `x`. | the same |
| M-5c | the type of what `string=` answers | A boolean: `true` for two equal strings, `false` for two others. | the same |
| M-6 | `(if (fboundp 'comint-sends-empty-line-p) t nil)` | `nil`: no door of that name is on main. | the same |
| M-7 | the four files of rows AS THEY LAND on a DISPOSABLE COPY of main `4b116f07a` (made by `git archive` by `GRADE/948/one-on-tree.ts`; its first line names the copy and the files copied in), with the three files of rows the piece adds or changes copied in from the branch (`test/unit/comint-empty-line-948.test.ts`, `test/unit/comint-prompt-client-908.test.ts`, `test/unit/comint-prompt-908.test.ts`), so that the code AND the papers are main's; 18:57:38 to about 19:08:58, under a load of 142 (another tab held the lock) | 107 rows. The rows of the piece are 17: 12 red (11 of the new file and the row `C-9 (#948)` of the real client) and 5 green by design (the row of a line of spaces, the row of a console, the row that guards the console of `gh`, and the two rows of #908 retitled on the interrupt). By file: the new file 2 pass 11 fail (138.7 s); the real client 8 pass 1 fail (181.8 s); the file of #908 41 pass (98.9 s); the console of `gh` 44 pass (250.2 s). The table is under "The rows seen red on main". | `p948-red-on-main-3.log`, `GRADE/948/red-on-main.md` |
| M-8 | the same four files and the real client of the console, on the head `63121f826` (`GRADE/948/one.ts`), 18:22:07 to 18:25:24 | `comint-empty-line-948` 13 pass; `comint-prompt-client-908` 9 pass; `comint-prompt-908` 41 pass; `gh-console-909` 44 pass; `gh-console-client-909` 5 pass; 0 fail. | `round-1-rows.log` |
| M-9 | the readers the piece can move, on the head, each alone, 18:25:24 to 18:27:23 | 15 files: 14 exit 0 (`manual-keys-470` 6 pass; `manual-mode-keys-470` 6 pass; `command-docstrings-429` 23 pass; `tlisp-repl-393` 25 pass; `editor-api-registry` 12 pass; `chore44-baseline-inventory` 7 pass; `help-text-424` 28 pass; `variable-page-425` 32 pass; `comint-mode` 7 pass; `run-commands-500` 18 pass; `debugger-sites` 14 pass; `search-keys-431` 32 pass; `test-suite-contracts` 2 pass; `interactive` 9 pass); `helpful-rich-help` 9 pass 1 fail: the row `help-source-location is nil for a TS primitive (no .tlisp source)`. | `round-1-readers-a.log` |
| M-10 | `helpful-rich-help.test.ts` alone on a DISPOSABLE COPY of main `4b116f07a` (`one-on-tree.ts`, at 18:41:02) | 9 pass 1 fail: the same row, the same answer (`help-source-location "cursor-move"` answers `found` where the row expects `nil`): red on main too, main's. | `round-1-main-red-check-1.log` |
| M-11 | `tlisp-reference-469` and `fixed-lines-393` alone under a bound of twenty minutes, on the head, 18:27:23 to 18:39:23 | `tlisp-reference-469` 30 pass (366.9 s); `fixed-lines-393` 39 pass (352.7 s); 0 fail. | `round-1-readers-b.log` |
| M-12 | the three typechecks on the head `63121f826` | typecheck:src exit 0 at 18:50:54; typecheck:test exit 0 at 18:53:11; typecheck exit 0 at 18:57:13. | `round-1-typecheck-typechecksrc.log`, `round-1-typecheck-typechecktest.log`, `round-1-typecheck.log` |
| M-13 | the rows on the tree with the fix, BEFORE its commit | `head-1-typecheck-*.log` (18:14:12, 18:14:41, 18:15:21): the three typechecks exit 0. `head-1-rows.log` (18:15:21 to 18:19:29): the new file 12 pass 1 fail — a fault of the ROW (it counted the lines that call the name of the entry with a space after the name, and the call with no argument has none); the four other files green (9, 41, 44, 5). `head-2-rows.log` (18:20:05 to 18:20:21), the row mended: 13 pass. | `head-1-typecheck-*.log`, `head-1-rows.log`, `head-2-rows.log` |

A fact seen in M-2 and in M-5, not of this piece: the buffer of the second program begins with a
line `>>> ... ... ` (M-2) or `>>> ` (M-5) that the Python of the measure before wrote as it was
ended; it lands in the buffer of the program started after it under the same name. It is under
"Out of this piece" of the spec.

Three runs of this tab that prove nothing, kept under their names. `p948-probe-main-1.log`,
`-2.log` and `-3.log` (17:36 to 17:37) ran no row: the probe did not parse (a parenthesis one too
many in two of its lines). `p948-probe-main-4.log` (17:37:44 to 17:47:53) was ended by the bound of
ten minutes with four of its six rows red: two faults of the PROBE, none of main — its slice of
the buffer began after the line it waited for (the banner was counted with the input line), and its
reader of the history looped with no end (the index of the history does not go back past its first
entry). Both are mended in the probe (`GRADE/948/fix-probe-1.ts`); a reader of the history counts
its looks since.

## The rows seen red on main

Made by `GRADE/948/red-on-main.ts` from two logs. **The red:** `GRADE/948/one-on-tree.ts` on a DISPOSABLE COPY of main `4b116f07a`, made by `git archive` (`p948-red-on-main-3.log`, a disposable copy of 4b116f07, made by git archive at 2026-12-27T10:57:38.210Z), with the three files of rows the piece adds or changes copied in from the branch: `test/unit/comint-empty-line-948.test.ts`, `test/unit/comint-prompt-client-908.test.ts` and `test/unit/comint-prompt-908.test.ts`; the fourth, `test/unit/gh-console-909.test.ts`, is the commit's. There the code AND the papers are main's, and nothing was swapped in the worktree. **The green:** `GRADE/948/one.ts` on the head `63121f826` (`round-1-rows.log`). A log of tests prints no line for a row that passes beside rows that fail: a row of the piece is read red on main when it is among the `(fail)` lines of the red log, and green on main when it is not — the red log is proved to have run whole, in each of the four files, the same rows as the green log (its counts by file, its fail lines and its line `Ran N tests` compared with the rows of the green log).

The rows of the piece are 17: 13 of the new file, 1 of the real client, 2 of the file of #908 (retitled on the interrupt; green on main by design: they pin the interrupt), and 1 that guards the console of `gh`. The 90 other rows of the four files are the neighbours of the piece: all green on the head. The green log ran also `gh-console-client-909.test.ts`, a file outside this table.

17 rows: 12 red on main and green on the head; 5 green on main by design (2 of C-2 and 1 of C-3 and 2 of C-5); 0 not green on the head.

| Row | What it received on main | On the head |
|---|---|---|
| `comint-empty-line-948.test.ts` — C-1: in the Python prompt, for i in range(3):, Enter, a line indented, Enter, Enter: the block runs; the empty line is a line of the transcript, and the cursor is on the input line under the answer | timed out waiting for the block run by Python: the buffer holds ["Python 3.13.7 (v3.13.7:bcee1c32211, Aug 14 2025, 19:10:51) [Clang 16.0.0 (clang-1600.0.26.6)] on darwin","Type \"help\", \"copyright\", \"credits\" or \"license\" for more in | pass |
| `comint-empty-line-948.test.ts` — C-1: a def block written over two lines is defined by the empty line, and the call after it is answered: def f():, Enter, an indented line, Enter, Enter, f(), Enter: 7 is under the call | timed out waiting for the answer of Python to the call: the buffer holds ["Python 3.13.7 (v3.13.7:bcee1c32211, Aug 14 2025, 19:10:51) [Clang 16.0.0 (clang-1600.0.26.6)] on darwin","Type \"help\", \"copyright\", \"credits\" or \"license\" fo | pass |
| `comint-empty-line-948.test.ts` — C-1: a compound statement of Python written on one line runs after Enter on the empty input line | timed out waiting for the block run by Python: the buffer holds ["Python 3.13.7 (v3.13.7:bcee1c32211, Aug 14 2025, 19:10:51) [Clang 16.0.0 (clang-1600.0.26.6)] on darwin","Type \"help\", \"copyright\", \"credits\" or \"license\" for more in | pass |
| `comint-empty-line-948.test.ts` — C-1: in a REPL of sh, Enter on an empty input line in the insert state sends the empty line: it becomes a line of the transcript, the answer of the program is under it, and a new empty input line opens with the cursor at its start | timed out waiting for the answer of the program to the empty line: the buffer holds ["one","[one]",""]; the process is "running"; the status line says "Welcome to tmax"  | pass |
| `comint-empty-line-948.test.ts` — C-1: in the normal state, Enter with the cursor on the empty input line sends the empty line too, and the editor stays in the normal state | timed out waiting for the answer of the program to the empty line: the buffer holds ["one","[one]",""]; the process is "running"; the status line says "Welcome to tmax"  | pass |
| `comint-empty-line-948.test.ts` — C-2: the empty line is not kept in the history: after the block ran, M-p gives the lines of the block and never the empty line, and the input typed before comes back after the last | timed out waiting for the block run by Python: the buffer holds ["Python 3.13.7 (v3.13.7:bcee1c32211, Aug 14 2025, 19:10:51) [Clang 16.0.0 (clang-1600.0.26.6)] on darwin","Type \"help\", \"copyright\", \"credits\" or \"license\" for more in | pass |
| `comint-empty-line-948.test.ts` — C-2: a line of spaces only is not an empty input: it is sent as it is, the program answers it, and it is an input of the history (a row that guards what must not change) | green by design (a row that guards what must not change) | pass |
| `comint-empty-line-948.test.ts` — C-3: in a console of another program, Enter on an empty input line runs nothing: the buffer, the calls and the history are as they were (a row that guards what must not change) | green by design (a row that guards what must not change) | pass |
| `comint-empty-line-948.test.ts` — C-4: the primitive comint-sends-empty-line-p takes one string and answers t for a buffer comint-run made, and nil for a console, for a buffer that is not of comint and for a name that is misspelled; a wrong count and a wrong type are refused | T-Lisp failed: (comint-sends-empty-line-p "*c948*"): EvalError/UndefinedSymbol: Undefined symbol: comint-sends-empty-line-p  | pass |
| `comint-empty-line-948.test.ts` — C-4: the rule is the program's and is not read in the name of the buffer: a REPL named *gh* sends the empty line, and a console named *python-repl* sends nothing | timed out waiting for the answer of the program to the empty line: the buffer holds [""]; the process is "running"; the status line says "Welcome to tmax"  | pass |
| `comint-empty-line-948.test.ts` — C-5: the manual says the rule: the section of the prompt buffer of a program says that RET on an empty input line sends the empty line and that a block of Python runs after it, the section of the console says that an empty line runs nothing, and no sentence of the manual says that an empty input of a prompt buffer sends nothing | expect(received).toContain(expected)  | pass |
| `comint-empty-line-948.test.ts` — C-5: the reference of T-Lisp has ONE entry of comint-sends-empty-line-p and each line of its examples gives what it says; the entry of comint-send says that the empty line the command sends is not kept | the entries of comint-sends-empty-line-p  | pass |
| `comint-empty-line-948.test.ts` — C-5: the docstring of comint-send-input says the rule of an empty input line | expect(received).toContain(expected)  | pass |
| `comint-prompt-client-908.test.ts` — C-9 (#948): a block of Python typed as a user types it runs after Enter on the empty input line: for i in range(3):, Enter, a line indented, Enter, Enter, and 0, 1 and 2 are on the screen under the block, the empty line between them, the cursor of the terminal on the input line under them | timed out waiting for the block run by Python: the buffer holds ["Python 3.13.7 (v3.13.7:bcee1c32211, Aug 14 2025, 19:10:51) [Clang 16.0.0 (clang-1600.0.26.6)] on darwin","Type \"help\", \"copyright\", \"credits\" or \"license\" for more in | pass |
| `comint-prompt-908.test.ts` — C-5: C-c C-c ends a block of Python that waits for its empty line without running it | green by design (a row of #908 retitled on the interrupt: no empty line is sent in its body) | pass |
| `comint-prompt-908.test.ts` — C-5: a compound statement of Python written on one line waits for an empty line too: C-c C-c ends it without running it | green by design (a row of #908 retitled on the interrupt: no empty line is sent in its body) | pass |
| `gh-console-909.test.ts` — C-2: Enter on an empty input runs nothing: the buffer, the calls and the history are as they were | green by design (a row that guards what must not change) | pass |

## Round 1 — 2026-12-27 (the verdict at 19:19:35)

- **Head:** `a423a73c7`, `docs(specs): RECORD-948 — the rows seen red on main (17 rows as they land …), and the measures of the runs before round 1 (M-7 to M-13)`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1: MET; C-2: MET; C-3: MET; C-4: MET; C-5: MET; C-6: MET; C-7: MET; C-8: MET — finding 1 (a line of the record); C-9: MET; C-10: MET; C-11: `(record)`; GRADE: 9/10. Its whole answer is `GRADE/948/round-1/grade.md`.
- **Coach:** none (the loop stops at its first 9, and a round without a coach runs none). `coach 0` in its tokens.
- **Classes:** one, and none against a criterion.
  1. A maker of the tab that wrote its file BEFORE it refused (F-1). `GRADE/948/red-on-main.ts` wrote `red-on-main.md`, then refused a green log with a red row of the piece: a PROOF of the maker against `head-1-rows.log` (meant to be refused) left the table of that wrong log on the disk, the table went so into the record, and the line printed beside the proof said "a refusal writes nothing" — a claim of the tab, which it had not made the tool do.
- **Fix:** AFTER the 9 (no round followed: the loop stops at its first 9, and what the round named is MINOR). The two refusals of the maker stand before its writing now, and a refusal is PROVED to change nothing: the sha of the table on the disk is the same before and after each of four refusals. The table is made again from `round-1-rows.log` (the head `63121f826`): 17 rows, 12 red on main, 5 green on main by design, 0 not green on the head; the section "The rows seen red on main" of this record is replaced by it (the commit of this section). The head of the round is `a423a73c7`: the same code and the same rows as `63121f826`, which the reword of two subjects renamed.
- **Tokens (bytes / 4):** prompt 12626, spec 4383, verdict 517, coach 0.

## The walk of the mutants (w1)

The list is `GRADE/948/mutations.ts` (12 mutants), written by `make-mutations.ts` from the two files of code as they stand at `3611cde90`: M1 to M6 in the module (`src/tlisp/core/commands/comint.tlisp`: the branch of the empty input line and the third argument of the send), M7 to M12 in the primitives (`src/editor/api/comint-ops.ts`: the property of the program and its reader). A mutant is named by an ANCHOR that stands once in its file and the change made to that whole line; the generator reads the line from the file, so the walker refuses a line that is not there as the list holds it. WITH its mutant in the file, the file of T-Lisp is parsed by the real parser and the Either of the parser is READ (`parseProgram` answers a Left for a file that does not parse and throws nothing: a check by `try`/`catch` around it sees nothing — `GRADE/948/prove-parse-check.ts`), and the file of TypeScript by the transpiler of Bun; `mutations-shape.ts` proves that every mutant stands once in its file and changes one line (12 mutants; 0 wrong). The runner (`walk-one.sh`) saves the file under a name of the mutant BEFORE it applies it, refuses a tree with a tracked change, runs the rows of the mutant alone through `scripts/run-bounded.ts` with a private trio, puts the saved file back and proves it at HEAD; a kill is a red row in a run that ended whole (`read-walk.ts`).

the walk of #948 at 3611cde90, 20:52:08; mutants: M1 M2 M3 M4 M5 M6 M7 M8 M9 M10 M11 M12

M1 src/tlisp/core/commands/comint.tlisp: KILLED BY ROWS (Ran 13 tests across 1 file. [116.29s]; 6 pass, 7 fail)
M2 src/tlisp/core/commands/comint.tlisp: KILLED BY ROWS (Ran 13 tests across 1 file. [130.33s]; 5 pass, 8 fail)
M3 src/tlisp/core/commands/comint.tlisp: KILLED BY ROWS (Ran 13 tests across 1 file. [115.42s]; 6 pass, 7 fail)
M4 src/tlisp/core/commands/comint.tlisp: KILLED BY ROWS (Ran 13 tests across 1 file. [10.72s]; 12 pass, 1 fail)
M5 src/tlisp/core/commands/comint.tlisp: KILLED BY ROWS (Ran 13 tests across 1 file. [11.14s]; 10 pass, 3 fail)
M6 src/tlisp/core/commands/comint.tlisp: KILLED BY ROWS (Ran 13 tests across 1 file. [115.12s]; 5 pass, 8 fail)
M7 src/editor/api/comint-ops.ts: KILLED BY ROWS (Ran 13 tests across 1 file. [115.18s]; 4 pass, 9 fail)
M8 src/editor/api/comint-ops.ts: KILLED BY ROWS (Ran 13 tests across 1 file. [10.64s]; 9 pass, 4 fail)
M9 src/editor/api/comint-ops.ts: KILLED BY ROWS (Ran 13 tests across 1 file. [11.85s]; 11 pass, 2 fail)
M10 src/editor/api/comint-ops.ts: KILLED BY ROWS (Ran 13 tests across 1 file. [114.25s]; 3 pass, 10 fail)
M11 src/editor/api/comint-ops.ts: KILLED BY ROWS (Ran 13 tests across 1 file. [115.37s]; 4 pass, 9 fail)
M12 src/editor/api/comint-ops.ts: KILLED BY ROWS (Ran 13 tests across 1 file. [11.56s]; 11 pass, 2 fail)
SUMMARY: 12 mutants; killed by rows 12; stood 0; fault of a mutant 0; fault of a run 0; no log 0

- **12 killed by rows**, each a red row in a run that ended whole (`Ran 13 tests across 1 file`). M4 (the empty line kept in the history) is killed by the row of the history alone; M9 (a buffer that is not of comint answers `t`) by the row of the primitive and the row of the entry; M8 (a console sends its empty line) by the guard of a console, the two rows of the primitive and the row of the entry; M5 (an empty line kept and a line of text not) by the two rows of C-2 and the guard of a console.
- The walk went under the lock, inside the take of the end. No file of code and no file of rows changed after it: the head of the walk is the head that lands.
- Mutants left out as EQUIVALENT by a read of the code (the generator names them): the branch that puts the cursor on the input line of a console with an empty input (the cursor is there already in the row of C-3); the property read through `?.` of an instance that is not there (M9 is that mutant); the docstring of `comint-send-input` (a row reads its sentences, and a paper is not walked).

## The chains of the end (2026-12-27 20:52:07 to 22:04:07)

One take of the lock of the machine (`GRADE/948/under-lock-end1.sh`, started by `start-take.ts` at 19:23:13 and second in the queue behind the takes of ROWS863 and PI888; the lock was taken at 20:52:07): the walk w1, the chain c1 (`heavy-chain-in-lock.sh`: the full unit suite once, the sweep once, the three typechecks, the compare by name with the baseline of main `f87d1ea52`, the nearest head of main below the piece that has one, measured on 2026-12-26 by the Lisp tab), and the files with a failure alone. The lock is taken ONCE, by the launcher; nothing under it takes the lock again (`rg -n 'heavy-run\.ts (take|…)' GRADE/948/*` names `start-take.ts` alone). The logs are under `GRADE/948/landing/` and `GRADE/948/logs/` (not committed).

| Chain | Head | The chain itself | Suite | Sweep | Typechecks | Compare by name |
|---|---|---|---|---|---|---|
| c1 | `3611cde90` | 21:06:51 to 21:58:36 | 10969 pass, 31 fail, 10 skip, 1 todo (11011 tests across 539 files, 43 min 42 s) | 72 passed, 1 failed (422.04s) | exit 0 (three) | 19 as on main, 12 new, 13 gone |

- **The sweep:** `playbooks/eval-47-tabs-viewport-misc.yaml` — when run inside the tmax repo the github remote resolves: the failure known on main (#344: the records of #839 item 5, #900, #811 piece 5, #862, #905, #907, #908 and #909 say so of their sweeps).
- **c1, read (the head that lands).** 10969 pass, 31 fail, 10 skip, 1 todo; **the rows of the piece: the wrapper gave bun 539 files and the line Ran names as many; no line of the log names a row of the piece as `(fail)`, `(skip)`, `(todo)` or `(only)`** (asked by a script: `make-record-evidence.ts`). The log prints no line for a row that passes, so the count of the rows of the piece comes from the run alone (`round-1-rows.log`: 13, 9, 41, 44 and 5 pass).
  - Of its 31 failures (15 files, 31 rows), none is a row of the piece. The 15 files ran ALONE on the branch in the take (21:58:36 to 22:03:48; `logs/landing-c1-alone-a.log`): 9 green (alt-chord-399 40 pass; at-point-popup-client-807 9 pass; completion-at-point-client-807 13 pass; definition-source-426-real 2 pass; hscroll-497-client 24 pass; reconnect-tui 19 pass; remote-editor 2 pass; server-test-exit-regression 2 pass; special-forms-428-real 2 pass); 6 red (confirmation-mediate 2 pass 8 fail; editor-fixture-isolation 9 pass 1 fail; helpful-rich-help 9 pass 1 fail; markdown-module-boundaries 3 pass 2 fail; save-as-mode-detect 4 pass 1 fail; test-core-bindings-split 4 pass 1 fail).
  - Each of the 6 ran on a DISPOSABLE COPY of main `4b116f07a` (`logs/landing-c1-alone-main.log`, 22:03:48 to 22:04:07; the tool prints the head and the folder of the tree it ran in) and is red there with the same counts: main's.
    - the tree: a disposable copy of 4b116f07, made by git archive at 2026-12-27T14:03:48.114Z
    - confirmation-mediate	exit 1	2 pass	8 fail	4031 ms
    - editor-fixture-isolation	exit 1	9 pass	1 fail	3698 ms
    - helpful-rich-help	exit 1	9 pass	1 fail	4296 ms
    - markdown-module-boundaries	exit 1	3 pass	2 fail	748 ms
    - save-as-mode-detect	exit 1	4 pass	1 fail	2363 ms
    - test-core-bindings-split	exit 1	4 pass	1 fail	2365 ms
  - Of its 12 new names, each is a row of the REAL CLIENT in one of 6 files that are green alone on the branch, and each name is among the `(pass)` lines of that run alone (`GRADE/948/new-names-where.ts`): reconnect-tui (1), definition-source-426-real (2), hscroll-497-client (5), completion-at-point-client-807 (2), at-point-popup-client-807 (1), remote-editor (1). They are red under the load of the suite and green alone: none is the piece's. The compare ran none of them alone on its own clone (the clone is at `4b116f07a`, the base of the branch, and the compare wants the sha of its baseline): the runs alone are those the take made.
- **Main did not move** from `4b116f07a` between the cut of the branch and the landing (read at 22:06 on 2026-12-27): no rebase, and the lighter set was not used.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not make is written `none`, with its reason in a clause. The logs are under `GRADE/948/` (not committed); the sections above tell each run.

- **The rows SEEN red on main:** the section "The rows seen red on main" — 17 rows as they land (13 in the new file, 1 through the real client, 2 of #908 retitled, 1 guard of the console of `gh`): 12 red with the code AND the papers of main `4b116f07a` (`logs/p948-red-on-main-3.log`: a disposable copy made by `git archive`, the three files of rows copied in from the branch), 5 green on main by design; all 17 green on the head (`logs/round-1-rows.log`).
- **Full unit suite:** once under the lock, c1 on `3611cde90`, the head that lands (the suite log names `head 3611cde90`; the take waited in the queue from 19:23 and got the lock at 20:52): 10969 pass, 31 fail, 10 skip, 1 todo (11011 tests across 539 files, 43 min 42 s). **No row of the piece is red in c1:** no line of its log names a row of the piece as `(fail)`, `(skip)`, `(todo)` or `(only)`. Compared by name with the baseline of main `f87d1ea52`: 19 as on main, 12 new, 13 gone. The baseline is older than the landings of #862, #839 item 7, #905, #907, #908, #931, #853, #869, #912 and #909, so a name that is new is not thereby the piece's: every file with a failure ran ALONE on the branch, every file red alone on the branch ran on a disposable copy of main `4b116f07a` (red there as well, with the same counts: main's), and every new name passes alone on the branch.
- **Sweep:** once, 72 passed, 1 failed (422.04s). The failure is `playbooks/eval-47-tabs-viewport-misc.yaml`, the one known on main (#344), read above.
- **Mutations:** 12 of 12 killed BY ROWS in w1 (20:52:08 to 21:06:51 on `3611cde90`, the head that lands), each in a run that ended whole. No file of code and no file of rows changed after the walk.
- **Typechecks:** typecheck:src exit 0 at 21:57:43; typecheck:test exit 0 at 21:58:02; typecheck exit 0 at 21:58:35 (under the lock in the chain; before round 1 too: M-12).
- **The readers before round 1:** 17 files, each alone on the head (M-9, M-11): 16 green; `helpful-rich-help` is red ALONE on a disposable copy of main `4b116f07a` too, the same row (M-10): main's.
- **The rows of the real client under a load of their own:** `none` as a run apart — the 9 rows of `comint-prompt-client-908.test.ts` (the row of the piece among them) and the 5 of the console ran in the suite of c1, under the load of the whole tree, and none is red there. No row of the piece reads a path on the screen (the row C-9 reads lines of code and digits), so a private folder as long as the one of the wrapper changes nothing in it; the suite of c1 ran under that folder.
- **Landing:** **Landed on main `15b01347e` on 2026-12-27 at 22:11:54**: the push `issue-948:main` without force, a
  fast-forward over `4b116f07a` (origin/main read equal to the head after it); the content check of the commits of the
  branch at exit 0 just before the push (22:11:41; `GRADE/948/logs/landing-check-content.log`); no subject of the branch
  begins with a closing keyword and names an issue, and none names #948. **#948 OPEN after the push** (read at 22:12);
  one comment then (22:12:34, https://github.com/mekkamagnus/tmax/issues/948#issuecomment-8122313733: what changed, the
  rows, the checks of the end, the points that stay open and what is out of the piece), then `gh issue close 948`:
  **#948 CLOSED at 22:12:45** (closed, completed; its timeline names the comment and the close, and no commit). The head
  that lands is `15b01347e`: the head of the take (`3611cde90`, which held the record of round 1 and the Status at 9) and
  ONE commit of papers after it (this Evidence: 58 lines of the record, and no other file). The binary of the user is
  not rebuilt by the tab and the tab is not closed
  by the tab: the lead's.
- **Where the papers are:** the scripts and the logs of the tab under `GRADE/948/` (not committed); copies at each safe
  point under `~/.cache/tmax-tabs/work-948-empty-line/papers/`.

The sections of the walk, of the chain and the Evidence were made by `GRADE/948/make-record-evidence.ts` on 2026-12-27 at
22:10 from the logs; the head at the making: `3611cde90`. The lines of the landing were written after the push.
