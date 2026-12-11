# SPEC-436: `gensym`, `intern`, `boundp`, `fboundp`, `symbol-value` and `symbol-function` in T-Lisp

**Status:** Proposed (L1, row 4 of 8; issue #436)
**Date:** 2026-12-11
**Branch:** `l1-436`, from `main` `b15c74ab`

The measures, the decisions and the logs this spec names (`GRADE/436/…`,
`L1-ORDER.md`) are records of the worktree and are not committed: every fact
this spec states is written here.

## 1. Goal

A program reads names at run time in both profiles. It makes the symbol of a
name (`intern`), makes a symbol no earlier call of its interpreter made
(`gensym`), asks whether a name has a value (`boundp`) or a function
(`fboundp`), and reads that value (`symbol-value`) or that function
(`symbol-function`).

- **`intern`, `boundp`, `fboundp`, `symbol-value` and `symbol-function`** are
  five primitives of TypeScript in the BASE environment. The interpreter
  defines them when it is made, so the standalone and the editor both have
  them (3.1).
- **`gensym`** is written in T-Lisp, in the library file of #434, over
  `intern` (3.3).

What the row changes beside the six names:

- **One way to read the value of a name** (the method `lookupSymbol` of
  `TLispEvaluator`, `src/tlisp/evaluator.ts`): the resolution an evaluation makes of a
  symbol, without making an error when the name has no value. It is the
  code of `evalSymbol` with a third parameter (3.4). The five errors an
  evaluation makes of a name that has no value are as they were.
- The table of the documentation (`src/editor/api/documentation.ts`) has an
  entry for each of the five primitives, as correction 12 of the order
  asks (3.9).
- The records of three tests are maintained: two hold the six names, as
  #435 changed theirs; one compares a recorded page without the row of a
  docstring the row made false.

## 2. What is on main today (`b15c74ab`)

Measured on 2026-12-11 (`GRADE/436/measure-1.log`, `measure-2.log`,
`measure-4.log`; `measure-3-sbcl.log` and `measure-4-sbcl.log` for Common
Lisp). The measures 1, 2 and 4 were made on the code of `main`
(`head=b15c74ab`). The measures 5, 6 and 9 were made on the code of the row
before its first commit: their first line says `head=b15c74ab` and no count
of the files not committed. The measures 7 (`dirty=5`) and 8c
(`dirty=11`), and the measures 9b, 10, 11 and 12 (which name a commit of
the row), were made on the code of the row.

**The names**

- In the standalone interpreter none of the six names is bound, in the
  environment of the builtins nor in the global one; `symbol-name` and
  `symbolp` are (`measure-1.log`, section 1). In the editor none of the six
  is bound either (`measure-4.log`, section 1).
- In the standalone interpreter `fdefinition`, `make-symbol`, `makunbound`,
  `keywordp` and `macrop` are bound nowhere.

**What a symbol is**

- A symbol is its name (`src/tlisp/types.ts:70`): `(eq 'x 'x)` gives `t` and
  `(eq 'x (read-from-string "x"))` gives `t`.
- `#` and `:` are characters of a symbol (`src/tlisp/tokenizer.ts:258`), so
  `#:G1` reads as ONE symbol of that name, and `(eq '#:G1 (read-from-string
  "#:G1"))` gives `t` (`measure-2.log`, section 1).
- `nil` and `t` are not symbols: `(symbolp 'nil)` and `(symbolp 't)` give
  `nil`, `(symbol-name 't)` is the error `symbol-name requires a symbol or
  string`, and `(defvar nil 1)` is refused (`measure-2.log`, sections 1 and
  6). They are bound in no environment.
- A keyword is a symbol that evaluates to itself (the method `evalSymbol` of
  `TLispEvaluator`, #208): `':key` gives the symbol `:key`.
- A special form is bound to no name: `if`, `let`, `quote` and `defun` are
  in neither environment; the evaluator knows them by its table of 33
  (`SPECIAL_FORMS`, `src/tlisp/evaluator/special-form-dispatch.ts`). A
  `defvar` may bind such a name (`(defvar if 1)` is accepted) and the
  evaluator still runs the special form (`measure-2.log`, section 6).
- A function is a value (`type: "function"`), and so is a macro
  (`type: "macro"`): `(functionp zz-f)` gives `t` and `(functionp zz-m)`
  gives `nil` for a macro `zz-m` (`measure-2.log`, section 2).

**How a name is resolved**

- The method `evalSymbol` of `TLispEvaluator` (`src/tlisp/evaluator.ts`)
  resolves a name in an
  environment in this order: a keyword gives itself; a name with a slash is
  first a public name of the registry; an alias of an import gives the
  export of its module; a selective import gives the export; then the
  environments; then, for a name without a slash, the one export of that
  name in the registry. Otherwise it makes one of five errors (`Undefined
  symbol: x`, `Module 'a' not loaded`, `Symbol 'y' not exported from
  module 'a'`, `Exported symbol … not found`, `Ambiguous module export`).
- In the editor many names are bound in no environment: `describe-function`
  gives a function. Of the 1577 callables of the editor, 696 are bound in the
  environment chain of the global scope and 881 are not (238 of the 252 commands
  among them): a lookup of that chain alone answers "unbound" for them
  (`measure-8c.log`, on the code of the row; `measure-8.log` and `measure-8b.log`
  are two tries of the same script that did not run).
- `makeError` records the error it makes as the last one: a lookup of a
  name without a value made through `evalSymbol` wrote `tlisp-last-error`
  (`measure-5.log`, section 10, on the first code of the row, before 3.4
  was built).
- `condition-case` catches a condition `error` and a condition `t`; a
  handler named `type-error` or `undefined-symbol` catches nothing
  (`measure-2.log`, section 4).
- `error` with a string makes the message the printed string, quotes
  included: `(error "the text")` signals the message `"the text"`
  (`src/tlisp/stdlib.ts:840`).

**The library and a lambda**

- A lambda literal takes a docstring and `&optional`. A name bound by a
  `defvar` to a lambda is called as a function; `(doc 'name)` shows its
  parameters and its docstring (`measure-1.log`, sections 4 and 5).
- A text evaluated by `loadEmbeddedTlisp` in the environment of the builtins
  binds there, once by interpreter: a counter closed by a `let` starts again
  in another interpreter (`measure-1.log`, section 5).

**The pages of the editor**

- `apropos-documentation-run` lists a callable for a word of its docstring,
  and `apropos-run` for a word of its name. Recorded pages of the first are
  for `form` and `terminal`, of the second for `window`, `form` and
  `describe` (`test/unit/special-forms-428.test.ts`,
  `test/unit/help-text-424.test.ts`, `test/unit/variable-page-425.test.ts`).
  None of the six names is in one.
- On `main` the editor has 1571 callables and 252 commands (the titles of
  S-3 and S-4 of `test/unit/command-docstrings-429.test.ts`). With the six
  names, 1577 callables and the same 252 commands (`measure-7.log`): none
  of the six is a command.
- The docstring of `shell-active-terminal-id` (`src/tlisp/core/commands/shell.tlisp`)
  said `boundp is not a builtin here`; a recorded page holds it whole
  (`apropos-documentation-run terminal`, `test/fixtures/help-428/pages-of-main.json`).
  The row makes it false, so the sentence is corrected with two comments
  that said the same (`src/editor/handlers/terminal-handler.ts`,
  `src/editor/editor.ts`); the recorded page is compared without the row of
  that function, and the row is read whole, against three lines written
  in the test (`test/unit/special-forms-428.test.ts`).

**What Common Lisp does** (measured on the Common Lisp of this machine, sbcl
2.5.2: `measure-3-sbcl.log`, `measure-4-sbcl.log`, `measure-5-sbcl.log`)

- `(gensym)` gives `#:G97`, `#:G102`, `#:G107`: a number that starts where
  the image is. `(gensym "x")` gives the symbol of the name `"x118"`, which
  sbcl prints `#:|x118|`. A symbol of `gensym` is uninterned:
  `(eq (gensym) (intern (symbol-name (gensym))))` gives `NIL`.
- The name is the prefix and the number there too. With the counter of
  sbcl bound by hand, `(gensym "x1")` at 1 and `(gensym "x")` at 11 give
  both the name `"x11"`, and the two symbols are not the same (`eq` gives `NIL`)
  (`measure-5-sbcl.log`): the same name, two symbols.
- `(gensym 5)` gives `#:G5` (sbcl takes an integer there); `(gensym 'x)` and
  `(gensym #\a)` signal `SIMPLE-TYPE-ERROR`; `(gensym "x" "y")` signals
  `SIMPLE-PROGRAM-ERROR`.
- `intern` takes a string: `(intern 'x)` and `(intern 5)` signal
  `SIMPLE-TYPE-ERROR`, and a second argument is a package (`(intern "x" "y")`
  signals `PACKAGE-DOES-NOT-EXIST`). The reader makes a name upper-case
  there: `(eq (intern "x") 'x)` gives `NIL` and
  `(eq (intern "x") (intern "x"))` gives `T`.
- `(boundp 'v)` gives `T` for a variable, `NIL` for a function, a macro,
  `car`, `if` and a name without value; `T` for `nil`, `t` and `:key`.
- `(fboundp 'f)`, `(fboundp 'm)`, `(fboundp 'car)` and `(fboundp 'if)` all
  give a function (so true); `NIL` for a variable and `nil`.
- `(symbol-value 'v)` gives the value of `v` and signals
  `UNBOUND-VARIABLE` for a function, `if` and a name without value. A
  variable of `defvar` bound by a `let` around the call gives 9 there, where
  the global value is 3. A variable of a `let` only signals
  `UNBOUND-VARIABLE`.
- `(symbol-function 'f)` gives the function, and that of a macro gives its
  macro function; a variable and a name without function signal
  `UNDEFINED-FUNCTION`.

## 3. The rule

### 3.1 The names and where each lives

| Name | Written in | Bound in | The standalone | The editor |
|---|---|---|---|---|
| `intern` | TypeScript, `src/tlisp/symbol-ops.ts` | base environment | yes | yes |
| `boundp` | TypeScript, `src/tlisp/symbol-ops.ts` | base environment | yes | yes |
| `fboundp` | TypeScript, `src/tlisp/symbol-ops.ts` | base environment | yes | yes |
| `symbol-value` | TypeScript, `src/tlisp/symbol-ops.ts` | base environment | yes | yes |
| `symbol-function` | TypeScript, `src/tlisp/symbol-ops.ts` | base environment | yes | yes |
| `gensym` | T-Lisp, the library file | environment of the builtins, by the library | yes | yes |

- The five primitives are defined by `registerSymbolPrimitives`, called from
  the constructor of `TLispInterpreterImpl` right after the primitives of #435. Each profile builds a
  `TLispInterpreterImpl`, so each has them; a module sees them.
- The six names were free in both profiles, so they go into the shared code
  and the editor has them too (the rule of the issue; under Open, point 6).
- `defineDocumentedBuiltin` puts the docstring and the name of the one
  parameter on each function value, as for the primitives of #435. The table
  of `src/editor/api/documentation.ts` has an entry for each of the five
  (category `eval`) whose description is the same string, exported by
  `symbol-ops.ts` (3.9).
- `test/unit/tlisp-library-434.test.ts` (S-16a) is maintained (correction
  12): the names the library adds in the environment of the builtins are
  `macroexpand-1`, `macroexpand` and `gensym`, and it adds none in the global
  one.
- An evaluator made by `createEvaluatorWithBuiltins()` alone has no
  interpreter and has not the five names; a bare `TLispInterpreterImpl` has
  them and has not `gensym` until the library is loaded (S-17).

### 3.2 `intern`

`(intern string)` gives the symbol whose name is `string`.

- A symbol is its name: two calls with the same string give the same
  symbol. A source that writes the whole string as one symbol gives the
  same symbol: `(eq (intern "x") 'x)` gives `t`. `(eq (intern "x") (intern
  "y"))` gives `nil`. A name is read as it is written: `(intern "X")` is
  not `'x`.
- The string may be empty; the symbol then has an empty name. Any string is
  taken, spaces included.
- **The names `nil` and `t` are not symbols in T-Lisp.** `(intern "nil")`
  gives a symbol whose name is `nil`; it is not the value `nil`
  (`(eq (intern "nil") nil)` gives `nil`), and `(symbol-name (intern "nil"))`
  gives `"nil"`. A source that writes `nil` gives the value, not that
  symbol. In Common Lisp `(eq (intern "NIL") nil)` gives `T` (under Open,
  point 7).
- It takes exactly one argument and a string; another argument is an error
  (3.7). It takes no package argument: Common Lisp takes a package as a
  second argument (under Open, point 9).
- The printer is not changed: a symbol prints its name as it is written, so
  `(intern "")` prints nothing and `(intern "a b")` prints `a b`, which do
  not read back as those symbols (section 6; S-1 reads what `princ` writes).

### 3.3 `gensym`

`(gensym)` gives `#:G1` at the first call in an interpreter, then `#:G2`,
`#:G3`, …; `(gensym prefix)` gives `#:x3` for the prefix `"x"` and the
number of the call. The value is a symbol.

- **The counter is a closure of the library file**, a `let` around the
  `lambda` (in `TLISP_LIBRARY_SOURCE`, `src/tlisp/library.ts`). The library
  is evaluated in the environment of the builtins once by interpreter, so
  the counter starts at 1 with each interpreter. No name reaches it: a
  `let` of the caller that binds `counter` changes nothing, and a parameter
  of the caller named `prefix` does not change the default (S-7).
- **`gensym` is bound by a `defvar` to the lambda.** The issue asks that the
  counter be a closure, not a variable of the library; a `defvar` is the
  form of the top level that binds a lambda under a name. In the editor
  `describe-variable` answers for `gensym` (`gensym is #<function
  anonymous>`, `measure-7.log`), and `describe-variables-list` does not
  name it (S-21).
- **It is not uninterned.** A symbol is its name: `(intern "#:G1")` gives
  the same symbol as the first call of `gensym`, and a source that writes
  `'#:G1` gives it too (S-5). The limit is under Open in the issue; under
  Open, point 3.
- **No call gives a name an earlier call of the same interpreter made.**
  The name is the prefix and the number with nothing between them, so two
  prefixes can give one name: the first call with the prefix `"x1"` and
  the eleventh with the prefix `"x"` would both give `#:x11`. The closure
  keeps the names it made; a name that was made before gains a `#` at its
  end, as many as needed (S-5): the eleventh call gives `#:x11#`. Common
  Lisp makes the same name from the same calls and gives two symbols, since
  its symbols are uninterned (`measure-5-sbcl.log`). The `#` is under Open,
  point 13.
- `prefix` may be empty: `(gensym "")` gives `#:6` at the sixth call. The
  default is `"G"`.
- **A prefix that is not a string is an error** and uses no number: the
  next call that is accepted gets the next number (S-6). The message is
  `"gensym requires a string argument"`, between the quotes that `error`
  puts on a string without a directive, and its variant is `RuntimeError`:
  `gensym` is a function of T-Lisp, and `error` is how a function of T-Lisp
  signals.
- Another number of arguments than zero or one is the arity error of a
  lambda: `lambda expects 0-1 arguments, got 2`.
- It prints its name: `princ` and `print` write `#:G1` (S-8).

### 3.4 What "has a value in the global scope" means: `lookupSymbol`

The four primitives that take a symbol read the value of the name through
the method `lookupSymbol(name, env?)` of `TLispInterpreterImpl`
(`src/tlisp/interpreter.ts`), which calls `TLispEvaluator.lookupSymbol(name,
env)` with the global environment. The reason is measured (section 2): 881
of the 1577 callables of the editor are bound in no environment, and a
lookup of the environments alone would answer that `car` is bound and that
`describe-function` is not (`measure-4.log`, section 1).

- **One resolver.** `evalSymbol` keeps its code and takes a third parameter,
  `forLookup`, false for every evaluation. `lookupSymbol` calls it with
  `true`. So a name has a value for the primitives exactly when an evaluation
  of that name in the global scope gives one:
  - a keyword is bound to itself;
  - a name that a module exports and defines is bound by its qualified
    name, under an alias the module was imported with, and, when one module
    only exports it, by its short name;
  - an export that the module declares and does not define is bound nowhere;
  - a name imported selectively is bound by its short name, before a
    definition of the global scope under that name (S-11);
  - when a module does not export a name, or two modules export one short
    name, that name has only the value, if any, that the environments bind
    to it.
- **No error is made and none is recorded.** At the five places where
  `evalSymbol` makes an error, a lookup gives `UNBOUND_SYMBOL` instead
  (the constant is taken by identity), and `lookupSymbol` gives `undefined`.
  The five places are: a module not loaded under its alias, a name not
  exported through that alias, an export the environment of the module does
  not hold, an ambiguous export, and a name bound nowhere. `makeError` is
  not called, so `tlisp-last-error` stays as it was: `(boundp 'zz)`
  answering `nil` leaves no failure behind (S-15). An evaluation keeps its
  five errors, their variant and their message (S-16).
- **The change adds no allocation to the path of an evaluation.**
  `evalSymbol` runs for every symbol of every evaluation;
  `UNBOUND_SYMBOL` is one constant, taken by identity, and the suggestion
  of similar names (`suggestSimilarSymbols`) is made for an evaluation only.
- **The environment of the caller is not seen.** A primitive receives its
  arguments and not the environment of its caller, as for #435 (under Open,
  point 5): a binding that a `let` or a parameter of a function makes around
  the call is not seen, and the global value answers. A variable defined
  inside a module and not exported is not read through its module.

### 3.5 `boundp` and `fboundp`

`(boundp symbol)` gives `t` when `symbol` has a value in the global scope and
`nil` when it has none. `(fboundp symbol)` gives `t` when that value is a
function and `nil` when it is not or there is none.

- A function is a value in T-Lisp (one namespace): `(boundp 'car)` and
  `(fboundp 'car)` both give `t` (under Open, point 1).
- A variable gives `t` and `nil`: `(boundp 'zz-v)` is `t` where
  `(fboundp 'zz-v)` is `nil`, also when the variable is bound to `nil`.
- **`(fboundp 'if)` gives `nil`**: the evaluator runs `if` itself and no
  function is bound to its name. **A macro is not a function here**:
  `(fboundp 'zz-m)` gives `nil` and `(boundp 'zz-m)` gives `t`. In Common
  Lisp `fboundp` gives true for a special operator and for a macro (under
  Open, point 2).
- A keyword is bound to itself: `(boundp ':key)` gives `t` and
  `(fboundp ':key)` gives `nil`.
- `(boundp (intern "nil"))` and `(boundp (intern "t"))` give `nil`.
- `fboundp` answers what `boundp` answers AND `functionp` on the value.

### 3.6 `symbol-value` and `symbol-function`

`(symbol-value symbol)` gives the value of `symbol` in the global scope;
`(symbol-function symbol)` gives its function.

- `symbol-value` gives a number, `nil`, a string, a function, a macro, a
  keyword (itself) or the export of a module: `(eq (symbol-value 'car) car)`
  gives `t`.
- `symbol-function` gives the function: `(funcall (symbol-function 'car)
  (list 1 2))` gives 1. A name whose value is not a function is an error,
  a macro included.
- **An error names the primitive, the symbol and which of the two is
  missing** (3.7).

### 3.7 The errors

| The call | The error |
|---|---|
| `(intern)`, `(intern "a" "b")` | `RuntimeError`: `intern requires exactly 1 argument` |
| `(intern 3)`, `(intern 'x)`, `(intern nil)` | `TypeError`: `intern requires a string argument` |
| `(boundp)`, `(boundp 'a 'b)`, and the same for the other three | `RuntimeError`: `<name> requires exactly 1 argument` |
| `(boundp "x")`, `(boundp 5)`, `(boundp nil)`, `(boundp t)`, and the same for the other three | `TypeError`: `<name> requires a symbol argument` |
| `(symbol-value 'zz)` where `zz` has no value | `RuntimeError`: `symbol-value: the symbol zz has no value` |
| `(symbol-function 'zz)` where the value of `zz` is not a function | `RuntimeError`: `symbol-function: the symbol zz has no function` |

- The errors of arity and of type have the shape of those of #435. The two
  that miss are `RuntimeError`, as `Undefined function` is; the evaluator's
  `Undefined symbol` carries its help for the spelling and is made for a name
  it cannot evaluate. A handler of `condition-case` catches them as `error`
  (under Open, point 8).
- `nil` and `t` are not symbols: `(boundp 'nil)` is the error of a wrong
  type.
- The error of `gensym` on a wrong prefix is in 3.3.

### 3.8 The text in the library file

The library file holds the `defvar` of `gensym` after the two `defun`s of
#435. It uses `let`, `lambda` with `&optional`, `if`, `stringp`, `setq`,
`intern`, `string-append`, `number-to-string` and `error`. The page of
`gensym` in the editor shows `gensym (prefix)` and, as its Source, the
lambda at `<embedded:tlisp-library>` (`measure-7.log`).

The text adds no line with the word `defun` to the manual: the library is not
in the manual.

### 3.9 The table and the pages of the editor

- Each of the five primitives has its page: its signature with its parameter
  (`intern (string)`, `[symbol-value] (symbol)`), its docstring, a Source
  section that says it is a function of TypeScript, and the Related and the
  Examples of its entry (S-21). The page of `gensym` shows its docstring and
  the lambda.
- **The category of the five entries is `eval`** (under Open, point 10): a
  new category would be a thirteenth, and S-1 of #429 records the twelve.
- `gensym` has no entry: its docstring is in its definition, as for the two
  functions of #435.
- **No docstring of the six holds a word of a recorded page of apropos**
  (`form`, `window`, `describe`, `terminal`), so the pages of
  `apropos-documentation-run` for `form` and for `terminal` have no row of
  the six (S-21). Whether a recorded page is the record is read by the
  recorded tests that compare pages with their record
  (`special-forms-428`, `help-text-424`, `variable-page-425`, `eval-435`);
  they pass on the head (the run of the nine files, `green-final-2.log`). The price of the absent words is a sentence of
  `fboundp` that says "the evaluator runs if itself" where "a special form"
  would be plainer.

### 3.10 The manual

A section `Symbols` stands in the chapter `Standard Library`, after the entry
of `symbol-name` and before `Code as Data`, with the six entries, an
example, a paragraph on what the global scope sees, and a paragraph on the
points where Common Lisp differs, which ends by naming what is built and
not decided. `tlisp.info` is built again. No line of the section holds the
word `defun`: the page of `helpgrep-run defun` is a recorded page, and the
manual keeps its nine lines with that word (S-22).

## 4. Completion Criteria

Each criterion is one or more rows of `test/unit/symbols-436.test.ts`, unless
it says otherwise; the binary is seen by the live proof. The red run of the
head (`red-final.log`: the test file of the head on the code of `main`)
says which rows pass there. One does, S-22: it reads the manual and the
info file, which the red run does not put back (it puts back `src` only).
The fourth row of S-21 would pass on an editor without the six names, so
it asserts first that each of the six has a docstring. The rows that build
an item of section 5: S-2 (point 7), S-5 (3), S-4 and S-6 (4), S-6 (12), S-9 (1, 2), S-11
(5), S-13 (2, 8), S-17 (6), S-21 (6, 10, 11).

- **S-1 `intern`.** The issue's criterion: `(eq (intern "x") 'x)` is `t`.
  Two calls with one string give one symbol; two strings give two; for a
  name that a source writes as one symbol it is the symbol the source gives;
  the case of a letter counts; `#:G1` reads as one symbol; an empty string
  gives a symbol of an empty name, which `princ` writes as nothing; a name
  a source cannot write as one symbol (`"a b"`, `"a.b"`) is taken and is
  not what the source gives for its first token. The two names that are not
  symbols are in S-2.
- **S-2 The names `nil` and `t`.** They are not symbols; `intern` gives a
  symbol of that name which is not the value; a keyword is the symbol of its
  name.
- **S-3 The arity and the type of `intern`.**
- **S-4 The names `gensym` gives.** `#:G1`, `#:G2`, `#:x3`, `#:x4`, `#:G5`,
  `#:6`, `#:temp7` at the first seven calls of one interpreter, and `#:G1` in each new one.
- **S-5 The symbols of two calls.** The issue's two tests:
  `(eq (gensym) (gensym))` is `nil` and `(eq (gensym "x") 'x)` is `nil`; two
  calls with one prefix give two symbols; the symbol is the one `intern`
  gives for its name; the first call with the prefix `"x1"` and the eleventh
  with the prefix `"x"` give `#:x11` and `#:x11#`, two symbols, and the
  call after the eleventh gives `#:x12`; three calls that give one name give
  the name, the name with one `#` and the name with two.
- **S-6 The errors of `gensym`.** A wrong prefix, another number of
  arguments; a refused call uses no number.
- **S-7 One counter by interpreter.** A bare interpreter has no `gensym`
  until the library is loaded; no name of the caller reaches the counter.
- **S-8 What `gensym` prints**: `princ` and `print` write `#:G1`, through
  the entry point.
- **S-9 `boundp` and `fboundp`.** One table: a primitive, two
  special forms, a variable, a variable bound to `nil`, a function, a macro, a name bound nowhere, a
  keyword, the symbol of the name `nil` and that of the name `t`, the names
  of a module by their qualified and by their short name, a missing export,
  a module not loaded, `gensym` and `intern`; a name bound to an async
  builtin has a value and a function.
- **S-10 The environment of the caller is not seen.**
- **S-11 The modules.** Two exports of one short name, one export, a name
  not exported; a binding of the global scope under such a name is seen;
  an alias that is not the name of its module binds the names of that
  module for the four that read; a selective import binds its short name,
  before a definition of the global scope under that name.
- **S-12 `symbol-value`.** A number, `nil`, a string, a function, a macro, a keyword,
  the export of a module; the binding of a `let` is not seen.
- **S-13 `symbol-function`.** The function of a primitive, of a `defun`, of
  `gensym`; a number, a string, a variable bound to `nil`, a macro, a name
  bound nowhere and a special form are an error that names the symbol; the
  errors of `symbol-value` on a name without value.
- **S-14 The errors of the four.** No argument, two arguments, a string, a
  number, `nil` and `t` as the argument; the two that miss are
  `RuntimeError`; a handler catches them as `error`.
- **S-15 A question leaves no error behind.** `tlisp-last-error` stays as it
  was, and one that was there stays.
- **S-16 The five errors of an evaluation keep their variant and their
  message**, after a question on the same name. Three of them are made on the path of an
  ALIAS, which the first attack showed no row reached (two mutations
  survived, `mutations/attack-1.log`; `measure-10.log` to `measure-12.log`):
  a name the module does not export, an export the module's environment
  does not hold, and a module the registry marks failed after it was
  imported (`setFailed`: what the loader does when a module does not load).
  Each question before an error is read for the last error too, before and
  after it.
- **S-17 Where the names live.** An evaluator made without an interpreter
  has not the five; a bare interpreter has them; a definition of the
  global scope hides a name there only; a module sees the ones of the
  builtins; `apropos`.
- **S-18 The reach.** `funcall`, `apply` and `mapcar` take the six names; a
  module calls the six; the entry point reads a name from the arguments of a
  script.
- **S-19 The asynchronous path.** A value of each of the six and an error of
  each give the answer written in the row, on both paths, read against that answer and never one against
  the other.
- **S-20 The docstrings.** `(doc 'name)` gives the signature and the
  sentences of each of the six.
- **S-21 The editor.** The pages and the data of the six; the block of
  the documentation on each page is its docstring, line for line; the five entries of the table, with their Related
  and their Examples on the page; the Source section of each; the names
  answer for a function of the editor; the page of variable of `gensym`;
  each of the six has a docstring, and none holds a word of a recorded page
  of apropos, so the pages of `form` and of `terminal` have no row of the
  six.
- **S-22 The manual.** The section `Symbols` has the six entries once;
  `tlisp.info` has them between the nodes `Standard Library` and `Macro
  System`; the manual has nine lines with the word `defun`; four sentences
  of the paragraph on Common Lisp are read (the integer that `gensym` takes,
  a variable of `defvar` under a `let`, the package of `intern`, two prefixes
  that give one name).
- **S-23 The build.** `build:tlisp` names no asset, and the library is a
  text of TypeScript.

In other files:

- `test/unit/command-docstrings-429.test.ts` S-3 and S-4: the six names are
  in the list of the callables (the 1577) and each has a docstring.
- `test/unit/tlisp-library-434.test.ts` S-16a: the library adds `gensym` in
  the environment of the builtins, and no other name.
- `test/unit/special-forms-428.test.ts`: the recorded page
  `apropos-documentation-run terminal` holds the old docstring of
  `shell-active-terminal-id`; the page is the record without the row of that
  function; the row is read whole (the three lines of its docstring are
  written in the test, never read from the source), and the record is read
  for its old last line.

## 5. Open (proposals; nothing here is decided)

1. **`(boundp 'car)` is `t`.** A function is a value in T-Lisp (one
   namespace), so `boundp` is true for a function; Common Lisp keeps a
   function out of `boundp` (measured: `NIL`).
2. **`fboundp` gives `nil` for `if` and for a macro, and `symbol-function` of
   a macro is an error.** The issue writes `(fboundp 'if)` under Open. Common
   Lisp gives true for a special operator and for a macro, and
   `symbol-function` of a macro gives its macro function. Here the value must
   be of type `function`; the macro itself is read with `symbol-value`.
3. **A symbol of `gensym` is not uninterned**, as the issue says. The counter
   starts at 1 with each interpreter, and `(gensym "x")` gives `#:x<n>`: two
   proposals of the issue. Common Lisp starts where its image is, and a
   symbol of its `gensym` is its own. A symbol of the same name made by
   `intern`, or written in a source, is the same symbol: a form that writes
   `#:G1` by hand is the symbol of the first call of `gensym`.
4. **The prefix of `gensym` must be a string.** sbcl takes an integer too
   (`(gensym 5)` gives `#:G5`); here it is an error. A prefix that is empty
   is accepted.
5. **The four that take a symbol read the global scope only.** A binding that
   a `let` or a parameter of a function makes around the call is not seen;
   the global value answers. In Common Lisp a variable of `defvar` bound by
   a `let` is seen (measured: 9). A primitive receives no environment of its
   caller (SPEC-435, Open 2). What the modules give is read as an evaluation
   reads it: a name a module exports and defines, by its qualified name, by
   its short name when one module only exports it, and under an alias; an
   export the module declares and does not define is bound nowhere; a short
   name that two modules export, and a name a module does not export, have
   only the value, if any, that the environments bind to them. The modules
   are not a point of Common Lisp.
6. **The six names go into the editor too.** They are free there and the rule
   of the issue puts them into the shared code. The editor gets six
   callables (the 1571 and the six: 1577) and six names a configuration can
   define again at the top level; a module still sees the ones of the
   builtins.
7. **`nil` and `t` are not symbols in T-Lisp.** `(intern "nil")` gives a
   symbol which is not the value `nil`, and `(boundp 'nil)` is the error of a
   wrong type. In Common Lisp both are symbols and `(boundp 'nil)` gives `T`.
   A keyword is bound to itself, as there. The row changes no rule of the
   reader.
8. **The shape of the two errors that miss.** `symbol-value: the symbol zz
   has no value` and `symbol-function: the symbol zz has no function`, of the
   kind `RuntimeError`. Common Lisp signals `unbound-variable` and
   `undefined-function`, which a handler names. T-Lisp has no condition of
   their own: a handler of `condition-case` catches them as `error`.
9. **`intern` takes a string and one argument, and no package.** Common
    Lisp signals a type error for a symbol too, and takes a package as a
    second argument (measured: `(intern "x" "y")` reaches the package and
    signals `PACKAGE-DOES-NOT-EXIST`). `intern` here takes one argument.
10. **The category of the five entries of the table is `eval`.** No document
    says where the primitives of symbols belong. A new category would be the
    thirteenth.
11. **`gensym` is bound by a `defvar` to a lambda.** Its page shows `gensym
    (prefix)` (the `&optional` of the lambda is not on the signature) and the
    lambda as its Source; the page of variable says `gensym is #<function
    anonymous>`. The issue asks that the counter be a closure.
12. **A wrong prefix of `gensym` is the error `error` makes.** Its message is
    `"gensym requires a string argument"` between quotes and its variant is
    `RuntimeError`, where a primitive of TypeScript signals a `TypeError`.
    The quotes are those `error` puts on a string without a directive.
13. **A name of `gensym` that was made before gains a `#` at its end.** The
    issue proposes `#:x<n>`; a call whose prefix and number give a name an
    earlier call made gets `#:x11#` instead of another number or an error,
    and the closure keeps the list of the names it made (3.3).
    The three sentences of the tree that said `boundp` is not a builtin were
    corrected in this row (section 2).

## 6. Seen on the way (not filed, not changed)

- **The printer gives a symbol its name as it is written.** `(intern "")`
  prints nothing, `(intern "a b")` prints `a b`: neither reads back as that
  symbol. As for a string (SPEC-435, Open 10), the printer is one for both
  profiles. A proposal for the lead.
- **A `defvar` binds a special form's name** (`(defvar if 1)` is accepted)
  and the evaluator still runs the special form: `(boundp 'if)` then gives
  `t` and `(fboundp 'if)` `nil`. The rule of `defvar` is not a point of this
  row.
- **The page of `symbol-value` links to `symbol-function`** and the other way
  round: `help-linkify` brackets a whole name that holds a hyphen (SPEC-435,
  3.7). `intern`, `boundp` and `gensym` hold none and are never bracketed.
- **`macrop`, `fdefinition` and `make-symbol` are not bound in the
  standalone interpreter.** Not in the issue.
- **The REPL answers one input given on its standard input and does not
  return when the input is at its end**: it printed `#:G1` for `(gensym)` and
  was still waiting at its prompt after 20 seconds (`measure-15.log`). So the
  rows run the entry point with `-e` and a script, not the REPL. A proposal
  for the lead.
