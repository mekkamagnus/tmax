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

## The fourth chain (end5) and the fourth rebase — 2026-12-18

**The fourth chain (the label `end5`) ran on `052743dc`, the branch on `main` `9e177c44`.** Every run of it was made on that head, in one label: the four typechecks exit 0; the mutation run 6 of 6 killed (`mutations-end5.log`); the 22 single files green at their first pass, with no gate (0 not green: `alone-end5-first-pass.table`); each `.info` byte for byte the build of its source (`info-end5.log`). The full unit suite ran behind a gate that opened at a load of 9.26, in 1981.28 s: 8,911 pass, -1 fail, -1 todo, -1 skip. **By name against the suite of the tree of `main` `b2d85d64`** (the label `end4`, made on a quiet machine in 1037.90 s; the suite of `main` `9e177c44` was not made: nothing heavy after the sweep, by the word of the lead of 13:25) **: 11 rows are new** — rows of the real TUI client and of the server, in a suite that ran beside the runs of other tabs (the load was 62.16 when its single files began): "#426 — the real path: the terminal client in a pseudo-terminal of 80 by 24 > THE" (failed otherwise under the load; its file `definition-source-426-real` passes alone, 2 pass, 0 fail); "#426 — the real path: the terminal client in a pseudo-terminal of 80 by 24 > the" (failed otherwise under the load; its file `definition-source-426-real` passes alone, 2 pass, 0 fail); "#428 — the real path: the terminal client in a pseudo-terminal of 80 by 24 > SPC" (failed otherwise under the load; its file `special-forms-428-real` passes alone, 2 pass, 0 fail); "#428 — the real path: the terminal client in a pseudo-terminal of 80 by 24 > THE" (failed otherwise under the load; its file `special-forms-428-real` passes alone, 2 pass, 0 fail); "#497 — the real client: the keys of a row give Neovim's first visible column, cu" (failed otherwise under the load; its file `hscroll-497-client` passes alone, 24 pass, 0 fail); "#497 — the real client: the keys of a row give Neovim's first visible column, cu" (failed otherwise under the load; its file `hscroll-497-client` passes alone, 24 pass, 0 fail); "#497 — the real client: the keys of a row give Neovim's first visible column, cu" (failed otherwise under the load; its file `hscroll-497-client` passes alone, 24 pass, 0 fail); "#497 — the real client: the keys of a row give Neovim's first visible column, cu" (failed otherwise under the load; its file `hscroll-497-client` passes alone, 24 pass, 0 fail); "BUG-16 file-level exit regression > server-daemon-hardening.test.ts: all tests p" (failed otherwise under the load; its file `server-test-exit-regression` passes alone, 2 pass, 0 fail); "SPEC-423 F2-3: a buffer with a file keeps the colours of its file name; the decl" (past a limit of time, 60 s; its file `languages` passes alone, 37 pass, 0 fail); "test-suite contracts > editor startup is always awaited in TypeScript tests" (past a limit of time, 15 s; its file `test-suite-contracts` passes alone, 2 pass, 0 fail). None of them is in a file this branch changes (read from git). **The sweep, once, with NO gate** (by the word of the lead of 2026-12-18 at 13:25: RFC-060, accepted by the user at 04:10, the load is no longer the signal; the load was 45.90): 62 passed, 2 failed (4.63 s): eval-27-eval-last-sexp-buffer.yaml, eval-47-tabs-viewport-misc.yaml — the two known at the landings before; `embedded-save.tmax-use.ts` passed.

**The fourth rebase.** While that chain ran, `main` moved from `9e177c44` to `200263b4` (27 commits: the landing of #505, which changes code — 21 files, 5 of them under `src/`, `bin/`, `tmax-use/`, `bench/` or `docs/tmax/`: `bin/tmax-mcp-confirmation.ts`, `src/cli/daemon-call-guard.ts`, `src/cli/launcher.ts`, `src/server/sweep.ts`, `src/tlisp/core/fikra/backend-claude.tlisp`; none of the 8 files of this branch). The rebase stopped at nothing (`GRADE/473/rebase-4.log`). The head is `d6f8353c`; the branch changes since `main` what it changed before, to a line (8 files changed, 1412 insertions(+), 69 deletions(-)). The sha of each commit before beside its sha now (`GRADE/473/shas-before-rebase-4.txt`):

- `6b672f3e` is now `4ac7bb00` ("test(manuals): #473 — the three rows: each of the twelve special forms has its entry, its ")
- `b7fa0044` is now `ed1b4e88` ("docs(tlisp): #473 — the twelve special forms have their entry in the chapter Special Forms")
- `df0f4d43` is now `ca3108a9` ("test(manuals): #473 — special-forms-428: the two rows that pinned the absence of the twelv")
- `92d9429c` is now `52f5237e` ("docs(specs): SPEC-473 and RECORD-473 — the twelve special forms without an entry: the spec")
- `45a41597` is now `596d2aae` ("docs(specs): RECORD-473 — before round 1: the measures taken after the branch was put on m")
- `1f4741e0` is now `7b7275e1` ("docs(specs): SPEC-473 — the decisions of the user on the four questions: "All first option")
- `1e12d847` is now `4151f800` ("docs(tlisp): #473 — round 1: the twelve entries say what the code does, each case and each")
- `fbac8dc2` is now `7e1ab9f5` ("test(manuals): #473 — round 1: the row 3 reads strings and comments as the interpreter doe")
- `1a56cf45` is now `2682bbe4` ("test(manuals): #473 — round 1: special-forms-428 S-3: the names in brackets on the pages a")
- `f5dc5793` is now `c737b853` ("docs(specs): SPEC-473 — round 1: the census counts a call whose name ends its line, and na")
- `3daf49b0` is now `81110183` ("docs(specs): RECORD-473 — round 1 gave 6 of 10 (codex): seventeen findings, their measures")
- `b87324dd` is now `3907c5cd` ("docs(tlisp): #473 — round 2: async-let says what is waited for and where the asynchronous ")
- `356da135` is now `0e9270c9` ("test(manuals): #473 — round 2: the row 3 pins the type of each answer and the variant of e")
- `7f9b1bc5` is now `f38b263b` ("test(manuals): #473 — round 2: special-forms-428 S-3: make-promise stands nine times in br")
- `b2cfbdd7` is now `c5eb622c` ("docs(specs): SPEC-473 — round 2: three points said exactly (Q-2, Q-5, and the finding the ")
- `794cded4` is now `64afb86a` ("docs(specs): RECORD-473 — round 2 gave 8 of 10 (codex): thirteen findings, the coach, thei")
- `d618230b` is now `f358b434` ("docs(tlisp): #473 — after round 3 (9 of 10): nine small corrections of the twelve entries,")
- `cd2ca618` is now `a62d4c74` ("test(manuals): #473 — after round 3 (9 of 10): the row 3 sees a second statement on the la")
- `f99f9cb6` is now `9e5dbd91` ("test(manuals): #473 — after round 3: special-forms-428 S-3: json-encode three times on the")
- `7cf1994c` is now `ca77a3a6` ("docs(specs): RECORD-473 — round 3 gave 9 of 10 (glm-5.4[1m]): the loop stops at its first ")
- `a877920a` is now `7494b6dd` ("docs(specs): RECORD-473 — the rebase before the chain of the end: the twenty commits renam")
- `28881931` is now `a87ae75c` ("test(manuals): #473 — help-page-faces: no form is without an entry any more: the second ha")
- `12c58fa2` is now `077f825e` ("docs(specs): SPEC-473 — the Goal says what the test asks since round 3, and the third row ")
- `f2e97e73` is now `3d3edf0c` ("docs(specs): RECORD-473 — the chain of the end: the suite showed three rows new by name; o")
- `2fe5abed` is now `ca910d85` ("docs(specs): RECORD-473 — the second rebase before the chain of the end made again: main b")
- `052743dc` is now `d6f8353c` ("docs(specs): RECORD-473 — the chain end4 is not landed on (a suite and a sweep under a loa")

**Checked on `d6f8353c`** (each alone, `GRADE/473/test-<file>.test.ts-rebased4.log`; `info-rebased4.log`): `tlisp-reference-473` 3 pass, 0 fail; `special-forms-428` 19 pass, 0 fail; `help-page-faces` 16 pass, 0 fail; `tlisp.info` and `tmax.info` byte for byte the build of their sources. **Not made on `d6f8353c`:** the full unit suite, the sweep and the suite of the tree of `main` `200263b4` — by the rule of the order they are made once more when `main` moves with code, and the lead said that nothing heavy starts after the sweep of this tab (the machine goes to the tab of #533). The decision is put to the lead.

## The runs called "of main" — a correction — 2026-12-18

**What was wrong.** Two suites of this record were called "the suite of the tree of `main`" and were not made on that tree, and four runs alone were called "on `main`". The wrapper of `main` (`GRADE/473/private-run-main.sh`, not committed) did not change folder: its tests ran where its caller stood. The suite of the second chain was run by `main-suite.sh`, which changes folder itself: it is true. That of the fifth chain was run by `queue3.sh`, which stands in the worktree of the tab; which script launched that of the third chain is not established tonight, and its log names the worktree of the tab in 25 lines. The four runs alone stood there too. The first line of each of those logs named the head of the worktree of `main`, because the wrapper reads it there with `git -C`: that line told the head of another folder, and nothing told the tree the tests ran on.

**Measured, from the logs.** A suite of the tree of `main` has one test file fewer than the branch (the tree of `main` `200263b4` holds 547 files `*.test.ts` under `test/`, the tree of the branch 548: the one the branch adds is `test/unit/tlisp-reference-473.test.ts`), and its lines that name a file name the worktree of `main`. Read so:

| Log (its name now) | First line: head, begun | Tests, files | Pass, fail | Lines naming the tab’s worktree, the worktree of `main` |
|---|---|---|---|---|
| `full-unit-main-end2.log` (the second chain) | `baf2591e`, 2026-12-17T16:09:01Z | 8,855, 454 (the branch: 455) | 8,814, 24 | 0, 38 |
| `full-unit-BRANCH-TREE-called-main-end4.log` (once `full-unit-main-end4.log`) | `b2d85d64`, 2026-12-18T02:15:59Z | 8,950, 456 (the branch: 456) | 8,922, 17 | 25, 0 |
| `full-unit-BRANCH-TREE-called-main-end6.log` (once `full-unit-main-end6.log`) | `200263b4`, 2026-12-18T06:59:45Z | 9,004, 459 (the branch: 459) | 8,935, 58 | 128, 0 |

So the two last are second runs of the tree of the BRANCH (on `c01606ea` and on `6f2ab554`), and the first is what it says.

**What the sections before this said on them.** The section of the third chain says: "where the suite of the tree of `main` `b2d85d64`, run at 10:15 on a quiet machine, took 1037.90 s; by name it had 11 rows that `main` did not fail." That suite was the second run of the tree of the branch: `main` was not measured. The section of the fourth chain says: "**By name against the suite of the tree of `main` `b2d85d64`** (the label `end4`, made on a quiet machine in 1037.90 s; the suite of `main` `9e177c44` was not made". The comparison was against that second run. The fifth chain (`end6`) has no section: before this correction its comparison had been told only in the handoff of the tab (not committed) — 9 rows "new by name" and 33 "no longer failing" against a run that was the branch's own tree, at a load of 105.24 when it began (4139.38 s). **So for the chains `end4`, `end5` and `end6` no comparison with `main` was made.** The commit that amended C-5 a first time ("C-5 amended: a real-terminal reader that fails the same rows on `main` and on the head is not a failure of this piece") stood on two of the four runs alone: its measure was not one.

**The four runs alone, made again in the evening, truly on the tree of `main` and in the same minutes on the head.** The wrapper of `main` now changes folder itself and writes the folder on its second line (`# tree`); the runs on the head went through the wrapper of the tab (`alone-branch.sh`, the label `end6b`), those on `main` through `alone-main.sh`. The logs that ran on the tree of the branch are kept under names that say it (`alone-<name>-BRANCH-TREE-called-main-end6.log`).

| File | In the afternoon or the evening, on this branch | Then, "on `main` `200263b4`" (in fact the tree of the branch) | In the evening on the head `49056344` | In the evening on the tree of `main` `200263b4` |
|---|---|---|---|---|
| `adw-flow.test.ts` | 41 pass, 6 fail (begun at 08:57:26 UTC; and 4 fail in the first pass of the chain) | 41 pass, 6 fail (begun at 09:00:24 UTC) | 47 pass, 0 fail (begun at 14:36:16 UTC, 148.01 s) | 47 pass, 0 fail (begun at 14:32:25 UTC, 152.37 s) |
| `special-forms-428-real.test.ts` | 0 pass, 2 fail (begun at 09:27:34 UTC) | 0 pass, 2 fail (begun at 09:37:36 UTC) | 2 pass, 0 fail (begun at 14:35:57 UTC, 10.94 s) | 2 pass, 0 fail (begun at 14:35:06 UTC, 11.26 s) |
| `definition-source-426-real.test.ts` | 0 pass, 2 fail (begun at 10:40:44 UTC) | 0 pass, 2 fail (begun at 13:58:23 UTC) | 2 pass, 0 fail (begun at 14:36:08 UTC, 8.33 s) | 2 pass, 0 fail (begun at 14:34:57 UTC, 8.75 s) |
| `helpful-rich-help.test.ts` | 9 pass, 1 fail (begun at 10:57:07 UTC) | 9 pass, 1 fail (begun at 14:01:00 UTC) | 9 pass, 1 fail (begun at 10:57:07 UTC, 18.23 s) | 9 pass, 1 fail (begun at 14:32:21 UTC, 3.67 s) |

`helpful-rich-help` was not run again at night on the head: its first and its third column are one run.

- `special-forms-428-real` and `definition-source-426-real` (rows in a pseudo-terminal of 80 by 24): 2 pass, 0 fail on both trees at night. Their failures of the evening are not reproduced; why they failed then is not established. No exception of C-5 is asked for them.
- `helpful-rich-help`: 9 pass, 1 fail on both trees, the same row ("help-source-location is nil for a TS primitive (no .tlisp source)"), the same diagnostic (expected "nil", received "found"). It reads no manual and the branch does not change its file: the one exception C-5 needs, and C-5 was amended a second time for it.
- `adw-flow`: 3 lines of its log of the afternoon say "peak hours: Monday to Friday 14:00 to 18:00 Asia/Shanghai", and 7 say "the receipt names the model `glm-5.4`, and the reservation names `glm-5.3-flash`". At night it is green alone on both trees. A run between 14:00 and 18:00 on the tree of `main` was not made: that it fails there in those hours is what its diagnostic says, not a measure.

**Since.** The maker of the Evidence refuses a log that speaks for `main` unless its second line names the worktree of `main`, no line of it names the worktree of the tab, and its count of files is that of the branch less the test files the branch adds. The suite of the tree of `main` for the comparison of the Evidence was not made tonight: the head that lands changed again (the section after this one), and a heavy run waits for the word of the lead.

## The fifth rebase, and the evening — 2026-12-18

**`main` moved from `200263b4` to `8207b55a`** (1 commit, pushed on 2026-12-18 22:39:39: the landing of #481, which changes code — 6 files, 1 of them under `src/`: `src/editor/tlisp-api.ts`; and `test/unit/editor.test.ts`). The branch was rebased a fifth time; the rebase stopped at nothing (`GRADE/473/rebase-5.log`). The head is `432af169`; the branch changes since `main` what it changed before, to a line (8 files changed, 1447 insertions(+), 69 deletions(-)). The sha of each commit before beside its sha now (`GRADE/473/shas-before-rebase-5.txt`):

- `4ac7bb00` is now `0506fbc2` ("test(manuals): #473 — the three rows: each of the twelve special forms has its entry")
- `ed1b4e88` is now `a9439ece` ("docs(tlisp): #473 — the twelve special forms have their entry in the chapter Special")
- `ca3108a9` is now `f6c79632` ("test(manuals): #473 — special-forms-428: the two rows that pinned the absence of the")
- `52f5237e` is now `0c696cb0` ("docs(specs): SPEC-473 and RECORD-473 — the twelve special forms without an entry: th")
- `596d2aae` is now `ecfc0cc0` ("docs(specs): RECORD-473 — before round 1: the measures taken after the branch was pu")
- `7b7275e1` is now `7c023324` ("docs(specs): SPEC-473 — the decisions of the user on the four questions: "All first ")
- `4151f800` is now `95ecb2c3` ("docs(tlisp): #473 — round 1: the twelve entries say what the code does, each case an")
- `7e1ab9f5` is now `ee7206b3` ("test(manuals): #473 — round 1: the row 3 reads strings and comments as the interpret")
- `2682bbe4` is now `5da1a916` ("test(manuals): #473 — round 1: special-forms-428 S-3: the names in brackets on the p")
- `c737b853` is now `4fe0dbdd` ("docs(specs): SPEC-473 — round 1: the census counts a call whose name ends its line, ")
- `81110183` is now `56a62145` ("docs(specs): RECORD-473 — round 1 gave 6 of 10 (codex): seventeen findings, their me")
- `3907c5cd` is now `ad6a5b29` ("docs(tlisp): #473 — round 2: async-let says what is waited for and where the asynchr")
- `0e9270c9` is now `77fc859d` ("test(manuals): #473 — round 2: the row 3 pins the type of each answer and the varian")
- `f38b263b` is now `16651b03` ("test(manuals): #473 — round 2: special-forms-428 S-3: make-promise stands nine times")
- `c5eb622c` is now `f00bd229` ("docs(specs): SPEC-473 — round 2: three points said exactly (Q-2, Q-5, and the findin")
- `64afb86a` is now `cbe0d9c5` ("docs(specs): RECORD-473 — round 2 gave 8 of 10 (codex): thirteen findings, the coach")
- `f358b434` is now `aefe4e52` ("docs(tlisp): #473 — after round 3 (9 of 10): nine small corrections of the twelve en")
- `a62d4c74` is now `28bf5b2b` ("test(manuals): #473 — after round 3 (9 of 10): the row 3 sees a second statement on ")
- `9e5dbd91` is now `b1e353b3` ("test(manuals): #473 — after round 3: special-forms-428 S-3: json-encode three times ")
- `ca77a3a6` is now `5a7940cf` ("docs(specs): RECORD-473 — round 3 gave 9 of 10 (glm-5.4[1m]): the loop stops at its ")
- `7494b6dd` is now `e5775bee` ("docs(specs): RECORD-473 — the rebase before the chain of the end: the twenty commits")
- `a87ae75c` is now `7f0bce8a` ("test(manuals): #473 — help-page-faces: no form is without an entry any more: the sec")
- `077f825e` is now `120d0790` ("docs(specs): SPEC-473 — the Goal says what the test asks since round 3, and the thir")
- `3d3edf0c` is now `17ff94cb` ("docs(specs): RECORD-473 — the chain of the end: the suite showed three rows new by n")
- `ca910d85` is now `1775f475` ("docs(specs): RECORD-473 — the second rebase before the chain of the end made again: ")
- `d6f8353c` is now `7a2b3590` ("docs(specs): RECORD-473 — the chain end4 is not landed on (a suite and a sweep under")
- `6f2ab554` is now `e2a51831` ("docs(specs): RECORD-473 — the fourth chain (end5: all green but a suite under the lo")
- `49056344` is now `c7ca12d1` ("docs(specs): SPEC-473 — C-5 amended: a real-terminal reader that fails the same rows")
- `3efa4acd` is now `432af169` ("docs(specs): SPEC-473 — C-5 amended a second time: the exception is for a reader, in")

**Checked on `432af169`** (each alone, `GRADE/473/test-<file>.test.ts-rebased5.log`; `info-rebased5.log`): `tlisp-reference-473` 3 pass, 0 fail; `special-forms-428` 19 pass, 0 fail; `help-page-faces` 16 pass, 0 fail; `tlisp.info` and `tmax.info` byte for byte the build of their sources. **Not made on `432af169`:** the four typechecks, the mutation run, the files that read a manual each alone, the full unit suite, the sweep, and the suite of the tree of `main` `8207b55a` — all the runs of the chain of the end, which by the rule of the order are made again on the head that lands. They wait for the word of the lead (RFC-060: the lead is the lock).

## The sixth rebase, and the lighter set of the lead — 2026-12-18

**`main` moved from `8207b55a` to `446a6fd7`** (9 files changed, 963 insertions(+), 89 deletions(-); the last push at 2026-12-18 23:28:38): the landing of #500, which changes code — under `src/`: `src/editor/api/comint-ops.ts` (+33/−12), `src/editor/tlisp-api.ts` (+10/−3), `src/tlisp/core/commands/comint.tlisp` (+29/−10); tests: `test/unit/comint-mode.test.ts` (+8/−8), `test/unit/run-commands-500.test.ts` (+333/−0); and the manual: `docs/tmax/tlisp.texinfo` (+21/−11) with its `.info`. The branch was rebased a sixth time. It stopped 4 times, each on `docs/tmax/tlisp.info` alone: the source had merged by itself, with no marker and the twelve entries (`GRADE/473/rebase-6.log`), and the `.info` was built again from it. The head is `aa85d5e0`; the branch changes since `main` what it changed before: 8 files changed, 1533 insertions(+), 69 deletions(-) now, 8 files changed, 1533 insertions(+), 69 deletions(-) before the rebase. The sha of each commit before beside its sha now (`GRADE/473/shas-before-rebase-6.txt`):

- `0506fbc2` is now `be367f89` ("test(manuals): #473 — the three rows: each of the twelve special forms has its entry")
- `a9439ece` is now `3b17ad69` ("docs(tlisp): #473 — the twelve special forms have their entry in the chapter Special")
- `f6c79632` is now `9d4f8aa6` ("test(manuals): #473 — special-forms-428: the two rows that pinned the absence of the")
- `0c696cb0` is now `2ba59099` ("docs(specs): SPEC-473 and RECORD-473 — the twelve special forms without an entry: th")
- `ecfc0cc0` is now `5a331aba` ("docs(specs): RECORD-473 — before round 1: the measures taken after the branch was pu")
- `7c023324` is now `c1b321a3` ("docs(specs): SPEC-473 — the decisions of the user on the four questions: "All first ")
- `95ecb2c3` is now `bc5b4006` ("docs(tlisp): #473 — round 1: the twelve entries say what the code does, each case an")
- `ee7206b3` is now `d9e77dd7` ("test(manuals): #473 — round 1: the row 3 reads strings and comments as the interpret")
- `5da1a916` is now `7961d36d` ("test(manuals): #473 — round 1: special-forms-428 S-3: the names in brackets on the p")
- `4fe0dbdd` is now `7e674afa` ("docs(specs): SPEC-473 — round 1: the census counts a call whose name ends its line, ")
- `56a62145` is now `36b4ef1e` ("docs(specs): RECORD-473 — round 1 gave 6 of 10 (codex): seventeen findings, their me")
- `ad6a5b29` is now `97d1ad5b` ("docs(tlisp): #473 — round 2: async-let says what is waited for and where the asynchr")
- `77fc859d` is now `f447b322` ("test(manuals): #473 — round 2: the row 3 pins the type of each answer and the varian")
- `16651b03` is now `5f2e539e` ("test(manuals): #473 — round 2: special-forms-428 S-3: make-promise stands nine times")
- `f00bd229` is now `89a7b733` ("docs(specs): SPEC-473 — round 2: three points said exactly (Q-2, Q-5, and the findin")
- `cbe0d9c5` is now `b3c69a38` ("docs(specs): RECORD-473 — round 2 gave 8 of 10 (codex): thirteen findings, the coach")
- `aefe4e52` is now `d42c009d` ("docs(tlisp): #473 — after round 3 (9 of 10): nine small corrections of the twelve en")
- `28bf5b2b` is now `0df48309` ("test(manuals): #473 — after round 3 (9 of 10): the row 3 sees a second statement on ")
- `b1e353b3` is now `b2c79c9d` ("test(manuals): #473 — after round 3: special-forms-428 S-3: json-encode three times ")
- `5a7940cf` is now `d5fcdd85` ("docs(specs): RECORD-473 — round 3 gave 9 of 10 (glm-5.4[1m]): the loop stops at its ")
- `e5775bee` is now `529d8287` ("docs(specs): RECORD-473 — the rebase before the chain of the end: the twenty commits")
- `7f0bce8a` is now `da683f2a` ("test(manuals): #473 — help-page-faces: no form is without an entry any more: the sec")
- `120d0790` is now `4f47aa56` ("docs(specs): SPEC-473 — the Goal says what the test asks since round 3, and the thir")
- `17ff94cb` is now `5595aca3` ("docs(specs): RECORD-473 — the chain of the end: the suite showed three rows new by n")
- `1775f475` is now `b71a651c` ("docs(specs): RECORD-473 — the second rebase before the chain of the end made again: ")
- `7a2b3590` is now `a656a4e5` ("docs(specs): RECORD-473 — the chain end4 is not landed on (a suite and a sweep under")
- `e2a51831` is now `4118c467` ("docs(specs): RECORD-473 — the fourth chain (end5: all green but a suite under the lo")
- `c7ca12d1` is now `59e15e8a` ("docs(specs): SPEC-473 — C-5 amended: a real-terminal reader that fails the same rows")
- `432af169` is now `e83f6fc5` ("docs(specs): SPEC-473 — C-5 amended a second time: the exception is for a reader, in")
- `b98e9511` is now `67dbabfd` ("docs(specs): SPEC-473 — three points under "Out of this piece", measured in the even")
- `a7636b00` is now `aa85d5e0` ("docs(specs): RECORD-473 — the runs called "of main" ran on the tree of the branch (a")

**The lighter set of the lead (word 28 of the order, 2026-12-18 at 23:26; and its line of 23:33: the machine was the tab's for the sweep).** The order says that the full unit suite is made once more when `main` moves with code; `main` moved six times under this row, and the lead eased the rule for this landing (a decision of the lead, reported to the user). **Not made on `aa85d5e0`: the full unit suite and the suite of the tree of `main`.** Made on it:

- the four typechecks: `typecheck:src` exit 0, 0 line of error; `typecheck:test` exit 0, 0 line of error; `typecheck:tmax-use` exit 0, 0 line of error; `typecheck:bench` exit 0, 0 line of error (`typecheck-<project>-end7.log`);
- the mutation run, once more (the file of the manual changed on `main`): **EVERY MUTATION WAS KILLED, 6 of 6** (`mutations-end7.log`);
- each committed `.info` byte for byte the build of its source: tlisp.info: byte for byte the build of tlisp.texinfo (540945 bytes); tmax.info: byte for byte the build of tmax.texinfo (86994 bytes) (`info-end7.log`);
- 81 files EACH ALONE, one after the other, with no gate (`word28.sh`, the list `word28-to-run-6.list`: the 22 files whose text names a file of the manuals, every file whose text reads the manual, the reference or the docstrings of the API, and the test files that `main` touched since `200263b4`; the table `alone-word28-end7.table`): begun at 23:32:53 and ended at 23:56:47, the load of the machine being 24.40 and 31.01; **80 green (1,701 tests, 1,701 pass), 1 not:** `test/unit/helpful-rich-help.test.ts` 9 pass, 1 fail (begun at 15:41:28 UTC): its row "help-source-location is nil for a TS primitive (no .tlisp source)" is a name of the baseline of `main`. Among them: `tlisp-reference-473` 3 pass, 0 fail; `special-forms-428` 19 pass, 0 fail; `tlisp-reference-469` 30 pass, 0 fail; `help-page-faces` 16 pass, 0 fail; `help-text-424` 28 pass, 0 fail; `special-forms-428-real` 2 pass, 0 fail; `definition-source-426-real` 2 pass, 0 fail; `adw-flow` 47 pass, 0 fail; `editor` 16 pass, 0 fail; `comint-mode` 7 pass, 0 fail; `run-commands-500` 18 pass, 0 fail. A file red alone whose rows are not names of the baseline of `main` would have stopped the landing (word 28, point 5): there is none. `helpful-rich-help` alone on the tree of `main` `446a6fd7` gives 9 pass, 1 fail: the same row (`alone-helpful-rich-help-main-446a6fd7.log`, whose second line names the worktree of `main`);
- the five files of the rows of the suite of `end6` that are not names of the baseline of `main` `8207b55a`, each alone on `aa85d5e0`: `fikra-replay` 10 pass, 0 fail; `hscroll-497-client` 24 pass, 0 fail; `server-observability` 5 pass, 0 fail; `server-memory-pressure` 3 pass, 0 fail; `test-suite-contracts` 2 pass, 0 fail (`alone-<name>-end7b.log`);
- the sweep, once: 62 passed, 2 failed (433.26 s): eval-27-eval-last-sexp-buffer.yaml, eval-47-tabs-viewport-misc.yaml — the two known (`sweep-end7.log`; begun at 00:00:15, ended at 00:07:29, the load of the machine being 45.98).

The Evidence, the section after this one, is written from these logs.
