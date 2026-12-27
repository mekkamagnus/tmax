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

