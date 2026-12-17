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

## Round 1 — <date>

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
