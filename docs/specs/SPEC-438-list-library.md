# SPEC-438: the list library in T-Lisp: `assoc`, `memq`, `remove`, `position`, `count` and `copy-list`

**Status:** Proposed (L1, row 6 of 8; issue #438)
**Date:** 2026-12-11
**Branch:** `l1-438`, from `main` `db47b631`; rebased onto `main`
`113fd2fb` after the 9 of round 2, before the landing (#448 landed between)

The measures, the decisions and the logs this spec names (`GRADE/438/…`,
`L1-ORDER.md`) are records of the worktree and are not committed: every fact
this spec states is written here.

## 1. Goal

A program of either profile looks a key up in an association list, asks
whether a value is in a list, leaves values out of a list, finds the place of
a value, counts values and copies a list, with the names Common Lisp and
Emacs Lisp give to these six operations.

- **The six are functions written in T-Lisp**, in the library file of #434
  (`src/tlisp/library.ts`), each one `defun` with a docstring. The work is
  done by the primitives that exist on main: `member`, `filter`, `append`,
  `nth`, `car`, `equal`, `length`, `listp`, `null`, `atom`, `not`, `<`, `+`
  and `error`, and by `while` and `cond`.
- **No line of TypeScript is written for the six**: the library is a text of
  T-Lisp inside one string of TypeScript. The evaluator, `stdlib.ts` and
  `types.ts` do not change. No data model changes: a list stays an array
  (`L1-ORDER.md`).
- **`member` is not of this row.** It exists in both profiles on main, with
  57 calls of it under `src/tlisp/core` (`rg '\(member\b'` on `main`; the
  issue counted 55), and it gives what it gives.

What the row changes beside the six names:

- **The manual** has a section, The List Library, with six entries
  (`docs/tmax/tlisp.texinfo`), and `tlisp.info` is rebuilt.
- **The records of two tests are maintained**: the names the library binds
  (S-16a of `tlisp-library-434`), and the list of the callables of the
  editor, which has six names more (S-3 and S-4 of
  `command-docstrings-429`).

## 2. What is on main today (`db47b631`)

Measured on 2026-12-11. `measure-1-sbcl.log` and `measure-2-sbcl.log` are
Common Lisp (sbcl 2.5.2);
`facts.log`, `names.log` and `edit-names.log` are the code of `main`;
`proto-run.log` and `cost-3.log` are the six functions as a text read at the
top level of a script, before they were put in the library. `cost-1.log` and
`cost-2.log` stopped on a fault of the script of the measure; `cost-3.log`
is the measure. `hiding.log`, `hiding2.log`, `paths.log`,
`functions-equal.log`, `functions-equal2.log`, `member-eq.log` and
`member-eq2.log` are the code of the row, whose `eq`, `equal`, `member` and
primitives are those of `main` (`member-eq.log` read the symbols `'sort` and
`'stable-sort`, `member-eq2.log` the functions).
`measure-3-sbcl.log` is Common Lisp (sbcl 2.5.2) on functions; `round1-findings.log`
is the code of the row after round 1.

**The names**

- In the bare interpreter and in the standalone none of the six names is
  bound (`names.log`): `assoc`, `memq`, `remove`, `position`, `count` and
  `copy-list` are bound nowhere. In the editor they are bound nowhere
  either, in the environment of the builtins and in the global one
  (`edit-names.log`). A call is `Undefined symbol: assoc` (`facts.log`).
- `member` is bound in both profiles, and is a callable of the editor (the
  record of `main`, `test/fixtures/help-429/callables-of-main.json`).
- The library holds fifteen names: `macroexpand-1`, `macroexpand`, `gensym`,
  `reduce` and the eleven macros of #437 (`src/tlisp/library.ts` on `main`).
- The editor has 1586 callables and 252 commands (1588 after #448 landed;
  the titles of S-3 and S-4
  of `test/unit/command-docstrings-429.test.ts` on `main`).
- No file under `src` defines one of the six names: no `defun`, `defmacro`
  or `defvar` of a `.tlisp` file, no builtin of TypeScript (`rg` on
  `main`). `count` and `position` are often the names of parameters and of
  bindings of `let` in the code of the editor (for example `(let ((count
  (buffer-line-count)))` in `src/tlisp/core/commands/grep.tlisp`). No file
  under `src` calls one of the six as a function. The full suite and the
  sweep at the end of the row are the check that none of these scopes
  changed what runs (criterion 16).

**`eq` as the dialect reads it** (`facts.log`, `src/tlisp/evaluator.ts`)

- Two values of one type are `eq` when they hold the same value, for `nil`,
  a number, a string, a boolean and a symbol: `(eq 1 1.0)`, `(eq "a" "a")`,
  `(eq 'a 'a)` and `(eq nil nil)` give `t`.
- Any other value is `eq` to itself only: `(eq (list) (list))` gives `nil`,
  and `(eq f f)` for a function gives `t`.
- `nil` is not `eq` to the empty list: `(eq nil '())` gives `nil`.

**`equal` as the dialect reads it** (`facts.log`, `functions-equal.log`,
`functions-equal2.log`)

- **`equal` compares the texts it writes for two values.** It writes a list
  as the texts of its elements between parentheses, each element as its
  type, a colon and its value, and two values are equal when their texts
  are alike (`src/tlisp/evaluator.ts`). So two lists that hold equal values
  at every depth are equal (`(equal '(1 (2 3)) '(1 (2 3)))` gives `t`), 1
  is equal to 1.0, 0 is equal to -0 (`(equal 1 -0)` gives `nil`), and a
  string or a symbol is equal to the one written the same.
- **Two lists of different values can be equal.** A string of one list can
  read as two elements of the other: `(equal (list "a string:b") (list "a"
  "b"))` gives `t`, `(equal (list "a ()") (list "a" (list)))` gives `t`,
  and `(remove (list "a" "b") (list (list "a string:b")))` gives `()`
  (`round1-findings.log`). Two lists of different lengths are equal when
  their texts are alike, and not otherwise.
- **Any two functions written in T-Lisp are equal, whatever their text.**
  `(equal (lambda (x) x) (lambda (a b) (+ a b)))` gives `t`, and so does
  `(equal f g)` for two `defun` of different bodies. Two functions of
  TypeScript are equal when their implementation is the same: `(equal car
  cdr)` gives `nil` and `(equal car car)` gives `t` (`functions-equal.log`);
  **`sort` and `stable-sort`, two names over one implementation
  (`src/tlisp/stdlib.ts`), are two values that are equal**: `(equal sort
  stable-sort)` gives `t` (`member-eq2.log`). A function of T-Lisp is not
  equal to one of TypeScript. Two hashmaps are equal when they hold the
  same entries in the same order: two empty ones are, `(hashmap "a" 1)` and
  `(hashmap "a" 1)` are, and `(hashmap "a" 1)` and `(hashmap "b" 2)` are
  not (`functions-equal2.log`, `member-eq.log`).
- **`eq` tells `sort` and `stable-sort` apart**: they are two values, and
  `(eq sort stable-sort)` gives `nil` (`member-eq2.log`).
- `nil` is not equal to the empty list, a string is not equal to a symbol
  of the same name, and 1 is not equal to `"1"`.
- `equal` takes exactly two arguments: `(equal 1)` is `equal requires
  exactly 2 arguments`.

**`member`** (`facts.log`)

- `(member 2 '(1 2 3))` gives `(2 3)`: a NEW list with the elements from the
  first that is the item to the last. It is not the tail of the list itself
  (`(eq (member 1 l) l)` gives `nil`) and its elements are those of the list
  (`(eq (car (member 1 l)) (car l))` gives `t`).
- It compares as `eq` does for a number (`(member 2.0 '(1 2))` gives
  `(2)`), a string, a symbol, `nil` and `t`, by their value, and for a list
  and a hashmap, by the very value: `(member '(1) '((1) (2)))`,
  `(member (list) '((x) ()))` and `(member (hashmap) (list (hashmap)))`
  give `nil`. Two functions of T-Lisp are told apart too.
- **It does not compare as `eq` does for two functions of TypeScript that
  share one implementation.** `member` compares the implementation the
  interpreter holds (`element.value === item.value`,
  `src/tlisp/evaluator.ts`), and `eq` the value object: `(member sort
  (list stable-sort))` gives `(stable-sort)`, where `(eq sort stable-sort)`
  gives `nil` (`member-eq2.log`). Two functions of TypeScript of two
  implementations are told apart (`(member car (list cdr))` gives `nil`).
  (`member-eq.log` measured the SYMBOLS `'sort` and `'stable-sort`, which
  are told apart by their names: it says nothing of the functions.)
- Its errors: `member second argument must be a list` for `nil`, a number
  and a string as the list; `member requires exactly 2 arguments: item,
  list` for one or three arguments.

**The primitives the six are written over** (`facts.log`)

- `(filter predicate list)` calls the predicate once with each element of
  the list, in its order, and gives a NEW list with the elements for which
  it answers true; the elements are those of the list. It does not stop at
  the first answer. The first error of the predicate ends it. A list that is
  not a list, or another number of arguments than two, is `filter requires a
  predicate and list`; a predicate that is not callable is `Value is not
  callable`.
- `(append lists...)` gives a new list with the elements of its arguments in
  their order, the elements being those of the arguments. Every argument
  must be a list: `(append '(1 2) nil)` is `append requires list arguments`.
  `(append list '())` gives a copy of `list`: another value, with the same
  elements.
- `(nth i list)` gives the element at the place `i`, the element itself, and
  `nil` for a place outside the list. `(cdr list)` gives a new list with
  all the elements after the first: a walk by `cdr` copies the rest of the
  list at each turn (3.10).
- `(cons x list)` gives a new list with all the elements, so its cost grows
  with the length of the list: 8000 conses take 0.24 s (`cost-3.log`,
  `remove` written with `cons` and `reverse`); the issue measured 0.27 s.
- `(car nil)`, `(cdr nil)` and `(length nil)` are errors (`car requires a
  list argument`, `cdr requires a list argument`, `length requires string or
  list argument`). `(car (list))` gives `nil` and `(listp nil)` gives `nil`.
- `cadr`, `consp`, `eql` and `first` are bound nowhere.

**Two rules of the dialect that meet the six** (`proto-run.log`)

- A variable hides the function of the same name where it is bound:
  `(let ((list '(1 2))) (list))` is `Cannot call non-function: list`, and
  `(let ((count 3)) (count 2 '(1 2 2)))` is `Cannot call non-function:
  number`.
- A function written in T-Lisp calls the names of its body in its own
  environment, not in that of the caller: `(flet ((equal (a b) t)) (assoc 9
  '((1 a))))` gives `nil`. (The expansions of macros are met in the
  environment of the call, SPEC-437, 3.13.)

**What Common Lisp does** (sbcl 2.5.2: `measure-1-sbcl.log`,
`measure-2-sbcl.log`)

- `memq` is not a function of Common Lisp: `The function MEMQ is
  undefined`. `member` is: `(member 2 '(1 2 3))` gives `(2 3)`.
- `member`, `assoc`, `remove`, `position` and `count` compare with `eql`
  there. `(eql 1 1.0)`, `(eql "a" "a")` and `(eql '(1) '(1))` give `nil`.
  So `(member '(1) '((1)))`, `(assoc "b" '(("a" 1) ("b" 2)))`,
  `(assoc 2.0 '((1 a) (2 b)))` and `(position '(1) '((1)))` give `nil`
  there, `(remove "a" '("a" "b"))` gives the list back, `("a" "b")`, and
  `(count '(1) '((1)))` gives `0`. With `:test #'equal`, `(member '(1)
  '((1)))` gives `((1))`. Two functions are equal there only when they are
  the same one: `(equal #'car #'cdr)` and `(equal (lambda (x) x) (lambda
  (x) x))` give `NIL` (`measure-3-sbcl.log`).
- `(assoc 2 '((1 a) (2 b) (2 c)))` gives the first, `(2 B)`, and
  `(assoc 9 alist)` gives `NIL`. `(assoc 1 '(a (1 b)))` signals `The value
  A is not of type LIST`, and `(assoc '(1) '(((1)) x))` signals the same
  error (`measure-2-sbcl.log`). `(assoc nil '(nil (nil 1)))` gives `(NIL
  1)`: the element that is nil is passed over there, and the entry is the
  second.
- `(remove 2 '(1 2 3 2))` gives `(1 3)` and leaves its list unchanged;
  `(remove 2 '(1 2 3 2) :count 1)` gives `(1 3 2)`.
- `(position 2 '(1 2 3))` gives 1 and `(position 2 '(2 1))` gives 0;
  `(position 2 '(1 2 3 2))` gives 1.
- `(count 2 '(1 2 3 2))` gives 2 and `(count nil '(nil 1 nil))` gives 2.
- `copy-list` gives a list that is not `eq` to the old one, whose `car` is
  `eq` to the `car` of the old one and whose `cdr` is not.
- `nil` is the empty list there: `(member 1 nil)` gives `NIL`
  (`measure-2-sbcl.log`), `(assoc 1 nil)` gives `NIL`,
  `(remove 2 nil)` gives `NIL`, `(position 2 nil)` gives `NIL`,
  `(count 2 nil)` gives `0` and `(copy-list nil)` gives `NIL`, which is
  `eq` to `nil`.
- Another number of arguments than the function takes is an error:
  `(assoc 2)` signals `invalid number of arguments: 1`.

## 3. The rule

### 3.1 The names and where each lives

| Name | Kind | Signature | Written in | The standalone | The editor |
|---|---|---|---|---|---|
| `assoc` | function | `(assoc key alist)` | T-Lisp, the library file | yes | yes |
| `memq` | function | `(memq x list)` | T-Lisp, the library file | yes | yes |
| `remove` | function | `(remove x list)` | T-Lisp, the library file | yes | yes |
| `position` | function | `(position x list)` | T-Lisp, the library file | yes | yes |
| `count` | function | `(count x list)` | T-Lisp, the library file | yes | yes |
| `copy-list` | function | `(copy-list list)` | T-Lisp, the library file | yes | yes |

- The six were free in both profiles, so they go into the library, which
  each profile evaluates in the environment of the BUILTINS when its
  interpreter is made (correction 11 and 17 of `L1-ORDER.md`). A module, the
  global scope and a script reach them without `require-module`.
- The library has twenty-one top-level forms: the fifteen of #435, #436 and
  #437, then the six `defun` of this row, between two marks. No name is
  added in the global environment (S-16a of `tlisp-library-434`, S-18).
- None of the six is a special form. `fboundp` and `boundp` answer `t` for
  each (S-14).
- An Editor makes its own interpreter in its constructor and loads the
  library into it (`src/editor/editor.ts`), so every Editor has the six
  (S-17).
- The six are callables of the editor: the list has 1594 names, the 1588 of
  `main` after #448 landed and these six, and still 252 commands. None is a macro value, so
  the editor holds no macro value more than on `main`.
- The text is the same for a binary built without an asset: `build:tlisp`
  names none (S-18), and the live proof runs on `./dist/tlisp` (4).

### 3.2 `eq` and `equal` as the six read them

- **`eq`** (for `memq`): `nil`, a number, a string, a boolean and a symbol
  are the same value when they are of one type and hold what the other
  holds: 1 and 1.0 are one number. Every other value is the same as itself
  only: a list, a function or a hashmap is found by the very value, and
  `(eq sort stable-sort)` gives `nil` (2, S-13).
- **`equal`** (for `assoc`, `remove`, `position` and `count`) compares the
  texts it writes: two lists that hold equal values at every depth are
  equal, 1 is equal to 1.0, a string or a symbol is equal to the one
  written the same, `nil` is not equal to the empty list, and a string is
  not equal to a symbol (2, S-13). `equal` compares no list with a value of
  another type.
- **The four inherit the two limits of `equal` on `main`** (2, Open 9; S-13):
  - **A list of different values is found.** A string of one list reads as
    two elements of the other: `(remove (list "a" "b") (list (list "a
    string:b")))` gives `()`.
  - **Every function of T-Lisp is found.** Any two functions written in
    T-Lisp are equal, whatever their text: `(remove (lambda (x) x) (list
    (lambda () 'keep) 'a))` gives `(a)`.
- The docstring of each of the four names its comparison; the sentences on
  `equal`, on functions and on hashmaps are the same in the four (S-16).

### 3.3 `memq`

- `(memq x list)` gives a new list with the elements of LIST from the first
  that is X to the last, or `nil` when there is none.
- X is compared as the builtin `member` compares it, and not always as
  `eq` does: a number, a string, a boolean, a symbol and `nil` by their
  value; a list, a hashmap and a function of T-Lisp only by the very value;
  and a function of TypeScript by its implementation (2, Open 3). So a
  list is found only by the very list, a string or a number by its value,
  and `sort` is found in a list that holds `stable-sort`, where `(eq sort
  stable-sort)` gives `nil` (`member-eq2.log`; S-13). The issue says that
  `memq` compares with `eq`, "which is the comparison of the `member` of
  today": that holds for every row but this one.
- **`memq` is `member` under another name.** Its body is the one call
  `(member x list)`, and it is the builtin `member` that is called, whatever
  a program defines under that name in the global scope or in a module
  (`round1-findings.log`; S-15): called with two arguments, `memq` gives
  what `member` gives, and an error about the list is the error of `member`,
  which names `member` (S-4). With another number of arguments than two, `memq` makes
  the arity error of a function of T-Lisp (`lambda expects 2-2 arguments,
  got 1`) and `member` its own (`member requires exactly 2 arguments:
  item, list`). `member` itself is not changed.

### 3.4 `assoc`

- `(assoc key alist)` gives the first element of ALIST whose first element
  is equal to KEY, or `nil` when there is none.
- An entry is an element of ALIST that is a list; its first element is its
  key. There is no pair in the dialect (a list is an array), so the entry
  is given whole, with all it holds, and it is the element itself, not a
  copy: `(eq (assoc 2 (list entry)) entry)` gives `t` (S-1).
- KEY is compared with `equal` (3.2).
- The elements after the entry are not read: `(assoc 1 '((1 b) a))` gives
  `(1 b)` (S-1).
- An element of ALIST that is empty, `nil` or the empty list, is passed
  over: it holds no key. `(assoc nil '(nil (nil 1)))` gives `(nil 1)`, as
  it does on sbcl (2).
- An element that is not a list, and is not empty, makes the error `assoc
  requires each element of the list to be a list`. The list is read up to
  that element, and no further.
- KEY is evaluated once.

### 3.5 `remove`

- `(remove x list)` gives a new list with the elements of LIST that are not
  equal to X, in their order. Every element equal to X is left out: the
  first and the last alike.
- X is compared with `equal` (3.2).
- The list is not changed, and the new list is another list even when no
  element is left out. Each element of the new list is the element of LIST
  itself: a list among them is not copied (S-5).
- The work is one call of `filter` with a lambda that answers `(not (equal
  element x))`.

### 3.6 `position`

- `(position x list)` gives the place of the first element of LIST that is
  equal to X, counting from 0, or `nil` when there is none. The first
  element is at place 0, which is not `nil`.
- X is compared with `equal` (3.2). The issue names the comparison of
  `assoc` and `remove`; this one is chosen by the row (Open 6).

### 3.7 `count`

- `(count x list)` gives the number of the elements of LIST that are equal
  to X: 0 when there is none.
- X is compared with `equal` (3.2), chosen by the row as for `position`
  (Open 6).
- `count` and `remove` agree: the length of LIST is the sum of what `count`
  counts and the length of what `remove` gives (S-9).

### 3.8 `copy-list`

- `(copy-list list)` gives a new list with the elements of LIST in their
  order.
- The copy is not the list (`(eq l (copy-list l))` gives `nil`), and each
  element of the copy is the element of LIST itself: a list among them is
  the same value in both, not a copy (S-11). This is what `copy-list` does
  in Common Lisp too: there the `car` of the copy is `eq` to the `car` of
  the list (2).
- **The primitive that copies the list is `append`**: the body is
  `(append list '())`, one call that gives a new list with the same
  elements. Its second argument is the empty list, written `'()`;
  `(append list nil)` is an error on `main` and in this row. `(filter
  'identity list)` gives a new list too, but without the elements that are
  `nil` (`(filter 'identity '(1 nil 2))` gives `(1 2)`, `facts.log`): it
  is not a copy.
- The copy of the empty list is a new empty list.

### 3.9 The errors

| Call | Error |
|---|---|
| `(assoc k nil)`, `(assoc k 5)`, `(assoc k "abc")` | `"assoc requires a key and a list"` |
| `(assoc k '(a))` | `"assoc requires each element of the list to be a list"` |
| `(memq x nil)`, `(memq x 5)` | `member second argument must be a list` |
| `(remove x nil)`, `(remove x 5)` | `"remove requires an item and a list"` |
| `(position x nil)`, `(position x 5)` | `"position requires an item and a list"` |
| `(count x nil)`, `(count x 5)` | `"count requires an item and a list"` |
| `(copy-list nil)`, `(copy-list 5)`, `(copy-list "abc")` | `"copy-list requires a list"` |
| `(assoc k)`, `(memq x)`, `(remove x)`, `(position x)`, `(count x)` | `lambda expects 2-2 arguments, got 1` |
| `(assoc k l 2)` and the four others with a third argument | `lambda expects 2-2 arguments, got 3` |
| `(copy-list)`, `(copy-list l l)` | `lambda expects 1-1 arguments, got 0`, `lambda expects 1-1 arguments, got 2` |

The calls are schematic: a name a call reads must be bound (`(assoc k nil)`
with `k` bound).

- **`nil` is not a list for the six.** Each of the five that reads its list
  itself refuses it before any element is read; `memq` refuses it as
  `member` does.
- A message written between quotes in this table comes from the builtin
  `error` with a string, which keeps the quotes of the string: it is the
  form of the message of `reduce` and of `gensym` on `main`. The errors of
  `memq` name `member` (3.3). The arity errors are those of a function
  written in T-Lisp.
- The errors are of the kinds `RuntimeError` and `TypeError` of the
  evaluator; a handler of `condition-case` catches each as `error`
  (`facts.log`, `error`).

### 3.10 The cost

A step is one call of a primitive; a turn is one pass through the body of a
`while`. The calls were counted by a wrapper around each builtin on a list
of 1000 elements, and the times are the median of five calls
(`cost-4.log`, on the code of the row: the six as the library holds them;
`cost-3.log` is the same measure on the prototype, with the same counts;
S-21 reads the counts on the code of the row).

| Function | Steps for a list of n elements | Calls counted for n = 1000 |
|---|---|---|
| `memq` | one call of `member` | `member` 1 |
| `copy-list` | one call of `append` | `append` 1 |
| `remove` | one call of `filter`; the comparison once for each element | `filter` 1, `equal` 1000 |
| `count` | one call of `filter`; the comparison once for each element; one call of `length` | `filter` 1, `equal` 1000 |
| `assoc` | at most n turns; each reads one element with `nth`, and compares it once when the element is not empty (an element that is empty is passed over without a comparison) | `nth` 1000, `equal` 1000 |
| `position` | at most n turns; each reads one element with `nth` and compares it once | `nth` 1000, `equal` 1000 |

| One call, found at the last element | 8000 elements | 64000 elements |
|---|---|---|
| `memq` | 0 ms | 0 ms |
| `assoc`, the row | 57 ms | 313 ms |
| `assoc` written as a walk by `cdr` | 107 ms | 3652 ms |
| `remove`, nothing left out | 19 ms | 75 ms |
| `remove` written with `cons` and `reverse` | 181 ms | not measured |
| `position`, the row | 24 ms | 177 ms |
| `position` written as a walk by `cdr` | 108 ms | 3639 ms |
| `count`, none found | 7 ms | 50 ms |
| `copy-list` | 0 ms | 1 ms |

- Each of the six reads the list once: its cost grows as the length of the
  list. None builds a list by `cons`, whose cost grows as the square of the
  length (on 8000 elements, `remove` written with `cons` and `reverse` takes
  181 ms where `remove` takes 19).
- `assoc` and `position` read with `nth`, which copies nothing. A walk by
  `cdr` copies the rest of the list at each turn: for `assoc` twelve times
  slower on 64000 elements (3652 against 313 ms), for `position` twenty
  (3639 against 177 ms).
- `remove` and `count` let `filter` build the list in one pass. The
  comparison is a lambda of T-Lisp, called once for each element: on 64000
  elements that is 75 ms for `remove`, where `filter` with `identity` takes
  7 ms.
- The row does not change the cost of `member`.

### 3.11 The records of the tests that are maintained

- `test/unit/tlisp-library-434.test.ts` (S-16a): the names of the
  twenty-one top-level forms of the library, in the order of the text, and
  the head of each of the eighteen after the three of #435 and #436: one
  `defun`, eleven `defmacro`, six `defun`.
- `test/unit/command-docstrings-429.test.ts` (S-3, S-4): 1594 callables,
  the 1588 of `main` after #448 landed and the six.
- `test/unit/macro-page-428.test.ts` (S-4) does not change: the row adds no
  macro. `test/unit/special-forms-428.test.ts` (S-8) does not change: no
  docstring of the six holds the word `form` (S-16, S-17).
- The test of the docstrings of #430 (`test/unit/docstrings-430.test.ts`)
  is not on `main` at this row; each of the six has a docstring, for the row
  that lands it.

### 3.12 The manual

- `docs/tmax/tlisp.texinfo` has the section The List Library, after List
  Operations and before String Operations: an example for each of the six,
  six entries (`@deffn Function`), and four paragraphs: on the errors,
  the texts of the messages, the number of arguments, the primitives the
  six call and `equal`; on what Common Lisp does; on the
  cost; and on what is built and not decided. The section holds no line
  with the word `defun`,
  and the manual keeps its nine lines with it: the page of `helpgrep-run
  defun` is a recorded page (S-19).
- `docs/tmax/tlisp.info` is rebuilt with `makeinfo --no-split` from the
  folder `docs/tmax`. The lines that change are the new section, the rows
  of the concept index (seven new, and the others moved), the numbers of
  the lines in the headers of the nodes and in the menus, and the positions
  of the tag table.

### 3.13 For L2

Facts of the dialect that this row meets and does not change
(`proto-run.log`, `hiding.log`, `hiding2.log`):

- **A variable hides a function of the same name where it is bound.** A
  `let`, a parameter, a `defvar` of the global scope or a `defvar` of a
  module named `count`, `position`, `remove`, `assoc`, `memq` or
  `copy-list` hides the function in its scope: `(let ((count 3)) (count 2
  '(1 2 2)))` is `Cannot call non-function: number` (S-15); the message
  names the type of the value (`hiding2.log`). `count` and `position` are
  names that code gives to variables; a counter is bound under another
  name where the function is called. The rule is that of the dialect for
  every function (`(let ((list '(1 2))) (list))` gives the same error on
  `main`).
- **A function of the library calls the names of its body in its own
  environment.** The six call `member`, `filter`, `append`, `nth`, `car`,
  `equal`, `length`, `listp`, `null`, `atom`, `not`, `<`, `+` and `error` by
  name; a binding of the caller under one of these names is not met (S-15),
  where an expansion of a macro meets it (SPEC-437, 3.13). A `defun` of the
  global scope under one of these names does not replace the builtin that
  the library functions see: for each of the fourteen names, a direct call
  answers the new definition and the library function its own answer (S-15).
  The builtin `error` is not met either: under a function bound to that
  name, each of the five that reads its list makes the message of the
  builtin (S-15). Each docstring of the six says it, and the manual says it.
- **A definition nearer than the library hides a function of the library**
  (`hiding.log`): a `defun` of the global scope or of a module under the
  same name (`(defun remove (x l) 'mine)` makes `(remove 1 '(1 2))` give
  `mine` there), a `defvar` of the global scope or of a module under it, a
  `let` or a parameter under it. A module that defines nothing under the
  name sees the function of the library.
- **`filter` reads the whole list.** `remove` and `count` compare X with
  every element, and an error of `equal` on any element ends them.
- **`equal` reads every function of T-Lisp as one value.** Any two
  functions written in T-Lisp are equal, whatever their text (2): `assoc`
  with a function as its key gives the first entry whose key is a function
  of T-Lisp, and `remove` with a function as X leaves out every function of
  T-Lisp in the list.

## 4. Completion Criteria

Each criterion names the test that checks it, in
`test/unit/list-library-438.test.ts` unless another file is named.

1. **`assoc`** gives the first entry whose key is equal to KEY, as it is,
   or `nil`; the elements after the entry are not read; an empty element is
   passed over; and makes the errors of 3.4 and 3.9 (S-1, S-2).
2. **`memq`** gives what `member` gives for two arguments: the new list
   from the first element that is X, or `nil`; compares as `member`
   compares, which is as `eq` does but for two functions of TypeScript
   that share one implementation (3.3); and
   makes the error of `member` for a list that is not a list, and the
   arity error of a function of T-Lisp for another number of arguments
   (S-3, S-4).
3. **`remove`** leaves out every element equal to X, gives a new list whose
   elements are those of LIST, and makes the errors of 3.9 (S-5, S-6).
4. **`position`** gives the place of the first element equal to X, from 0,
   or `nil`, and makes the errors of 3.9 (S-7, S-8).
5. **`count`** gives the number of the elements equal to X, 0 for none, and
   makes the errors of 3.9 (S-9, S-10).
6. **`copy-list`** gives a new list with the same elements, and makes the
   errors of 3.9 (S-11, S-12).
7. **`eq` and `equal` are read as 3.2 states**, on main and on the row,
   and what `member` and `memq` answer for two functions that share one
   implementation (S-13).
8. **At least three tests for each function**: found, not found, and a
   list of lists are rows of the five that search (S-1, S-3, S-5, S-7,
   S-9); `copy-list` searches nothing, and its rows are a list, a list
   among the elements and the empty list (S-11).
9. **The six exist in both profiles.** In the standalone: S-1 to S-16,
   S-18 and S-21. In the editor: a module of the editor calls the six
   unqualified and the data of the page of each holds its docstring (S-17).
   A module FILE, loaded by `require-module`, calls the six unqualified in
   the standalone and in the editor (S-20).
10. **Written in T-Lisp over the primitives of main.** The only file of src
    the change touches is `src/tlisp/library.ts`, which holds a string: the
    grading prompt has the grader read it from git (`git diff --stat
    <merge-base>...HEAD -- src`, where the merge base is the commit of
    `main` the branch left: `db47b631` before the rebase, `113fd2fb`
    after it; a diff from `db47b631` after the rebase holds the commits
    of `main` too); S-18 reads that the text defines each of the six
    once and that `build:tlisp` names no asset.
11. **A test calls each of the six from a module, unqualified, and from a
    script of the standalone without `require-module`.** `IN_A_MODULE` is
    one function of a module that uses the six; it runs in the standalone
    (S-14, S-16) and in an Editor (S-17). Two scripts of the standalone
    call the six without `require-module` for them: the one of the test of
    the entry point (S-14), and the one of the live proof, which also
    requires the module of its folder. Each of the six is called by its
    name through `funcall` and through `apply`, and `copy-list` through
    `mapcar` (S-22).
12. **Each has a docstring.** The six function values hold one (S-16); the
    sentences named for each are in it, and it holds none of six words of
    recorded pages (S-16, S-17). That each sentence is true to the code is
    the work of the reader before round 1 (`read-1`), not of a test.
13. **The cost is as 3.10 states**: on a list of 1000 elements `memq` calls
    `member` once, `copy-list` calls `append` once, `remove` and `count`
    call `filter` once and `cons` never, and `assoc` and `position` call
    `nth` 1000 times and `cdr` never (S-21).
14. **The asynchronous path of the evaluator answers as the synchronous
    path**, for a value and for an error (S-16).
15. **The live proof, recorded** (`GRADE/438/evidence/`, written again by
    the chain of the end: `live-before-final-1.log`, `live-after-final-1.log`):
    twenty-six commands on the binary of `main` `db47b631` (built from a clean
    export)
    and on the binary of the row. On `main` every command that calls one of
    the six is an error, and `(doc 'assoc)` answers `No documentation for
    assoc`; on the row the script, which requires no module
    for the six (only the module of its folder, which calls them too),
    prints `((b 2) (b c) (a c) 2 2 ((a 1) (b 2) (c 3)) 2 4)`.
16. **The records of the tests are maintained** (3.11), and the files that
    read what the change touches pass, but the two inventory guards that
    fail on `main` (`GRADE/438/touched-*.summary`;
    `chore44-baseline-inventory` fails its two, which the full-suite log of
    SPEC-437 holds too). Before the landing the chain of the end runs the
    full unit suite and the sweep once on the final code
    (`GRADE/438/full-suite.log`, `GRADE/438/sweep.log`): a failure that is
    not in the known set of `main` stops the landing. The rebase onto
    `113fd2fb` met one conflict, in `command-docstrings-429` (main added the
    two names of #448 and the count became 1588): the side of main was kept
    and the six names of this row added (`GRADE/438/tools/resolve-429.ts`).
    The chain of the end ran on `297f8dd0` (`GRADE/438/chain-final-1.launcher.log`):
    the touched files are 47 and 46 pass (`touched-final-1.summary`); the full
    unit suite gives 8043 pass and 17 fail (Ran 8061 tests across 429 files.,
    `full-suite.log`): 16 are the failures of the record of SPEC-437
    (`GRADE/437/full-suite.log`), and one is a test of the real path in
    `special-forms-428-real` that reached its time limit of 70 s under the load
    of the suite and passes alone on the same code in 9 s (`solo-real-1.log`);
    the sweep gives 60 passed, 2 failed (`sweep.log`): the two are
    `eval-27-eval-last-sexp-buffer.yaml` and `eval-47-tabs-viewport-misc.yaml`,
    the two of the record of SPEC-437. The titles of the failures are in
    `GRADE/438/final-failures-titles.txt`.
17. **The manual has the six entries and `tlisp.info` has them** (S-19).
18. **Typecheck, the four projects, passes** (`GRADE/438/typecheck-final-1.log`,
    on the code the chain ran on).
19. **Red before green**: the first red run, on the library of `main`
    before the text was put in it, gave 3 pass and 24 fail (`red-2.log`,
    `red-2.xml`; 27 tests, before three tests were added). The three that
    pass read the dialect of `main`, not the work of the row: the test of
    S-13 on `eq`, the test of S-13 on the arity of `eq` and `equal`, and the
    test of S-15 on a variable that hides a function (`red-passed-1.log`).
    (The test of S-13 on the values of `equal` failed in that run on a
    parenthesis missing in one of its rows: `GRADE/438/known.md`.) The red
    run of the end, on the final file of 34 tests and the code of `main`
    after the rebase, gives 5 pass and 29 fail (`red-final-1.log`,
    `red-final-1.xml`). The five that pass read what is not the work of the row:
    the three tests of S-13 on `eq`, on the values of `equal` and on the arity
    of the two; the test of S-15 on a variable that hides a function; and S-19,
    which reads the manual and `tlisp.info`, that the red run leaves in place
    (`red-passed-2.log`).

## 5. Open (for the user; no decision of the user is here)

The user decided the goal, the place of the code and the first step
(`L1-ORDER.md`). Nothing below is a decision of the user. The issue #438 and
its comment "Scope and rules" state the first group and ask that it be
written under Open for the user; the row chose the second group, a point no
document decides (`L1-ORDER.md`, correction 18; `GRADE/438/decisions.md`).

### 5.1 Stated by the issue, built as stated, for the user to decide

1. **The six names go into the editor too**, as the names of #435 to #437
   did, because they were free in both profiles and the library is loaded
   by both.

2. **`assoc` and `remove` compare with `equal`**, as the issue states.
   Common Lisp compares with `eql`: there a string made at run time and a
   list are never equal to the item, and 2.0 is not 2.

3. **`memq` is a name of Emacs Lisp, not of Common Lisp**, and it is
   `member` under another name. Common Lisp compares `member` with `eql`;
   the `member` of T-Lisp compares as `eq` reads it, but for two functions
   of TypeScript that share one implementation (2), and it is not changed:
   to change it is to change a name the editor has (57 calls today). So
   `memq` does not compare with `eq` on that one point: whether `member`
   should is for the user.

### 5.2 Chosen by the row, for the user to decide

4. **`nil` is refused as the list by each of the six**, with an error that
   names the function (`memq`: the error of `member`). The user has not
   decided whether `nil` becomes a list (`L1-ORDER.md`, correction 10, and
   Open 8 of SPEC-437); today it is not one, where Common Lisp takes it as
   the empty list (2). The test for `nil` can change with that decision, as
   the one of `push` can.

5. **An entry of an association list is the element itself**: a list whose
   first element is the key, given whole. The dialect has no pair. An
   element that is empty, `nil` or the empty list, is passed over; one that
   is not a list is an error, as Common Lisp signals a type error for an
   atom. For an element that is nil the two agree: `(assoc nil '(nil (nil
   1)))` gives `(nil 1)` on sbcl and here.

6. **`position` and `count` compare with `equal`.** The issue names the
   comparison of `assoc` and `remove` only; the row chose the same one for
   these two, so that the four read one rule. Common Lisp compares with
   `eql`.

7. **`copy-list` of the empty list gives a new empty list.** Common Lisp
   gives `nil` itself. The copy is made by `(append list '())`.

8. **The texts of the error messages are chosen by the row** (3.9):
   `<name> requires an item and a list`, `assoc requires a key and a list`,
   `copy-list requires a list`, and `assoc requires each element of the
   list to be a list`; `memq` keeps the errors of `member`. The six
   messages made by the row carry the quotes of the string given to
   `error`, as the messages of `reduce` and `gensym` do on `main` (Open 12
   of SPEC-437).

9. **The four that compare with `equal` inherit what `equal` answers on
   `main`: every function of T-Lisp as one value, and a list by its
   text.** `equal` on `main` compares
   the texts it writes for two values, and the row does not change it.
   So any two functions written in T-Lisp are equal, whatever their text
   (2): `(remove f list)` leaves out every function of T-Lisp in LIST, and
   `assoc`, `position` and `count` answer for any function of T-Lisp as
   they answer for the very one. And a string of one list that reads as two
   elements of another makes the two lists equal: `(remove (list "a" "b")
   (list (list "a string:b")))` gives `()`. Common Lisp answers `nil` for
   two functions that are not the same one (`measure-3-sbcl.log`; Open 2
   for the comparison with `equal`). Whether `equal` tells two functions
   of T-Lisp apart, and two lists of different values, is for the user.

## 6. Seen on the way (not filed, not changed)

- **`member` compares the implementation of a function and `eq` the value.**
  `sort` and `stable-sort` are two values over one implementation
  (`src/tlisp/stdlib.ts`): `(member sort (list stable-sort))` gives
  `(stable-sort)` and `(eq sort stable-sort)` gives `nil`
  (`member-eq2.log`). A property of `member` on `main`; `memq` inherits it
  (3.3, Open 3). The entry of `member` in the manual does not say it.
- **`equal` answers `t` for two functions of TypeScript that share one
  implementation**: `(equal sort stable-sort)` gives `t` (`member-eq2.log`).
- **`equal` answers `t` for any two functions written in T-Lisp**, whatever
  their text: `(equal (lambda (x) x) (lambda (a b) (+ a b)))` gives `t`
  (`functions-equal.log`). It is a property of `equal` on `main`, which the
  row does not change; the four that compare with `equal` inherit it (3.2,
  Open 9). It may be an issue of its own.
- **`equal` answers `t` for two lists of different values** when a string
  of one reads as two elements of the other: `(equal (list "a string:b")
  (list "a" "b"))` gives `t` (`round1-findings.log`). It compares the texts
  it writes for the values. A property of `equal` on `main` too (3.2,
  Open 9); it may be the same issue.
- The entry of `eq` in the manual says `Object identity comparison.`; the
  code reads a number, a string, a boolean and a symbol by their value (2).
  The entry of `member` beside the new section says `return tail from
  match`; the primitive gives a new list with the elements of the match to
  the last, which the new section says.
- `1e20` is not read as a number: `(equal 100000000000000000000 1e20)` is
  `Undefined symbol: e20` (`proto-run.log`). The reader takes no exponent;
  that is the row of #440.
- `cadr`, `consp`, `eql` and `first` are bound nowhere in the standalone
  (`facts.log`).
