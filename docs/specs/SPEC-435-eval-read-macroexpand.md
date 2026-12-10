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

What the row changes beside the five names:

- **`help-linkify`** (`src/editor/editor.ts:1320`) bracketed one function
  name inside another. The new name `read-from-string` would have turned the
  signature line of the page of `json-read-from-string` into
  `json-[read-from-string] ()`. One regular expression changes (3.7).
- **A builtin of TypeScript carries its parameters** with its docstring
  (`defineDocumentedBuiltin`), so the page of `eval` shows `eval (form)`:
  on `main` the page of every primitive of TypeScript shows `()` (3.1).
  The table of the documentation (`src/editor/api/documentation.ts`) has an
  entry for each of the three primitives, as correction 12 of the order
  asks (3.1).
- **The records of five tests** hold the five names and the
  lines of the pages that changed, as #428 and #434 changed theirs (4).

## 2. What is on main today (`390ad1c5`)

Measured on 2026-12-10 (`GRADE/435/measure-1.log`, `measure-2.log`,
`probe-pages-1.log` to `probe-pages-3.log`). The records made before the
first commit of the row carry `head=390ad1c5` and no count of the files
not committed: the tree held the code of the row over that commit
(`measure-3.log`, `measure-6.log`, `probe-pages-3.log`).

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
- The tokenizer scans the whole string and stops at its first failure: an
  unterminated string is one, wherever it is.
- A token is `{ text, span }`. The `text` of a string token holds its
  quotes, and its escapes are read (`src/tlisp/tokenizer.ts:160`):
  `"(a \"x)y\") z"` gives the tokens `(`, `a`, the string `"x)y"` with
  its quotes, `)`, `z` (`measure-1.log`, section 4).

**The errors and their place**

- An error carries a diagnostic only when the evaluator locates it: a symbol
  that is not defined (code `TL1001`) and a failure of the reader (the
  parser: `TL0001`; the tokenizer: `TL0002`). The type error of a builtin, the arity error of a `defun` and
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
- The page of a primitive of TypeScript shows `()` for its parameters: the
  primitives of the editor carry none (`fn.parameters ?? []`,
  `src/editor/api/describe-ops.ts:260`),
  and no page reads the `signature` of the table: the page of
  `json-read-from-string` shows `[json-read-from-string] ()`
  (`probe-pages-b-1.log`).
- Two other scans of the page match a name inside another at a hyphen, as
  `help-linkify` does: the keys of the page (`\(NAME\b`,
  `src/editor/api/describe-ops.ts:293`) and its references (`\bNAME\b`,
  `src/editor/editor.ts:1695`). Measured on the code of this branch over
  the 690 callables an Editor loads with the module `describe`
  (`measure-9b.log`): with the expression of `help-linkify`, 13 pages
  would list other keys (the page of `split-window` lists today the keys of
  `split-window-below`) and 67 other references. Not changed (section 5,
  point 12).
- On `main` the editor has 1566 callables and 252 commands (the titles of
  S-3 and S-4 of `test/unit/command-docstrings-429.test.ts` on `main`:
  "the 1566 callables", "the 252 commands"); with the five names of this
  row, 1571 callables (`probe-pages-3.log`, measured on the code of the
  row) and the same 252 commands: none of the five is a command.
  The page of `apropos-documentation-run "form"` is a recorded page
  (`test/unit/special-forms-428.test.ts`, S-8), the list of the callables
  is one too (`test/unit/command-docstrings-429.test.ts`, S-3 and S-4).

**What Common Lisp does** (measured on the Common Lisp of this machine, sbcl
2.5.2: `measure-8-sbcl.log`, `measure-9-sbcl.log`; the page `EVAL` of the
HyperSpec, read on 2026-12-10)

- `eval` takes ONE argument. `macroexpand` and `macroexpand-1` take a form
  and an optional environment, and give two values: the form and a boolean
  that says whether a macro ran.
- `read-from-string` takes a string, two optional arguments (`eof-error-p`,
  `eof-value`) and the keywords `start`, `end` and `preserve-whitespace`,
  and gives two values: the form and the position after it
  (`measure-8-sbcl.log`).
- `read-from-string` on `"(+ 1 2) \"unterminated"` gives `(+ 1 2)` and 8: a
  text after the first form that does not read is no error. On `""` and on
  a comment only it signals `END-OF-FILE`.
- `eval` with two arguments signals `SIMPLE-PROGRAM-ERROR`.
- "Evaluates form in the current dynamic environment and the null lexical
  environment." Measured: a variable of `defvar` bound by a `let` around
  the call IS seen by `eval` there (2), and a lexical one is not
  (`UNBOUND-VARIABLE`) (`measure-11-sbcl.log`).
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
  primitives. Each profile builds a
  `TLispInterpreterImpl`, so each has them. A module sees them: a lookup
  walks the parents, and the environment of the builtins is the parent of
  the global one.
- The four names of the issue are free in both profiles, so they go into
  the shared code and the editor has them too (the rule of the issue; under
  Open, point 4, because it puts functions into the editor).
- `defineDocumentedBuiltin` (a builtin WITH its docstring) moves from
  `sys-ops.ts` into its own file, `src/tlisp/documented-builtin.ts`, with
  the body of `main` and one parameter more, `parameters`, which it puts on
  the function value with the docstring: `sys-ops.ts` is the primitives of
  the standalone, and
  `standalone-format.ts` imported it from there.
- **The docstrings, the parameters and the table.** The five names are in
  the lists of the callables of the editor
  (`test/unit/command-docstrings-429.test.ts`, S-3 and S-4: the 1566 of
  `main` and the five: 1571).
  `defineDocumentedBuiltin` puts on the function value of a primitive its
  docstring and the names of its parameters, the three fields a function
  value has (RFC-052, 6.5), as `command-line-args` of #433 has its
  docstring. So `(doc 'eval)` gives `eval (form)` on its first line in the
  standalone, and the page in the editor shows `eval (form)`,
  `[read-from-string] (string)` and `[expand-macro-call] (form)`. The table
  of `src/editor/api/documentation.ts` has an entry for each of the three
  (category `eval`): its signature, its examples, its related names, and
  for description the same string, exported by `eval-ops.ts`: the two
  cannot drift. `docstringOf(name, own)` gives the own docstring first and
  the table only when there is none (`test/unit/command-docstrings-429.test.ts`
  reads it: the line of `editor-quit` is the description of the table). The two functions of T-Lisp have a
  docstring and their parameter in their `defun`.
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
- **The text after the first form is ignored**: none of it is parsed, and
  a failure of the tokenizer there is no error.
  `(read-from-string "(+ 1 2) \"abc")` gives `(+ 1 2)`, as in Common Lisp.
  (The tokenizer scans the whole string; what it finds after the first form
  is dropped.) The first form ends at the first token after which no list
  is open, unless the token is `'`, `` ` ``, `,` or `,@`, which read the
  form after them. A token is known by the first character of its text in
  the string: a string begins with its quote, whatever it holds, and is no
  list.
- **How** (`TLispInterpreterImpl.readFromString`,
  `src/tlisp/interpreter.ts`): the tokenizer reads the whole string. When it
  fails, the tokens before its failure are read again from the text before
  it; the failure is an error only when the first form is not complete
  before it. The text of the first form is then parsed with a revision of
  the whole string, so the place of an error the evaluator locates, made in
  the form later, is its line and its column in the string (3.5).
- **The errors.** `(read-from-string)`, two arguments, and an argument that
  is not a string are errors (3.5). A string that holds no form (empty,
  spaces, a comment only) is an error, as `END-OF-FILE` is in Common Lisp.
  A first form that does not read gives the error of the reader (its
  tokenizer or its parser), with the place of the failure in the string: `"("` gives `Unmatched opening
  parenthesis`. (It is not the message `execute` gives for the same text,
  `Expected ')' to close list`.)
- **One value.** The position after the form is not given, and `start` and
  `end` are not arguments (under Open, point 3).

### 3.3 `eval`

`(eval form)` gives the value of `form` in the global environment.

- A variable that a `let` or a parameter of a function around the call
  binds is not seen; a variable of the global scope is. `(let ((a 12)) (eval 'a))` gives the
  global value of `a`, or `Undefined symbol: a` when `a` is global nowhere.
- The form is evaluated as a source is: a macro call in it is expanded, a
  `defun` or a `defmacro` in it defines a name of the global scope, an
  error made in it is signalled.
- **A `return-from` in the form is not stopped by `eval`.** It is the
  non-local exit of the evaluator: it returns from the function around the
  call, whatever name it names, as a `return-from` written in a source
  does. `(defun f () (eval '(return-from g 7)) 'after)` gives 7 for
  `(f)`, and `(list 'a (f) 'b)` gives `(a 7 b)`
  (seven shapes through `eval` in `probe-round2c-1.log`, two in a function
  of a module in `probe-round3-1.log`). Where no function is around the
  call, it is the error `return-from: 'g' has no enclosing function`. In
  Common Lisp the form is an error in the four shapes measured (`return
  for unknown block`, `measure-10-sbcl.log`): under Open, point 13. The
  row changes no rule of the evaluator.
- **The form runs on the synchronous evaluator on both paths.** `eval`
  calls `interpreter.eval` and never `evalAsync`, and the body of a macro
  through `expand-macro-call` likewise. No row of S-12 tells the two apart: its eighteen answers are the same on both paths.
- `eval` takes exactly one argument: `eval requires exactly 1 argument`.
- It is the evaluator of the interpreter (`eval(expr, env?)`, the global
  environment by default). The evaluator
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
  evaluator runs a macro (the method `expandMacroCall` of the interpreter,
  which takes the form alone and looks in the global environment).
- It is not a name of Common Lisp (under Open, point 1).

**`macroexpand-1`** and **`macroexpand`** are two `defun`s of the library
file, each of one parameter `form` (3.6).

- `macroexpand-1` gives `form` expanded once by the macro bound to its
  head; a form that is not a macro call is given as it is (a symbol, a
  number, a string, `nil`, the empty list, a call of a function, a call of
  a special form). The forms inside the result are not expanded.
- `macroexpand` gives `form` expanded by the macro bound to its head, then
  by the macro bound to the head of that expansion, and so on until the
  head is bound to no macro or the `while` stops after 100000 turns. A form that is not a macro call is given as it
  is; the forms inside the result are not expanded.
- The arguments of the macro are not evaluated: `(macroexpand-1 '(m (* 2
  2)))` gives `(* (* 2 2) 10)` for a macro `m` that builds `(* x 10)`.
- **The head is looked up in the global scope.** A macro defined inside a
  module is bound in the environment of that module only, and
  `macroexpand-1` does not see it, where the evaluator expands the same
  call inside the module. The primitive is a builtin: it receives its
  arguments and not the environment of its caller, and no builtin of the
  tree receives it (under Open, point 2).
- **A macro whose every expansion is a call of itself** is an error and not
  a loop without end: `macroexpand` is a `while` of T-Lisp with no other
  limit, which stops after 100000 turns (`while loop exceeded maximum
  iterations`: 219 ms in `measure-6.log`, 697 ms in `probe-round3-1.log`
  on a busier machine). `macroexpand-1` on it gives its
  expansion, which is the form itself. A macro that returns its own call
  once and stops on a later call ends like any other: nothing detects
  self-reference.
- One value is given: no boolean says whether a macro ran. A form that is
  not a macro call is known by `expand-macro-call` giving `nil`.
- Their arity is that of a `defun` of one parameter: `lambda expects 1-1
  arguments, got 0`.

### 3.5 The errors and their place

- The primitives make their own errors of arity and of type: `<name>
  requires exactly 1 argument` (`RuntimeError`) and `read-from-string
  requires a string argument` (`TypeError`), without a diagnostic.
- **The coordinates.** The fields of a diagnostic
  (`primarySpan.start.line` and `.column`) count from 0. A place written
  otherwise in this spec (line 2, column 3) is what the command line of
  `tlisp` prints, which counts from 1: the fields `line: 1, column: 3` of
  the first row of S-6 are printed `2:4` (`evidence/after/report.txt`,
  command 8).
- **The place of an error made in a form given to `eval`** is the place
  the evaluator gives today, for an error it locates, when the form keeps
  its spans:
  - a form read by `read-from-string`: the line and the column in the
    string, and the string as the source (`module` `<string>`, `origin`
    `string`, `text` the whole string, also when a text follows the first
    form). For a form built by a program
    (`(list '+ 1 'zz)`) the place is that of its quoted part, in the source
    of the builder.
  - only an error the evaluator locates carries it: a symbol that is not
    defined (and a failure of the reader). The type error of a builtin, the
    arity error of a `defun` and a call of `error` carry none, as in a
    source. The row builds none of this: the form is parsed as a source
    is, and the evaluator locates the error as it does for a source.
- **The place of a failure of the reader** in `read-from-string` is in the
  string: `(read-from-string "\n  (a (b)")` gives `Unmatched opening
  parenthesis` at line 2, column 3 as printed (the fields `line: 1,
  column: 2`), with the string as the source. A string
  that holds no form gives `read-from-string: the string holds no form`
  (`SyntaxError`), without a diagnostic: there is no token to point to.
  That error is the one the row makes; every other is the one the reader
  or the evaluator gives.

### 3.6 The text in the library file

The library file (`src/tlisp/library.ts`, `TLISP_LIBRARY_SOURCE`) holds the
two `defun`s after nothing else, as row 2 left it empty. They use `let`,
`if`, `while`, `setq`, `nth` and the primitive. The file is loaded in the
environment of the builtins when the interpreter of each profile is made
(`src/tlisp/profiles/standalone.ts:111`, `src/editor/editor.ts:393`): a
module sees the two names; a `defun` of the global scope hides one at the
top level, and a module still sees the one of the builtins (S-10).

The text adds no line with the word `defun` to the manual (the page of
`helpgrep-run defun` is a recorded page): the manual names the two
functions as functions.

### 3.7 `help-linkify`

The issue says: `help-linkify` puts brackets around the names of
functions that hold a hyphen, three characters or more, on their word
boundaries, and the spec checks the page of `macroexpand-1` and of
`json-read-from-string`, with `read-from-string` among the names. Both
pages are read (S-14, S-15). What the row changes in the function is one
thing: a name is bracketed only when it is whole. No ASCII letter, digit,
underscore or hyphen touches it (a letter that is not ASCII does not stop
the brackets: `éread-from-string` gives `é[read-from-string]`). The regular
expression becomes
`(?<![A-Za-z0-9_-])<name>(?![A-Za-z0-9_\]-])` (`src/editor/editor.ts:1338`).

- `json-read-from-string` is bracketed whole on its page, the page it was
  on `main`. With the expression of `main` and the new name among the names
  the page reads `json-[read-from-string] ()` (measured: the expression of
  `main` put back for one run, `probe-h1-2.log`; the page with the
  expression of the row: `probe-pages-b-1.log`).
- The change is seen on every page where a name of the list (a function
  whose name holds a hyphen) stands inside another name of the list:
  `[describe-function]-at-point` becomes
  `[describe-function-at-point]` (under Open, point 5).
- `macroexpand` is never bracketed on a page: `help-linkify` brackets
  names that hold a hyphen, and it holds none. `macroexpand-1` is
  bracketed whole. A reader of the page of `macroexpand-1` has no link to
  the page of `macroexpand`.

### 3.8 The manual

A section `Code as Data` closes the chapter `Standard Library` of
`docs/tmax/tlisp.texinfo`, with the five functions, an example and a
paragraph on the points where the row differs from Common Lisp, which
marks what is built and not decided: the lookup in the global scope and
the name `expand-macro-call`, and in one sentence the five names in the editor, the error on a string without
a form, the stop after 100000 turns and the place carried only by an
error the evaluator locates. The entry of `eval` says where a
`return-from` in the form stops. `tlisp.info` is built again. No line of
the section holds the word `defun`.

## 4. Completion Criteria

Each criterion is one or more rows of `test/unit/eval-435.test.ts`, unless
it says otherwise; S-18 reads two files and no code, and the binary is seen
by the live proof. The red run of the head (`red-final.log`, the test
file of the head on the code of `main`) says which rows pass there; S-17
is one and says why: it reads the manual and the info file, which the red
run does not put back. The rows that build an item of section 5: S-3 (point
6), S-6 (9), S-7 (1, 8), S-8 and the first S-9 (2; 7 and 8 for S-9), S-10
(4), S-15 (5). Each of those points is a proposal, marked here once.

- **S-1 The first form as data.** For fifteen texts (`(+ 1 2)`,
  `(a (b c) d)`, `'(a b)`, `''x`, `` `(a ,b) ``, `()`, `t`, `nil`, `42`,
  `-7`, a string, a call of a symbol that is not defined, …)
  `(equal (read-from-string text) 'text)` holds. `(read-from-string "42")`
  gives 42, `"nil"` gives `nil`, and a string with the escape `\n` gives
  a newline. The head of `'x` is the symbol `quote`, and
  `(eval (read-from-string "'(1 2)"))` gives `(1 2)`.
- **S-2 The text after the first form.** Seven strings whose first form
  is a list of three elements give that form whole, whatever follows: a second form,
  a list that is not closed, a closing parenthesis, a comment, a string
  that is not closed, an unexpected character. `"42 43"` gives 42.
  `"41 @"` and `"41 \"x"` give 41. `"(+ \"(\" 1) \"x"` gives the list
  `(+ "(" 1)`: the string `"("` is no list. (The seven forms and these
  four are read whole, by `equal` with the quoted form.) A quote character inside a
  string of the first form is read (`"a\"b"` gives `a"b`; the text is
  read from a file, because the reader of a source unescapes a string
  twice). `'x`, `` `x ``, `,x` and `,@x`,
  each followed by a text, give the form after them: the head is `quote`,
  `quasiquote`, `unquote` or `unquote-splicing`. (The rows read the value and
  the absence of an error: that the text after the form is tokenized and
  dropped, not left unread, is said in 3.2.)
- **S-3 The errors of `read-from-string`.** No argument, two arguments and
  an argument that is not a string are errors with their messages; the
  variant is read for three: no argument `RuntimeError`, a wrong type
  `TypeError`, a string without a form `SyntaxError` (without a
  diagnostic). The
  empty string, spaces and a comment only give `read-from-string: the
  string holds no form`. `"("`, `"(a (b"`, `")"`, `"'"`, an unterminated
  string in the first form and `"'@"` give the errors of the reader; `"'"`,
  `` "`" ``, `","` and `",@"` alone give `Unexpected end of input`. The
  place of a failure of the reader is in the string (line and column, the
  string as the source); a string without a form has no diagnostic.
- **S-4 `eval` in the global environment.** `(eval (read-from-string "(+
  1 2)"))`, `(eval (list '+ 1 2))` and `(eval '(+ 1 2))` give 3. A global
  variable is seen (also under a `let` that binds the same name, where
  Common Lisp would give the binding: under Open, point 14); a variable
  of a `let` around the call and a parameter of a function around the
  call are not seen (`Undefined symbol`). A
  `defun` and a `defmacro` made by `eval` define names of the global scope;
  a `setq` in a form changes a global variable. A `return-from` in the
  form gives 7 from the function around the call and `(a 7 b)` from a
  function around that one; at the top level it is the error. A number, a string, `nil`
  and `()` give themselves. An error made in the
  form is the error of the form, from a quoted form and from a string.
- **S-5 The arity of `eval`.** `(eval)` and `(eval 1 2)` give `eval
  requires exactly 1 argument` (`RuntimeError`).
- **S-6 The place of an error made in a form.** An undefined symbol read
  from a string carries, in the fields of its diagnostic (which count from
  0), line 1, column 3 of the string and the string as its source: the
  command line prints `2:4`; the same form written in a source carries its place there; a
  form built by `list` carries the place of its quoted part; with a text
  after the first form, the source is still the whole string. The type
  error of a builtin, the arity error of a `defun` and `(error "boom")`
  carry no diagnostic, read from a string as written in a source.
- **S-7 `expand-macro-call`.** It gives the expansion in a list of one
  element, also when the expansion is `nil`; it gives `nil` for a symbol, a
  number, a string, `nil`, `()`, a call of a function and a call of a
  symbol that is not defined, and that element is `nil` itself; the list
  of one element is true where `nil` is not, so `(if (expand-macro-call …)
  …)` tells a macro that ran from no macro; an error of the macro is signalled, and the snapshot of
  the error says that its phase is `macro`; the arity of the macro is
  checked here too (`macro zz435-one expects 1 arguments, got 2`); no
  argument and two are errors (`RuntimeError`).
- **S-8 `macroexpand-1`.** It expands once (`(zz-outer 3)` gives
  `(zz-inner 3)`, not `(* 3 10)`); ten forms that are not macro calls are
  given as they are (`nil`, `(when t 1)`, calls of functions, a form built
  by `list`, …); the arguments are not evaluated; the head may come from a
  variable and the form from a string; `(eval (macroexpand-1 '(zz-outer 3)))`
  gives 30; an error of the macro and its arity are signalled; its own
  arity is that of a `defun`.
- **S-9 `macroexpand`.** It expands until the head is bound to no macro;
  nine forms that are not macro calls are given as they are (`nil`,
  `(if t 1 2)`, …), two of them with a macro call inside; a macro call
  inside the result is not expanded: `(zz435-outer (zz435-inner 1))` gives
  `(* (zz435-inner 1) 10)`; `(eval (macroexpand '(zz435-outer 3)))` gives
  30; an error of the macro is signalled. A macro whose every
  expansion is a call of itself gives `while loop exceeded maximum
  iterations`.
- **S-9 A macro inside a module.** Inside the module `macroexpand-1` gives
  `(inner 21)` as it is, where `(inner 21)` evaluates to 42 (the row reads
  both);
  `(macroexpand-1 '(zz-mod/inner 21))` gives the form as it is; `(eval
  (read-from-string "(inner 21)"))` gives `Undefined symbol: inner`.
- **S-10 Where the names live.** A bare `TLispInterpreterImpl` has the
  three primitives in the environment of the builtins, each of type
  `function` with a docstring and its parameter, and not in the global
  one; it has not `macroexpand-1` until the library is loaded, which binds
  the two functions there and none in the global one. A `defun` of
  `macroexpand-1` and of `eval` in the global scope hides them at the top
  level, and `expand-macro-call` still answers: it is bound in no global
  scope. A module defined after those `defun`s still sees the ones of the
  builtins: its `eval` gives 3 and its `macroexpand-1` the expansion. In
  the standalone `(apropos
  "macroexpand")` gives the two names and `(apropos "read-from")` gives
  one; a lookup in the global environment finds each of the five.
- **S-11 The reach.** `funcall`, `apply` and `mapcar` take each of the
  five names: the fifteen cells are read. Two modules call the names, the second each of the five
  itself, the primitive of expansion among them. The entry
  point (`src/tlisp/cli.ts`, a child process) evaluates a form read from a
  string (`-e` prints `3`), expands a macro and prints it, and a script
  evaluates its first argument and prints `42`.
- **S-12 The asynchronous path.** For eighteen expressions `executeAsync`
  and `execute` each give the answer written in the row: a value of each
  of the five names, and an error of each (the message and its place when
  the error has one, or that it has none). The two paths are read against
  that answer, never one against the other: two paths that fail the same
  way would pass such a comparison. The last two expressions are the
  `return-from` of 3.3 through `eval`, in a `defun` and in a function of
  a module: both paths give 7.
- **S-13 The docstrings.** `(doc 'name)` gives the docstring of each of
  the five; the first line of each is its signature with its parameter
  (`eval (form)`, `read-from-string (string)`, …); the sentences named
  for each in the row are in it; each ends with a point.
- **S-14 The pages of the editor.** `describe-function-data` and
  `documentation` give the docstring of each of the five; the signature
  line of each page shows its parameter (`eval (form)`,
  `[read-from-string] (string)`, `macroexpand (form)`); the table has an
  entry for each primitive with that signature and the same docstring,
  and its category (`eval`), its examples and its related names are read;
  the examples of `expand-macro-call` show an expansion; the
  page of `macroexpand-1` is `Function: macroexpand-1`, its name in
  brackets once, its parameter and its docstring, and its Source section
  shows the text of the library, as does the page of `macroexpand`; the
  three primitives say in their Source section that they are functions of
  TypeScript.
- **S-15 `help-linkify`.** The first lines of the page of
  `json-read-from-string` are those of the page of `main`;
  `describe-function-at-point` is bracketed whole; `read-from-string-x` and
  `x-read-from-string` are not bracketed, nor `1read-from-string`,
  `read-from-string1`, `aread-from-string` or `read-from-stringA`; a letter
  that is not ASCII does not stop the brackets (`é[read-from-string]`); a
  name without a hyphen (`eval`) is not bracketed and `eval-expression` is.
- **S-16 Two names of today.** `editor-eval-tlisp` evaluates a string as
  before (a value, an error); `execute` on `"(a (b)"` gives `Expected ')'
  to close list` at the same place. In the editor the code as data reads
  what is written: `(eval (read-from-string "(buffer-line-count)"))`
  gives 4, the four lines of the buffer (its text ends with a newline), and `macroexpand-1` of
  `(when t 1)` gives the form, because `when` is no macro call there.
- **S-17 The manual.** The section `Code as Data` has the five entries
  once; `tlisp.info` has them between the nodes `Standard Library` and
  `Macro System`; the manual has nine lines with the word `defun`, as
  many as on `main`. The paragraph on Common Lisp says that the
  environment is the optional second argument of `macroexpand` and
  `macroexpand-1`, not of `eval`; the entry of `read-from-string` says
  that the text after the first form is ignored, and the one of
  `macroexpand` that the loop stops when every expansion is a call of the
  same macro.
- **S-18 The build.** The script `build:tlisp` names no asset (`--asset`
  is not in it), and the library is a text of TypeScript. What the binary answers is seen by the live proof,
  not by this row.

In other files (the records of the editor, changed as #428 and #434 changed
theirs):

- `test/unit/command-docstrings-429.test.ts` S-3 and S-4: the five names
  are in the list of the callables (the 1566 of `main` and the five: 1571)
  and each has a docstring.
- `test/unit/special-forms-428.test.ts` S-8: the page of
  `apropos-documentation-run "form"` is the record of `main` and eight
  rows, five of them the first line of each new docstring.
- `test/unit/help-text-424.test.ts` and `test/unit/variable-page-425.test.ts`:
  the one recorded line with a bracket inside a name (the page of
  `split-window-below`) is compared without the brackets of the signature,
  and that line is read on the page (`[split-window-below] ()`; in the
  second file also in the record of `main`: `[split-window]-below ()`).
- `test/unit/tlisp-library-434.test.ts` S-16a: the library adds the names
  of its forms and no other, in the environment of the builtins only;
  S-16b: its text still is not a module.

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
   module (3.4). The primitive is a builtin: it receives its arguments
   and nothing of the environment of its caller, and no builtin of the tree
   is handed that environment (no name of such a mechanism stands in
   `src/tlisp` on 2026-12-10). Giving it would be a change to the
   evaluator.
3. **One value from `read-from-string`, no `start` and `end`.** Common
   Lisp gives the form and the position after it, and reads between two
   positions. The issue asks for the first form as data; the rest is not
   built.
4. **The five names go into the editor too.** They are free there and the
   rule of the issue puts them into the shared code. The editor gets five
   callables (the 1566 of `main` and the five: 1571) and five names a
   configuration can define again at the top level; a module still sees
   the ones of the builtins (S-10).
5. **The change to `help-linkify`.** It is built because without it the
   row breaks the page of `json-read-from-string`. It changes every page
   where a name of today stands inside another at a hyphen (238 pairs of
   names): the whole name is bracketed, where a part was. One recorded
   line of a page changes with them (4). The issue asks that the page of
   `macroexpand-1` and the page of `json-read-from-string` be checked
   (3.7), and both are. `eval` and `macroexpand` hold no hyphen and are
   never bracketed, as no such name is on `main`: the page of
   `macroexpand-1` has no link to the page of `macroexpand`. Nothing is built for a name
   without a hyphen: taking the rule of the hyphen out would make 72
   more names candidates, among them words of ordinary prose (`error`,
   `message`, `format`, `list`, `print`, `info`, `man`, `shell`, `not`,
   `last`, `load`: `probe-round4b-1.log`), and every page that uses one
   of them in a sentence would change. A proposal for the user and for
   the help queue.
6. **A string that holds no form is an error.** Common Lisp signals
   `END-OF-FILE`; giving `nil` would make `(read-from-string "")` equal to
   `(read-from-string "nil")` (`decisions.md`, point 1).
7. **A macro whose every expansion is a call of itself stops after 100000
   turns.** `macroexpand` has no limit of its own and no check for a call
   of itself: the `while` of T-Lisp stops it (219 ms on one measure, 697 ms
   on another). The evaluator
   on the same macro throws `RangeError` today (section 6). A limit or a
   check of its own is not built.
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
    callable` (`measure-1.log`, section 7). Not built, not changed.
12. **The page of `eval` lists three keys and four modules that are not
    its own.** The scans of the page for the keys and for the references
    match a name inside another at a hyphen (section 2): the page of
    `eval` shows `— Key bindings — M-:, SPC e e, SPC e b` (the keys of
    `eval-expression`, `eval-last-sexp` and `eval-buffer`) and references
    to modules that never call `eval` (`measure-9b.log`: old 7 modules,
    new 3). `help-linkify` is corrected in this row because the issue
    asks; the two other scans would change the keys of 13 pages and the
    references of 67: a row of its own. A proposal for the lead: an issue
    of its own.
13. **A `return-from` in a form given to `eval` returns from the function
    around the call.** It is the non-local exit of the evaluator, which
    `eval` does not stop (3.3). In Common Lisp the form is an error in
    the four shapes measured: `return for unknown block`
    (`measure-10-sbcl.log`).
    Nothing is built: the rule of a non-local exit is the evaluator's, and
    a boundary at `eval` would make it differ from the evaluator, which
    expands a macro without one. A proposal for the user.
14. **A variable of `defvar` bound by a `let` around the call is not seen
    by `eval`.** In Common Lisp it is seen: the form runs in the current
    dynamic environment, and a `let` on a special variable makes a
    binding of it (`measure-11-sbcl.log`: 2, where the global value is 1).
    Here every `let` is lexical for `eval`: the global value is given
    (S-4). The issue says "in the global environment, as CL does"; the
    dynamic environment of Common Lisp is not built. A proposal for the
    user.

## 6. Seen on the way (not filed, not changed)

- **The page of a primitive of TypeScript shows `()` for its parameters**
  (`json-read-from-string ()`, `split-window-below ()`): the primitives of
  the editor carry no `parameters`, and no page reads the `signature` of
  the table. The three
  primitives of this row carry theirs (3.1); the others still show `()`.
  A proposal for the lead: an issue of its own.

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
  `measure-3.log`; `probe-seen-0.log`); `nth` is. Not bound either:
  `macro-function`, `read`, `load`, `symbol-value`, `boundp`, `constantp`
  and `macrolet` (`probe-seen-0.log`).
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
