# RFC-065: what T-Lisp can learn from Rattle about proofs — say what a function may do, and check it

**Status:** PROPOSED on 2026-12-25 at 22:45. Proposed by the lead at the word of the user ("Write up an rfc for it then
close the tab"), from the answer of a Claude session the user had opened with the question "What can T-lisp learn about
formal proofs from rattle?" (its screen, joined, is in `tmax-lead-captures/ask-idea-tlisp-rattle-2026-12-25/`).
**Decided by the user:** only that there is an RFC. **The lead's proposals (not decided):** every lesson, the order of the
pieces (§9) and the six open points of §10, each with its recommended option.

Nothing here is built. The facts about Rattle were read on 2026-12-25 in its own documents (the links are in §1 and §13);
the numbers of its source that the first session quoted (the sizes of its checker, the faults it planted) were not read
again and are not repeated. The facts about T-Lisp were read in the code on main (0aa3d1a6) or measured on the standalone
interpreter (`bun src/tlisp/cli.ts -e`, Bun 1.4.5).

## 0. Summary

Rattle is a language where a program carries a proof that it does what its contract says. T-Lisp cannot do that: it has
no types, it changes global variables, and every word that touches the editor is a TypeScript primitive beneath it. A
proof about such a language would speak about a model of the editor, not the editor.

What transfers is not the mathematics. It is the **discipline**: say what a piece of code promises, keep the promise
apart from the evidence, check the promise with a small trusted thing, and print what a result assumes. Seven lessons
come out of the comparison. **The first is the one to build:**

> **Each `defun` says what it may do** (read only, change a buffer, write a file, start a process), and **a check
> refuses a function that does more than it says.**

This is the one statement "for every input" that T-Lisp can make true without a type theory, because it is a fact about
the shape of the code. The fault it answers is real: on 2026-12-16 a tmax started with the real home folder wrote the
saved workspace of the user back, and replaced the unsaved text of a buffer with the text of the disk (#504, closed).
Whether that write went through a T-Lisp command was not read for this RFC; where a write does, a command that declares
`read` is refused at the load, before the user runs it.

## 1. What Rattle does

Read in [the README](https://github.com/anthropics/rattle), [its threat model](https://github.com/anthropics/rattle/blob/main/rattle/docs/THREAT_MODEL.md)
and [the README of AnTT](https://github.com/anthropics/rattle/blob/main/antt/README.md):

- A function carries a contract, `requires` and `ensures`, written in a second language, AnTT, which is a proof checker.
  A function may be marked `#[total]`; "A system call may block, so a total program does no IO".
- **The statement is kept apart from the evidence.** "Proofs can't contain holes or add their own axioms, and
  specifications can't depend on `proofs/`."
- **Only a small checker is trusted.** "The borrow checker and proof generator are not trusted, since AnTT checks their
  output." AnTT has "a minimal kernel that rechecks each term produced by its elaborator", and a second, slow kernel to
  recheck an important result with.
- **What is trusted is written down**, with its holes: "no person has read the kernel line by line"; "AnTT has accepted
  false statements because of stale files"; "a library that builds can still have a false contract".
- **A result prints what it assumes.** A verified build writes the axioms it used to `NAME.verdict.axioms`, and "one
  false axiom voids every guarantee".
- **The limit of the proof is said.** "Our proofs end at a model of x86 and Linux, whose match with the real ones is
  tested, not proved." "Rattle makes no guarantees for a program that's built without proofs."
- It is "a research preview. Not maintained and not accepting contributions."

## 2. What stands today in T-Lisp

Read on main, or measured:

- **2,948 `defun`** in the `.tlisp` files of `src`. **6 `defmacro`**, all six in the test library: the code of the editor
  has no macro of its own. A `defun` is a special
  form: `(defun name params [docstring] body...)` (`src/tlisp/evaluator/special-form-dispatch.ts:83`). It has no place
  for a declaration.
- **About 520 places where a primitive is registered** in the TypeScript (123 by `defineBuiltin`, 399 by `api.set`), in
  the files of `src/tlisp/*-ops.ts`, `src/tlisp/stdlib.ts` and `src/editor/api/*.ts`; nine act on a workspace, `workspace-save` among them. **No list says
  which of them writes a file or starts a process.**
- **The body of a function cannot be read as data.** A function value keeps its name, its docstring, its parameters and
  a closure (`src/tlisp/types.ts:113`); `(symbol-function 'f)` prints `#<function f>`; `function-body` does not exist
  (measured: "Undefined symbol: function-body"). The body is data only inside the `defun` form, when it is evaluated.
- **Global state is ordinary**: 527 `defvar` and 631 `set!` in the same files.
- **The tests are a list of pass or fail.** `deftest` puts a body in a registry (`src/tlisp/core/trt/trt.tlisp:83`);
  `trt--run-one` records one boolean, an error and a time for each. `tmax --test` exits 0, 1 or 2 (`src/cli/launcher.ts:58`:
  pass, fail, "no-tests"). **Among many tests, a function with no test is not seen**: a module without tests and a module
  full of them both give zero failures. A search of the test library finds no skip and no third verdict. `parametrize`
  exists (`src/tlisp/core/trt/parametrize.tlisp`) and a search finds no use of it in the `.tlisp` files of `src` and
  `test`.
- **A failure does not show the values.** Everything but a string, a number, `nil` and `t` prints `<value>`
  (`src/tlisp/core/trt/assertions.tlisp:37`): a list, a symbol, a hashmap and a function print the same.
- **A limit is a crash, not a verdict.** Measured: recursion that is not tail-recursive passes at depth 12,000; at
  50,000, at 80,000 and at 100,000 it ends with `RangeError: Maximum call stack size exceeded`, exit 1, and
  `condition-case` does not catch it.
- **A test on a mock does not say so.** `mock-fn` makes a fresh function and records its calls
  (`src/tlisp/core/trt/mock.tlisp`); the log is cleared before each test; a result does not name the functions that were
  mocked.
- What exists and points the same way: the **scope of an evaluation** (`src/tlisp/evaluation-scope.ts`, RFC-043) says who
  started a piece of code — a command, an `eval`, a callback, another method of the daemon — not what the code may do.

## 3. The seven lessons

Ordered by what each would change in what gets built.

| # | The lesson | In Rattle | In T-Lisp today | The change proposed |
|---|---|---|---|---|
| 1 | **Say what a function may do, and check it** | a function marked total does no IO; a contract says which calls a function makes | nothing stops a function from doing anything | a declaration on `defun`, a class for each primitive, a check at the load (§4) |
| 2 | **Keep the statement apart from the evidence** | specifications cannot read `proofs/` | the claim is inside the body of a `deftest`; no module says what it promises | a **law**: a named statement; tests are its evidence (§5) |
| 3 | **"Not checked yet" is a verdict of its own** | a proof with a hole is refused by the final check; a library may hold unproved modules | a function with no test is invisible; a limit is a crash | a third verdict for a module, and a limit reported as a result (§6) |
| 4 | **Print what a result assumes** | the axioms of a build are printed and written to a file | a mock, a fixture and the path of the interpreter are not named | each result names them (§7) |
| 5 | **Trust a small checker, and attack it** | the generator is not trusted; AI agents audited nearly all of the folder | faults are planted in the code under test (the walks of a grading round), not in the runner | plant faults in the runner, the assertions and the gates, and keep the counts (§7) |
| 6 | **Check every case of a small domain, and print the domain** | a proof holds for every input | examples written one by one | for a pure function, run every case of a small domain (§7) |
| 7 | **Show the goal when a check fails** | AnTT prints the goal and its normal form | `<value>` | print the two values (§7) |

## 4. Lesson 1: say what a function may do, and check it

### 4.1 The declaration

A `defun` may carry a `declare` list at the start of its body, after the docstring, in the form Emacs uses:

```lisp
(defun markdown-datatable-filter-rows (rows text)
  "Keep the rows whose text contains TEXT."
  (declare (effects read))
  ...)
```

### 4.2 The classes

Each class allows the ones before it. The list is the open point O-1.

| Class | A function of this class may |
|---|---|
| `pure` | use its arguments and T-Lisp values only: arithmetic, lists, strings, a match against a pattern |
| `read` | also read the editor and the disk: the text of a buffer, the cursor, a file |
| `buffer` | also change buffers, the cursor, the modes and the windows |
| `prompt` | also ask the user (it waits for the answer) |
| `file` | also write, rename and delete files, and save a workspace |
| `process` | also start a process, write to it and signal it |

A function with no declaration is of the class `process`: it promises nothing, and nothing is checked against it. The
check is useful only where a promise is made.

### 4.3 The check

The body is walked where it is data: when the `defun` form is evaluated. The walk finds every call in the body, macros
expanded first, and the function **does more than it says** when it reaches:

- a primitive of a higher class;
- a `defun` that declares a higher class;
- a `lambda` or another `defun` of a higher class given to a function of a lower class (a `lambda` is of the highest
  class its own body reaches).

**The holes**, printed with each result, as the axioms of Rattle are:

- a call through a variable (`funcall`, `apply`, a function held in a list or a hashmap): the class of the function is
  not known where it is called;
- `eval` on a built string;
- a function handed to a callback that runs later (a filter of a process, a timer).

A function that does one of these is of the class `process`, whatever it declares, unless the call is written as an
exception in its declaration — and each exception is printed.

### 4.4 The trusted base

It is written down, as Rattle writes its own:

- **The table of the primitives.** Each primitive has its class, said by hand: the class of `workspace-save` is a fact
  about TypeScript, which the walk does not read. This is the place where T-Lisp is in the situation Rattle names for its
  foreign code: "Each foreign function's contract becomes an axiom".
- **The walk itself.** Small, and attacked (lesson 5): faults planted in it must be caught.
- **`defun`, `lambda` and the forms the walk reads.** A special form added later that calls code is a hole until the walk
  knows it.

## 5. Lesson 2: keep the statement apart from the evidence

A **law** is a named statement about a function, written as a predicate over its parameters:

```lisp
(deflaw filter-rows-keeps-order (rows text)
  "The rows kept are the rows of ROWS that hold TEXT, in their order."
  (lambda (rows text) (equal (filter-rows rows text) (keep-if (lambda (r) (string-include-p text r)) rows))))
```

A law is not run by itself. A test is **evidence** for a law when it names it:

```lisp
(deftest filter-rows-three-rows (law filter-rows-keeps-order) ...)
```

What it gives: to know what a module promises, a reader reads its laws and not its tests (as, in Rattle, a reader reads
the contracts and not the proofs); and a law with no test is seen — which is lesson 3. The names `deflaw`, `keep-if` and
`string-include-p` are examples: the two functions are not checked to exist.

## 6. Lesson 3: "not checked yet" is a verdict of its own

- **A module reports three counts**: its functions, its functions that a test reaches, and its laws with and without
  evidence. A module with no test is then seen beside one that is full of them.
- **A limit is a result.** When a test ends by the stack, by a timeout or by memory, the run reports it as a third
  verdict, and the exit code says so. Today that test kills the run (`tmax --test` exits 1 with a stack trace).
- **A function that declares more than it may do** is the same kind of verdict: the module is not accepted.

## 7. Lessons 4 to 7, shorter

- **Print what a result assumes.** Each result names the fixtures it used, the functions that were mocked, and whether
  the test ran through the daemon (`tmax --test` does: `src/cli/launcher.ts:283`) or on the standalone interpreter.
- **Attack the checker.** The grading rounds already plant faults in the code under test. The new step is to plant them
  where a fault hides every other: in the runner of the tests, in the assertions, in the gates of a landing, and in the
  walk of §4.3 — and to keep the counts, killed and survived.
- **Check every case of a small domain.** For a `pure` function on a small domain (a function of a boolean and a keyword;
  a parser over the strings of length at most three from an alphabet of two letters), run every case and print the
  domain. It is a real proof of the finite statement, and of nothing more: T-Lisp has no induction.
- **Show the goal.** A failed `should-equal` prints both values, any value: its type, its length and its content up to a
  bound.

## 8. What not to take

- **A dependent type theory inside T-Lisp.** The values are untyped, 631 `set!` change global variables, and the editor
  is reached through TypeScript primitives. A proof would speak about a model of all that. Rattle has the same gap at
  its machine model and says so — and it controls its whole stack, where T-Lisp does not control Bun.
- **A proof that a command is right.** Lesson 1 says what a function may *do*, never what it *returns*.

## 9. The pieces (the lead's proposal; none is decided)

Each piece is graded and lands on its own.

| Piece | What it builds | What is seen at its end |
|---|---|---|
| 1 | The table of the primitives: one file, a class for each of the about 520; a row that refuses a registered primitive missing from it | nothing changes for the user; a new primitive cannot be added without its class |
| 2 | `declare` in `defun`, the walk, the holes; `M-x tlisp-check-effects` on a buffer | a command that says what each function of the buffer reaches |
| 3 | The commands that promise to read only declare `read` (the list is O-5), and the load of the modules of the editor checks them | a command that writes while it says `read` is refused at the load |
| 4 | Lesson 3: the three counts of a module; a limit as a third verdict | `tmax --test` names a module with no test and a test that died by a limit |
| 5 | Lesson 7: both values in a failure | a failed test can be read |
| 6 | Lessons 2, 4, 5 and 6, if the user wants them | O-6 |

## 10. Open points (the lead's proposals; none is decided)

| Point | The question | Recommended |
|---|---|---|
| O-1 | The classes | `pure`, `read`, `buffer`, `prompt`, `file`, `process`, each allowing the ones before it. Fewer classes (`pure`, `buffer`, `file`, `process`) hide a prompt, which waits for the user. |
| O-2 | A primitive that is in no class | taken as `process`, the highest: the check refuses until the table is complete. The other way (the lowest) lets a writing primitive in by omission. |
| O-3 | Where the class of a primitive lives | one table in one file, with a row that refuses a primitive outside it. The other way — the class typed into each of the 520 registrations — cannot be forgotten, and touches 520 places in one piece. |
| O-4 | Is the check a gate? | yes, at the load of the modules of the editor, in piece 3, after the declarations of piece 3 are right. Without a gate the declarations grow old. |
| O-5 | The first functions that declare | the commands that promise to read only: the filter and the search of the task list, the occur list, the help, the commands that describe a function or a key. Every `defun` at once is 2,948 declarations. |
| O-6 | Lessons 2, 4, 5 and 6 | piece 4 and piece 5 first (small, seen at once); lesson 2 waits: a law per function is a second way to write the claim, and it pays only when a module has laws for most of what it exports. |

## 11. Alternatives considered

- **Check the effects in TypeScript only** (the existing scope of an evaluation, RFC-043). It says who started the code;
  it does not say what a `defun` may do, and the commands of the editor are written in T-Lisp.
- **Read the bodies from the source files** with the parser, not from the `defun` form. It works on a file that is not
  loaded; it loses the functions built at run time and the macros as they were expanded. `M-x tlisp-check-effects` on a
  buffer can use it later.
- **Forbid the primitives in a mode** (no `process` primitive exists while a mode is on). It stops a command at run time,
  at the first key; the declaration stops it at the load, before the user runs it.

## 12. Out of scope

- Types, contracts on values, a proof of what a function returns.
- The TypeScript of the primitives: the class of a primitive is said by hand.
- The old runner and the engine of the pipeline.

## 13. Related

- Rattle: [the repository](https://github.com/anthropics/rattle), [the threat model](https://github.com/anthropics/rattle/blob/main/rattle/docs/THREAT_MODEL.md),
  [AnTT](https://github.com/anthropics/rattle/blob/main/antt/README.md). Its own open question is the subject of lesson 1:
  "Contracts can say which system calls a function makes and whether it may panic or fail to terminate, but each
  statement has its own mechanism."
- In this repository: [RFC-001](RFC-001-trt-framework.md) (the test library), [RFC-009](RFC-009-elm-purity-gap-analysis.md)
  (purity of the TypeScript core; this RFC is about the T-Lisp above it), [RFC-043](RFC-043-tlisp-debugger.md) (the scope of an
  evaluation), [RFC-057](RFC-057-agent-corrections-enforcement.md) (each rule enforced at the highest level that works),
  [RFC-060](RFC-060-one-owner-of-the-machine.md) (one owner of the machine: a run that writes is a run that was started).
- #504: a tmax started with the real home folder writes the saved workspace back.
