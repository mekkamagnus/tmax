# SPEC-437: the twelve idioms of SPEC-054: `reduce`, `push`, `pop`, `incf`, `decf`, `case`, `ecase`, `dotimes`, `labels`, `flet`, `prog1` and `prog2`

**Status:** Proposed (L1, row 5 of 8; issue #437)
**Date:** 2026-12-11
**Branch:** `l1-437`, from `main` `d8bdf552`; rebased onto `main` `63eb38cd`
after the 9 of round 2, before the landing

The measures, the decisions and the logs this spec names (`GRADE/437/…`,
`L1-ORDER.md`) are records of the worktree and are not committed: every fact
this spec states is written here.

## 1. Goal

A program of either profile folds a list, stacks values, counts, chooses by a
value, repeats, binds functions for a part of its code and keeps the first or
the second value of a sequence, with the names Common Lisp gives to these
twelve idioms.

- **`reduce`** is a function written in T-Lisp, in the library file of #434
  (`src/tlisp/library.ts`).
- **The other eleven are macros written in T-Lisp**, in the same file. Each
  is one `defmacro` with a docstring; the work is done by the forms of the
  language that exist on main: `let`, `if`, `cond`, `while`, `set!`, `progn`
  and `lambda`. A value a macro must keep between two reads is bound to a
  symbol of `gensym`.
- **No line of TypeScript is written for the twelve**: the library is a text
  of T-Lisp inside one string of TypeScript. The evaluator, `stdlib.ts` and
  `types.ts` do not change.

What the row changes beside the twelve names:

- **The manual** has a section, Idioms, with twelve entries
  (`docs/tmax/tlisp.texinfo`), and `tlisp.info` is rebuilt.
- **The records of three tests are maintained**: the names the library binds
  (S-16a of `tlisp-library-434`), the macro values the editor holds before
  and after the framework is loaded (S-4 of `macro-page-428`), and the list
  of the callables of the editor, which has one name more (S-3 and S-4 of
  `command-docstrings-429`).
- **Six steps of SPEC-054 have their boxes ticked**, with a line under each
  that says where the form is built: steps 4, 5, 7, 8, 9 and 11.

## 2. What is on main today (`d8bdf552`)

Measured on 2026-12-11. The measures 1c, 2b and 4b were made on the binary
of `main` (`head=d8bdf552`); the measures 5, 6, 7 and 11 on the binary of the
row. `measure-3-sbcl.log`, `measure-5-sbcl.log`, `measure-8-sbcl.log`,
`measure-9-sbcl.log`, `measure-10-sbcl.log` and `measure-12-sbcl.log` are
Common Lisp (sbcl 2.5.2); `measure-4-sbcl.log` is the second half of the
script of the third. What `GRADE/437/known.md` names as a try is not a
measure.

**The names**

- In the standalone none of the twelve names is bound (`measure-1c.log`:
  `boundp` and `fboundp` answer nil for each). A call is the error
  `Undefined symbol: reduce` (`live-before-3.log`, the report of the binary
  of `main` under `GRADE/437/evidence/before/report.txt`).
- The library holds three names: `macroexpand-1`, `macroexpand` and
  `gensym` (`src/tlisp/library.ts` on `main`).
- The editor has 1577 callables and 252 commands (the titles of S-3 and S-4
  of `test/unit/command-docstrings-429.test.ts` on `main`), and holds no
  macro value before the framework is loaded (S-4 of
  `test/unit/macro-page-428.test.ts` on `main`).

**What the dialect gives a macro** (`measure-2b.log`, `measure-4b.log`)

- A `defmacro` takes one body expression, with a docstring before it or
  without; its parameters are required ones and `&rest` (`evalDefmacro`,
  `src/tlisp/evaluator.ts`). There is no `&optional` for a macro: a macro
  with one or two arguments takes `&rest` and reads its list.
- A clause of `cond` has exactly one expression: `(cond (nil 1) (42))` and
  `(cond (nil))` are the error `cond clause must have exactly 2 elements:
  condition and expression`. `otherwise` is no key of `cond`:
  `(cond (nil 1) (otherwise 2))` is `Undefined symbol: otherwise`. A clause
  whose test is `()` is true.
- `()` is true and is not `nil`: `(if '() 1 2)` gives 1 and `(eq nil '())`
  gives nil. `null` answers t for both.
- `(cons 1 nil)`, `(car nil)` and `(cdr nil)` are errors (`cons requires
  second argument to be a list`, `car requires a list argument`); `(cons 1
  (list))` gives `(1)`, and `(cdr (list))` gives `()`.
- `set!` gives the new value, and refuses a name that is not a symbol: `set!
  first argument must be a symbol (variable name)`. `setq` is the same for a
  variable that exists.
- `let` binds in parallel: `(let ((a 1)) (let ((a 2) (b a)) (list a b)))`
  gives `(2 1)`. A `let` with no body is an error.
- An environment is changed in place: a lambda made inside a `let` sees a
  `set!` made after it (`(let ((f nil) (g nil)) … (funcall f 3))` gives the
  value of the recursion, `measure-2b.log`, `closure-sees-set`).
- A name bound by `let` hides a function of the same name:
  `(let ((macroexpand-1 3)) (macroexpand-1 '(when t 1)))` is `Cannot call
  non-function: number`.
- In the arguments of a macro (not evaluated), `t` is `eq` to `t`, `nil` to
  `nil`, and `(eq x 'otherwise)` answers for `otherwise`: a clause of `case`
  is read with `eq` (`measure-4b.log`, `shape-t`, `shape-nil`,
  `shape-otherwise`). `(listp x)` answers t for a list and nil for `nil`,
  `t` and a number; `(atom x)` the opposite.
- `symbolp` answers nil for `nil` and for `t`.
- `>=`, `<=`, `let*`, `append`, `reverse`, `nth` and `length` exist.
  `consp`, `eql`, `first`, `block`, `return`, `catch` and `function` are bound
  nowhere (`measure-2b.log`), `cadr` (`measure-1.log`), `throw`
  (`measure-7.log`) and `type-of` (`measure-6.log`). `member` takes two
  arguments and no `:test`.
- `error` with a string gives the message with its quotes: `(error "the
  text")` signals `"the text"`. With a string that holds `%s`, `%d` or `%%`
  and another argument it puts the arguments in the string: `%s` writes
  `[object Object]` for each element of a list and nothing for the empty
  list, and `null` for `nil` (`measure-4b.log`, `err-list`, `err-nil`). With
  arguments of any other shape it joins them with a space, each as `print`
  writes it: a symbol by its name, a list in parentheses (`src/tlisp/stdlib.ts`,
  the builtin `error`; `measure-7.log`, `error-join-path`).
- A `defun` or a `defmacro` made inside a function is bound in the scope of
  that call only.
- A dotted form does not read: `(case 5 (1 'a) . rest)` is the error of the
  reader `Unexpected character '.'`, before any macro runs (`measure-7.log`).
- A function of `labels` that calls itself by name in tail position runs
  through 11000 turns (`measure-5.log`, `l7`); the same recursion through
  `funcall` stops with `Maximum call stack size exceeded` at a depth of 11000
  (`l8`). A direct call that is not in tail position is not a tail call: the
  factorial of S-15 calls itself under `*`; the depth it reaches was not
  measured.

**What Common Lisp does** (sbcl 2.5.2: `measure-3-sbcl.log`,
`measure-5-sbcl.log`)

- `(reduce #'+ '(1 2 3) :initial-value 0)` gives 6. The positional call
  `(reduce #'+ 0 '(1 2 3))` signals `SIMPLE-PROGRAM-ERROR: odd number of
  &KEY arguments`. `(reduce 7 0 '(1))` signals the same error
  (`measure-3-sbcl.log`, `measure-8-sbcl.log`).
- `(push 1 s)` gives the new list `(1)`; `(pop s)` gives the first element
  and leaves the rest. `(pop s)` on `nil` gives `NIL` and leaves `NIL`. `(push 1)`
  and `(pop)` are errors of the number of arguments.
  `(push 0 (car l))` and `(pop (car l))` work: the place is general
  (`measure-3-sbcl.log`, `measure-12-sbcl.log`).
- `(incf c)` gives the new value; on a string it signals
  `SIMPLE-TYPE-ERROR`. DELTA is evaluated before PLACE is read: `(let ((c
  0)) (list (incf c (setq c 100)) c))` gives `(200 200)`, `(let ((c 10))
  (list (decf c (setq c 100)) c))` gives `(0 0)`, and a place that counts
  its reads gives `(:DELTA :READ :WRITE)` for both
  (`measure-9-sbcl.log`, `measure-10-sbcl.log`). For `push` the order is
  the item, the reading and the writing (`(:ITEM :READ :WRITE)`), and `pop`
  reads the place once (`measure-10-sbcl.log`).
- A function of the caller cannot be named `+` or `cons` under a call of
  `incf` or `push`: sbcl refuses the form at compilation
  (`measure-12-sbcl.log`).
- `case` compares with `eql`: `(case 1 (1.0 'float))` gives `NIL`, a
  string written in a clause gives no match, and a copy of it gives no match
  either (`measure-3-sbcl.log`, `measure-8-sbcl.log`, `measure-12-sbcl.log`).
  A clause written `(nil body…)` holds no key there: `(case nil (nil 'is-nil)
  (t 'default))` gives `DEFAULT`. A clause of `t` that is not the last one is
  refused at expansion (`Bad CASE clause`), and `otherwise` alone as much;
  a clause written `((t) body)` holds the key `t`. A clause with no body
  gives `NIL`, and a key alone is a key. An empty clause is refused at
  compilation (`measure-12-sbcl.log`).
- `ecase` signals `CASE-FAILURE: 9 fell through ECASE expression. Wanted one
  of (1 2).` A clause written `(t body)` in `ecase` holds the key `t` there:
  `(ecase t (t 'd) (1 'a))` gives `D` (`measure-12-sbcl.log`). An empty
  clause is refused at compilation.
- `dotimes` takes an integer: `(dotimes (i 2.5) …)` signals
  `SIMPLE-TYPE-ERROR`; `-1` runs zero turns. `(dotimes (i 3 i))` gives 3 and
  `(dotimes (i 10 (1+ i)) (incf i 4))` gives 11: RESULT sees the variable at the
  end of the loop, after its last increment. A body that raises the variable
  by 4 at each turn runs twice, and sees 4 and 9: `(2 (4 9))`. `(dotimes (i
  100) (when (= i 3) (return 99)))` gives 99: the loop is a block
  (`measure-3-sbcl.log`, `measure-12-sbcl.log`).
- `labels` binds functions that see each other; `flet` binds functions that
  do not: in both, a name bound twice keeps the last function (`TWO`), a body
  may be empty, the parameters take `&optional` and `&rest`
  (`((1 7 NIL) (1 2 (3)))`), and the name is undefined after the body
  (`UNDEFINED-FUNCTION`) (`measure-5-sbcl.log`, `measure-8-sbcl.log`,
  `measure-12-sbcl.log`).
- `(prog1 a b c)` gives the first value, `(prog2 a b c)` the second, in the
  order of the expressions (`(:FIRST :SECOND)`); `(prog2 a)` is an error
  (`measure-3-sbcl.log`, `measure-5-sbcl.log`, `measure-10-sbcl.log`).

## 3. The rule

### 3.1 The names and where each lives

| Name | Kind | Written in | The standalone | The editor |
|---|---|---|---|---|
| `reduce` | function | T-Lisp, the library file | yes | yes |
| `push`, `pop` | macros | T-Lisp, the library file | yes | yes |
| `incf`, `decf` | macros | T-Lisp, the library file | yes | yes |
| `case`, `ecase` | macros | T-Lisp, the library file | yes | yes |
| `dotimes` | macros | T-Lisp, the library file | yes | yes |
| `labels`, `flet` | macros | T-Lisp, the library file | yes | yes |
| `prog1`, `prog2` | macros | T-Lisp, the library file | yes | yes |

- The twelve were free in both profiles, so they go into the library, which
  each profile evaluates in the environment of the BUILTINS when its
  interpreter is made (correction 11 and 17 of `L1-ORDER.md`). A module, the
  global scope and a script reach them without `require-module`.
- The library has fifteen top-level forms: the three of #435 and #436, one
  `defun` and eleven `defmacro`. No name is added in the global environment
  (S-16a of `tlisp-library-434`, S-22).
- None of the twelve is a special form: `SPECIAL_FORMS` does not know them
  (S-22). `when` and `unless` stay the special forms they are on main.
- An Editor makes its own interpreter in its constructor (`this.interpreter
  = new TLispInterpreterImpl()` and, in the same constructor, `loadTlispLibrary(this.interpreter)`,
  `src/editor/editor.ts`): no path gives an Editor an interpreter made
  elsewhere, so every Editor has the twelve (S-26).
- The eleven macros are macro values: `fboundp` answers nil for them and
  `boundp` answers t, as for every macro (the rule of #436). `reduce` is a
  callable of the editor: the list has 1586 names, the 1585 of `main` after #445
  landed and this one, and still 252 commands.
- In the editor, the eleven are the only macro values the editor holds before
  the framework is loaded; after it the editor holds those eleven and the six
  of TRT (S-4 of `macro-page-428`).
- The text is the same for a binary built without an asset: `build:tlisp`
  names none (S-28), and the live proof runs on `./dist/tlisp` (4).

### 3.2 `reduce`

`(reduce function initial list)` gives INITIAL folded by FUNCTION over LIST,
from the left.

- FUNCTION is called with the value so far and one element, for each element
  of LIST in its order; what it gives is the value so far. The value after
  the last element is the answer. With no element the answer is INITIAL.
- FUNCTION is called as `funcall` calls it: a lambda, or a symbol that names
  a function. FUNCTION is not called when LIST holds no element.
- LIST must be a list; `nil` is not one. Another value is the error
  `reduce requires a function, an initial value and a list`.
- Three arguments exactly: another number is the arity error of a function
  written in T-Lisp (`lambda expects 3-3 arguments, got 2`).
- The test of SPEC-054 whose initial value is `nil` is written with
  `(list)` in this row: `(reduce (lambda (a b) (cons b a)) (list) '(1 2 3))`
  gives `(3 2 1)`.

### 3.3 `push` and `pop`

- `(push item place)` puts ITEM at the head of the variable PLACE and gives
  the new list. ITEM is evaluated once, before PLACE is read. PLACE must be
  the name of a bound variable. The order is seen when ITEM gives PLACE its
  value: `(push (progn (defvar late (list)) 1) late)` is not an error and makes `late` hold
  `(1)`.
- A variable that holds `nil` takes its first value: after `(push 1 s)` and
  `(push 2 s)`, a `s` that held `nil` holds `(2 1)`. A variable that holds
  the empty list takes it the same way. The test for `nil` is what the
  issue asks: `cons` changes in no row.
- `(pop place)` gives the first element of the variable PLACE and makes
  PLACE the rest of its list. PLACE is read once. A variable that holds
  `nil`, or the empty list, gives `nil` and keeps its value.
- The place is a variable alone for the four macros of 3.3 and 3.4. A place
  of another kind (`(car l)`, `(quote s)`, `nil`) is refused by the macro
  itself, before anything is evaluated, with the error `<name> requires the
  name of a variable as its place`. Generalized places stay out of scope
  (RFC-016); a comment in the library says so.

### 3.4 `incf` and `decf`

- `(incf place [delta])` adds DELTA to the variable PLACE, 1 when DELTA is
  not written, and gives the new value. `(decf place [delta])` takes DELTA
  from PLACE the same way.
- DELTA is evaluated before PLACE is read, as Common Lisp does: `(let ((c
  0)) (list (incf c (setq c 100)) c))` gives `(200 200)`. DELTA is evaluated
  once.
- A variable that holds no number makes the error of `+` or of `-`.

### 3.5 `case`

`(case key clause…)` gives what the first clause whose keys hold KEY gives.

- KEY is evaluated once, into a symbol of `gensym`.
- A clause is `(keys body…)`. KEYS is a list of values, or one value alone,
  and none of them is evaluated: a clause is chosen when one of its keys is
  `equal` to KEY, as the issue states.
- The clause whose first element is `t` or `otherwise` holds every key, and
  is chosen when no clause before it does. An empty clause, and a clause whose
  keys are the empty list, are never chosen.
- The last value of the body is given, and every expression of the body is
  evaluated; a clause with no body gives `nil`. When no clause holds KEY the
  value is `nil`.
- The expansion is `(let ((g key)) (cond (test body) …))`: the test of a
  clause of several keys is `(or (equal g 'k1) (equal g 'k2) …)`, in the
  order of the source; with no clause at all the `cond` holds the clause
  `(nil nil)`, which `cond` requires.

### 3.6 `ecase`

- `(ecase key clause…)` gives what `case` gives when a clause holds KEY, and
  makes an error when none does.
- The expansion binds KEY once and calls `case` with the clauses and one
  more clause at the end: `(error 'ecase: g 'fell 'through 'the 'ecase
  'expression: 'wanted 'one 'of '(k1 k2 …))`. So `macroexpand-1` of `ecase`
  shows a call of `case`.
- The error is of the kind `RuntimeError`, a handler of `condition-case`
  catches it as `error`, and its message is `ecase: 9 fell through the
  ecase expression: wanted one of (1 2)`. The key is written as `print`
  writes it: a string between quotes, a list in parentheses
  (`measure-7.log`). The words are
  given to `error` as symbols because `error` writes a string between
  quotes and joins the other values as `print` writes them (2).
- A clause whose first element is `t` or `otherwise` is refused when the
  macro runs: `ecase takes no clause of t or otherwise`.
- An empty clause is never chosen and adds no key to the error: `(ecase 9 ())`
  gives `ecase: 9 fell through the ecase expression: wanted one of ()`.

### 3.7 `dotimes`

- `(dotimes (var count [result]) body…)` evaluates BODY with VAR bound to 0,
  1, and so on while VAR is less than COUNT, then gives RESULT, or `nil`
  when RESULT is not written.
- COUNT is evaluated once, before the first turn, into a symbol of
  `gensym`. RESULT is evaluated with VAR bound to the value it has when the
  loop ends, after its last increment: COUNT for an integer COUNT when the
  loop ran and BODY did not change VAR, 0 when the loop did not run, 3 for
  2.5, and 11 for `(dotimes (i 3 i) (setq i 10))`.
- With a COUNT of zero or less BODY is not evaluated. A COUNT that is a
  number and not an integer runs the loop until VAR is not less than it:
  2.5 gives three turns. A COUNT that is no number is the error of `<`.
- BODY sees VAR and can change it: the next turn adds 1 to the value VAR has
  then, and the loop ends when that value is not less than COUNT.
  `(let ((n 0) (r (list))) (dotimes (i 10) (setq n (+ n 1)) (setq i (+ i 4))
  (setq r (cons i r))) (list n (reverse r)))` gives `(2 (4 9))`, as on sbcl
  (`measure-12-sbcl.log`, `measure-11.log`).
- VAR is bound in the loop and in RESULT only. BODY may have no expression.
- The expansion is `(let ((var 0) (limit count)) (while (< var limit) body…
  (set! var (+ var 1))) result)`.

### 3.8 `labels` and `flet`

- `(labels ((name params body…)…) body…)` evaluates BODY with each NAME
  bound to a function, and gives the last value of BODY. Each function sees
  every NAME of the list.
- The expansion binds every NAME to `nil`, then makes each function with
  `set!`: `(let ((f nil) (g nil)) (set! f (lambda …)) (set! g (lambda …))
  body…)`. An environment is changed in place (2), so each lambda sees the
  functions made after it.
- `(flet ((name params body…)…) body…)` does the same, and each function is
  made before the NAMEs are bound: `(let ((f (lambda …)) (g (lambda …)))
  body…)`. A `let` binds in parallel (2), so a NAME called inside one of
  the functions is the one outside this `flet`.
- A binding is `(NAME PARAMETERS BODY…)`: NAME a symbol, PARAMETERS a list.
  Another shape is the error `each binding of labels must be (NAME
  PARAMETERS BODY…)` (and of `flet`). A function may have no body, and the
  BODY may have no expression: both give `nil`.
- The NAMEs are bound in BODY and in the functions of `labels` only.
  PARAMETERS are what a `lambda` takes: `&optional` and `&rest`.
- A name bound twice keeps the last function, as in Common Lisp.

### 3.9 `prog1` and `prog2`

- `(prog1 expression…)` evaluates the expressions in their order and gives
  the value of the first; its first value is bound to a symbol of `gensym`.
  `(prog2 first second expression…)` gives the value of the second: its
  expansion binds the value of `(progn first second)`, which is the second,
  to a symbol of `gensym`.
- `prog1` takes at least one expression and `prog2` at least two; another
  call is the error `prog1 takes at least one expression` or `prog2 takes at
  least two expressions`. An error in a later expression stops the ones
  after it.

### 3.10 The errors

| Call | Error |
|---|---|
| `(reduce f i nil)` | `"reduce requires a function, an initial value and a list"` |
| `(push 1 (car l))`, `(push 1 's)`, `(push 1 nil)` | `"push requires the name of a variable as its place"` |
| `(push 1)` | `macro push expects 2 arguments, got 1` |
| `(pop nil)` | `"pop requires the name of a variable as its place"` |
| `(incf)` | `"incf takes a variable and at most one delta"` |
| `(incf (car l))` | `"incf requires the name of a variable as its place"` |
| `(case)` | `"case takes a key and its clauses"` |
| `(case 5 1 'a)` | `"each clause of case must be a list"` |
| `(ecase 9 (1 'a))` | `ecase: 9 fell through the ecase expression: wanted one of (1)` |
| `(ecase 2 (t 'd))` | `"ecase takes no clause of t or otherwise"` |
| `(ecase 5 1)` | `"each clause of ecase must be a list"` |
| `(dotimes (i))` | `"dotimes takes the list (VAR COUNT [RESULT]) and a body"` |
| `(labels f 1)` | `"labels takes a list of bindings and a body"` |
| `(labels ((f x)) 1)` | `"each binding of labels must be (NAME PARAMETERS BODY...)"` |
| `(flet)` | `"flet takes a list of bindings and a body"` |
| `(prog1)` | `"prog1 takes at least one expression"` |
| `(prog2 7)` | `"prog2 takes at least two expressions"` |

The calls are schematic: a name a call reads must be bound (`(reduce f i
nil)` with `f` and `i` bound).

- A message written between quotes in this table comes from the builtin
  `error` with a string, which keeps the quotes of the string (2). It is
  the message of `gensym` on `main`, unchanged.
- The errors a macro makes before its expansion are of the kind
  `RuntimeError`; the arity errors of `push` and `pop` come from
  `defmacro` itself.
- A name that has no value keeps the error of the evaluator:
  `(push 1 zz)` is `Undefined symbol: zz`.

### 3.11 The records of the tests that are maintained

- `test/unit/tlisp-library-434.test.ts` (S-16a): the names of the fifteen
  top-level forms of the library, in the order of the text, and the head of
  each of the twelve: one `defun`, then eleven `defmacro`.
- `test/unit/macro-page-428.test.ts` (S-4): before the framework is loaded
  the editor holds the eleven macros of the library and no other macro
  value; after it, the eleven and the six of TRT.
- `test/unit/command-docstrings-429.test.ts` (S-3, S-4): 1586 callables,
  the 1577 and `reduce`; the macros are not callables.
- `docs/specs/SPEC-054-*`: the boxes of steps 4, 5, 7, 8, 9 and 11 are
  ticked. A box or a bullet of them that said another place or another form
  than what was built says now what was built, between brackets with the name
  of the row (`[SPEC-437: …]`), and the words of SPEC-054 stay or are named
  there; each step has a line under it that says, box by box, where the form
  is built. The acceptance criteria of phase 2 are not ticked: one of them is
  a test this row cannot pass as written (`(cons b a)` from `nil`: `(cons 1
  nil)` is an error), and one is about `format`.
- The test of the docstrings of #430 (`test/unit/docstrings-430.test.ts`) is
  not on `main` at this row; `reduce` has a docstring, for the row that
  lands it.

### 3.12 The manual

- `docs/tmax/tlisp.texinfo` has the section Idioms, after Code as Data: an
  example for each of the twelve, twelve entries (`@deffn Function reduce`
  and eleven `@deffn Macro`), a paragraph on the variable alone as a place
  and on the body of no expression, and a paragraph on what Common Lisp
  does. The section holds no line with the word `defun`, which a recorded
  page counts.
- `docs/tmax/tlisp.info` is rebuilt with `makeinfo --no-split` from the
  folder `docs/tmax`. The lines that change are the new section and the
  positions of the tag table.

### 3.13 For L2

Limits of the macro system that this row meets and does not change
(`measure-5.log`, `measure-6.log`, `src/tlisp/evaluator/function-calls.ts`):

- **The lookup of a macro ignores imports.** `tryMacroExpansion` reads
  `env.lookup(symbolName)` and nothing else. A macro that a module exports
  is not called outside it, neither through a selective import nor through
  its qualified name: both give `Macro cannot be called as function - this
  should be handled in evalFunctionCall` (TL3001). This is why the eleven
  macros live in the library file and not in a module.
- **A macro call runs its macro again at each execution**: no expansion is
  kept. Two calls of a function whose body holds one `incf` take four
  symbols of `gensym` (two by execution), and the number of the next symbol
  shows it (`measure-6.log`).
- **A definition nearer than the library hides a macro of the library**: a
  `let`, a `defvar` of the global scope, or a `defmacro` of the user under
  the same name.
- **A recursion through `funcall` is not a tail call**: a function of
  `labels` that calls itself by name in tail position runs through 11000
  turns, and the same call through `funcall` stops with `Maximum call stack
  size exceeded` at a depth of 11000 (the depth is in the script,
  `GRADE/437/tools/m5.tlisp`, `l7` and `l8`). A direct call under another form
  (the factorial under `*`) is not in tail position.
- **The functions an expansion calls are met in the environment of the
  call.** An expansion calls `null`, `cons`, `list`, `equal`, `<`, `+` and `-`
  by name. A function of the caller under one of these names changes what the
  expansion does: `(flet ((+ (a b) (* a b))) (let ((c 3)) (incf c 2)))` gives 6
  and `(flet ((equal (a b) t)) (case 9 ((1 2) 'a) (t 'no)))` gives `a`. A
  variable of the caller bound to a number under one is the error `Cannot call
  non-function: number` (`measure-11.log`). Common Lisp refuses the first of
  these forms and the one named `cons` at compilation (`COMPILED-PROGRAM-ERROR`,
  `measure-12-sbcl.log`); the one named `equal` was not measured there.

## 4. Completion Criteria

Each criterion names the test that checks it, in
`test/unit/idioms-437.test.ts` unless another file is named.

1. **`reduce`** folds from the left, gives INITIAL for no element without
   calling FUNCTION, takes a lambda or the name of a function, and makes the
   errors of 3.2 (S-1, S-2).
2. **`push` and `pop`** work on a variable that holds `nil`, the empty list
   or a list; ITEM is evaluated once and first; a place that is not a
   variable, a name without value and a wrong number of arguments are errors
   (S-3 to S-6).
3. **`incf` and `decf`** give the new value, evaluate DELTA before they
   read PLACE, and make the errors of 3.4 and of the arity (S-7, S-8).
4. **`case`** chooses by `equal`, with keys that are not evaluated, a
   clause of `t` or `otherwise` when no clause before it holds, one key
   alone, the first clause that holds, a body of several expressions and a
   body of none (S-9, S-10).
5. **`ecase`** chooses as `case` does, names the key and the keys of the
   clauses in its error (an empty clause adds no key), and refuses a clause
   of `t` or `otherwise` (S-11, S-12).
6. **`dotimes`** runs while VAR is less than COUNT (COUNT turns for an
   integer COUNT when BODY does not change VAR), evaluates COUNT once, gives
   RESULT with VAR bound, runs no turn for zero or less, lets BODY change
   VAR, and refuses a malformed first argument (S-13, S-14).
7. **`labels`** binds functions that see each other; **`flet`** binds
   functions that do not; the NAMEs are bound in the BODY, and for `labels`
   in its functions, and nowhere else; both refuse a malformed binding
   (S-15 to S-17).
8. **`prog1` and `prog2`** evaluate every expression and give the value of
   the first and of the second (S-18, S-19).
9. **Each of the twelve exists in both profiles.** In the standalone: S-1
   to S-25. In the editor: a module of the editor calls the twelve
   unqualified and the pages show them (S-26).
10. **Macros are written in T-Lisp, `reduce` is written in T-Lisp.** The
    only file of src the change touches is `src/tlisp/library.ts`, which
    holds a string: the grading prompt has the grader read it from git
    (`git diff --stat BASE...HEAD -- src`); S-28 reads that the text defines
    each of the twelve once and that `build:tlisp` names no asset.
11. **The tests of SPEC-054: at least three cases for each form** (a normal
    case, a limit, an error or an edge): S-1 to S-19 hold the cases of the
    twelve; each has at least three.
12. **A test calls each of the twelve from a module of the editor,
    unqualified, and from a script of the standalone without
    `require-module`.** `IN_A_MODULE` is one function of a module that uses
    the twelve; it runs in the standalone (S-21, S-24) and in an Editor
    (S-26). The script is `S-23` and the script of the live proof.
13. **Each has a docstring.** The function and the eleven macro values hold
    one (S-22); the sentences named for each are in it, and it holds none of
    six words of recorded pages (S-25, S-26). That each sentence is true to
    the code is the work of the reader before round 1 (`read-1`), not of a
    test.
14. **The expansions are those of 3.3 to 3.9**, and for the names of the
    body that are bound around the call the symbols of `gensym` of an
    expansion take nothing of them (S-20, S-21; a symbol of `gensym` written
    by hand is Open 10).
15. **The asynchronous path of the evaluator answers as the synchronous
    path**, for a value and for an error (S-24).
16. **The live proof, recorded** (`GRADE/437/evidence/`): nineteen commands
    on the binary of `main` and on the binary of the row; the same script
    without `require-module` for the twelve prints `(6 2 (1 0) one-or-two
    two 120 3 3 6)` on the row and an error on `main`.
17. **The records of the tests are maintained** (3.11), and pass
    (`touched-2.summary`: the nineteen files that see the names). The rebase onto `63eb38cd`
    met one conflict, in `command-docstrings-429` (main added nine names of
    #445 and took one out): main's side was kept and the one name of this row
    added.
18. **The manual has the twelve entries and `tlisp.info` has them** (S-27).
19. **Typecheck, the four projects, passes** (`typecheck-2.log`).
20. **Red before green**: the test file on the library of `main` gives 2 pass and
    32 fail (`red-final.log`, `red-final.xml`; 34 tests). The two that pass
    read the manual and SPEC-054, which the red run does not put back: they
    would pass on `main` only with the documents of this row beside them
    (S-27, S-29). The first red run, before the tests and the rows of the
    reads and of round 1 were added, gave 0 pass and 32 fail (`red-6.log`).
21. **The boxes of the six steps of SPEC-054 are ticked**, each step has
    under it the line that says where the form is built, no other box is
    ticked and no other step has a note of this row (S-29).

## 5. Open (for the user; no decision of the user is here)

The user decided the goal, the place of the code and the first step
(`L1-ORDER.md`). Nothing below is a decision of the user. The issue #437
and its comment "Scope and rules" state the form of the first group and ask
that it be written under Open for the user; the row chose the second group
by the least change, a point no document decides (`L1-ORDER.md`, correction
18; `GRADE/437/decisions.md`). The numbers are those of the first version
of this section.

### 5.1 Stated by the issue, built as stated, for the user to decide

1. **`(reduce function initial list)` is positional**, as SPEC-054 states.
   Common Lisp takes the list second and the initial value after
   `:initial-value`; it has no form with three positional arguments.

2. **`case` compares with `equal`**, as the issue states; there is no `:test`.
   Common Lisp compares with `eql`: `(case 1 (1.0 'float))` gives `nil`
   there and `float` here, and a string made at run time is no key there.

7. **The place of `push`, `pop`, `incf` and `decf` is a variable alone**;
   another place is refused. Common Lisp takes any place that `setf` takes,
   the car of a list for one.

8. **Whether `(cons x nil)` makes a list** is not decided (L1-ORDER.md,
   correction 10). `push` tests for `nil` so that the result is the one of
   Common Lisp whatever the decision: the test can go when `nil` becomes a
   list.

9. **The twelve names go into the editor too**, as the names of #435 and
   #436 did, because they were free in both profiles and the library is
   loaded by both.

### 5.2 Chosen by the row, for the user to decide

3. **A clause of `case` written `(nil body…)` holds the key `nil`** and is
   chosen for a key `nil`. In Common Lisp it holds no key and is never
   chosen. In T-Lisp `nil` is not a list, so it is one key alone.

4. **A clause of `t` or `otherwise` is allowed wherever it stands** in
   `case`, and is chosen when no clause before it holds the key. sbcl refuses
   one that is not the last clause.

5. **`ecase` refuses a clause of `t` or `otherwise`** when the macro runs.
   sbcl reads such a clause as holding its own symbol as a key:
   `(ecase t (t 'd) (1 'a))` gives `d` there, and `(ecase 2 (1 'a) (otherwise
   'd))` names `OTHERWISE` among the keys it wanted; any other key signals its
   failure (`measure-12-sbcl.log`, `measure-3-sbcl.log`).

6. **A COUNT of `dotimes` that is a number and not an integer** runs the
   loop until VAR is not less than COUNT. Common Lisp takes an integer and
   signals a type error for 2.5.

10. **A symbol of `gensym` is not uninterned** (Open 13 of SPEC-436). The
    eleven macros bind their kept values to such symbols: a source that
    writes `#:G12` by hand could read the value of an expansion.

11. **`dotimes` has no name to leave by `return`**: `block` and `return`
    are not built, so a loop is left only by an error made in its body.

12. **The messages of the errors the macros make carry the quotes of the
    string** given to `error` (`"case takes a key and its clauses"`), as the
    message of `gensym` does on `main`. The message of `ecase` does not:
    its words are symbols.

13. **The expansions call `null`, `cons`, `list`, `equal`, `<`, `+` and `-`
    by name**: a function, or a variable, of the caller under one of these
    names is met by the expansion (3.13). Common Lisp does not let a function
    of the caller take the name of one of its own functions.

14. **An empty clause of `case` or `ecase` is never chosen.** sbcl refuses
    one at compilation.

## 6. Seen on the way (not filed, not changed)

- `doc` gives the name and the kind of a macro, not its docstring, in the
  standalone: `(doc 'push)` gives `push: #<macro push>`
  (`GRADE/437/evidence/after/report.txt`, command 18). The docstring is on
  the value and on the page of the editor.
- `when` and `unless` are special forms of the evaluator on `main`
  (`SPECIAL_FORMS`, `src/tlisp/evaluator/special-form-dispatch.ts`). The
  row does not touch them.
- The manual shows `#t`, `#f` and `'()` for the booleans and nil in its
  chapter Data Types; the row does not touch that chapter.
- `tlisp.info` records a position for each node: a section added moves the
  positions of the nodes after it.
- No code of the tree called one of the twelve names or bound one before
  this row: one docstring of
  `src/tlisp/core/commands/markdown/formatting.tlisp` holds the word
  `reduce` as prose (`measure-13.log`).
