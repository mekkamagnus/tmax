# SPEC-469 — The T-Lisp reference is complete (#469)

**Status:** IN WORK, piece 1 (2026-12-13). The branch is `docs-469`, from `main` `b24657ee`.
Piece 1 is the whole of list B: the functions of the standalone that had no entry.

- **The questions (2026-12-13, about 02:15):** the six points under Open were put to the user before
  round 1 (`GRADE/469/QUESTIONS.md`). Twelve hours passed with no answer: no answer is no decision,
  each point stays as its first option and under Open. The lead said (14:25) that it files an issue
  for the twelve special forms of Open 4 as a row of the queue, after #469; nothing changes here.
- **Round 1 (2026-12-13, 14:27 to 14:29): 6 of 10 by codex** (its CLI 0.177.4 answered its probe).
  M-1 and M-11 met; M-8, M-9 and M-10 deferred to the chain of the end; M-2 to M-7 not met.
  Seventeen findings (eight HIGH, nine MEDIUM), `GRADE/469/round-1/grade.md`; the coach of the
  round, read whole against the code before any fix: `GRADE/469/round-1/COACH.md`. The classes:
  - **A sentence of an entry wider than the code** (findings 2, 3, 8, 9, 10, 13, 14): `char-toggle-case`
    reads one UTF-16 code unit, not a character; `trace` writes no entry at the leaving of a call that
    ends by an error; `hex-decode` consumes a byte-order mark and replaces bytes that are not UTF-8;
    `equal` compares texts, so two functions can be equal; `string-printable-p` lets the C1 controls
    through; `tlisp-backtrace` can write `<unknown>` and `(no source)`; the `%s` of `error` takes a
    value of any type. Each sentence now says what the code does.
  - **An error an entry is silent about, or names for one instance only** (findings 1, 11, 12): the
    count of arguments (`make-promise`, `format--decimal`, `format--aesthetic`, `char-code`,
    `promise-resolved-p`, `string-repeat`, the two promises and the four names of the completion), the
    first error of the predicate of `stable-sort`, the error of the callback of `promise-then`. Each
    is named by its message.
  - **A row that a wrong manual satisfied** (findings 4, 5, 6, 7, 16, 17): the error branch of an
    example accepted a value that printed like the message; the line of an entry was read for two
    names only; a checked example had to contain the name, not to call it; the entry of `apropos` was
    not read for what it said of the editor, and "the same implementation" was the text of the
    function; an indented checked line was read as a setup line; a name dropped from the list of the
    piece was no longer checked. The rows were written again (M-2, M-5, M-6 above).
  - **The prose that no example measures** (finding 15): the two claims the grader named are examples
    now (`(concat '(1 2))`, `(string-char-at "abc" 1.5)`); who reads the rest is written under M-7.

## Goal

`docs/tmax/tlisp.texinfo` (the T-Lisp Language and API Reference) says in its introduction that it
documents "the complete editor API". On `main` `b24657ee` it has an entry for 280 of the 466 names
of the editor API and for 126 of the 164 names the standalone binds. After this issue:

1. every name of the editor API (`.chore44-baseline/api-names-static.txt`, the list of the code) has
   an entry `@deffn Function NAME` with its arguments, its value and its errors;
2. every function that `(apropos "")` names in the standalone `tlisp` has an entry, or is named in
   this spec as internal with the reason;
3. a unit test reads `tlisp.texinfo` and fails when a name has no entry, and when an entry names
   nothing that exists;
4. `tlisp.info` is rebuilt and committed with its source, and the four typechecks pass.

## The measure on main (2026-12-13)

The census of the tab (`GRADE/469/census.test.ts`, `GRADE/469/census-run.log`) reads the code and
finds what the measure of the lead found (`tmax-lead-captures/manual-coverage.ts`):

| List | Names | Without an entry on main | Calls written in `src/tlisp/core` |
|---|---:|---:|---:|
| A. The editor API (`api-names-static.txt`) | 466 | 186 | 954 |
| B. The functions of the standalone (`(apropos "")`) | 164 | 38 | 1,777 |

Two facts of the census that decide how the entries are written:

- No function value of list A carries a docstring or its parameters. Of list B, 23 values carry a
  docstring; of its 38 without an entry, two do (`format--aesthetic`, `format--decimal`). So the
  arguments, the value and the errors of an entry are read from the code, not taken from a docstring.
- 34 names of list B are bound in the editor to the same implementation as in the standalone; `doc`,
  `format--aesthetic`, `format--decimal` and `loaded-modules` are the standalone only; the editor
  binds another `apropos` (a command of no argument). An entry says where its name works.

## The pieces

A piece is about fifty names of one family, means something on its own, is graded whole with its own
count of rounds, and lands on its own at 9. The family cut of a piece is read from the code at the
start of the piece and written under "The census" here and in `GRADE/469/census.md`.

| Piece | The family | Names | State |
|---|---|---:|---|
| 1 | List B whole: comparison and equality, errors, strings and characters, bytes, lists, the mutable keymap, promises, the help of the standalone, format, tracing, the last error, the backtrace, the completion of the minibuffer (under Open) | 38 | in work |
| 2 | Values of the editor API: text, regular expressions, JSON, vectors, files, processes, HTTP, folds, timers, messages | about 50 | not begun |
| 3 | Buffers, files, modes, the undo, confirmations | about 50 | not begun |
| 4 | Text objects, words, comments, snippets, dired, faces, comint, the shell, and the rest; the row over every name of list A closes the list | about 50 | not begun |

## Piece 1 — the functions of the standalone (list B whole)

### What it is

An entry for each of the 38 names of list B, in the chapters that exist today, by family:

- **Comparison and equality**: `<=`, `>=`, `equal`.
- **Errors** (a new section of the Standard Library): `error`.
- **String Operations**: `concat`, `string-repeat`, `string-char-at`, `string-display-width`,
  `string-printable-p`, `string-toggle-case`, `char-code`, `char-toggle-case`, `hex-encode`,
  `hex-decode`.
- **The List Library**: `stable-sort`.
- **Keymaps**: `keymap-mutable-set!`.
- **Promises** (a new section): `make-promise`, `promise-value`, `promise-then`, `promise-resolved-p`.
- **The Standalone Runtime**, new sections: *Finding a name: apropos, doc, loaded-modules*;
  *Tracing, the last error and the backtrace* (`trace`, `untrace`, `trace-list`, `tlisp-last-error`,
  `tlisp-last-error-json`, `tlisp-backtrace`, `debugger-frame-id`, `debugger-last-report`,
  `debugger-revision-text`); **Formatting Output**: `format--aesthetic`, `format--decimal`.
- **The completion of the minibuffer** (a new section of the Standard Library; under Open 2):
  `marginalia-annotate-builtin-candidates`, `minibuffer-exact-index-bulk`,
  `orderless-filter-candidates`, `vertico-rows-bulk`.

### The census

One line by member is in `GRADE/469/census.md`: the name, the file and the line that define it, the
calls written in the core and in the tests, whether the function value carries a docstring, and
whether the editor binds the name. The list is the code's own: `(apropos "")` in a fresh interpreter
of the standalone profile. The behaviour of each name was measured before a word was written
(`GRADE/469/probe-piece-1.log`, `probe-piece-1b.log`, `probe-trace.log`, `probe-dangling.log`,
`probe-forms.log`).

### What the piece changes beside the entries

- The reference has 485 entries (`@deffn`): the 447 of main and the 38 of the piece.
- One row of an earlier piece changes its pattern: S-18 of `test/unit/format-434.test.ts` read
  `@deffn Function format\b`, which the two new entries of the helpers of `format` also match. The
  row asks for the entry of `format` alone; its pattern now ends the name at a space or at the end
  of the line. The title and the other assertions of the row are as they were.
- Three rows of earlier pieces count the lines of the manual that hold the word `defun` (nine: S-17
  of eval-435, S-19 of list-library-438, S-22 of symbols-436), and S-8 of special-forms-428 compares
  the page of `helpgrep-run defun` with its record. The new text holds no line with that word, so
  those four rows are as they were.
- The tests written before this piece that read a manual: 13 files, each run alone
  (`GRADE/469/per-file/<tag>/`). One invocation over the fourteen files stalled on 2026-12-13 after
  the timeout of a row that is known (`GRADE/469/tests-1-INVALID-stalled-after-a-timeout-in-one-invocation.log`),
  so they are run one file by file under a hard cap (`GRADE/469/per-file.ts`).

### The shape of an entry

```
@deffn Function <= a b
<what it gives, in one or two sentences>
<its errors, when it has some>
<where the name works, when it is not everywhere>
@example
(<= 3 3)                     ; => t
(<= 1)                       ; => error "<= requires exactly 2 numeric arguments"
@end example
@end deffn
```

A line of an example is `(form)  ; => TEXT`. TEXT is what the REPL and `tlisp -e` write for the
value (`valueToString`: `t`, `nil`, a string between quotes, a list between parentheses), or
`error "MESSAGE"` for the message of the error. A form without `; =>` is there for what it sets up.
Every other line of an example is a comment (`;;`): the test refuses any other. The test reads where
a form ends by the rules of the reader (a string, a list), so `; =>` inside a string does not cut it;
it runs each line in the standalone, counts every call of the name of the entry, and fails when the
code does not give TEXT. A value is never written from memory: if the test cannot repeat it, the
line is not written.

An entry whose line names arguments holds one example that calls the name with arguments named as
the line names them, each bound by a `let` of the example:

```
(let ((str "hello") (index 1)) (string-char-at str index))  ; => "e"
```

The test reads that call, requires the names to be those of the line in the order of the line, runs
the call built from the values of the `let`, and runs it again without its last argument (an error)
and with one argument more (an error, or the same answer). So a line whose arguments are exchanged,
lost or written with other names fails, for the 36 functions whose value carries no parameters. For
the two whose value carries them (`format--aesthetic`, `format--decimal`) the line is compared with
the parameters whole. A line written with `...` (`concat`, `error`) is held by examples of two counts
of arguments.

The prose of an entry that no example measures is read against the code by the grader (M-7), not by
a row: the rows read the examples, the line of the entry, the words "standalone only" and "binds
another", and the `.info`.

### Criteria of piece 1

| Id | Criterion | Where it is checked |
|---|---|---|
| M-1 | Every name `(apropos "")` gives has exactly one entry of its kind (Function, or Macro for a macro). | `test/unit/tlisp-reference-469.test.ts`, row 1 |
| M-2 | The line of each entry names the arguments as the code takes them. For the two function values that carry their parameters, the words after the name are those parameters, whole and in order. For every other name, the entry holds a call whose arguments are named as the line names them and bound by a `let`; that call gives what the entry says, fails without its last argument, and fails or gives the same answer with one argument more (a line with `...` is held by examples of two counts). | row 4 |
| M-3 | Each entry says what the name gives, for every kind of argument it accepts. | row 5 (the value of each example); the grader reads the code |
| M-4 | Each entry says its errors, when it has some, by their message; and a name that cannot fail says nothing of errors. | row 5; the grader reads the code |
| M-5 | Each entry has at least one example a reader can type, and every example gives what the entry says and calls the name of the entry (a value is never accepted where an error is asked for, nor the reverse; the call is observed, not read from the text). | row 5 |
| M-6 | Each entry says where the name works, and that is true of the editor. The four names "standalone only" are bound in the standalone and not in the editor. The editor binds another `apropos`: its call without argument opens the prompt of the minibuffer, where the standalone answers an error, and the entry says it. For every other name both bind a function, the entry keeps nothing from the editor, and the last checked example of the entry gives in a fresh editor what it gives in a fresh standalone (the behaviour is compared, not the text of the implementation). | row 3 |
| M-7 | No sentence of an entry is wider than the code on this head: each is read from the code and, where it can be, measured. Row 5 checks the examples; the grader reads every other sentence of each entry against the code on this head, and measures each claim that can be measured with the examples or the probes under `GRADE/469/`. | the grader reads the code beside each entry |
| M-8 | `tlisp.info` is the build of `tlisp.texinfo` by `makeinfo`, committed in the same commit as its source. | row 6; the chain of the end compares the committed file with a build |
| M-9 | The test is red on main for what is missing, and fails again when an entry of the piece is removed or changed to say what the code does not give. | `GRADE/469/red-1.log`; the mutation runs under `GRADE/469/` |
| M-10 | The four typechecks pass; the rows of the piece pass; the tests that read the manual before this piece pass. | `GRADE/469/typecheck.log`, `GRADE/469/green-*.log`; the chain of the end |
| M-11 | Every point under Open is written as its first option, and stays named under Open. | the grader reads this section |

M-8, M-9 and M-10 ask for the record of a run: they are named in the prompt of every round and
judged once, in the chain of the end.

## Open (proposals, until the user decides; a point here is no finding)

Each point is written today as its first option (A). The questions are put to the user before
round 1 (`GRADE/469/QUESTIONS.md`); an answer that chooses another option changes the text.

1. **The line of an entry (the signature).** (A, written) By hand, read from the code: no function
   value of the editor API carries a docstring or its parameters, and of the standalone only 23 of
   164 do. (B) A script writes the first line of each entry from the docstring and the parameters of
   the function value, for the names that have them; for the others there is nothing to read.
2. **The names of the completion in the standalone.** Four names of list B are the bulk primitives of
   the completion of the minibuffer (`marginalia-annotate-builtin-candidates`,
   `minibuffer-exact-index-bulk`, `orderless-filter-candidates`, `vertico-rows-bulk`); the issue says
   six. (A, written) An entry each, in a section of their own, which says they are built for the
   editor and that the standalone binds them because they are in its library. (B) No entry: they are
   named here as internal, with the reason. Whether the standalone should bind them is a question
   outside this issue.
3. **The order of the entries.** (A, written) By family, in the chapters that exist today; the new
   families get a section. (B) Alphabetical, with an index.
4. **A third list the issue does not name: the special forms.** The table of the interpreter
   (`src/tlisp/evaluator/special-form-dispatch.ts`) holds 33 special forms; 12 have no entry in the
   reference: `and`, `or`, `when`, `unless`, `while`, `let*`, `dolist`, `condition-case`,
   `unwind-protect`, `return-from`, `async-let`, `assert-type`. They are functions of neither list,
   so the measure of the lead does not see them. They are called 1,798 times in the core (`and` 609,
   `or` 398, `let*` 272, `condition-case` 183, `while` 162, `dolist` 103). (A, as the issue is
   written) They are not of #469: a question to the user, and a new issue if the answer is yes.
   (B) A piece of #469, after list A.
5. **The three old entries of Comparison.** `=`, `<` and `>` write `#t` and `#f` in their examples,
   and the chapter Data Types names `#t` and `#f` as the two booleans; the printer of T-Lisp writes
   `t` and `nil`. `=` is called "numeric equality" and accepts any two values of one type. These
   sentences are older than this issue. (A, as the order says: touch only what the issue asks) They
   are left as they are. (B) The three entries and the sentence of Data Types are corrected in the
   last piece of #469, under a row. (C) A new issue.
6. **The seven entries of the Testing chapter.** `deftest`, `test-run`, `test-run-all`,
   `assert-true`, `assert-false`, `assert-equal`, `assert-not-equal` name nothing that exists until
   the modules of trt are loaded. The last piece writes the row "an entry names nothing that
   exists"; it needs the list of what exists. (A) A name exists when the editor API, the standalone,
   the table of the special forms or the global environment of the editor with its core loaded has
   it; the seven are named in this spec as the names of a module. (B) The seven entries are removed.

## Out of this issue

- The 1,316 names the modules of the core export: #472, a decision of the user.
- The manual of the editor (`tmax.texinfo`): #470 and #471.
