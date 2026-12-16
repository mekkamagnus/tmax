# RECORD-473 — the record of the run of the twelve special forms without an entry in the T-Lisp reference (#473)

The history of the rounds of `SPEC-473-special-forms-twelve-entries.md`. A section is added after
each round, and a line by finding in the table; nothing that is written is reworded, but for the
Status of a finding, which each round brings up to date. A correction is a new line that says what
it corrects. This file is never read whole in a round: a round reads the spec, the section of the
round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | before round 1 | C-2 | MEDIUM | The entry of `assert-type` said that a type written as a symbol alone is evaluated as a variable; the code takes a symbol as it is (`evaluator.ts`, `evalAssertType`: `if (typeExpr.type === "symbol") typeArg = typeExpr`). Found by row 3 of the test, on the line `(assert-type 1 no-such-type-473)`, which the interpreter answered "Assertion failed: expected type no-such-type-473, but got number". | fixed before round 1 |

## Measured before round 1

What was measured to write the spec, on `main` `19e14709`, each line by the command or the script
that made it. The scripts and the logs are under `GRADE/473/` (not committed).

| What was measured | By what | What was observed |
|---|---|---|
| The names of the table of the special forms | `GRADE/473/census.ts`: the keys of `SPECIAL_FORMS`, lines 66 to 110 of `src/tlisp/evaluator/special-form-dispatch.ts` | 33 |
| The entry of each of the 33 in `tlisp.texinfo` | the same script: every line `@deffn … NAME` | 15 of the kind Special Form; 6 of the kind Function (`setq` 1383, `current-module` 7234, `provide` 7359, `featurep` 7363, `require` 7367, `assert-error` 10739); 12 without one — the twelve of the issue |
| The calls of each name in the files `*.tlisp` under `src/tlisp/core` (159 files) | the same script: `(NAME` followed by a space, a tab or `)`, comments included | the twelve: `and` 627, `or` 400, `let*` 278, `condition-case` 183, `while` 162, `dolist` 103, `when` 45, `unless` 20, `return-from` 6, `async-let` 0, `assert-type` 0, `unwind-protect` 0; in all 1,824. No name of the table is also defined by a `(defun NAME` there |
| What the interpreter gives for forms of the twelve: 223 on the synchronous evaluator (41 + 53 + 9 + 26 + 91 + 3 in the six files) and 194 on the asynchronous one (41 + 53 + 9 + 91: files 1, 2, 3 and 5) | `GRADE/473/probe.test.ts` on the files `forms-1.tlisp` to `forms-6.tlisp`, a fresh editor by block (`probe-1-sync.log` to `probe-6-sync.log`, `probe-1-async.log`, `probe-2-async.log`, `probe-3-async.log`, `probe-5-async.log`); a form on several lines is cut by this probe, which reads a line at a time: the test alone reads those | the notes `GRADE/473/notes-forms.md`: every value and every message of an error that the entries show. The two evaluators gave the same answer on the 94 forms of files 1 and 2, and on all of file 5 save its three lines of `async-let`, which the synchronous one does not know |
| The test is red before the entries | `test/unit/tlisp-reference-473.test.ts` on the manual of `main` (`GRADE/473/red-1.log`) | 0 pass, 3 fail: "no entry @deffn Special Form for: and, or, when, unless, while, let*, dolist, condition-case, unwind-protect, return-from, async-let, assert-type"; 0 head compared; 0 checked line |
| The test is green after the entries | the same file on the manual with the twelve entries (`GRADE/473/green-2.log`) | 3 pass, 0 fail |
| The rows of `special-forms-428.test.ts` on the manual with the twelve entries | the file alone (`GRADE/473/test-428-first.log`, then `test-428-third.log`) | 16 pass, 3 fail at first: the count 21, the names in brackets, and the page of the help search for `defun` (three lines more, by examples that defined functions with `defun`). The examples of `return-from` were written with a `lambda` (Q-5): the third row holds again. After the change of the two rows: 19 pass, 0 fail (`test-special-forms-428.test.ts-end1.log`) |
| The lines of `tlisp.texinfo` that hold the word `defun` | `grep -c defun` | 9 on `main`, 9 with the twelve entries |
| The branch put on `main` `1a91795d` before its first push (39 commits had come: the engine of RFC-056, with pages in the two manuals); the two tests on `b391a661`, the head of the record before round 1 | `test/unit/tlisp-reference-473.test.ts` and `test/unit/special-forms-428.test.ts`, each alone (`GRADE/473/test-tlisp-reference-473.test.ts-pre2.log`, `test-special-forms-428.test.ts-pre2.log`) | 3 pass, 0 fail; 19 pass, 0 fail. The rebase stopped once, on `docs/tmax/tlisp.info` alone: the source had merged by itself (no marker, the twelve entries there), and the `.info` was built again from it (`GRADE/473/rebase-pre1.log`) |
| The committed `.info` on `b391a661` | the recipe of the Makefile, `makeinfo --no-split`, on a copy of the two sources (`GRADE/473/info-pre2.log`) | `tlisp.info`: byte for byte the build of `tlisp.texinfo` (528,367 bytes); `tmax.info` too (86,994 bytes); the build makes one file by manual |
| The typecheck of the tests on `b391a661` | `bun run typecheck:test` (`GRADE/473/typecheck-test-pre2.log`) | exit 0, no line of error |
