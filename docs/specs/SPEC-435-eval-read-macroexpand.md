# SPEC-435: `eval`, `read-from-string` and `macroexpand` in T-Lisp

**Status:** Proposed (L1, row 3 of 8; issue #435)
**Date:** 2026-12-10
**Branch:** `l1-435`, from `main` `390ad1c5`

The measures, the decisions and the logs this spec names (`GRADE/435/…`,
`L1-ORDER.md`) are records of the worktree and are not committed: every fact
this spec states is written here.

## 1. Goal

Code becomes data at run time in both profiles. A program reads the first
form of a string (`read-from-string`), evaluates a form it holds as data
(`eval`), and expands a call of a macro once (`macroexpand-1`) or until its
head is no macro (`macroexpand`).

- **`eval`, `read-from-string` and `expand-macro-call`** are three
  primitives of TypeScript in the BASE environment. The interpreter defines
  them when it is made, as it defines its debug primitives, so the standalone
  and the editor both have them (3.1).
- **`macroexpand-1` and `macroexpand`** are written in T-Lisp, in the
  library file of #434, over the one primitive `expand-macro-call` (3.4,
  3.6).

Two things the row changes beside the five names:

- **`help-linkify`** (`src/editor/editor.ts:1320`) bracketed one function
  name inside another. The new name `read-from-string` would have turned the
  signature line of the page of `json-read-from-string` into
  `json-[read-from-string] ()`. One regular expression changes (3.7).
- **The records of five tests of the editor** hold the five names and the
  lines of the pages that changed, as #428 and #434 changed theirs (4).

## 2. What is on main today (`390ad1c5`)

Measured on 2026-12-10 (`GRADE/435/measure-1.log`, `measure-2.log`,
`probe-pages-1.log` to `probe-pages-3.log`).

**The names**

- In the standalone interpreter none of the four names is bound, in the
  environment of the builtins nor in the global one. `macro-function`,
  `read`, `load`, `symbol-function` and `fdefinition` are not bound either;
  `funcall` and `apply` are (`measure-1.log`, section 1). The issue says
  the four are free in the editor profile too (its review of the plan).
- The editor has `editor-eval-tlisp` on a string
  (`src/editor/api/eval-ops.ts:77`): it reads and evaluates a source, and
  gives a hashmap. It gives no form as data.

**The parser and the tokenizer**

- `TLispParser.parse` on a string gives its first form, and `nil` for a
  string without a form (`""`, spaces, a comment only). On `"(+ 1 2) (3"`
  it is an error (`Unmatched opening parenthesis`): the balance of the
  parentheses is checked over all the tokens (`measure-1.log`, section 2).
- The tokenizer reads the whole string and stops at its first failure: an
  unterminated string is one, wherever it is.
- A token is `{ text, span }`. The `text` of a string token holds its
  quotes, and its escapes are read (`src/tlisp/tokenizer.ts:160`):
  `"(a \"x)y\") z"` gives the tokens `(`, `a`, the string `"x)y"` with
  its quotes, `)`, `z` (`measure-1.log`, section 4).

**The errors and their place**

- An error carries a diagnostic only when the evaluator locates it: a symbol
  that is not defined (code `TL1001`) and a failure of the reader
  (`TL0001`). The type error of a builtin, the arity error of a `defun` and
  a call of `error` carry none, in a source as in a form read from a string
  (`measure-3.log`, `measure-4.log`).

**The macros**

- The evaluator expands a call whose head is a macro through
  `tryMacroExpansion(env, …)` (`src/tlisp/evaluator/function-calls.ts:72`),
  with the environment of the call expression. A macro defined inside a
  module is bound in the environment of that module only: `(inner 21)`
  gives 42 inside the module, and `zz-435-mod/inner` is bound neither in
  the environment of the builtins nor in the global one (`measure-1.log`,
  sections 7 and 8).
- A macro value is not callable through `funcall` or `apply` (`Value is not
  callable`).
- A macro that expands to a call of itself makes the evaluator THROW
  `RangeError: Maximum call stack size exceeded`: through `execute` after
  42 ms, and a chain of 20000 expansions does the same where 10000 pass
  (`measure-4.log`, `measure-5.log`). It is not an error value.
- `while` stops after 100000 turns with `while loop exceeded maximum
  iterations` (`MAX_ITERATIONS`, `src/tlisp/evaluator.ts:2823` and `:2848`).

**The help pages**

- `help-linkify` brackets every visible global binding that is a function,
  and every export of a module that is a function, with at least three
  characters and a hyphen in its name, with `\b<name>\b(?!\])`. `\b` holds at a hyphen:
  a name inside a longer one is bracketed inside it. On main the page of
  `describe-function-at-point` shows `[describe-function]-at-point ()`, and
  `help-linkify` on `"describe-function-at-point and describe-function-data"`
  gives `[describe-function]-at-point and [[describe-function]-data]`
  (`probe-pages-2.log`). The page of `json-read-from-string` shows
  `[json-read-from-string] ()` today.
- 238 pairs of names of callables of the editor stand one inside the other
  at hyphens (`apropos-command` in `apropos-command-prompt`, …)
  (`probe-pages-2.log`). One line of a recorded page holds the bracket
  inside a name: the page of `split-window-below` in
  `test/fixtures/help-424/pages-of-main.json` (`measure-2.log`).
- The editor has 1571 callables and 252 commands (`probe-pages-3.log`).
  The page of `apropos-documentation-run "form"` is a recorded page
  (`test/unit/special-forms-428.test.ts`, S-8), the list of the callables
  is one too (`test/unit/command-docstrings-429.test.ts`, S-3 and S-4).

**What Common Lisp does** (measured on the Common Lisp of this machine, sbcl
2.5.2: `measure-8-sbcl.log`, `measure-9-sbcl.log`; the page `EVAL` of the
HyperSpec, read on 2026-12-10)

- `eval` takes ONE argument. `macroexpand` and `macroexpand-1` take a form
  and an optional environment, and give two values: the form and a boolean
  that says whether a macro ran.
- `read-from-string` takes a string, an optional `start` and `end` (and two
  other arguments), and gives two values: the form and the position after
  it.
- `read-from-string` on `"(+ 1 2) \"unterminated"` gives `(+ 1 2)` and 8: a
  text after the first form that does not read is no error. On `""` and on
  a comment only it signals `END-OF-FILE`.
- `eval` with two arguments signals `SIMPLE-PROGRAM-ERROR`.
- "Evaluates form in the current dynamic environment and the null lexical
  environment."
- `funcall` on the macro function of a macro gives the expansion.
- `(macroexpand '(zz-forever))` on a macro that expands to itself did not
  return in two minutes under a deadline of five seconds: the process was
  stopped.

## 3. The rule

### 3.1 The names and where each lives

| Name | Written in | Bound in | The standalone | The editor |
|---|---|---|---|---|
| `eval` | TypeScript, `src/tlisp/eval-ops.ts` | base environment | yes | yes |
| `read-from-string` | TypeScript, `src/tlisp/eval-ops.ts` | base environment | yes | yes |
| `expand-macro-call` | TypeScript, `src/tlisp/eval-ops.ts` | base environment | yes | yes |
| `macroexpand-1` | T-Lisp, the library file | environment of the builtins, by the library | yes | yes |
| `macroexpand` | T-Lisp, the library file | environment of the builtins, by the library | yes | yes |

- The three primitives are defined by `registerEvalPrimitives`, called from
  the constructor of `TLispInterpreterImpl` right after its debug
  primitives (`src/tlisp/interpreter.ts:75`). Each profile builds a
  `TLispInterpreterImpl`, so each has them. A module sees them: a lookup
  walks the parents, and the environment of the builtins is the parent of
  the global one.
- The four names of the issue are free in both profiles, so they go into
  the shared code and the editor has them too (the rule of the issue; under
  Open, point 4, because it puts functions into the editor).
- `defineDocumentedBuiltin` (a builtin WITH its docstring) moves from
  `sys-ops.ts` into its own file, `src/tlisp/documented-builtin.ts`, with
  the same body: `sys-ops.ts` is the primitives of the standalone, and
  `standalone-format.ts` imported it from there.
- **The docstrings and the table.** The five names are in the lists of the
  callables of the editor (`test/unit/command-docstrings-429.test.ts`, S-3
  and S-4: 1571 + 5). The three primitives carry their docstring on the
  function value, as `command-line-args` of #433 does. The table of
  `src/editor/api/documentation.ts` speaks for a primitive of TypeScript
  that cannot carry one: `docstringOf(name, own)` gives the own docstring
  first and the description of the table only when there is none, and says
  "a function that has one is never covered by the table". The three have
  no entry there: one would be a second copy of a sentence that would
  drift. The two functions of T-Lisp have a docstring in their `defun`.
- **The library of #434.** `test/unit/tlisp-library-434.test.ts` froze the
  library as empty; this row maintains it (correction 12): S-16a now says
  that the names the library adds in the environment of the builtins are
  those of its forms (`macroexpand-1`, `macroexpand`) and that it adds
  none in the global one; its loading and its environment are still
  checked (S-16c, S-16e, S-16f).
- An evaluator made by `createEvaluatorWithBuiltins()` alone has no
  interpreter and has not the five names (`probe-seen-0.log`). Eight test
  files of the tree make one that way; none names them.

### 3.2 `read-from-string`

`(read-from-string string)` gives the first form of the string as data.

- **What it gives** is what `quote` gives for the same text written in a
  source: `(equal (read-from-string "(a (b c) d)") '(a (b c) d))` holds.
  `nil` reads as `nil`, `t` as `t`, `()` as the empty list; `'x` reads as
  the list `(quote x)`; the escapes of a string are those of the reader.
- **The text after the first form is not read**, even when it does not
  read: `(read-from-string "(+ 1 2) \"abc")` gives `(+ 1 2)`, as in Common
  Lisp. The first form ends at the first token after which no list is open,
  unless the token is `'`, `` ` ``, `,` or `,@`, which read the form after
  them. A token is known by the first character of its text in the string:
  a string begins with its quote, whatever it holds, and is no list.
- **How** (`TLispInterpreterImpl.readFromString`,
  `src/tlisp/interpreter.ts`): the tokenizer reads the whole string. When it
  fails, the tokens before its failure are read again from the text before
  it; the failure is an error only when the first form is not complete
  before it. The text of the first form is then parsed with a revision of
  the whole string, so the place of an error made in the form later is its
  line and its column in the string (3.5).
- **The errors.** `(read-from-string)`, two arguments, and an argument that
  is not a string are errors (3.5). A string that holds no form (empty,
  spaces, a comment only) is an error, as `END-OF-FILE` is in Common Lisp.
  A first form that does not read gives the error of the reader, the one
  `execute` gives for a source that does not read: `"("` gives
  `Unmatched opening parenthesis`, `"'"` gives `Unexpected end of input`.
- **One value.** The position after the form is not given, and `start` and
  `end` are not arguments (under Open, point 3).

### 3.3 `eval`

`(eval form)` gives the value of `form` in the global environment.

- A variable that a `let` or a function binds around the call is not seen;
  a variable of the global scope is. `(let ((a 12)) (eval 'a))` gives the
  global value of `a`, or `Undefined symbol: a` when `a` is global nowhere.
- The form is evaluated as a source is: a macro call in it is expanded, a
  `defun` or a `defmacro` in it defines a name of the global scope, an
  error made in it is signalled.
- `eval` takes exactly one argument: `eval requires exactly 1 argument`.
- It is the evaluator of the interpreter (`eval(expr, env?)`, the global
  environment by default, `src/tlisp/interpreter.ts:262`). The evaluator
  has two paths, the synchronous one and the asynchronous one; the
  primitive is the same on both (S-12).

### 3.4 `expand-macro-call`, `macroexpand-1` and `macroexpand`

**`expand-macro-call`** is the one primitive. `(expand-macro-call form)`
runs once the macro bound to the head of `form` on the arguments of the
form, which are not evaluated.

- It gives the expansion **in a list of one element**: `((* 3 10))` for
  `(zz-inner 3)`. The expansion can be `nil` itself, and the empty list is
  true in T-Lisp: the list of one element is how the callers tell "a macro
  ran" from "no macro".
- It gives `nil` when `form` is not a list, when the list is empty, and
  when its head is bound to no macro (a function, a special form, a symbol
  that is not defined).
- An error made by the body of the macro is signalled with its message; so
  is the arity of the macro: `macro zz-one expects 1 arguments, got 2`.
  The error carries the snapshot of the evaluation with the phase `macro`.
- It takes exactly one argument. It is the `tryMacroExpansion` of the
  evaluator, run in the phase `macro` of the current evaluation, as the
  evaluator runs a macro (`interpreter.ts:252`).
- It is not a name of Common Lisp (under Open, point 1).

**`macroexpand-1`** and **`macroexpand`** are two `defun`s of the library
file, each of one parameter `form` (3.6).

- `macroexpand-1` gives `form` expanded once by the macro bound to its
  head; a form that is not a macro call is given as it is (a symbol, a
  number, a string, `nil`, the empty list, a call of a function, a call of
  a special form). The forms inside the result are not expanded.
- `macroexpand` gives `form` expanded by the macro bound to its head, then
  by the macro bound to the head of that expansion, and so on until the
  head is bound to no macro. A form that is not a macro call is given as it
  is; the forms inside the result are not expanded.
- The arguments of the macro are not evaluated: `(macroexpand-1 '(m (* 2
  2)))` gives `(* (* 2 2) 10)` for a macro `m` that builds `(* x 10)`.
- **The head is looked up in the global scope.** A macro defined inside a
  module is bound in the environment of that module only, and
  `macroexpand-1` does not see it, where the evaluator expands the same
  call inside the module. The primitive is a builtin: it receives its
  arguments and not the environment of its caller, and no builtin of the
  tree receives it (under Open, point 2).
- **A macro that expands to a call of itself** is an error and not a loop
  without end: `macroexpand` is a `while` of T-Lisp, which stops after
  100000 turns (`while loop exceeded maximum iterations`, 219 ms on the
  measure). `macroexpand-1` on it gives its expansion, which is the form
  itself.
- One value is given: no boolean says whether a macro ran. A form that is
  not a macro call is known by `expand-macro-call` giving `nil`.
- Their arity is that of a `defun` of one parameter: `lambda expects 1-1
  arguments, got 0`.

### 3.5 The errors and their place

- The primitives make their own errors of arity and of type, as the
  primitives of `sys-ops.ts` do: `<name> requires exactly 1 argument`
  (`RuntimeError`) and `read-from-string requires a string argument`
  (`TypeError`).
- **The place of an error made in a form given to `eval`** is the place
  the evaluator gives today, when the form keeps its spans:
  - a form read by `read-from-string`: the line and the column in the
    string, and the string as the source (`module` `<string>`, `origin`
    `string`, `text` the whole string, also when a text follows the first
    form). For a form built by a program
    (`(list '+ 1 'zz)`) the place is that of its quoted part, in the source
    of the builder.
  - only an error the evaluator locates carries it: a symbol that is not
    defined (and a failure of the reader). The type error of a builtin, the
    arity error of a `defun` and a call of `error` carry none, as in a
    source. Nothing is built here: the row gives the forms their spans and
    changes no error.
- **The place of a failure of the reader** in `read-from-string` is in the
  string: `(read-from-string "\n  (a (b)")` gives `Unmatched opening
  parenthesis` at line 2, column 3, with the string as the source. A string
  that holds no form gives `read-from-string: the string holds no form`
  (`SyntaxError`), without a diagnostic: there is no token to point to.

### 3.6 The text in the library file

The library file (`src/tlisp/library.ts`, `TLISP_LIBRARY_SOURCE`) holds the
two `defun`s after nothing else, as row 2 left it empty. They use `let`,
`if`, `while`, `setq`, `nth` and the primitive. The file is loaded in the
environment of the builtins when the interpreter of each profile is made
(`src/tlisp/profiles/standalone.ts:111`, `src/editor/editor.ts:393`): a
module sees the two names, and a `defun` of the global scope hides one.

The text adds no line with the word `defun` to the manual (the page of
`helpgrep-run defun` is a recorded page): the manual names the two
functions as functions.

### 3.7 `help-linkify`

A name is bracketed only when it is whole: no letter, digit, underscore or
hyphen touches it. The regular expression becomes
`(?<![A-Za-z0-9_-])<name>(?![A-Za-z0-9_\]-])` (`src/editor/editor.ts:1338`).

- `macroexpand` is never bracketed: it holds no hyphen, and `help-linkify`
  brackets names that hold one. `macroexpand-1` is bracketed whole.
- `json-read-from-string` is bracketed whole on its page, the page it was
  on `main`. On `main` with the new name and the old expression it would
  read `json-[read-from-string] ()`.
- The change is seen on every page where a name of today stands inside
  another: `[describe-function]-at-point` becomes
  `[describe-function-at-point]` (under Open, point 5).
- `macroexpand` is never bracketed on a page: `help-linkify` brackets
  names that hold a hyphen, and it holds none. A reader of the page of
  `macroexpand-1` has no link to the page of `macroexpand`.

### 3.8 The manual

A section `Code as Data` closes the chapter `Standard Library` of
`docs/tmax/tlisp.texinfo`, with the five functions, an example and a
paragraph on the four points where Common Lisp differs. `tlisp.info` is
built again. No line of the section holds the word `defun`.

## 4. Completion Criteria

Each criterion is one row or more of `test/unit/eval-435.test.ts`, unless
it says otherwise. S-3 (a string without a form), S-9 (a module; a macro
that expands to itself), S-10 (the five names in both profiles), S-15 (the
change to `help-linkify`) and S-17 (one value, no environment) build items
of section 5: each of those points is a proposal, marked here once.

- **S-1 The first form as data.** For fourteen texts (`(+ 1 2)`,
  `(a (b c) d)`, `'(a b)`, `''x`, `()`, `t`, `nil`, `42`, `-7`, a string, a
  call of a symbol that is not defined, …) `(equal (read-from-string text)
  'text)` holds. `(read-from-string "42")` gives 42, `"nil"` gives `nil`,
  and a string with the escape `\n` gives a newline. The head of `'x` is
  the symbol `quote`; `(eval (read-from-string "'(1 2)"))` gives what
  `'(1 2)` gives.
- **S-2 The text after the first form.** Seven strings whose first form
  has three tokens give a list of three, whatever follows: a second form,
  a list that is not closed, a closing parenthesis, a comment, a string
  that is not closed, an unexpected character. `"42 43"` gives 42.
  `"41 @"` and `"41 \"x"` give 41. `"(+ \"(\" 1) \"x"` gives the list
  `(+ "(" 1)`: the string `"("` is no list.
- **S-3 The errors of `read-from-string`.** No argument, two arguments and
  an argument that is not a string are errors with their messages. The
  empty string, spaces and a comment only give `read-from-string: the
  string holds no form`. `"("`, `"(a (b"`, `")"`, `"'"`, an unterminated
  string in the first form and `"'@"` give the errors of the reader. The
  place of a failure of the reader is in the string (line and column, the
  string as the source); a string without a form has no diagnostic.
- **S-4 `eval` in the global environment.** `(eval (read-from-string "(+
  1 2)"))`, `(eval (list '+ 1 2))` and `(eval '(+ 1 2))` give 3. A global
  variable is seen (also under a `let` that binds the same name); a
  variable of a `let` around the call is not (`Undefined symbol`). A
  `defun` and a `defmacro` made by `eval` define names of the global scope.
  A number, a string, `nil` and `()` give themselves. An error made in the
  form is the error of the form, from a quoted form and from a string.
- **S-5 The arity of `eval`.** `(eval)` and `(eval 1 2)` give `eval
  requires exactly 1 argument`.
- **S-6 The place of an error made in a form.** An undefined symbol read
  from a string carries line 1, column 3 of the string and the string as
  its source; the same form written in a source carries its place there; a
  form built by `list` carries the place of its quoted part; with a text
  after the first form, the source is still the whole string. The type
  error of a builtin, the arity error of a `defun` and `(error "boom")`
  carry no diagnostic, read from a string as written in a source.
- **S-7 `expand-macro-call`.** It gives the expansion in a list of one
  element, also when the expansion is `nil`; it gives `nil` for a symbol, a
  number, a string, `nil`, `()`, a call of a function and a call of a
  symbol that is not defined; an error of the macro is signalled, and the
  snapshot of the error says that its phase is `macro`; no argument and two
  are errors.
- **S-8 `macroexpand-1`.** It expands once (`(zz-outer 3)` gives
  `(zz-inner 3)`, not `(* 3 10)`); eight forms that are not macro calls
  are given as they are; the arguments are not evaluated; the head may come
  from a variable and the form from a string; `(eval (macroexpand-1 x))`
  gives the value of the call; an error of the macro and its arity are
  signalled; its own arity is that of a `defun`.
- **S-9 `macroexpand`.** It expands until the head is bound to no macro;
  seven forms that are not macro calls are given as they are, also a form
  that holds a macro call inside; `(eval (macroexpand x))` gives the value
  of the call; an error of the macro is signalled. A macro that expands to
  a call of itself gives `while loop exceeded maximum iterations`.
- **S-9 A macro inside a module.** Inside the module `macroexpand-1` gives
  `(inner 21)` as it is, where `(inner 21)` evaluates to 42 there;
  `(macroexpand-1 '(zz-mod/inner 21))` gives the form as it is; `(eval
  (read-from-string "(inner 21)"))` gives `Undefined symbol: inner`.
- **S-10 Where the names live.** A bare `TLispInterpreterImpl` has the
  three primitives in the environment of the builtins, each of type
  `function` with a docstring, and not in the global one; it has not
  `macroexpand-1` until the library is loaded, which binds the two
  functions there and none in the global one. In the standalone `(apropos
  "macroexpand")` gives the two names and `(apropos "read-from")` gives
  one; a lookup in the global environment finds each of the five.
- **S-11 The reach.** `funcall`, `apply` and `mapcar` take the names. A
  module calls `eval`, `read-from-string` and `macroexpand`. The entry
  point (`src/tlisp/cli.ts`, a child process) evaluates a form read from a
  string (`-e` prints `3`), expands a macro and prints it, and a script
  evaluates its first argument and prints `42`.
- **S-12 The asynchronous path.** `executeAsync` gives what `execute`
  gives for the five names, for a value and for an error.
- **S-13 The docstrings.** `(doc 'name)` gives the docstring of each of
  the five; the first line of a function of T-Lisp is its signature; the
  first sentence of each says what the name does with its argument; each
  ends with a point.
- **S-14 The pages of the editor.** `describe-function-data` and
  `documentation` give the docstring of each of the five; the page of
  `macroexpand-1` is `Function: macroexpand-1`, its name in brackets once,
  its parameters and its docstring, and its Source section shows the text
  of the library; the page of `eval` says it is a function of TypeScript.
- **S-15 `help-linkify`.** The first lines of the page of
  `json-read-from-string` are those of the page of `main`;
  `describe-function-at-point` is bracketed whole; `read-from-string-x` and
  `x-read-from-string` are not bracketed; a name without a hyphen (`eval`)
  is not bracketed and `eval-expression` is.
- **S-16 The names of today.** `editor-eval-tlisp` evaluates a string as
  before (a value, an error); `execute` on `"(a (b)"` gives `Expected ')'
  to close list` at the same place.
- **S-17 The manual.** The section `Code as Data` has the five entries
  once; `tlisp.info` has them between the nodes `Standard Library` and
  `Macro System`; no line of the manual with `defun` was added (nine on
  `main`, nine here). The paragraph on Common Lisp says that the
  environment is the optional second argument of `macroexpand` and
  `macroexpand-1`, not of `eval`.
- **S-18 The build.** The library and the primitives are TypeScript;
  `build:tlisp` names no asset. The binary is seen by the live proof.

In other files (the records of the editor, changed as #428 and #434 changed
theirs):

- `test/unit/command-docstrings-429.test.ts` S-3 and S-4: the five names
  are in the list of the callables (1571 + 5) and each has a docstring.
- `test/unit/special-forms-428.test.ts` S-8: the page of
  `apropos-documentation-run "form"` is the record of `main` and eight
  rows, five of them the first line of each new docstring.
- `test/unit/help-text-424.test.ts` and `test/unit/variable-page-425.test.ts`:
  the one recorded line with a bracket inside a name (the page of
  `split-window-below`) is compared without the brackets of the signature.
- `test/unit/tlisp-library-434.test.ts` S-16a and S-16b: the library adds
  the names of its forms and no other, in the environment of the builtins
  only.

## 5. Open (proposals; nothing here is decided)

1. **The name `expand-macro-call`.** It is the one primitive the rule of
   the issue asks for. It is not a name of Common Lisp. Its shape (the
   expansion in a list of one element, or `nil`) is what lets T-Lisp tell
   a macro that expands to `nil` from no macro.
2. **No environment argument, and the global scope only.** Common Lisp
   takes an optional environment as the second argument of `macroexpand`
   and `macroexpand-1`. Here none is taken and the head is looked up in the
   global scope: a macro defined inside a module is not seen by
   `macroexpand-1`, where the evaluator expands the same call inside the
   module (3.4). No builtin receives the environment of its caller today;
   giving it would be a change to the evaluator.
3. **One value from `read-from-string`, no `start` and `end`.** Common
   Lisp gives the form and the position after it, and reads between two
   positions. The issue asks for the first form as data; the rest is not
   built.
4. **The five names go into the editor too.** They are free there and the
   rule of the issue puts them into the shared code. The editor gets five
   callables (1571 + 5) and five names a configuration can redefine.
5. **The change to `help-linkify`.** It is built because without it the
   row breaks the page of `json-read-from-string`. It changes every page
   where a name of today stands inside another at a hyphen (238 pairs of
   names): the whole name is bracketed, where a part was. One recorded
   line of a page changes with them (4). The issue asks only that the page
   of `macroexpand-1` be checked.
6. **A string that holds no form is an error.** Common Lisp signals
   `END-OF-FILE`; giving `nil` would make `(read-from-string "")` equal to
   `(read-from-string "nil")` (`decisions.md`, point 1).
7. **A macro that expands to a call of itself stops after 100000 turns.**
   `macroexpand` has no limit of its own: the `while` of T-Lisp stops it
   (about 220 ms). The evaluator on the same macro throws `RangeError`
   today (section 6). A limit of its own is not built.
8. **No boolean says whether a macro ran.** Common Lisp gives a second
   value from `macroexpand` and `macroexpand-1`. T-Lisp gives one value
   from a function; `expand-macro-call` is the name that tells.
9. **The errors that carry a place.** Only an error the evaluator locates
   carries one (3.5). The issue says "when the source has one"; what is
   carried is written here and nothing more is built.
10. **The printer is not changed.** A string does not print so that it
    reads back (`src/tlisp/values.ts` prints the quotes of a string raw);
    the printer is one for both profiles and the editor calls it. The
    issue puts this under Open for the user.
11. **`funcall` on a macro value is still an error.** Common Lisp has
    `macro-function`, and `funcall` on its result gives the expansion.
    T-Lisp has neither; `(funcall zz-macro 2)` gives `Value is not
    callable`. Not built, not changed.

## 6. Seen on the way (not filed, not changed)

- **A macro that expands to a call of itself makes the evaluator throw**
  `RangeError: Maximum call stack size exceeded`, not an error value
  (`measure-4.log`, `measure-5.log`). A proposal for the lead: an issue of
  its own.
- **A dotted list is not read**: `(read-from-string "(a . b)")` gives
  `Unexpected character '.' at line 1, column 4`
  (`probe-read-after-1.log`). T-Lisp has no cons cells (L1-ORDER.md,
  correction 10).
- **`TLispParser.parse` of `"(+ 1 2) (3"` is an error** though the first
  form reads: the balance is checked over all the tokens
  (`measure-1.log`, section 2). `read-from-string` does not use it (3.2).
- **`first` is not a name of T-Lisp** (`Undefined symbol: first`,
  `measure-3.log`; `probe-seen-0.log`); `nth` is. So are `macro-function`,
  `read`, `load`, `symbol-value`, `boundp`, `constantp` and `macrolet`.
- **A measure of `main` says that `&rest` in a `defmacro` fails, and it
  does not** (`measure-1.log`, section 9: `Cannot call non-function:
  number`). The error was made by the macro of the measure itself: its
  expansion `(list 1 (2 3))` calls the number 2 when the evaluator runs it.
  `&rest` in a `defmacro` binds the list of the arguments after the
  required ones (`probe-seen-0.log`). Nothing is wrong in the tree; the
  line of the log stays as it was written.
- **A typo in the manual of row 2** (`docs/tmax/tlisp.texinfo:1141`, on
  `main`): "it is built because `format` needs the signature of Common
  Lisp; a / a function of a configuration …". Not changed: it is the text
  of another row.
- The arity error of a `defun` of one parameter reads `lambda expects 1-1
  arguments, got 0`, and that of a macro `macro zz-one expects 1 arguments,
  got 2`. Not changed.
