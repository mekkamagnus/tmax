# SPEC-473 — The twelve special forms without an entry in the T-Lisp reference (#473)

Status: landed, grade 9 at round 3 (glm-5.4[1m]; the loop stops at its first 9)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-473-special-forms-twelve-entries.md` beside this file. This file changes only
when the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

The chapter "Special Forms" of `docs/tmax/tlisp.texinfo` has an entry `@deffn Special Form NAME`
for each of the twelve special forms of the interpreter that had none: `and`, `or`, `when`,
`unless`, `while`, `let*`, `dolist`, `condition-case`, `unwind-protect`, `return-from`,
`async-let` and `assert-type`. Each entry says its arguments, what it evaluates and what it does
not evaluate, its value and its errors, and has an example whose checked lines give what the entry
says on this head. A unit test reads the table of the special forms of the interpreter and fails
when one of the twelve has no entry — and since round 3, when any form of the table has none, save
the six that have one of the kind Function — and fails when a checked line of an example no longer
agrees with the interpreter. `tlisp.info` is the build of its source and is committed with it. The
rows of the tests that pinned the absence of the twelve say the new truth: two of the test of
#428, and one of the test of #423 (the faces of the page of the help), which took `when` for a
form without an entry.

## Decisions of the user

- 2026-12-15: "Lighter loop for docs" (a dialog of the lead; `MANUALS-ORDER.md`): a documentation
  piece has at most three rounds, the coach after round 2 only, the mutation run once at the end.
- 2026-12-17: "Land at 8" (a dialog of the lead; word 23 of `MANUALS-ORDER.md`): a documentation row
  at 8 after its three rounds lands at 8 with a note; a row below 8 asks.
- 2026-12-17: "All first options" (a dialog of the lead; word 25 of `MANUALS-ORDER.md`), on the
  four questions of this row: Q-1 the six names with an entry of the kind Function are left as they
  are; Q-2 the twelve are at the end of the chapter, by family; Q-3 the entries of `async-let` and
  `assert-type` say what the form does and that the core of the editor does not call it, not
  "internal"; Q-4 the two rows of the test of #428 that pinned their absence are changed to the new
  truth. Q-5 changes nothing.
- 2026-12-17: "Recommended options at once" (the same dialog; word 26): a question for the user no
  longer stops a row; the text is built on the recommended options and the row goes on at once.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | Each of the twelve has an entry `@deffn Special Form NAME` in the node `Special Forms`, and the head of the entry is the signature the table of the interpreter gives | `test/unit/tlisp-reference-473.test.ts`, rows 1 and 2 |
| C-2 | Each entry says its arguments, what it evaluates and what it does not evaluate, its value and its errors, as the code does on this head; every checked line of its example gives what the entry says | row 3 of the same file (each line is run against the editor), and one independent read of the twelve entries against `src/tlisp/evaluator.ts` |
| C-3 | A unit test reads the table of the special forms of the interpreter and fails when one has no entry, and when a checked line is changed to say what the code does not give `(record)` | the mutation run of the record, judged once at the end |
| C-4 | `tlisp.info` is the build of `tlisp.texinfo` by the recipe of `docs/tmax/Makefile`, committed in the same commit as its source `(record)` | the comparison of the record, judged once at the end |
| C-5 | The rows of `test/unit/special-forms-428.test.ts` that pinned the absence of the twelve say the new truth, and no other row of it changes; the other files of `test/` that read a manual pass, each alone — save a reader, in a file this piece does not change, that fails the same rows alone on `main` and on the head alike: it is named in the record, and its failure is not a failure of this piece `(record)` | that file, 19 rows; the files that read a manual, each alone, in the record |
| C-6 | The four typechecks pass `(record)` | `typecheck:src`, `typecheck:test`, `typecheck:tmax-use`, `typecheck:bench` in the record |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

The class is the table of the special forms of the interpreter, `SPECIAL_FORMS` in
`src/tlisp/evaluator/special-form-dispatch.ts` (lines 66 to 110). The entries are those of the
manual on `main` `19e14709`, the base the row began from; the calls are counted in the tree of
`main` `1a91795d`, the base the branch stands on. Every number is read by `GRADE/473/census.ts`
(not committed) and stands in the record, under "Measured before round 1" and in the rows that
round 1 added there. A call is `(NAME` followed by a space, a tab, `)` or the end of its line:
the search before round 1 did not count a call whose name ends its line (the finding 13 of the
verdict of round 1: F-14).

| Class | Count | Where the list comes from |
|---|---|---|
| The special forms of the interpreter | 33 | `SPECIAL_FORMS`: each key of the table |
| With an entry of the kind Special Form on `main` `19e14709` | 15 | the lines `@deffn Special Form NAME` of `tlisp.texinfo` |
| With an entry of another kind only on `main` `19e14709` | 6 | `setq`, `current-module`, `provide`, `featurep`, `require`, `assert-error`: the lines `@deffn Function NAME` |
| With no entry on `main` `19e14709`: the twelve of the issue | 12 | the difference of the two lists: `and`, `or`, `when`, `unless`, `while`, `let*`, `dolist`, `condition-case`, `unwind-protect`, `return-from`, `async-let`, `assert-type` |
| The calls of the twelve in the files `*.tlisp` under `src/tlisp/core` (165 files) | 1,915 | an occurrence as defined above, comments included: `and` 659, `or` 415, `let*` 280, `condition-case` 194, `while` 167, `dolist` 124, `when` 46, `unless` 23, `return-from` 6, `unwind-protect` 1, `async-let` 0, `assert-type` 0; 13 of them are calls whose name ends its line |
| The files `*.test.ts` of `test/unit` that hold a call of the twelve (520 files) | at most 23 by a name | a file is counted when it holds `(NAME` as above: `or` 23, `and` 22, `condition-case` 13, `when` 12, `while` 10, `dolist` 8, `async-let` 6, `let*` 5, `unless` 5, `return-from` 5, `unwind-protect` 2, `assert-type` 1 |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** Six names of the table have an entry of another kind on `main` (`setq`,
  `current-module`, `provide`, `featurep`, `require`, `assert-error`: `@deffn Function NAME`), and
  the interpreter treats them as special forms. (a) this row leaves them: the issue names twelve;
  (b) this row also changes their kind to Special Form and moves them to the chapter. Recommended:
  (a) — the pages of six more forms are pinned by the test of #428, and the text of each entry
  was graded by its own issue. State: DECIDED 2026-12-17: "All first options".
- **Q-2 (asks)** The order of the twelve in the chapter. (a) after the entry of `set!`, at the end
  of the chapter, by family: the bindings (`let*`, `async-let`), the conditionals (`when`,
  `unless`), the loops (`while`, `dolist`), the values of tests (`and`, `or`), the errors and the
  exits (`condition-case`, `unwind-protect`, `return-from`), the types (`assert-type`); (b) in the
  order of the table of the interpreter. Recommended: (a) — the twelve entries of the kind Special
  Form that were in the chapter before (fifteen in the whole manual, with the three of the
  Quasiquote System) are not in the order of the table either. State: DECIDED 2026-12-17: "All first options".
- **Q-3 (asks)** Whether `async-let` and `assert-type` are for the user or internal. (a) each
  entry says what the form does and that the core of the editor does not call it, as the census
  measures; (b) each entry says in addition that the form is internal. Recommended: (a) — nothing
  in the code keeps a program from calling them, and the tests of the promises call `async-let`.
State: DECIDED 2026-12-17: "All first options".
- **Q-4 (asks)** Two rows of `test/unit/special-forms-428.test.ts` pinned the absence of the
  twelve (21 forms with an entry and 12 without, the page of `when`, two names of functions in
  brackets). (a) they are changed in this row to the new truth, each change named in the record;
  (b) they are left as they are. Recommended: (a) — with (b) the suite is red. State: DECIDED 2026-12-17: "All first options".
- **Q-5** The examples of `return-from` call a `lambda` and not a function made by `defun`: three
  tests count the lines of the manuals that hold the word `defun` and pin the count of `main`
  (`eval-435`, `symbols-436`, `list-library-438`), and a fourth, `special-forms-428`, compares the
  page of the help search for `defun` with its record once the numbers of the lines are cut.
  Recommended: leave.
State: DECIDED 2026-12-17: "All first options" ("Q-5 changes nothing, as you wrote").

## Out of this piece

- `return-from` does not compare its name with the function in front: `(g 7)` gives 7 for a
  function `g` whose body says `(return-from another-name x)` (`src/tlisp/evaluator.ts`,
  `evalReturnFrom`; the catch reads no name). No issue.
- `condition-case` never binds its first `var`, and only the conditions `error` and `t` match
  (`evalConditionCase`). No issue.
- `dolist` over `nil` is the error "dolist requires a list to iterate over"; `cons` with `nil` as
  its second argument is an error too: `nil` is not a list in this dialect. No issue.
- The example of the entry of `defmacro` in `tlisp.texinfo`, `(defmacro when (condition . body)
  …)`, is not read by the reader of this dialect (a dotted list is a syntax error), and it defines
  `when`, which is a form of the interpreter. The examples of the entries of `cond` (an undefined
  `x`) and of `progn` (it edits the buffer) cannot be run as they stand. No issue.
- The row "S-2 the page of a form when the manual is not installed" of `special-forms-428.test.ts`
  takes `when` for a form without an entry; since this row it has one. The row holds all the same.
  No issue.
- The wrapper of a private run (`GRADE/common/private-run.sh`, not committed) leaves its three
  folders in the temp folder of the system; more than 600 stand there from the nights of this tab.
  For the lead.
- `test/unit/adw-flow.test.ts` is in the list of the files whose text names a file of the manuals (five lines: a
  comment, the strings of a fake build and two assertions on them), and it reads no content of the manual. Alone on
  this branch it failed 4 of its 47 rows in a first pass on 2026-12-18 and 6 of 47 at 08:57 UTC that day (a Friday):
  three lines of that log say "peak hours: Monday to Friday 14:00 to 18:00 Asia/Shanghai", and seven say that a
  receipt names `glm-5.4` where the reservation names `glm-5.3-flash`. At 14:32 UTC on the tree of `main`
  `200263b4` and at 14:36 UTC on this branch it gave 47 pass, 0 fail. A run between 14:00 and 18:00 on the tree of
  `main` was not made. The test depends on the clock. For the lead. No issue.
- `test/unit/helpful-rich-help.test.ts`: the row "help-source-location is nil for a TS primitive (no .tlisp
  source)" fails ALONE on the tree of `main` `200263b4` (9 pass, 1 fail, at 14:32 UTC on 2026-12-18) and alone on
  this branch (9 pass, 1 fail), with the same diagnostic: expected "nil", received "found" for `cursor-move`. The
  row reads no manual, and this piece does not change the file: it is the exception C-5 names. For the lead. No
  issue.
- `test/unit/special-forms-428-real.test.ts` and `test/unit/definition-source-426-real.test.ts` (rows in a
  pseudo-terminal of 80 by 24) failed alone on this branch on 2026-12-18, at 09:27 UTC and at 10:40 UTC (0 pass,
  2 fail each, past waits inside their rows), and passed alone between 14:34 and 14:36 UTC on both trees, the tree
  of `main` `200263b4` and this branch (2 pass, 0 fail each: 11.26 s and 10.94 s for the first, 8.75 s and 8.33 s
  for the second). Why they failed in the evening is not established. For the lead. No issue.

## Where the rest is

- The record of the run: `RECORD-473-special-forms-twelve-entries.md`.
- The order of the tab: `MANUALS-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/473/` (not committed).
