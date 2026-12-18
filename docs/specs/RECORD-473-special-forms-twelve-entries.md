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
| F-1 | before round 1 | C-2 | MEDIUM | The entry of `assert-type` said that a type written as a symbol alone is evaluated as a variable; the code takes a symbol as it is (`evaluator.ts`, `evalAssertType`: `if (typeExpr.type === "symbol") typeArg = typeExpr`). Found by row 3 of the test, on the line `(assert-type 1 no-such-type-473)`, which the interpreter answered "Assertion failed: expected type no-such-type-473, but got number". | fixed before round 1, closed round 1; round 2 read it resolved|; closed round 3 |
| F-2 | 1 | C-2 | HIGH | The entry of `assert-type` said that the value is evaluated first: the code reads the type first, and a bad type keeps the value from being evaluated (`evaluator.ts`, `evalAssertType`). | fixed after round 1, closed round 2|; closed round 3 |
| F-3 | 1 | C-2 | HIGH | The entry of `condition-case` said that no other condition matches: the strings `"error"` and `"t"` and the Boolean true match as well as the symbols. | fixed after round 1; closed round 3 |
| F-4 | 1 | C-2 | HIGH | The entry of `dolist` said that its variable is not bound after the loop: a binding of the outside that it hides is seen again after the loop. | fixed after round 1, closed round 2|; closed round 3 |
| F-5 | 1 | C-2 | HIGH | The entry of `async-let` said that the names that need the asynchronous mode work inside the form: they work in the forms the asynchronous evaluator runs itself, and not in `when`, `unless`, `and`, `or`, `dolist`, `unwind-protect`, `condition-case` or a call through `funcall`. | fixed after round 1; closed round 3 |
| F-6 | 1 | C-2 | MEDIUM | The entry of `async-let` said "side by side" and named no error of a binding: the values are evaluated one after the other in the environment outside the form; the errors of the bindings carry the word `let`. | fixed after round 1; closed round 3 |
| F-7 | 1 | C-2 | MEDIUM | The entry of `assert-type` did not say that anything after the type is not read, nor how the symbol named `nil` is written (`(intern "nil")`). | fixed after round 1, closed round 2|; closed round 3 |
| F-8 | 1 | C-2 | MEDIUM | The entry of `condition-case` named neither the errors of a clause that is not a list and of a condition that is a number, nor that a parameter list that is not a list is passed over. | fixed after round 1; closed round 3 |
| F-9 | 1 | C-2 | MEDIUM | The entry of `dolist` named none of the four errors of its binding specification, nor that what follows the list in `(var list)` is not evaluated. | fixed after round 1, closed round 2|; closed round 3 |
| F-10 | 1 | C-2 | MEDIUM | The entry of `return-from` named neither the error of a missing name nor that of a name that is not a symbol, nor that anything after the value is not read, nor that an error in the value is the answer first. | fixed after round 1; closed round 3 |
| F-11 | 1 | C-2 | MEDIUM | The entries of `and` and of `or` did not say that the Boolean false is given as false though it prints as nil. | fixed after round 1; closed round 3 |
| F-12 | 1 | C-2 | MEDIUM | The row 3 of the test counted parentheses inside strings and took the first semicolon for a comment; it looked for the checked value twice. | fixed after round 1; closed round 3 |
| F-13 | 1 | C-2 | MEDIUM | The row 3 compared printed answers only (false and nil alike, the variant of an error unseen); a checked line could be lost; nothing made each entry have text before its example. | fixed after round 1 in part; the rest is F-24, F-25 and F-26 of round 2; fixed after round 2|; closed round 3 |
| F-14 | 1 | C-1 | MEDIUM | The census called its count the calls of the forms and missed a call whose name ends its line: 13 of the twelve, one of `unwind-protect` (`src/tlisp/core/completion/minibuffer.tlisp`). | fixed after round 1; closed round 3 |
| F-15 | 1 | C-1 | MEDIUM | The spec said that every number of the census stands in the record, and the count of the files of tests did not. | fixed after round 1; closed round 3 |
| F-16 | 1 | C-2 | LOW | The entry of `unwind-protect` said "one that throws" without naming `return-from`. | fixed after round 1, closed round 2|; closed round 3 |
| F-17 | 1 | C-2 | LOW | The overview of the test did not say that a statement with no checked value is run and must succeed; its rule was a look at the first letters of the answer. | fixed after round 1; closed round 3 |
| F-18 | 1 | C-1 | LOW | The record named the commit `b391a661` without its subject. | fixed after round 1; closed round 3 |
| F-19 | 2 | C-2 | HIGH | The entry of `async-let` said that a call through `funcall` is evaluated synchronously: the arguments of the call are evaluated and waited for by the asynchronous evaluator; only the function given is called synchronously. Measured: `(async-let () (funcall (lambda (x) x) (make-promise (lambda () 3))))` gives 3. | fixed after round 2; closed round 3 |
| F-20 | 2 | C-2 | HIGH | The entry of `return-from` said that the form stops the function in front: the default of an optional parameter is evaluated before the body of its function is entered, and a return there escapes that function. Measured: `(funcall (lambda (&optional (x (return-from early 7))) x))` gives the error of a form with no enclosing function. | fixed after round 2; closed round 3 |
| F-21 | 2 | C-2 | MEDIUM | The entry of `async-let` did not say that a promise is waited for in a binding value and in the value a function gives. Measured: `(async-let ((p (make-promise (lambda () 5)))) p)` gives 5. | fixed after round 2; closed round 3 |
| F-22 | 2 | C-2 | MEDIUM | The entry of `async-let` gave the error of a synchronous evaluation as a certainty: a synchronous evaluation takes the form for the call of a function of that name, and the error stands when no function has it. | fixed after round 2; closed round 3 |
| F-23 | 2 | C-2 | MEDIUM | The entry of `condition-case` defined a clause otherwise than the code reads it: a clause is a list of at least two elements, its condition a symbol, a string or the Boolean true, and its second element must be there and need not be a list. | fixed after round 2; closed round 3 |
| F-24 | 2 | C-2 | MEDIUM | The row 1 of the test let the text that follows an example pass for a text before it. Part of F-13. | fixed after round 2; closed round 3 |
| F-25 | 2 | C-2 | MEDIUM | The row 3 still compared printed answers only: the variant of an error and the type of a value (false and nil) could change unseen. Part of F-13. | fixed after round 2; closed round 3 |
| F-26 | 2 | C-2 | MEDIUM | The row 3 let two statements on one line pass when the first was a `defvar`: the interpreter runs every form of the text. Part of F-13. | fixed after round 2; closed round 3 |
| F-27 | 2 | C-1 | MEDIUM | Q-2 of the spec said "the fifteen entries that were there" of the chapter: the chapter held twelve of the kind Special Form; fifteen is the count in the whole manual. | fixed after round 2; closed round 3 |
| F-28 | 2 | C-1 | MEDIUM | The census of the spec named "finding 13 of round 1" for the calls at the end of a line: its ID is F-14. | fixed after round 2; closed round 3 |
| F-29 | 2 | C-2 | LOW | An example of `condition-case` showed a handler failing with the error of the body itself, which proves nothing: the handler now fails with another error. | fixed after round 2; closed round 3 |
| F-30 | 2 | C-2 | LOW | A comment of the test said that a missing mark is `undefined`: it is `-1`. | fixed after round 2; closed round 3 |
| F-31 | 2 | C-1 | LOW | Q-5 of the spec said that four tests count the lines that hold `defun`: three count them, and the fourth compares the page of the help search with its record. | fixed after round 2; closed round 3 |
| F-32 | 3 | C-2 | MEDIUM | The row 3 of the test refused two statements on one line when the statement stood on ONE line only: on the last line of a statement on several lines a second statement was not seen, and the interpreter runs every form of a text. | fixed after round 3, not graded |
| F-33 | 3 | C-2 | LOW | The entry of `condition-case` named the condition twice (`t` and the Boolean true: `t` is the Boolean true in this dialect) and left the string to be guessed. Measured: the condition `"t"` matches. | fixed after round 3, not graded |
| F-34 | 3 | C-2 | LOW | The entries of `while` and of `let*` said nothing of the asynchronous evaluator, which runs both itself. Measured: a promise given by the test of `while` is waited for. | fixed after round 3, not graded |
| F-35 | 3 | C-2 | LOW | The entry of `async-let` gave seven forms as the whole class of those the evaluator does not run itself. | fixed after round 3, not graded |
| F-36 | 3 | C-2 | LOW | An example of `async-let` showed an error of `make-promise` of which the entry said nothing. | fixed after round 3, not graded |
| F-37 | 3 | C-2 | LOW | The entries of `and` and of `or` did not say that `json-encode` is how the reader tells the Boolean false from nil. | fixed after round 3, not graded |
| F-38 | 3 | C-1 | LOW | The comment of the row S-3 of the test of #428 was cut in the middle of a sentence. | fixed after round 3, not graded |
| F-39 | 3 | C-1 | LOW | Two rows of the measures of this record opened a backtick before `(NAME` and never closed it (the sentence came from the script of the census). | fixed after round 3, not graded |
| F-40 | 3 | C-2 | LOW | The overview of the test said that a name added to the table without an entry is seen: it was seen by the pinned count 33 alone. The row 1 now asks an entry of every name of the table, save the six that have one of the kind Function. | fixed after round 3, not graded |
| F-41 | the chain of the end | C-5 | MEDIUM | The row "F1-10 (SPEC-428) … the page of a form without an entry has one span, the title of the page" of `test/unit/help-page-faces.test.ts` (the test of #423) took `when` for a form the manual has no entry for: it failed in the full unit suite of the chain, by name against `main`. Found by the suite, not by a round. | fixed before the Evidence, not graded |

A correction (round 1, F-18): the commit `b391a661` named above is `docs(specs): SPEC-473 and RECORD-473 — the twelve special forms without an entry: the spec, and the record before round 1`.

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
| What the interpreter gives for the findings of round 1 (files `forms-7.tlisp`, `forms-9.tlisp`: 21 + 3 forms, synchronous; `forms-8.tlisp`: 17 forms, asynchronous) | `GRADE/473/probe.test.ts` (`probe-7-sync.log`, `probe-8-async.log`, `probe-9-sync.log`) | round 1. Each HIGH and each MEDIUM on a form holds: the type of `assert-type` is read before its value (`(assert-type no-such-variable-473 "number")` gives the error of the type); `condition-case` matches `"error"`; a name of the outside hidden by the variable of `dolist` is seen again (`outer`); inside `async-let` `make-promise` gives 3 in the body, under `if`, `cond`, `let`, `let*`, `progn` and a lambda in place, and its error under `when`, `unless`, `and`, `or`, `dolist`, `unwind-protect`, `condition-case` and `funcall`; `(json-encode (and false 7))` gives `"false"` and `(json-encode (and nil 7))` gives `"null"` |
| The calls of the twelve in the core by the search widened to a call whose name ends its line | `GRADE/473/census.ts 19e14709` in the tree of `main` `1a91795d` (`GRADE/473/census.md`, `census-r1.log`) | round 1. In all 1915; 13 are calls whose name ends its line, not counted before. The calls in the core. 165 files `*.tlisp` under `src/tlisp/core`; an occurrence is `(NAME` followed by a space, a tab, a closing parenthesis or the end of its line, comments included. Of these, 13 are calls of the twelve whose name ends its line: the search before round 1 did not count them. The twelve: `and` 659, `or` 415, `let*` 280, `condition-case` 194, `while` 167, `dolist` 124, `when` 46, `unless` 23, `return-from` 6, `unwind-protect` 1, `async-let` 0, `assert-type` 0; in all 1915. No name of the table is also defined by a `(defun NAME` in the core: true (0 for each). |
| The files `*.test.ts` of `test/unit` that hold a call of the twelve | the same script | round 1. The files of tests. 520 files `*.test.ts` under `test/unit`; a file is counted when it holds `(NAME` as above. The twelve: `or` 23, `and` 22, `condition-case` 13, `when` 12, `while` 10, `dolist` 8, `async-let` 6, `let*` 5, `unless` 5, `return-from` 5, `unwind-protect` 2, `assert-type` 1. |
| The tests after the fix of round 1 | `test/unit/tlisp-reference-473.test.ts` and `test/unit/special-forms-428.test.ts`, each alone (`test-tlisp-reference-473.test.ts-r1.log`, `test-special-forms-428.test.ts-r1.log`) | round 1. 3 pass, 0 fail; 19 pass, 0 fail |
| The teeth of the row 3 of the test | four mutations of the manual, each on a copy put back after (`witness-checker.ts`; `witness-<id>.log`) | round 1. Each is seen: `a-no-checked` (2 rows fail), `b-false-as-null` (1 row fail), `c-other-value` (1 row fail), `d-defvar-fails` (1 row fail) |
| What the interpreter gives for the findings of round 2 (`forms-10.tlisp`: 5 forms, asynchronous; `forms-11.tlisp`: 5 forms, synchronous) | `GRADE/473/probe.test.ts` (`probe-10-async.log`, `probe-11-sync.log`) | round 2. The two HIGH and the MEDIUM on the promises hold: the arguments of `funcall` are awaited (`3`); a promise is resolved in a binding (`5`) and in the values of a list (`(1 2)`); a `return-from` in the default of an optional parameter escapes (`return-from: 'early' has no enclosing function`); a handler that fails with another error gives that error |
| The page of the help of `async-let` (`GRADE/473/page.test.ts`) | `PAGE_FORM=async-let` (`page-async-let.log`) | round 2. The page puts its brackets on every occurrence of the name of a function, in the messages of the errors of the examples too: `make-promise` nine times |
| The tests after the fix of round 2 | `test/unit/tlisp-reference-473.test.ts` and `test/unit/special-forms-428.test.ts`, each alone (`test-tlisp-reference-473.test.ts-r2.log`, `test-special-forms-428.test.ts-r2.log`) | round 2. 3 pass, 0 fail; 19 pass, 0 fail |
| The teeth the row 3 gained in round 2 | three mutations of the manual, each on a copy put back after (`witness-checker-2.ts`; `witness-<id>.log`) | round 2. Each is seen: `e-two-on-a-line` (1 row fail), `f-false-and-nil-swapped` (1 row fail), `g-text-after-example` (1 row fail) |
| The types of the 106 answers of the checked lines, pinned in `test/fixtures/tlisp-reference-473/answers.json` | written by the row 3 itself (`TMAX_473_WRITE_ANSWERS=1`: `test-r2-write.log`), then read | round 2. 63 values (16 nil, 12 boolean, 22 number, 7 string, 4 list, 2 symbol); 43 errors (16 SyntaxError, 12 TypeError, 8 UndefinedSymbol, 5 RuntimeError, 2 ArithmeticError) |
| What the interpreter gives for two findings of round 3 (`forms-12.tlisp`: 3 forms in one block, asynchronous; `forms-13.tlisp`: 2 forms, synchronous) | `GRADE/473/probe.test.ts` (`probe-12-async.log`, `probe-13-sync.log`) | round 3. A promise given by the test of `while` is waited for by the asynchronous evaluator (the loop ends at 2); the conditions `"t"` and `"error"` match |
| The tests after the fix of round 3 | `test/unit/tlisp-reference-473.test.ts` and `test/unit/special-forms-428.test.ts`, each alone (`test-tlisp-reference-473.test.ts-r3.log`, `test-special-forms-428.test.ts-r3.log`) | round 3. 3 pass, 0 fail; 19 pass, 0 fail |
| The two teeth the test gained after round 3 | two mutations, on copies put back after (`witness-checker-3.ts`; `witness-<id>.log`) | round 3. Each is seen: `h-second-on-last-line` (1 row fail), `i-34th-form` (1 row fail) |
| The types of the 107 answers of the checked lines, pinned again after the examples changed | the row 3 itself (`TMAX_473_WRITE_ANSWERS=1`: `test-r3-write.log`); one line more than in round 2 | round 3. 64 values and 43 errors, by their type and their variant as in round 2, and one value more: a string |

## Round 1 — 2026-12-17

- **Head:** `30bedbd9`, `docs(specs): SPEC-473 — the decisions of the user on the four questions: "All first options"; the five points under Open are DECIDED`. **Grader:** codex.
- **Verdict:** C-1 MET; C-2 NOT MET; C-3 MET (record); C-4 MET (record); C-5 MET (record); C-6 MET (record). `GRADE: 6/10`. Seventeen findings: 4 HIGH, 10 MEDIUM, 3 LOW (F-2 to F-18). The whole verdict: `GRADE/473/round-1/grade.md`.
- **Coach:** `none` (the coach runs after round 2 only).
- **Classes:** (1) four sentences that contradicted the code: an order of evaluation, the conditions that match, the scope of a variable after a loop, and where the asynchronous mode holds (F-2 to F-5); (2) cases and errors an entry left out (F-6 to F-11, F-16); (3) the checker of the examples: strings and comments, printed answers, a checked line that could be lost, statements without a checked value (F-12, F-13, F-17); (4) the census and the record: calls at the end of a line, the files of tests, a sha without its subject (F-14, F-15, F-18). Each finding was measured before the fix (`GRADE/473/probe-7-sync.log`, `probe-8-async.log`, `probe-9-sync.log`).
- **Fix:** by class. (1) and (2) the twelve entries written again from the measures: the commit `ddcbd5d8`, `docs(tlisp): #473 — round 1: the twelve entries say what the code does, each case and each error named` (103 checked lines, each run by the test); (3) the commit `e2689723`, `test(manuals): #473 — round 1: the row 3 reads strings and comments as the interpreter does, counts the checked lines of each entry, and lets only a defvar run without a checked line`; the list of the names in brackets of the row S-3 of the test of #428 follows the entries: `019b33e2`, `test(manuals): #473 — round 1: special-forms-428 S-3: the names in brackets on the pages are those the entries say now`; (4) the census of the spec: `998a61f5`, `docs(specs): SPEC-473 — round 1: the census counts a call whose name ends its line, and names the files of tests`; the rows of this table and the correction above. One thing found on the way and kept out of the entries on purpose: a word in brackets in the text of an entry is taken by the page of the help for the name of a function, so the entry of `return-from` says the error of a missing name without quoting its message, which holds `[value]`.
- **Tokens (bytes / 4):** prompt 10,078, spec 2,445, verdict 4,212, coach 0.

## Round 2 — 2026-12-17

- **Head:** `01acbf2a`, `docs(specs): RECORD-473 — round 1 gave 6 of 10 (codex): seventeen findings, their measures, the fix by class, the tokens`. **Grader:** codex.
- **Verdict:** C-1 MET; C-2 NOT MET; C-3 MET (record); C-4 MET (record); C-5 MET (record); C-6 MET (record). `GRADE: 8/10`. Thirteen findings: 2 HIGH, 8 MEDIUM, 3 LOW (F-19 to F-31). The verdict says that F-1, F-2, F-4, F-7, F-9 and F-16 are resolved, and that F-13 is resolved in part only. The whole verdict: `GRADE/473/round-2/grade.md`.
- **Coach:** codex, one line by finding (13 lines; their rows are F-19 to F-31 of the table above). Its whole answer: `GRADE/473/round-2/COACH.md`.
- **Classes:** (1) two sentences wider than the code: the boundary of `funcall` inside `async-let`, and a `return-from` in the default of an optional parameter (F-19, F-20); (2) what the entries leave out or say loosely: the promises `async-let` waits for, its error under a synchronous evaluation, the clause of `condition-case`, an example that proves nothing (F-21 to F-23, F-29); (3) the checker: the text before an example, the type of an answer and the variant of an error, two statements on one line, a comment (F-24 to F-26, F-30); (4) three points of the spec (F-27, F-28, F-31). Each finding of (1) and (2) was measured before the fix (`GRADE/473/probe-10-async.log`, `probe-11-sync.log`).
- **Fix:** by class. (1) and (2) the entries of `async-let`, `return-from` and `condition-case` written again from the measures: the commit `3968d119`, `docs(tlisp): #473 — round 2: async-let says what is waited for and where the asynchronous mode holds; return-from, the default of an optional parameter; condition-case, what a clause is` (106 checked lines); (3) the commit `b58836ca`, `test(manuals): #473 — round 2: the row 3 pins the type of each answer and the variant of each error; the text of an entry is read before its example; two statements on one line are refused`; the list of the names in brackets of the row S-3 of the test of #428 follows the page: `d16a0b21`, `test(manuals): #473 — round 2: special-forms-428 S-3: make-promise stands nine times in brackets on the page of async-let`; (4) the spec: `2e9c08f7`, `docs(specs): SPEC-473 — round 2: three points said exactly (Q-2, Q-5, and the finding the census correction names)`; the statuses and the rows of this record.
- **Tokens (bytes / 4):** prompt 13,484, spec 2,579, verdict 5,603, coach 1,087.

## Round 3 — 2026-12-17

- **Head:** `359f88b0`, `docs(specs): RECORD-473 — round 2 gave 8 of 10 (codex): thirteen findings, the coach, their measures, the fix by class, the tokens`. **Grader:** glm-5.4[1m] (a change of grader: codex for rounds 1 and 2; codex answered its limit at the probe before this round).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET (record); C-4 MET (record); C-5 MET (record); C-6 MET (record). `GRADE: 9/10`. "No HIGH: no sentence of the twelve entries is false of the code." Nine findings: 1 MEDIUM, 8 LOW (F-32 to F-40). The loop stops at its first 9. The whole verdict: `GRADE/473/round-3/grade.md`.
- **Coach:** `none` (the coach runs after round 2 only).
- **Classes:** (1) the checker: a second statement on the last line of a statement on several lines, and a form added to the table (F-32, F-40); (2) what the entries leave out or say twice: the conditions of `condition-case`, the asynchronous evaluator in `while` and `let*`, the class of the forms `async-let` does not run itself, the function `make-promise` wants, the part of `json-encode` (F-33 to F-37); (3) a comment of the test of #428, two backticks of this record (F-38, F-39).
- **Fix:** AFTER the grade, and NOT graded, as a fix that follows a 9: (1) the commit `87d397db`, `test(manuals): #473 — after round 3 (9 of 10): the row 3 sees a second statement on the last line of a statement on several lines; the row 1 asks an entry of every form of the table`; (2) the commit `dfd30901`, `docs(tlisp): #473 — after round 3 (9 of 10): nine small corrections of the twelve entries, not graded` (107 checked lines), each new sentence measured first (`GRADE/473/probe-12-async.log`, `probe-13-sync.log`); (3) the commit `51e74a16`, `test(manuals): #473 — after round 3: special-forms-428 S-3: json-encode three times on the page of and and twice on that of or; its comment in whole sentences`, and the two backticks closed in the two rows of the measures (F-39; no number changed). The statuses: every finding of C-1 and of C-2 is closed by this round, which met both.
- **Tokens (bytes / 4):** prompt 15,027, spec 2,644, verdict 3,068, coach 0.

## The rebase before the chain of the end — 2026-12-17

Before the chain of the end the branch was put on `main` `baf2591e` (it began from `1a91795d`; 42 commits had come, and three of them touch `docs/tmax/tlisp.texinfo`). The rebase stopped four times, each on `docs/tmax/tlisp.info` alone: the source of the manual had merged by itself each time (no marker; the twelve entries there), and the `.info` was built again from it (`GRADE/473/rebase.log`). The head is `a0e6cdab`.

A rebase renames the commits of a branch. The sha of each commit named above (the heads of the rounds and the commits of the fixes) is the sha before; here is each beside its sha now, with its subject (`GRADE/473/shas-before-rebase.txt`):

- `1230bbd9` is now `61a42918` ("test(manuals): #473 — the three rows: each of the twelve special forms has its entry, its head is the signature of the table, and each checked line of its example gives what the entry says")
- `57767622` is now `51170c78` ("docs(tlisp): #473 — the twelve special forms have their entry in the chapter Special Forms, with tlisp.info")
- `4eb8c34d` is now `690a02db` ("test(manuals): #473 — special-forms-428: the two rows that pinned the absence of the twelve say the new truth")
- `b391a661` is now `53f0f5c8` ("docs(specs): SPEC-473 and RECORD-473 — the twelve special forms without an entry: the spec, and the record before round 1")
- `13873a7d` is now `724f2b64` ("docs(specs): RECORD-473 — before round 1: the measures taken after the branch was put on main 1a91795d")
- `30bedbd9` is now `af67531d` ("docs(specs): SPEC-473 — the decisions of the user on the four questions: "All first options"; the five points under Open are DECIDED")
- `ddcbd5d8` is now `bfaf5908` ("docs(tlisp): #473 — round 1: the twelve entries say what the code does, each case and each error named")
- `e2689723` is now `bb677fd3` ("test(manuals): #473 — round 1: the row 3 reads strings and comments as the interpreter does, counts the checked lines of each entry, and lets only a defvar run without a checked line")
- `019b33e2` is now `30e1f2ed` ("test(manuals): #473 — round 1: special-forms-428 S-3: the names in brackets on the pages are those the entries say now")
- `998a61f5` is now `109de183` ("docs(specs): SPEC-473 — round 1: the census counts a call whose name ends its line, and names the files of tests")
- `01acbf2a` is now `5b45bc94` ("docs(specs): RECORD-473 — round 1 gave 6 of 10 (codex): seventeen findings, their measures, the fix by class, the tokens")
- `3968d119` is now `388e7b86` ("docs(tlisp): #473 — round 2: async-let says what is waited for and where the asynchronous mode holds; return-from, the default of an optional parameter; condition-case, what a clause is")
- `b58836ca` is now `c20526e2` ("test(manuals): #473 — round 2: the row 3 pins the type of each answer and the variant of each error; the text of an entry is read before its example; two statements on one line are refused")
- `d16a0b21` is now `81d862d8` ("test(manuals): #473 — round 2: special-forms-428 S-3: make-promise stands nine times in brackets on the page of async-let")
- `2e9c08f7` is now `916321f2` ("docs(specs): SPEC-473 — round 2: three points said exactly (Q-2, Q-5, and the finding the census correction names)")
- `359f88b0` is now `aa5a4e1f` ("docs(specs): RECORD-473 — round 2 gave 8 of 10 (codex): thirteen findings, the coach, their measures, the fix by class, the tokens")
- `dfd30901` is now `5a84f4a1` ("docs(tlisp): #473 — after round 3 (9 of 10): nine small corrections of the twelve entries, not graded")
- `87d397db` is now `230de65b` ("test(manuals): #473 — after round 3 (9 of 10): the row 3 sees a second statement on the last line of a statement on several lines; the row 1 asks an entry of every form of the table")
- `51e74a16` is now `38eb5c6b` ("test(manuals): #473 — after round 3: special-forms-428 S-3: json-encode three times on the page of and and twice on that of or; its comment in whole sentences")
- `1e193204` is now `a0e6cdab` ("docs(specs): RECORD-473 — round 3 gave 9 of 10 (glm-5.4[1m]): the loop stops at its first 9; nine findings fixed after the grade, not graded")

**Checked on the rebased head `a0e6cdab`** (before the chain of the end ran there): `test/unit/tlisp-reference-473.test.ts` 3 pass, 0 fail and `test/unit/special-forms-428.test.ts` 19 pass, 0 fail, each alone (`GRADE/473/test-tlisp-reference-473.test.ts-rebased.log`, `test-special-forms-428.test.ts-rebased.log`); `tlisp.info` (538,710 bytes) and `tmax.info` byte for byte the build of their sources (`info-rebased.log`); nine lines holding `defun` in the manual, as on `main`.

A first attempt of the chain of the end had begun on the head before the rebase (`1e193204`: its logs are those of the tag `end1`); it was stopped after its four typechecks and eighteen of the files that read the manual, because the evidence must be made on the head that lands. The chain of the end is the tag `end2`, on `a0e6cdab`.

## The chain of the end — 2026-12-18

The chain of the end ran on `c841de8d` (the tag `end2`): its runs are told in the Evidence. Its full unit suite failed, **by name against the suite of the tree of `main`, three rows that `main` does not fail**: the row F1-10 of the test of #423 (F-41: this row's doing), and two rows of `Server observability` ("connect-frame registers TUI client and frame metadata", "status returns daemon metadata and no frames before TUI connects"). The two files were run ALONE behind the gate (`alone-help-page-faces-end2.log`, `alone-server-observability-end2.log`, 2026-12-18 at 01:16): the faces 16 pass, 0 fail with the fix; the server 5 pass, 0 fail in 2.73 s.

- **Fix of F-41:** the commit `4ed0d60f`, `test(manuals): #473 — help-page-faces: no form is without an entry any more: the second half of the row F1-10 of SPEC-428 is gone`; the Goal of the spec names that third row: the commit `5236a92e`, `docs(specs): SPEC-473 — the Goal says what the test asks since round 3, and the third row of a test that pinned the absence of the twelve`. Not graded: the loop had stopped at its 9.
- **What follows:** the head that lands differs from `c841de8d` by that one test file and by `docs/specs/`. So the typecheck of the tests and the full unit suite are made AGAIN on the head that lands (the tag `end3`); the runs that file cannot touch stay those of `end2`.

## The second rebase before the chain of the end — 2026-12-18

After the first chain of the end and its read, `main` had moved again: from `baf2591e` to `b2d85d64` (21 commits: the landing of #503, which touches `src/`, thirteen tests and `docs/tmax/tlisp.texinfo`). The evidence must be made on the head that lands, so the branch was rebased a second time. The rebase stopped four times, each on `docs/tmax/tlisp.info` alone (the source had merged by itself, the twelve entries there), and the `.info` was built again from it (`GRADE/473/rebase-2.log`); `test/unit/special-forms-428.test.ts`, touched by both sides, merged by itself. The head is `7c8c2217`.

The sha of each commit before this second rebase beside its sha now, with its subject (`GRADE/473/shas-before-rebase-2.txt`):

- `61a42918` is now `a717b483` ("test(manuals): #473 — the three rows: each of the twelve special forms has its entry, its head is the signatur")
- `51170c78` is now `ea008aee` ("docs(tlisp): #473 — the twelve special forms have their entry in the chapter Special Forms, with tlisp.info")
- `690a02db` is now `cd3e4043` ("test(manuals): #473 — special-forms-428: the two rows that pinned the absence of the twelve say the new truth")
- `53f0f5c8` is now `5318f81b` ("docs(specs): SPEC-473 and RECORD-473 — the twelve special forms without an entry: the spec, and the record bef")
- `724f2b64` is now `20279a0a` ("docs(specs): RECORD-473 — before round 1: the measures taken after the branch was put on main 1a91795d")
- `af67531d` is now `eb205b12` ("docs(specs): SPEC-473 — the decisions of the user on the four questions: "All first options"; the five points ")
- `bfaf5908` is now `323d8029` ("docs(tlisp): #473 — round 1: the twelve entries say what the code does, each case and each error named")
- `bb677fd3` is now `2360d52e` ("test(manuals): #473 — round 1: the row 3 reads strings and comments as the interpreter does, counts the checke")
- `30e1f2ed` is now `eb9ecfa5` ("test(manuals): #473 — round 1: special-forms-428 S-3: the names in brackets on the pages are those the entries")
- `109de183` is now `80478dc4` ("docs(specs): SPEC-473 — round 1: the census counts a call whose name ends its line, and names the files of tes")
- `5b45bc94` is now `9c6e17ea` ("docs(specs): RECORD-473 — round 1 gave 6 of 10 (codex): seventeen findings, their measures, the fix by class, ")
- `388e7b86` is now `ce9617b5` ("docs(tlisp): #473 — round 2: async-let says what is waited for and where the asynchronous mode holds; return-f")
- `c20526e2` is now `3b851af5` ("test(manuals): #473 — round 2: the row 3 pins the type of each answer and the variant of each error; the text ")
- `81d862d8` is now `5f3f32ab` ("test(manuals): #473 — round 2: special-forms-428 S-3: make-promise stands nine times in brackets on the page o")
- `916321f2` is now `f15042c6` ("docs(specs): SPEC-473 — round 2: three points said exactly (Q-2, Q-5, and the finding the census correction na")
- `aa5a4e1f` is now `69d6a0bd` ("docs(specs): RECORD-473 — round 2 gave 8 of 10 (codex): thirteen findings, the coach, their measures, the fix ")
- `5a84f4a1` is now `15043d5d` ("docs(tlisp): #473 — after round 3 (9 of 10): nine small corrections of the twelve entries, not graded")
- `230de65b` is now `b2f93ea8` ("test(manuals): #473 — after round 3 (9 of 10): the row 3 sees a second statement on the last line of a stateme")
- `38eb5c6b` is now `ff7853a2` ("test(manuals): #473 — after round 3: special-forms-428 S-3: json-encode three times on the page of and and twi")
- `a0e6cdab` is now `b4fe28e6` ("docs(specs): RECORD-473 — round 3 gave 9 of 10 (glm-5.4[1m]): the loop stops at its first 9; nine findings fix")
- `c841de8d` is now `d3caf2dc` ("docs(specs): RECORD-473 — the rebase before the chain of the end: the twenty commits renamed, and the checks o")
- `4ed0d60f` is now `b2c046a0` ("test(manuals): #473 — help-page-faces: no form is without an entry any more: the second half of the row F1-10 ")
- `5236a92e` is now `23b0ac53` ("docs(specs): SPEC-473 — the Goal says what the test asks since round 3, and the third row of a test that pinne")
- `341a14aa` is now `7c8c2217` ("docs(specs): RECORD-473 — the chain of the end: the suite showed three rows new by name; one was this row's (F")

**Checked on the rebased head `7c8c2217`** before the chain of the end ran there: `tlisp-reference-473` 3 pass, 0 fail; `special-forms-428` 19 pass, 0 fail; `help-page-faces` 16 pass, 0 fail, each alone (`GRADE/473/test-<file>.test.ts-rebased2.log`); `tlisp.info` (540,087 bytes) and `tmax.info` byte for byte the build of their sources (`info-rebased2.log`); nine lines holding `defun` in the manual.

**So the chain of the end is made AGAIN on `7c8c2217`** (the label `end4`): its four typechecks, the files that read a manual each alone, the full unit suite, the sweep and the check of the `.info`; the mutation run once more on it; and the suite of the tree of `main` `b2d85d64` once, for the comparison by name. The runs of the labels `end2` and `end3` stay told above and in the record of the chain: they were made on heads that do not land.

## The third rebase, and the chain made again on a quiet machine — 2026-12-18

**The third chain (the label `end4`) is not landed on.** It ran on `c01606ea` while other tabs loaded the machine (a load of 319 at its start). Its single files were all green (the 21 files of the list: 406 pass, 0 fail; the faces: 16 pass, 0 fail), its typechecks and its mutation run too, and each `.info` byte for byte the build of its source. But its full unit suite took 1769.36 s where the suite of the tree of `main` `b2d85d64`, run at 10:15 on a quiet machine, took 1037.90 s; by name it had 11 rows that `main` did not fail (rows of the real TUI client and of the server: `GRADE/473/new-by-name-end4.txt`), five of them past a limit of time and six not; and its sweep had a third failure, `embedded-save.tmax-use.ts` ("did not reach normal mode within 3000ms"), which passed in the two sweeps before. A suite and a sweep made under such a load are not the evidence of a landing.

**The third rebase.** `main` had moved from `b2d85d64` to `9e177c44` (two commits of the engine tab: `adws/engine`, `docs/` and one test of the engine; nothing under `src/`, `tmax-use/`, `bin/`, `bench/` or `docs/tmax/`). The rebase stopped at nothing (`GRADE/473/rebase-3.log`). The head is `2fe5abed`; the branch changes since `main` what it changed before, to a line (8 files changed, 1378 insertions(+), 69 deletions(-)). The sha of each commit before beside its sha now (`GRADE/473/shas-before-rebase-3.txt`):

- `a717b483` is now `6b672f3e` ("test(manuals): #473 — the three rows: each of the twelve special forms has its entry, its head is th")
- `ea008aee` is now `b7fa0044` ("docs(tlisp): #473 — the twelve special forms have their entry in the chapter Special Forms, with tli")
- `cd3e4043` is now `df0f4d43` ("test(manuals): #473 — special-forms-428: the two rows that pinned the absence of the twelve say the ")
- `5318f81b` is now `92d9429c` ("docs(specs): SPEC-473 and RECORD-473 — the twelve special forms without an entry: the spec, and the ")
- `20279a0a` is now `45a41597` ("docs(specs): RECORD-473 — before round 1: the measures taken after the branch was put on main 1a9179")
- `eb205b12` is now `1f4741e0` ("docs(specs): SPEC-473 — the decisions of the user on the four questions: "All first options"; the fi")
- `323d8029` is now `1e12d847` ("docs(tlisp): #473 — round 1: the twelve entries say what the code does, each case and each error nam")
- `2360d52e` is now `fbac8dc2` ("test(manuals): #473 — round 1: the row 3 reads strings and comments as the interpreter does, counts ")
- `eb9ecfa5` is now `1a56cf45` ("test(manuals): #473 — round 1: special-forms-428 S-3: the names in brackets on the pages are those t")
- `80478dc4` is now `f5dc5793` ("docs(specs): SPEC-473 — round 1: the census counts a call whose name ends its line, and names the fi")
- `9c6e17ea` is now `3daf49b0` ("docs(specs): RECORD-473 — round 1 gave 6 of 10 (codex): seventeen findings, their measures, the fix ")
- `ce9617b5` is now `b87324dd` ("docs(tlisp): #473 — round 2: async-let says what is waited for and where the asynchronous mode holds")
- `3b851af5` is now `356da135` ("test(manuals): #473 — round 2: the row 3 pins the type of each answer and the variant of each error;")
- `5f3f32ab` is now `7f9b1bc5` ("test(manuals): #473 — round 2: special-forms-428 S-3: make-promise stands nine times in brackets on ")
- `f15042c6` is now `b2cfbdd7` ("docs(specs): SPEC-473 — round 2: three points said exactly (Q-2, Q-5, and the finding the census cor")
- `69d6a0bd` is now `794cded4` ("docs(specs): RECORD-473 — round 2 gave 8 of 10 (codex): thirteen findings, the coach, their measures")
- `15043d5d` is now `d618230b` ("docs(tlisp): #473 — after round 3 (9 of 10): nine small corrections of the twelve entries, not grade")
- `b2f93ea8` is now `cd2ca618` ("test(manuals): #473 — after round 3 (9 of 10): the row 3 sees a second statement on the last line of")
- `ff7853a2` is now `f99f9cb6` ("test(manuals): #473 — after round 3: special-forms-428 S-3: json-encode three times on the page of a")
- `b4fe28e6` is now `7cf1994c` ("docs(specs): RECORD-473 — round 3 gave 9 of 10 (glm-5.4[1m]): the loop stops at its first 9; nine fi")
- `d3caf2dc` is now `a877920a` ("docs(specs): RECORD-473 — the rebase before the chain of the end: the twenty commits renamed, and th")
- `b2c046a0` is now `28881931` ("test(manuals): #473 — help-page-faces: no form is without an entry any more: the second half of the ")
- `23b0ac53` is now `12c58fa2` ("docs(specs): SPEC-473 — the Goal says what the test asks since round 3, and the third row of a test ")
- `7c8c2217` is now `f2e97e73` ("docs(specs): RECORD-473 — the chain of the end: the suite showed three rows new by name; one was thi")
- `c01606ea` is now `2fe5abed` ("docs(specs): RECORD-473 — the second rebase before the chain of the end made again: main b2d85d64 (t")

**So the chain is made a fourth time, on `2fe5abed` (the label `end5`), on a quiet machine, every run in one label:** the four typechecks, the mutation run, the files that read a manual each alone and the faces alone, the full unit suite, the sweep, the check of the `.info`, and the suite of the tree of `main` `9e177c44` once. Only its runs go into the Evidence.
