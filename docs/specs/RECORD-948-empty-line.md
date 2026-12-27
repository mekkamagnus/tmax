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
