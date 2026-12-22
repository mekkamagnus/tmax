# SPEC-440 — vectors in the standalone runtime, `file-exists-p`, and the reader: exponents and block comments (#440)

Status: landed, grade 9 (round 4, by codex); the branch `l1-440` rebased on main `db0b8056`; the chain `chain-final-2` on `dee80266` and the lighter set of the landing on the rebased head (L1, row 8 of 8; issue #440)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-440-vectors-reader.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

L1, row 8 of 8: a usable standalone T-Lisp. The branch `l1-440` begins from `main` `318d44d3`. The
measures this spec names (`GRADE/440/…`, `L1-ORDER.md`) are records of the worktree and are not
committed: every fact the spec states is written here.

## Goal

A script of the standalone runtime uses a vector, which is a list, asks whether a file is there
under the name the editor uses, writes a number with an exponent, and comments a block of its code.

- **`make-vector`, `aref` and `aset`** are bound in the standalone runtime profile. A vector is a
  list: no type is added, nothing changes in `src/tlisp/types.ts`. `(make-vector 3 0)` gives
  `(0 0 0)`; `aref` reads an element; `aset` changes the list in place and gives the value.
- **`file-exists-p`** is another name of `file-exists?` in the standalone runtime profile. The old
  name stays.
- **An exponent is part of a number.** `1e3`, `-1.5e3`, `2E-4` and `1e+21` read as one number.
- **A block comment `#| ... |#`** is a comment, nested as in Common Lisp.

The reader is one for both profiles (`src/tlisp/tokenizer.ts`): the two changes of the reader are in
the editor too. What follows them is changed with them: the REPL of the standalone and
`tlisp-form-complete-p` know a block comment, and a number with an exponent is coloured as one
number in the editor, where it is a word of its own. A `TLispInterpreterImpl` made alone binds
none of the four names, the standalone runtime profile binds them to its functions, and the
functions of the editor, which bind
the same four names, do not change.

The user decided the goal and the first step, and that L1 changes no data model (section "Decisions
of the user"). Nothing under Open is a decision of the user.

## Decisions of the user

- 2026-12-10: "L3: self-hosting" (the goal; a dialog of the lead).
- 2026-12-10: "I will mainly build in tmax, it would be good if the tlisp-runtime updated with the
  latest t-lisp implementation. That way I can experiment with programs outside of tmax" (where).
- 2026-12-10: "Start L1 now" (the first step).
- 2026-12-10, asked and NOT decided: real cons cells or lists that stay arrays. So L1 changes NO
  data model: a list stays an array, and a vector is a list here (`L1-ORDER.md`).
- 2026-12-12: "let's change all five. There shouldn't be overlap right? But we also need a way to
  measure if there is improvment after the changes" (the five changes of the grading loop).
- 2026-12-21: "Yes, after C-n and C-p (Recommended)": row 8 is worked on after #453 lands
  (a dialog of the lead, written in `L1-ORDER.md` on 2026-12-22).

## Criteria

The rows are those of `test/unit/vectors-reader-440.test.ts` unless another file is named.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The tokenizer reads `1e3`, `-1.5e3`, `2E-4`, `1e+21` as one token each, and the parser gives one number: 1000, -1500, 0.0002 and 1e21. | S-1, S-3 |
| C-2 | An exponent is `e` or `E`, an optional sign and one digit or more, read only after an integer or a fraction. What is not an exponent gives the tokens it gives on `main`: `1e` is `1` then `e`; `1e+` is `1` then `e+`; `1.e3` is `1.` then `e3`; `e3` and `x1e3` are symbols. | S-2, S-3, S-5 |
| C-3 | The parser reads a token as a number by `NUMBER_TOKEN`, the one rule: every token the tokenizer makes as a number, but for a dot with no digit after it (`1.`, a symbol before the row as after), is one `NUMBER_TOKEN` takes, and the parser gives that number back for it. | S-5 |
| C-4 | The span of a token with an exponent runs to the character after its last, and the token after it has its own line and column. | S-4 |
| C-5 | The printer and the reader: `(number-to-string 1e21)` gives `"1e+21"`, `(number-to-string 1e20)` gives `"100000000000000000000"`, `(number-to-string 1e-7)` gives `"1e-7"`, `(number-to-string 1e-6)` gives `"0.000001"`; and the reader reads back, as that number, the text the printer writes for each of a named list of finite numbers (a negative zero prints as `0` and reads back as `0`; an infinity is not read as a number: out of this piece). | S-6 |
| C-6 | The standalone evaluates a number with an exponent in process, in a script and with `-e`. | S-7; the live proof (`GRADE/440/evidence/`) |
| C-7 | A block comment is skipped wherever a token begins: alone, before a form, after it and between two arguments. | S-8 |
| C-8 | A block comment nests: a `#\|` inside it opens one more and the next `\|#` closes only it. | S-9 |
| C-9 | Nothing inside a block comment is read: a `;`, a double quote, a string that does not end and parentheses are cells of the comment. | S-10 |
| C-10 | After a block comment the line and the column of each token are its own, and a form after a comment of several lines keeps its whole place; the same holds after a string with a new line written after a backslash (an escaped character is counted as any character of the string is: before the row the line of what followed such a string was wrong). | S-11 |
| C-11 | A block comment that is not closed is the error `Unterminated block comment starting at line L, column C` (L and C counted from 1, those of its `#\|`), of code TL0002, whose span runs from the `#\|` to the end of the text; a form, `read-from-string` and the entry point give the same message, and the entry point exits 1. | S-12, S-14 |
| C-12 | `#\|` opens a comment only where a token begins: `#` alone and `#foo` are the symbols they were on `main`, and in `a#\|b\|#` the `#` is a character of the symbol `a#`. | S-13 |
| C-13 | The REPL of the standalone reads a form whose block comment holds an open parenthesis, one whose block comment spans two lines, and a number with an exponent: `formBalance` counts no parenthesis inside a block comment and gives at least one while one is open; where the text before a `#\|` does not read it gives zero at once, whatever is open, so that the REPL gives the text to the evaluation and the error is reported. | S-15, S-16 |
| C-14 | The editor reads with the same reader: both paths of its evaluation read an exponent and a nested block comment; `tlisp-form-complete-p` gives `nil` for a text whose block comment, or whose string, is not closed and for a closed block comment that stands alone, and `t` for a whole form followed by a closed block comment; the top-level form after a block comment is found with its own place. | S-17 |
| C-15 | The colour of a number with an exponent: the syntax engine gives `1e3`, `1.5e3`, `2E-4`, `1e+21` and `2.5E+3` one token of the type number, each a word of its own (`1e3x`, a number and a symbol to the reader, has none); a number without an exponent and a dot with no digit are coloured as before the row; the word boundaries of the rule are those it had before the row (after a blank a minus sign is not part of the token: `- 1e3` colours `1e3`). | S-18 |
| C-16 | `(make-vector N VAL)` gives a new list of N elements with VAL in each: the same value every time, a new list at each call, N rounded down, and the empty list for N of zero or less. The errors, in the order the code meets them: another number of arguments is `make-vector requires exactly 2 arguments`; an N that is not a number is `make-vector n must be a number`; an N that is not finite (NaN, an infinity) is `make-vector n must be a finite number`; a count too large for an array is the error of the engine, `Array length must be a positive integer of safe magnitude.` | S-19 |
| C-17 | `(aref ARRAY N)` gives the element of a list at N, and one unit of UTF-16 of a string at N; N is rounded down; an index that is negative or past the end is `aref index N out of range`. The errors, in the order the code meets them: `aref requires exactly 2 arguments`; `aref index must be a number` (an N that is not a number) or `aref index must be a finite number` (NaN, an infinity); `aref first argument must be a list or string`; an index out of range. | S-20 |
| C-18 | `(aset ARRAY N VAL)` puts VAL in the list at N, changes it in place and gives VAL; an index that is negative or past the end is `aset index N out of range`. The errors, in the order the code meets them: `aset requires exactly 3 arguments`; `aset index must be a number` (an N that is not a number) or `aset index must be a finite number` (NaN, an infinity); `aset first argument must be a list`; an index out of range. A refused call changes nothing. | S-21 |
| C-19 | `file-exists-p` gives `t` for a file, a folder and a link to a file, and the Boolean false (which prints as `nil`) for a path that is not there and for a link that leads nowhere. The errors, in the order the code meets them: `file-exists-p requires exactly 1 argument`; `file-exists-p filesystem access is disabled`; `file-exists-p requires a string argument`. `file-exists?` gives the same answers and its messages are those of `main`. | S-22 |
| C-20 | A `TLispInterpreterImpl` made alone binds none of the four names; the standalone runtime profile binds them to its functions; the API of the editor binds the same names to its own functions, which keep their answers, among them `aref` giving `nil` out of range. No type is added: `src/tlisp/types.ts` is not changed. | S-23; `git diff 318d44d3..HEAD -- src/tlisp/types.ts` is empty |
| C-21 | Each of the four names has a docstring that `doc` gives after its parameters, true to the code; the function value carries the docstring and the parameters; `apropos` names them; the old name `file-exists?` has none and says so. | S-24 |
| C-22 | The manual: each name has ONE entry that says what the standalone runtime profile does with it; the chapter Lexical Structure says the exponent and the block comment; the built `tlisp.info` holds each of the sentences the row names (that `tlisp.info` is the build of the committed source is checked at the chain of the end). | S-25; `test/unit/tlisp-reference-469.test.ts`, its rows changed by name |
| C-23 | No token of the tree is read in another way: the search of the issue finds none in the code of a file of T-Lisp, and the tokenizer of `main` and the tokenizer of the row give the same tokens for the 183 files of T-Lisp of the tree and the 12 texts of T-Lisp between backticks that the tool finds in the sources of TypeScript (seven of them do not read for either reader). `(record)` | `GRADE/440/search-tokens-1.log`, `GRADE/440/compare-readers.log`; the record, "Measured before round 1" |
| C-24 | THE LIVE PROOF on the binary of the worktree beside the binary of `main`, in a private TMPDIR and HOME: the same script on the two. `(record)` | `GRADE/440/evidence/` |
| C-25 | The chain of the end: the attack once, the unit suite once and the sweep once under the lock, the suite compared by name with the baseline of `main`; the four typechecks. `(record)` | the record, "Evidence" |

## The census of each class

Every member by a search of the code: `GRADE/440/census.md` (not committed). The classes, their
counts and the searches:

| Class | Count | Where the list comes from |
|---|---|---|
| A. Where a number token is made or read through the reader | 7 | `rg -n 'parseFloat\(\|NUMBER_TOKEN\|isNumber\(' src/tlisp src/editor/api src/cli`; the callers of the tokenizer |
| B. Other scanners of the structure of a text of T-Lisp (two of them through the reader) | 6 | `rg -n -l 'formBalance\|isFormComplete\|balancedParens\|countParens\|parenDepth\|sexpComplete' src bin scripts`; `rg -n 'tlisp-form-complete-p\|buffer-top-level-form-at-point' src --glob '*.tlisp'` |
| C. Readers of an error of the reader | 3 | `rg -n -e 'TL0002' -e 'TL0001' -e 'Unterminated' -e 'endOfInput' src bin scripts` |
| D. Readers of a number written in a text, not through the reader, and its printers | 5 | `rg -n '"string-to-number"\|"scan-number-on-line"\|"json-read-from-string"' src` |
| E. Tokens of the tree that the row reads in another way | 0 | `GRADE/440/tools/search-tokens.ts` and `GRADE/440/tools/compare-readers.ts` |
| F. The doors where a name of the standalone is bound, and who reads that list | 7 | `rg -l 'make-vector\|\baref\b\|\baset\b\|file-exists-p' test tmax-use .chore44-baseline`; `rg -n '\b167\b' test scripts bin` |
| G. Sentences that promise | 4 | the docstrings, `documentation.ts`, `tlisp.texinfo` and its `.info` |
| H. The colour of a number in the editor | 2 | `rg -l -e 'languages/lisp' -e 'lispRules' test` |

What became of the members the issue did not name (each is in the census with its lines):

- **`formBalance`** (`src/tlisp/repl.ts`), by which the REPL of the standalone knows that a form is
  whole: it knew a string and a `;` comment, not a block comment. A parenthesis inside a block
  comment made it wait for a `)` that would never come. It reads a block comment now (C-13).
- **`tlisp-form-complete-p`** (`src/editor/api/eval-ops.ts`) tells an unfinished text from a wrong
  one by the character at the span of the error of the reader. A block comment that is not closed
  is now one of the texts that wait (C-14); its entry in the manual and its description in the table
  of the documentation say so.
- **The rule of a number of the syntax engine** (`src/syntax/languages/lisp.ts`): before the row
  `(* 2E-4 x)` coloured `-4` as a number and `(+ 1e+21 1)` coloured `21`; the reader reading one
  number, such a number is coloured as one, where it is a word of its own (C-15). This change is not
  named by the issue: it is under Open (Q-7).

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. Each is BUILT as its recommended option says.

- **Q-1 (asks)** The `aref` of the standalone for an index that is negative or past the end. (a) an
  error, `aref index N out of range`, as Common Lisp does (sbcl 2.5.2: rows 10, 11 and 19 of
  `GRADE/440/probes/sbcl-1.log`); (b) `nil`, as the `aref` of the editor does. Recommended: (a).
  State: open.
- **Q-2 (asks)** Does the `aref` of the standalone take a string? (a) yes: a string gives a string of
  one UTF-16 code unit, as the `aref` of the editor does; (b) no: a list only (a string would then
  be an error of another message, not built). The issue writes `(aref v i)` for a vector alone.
  Recommended: (a). State: open.
- **Q-3** `make-vector` is not a name of Common Lisp (`make-array` is; its initial element is the
  keyword `:initial-element`, and `(fboundp 'make-vector)` gives `nil` on sbcl). The standalone
  takes the initial element as its second argument, as the issue writes and as the editor does.
  Recommended: leave (the name of the editor, one form in the two profiles). State: open.
- **Q-4** `file-exists-p` is the name the editor binds. The Common Lisp of this machine has none
  (sbcl 2.5.2: `(fboundp 'file-exists-p)` gives `NIL` and the call is an undefined function, row 1 and
  row 5 of `GRADE/440/probes/sbcl-4.log`; `probe-file` is its name, rows 3 and 4). That it is a name
  of Emacs Lisp is a knowledge of the tab, not a measure of this row. The issue asks for the name
  beside `file-exists?`. Recommended: leave. State: open.
- **Q-5** An exponent is read only after a digit, so that every token of the tree keeps its reading:
  `1e` is the number `1` and then the symbol `e`, and `1.e3` is the symbol `1.` and then the symbol
  `e3`. Common Lisp reads `1e` as the symbol `1E` and `1.e3` as the number 1000.0 (rows 29 and 31 of
  `GRADE/440/probes/sbcl-3.log`). Recommended: leave; the tokens of Common Lisp are a point of L2.
  State: open.
- **Q-6** The four names of the standalone take exactly two, two, three and one arguments. The three
  names of vectors of the editor do not read what stands after their last argument; its `file-exists-p`
  takes exactly one, as the standalone's. Recommended: leave (the rule of the primitives of the
  standalone). State: open.
- **Q-7** A number with an exponent has one token of the type number in the editor, where the number
  is a word of its own (one rule of `src/syntax/languages/lisp.ts`): the issue does not name it. The
  rule keeps the word boundaries it had: `1e3x` (the number `1e3` and the symbol `x` to the reader)
  has no number colour, and a minus sign after a blank is not part of the coloured token, as before
  the row. Recommended: leave. State: open.
- **Q-8** The REPL of the standalone reads on while a block comment is open. A string that is not
  closed is not counted: inside a form whose parentheses are open it waits with the form, and alone
  it is given to the evaluation at once and fails there, as on `main`. Recommended: leave.
  State: open.
- **Q-9** `1e3` is the number 1000: T-Lisp has one kind of number. Common Lisp gives the float
  1000.0. Nothing to change: the data model is not decided (the user, 2026-12-10). Recommended:
  leave. State: open.
- **Q-10** The order in which two errors are met, where both could be: in `aref` and `aset` the index
  is read before the array, in the standalone as in the editor (`(aref 5 "x")` is the error of the
  index in both); of `file-exists-p` in the standalone, a disabled file system is refused before the
  type of the argument. Recommended: leave. State: open.
- **Q-11** A finite count and a finite index are rounded down (`(make-vector 2.9 0)` has two elements,
  `(aref '(1 2) 1.9)` gives `2`) and a negative count gives the empty list, in the standalone as in
  the editor. Common Lisp errors for a size that is not an integer (`GRADE/440/probes/sbcl-3.log`, row
  40), for an index that is not an integer (`probes/sbcl-1.log`, row 18, and `probes/sbcl-3.log`, row
  32) and for a negative index (`probes/sbcl-1.log`, row 11). Recommended: leave. State: open.
- **Q-12** A number that is not finite is refused by the three names of the standalone (`make-vector n
  must be a finite number`, `aref index must be a finite number`, `aset index must be a finite
  number`): NaN gave no value and an index NaN wrote out of the list before the row was corrected
  (`probes/non-finite-before.log`). Recommended: leave. State: open.
- **Q-13** `#|` opens a block comment only where a token begins: after the characters of a symbol the
  `#` is a character of the symbol (`a#|b|#` is the symbol `a#`, then an error). The REPL of the
  standalone opens one by the same rule, and where the text before a `#|` does not read it gives the
  text to the evaluation at once instead of waiting for the comment. Recommended: leave. State: open.
- **Q-14** A block comment that is not closed is the error `Unterminated block comment starting at line
  L, column C` (the line and the column counted from 1), of the code TL0002, whose span runs from the
  `#|` to the end of the text; `tlisp-form-complete-p` and the REPL of the standalone wait for it, as
  for a parenthesis not closed. Recommended: leave. State: open.
- **Q-15** The errors of the four names of the standalone are of the kinds `RuntimeError` (a count of
  arguments, an index out of range) and `TypeError` (an argument of another kind); the same errors of
  the editor are of other kinds (`FormatError`, `TypeError`, `RangeError` of its validation).
  Recommended: leave (the kinds of `io-ops.ts`). State: open.

## Out of this piece

What was found and belongs to another issue. Each line names where it was measured or read.

- The syntax engine closes a block comment at its FIRST `|#`: in `#| outer #| inner |# still |# x`
  the text after the inner `|#` is coloured as code, where the reader reads a comment to the second
  `|#` (`after-1.log`). A regular expression cannot nest (SPEC-415). The reader and the colour part
  in three ways (read in `src/syntax/languages/lisp.ts`, lines 29 to 46): a nested comment; a `#|`
  that opens after code on its line and closes on a later line (the colour rules open none there);
  and a `#|` after characters of a symbol (the colour sees a comment, the reader an error).
- `buffer-sexp-before-point` (`src/editor/api/eval-ops.ts`) counts parentheses on the line before
  the point and reads no string and no comment (read in its code, not measured): a parenthesis inside
  a block comment on that line misleads it, as one inside a string or a `;` comment did before the row.
- `scan-number-on-line` (C-a and C-x) reads a run of digits alone: on `1e3` it takes the `1`, or the
  `3`, so C-a makes `2e3` or `1e4`; on `-1.5e3` it takes `-1`, `5` or `3`
  (`probes/scan-1.log`, measured in an editor on the code of the row).
- A number too large for the double reads as an infinity: `(* 1.0 1e400)` is Infinity, `(* -1.0 1e400)` is
  -Infinity; the printer writes `Infinity` and `-Infinity`, and the reader reads each back as a symbol
  (`after-2b.log` for the first; the second is read in the code). The manual says it in its chapter
  Lexical Structure.
- The same reader is in the editor, where a number that is not finite is now reachable and the
  functions are not changed by this row (`probes/editor-nan-1.log` and `probes/editor-mv-before.log`, the
  API of an editor made in process; what the code says is named as read):
  - `aref` with an index NaN on a list gives NO VALUE (undefined); on a string it gives the string
    `undefined` (`probes/editor-str-before.log`); with an index that is an infinity it gives `nil`, out
    of range (read in the code).
  - `aset` with an index NaN gives the value and adds a property `NaN` to the list; with an index that
    is an infinity it refuses, out of range (read in the code).
  - `make-vector` with a count NaN or a positive infinity throws the error of the engine (`Array length
    must be a positive integer of safe magnitude.`); with a negative infinity it gives the empty list.

  In the standalone the three refuse such a number (C-16 to C-18).
- The tokenizer makes the token `1.` and the parser reads it as the symbol `1.`, before the row as
  after (`before-1.log`, `after-1.log`; Common Lisp reads the number 1: `probes/sbcl-3.log`, row 28).
- A file of the user (the folder `~/.config/tmax`, the mirror `tlisp-runtime`) is not in the tree:
  the search read both, read-only, and found no token of code with an exponent
  (`search-tokens-tmax.log`, `search-tokens-tlisp-runtime.log`).

## Where the rest is

- The record of the run: `RECORD-440-vectors-reader.md`.
- The order of the tab: `L1-ORDER.md` (not committed); its block "ROW 8 STARTS".
- The evidence (logs, verdicts, coaches, the census, the decisions): `GRADE/440/` (not committed).
