# SPEC-434: `format` in the standalone

**Status:** Proposed (L1, row 2 of 8; issue #434)
**Date:** 2026-12-10
**Branch:** `l1-434`, from `main` `7e19c843`

The measures, the decisions and the logs this spec names (`GRADE/434/…`,
`L1-ORDER.md`) are records of the worktree and are not committed: every fact
this spec states is written here.

## 1. Goal

The standalone runtime (`tlisp`) gets a `format` with five directives of the
format of Common Lisp: `~a`, `~s`, `~d`, `~%` and `~~`. The function is written in T-Lisp,
in a file without `defmodule`, over one new primitive, `prin1-to-string`.

Two things the row needs beside the function:

- **`&rest` in the parameters of a `defun` and of a `lambda`.** On `main` it
  is a keyword of `defmacro` only. Without it no function of T-Lisp can have
  the signature of CL's `format`. It is one change to the evaluator, which
  both profiles share (3.7).
- **The LIBRARY file**: a text of T-Lisp without `defmodule`, empty at this
  row, that each profile evaluates in the environment of the builtins when
  its interpreter is made. #435 to #438 put their names in it (3.6).

## 2. What is on main today (`7e19c843`)

Measured on 2026-12-10 (`GRADE/434/measure-1.log` to `measure-14.log`).

**`format` and `error`**

- The standalone answers `Undefined symbol: format` for every call.
- The editor has a `format` of its own (`src/editor/tlisp-api.ts`, the line
  `ops.set('format', ...)`): a builtin that replaces `%s` and `%d` and `%%`
  in its first argument and gives a string. It takes one argument at least;
  the first must be a string; an argument that is missing gives an empty
  string; `%d` writes the floor of a number and `0` for anything else. It is
  bound in the environment of the builtins (in an `Editor`,
  `interpreter.builtinsEnv.bindings` holds `format`). S-15 pins each of
  these six facts.
- **The search for a tilde in a control string of the editor.** The body of
  the issue gives 38 calls in `src/` and one in a playbook, 0 with a tilde.
  I find 37 calls in the files `.tlisp` under `src/`, each with its control
  string between double quotes, and 0 with a tilde (`measure-5.log`). The
  thirty-eighth line of a count by `(format` is
  `src/tlisp/core/commands/describe.tlisp:404`, `(format-value value width)`:
  a call of another function. There is one call in a playbook
  (`tmax-use/playbooks/eval-09-mx-command-execution.yaml:60`,
  `(format "test-%d-%s" 42 "ok")`) and none with a tilde. `test/` has no call
  of the T-Lisp `format`: its 105 lines that hold `(format`, in ten files,
  are TypeScript (47 of them the argument `format:` of `setFormat` in
  `test/unit/variable-page-425.test.ts`); none has `(format` followed by a
  space or a quote (`measure-13.log`).
- `error` (`src/tlisp/stdlib.ts`, the builtin `error`) takes `%s`, `%d` and
  `%%` when its first argument is a string that holds one and more arguments
  follow. Otherwise its message is the text of all its arguments, joined by
  a space. So `(error "%s%%" 100)` signals `100%` and `(error "100%%")`, with
  one argument, signals `"100%%"`, quotes included.

**Printing and reading**

- `print` writes a string between quotes and escapes nothing:
  `(print "a\"b\\c")` writes `"a"bc"`.
- No name gives the text of a hashmap or of a function to T-Lisp:
  `prin1-to-string`, `princ-to-string` and `value-to-string` occur nowhere in
  `src/`.
- **The reader unescapes a string twice**: once in `readString`
  (`src/tlisp/tokenizer.ts`) and again in `parseStringLiteral`
  (`src/tlisp/parser.ts`). Measured (`measure-8.log`, `measure-9.log`,
  `measure-14.log`): `(length "a\\b")` is 2; `(length "a\\\\b")` is 3;
  `(length "\\\\")` is 1; the pattern `"\\b"` finds the letter `b` in `"ab"`;
  and `(string-match-spans "\\s" "a b")` gives no span. So a string in source
  reads right for `\n`, `\t`, `\r`, `\e` and `\"`, and not for `\\`. 70
  lines of the files `.tlisp` under `src/` write `\\`: 69 exactly two, one
  four (`measure-13.log`).
- `(length "😀")` is 2 and `(string-char-at "😀" 1)` is `""`: `length` counts
  the units of the string and `string-char-at` its characters.

**Functions**

- `&rest` is a keyword of `defmacro` only (`src/tlisp/evaluator.ts`, the
  `defmacro` executor). In a `defun` it is a parameter named `&rest`:
  `(defun p4-rest (a &rest more) (list a more))` called with `1 2 3` gives
  `(1 3)`, and `(p4-rest 1)` is an arity error (`measure-4.log`,
  `measure-6.log`). `src/tlisp/core/trt/cli.tlisp:51` says it: `trt-run` is a
  macro so that it can take optional arguments "without &rest support". One
  `defun` of the tree is written with it,
  `src/tlisp/core/fikra/adapter.tlisp:240`,
  `(defun fikra-backend-call (method &rest args) ...)`: nothing in the tree
  calls it (`test/unit/fikra-mode.test.ts` reads its name in the file).
- `(if condition then)` gives `nil` when the condition is false. `if` takes
  one form after its condition and one else: `(if 1 2 3 4)` is an error. A
  clause of `cond` has exactly two elements. Neither holds two forms
  (`measure-13.log`).
- `defun` defines the name in the environment `execute` is given, and takes a
  docstring after its parameters. A lookup walks the parents only
  (`src/tlisp/environment.ts`).

## 3. The rule

### 3.1 The signature and the result

`(format destination control-string &rest args)`.

- `destination` is `nil`: `format` gives a string.
- `destination` is `t`: `format` writes the text to the standard output,
  without a newline, and gives `nil`. CLHS 22.3: "If destination is t, the
  output is sent to standard output". **This is a proposal** (the body of the
  issue: "a proposal if it is built"): section 5, item 1.
- `destination` is `()`: as `nil` (section 5, item 4).
- Any other destination is an error: T-Lisp has no stream and no string with
  a fill pointer.
- `control-string` must be a string; anything else is an error. A control
  string that is a function (the `formatter` of CL) is not accepted: the
  standalone has no `formatter`.

### 3.2 The control string

The text is written as it is. A tilde begins a directive, whose letter is the
next character.

| Directive | What it writes | Takes an argument |
|---|---|---|
| `~a` | The argument: a string without its quotes; a list with each element written the same way, between parentheses and joined by one space; any other value as `print` writes it | yes |
| `~s` | The argument as `(prin1-to-string argument)` writes it (3.3) | yes |
| `~d` | A number that is an integer, in decimal, without a decimal point; any other argument as `~a` writes it | yes |
| `~%` | A newline | no |
| `~~` | A tilde | no |

- The `princ` of T-Lisp writes the strings inside a list between quotes;
  `~a` writes them without.
- CLHS 22.3: "The case of the directive character is ignored": `~A`, `~S`
  and `~D` are the three directives.
- CLHS 22.3.2.2 (`~D`; the page `22_cbb.htm` of the HyperSpec is titled
  "22.3.2.2 Tilde D: Decimal", read on 2026-12-10): "If arg is not an
  integer, it is printed in ~A format". A number is an integer here when it equals its floor. `3.0` gives
  `3`; `3.7` gives `3.7`; `"a"` gives `a`. **`3.0` giving `3` is a proposal**:
  section 5, item 10.
- CLHS 22.3.10.2: "it is permissible for one or more args to remain
  unprocessed by a directive; such args are ignored".
- CLHS 22.3.10.2: "The consequences are undefined if no arg remains for a
  directive requiring an argument". Here it is an error (3.4).
- No parameter (`~5d`), no modifier (`~@d`) and no other directive is built:
  the character after the tilde is `5`, `@`, … and is an unknown directive.
- `~d` writes through `number-to-string`. From 1e21 a number is written as
  JavaScript writes it: `(* 1.0 10000000000000000000000)` gives `1e+22`,
  without a decimal point. A number that is not finite is not fixed by this
  row: `Infinity` equals its floor and goes through `number-to-string`
  (`(string-to-number "Infinity")` gives `Infinity`); no expression tried
  makes `NaN` (`(string-to-number "NaN")` is an error). `-0.0` gives `0`.
  (`measure-16.log`, `measure-17.log`.)
- The helper `format--decimal` has the two cases of `~d`; the helper
  `format--aesthetic` has the three of `~a`, and recurses into a list.
- The loop reads the control string by `string-char-at` from 0 to `length`.
  `length` counts the units of a string and `string-char-at` its
  characters: after the last character of a string that has one outside the
  BMP, the loop reads the empty string one time more and writes nothing.
- No cost is promised. Each turn of the loop reads the whole control string
  by `length` and by `string-char-at` (which makes an array of the string),
  and copies the text made so far by `string-append`: the cost grows with
  the square of the length of the control string. Measured
  (`measure-15.log`): 1,000 characters take about 40 ms, 3,000 about 180 ms,
  10,000 between 0.9 and 1.4 s. The primitive at the root is
  `string-char-at`; what `format` does with it stays in T-Lisp.
- The nesting of a list has a limit, and the limit is the stack of the run.
  Under `~a`, whose recursion is in T-Lisp, one measure wrote a list nested
  2,000 deep and stopped on `Maximum call stack size exceeded` at 5,000
  (`measure-19.log`); in another process of the same code the 5,000 was
  written. No row pins it: a row that pinned the stack of a run failed once
  in its own process and passed twice alone. Under `~s` the recursion is in
  TypeScript. The row reads 1,000 deep under both.

### 3.3 The primitive

`(prin1-to-string object)` gives a string: the text that `print` writes for
the object, with six characters of a string escaped, in the object and in
each element of a list. A backslash, a double quote, a newline, a tab, a
return and the escape character are written as `\\`, `\"`, `\n`, `\t`, `\r`
and `\e`. Any other character of a string is written as it is. A list is
written element by element the same way. Any other value is written as
`print` writes it: the walk goes into a list and stops at any other
composite value, so a string inside a hashmap
keeps its quotes (`(hashmap "k" "a\"b")` gives `{"k" "a"b"}`). The six are
the six of the reader of T-Lisp (`tokenizer.ts`); **they are not the list of
Common Lisp**: a proposal, section 5, item 10.

It is a primitive because T-Lisp cannot write it: no name gives the text of
a hashmap or of a function to T-Lisp. The primitive is one function of
TypeScript; `format` and its two helpers are T-Lisp.

`print` does not change. The docstring of the primitive does not say that
the reader reads the text back: the reader of `main` does not read `\\` back
(section 2).

### 3.4 The errors

Each is an error of the evaluation (an `Either.left`), not a thrown
exception. Each message but the last is given to `error` with one argument,
and `error` writes the text of its argument between quotes. The arity error
comes from the function and has no quotes.

| The call | The message of the `Either.left` |
|---|---|
| `(format nil 1 2)` | `"format requires a control string"` |
| `(format 1 "~a" 1)`, `(format "out" "~a" 1)`, `(format 0 "~a" 1)` | `"format: the destination is neither nil, the empty list nor t"` |
| `(format nil "~a")` | `"format: no argument for ~a"` |
| `(format nil "~x" 1)`, `(format nil "~5d" 1)`, `(format nil "~@a" 1)` | `"format: unknown directive ~x"` (the letter in lower case: `~X` gives `~x` too) |
| `(format nil "a~")`, `(format nil "~")` | `"format: the control string ends with ~"` |
| `(format)`, `(format nil)`, `(format 1)` | the arity error of the lambda: `lambda expects at least 2 arguments, got 0` for the first,
`lambda expects at least 2 arguments, got 1` for the other two |

### 3.5 `error` does not change

`error` keeps `%s`, `%d` and `%%` in the standalone and in the editor. Its
string is not a control string of `format`: `(format nil "%s-%d" "a" 2)`
gives `%s-%d` and `(error "x~a")` signals a message with `~a` in it. A
script uses `%` with `error` and `~` with `format`. The two functions never
meet: the editor has no `format` that reads a tilde, and the standalone has
one only.

### 3.6 Where the code is

Two texts of T-Lisp, each a string of TypeScript (as the modules of
`src/tlisp/stdlib-assets.ts` are), so that the binary needs no asset. The
row changes seven files of `src`: the two new ones below,
`src/tlisp/profiles/standalone.ts` (the two loads),
`src/tlisp/sys-ops.ts` (`defineDocumentedBuiltin` is exported, and nothing
else changes there), `src/editor/editor.ts` (the load) and
`src/tlisp/evaluator.ts` (3.7) and `src/tlisp/core/trt/cli.tlisp` (one
comment: 3.7).

1. `src/tlisp/profiles/standalone-format.ts`: `format` and its helpers
   `format--aesthetic` (`~a`) and `format--decimal` (`~d`).
   `registerStandaloneFormat` defines the primitive and evaluates the text,
   both in the environment of the BUILTINS; `registerStandaloneProfile`
   (`src/tlisp/profiles/standalone.ts`) calls it. The standalone only: the
   editor never loads it, because the `format` of the editor is a builtin
   bound in that same environment and the `defun` would replace it.
2. `src/tlisp/library.ts`: the LIBRARY file. It holds a comment and no form
   at this row. `loadEmbeddedTlisp(interpreter, name, source)` evaluates a
   text in the environment of the BUILTINS; `loadTlispLibrary(interpreter)`
   calls it with the file. The editor calls that where it makes its
   interpreter (`src/editor/editor.ts`, after `new TLispInterpreterImpl()`)
   and the standalone calls it in `registerStandaloneProfile`. A name
   defined there is seen by a module and by the global scope (L1-ORDER.md,
   correction 17). A script is evaluated in the global scope, and reaches
   the text of `format` as it reaches this library:
   `registerStandaloneFormat` (`src/tlisp/profiles/standalone-format.ts`)
   gives that text to `loadEmbeddedTlisp` too (S-14). In the standalone
   `registerStandaloneFormat` runs before `loadTlispLibrary`, so a
   top-level form of the library can call `format` (S-16d sees the order
   of the two calls; what a spy does not see is the call of
   `loadEmbeddedTlisp` inside `library.ts`). Two limits of a top-level form
   of the library, by reading: in the editor the library is loaded before
   any name of the editor API is bound, and in the standalone the module
   loader is set after both loads, so such a form can call neither an
   editor name nor `require-module`. The REPL
   (`src/tlisp/repl.ts`) makes its interpreter by
   `createStandaloneInterpreter`: `format` is bound there too (by reading;
   no row: on a pipe the REPL does not end, section 6). Both texts are
   evaluated in the scope current where the interpreter is made (`execute`
   is given no scope): nothing at this row, since the library holds no
   form.
   If the text does not evaluate, the load
   throws an error that names the text and the message, as the loading of
   TRT does.

Both loads give `execute` the revision of an embedded text: a function
defined in it has its definition at `<embedded:name>`
(`definitionLocation.source.identity.location`), and the error thrown when
the text does not evaluate begins with the name of the text
(`measure-13.log`). The editor's `format` is bound in that same environment
(section 2), which is why the first text is never loaded there.

The names are `format`, `format--aesthetic`, `format--decimal` and
`prin1-to-string`, all bound in the environment of the builtins of the
standalone. The editor profile gets none of them: the table of L1-ORDER.md
gives row 2 no test that sees its names, and a function put into the editor
breaks S-3 of #429.

### 3.7 `&rest` in the parameters of a function

In `(defun name (a &rest more) …)` and in `(lambda (a &rest more) …)`, `more`
is bound to the list of the arguments that follow `a`, `()` when there is
none. Before this row `&rest` and `more` were two parameters, both required.

- `&rest` comes once, after the required and the optional parameters, and
  its parameter is the last one.
- The arity error without `&rest` is the one of `main` (`lambda expects 2-2
  arguments, got 1`); with `&rest` it is `lambda expects at least 2
  arguments, got 1`.
- The three errors of a parameter list that is not right:
  `lambda &rest must be followed by the name of its parameter` (nothing
  follows `&rest`, a number follows it, or `&optional` or `optional`),
  `lambda &rest parameter must be the last`,
  `lambda has one &rest parameter`.
- Both paths of the evaluator bind it: the synchronous and the asynchronous
  one. `&body` is not a keyword: `(defun k (a &body b) …)` has three
  parameters, `&body` one of them. A tail call through a function with
  `&rest` does not grow the stack, and `&rest` goes with a docstring and
  with `(interactive)`.
- `&rest` stays in the parameters of the function. In the standalone
  `(doc 'r)` gives `r (a &rest more)`. In the editor the two readers of a
  signature, `describe-function-info` and `describe-function-data`, join
  the parameters as written and give the same line. Only `&optional` and
  `optional` are refused after `&rest`: any other symbol is a name, `&key`
  among them (`(&rest &key x)` stops on "must be the last").
- The comment of `trt-run` (`src/tlisp/core/trt/cli.tlisp`) gave the
  absence of `&rest` in a `defun` as the reason of the macro; the row cuts
  that clause and keeps the macro.

The change is in `src/tlisp/evaluator.ts` (`parseLambdaParameters`, the two
binding loops and the arity check), which both profiles share: the editor
has it too. The `defun` of the tree written with `&rest`, `fikra-backend-call`
(`src/tlisp/core/fikra/adapter.tlisp`), changes with it: its `args` is now
the list its body reads (`(car args)`). Nothing in the tree calls it; it is
exported, so a configuration can. A `defun` of a user's configuration written
with `&rest` changes the same way: before, three parameters were required and
`&rest` was bound to the second argument; with fewer it was an arity error.
On `main` no document of the tree said whether `&rest` works in a `defun`
(`docs/learnings.md` says it of `&optional`); the manual says it from this
row on, with the mark of the proposal. **This is a proposal**: section 5,
item 9.

## 4. Completion Criteria

Each criterion is one row or more of `test/unit/format-434.test.ts` or
`test/unit/tlisp-library-434.test.ts`, unless it says otherwise. S-3, S-4,
S-7, S-9, S-10, S-12, S-15, S-16 and S-21 build items of section 5 (10; 10;
2 and 3; 1; 4; 5 and 10; 5; 8; 9): each of those points is a proposal,
marked here once. Item 7 (`apropos` lists the helpers) has no row: it is in
the live proof. The row of S-18 reads two documents and no code, and "S-11
in the editor", S-15 and S-21d pin what must not change: the four are green
on the code of `main` too (the red log says 4 pass).

- **S-1 The name.** In the standalone `(format nil "abc")` gives the string
  `abc` and `(format nil "")` gives `""`. `(format)`, `(format nil)` and
  `(format 1)` give the arity error of the lambda (`lambda expects at least
  2 arguments, got 0` and `… got 1`).
- **S-2 `~a`.** `(format nil "~a" "a\"b")` gives `a"b`.
  `(format nil "~a" (list 1 "a" (list 2)))` gives `(1 a (2))`.
  `(format nil "~a" '())` gives `()`, `nil` gives `nil`, `t` gives `t`,
  `'sym` gives `sym`. `(format nil "~a" 1.5)` gives `1.5`. A hashmap gives the
  text of `print` (`{"k" 1}`). An anonymous function gives `#<function>`.
  The row reads the same two values through `print`, on the standard output
  it keeps.
- **S-3 `~s`.** `(format nil "~s" x)` is `(prin1-to-string x)` for every x of
  S-2, and the row gives the text of each: `"a\"b"`, `(1 "a\"b")`, `()`,
  `nil`, `t`, `sym`, `1.5`, `{"k" 1}`, `#<function>`. Of the six characters backslash, quote, newline, tab, return and
  escape it gives `"\\\"\n\t\r\e"`, a text of 14 characters. The string `a`,
  a quote, `b`, a newline, `c` gives the text of 9 characters `"a\"b\nc"`,
  which is also its literal in T-Lisp. `(format nil "~s" (list 1 "a\"b"))`
  gives `(1 "a\"b")`. The walk goes into a list and stops at a hashmap:
  `(format nil "~s" (hashmap
  "k" "a\"b"))` gives `{"k" "a"b"}`.
  `(format nil "~X" 1)` gives the error of `~x`: the letter of the message is in
  lower case. The six characters are made in the row by
  `string-append` from a variable that holds a backslash, because the reader
  of `main` does not read `\\` back (section 2).
- **S-4 `~d`.** `42` gives `42`, `-7` gives `-7`, `0` gives `0`, `3.0` gives
  `3`, `3.7` gives `3.7`, `-3.7` gives `-3.7`, `"a"` gives `a`, `nil` gives
  `nil`, `(list 1 2)` gives `(1 2)`. `9007199254740992` is written as it
  is, and `(* 1.0 10000000000000000000000)` gives `1e+22` (3.2).
  `(string-to-number "Infinity")` gives `Infinity` and `-0.0` gives `0`.
- **S-5 `~%` and `~~`.** `(format nil "a~%b")` gives a newline between `a`
  and `b`; `(format nil "~%")` gives a string of one character;
  `(format nil "~~x~~" 1)` gives `~x~`; `(format nil "~%~~%~a" 7)` gives a
  newline, a tilde, `%`, a newline and `7`.
- **S-6 The case.** `(format nil "~A ~S ~D" "a" "b" 3)` gives `a "b" 3`.
- **S-7 The errors.** Each line of the table of 3.4 gives an error with that
  message, one row a call. `(format)` and `(format nil)` are in the row of
  S-1, and `(format 1)` in the row of S-7, where it comes before the two
  checks.
- **S-8 The arguments left over.** `(format nil "~a" 1 2 3)` gives `1`,
  `(format nil "abc" 1)` gives `abc` and `(format nil "~~" 1)` gives `~`.
- **S-9 The destination `t`.** In process `(format t "~a: ~d~%" "x" 3)` gives
  `nil` and writes `x: 3` and a newline. The entry point
  `tlisp -e '(format t "~a: ~d~%" "x" 3)'` writes `x: 3`, a newline, then
  `nil` and a newline; its exit code is 0 and its error output is empty.
- **S-10 `()` as the destination.** `(format '() "~a" 1)` gives `1` and
  writes nothing.
- **S-11 `error`.** In the standalone `(error "%s-%d" "a" 2)` signals `a-2`,
  `(error "%s%%" 100)` signals `100%`, and `(error "x~a")` signals a message
  that holds `x~a`. `(format nil "%s-%d" "a" 2)` gives `%s-%d` and
  `(format nil "100%%" 100)` gives `100%%`; `(error "a" 2)` signals the
  message `"a" 2` and `(error "100%%")`, with one argument, signals
  `"100%%"`. In the editor the five calls of `error` give the same.
- **S-12 The primitive.** The standalone has `prin1-to-string`.
  `(prin1-to-string 42)` gives `42`; of the six characters of S-3 it gives
  the same text of 14 characters; `(prin1-to-string (list "a" 2))` gives
  `("a" 2)`; `(prin1-to-string '())` gives `()`; `(prin1-to-string (hashmap
  "k" "a\"b"))` gives `{"k" "a"b"}`. `(print (hashmap "k" 1))` writes the
  same text as `(prin1-to-string (hashmap "k" 1))`. It takes one argument: none
  and two are errors. `(doc 'prin1-to-string)` gives `prin1-to-string` alone
  on its first line and a docstring that says "six characters of a string
  escaped, in the object and in each element of a list", "a backslash as
  two" and "The format of the standalone writes ~s with it".
- **S-13 The docstring of `format`.** `(doc 'format)` gives `format
  (destination control-string &rest args)` on its first line and a text that
  names the five directives on the lines after; it says of `nil` (with the
  empty list) and of `t` what the function gives, and that the `format` of
  the editor reads `%s`, `%d` and `%%`; and the row reads its first clause,
  what `~a` writes. The docstrings of the two helpers are read too:
  `(doc 'format--aesthetic)` begins with `format--aesthetic (value)` and
  says "a string without its quotes" and "any other value as print writes
  it"; `(doc 'format--decimal)` begins with `format--decimal (value)` and
  says "a number that is an integer" and "any other value as ~a writes it".
- **S-14 The reach.** In the standalone a `defmodule` calls `format`, and so
  does a script run by the entry point (`tlisp script.tlisp hello` writes
  `hello "b" 3` and a newline). `format` and `prin1-to-string` are bound in
  the environment of the builtins (`interpreter.builtinsEnv.bindings`), not
  in the global one.
- **S-15 The `format` of the editor.** In an `Editor` (S-16c sees that it
  has loaded the library; this row would pass with none):
  `(format "%s-%d" "a" 2)` gives `"a-2"`,
  `(format "~~x~~" 1)` gives `"~~x~~"`, `(format "~a" 1)` gives `"~a"`,
  `(format "100%%")` gives `"100%"`; `(format "%s-%d" "a")` gives `"a-"`,
  `(format "%d" 2.7)` gives `"2"`, `(format "%d" 'x)` gives `"0"`; `(format)`
  gives the error `format requires at least 1 argument` and `(format 1)`
  the error `format first argument must be a string`. The editor answers
  `Undefined symbol: prin1-to-string`; `format--aesthetic` and
  `format--decimal` are in neither of its two environments; and its own
  `format` is bound in the environment of the builtins.
- **S-16 The library and its loading.** (a) Loaded into a
  `TLispInterpreterImpl`, the library binds no name in the environment of
  the builtins and none in the global one. (b) Its text is a comment:
  every line that is not blank begins with `;;`, and the word `defmodule`
  is not in it.
  (c) The editor loads it: an `Editor` made calls `loadTlispLibrary` once,
  with its own interpreter (a spy on the loader, which still calls the real
  one). (d) The standalone loads it: `createStandaloneInterpreter` calls the
  loader once, with its interpreter, and after `registerStandaloneFormat`
  ran (two spies: the order of their calls). (e) A text that does not evaluate
  throws an error that names the text and the message. (f) A text that
  evaluates defines in the environment of the builtins, not in the global
  one: its function and its macro are called from the top level and from a
  `defmodule`, and the function has its definition at
  `<embedded:zz-434-text>`. (c) and (d) say that each profile loads the
  text; (f) says what #435 to #438 can count on when they put their names
  in it.
- **S-17 The binary needs no asset.** The script `build:tlisp` of
  `package.json` names no `--asset`; no assertion of the row touches the
  binary, which the live proof of step g sees. The text of `format` is a string of
  TypeScript that holds the `defun` of `format` and no `defmodule`. The live
  proof on `./dist/tlisp` (step g) shows it.
- **S-18 The manual.** `docs/tmax/tlisp.texinfo` has
  `@deffn Function format destination control-string &rest args` and
  `@deffn Function prin1-to-string object`, each once, in the chapter
  "Standalone Runtime"; the section says that the destination `t`, the empty
  list, `&rest` and the name `prin1-to-string` are built and not decided,
  and in the same sentence that a missing argument and an unknown directive
  being errors, `~d` giving `3` for `3.0`, the six escapes of `~s` and the
  absence of `formatter` are built and not decided; and that a backslash
  written as two does not read back where a quote does; the entry of
  `lambda` says `&optional` and `&rest`, with the mark of the proposal beside
  `&rest` (a cross-reference to the section); the entry of `defun` opens as
  on `main` and ends with one line that sends to the entry of `lambda`
  ("Its parameters are those of the lambda form above"): four rows of other
  issues record that page and record it again, each line marked SPEC-434:
  S-2, S-3 and the real test of #428, and F1-10 of `help-page-faces.test.ts`
  (the title of the manual is on line 11 of that page now, not on line 9). The lines the two entries gain
  move the line numbers of the page of `helpgrep-run defun`, which the row
  of S-8 of #428 compares without its line numbers. `tlisp.info` has
  `-- Function: format destination control-string &rest args` and
  `-- Function: prin1-to-string object` between its node "Standalone
  Runtime" and its node "Module System". It is rebuilt with the makeinfo
  7.3 that made the file of `main`; its diff is wide because the tag table
  went from line numbers of one digit to two (`(line 71)`), and the tool
  pads and wraps every entry: outside the tag table the diff holds the
  entry of `lambda`, the line of `defun` and the new section only.
- **S-19 The text that is not ASCII.** `(format nil "~aé😀~a" 1 2)` gives
  `1é😀2`, `(format nil "~a😀" "a")` gives `a😀` and `(format nil "😀~a" 1)`
  gives `😀1`: past the last character the loop reads the empty string and
  writes nothing.
- **S-20 A long list.** `(format nil "~a" x)`, where x is the list of the
  numbers 0 to 4999, gives `(`, those numbers joined by one space, `)`:
  nothing recurses on the length of a list. So does `~s`. A list nested
  1,000 deep is written under `~s` and under `~a`.
- **S-21 `&rest`.** (a) A `defun` with `&rest`: the arguments left are a
  list, `()` when there is none; no argument is an error; `(doc 'r)` keeps
  `&rest` in the signature. (b) A `lambda` with `&rest`, by `funcall` and by
  `apply`; `&optional` before `&rest`, with a default and without one.
  (c) Each parameter list that is not right is an error with its message,
  `&optional` after `&rest` among them; and `(&rest &key x)` stops on "must
  be the last": `&key` is the name of a parameter.
  (d) Without `&rest` the arity error is the one of `main`, on both paths of
  the evaluator. (e) The asynchronous path binds `&rest` like the
  synchronous one: a lambda and a `defun` called in the position of the
  operator on `executeAsync`, with arguments, and each with one missing.
  (`funcall` is a builtin: it calls the synchronous value of the
  function, and reaches only that path.) (f) The editor shares the
  evaluator: a `defun` with `&rest` there takes its arguments, and the two
  readers of a signature of the editor (`describe-function-info`,
  `describe-function-data`) give `ed434 (a &rest more)`; the row reads
  the text of the `defun` of the tree, and (g) calls it. (g) The doors of
  `&rest`: a tail call through a function with `&rest`, three times and
  100,000 times; `format` by `funcall` and by `apply`; a `defun` with
  `&rest`, a docstring and `(interactive)` called and read by `doc`; `&body`
  is the name of a parameter; and the `defun` of the tree
  (`fikra-backend-call`), evaluated as its file writes it beside a stand-in
  for each function it names: `"start-turn"` hands `"hello"` to
  `fikra-backend-start-turn` and `"abort"` calls `fikra-backend-abort`.

## 5. Open (proposals; nothing here is decided)

1. **The destination `t`.** It is built: `(format t …)` writes to the
  standard output and gives `nil`, as CLHS 22.3 says. The body of the issue
  asks that it be a proposal if it is built.
2. **A missing argument is an error.** CLHS 22.3.10.2 leaves it undefined.
  The `format` of the editor gives an empty string for an argument that is
  missing; here the script stops (`decisions.md`, point 1).
3. **An unknown directive, a parameter, a modifier and a tilde at the end
  are errors.** The five directives of the issue are built and nothing else
  (`decisions.md`, point 2). The directives with parameters (`~5d`), the
  modifiers (`~@d`, `~:a`) and the other directives of CL (`~c`, `~f`, `~&`,
  `~[`, `~{`, …) are not built.
4. **`()` as the destination gives a string.** In CL `()` reads as `nil`;
  in T-Lisp `()` is true and is not `nil` (L1-ORDER.md, correction 6). The
  row takes `null`, which holds for both (`decisions.md`, point 3). Whether
  `()` and `nil` are one is the question of the cons cells, which the user
  has not decided.
5. **The name of the primitive, `prin1-to-string`.** It is the name of CL.
  Its text is the text of `print` with the strings escaped: `print` itself
  escapes nothing and does not change. Does the editor profile get the name?
  This row adds no name to the editor.
6. **`~s` and `print` differ on a string.** `~s` writes `"a\"b"`, which the
  reader reads back; `print` writes `"a"b"`, which it does not. Nothing is
  built here: `print` escapes nothing on `main` today and is not changed.
  (A backslash written as two does not read back as one: section 6.)
7. **The helpers `format--aesthetic` and `format--decimal`** are names of
  the standalone that CL does not have. They are internal (a double dash);
  `apropos` lists them.
8. **What goes into the library file.** The file and its loading in each
  profile are what section 1 says the row needs, and are built. The file is
  empty at this row; what goes into it is written in the issues #435 to
  #438, not here, and is not decided by this spec.
9. **`&rest` works in `defun` and `lambda`, in both profiles.** The row
  builds it because `format` needs the signature of CL and no other form of
  the function is possible (`decisions.md`, point 11). It is a change to the
  evaluator, which the editor shares, and the user did not ask for it. It
  changes the `defun` of the tree `fikra-backend-call`, from a function of
  three required parameters into the function its body was written for, and
  every `defun` of a user's configuration that is written with `&rest`.
10. **`~s` and `~d` differ from CL at two points, and no `formatter`.**
  `~d` gives `3` for `3.0` (3.2, S-4), where CL writes `3.0` in `~a` (CLHS
  22.3.2.2): T-Lisp has one kind of number, and a number that equals its
  floor is written without a point. `~s` and `prin1-to-string` write a
  newline, a tab, a return and the escape character after a backslash (3.3):
  the six escapes of the reader of T-Lisp, where CL writes those four as
  they are. A control string that is a function (the `formatter` of CL) is
  not accepted (3.1).

## 6. Seen on the way (not filed, not changed)

- **The reader unescapes a string twice** (section 2). The 70 lines of
  `.tlisp` under `src/` that write `\\` read as the character after the
  backslash: `src/tlisp/core/commands/markdown/formatting.tlisp:61` is
  `(string-match "\\s" …)`, two backslashes, and the pattern matches the
  letter `s`, not a space (`measure-13.log`: the line as it is in the file,
  and `(string-match-spans "\\s" "a b")` gives no span). A fix changes what
  those 70 lines mean, in the editor: it is not a change for this row. Row 8
  (#440) touches the reader. A proposal for the lead: an issue of its own.
- `~d` of a number from 1e21 is written with an exponent (`1e+22`): the way
  of `number-to-string` and of JavaScript. The reader reads no exponent
  today (row 8).
- `(car nil)` is an error (`car requires a list argument`), as correction 10
  of L1-ORDER.md says, and `(car '())` gives `nil`: the two are not one
  value.
- `(error "100%%")`, with one argument, signals `"100%%"`: `error` replaces
  its directives only when a second argument follows. Not changed.
- `error` writes its message between quotes when it has one argument that is
  a string. The messages of 3.4 are seen that way.
- `if` takes one form after its condition and one else, and a clause of
  `cond` has exactly two elements: neither holds two forms (`progn` does).
- The `chat` branch of `fikra-backend-call` (`(cdr (car (last messages)))`)
  stops on `cdr requires a list argument` when it is called with a list of
  two messages (`measure-17.log`): its body reads `last` as CL's. Before
  this row the function could not be called with two arguments at all. Not
  changed.
- The cost of the loop of `format` grows with the square of the length of
  the control string (3.2). Not changed.
- On `main` the REPL on a pipe reads the first line only (#433 saw it).
