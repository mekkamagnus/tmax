# RECORD-440 — the record of the run of SPEC-440, vectors in the standalone runtime, `file-exists-p`, and the reader (#440)

The history of the rounds of `SPEC-440-vectors-reader.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-13 | HIGH | formBalance refused a block comment after a number (`(+ 1#\| ( \|# 2)` made the REPL wait) and between two comments (`#\|\|##\| x`): it judged the opener by the character before it, not as the reader does. (Class: A second scanner guesses the boundaries of a token from single characters.) | fixed after round 1, NOT closed round 2 (its rule of the number forgot the sign: F-18); fixed after round 2, NOT closed round 3 (the failure of the tokenizer in the opener: F-29); fixed after round 3, closed round 4 |
| F-2 | 1 | C-21 | HIGH | The docstring of file-exists-p said that each name has its own docstring; file-exists? has none. (Class: A behaviour shared taken for a function's metadata shared.) | fixed after round 1, closed round 2 |
| F-3 | 1 | C-17, C-18, C-20 | HIGH | Q-10 said that the editor refuses the array before the index; it reads the index first, as the standalone does; the row of the editor had no case of two wrong arguments. (Class: A difference of profile asserted without telling the two implementations apart.) | fixed after round 1, closed round 2 |
| F-4 | 1 | C-16, C-17, C-18 | HIGH | Q-11 cited rows of sbcl that do not say what it says and said that the editor does what Common Lisp does. (Class: A comparison that merges different operations.) | fixed after round 1, NOT closed round 2 (the citation of Q-11: F-27); fixed after round 2, NOT closed round 3 (the logs named where they are not: F-33); fixed after round 3, closed round 4 |
| F-5 | 1 | C-19 | HIGH | Q-4 cited a row of a log of sbcl that does not hold the diagnostic named. (Class: An unmeasured diagnostic given as an observation.) | fixed after round 1, closed round 2 |
| F-6 | 1 | C-2, C-22 | HIGH | The grammar of a number in the comment of NUMBER_TOKEN and in the manual made the fraction and the exponent appear mandatory. (Class: A prose that drops the optional parts of a grammar.) | fixed after round 1, closed round 2 |
| F-7 | 1 | C-22 | MEDIUM | In S-25 the comparison of a sentence with the built manual was replaced by `true` for every sentence that holds Texinfo markup. (Class: An assertion that can succeed without reading what it promises.) | fixed after round 1, NOT closed round 2 (the node in the built manual and the entry of the table: F-24); fixed after round 2, NOT closed round 3 (the example in its entry, the sixth entry: F-30); fixed after round 3, closed round 4 |
| F-8 | 1 | C-5 | MEDIUM | S-6 took one expected answer from the implementation and read the corpus through `String`, not through the printer. (Class: A round trip that bypasses one of its two operations.) | fixed after round 1, NOT closed round 2 (the header still claimed the comparison with String: F-21); fixed after round 2, NOT closed round 3 (the head comment told a measure as an oracle: F-33); fixed after round 3, closed round 4 |
| F-9 | 1 | C-18 | MEDIUM | S-21 checked only the message of a refused `aset`, not that the list was as before, but for NaN. (Class: A rejected call checked only for its error.) | fixed after round 1, NOT closed round 2 (a wrong count of arguments and an empty list: F-23); fixed after round 2, NOT closed round 3 (the kind and the details of the error: F-31); fixed after round 3, closed round 4 |
| F-10 | 1 | C-14, C-20 | MEDIUM | S-17 accepted any false answer where nil is required; S-23 said the editor's `aref` does not read a surplus argument without giving it one. (Class: A test that promises a distinction its inputs cannot establish.) | fixed after round 1, closed round 2 |
| F-11 | 1 | C-13 | MEDIUM | S-16 wrote each line of the REPL after a fixed delay, not after the prompt that asks for it. (Class: Elapsed time taken for a readiness.) | fixed after round 1, closed round 2 |
| F-12 | 1 | C-15 | MEDIUM | The spec and the comment of the rule of a colour said that a minus sign is never part of the coloured token; after a letter it is (`x-1e3`). (Class: A rule that depends on its context described as universal.) | fixed after round 1, closed round 2 |
| F-13 | 1 | C-17, C-22 | MEDIUM | The entry of aref named one of the two choices that are built and not decided. (Class: A decision that waits, whose scope was lost between the spec and the manual.) | fixed after round 1, closed round 2 |
| F-14 | 1 | C-5, C-20 | MEDIUM | The aref and aset of the editor, which admit a number that is not finite since the reader reads `1e400`, were not named. (Class: A value newly reachable followed through one profile only.) | fixed after round 1, NOT closed round 2 (the negative infinity in make-vector: F-19); fixed after round 2, closed round 3 |
| F-15 | 1 | C-12 | LOW | The title of S-13 named the second `\|` of `a#\|b\|#`; the error is at the first. (Class: A title that names another character than its assertion.) | fixed after round 1, NOT closed round 2 (the head comment named the wrong boundary: F-26); fixed after round 2, closed round 3 |
| F-16 | 1 | C-5 | LOW | The title of S-6 named number-to-string where the row uses prin1-to-string. (Class: A title that names another operation than its assertion.) | fixed after round 1, NOT closed round 2 (the head comment still said what the row does not: F-21); fixed after round 2, closed round 3 |
| F-17 | 1 | C-16, C-17, C-18, C-21 | LOW | The spec named the logs of the non-finite measures under `probes/`; they were under `GRADE/440/`. (Class: A reference to evidence that points to another folder.) | fixed after round 1, closed round 2 |
| F-18 | 2 | C-13 | HIGH | The exception made in round 1 for a number with a dot forgot its sign: `-1.#\|` was taken for a symbol, so the REPL refused the comment after it (`formBalance("-1.#\| unfinished")` gave 0) and waited after a quoted one (`'-1.#\| ( \|#` gave 1). (Class: A second scanner guesses the boundary of a token (a member of F-1: the rule of the number was written again, wrongly).) | fixed after round 2, closed round 3 |
| F-19 | 2 | C-20 | HIGH | The spec said that the `make-vector` of the editor gives the error of the engine for a count that is not finite: a negative infinity gives the empty list there (`Math.max(0, Math.floor(-Infinity))` is 0). (Class: A value newly reachable followed through one profile only (a member of F-14).) | fixed after round 2, closed round 3 |
| F-20 | 2 | C-5 | HIGH | A comment of S-6 called 2.5e-7 the product of 6 * 1e-7; that product is 6e-7 (the assertion used the literal on both sides). (Class: An explanation in a test that the assertion does not make.) | fixed after round 2, closed round 3 |
| F-21 | 2 | C-5 | MEDIUM | The head comment of the test file said that S-6 compares the printer with JavaScript's `String`; the row built the literals with `String` and read the printer's text back, but compared no printed text with it. (Class: A round trip that bypasses one of its operations (a member of F-8, F-16).) | fixed after round 2, closed round 3 |
| F-22 | 2 | C-13 | MEDIUM | Each opener of a block comment read the whole text before it again: many adjacent comments cost as the square of their count (measured after: 1,012 ms for 5,000). (Class: A repair that reads an accumulated prefix again at each step.) | fixed after round 2, closed round 3 |
| F-23 | 2 | C-18 | MEDIUM | S-21 kept the list only of a call refused for its index on a list of two: a wrong count of arguments was checked for its message alone, and no refused write to an empty list was read. (Class: A rejected call checked only for its error (a member of F-9).) | fixed after round 2, NOT closed round 3 (the kind and the details of the error: F-31); fixed after round 3, closed round 4 |
| F-24 | 2 | C-22 | MEDIUM | S-25 read the node of an entry in the source only, not in the built manual; and the sentence of the table of the documentation was looked for in the whole file. (Class: An assertion that can succeed outside the place it promises (a member of F-7).) | fixed after round 2, NOT closed round 3 (the example in its entry, the sixth entry: F-30); fixed after round 3, closed round 4 |
| F-25 | 2 | C-5, C-22 | MEDIUM | The manual promises that a finite number reads back as it was printed: a negative zero prints as `0` and reads back as `0`; its sentence on a number too large names the positive infinity only. (Class: A promise wider than the representation keeps.) | fixed after round 2, closed round 3 |
| F-26 | 2 | C-12 | LOW | The head comment of the test file said that S-13 fails on main on a comment after a symbol; its first failing case there is `(a# #\|b\|# c)`, where a space parts the symbol from the opener. (Class: A comment that names another boundary than its row asserts (a member of F-15).) | fixed after round 2, closed round 3 |
| F-27 | 2 | C-16, C-17, C-18 | LOW | Q-11 cited “rows 18 and 32” after one log: row 18 is in `sbcl-1.log`, row 32 in `sbcl-3.log`. (Class: A citation whose evidence cannot be located (a member of F-4, F-17).) | fixed after round 2, closed round 3 |
| F-28 | 3 | C-10, C-11 | HIGH | `readString` counted a character written after a backslash as a column, a new line included: after a string with a new line so written, the place of what followed was wrong (`"a\<new line>b" #\| open` named line 1, column 8 for a `#\|` at line 2, column 4). Older than the row; it broke the place of a comment after such a string. (Class: A physical character counted differently on two paths.) | fixed after round 3, closed round 4 |
| F-29 | 3 | C-13 | MEDIUM | Where the text before a `#\|` does not read, `formBalance` opened a comment (`$ #\| unfinished` made the REPL wait): the reader stops at the `$`. (Class: A second scanner guesses a token boundary when the reader refuses the text (a member of F-1, F-18: the failure branch).) | fixed after round 3, closed round 4 |
| F-30 | 3 | C-22 | MEDIUM | S-25 still looked for the example of `tlisp-form-complete-p` in the whole source, and did not count that entry. (Class: An assertion that can succeed outside the place it promises (a member of F-7, F-24).) | fixed after round 3, closed round 4 |
| F-31 | 3 | C-18 | MEDIUM | S-21 kept the list of a refused call but read only the message of its error, not the kind (Q-15 names `RuntimeError` for an index out of range). (Class: A rejected call checked for only part of its answer (a member of F-9, F-23).) | fixed after round 3, closed round 4 |
| F-32 | 3 | C-6, C-8 | MEDIUM | The module of S-14 had no exponent inside its quasiquote, and its comments said the macro's expansion held a comment (the reader takes it away before the macro runs). (Class: A title or an explanation that claims a path its fixture does not exercise (a member of F-10, F-16).) | fixed after round 3, closed round 4 |
| F-33 | 3 | C-16, C-17, C-18 | MEDIUM | The head comment of the test file and Q-12 cited the logs of the non-finite measures where the prompt named them (under `GRADE/440/`): they are under `probes/`; and the head comment told a measure of the first code of the row after saying that no expected answer comes from the implementation. (Class: A citation whose evidence cannot be located (a member of F-4, F-17, F-27).) | fixed after round 3, closed round 4 |
| F-34 | 3 | C-2 | LOW | A line of the spec under Out of this piece had lost its subject when the lines above it were rewritten (the reading of `1.`). (Class: A detached observation whose subject was lost in editing.) | fixed after round 3, closed round 4 |
| F-35 | 3 | C-13 | LOW | A comment of S-15 was written twice. (Class: An explanation duplicated during a repair.) | fixed after round 3, NOT closed round 4 (another comment written twice: F-41); fixed after round 4, not graded |
| F-36 | 4 | C-16 | MEDIUM | S-19 proved that both places hold one list, not that it is `inner` itself: an implementation that copied the initial list once would pass. (Class: A row that does not tell a value from its copy.) | fixed after round 4, not graded (the round gave 9) |
| F-37 | 4 | C-17 | MEDIUM | S-20 read a fractional index on a string only: a list that refused one would pass. (Class: A path of the rule read in one of two kinds only.) | fixed after round 4, not graded (the round gave 9) |
| F-38 | 4 | C-18 | MEDIUM | No assertion established that a successful `aset` gives the very value it was given (a shallow copy of a list would pass). (Class: A row that does not tell a value from its copy.) | fixed after round 4, not graded (the round gave 9) |
| F-39 | 4 | C-22 | MEDIUM | The node of `tlisp-form-complete-p` was compared with the node read in the source only; it is not in the list of the nodes named on their own. (Class: An assertion that can succeed outside the place it promises (a member of F-7, F-24, F-30).) | fixed after round 4, not graded (the round gave 9) |
| F-40 | 4 | C-10 | LOW | The comment of `skipCounted` said its characters belong to no token; the string reader uses it for an escaped character. (Class: A comment left behind by a change.) | fixed after round 4, not graded (the round gave 9) |
| F-41 | 4 | C-22 | LOW | Two comments of S-25 say the same thing. (Class: An explanation duplicated during a repair (a member of F-35).) | fixed after round 4, not graded (the round gave 9) |

## Measured before round 1

Each line: what was measured, by what command, what was observed. The folder of the measures is
`GRADE/440/` (not committed).

**The branch.** `l1-440` from `main` `318d44d3`, which was `origin/main` after `git fetch origin` at 08:57 on 2026-12-22. The four typechecks on the branch as it stands: exit 0 each
(`typecheck-start-1.{src,test,tmax-use,bench}.out`).

**The reader on `main` `318d44d3`** (`probes/before.ts`, `before-1.log`, an interpreter of the
standalone, the tokenizer, the parser and the syntax engine made in process):

- `1e3` gives the tokens `1`, `e3`; `-1.5e3` gives `-1.5`, `e3`; `2E-4` gives `2`, `E-4`; `1e+21`
  gives `1`, `e+21`. In a form the second token is a symbol: `(number-to-string 1e21)` gives the
  error `Undefined symbol: e21`. `(read-from-string "1e+23")` gives `1`.
- The printer: `(number-to-string 100000000000000000000000)` gives `"1e+23"`; `0.000001` gives
  `"0.000001"`; `0.0000001` gives `"1e-7"`; `123456789012345680000` gives itself in decimal.
- `#| comment |#` gives the error `Unexpected character '|' at line 1, column 2` (code TL0002), for
every text of the probe that begins with `#|`; further in a line the error is at the column of
  its `|` (columns 7, 5, 3 and 4 in the same log). `#` alone is the symbol `#` and `#foo` the
  symbol `#foo`.
- The standalone binds none of `make-vector`, `aref`, `aset`, `file-exists-p` (`boundp` gives `nil`,
  a call gives `Undefined symbol`); `(apropos "file-exists")` gives `("file-exists?")`;
  `(length (apropos ""))` gives 167. The errors of `file-exists?`: `file-exists? requires exactly 1
  argument`, `file-exists? requires a string argument`.
- The syntax engine on `(+ 1e3 1)` gives `number:1` and no token for `e3`; on `(- -1.5e3 2)` it gives
  `number:1.` and `number:2`; on `(* 2E-4 x)` it gives `number:-4`; on `(+ 1e+21 1)` it gives
  `number:21`. A block comment was already a comment for it, and it closes at the first `|#`: on
  `#| outer #| inner |# still |# (+ 1 2)` the comment ends at the inner `|#`.

**Common Lisp, measured on sbcl 2.5.2** (`probes/sbcl-1.log`, rows 1 to 26; `probes/sbcl-3.log`,
rows 27 to 61 but 35, 43 and 57; the second file is written by `GRADE/440/make-sbcl.ts`, which
  refuses a form whose parentheses do not balance: two probes written by hand stopped at such a
  form; the forms of each row are in `probes/sbcl-1.lisp` and `probes/sbcl-3.lisp`):
- `1e3` is `1000.0`, a SINGLE-FLOAT; `-1.5e3` is `-1500.0`; `2e-4` is `2.0e-4`; `1e+21` is `1.0e21`.
- `(make-array 3 :initial-element 0)` gives `#(0 0 0)`; the initial element is the same object in
  each place (`eq` gives `T`). `(aref v 1)` gives `0`; `(aref v 3)`, `(aref v -1)` and `(aref v 5)`
  are INVALID-ARRAY-INDEX-ERROR; `(aref "abc" 1)` gives `#\b`; `(aref '(a b c) 1)` is a TYPE-ERROR
  (a list is not an array). `(setf (aref v 1) 7)` gives `7` and the vector holds `#(0 7 0)`;
  `(setf (aref v 3) 7)` is an error (rows 15 and 39). `(fboundp 'make-vector)` gives `NIL` (row 18).
- `#| ... |#` is a comment, nested: `(+ 1 #| nested #| inner |# still a comment |# 2)` gives `3`;
  a comment of two lines gives `3`. A comment that is not closed is an error of the reader
  (END-OF-FILE). `(read-from-string "1e")` gives the symbol `1E`; `(read-from-string "1e+")` gives
  `1E+`; `1.e3` is `1000.0`; `1.` is `1`.

**The names of a file test, measured on sbcl 2.5.2** (`probes/sbcl-4.log`, made after round 1):
`(fboundp 'file-exists-p)` gives `NIL` and the call is an undefined function (rows 1 and
5); `probe-file` is bound and gives the path (rows 3 and 4). sbcl has neither `file-exists-p` nor `make-vector`.

**The dialect on `main`.** `(/ 0.0 0.0)` and `(/ 1.0 0.0)` give `Division by zero`: a division
  makes no number that is not finite (`numbers-1.log`, under `GRADE/440/`). On the code of the
  row a product makes one, since `1e400` reads as an infinity: `(* 1.0 1e400)` is Infinity and
  `(- 1e400 1e400)` is NaN (`probes/non-finite-before.log`).

**The search of the issue** (class E of the census; `search-tokens-1.log`, by
`GRADE/440/tools/search-tokens.ts`; `compare-readers.log`, by `GRADE/440/tools/compare-readers.ts 318d44d3`):

- 2,417 files of the tree read. Pass 1, the raw text: 365 hits. Each was read. Their kinds: a SHA
  of a commit; a number of TypeScript (the benches, `file-ops.ts`, a fixture of faces, a test of the
  highlighter of TypeScript); a literal of the bundles of JavaScript under `adws/engine/bundle`
  (`1e4`, `1e5`); a colour of a label; a number inside a string of T-Lisp (`"1e400"` in the entries
  of the JSON); the expected result of a test of `format` (`"1e+22"`); a range of prose in a memo
  (`4.E-4.F`); and a line of prose of the manual that begins with `1e21`. Pass 2, the code of the 183
  files `*.tlisp`: 0 hit.
  files `*.tlisp`: 0 hit.
- The tokenizer of `main` and the tokenizer of the row read 195 texts (those 183 files and 12 texts
  of T-Lisp between backticks in the sources of TypeScript): 0 differ; 7 do not read for either
  reader.
- Outside the tree, read-only: the mirror `tlisp-runtime` (1 file of T-Lisp: 6 raw hits, 0 in the
  code) and `~/.config/tmax` (2 files: 1 raw hit, 0 in the code).

**On the code of the row** (`probes/after.ts`, `after-1.log`: the same measures as `before-1.log`;
`probes/after-2.ts`, `after-2b.log`):

- `1e3` gives one token and the number 1000; `-1.5e3` gives -1500; `2E-4` gives 0.0002; `1e+21`
  gives 1e21. `1e` gives `1`, `e`; `1.e3` gives `1.`, `e3`; `x1e3` gives `x1e3`: as on `main`.
- `(read-from-string "1e+23")` gives `1e+23`; `(number-to-string 1e21)` gives `"1e+21"`;
  `(number-to-string 1.5e300)` gives `"1.5e+300"`.
- A block comment is skipped, nested, over lines. One that is not closed gives `Unterminated block
  comment starting at line 1, column 1` (code TL0002). `a#|b|#` gives `Unexpected character '|' at
  line 1, column 3`, as on `main`.
- The four names are bound; `(doc 'make-vector)` gives `make-vector (n val)` and its docstring;
  `(apropos "file-exists")` gives `("file-exists-p" "file-exists?")`; `(length (apropos ""))` gives
  171.
- The syntax engine gives `number:1e3`, `number:1.5e3`, `number:2E-4` and `number:1e+21`.
- `(string-to-number "1e3")` gives 1000 (measured on the code of the row; the primitive is
  `Number(text)`, which reads an exponent); `(* 1.0 1e400)` gives Infinity, `(number-to-string (* 1.0
  1e400))` gives `"Infinity"`, which the reader reads as the symbol `Infinity`.
- A count or an index that is not finite, on the code of the row BEFORE the read before round 1 was
  corrected (`probes/non-finite-before.log`): `(make-vector 1e400 0)` gives the error of the engine
  `Array length must be a positive integer of safe magnitude.`; `(aref '(1 2) 1e400)` gives `aref
  index Infinity out of range`; `(aref '(1 2) (- 1e400 1e400))` gave NO VALUE (undefined) and `(aset
  '(1 2) (- 1e400 1e400) 9)` gave 9 without changing an element. After the correction
  (`probes/non-finite-after.log`): `make-vector n must be a finite number`, `aref index must be a
  finite number`, `aset index must be a finite number`.
  whose block comment holds an open parenthesis gives 3; one whose block comment spans two lines
  gives 3; `1e3` gives 1000. The same lines written at once to a piped standard input stop the REPL
  after the first form: a line that arrives before the prompt that asks for it is lost (the way of
after its first form: on the code of the row, not on `main` (`probes/repl-piped-1.log`).

**The rows on the code of `main` — THE RED RUN** (`red-4.log`, by `GRADE/440/red-copy-2.sh`: a
disposable copy of `main` `318d44d3` in a private folder, with the test file of the head; never a
`git checkout` in the worktree): 25 rows, 1 pass and 24 fail. The first red run (`red-3.log`, before
the read before round 1) gave 2 pass and 23 fail: S-13 passed there, before its row was extended
with a comment after a symbol. The 23 fail each for the defect of the
issue: S-1 and S-3 to S-7 (`1e3` gives `1`, `e3`, and `e3` is an undefined symbol); S-5 (the
tokenizer of `main` exports no `NUMBER_TOKEN`); S-8 to S-12 and S-14 (`Unexpected character '|'`);
S-15 and S-16 (`formBalance` counts the parenthesis of a comment, and the REPL did not end); S-17
and S-18; S-19 to S-24 (`Undefined symbol: make-vector`, `aref`, `file-exists-p`); S-25 (the
manual). The 1 that passes states what must stay: S-2 (what is not an exponent keeps its tokens). A first red run
(`red-1.log`) ran no row: the file imported `NUMBER_TOKEN` by name, which `main` does not export;
the import reads it as a property, so that each row runs and says its own verdict on `main`.

**The test file on the head** (the five commits of code, tests and manual; `ab893f6f`): 25 pass and
0 fail (`draft-11.log`, the content committed as `ab893f6f`; `touched-2-vectors-reader-440.log` is
the file on `46061c6e`, before its last two rows were strengthened). The four typechecks: exit 0
each (`typecheck-rows-5.{src,test,tmax-use,bench}.out`).

**The tests that read what the row touches**, each in its own process: `touched-1.summary` (twenty
files on the code of the row before its commits) and `touched-2.summary` (five files on the
committed head `46061c6e`). Each file passes, among them `tlisp-reference-469.test.ts` (30 rows,
twice), `tlisp-reference-473.test.ts`, `lisp-colours-415.test.ts` (247 rows), `syntax-highlighter.test.ts`,
`tlisp-repl-393.test.ts` and `repl-colour-490.test.ts`. One run ran no test:
`touched-2-docstrings-430.log` names a file that does not exist on this head (`GRADE/440/known.md`).

**THE LIVE PROOF** (`GRADE/440/evidence/live.sh`; `evidence/before/report.txt` and
`evidence/after/report.txt`; what differs between them: `evidence/diff.txt`). Each binary runs in a
private TMPDIR and HOME with a private socket typed in front of the call:

- The binaries: `main` `318d44d3`, built from an export of it (`build-before-main-318d44d3.log`;
  sha256 `167d9511…`), and the worktree on `ab893f6f` (`build-1.log`; sha256 `abbc20a0…`). The copy
  of the binary of `main` was made by hand from the export: the script could not copy it, its path
  of output being relative after a change of folder (the script makes it absolute since).
- On `main`: the script of the reader stops at the `|` of its first line (`Unexpected character
  '|' at line 1, column 2`);
  symbol`; `(+ 1e3 1)` gives `Undefined symbol: e3`; `(apropos "file-exists")` gives
  `("file-exists?")`; `(length (apropos ""))` gives 167.
- On the worktree: `(list 1e3 -1.5e3 2E-4 1e+21)` prints `(1000 -1500 0.0002 1e+21)`; `'(1e 1.e3)`
  prints `(1 e 1. e3)`; a block comment of three lines, nested, is read; `(make-vector 3 0)` prints
  `(0 0 0)`, `(aset v 1 7)` gives `7` and `v` prints `(0 7 0)`; `(file-exists-p "a.txt")` gives `t`;
  the four names are bound; `(doc 'file-exists-p)` and `(doc 'aref)` give their docstring; a script
  whose block comment is not closed exits 1 and says `Unterminated block comment starting at line 2,
  column 1`; `(length (apropos ""))` gives 171.
- Two runs of the proof came to nothing by an error of its SCRIPT, and are kept as they ran
  (`evidence/run-1-with-a-typo-*`, `evidence/run-2-with-a-second-typo-*`): a block comment written
  inside a string, and a form that evaluated the symbols `e` and `e3` which `1e` and `1.e3` give.

**The picture through the daemon** (`GRADE/440/evidence/capture.sh`;
`evidence/picture-before/capture.html` and `evidence/picture-after/capture.html`, the frame as text
beside each): the binary of `main` (`build-tmax-main-318d44d3.log`; sha256 `88e46804…`) and the
binary of the worktree (`build-tmax-worktree-1.log`; sha256 `2ad119cd…`), each on a private socket,
in a private HOME: `find-file` of a file of six lines, `--capture-html --size 90x10`, then
`--stop` (the daemon of each run is stopped: its report says "Daemon stopped"). On `main` the line
`(+ 1e3 -1.5e3 2E-4 1e+21)` has the colour of a number on `1.5`, on `-4` and on `21` alone; on the
worktree `1e3`, `1.5e3`, `2E-4`, `1e+21` and `2.5E+3` each have it, whole. The numbers without an
exponent and the `;` comments are coloured alike on the two. The nested block comment of the last
line is coloured as a comment up to its inner `|#` on the two (out of this piece).

**The verifiers, each probed once before the read** (2026-12-22): codex answered `OK` (`codex exec
--sandbox read-only`, no model in the command) and `GLM-VERIFIER.sh` answered `OK`
(`probes/verifier-probe.out`). By the rule of the verifier (L1-ORDER.md: "The first `OK` makes
codex the verifier again from that step on") each step probes codex first and names its verifier in
its `.verifier.txt`.

**THE READ BEFORE ROUND 1** (`GRADE/440/read-1/READ.md`: codex, read-only, 10:11 to 10:22 on 2026-12-22;
280 statements read, 57 FALSE, 15 points MISSING). Each FALSE sentence and each point was read against
the code; what was corrected, by class:

- **A sentence wider than the code.** "An optional sign" is an optional MINUS (`+1e3` is a symbol):
  the comment of `NUMBER_TOKEN`, the manual. "The two cannot part" and "one rule of the maker and its
  reader": the tokenizer makes `1.`, which the rule does not take; the comment, C-3, the census and
  S-5 say it. "The colour follows the reader": the rule keeps its word boundaries (`1e3x`, a minus
  sign): the comment of the rule, C-15, Q-7, S-18. "The reader reads back the same number": for a
  finite number that is not zero (the manual, C-5, S-6). "file-exists-p gives nil": it gives the
  Boolean false, which prints as `nil` and is not the value `nil` (`(nilp nil)` is `t`, `(nilp
  (file-exists-p "x"))` is `nil`: `probes/non-finite-before.log`): the docstring, the manual, C-19,
  S-22.
- **The order of two errors was not said.** The index is read before the array; a disabled file
  system before the type of the argument: the three docstrings and the entries say the order; C-16
  to C-19 say it; S-19 to S-22 assert it; Q-10 is the point under Open.
- **A number that is not finite** (MISSING 9 and 10): NaN gave no value from `aref` and wrote out
  of the list with `aset`. `numberAt` refuses it now (`must be a finite number`); the docstrings,
  the manual, C-16 to C-18, S-19 to S-21; Q-12.
- **`formBalance` opened a comment after the characters of a symbol** (MISSING 3), where the reader
  opens none: it opens one only where a token begins now; S-15 has the cases; Q-13.
- **A row that proved less than its title said.** S-13 sees now that `#` is a character of a symbol;
  S-11 counts a face of two units of UTF-16; S-17 reads a NESTED comment on the synchronous path
  and an unclosed string; S-19 gives the list to `make-vector` itself (the row had overwritten both
  places with `aset` first); S-20 reads a face by its two units; S-25 compares every sentence it
  names with the built `tlisp.info`; S-16 and S-23 say what they assert.
- **A comment of a row or of its head that was not true**: fourteen comments rewritten (the errors
  come from the criteria, not from the issue; the editor's `aref` is read in the code, not in a log;
  S-5 and S-6 compare with the engine; the rows that pass on `main` are S-2 and S-13 alone).
- **The record and the census**: six lines corrected above; the census below.
- **Points that were missing from Open** (MISSING 11 to 15): Q-10 to Q-15 are written; MISSING 1
  (`+1e3`) and 2 (`1e3x`) are said in the manual and in Q-5 and Q-7; MISSING 4 (the colour and a
  comment of depth one) is under Out of this piece; MISSING 5 to 8 are in the docstrings.
- **The description of `tlisp-form-complete-p`** in the table of the documentation said that one
  whole form is enough and that any trailing comment gives `nil`: both false before the row; it says
  now what the code answers.

**THE ATTACK BEFORE ROUND 1** (`GRADE/440/tools/attack.ts`, in a copy of the tree, under the lock): `attack-2.log`,
56 mutations on the head `e034c976`: 54 killed by an expected row, 2 SURVIVED (M-23: a `#|` inside a
string opened a comment for `formBalance`; M-25b: a `#|` after a character of a symbol opened one):
the cases of S-15 gave the same balance with and without them. Three cases were added to S-15
(`5e4b29e6`); `attack-3.log` runs the two: killed by S-15. A first attempt (`attack-1.wrapper.log`) ran
no mutation: the archive of the tree did not pass the buffer of `execFileSync`.

**A slip of the tab, written because it cost time.** Eleven drafts of the test file were run before
the rows were right (`draft-1.log` to `draft-11.log`): a wrong count of parentheses or of columns in
the row itself, a name the standalone does not bind (`type-of`), a regular expression in which the
`?` of `file-exists?` was not escaped, and two lines of an example read with the spaces the Info
file keeps. No failure among them was a defect of the code of the row. Two scripts that corrected
a file by whole text refused a text not found once and wrote nothing, as they are made to.

## Round 1 — 2026-12-22

- **Head:** `2caeeb25`, "test(tlisp): SPEC-440 — the red run of the rows as they stand: 24 of 25 fail on the code of main" (the head graded is the commit of the record of the attack before round 1, `2caeeb25`: thirteen commits over `318d44d3`). **Grader:** codex (it answered its probe at 11:04; no model in the command).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-10 MET; C-11 MET; C-12 MET; C-13 NOT MET; C-14 MET; C-15 MET; C-16 MET; C-17 MET; C-18 MET; C-19 MET; C-20 MET; C-21 NOT MET; C-22 MET (C-23, C-24, C-25 are judged at the chain of the end). `GRADE: 7/10`. Seventeen findings: six HIGH, eight MEDIUM, three LOW (`GRADE/440/round-1/grade.md`).
- **Coach:** codex (`GRADE/440/round-1/COACH.md`), one line by finding, none of the grader's findings wrong:
  - F-1: C-13, HIGH, `src/tlisp/repl.ts`: a second scanner guesses the boundaries of a token from single characters. Read the text before the opener with the tokenizer; pin the open and the closed cases. Other members: signed integers, fractions and signed exponents; digit-ending symbols; incomplete exponents.
  - F-2: C-21, HIGH, `src/tlisp/io-ops.ts:60`: a behaviour shared taken for a function's metadata shared. Keep "the two give the same answers, and each has its own name in its errors". Other member: the census F-4.
  - F-3: C-17, C-18, C-20, HIGH, the spec Q-10: a difference of profile asserted without telling the two implementations apart. Both read the index before the array. Other member: `make-vector` named in a comparison of arrays.
  - F-4: C-16, C-17, C-18, HIGH, the spec Q-11: a comparison that merges different operations. Reduce it to what both profiles do. Other member: the index 1.9 on a list of one element in S-23.
  - F-5: C-19, HIGH, the spec Q-4: an unmeasured diagnostic given as an observation. Other member: two lines of this record.
  - F-6: C-2, C-22, HIGH, the manual and the comment of `NUMBER_TOKEN`: a prose that drops the optional parts of a grammar. Other member: the census A-3.
  - F-7: C-22, MEDIUM, S-25: an assertion that can succeed without reading what it promises. Compare within the entry and the chapter of the built manual, a cross-reference included. Other members: three searches of the whole built manual and of the whole table of the documentation.
  - F-8: C-5, MEDIUM, S-6: a round trip that bypasses one of its two operations. Other members: the head comment of the test file and two lines of this record.
  - F-9: C-18, MEDIUM, S-21: a rejected call checked only for its error. Other members: a wrong count of arguments, an index that is not a number, an infinity, the empty list.
  - F-10: C-14, C-20, MEDIUM, S-17 and S-23: a test that promises a distinction its inputs cannot establish. Other members: `aset` and `file-exists-p` of the editor under Q-6.
  - F-11: C-13, MEDIUM, S-16: elapsed time taken for a readiness.
  - F-12: C-15, MEDIUM, the spec Q-7 and the comment of the rule of a colour: a rule that depends on its context described as universal. Other member: the last case of S-18.
  - F-13: C-17, C-22, MEDIUM, the entry of aref: a decision that waits, whose scope was lost.
  - F-14: C-5, C-20, MEDIUM, the spec: a value newly reachable followed through one profile only. Other members: the `make-vector` and the `aref` of a string of the editor; missing from the census.
  - F-15: C-12, LOW, S-13: a title that names another character than its assertion.
  - F-16: C-5, LOW, S-6: a title that names another operation than its assertion. Other member: the census D-4.
  - F-17: C-16 to C-18, C-21, LOW, the spec: a reference to evidence that points to another folder.
  - What a change must not break: C-1 to C-22.
- **Classes:** a second scanner that guesses the boundary of a token; a behaviour shared taken for metadata shared; a difference of the profiles asserted without reading both; a comparison that merges operations or cites a measure that does not say it; a prose that drops the optional parts of a grammar; an assertion that can succeed without reading what it promises; a round trip that bypasses an operation; a rejected call checked only for its error; a test that promises a distinction its inputs cannot establish; elapsed time taken for a readiness; a rule that depends on its context described as universal; a decision that waits whose scope was lost; a value newly reachable followed through one profile only; a title that names another character or operation than its assertion; a reference that points to another folder.
- **What the coach named that the census lacked:** the `make-vector` and the `aref` of a string of the editor with a number that is not finite (D-5 of the census now; missed because the census was made before the row made such a number reachable); `prin1-to-string` among the printers (D-4).
- **Fix:** by class. (1) `formBalance` opens a block comment exactly where the reader opens one: `readerOpensCommentAt` reads the text before the opener with the tokenizer (`ce03ce3b`); S-15, S-13 and S-14 pin the boundaries: after a number, between two comments, after a closed comment. (2) The docstring of `file-exists-p` says what the old name has (`ce03ce3b`); S-24 reads it. (3 and 4) Q-10 and Q-11 say what the editor does and which rows of sbcl they lean on (`3c6b8a91`); S-23 reads the order of the errors in the editor, a surplus argument and 1.9 as the place 1 of a list of two (`1d931a37`). (5) Q-4 leans on a measure made for it, `probes/sbcl-4.log` (`3c6b8a91`). (6) The comment of `NUMBER_TOKEN` and the manual give each part of a number as optional (`ce03ce3b`). (7) S-25 compares each sentence with the entry or the chapter of the built manual, a cross-reference, an argument in italics and a name in code as makeinfo writes them (`1d931a37`). (8) S-6 compares each text of `number-to-string` with `String` and reads that text back. (9) S-21 keeps the list of every call refused for its index and reads that nothing changed. (10) S-17 reads the value nil; S-23 gives a surplus argument to `aref`, `aset` and `file-exists-p` of the editor. (11) S-16 writes a line after a NEW prompt was read. (12) Q-7, C-15 and the comment of the rule of a colour say what the word boundaries do. (13) The entry of aref names the two choices that are built and not decided. (14) Under Out of this piece and in the census (D-5): the `aref` and `aset` of the editor with an index that is not finite (`probes/editor-nan-1.log`). (15 to 17) The titles of S-13, S-6 and S-18; the two logs of the non-finite measures moved under `probes/`, where every reference names them. The commits of the fix: `ce03ce3b` ("fix(tlisp): SPEC-440"), `1d931a37` ("test(tlisp): SPEC-440"), `3c6b8a91` ("docs(specs): SPEC-440").
- **Measured in this round** (a sentence found without a measure): the `aref` of the editor with an index NaN gives no value and its `aset` adds a property `NaN` (`probes/editor-nan-1.log`); `(fboundp 'file-exists-p)` gives `NIL` on sbcl 2.5.2 and `probe-file` is bound (`probes/sbcl-4.log`); the built manual writes a cross-reference as `(*note …::)`, an argument in italics as its name in capitals and a name in code between ‘ and ’.
- **Tokens (bytes / 4):** prompt 6845, spec 5207, verdict 3278, coach 2230.

## Round 2 — 2026-12-22

- **Head:** `fdd020bf docs(specs): RECORD-440` (the head pushed after round 1: the record of that round; the code is that of the fix of round 1). **Grader:** codex (it answered its probe; no model in the command).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-10 MET; C-11 MET; C-12 MET; C-13 NOT MET; C-14 MET; C-15 MET; C-16 MET; C-17 MET; C-18 MET; C-19 MET; C-20 MET; C-21 MET; C-22 MET (C-23, C-24, C-25 are judged at the chain of the end). `GRADE: 8/10`. 10 findings: 3 HIGH, 5 MEDIUM, 2 LOW (`GRADE/440/round-2/grade.md`).
- **Coach:** codex (it answered its probe (`GRADE/440/round-2/COACH.md`), one line by finding; the findings the grader got wrong: none.
  - F-18: C-13, HIGH, `src/tlisp/repl.ts`: round 1 left a second scanner guessing token boundaries. Change: the sign in the rule of the number; pin both signs, open and closed. Other members missed by S-15: `-0.`, `-007.`, signed integers, fractions and exponents, digit-ending symbols, incomplete exponents. The census lacked `isSymbolToken` as a second classifier.
  - F-19: C-20, HIGH, the spec: round 1 left the value traced through part of the editor only. Change: the outcome for NaN and for each infinity. Other members: the `aref` of a list and of a string for an infinity and for NaN; `aset` for an infinity.
  - F-20: C-5, HIGH, S-6: an explanatory calculation absent from the assertion. Change: delete the parenthesis. Other member: the role given to `String` in reading a literal (the parser calls `parseFloat`).
  - F-21: C-5, MEDIUM, S-6 and its head comment: round 1 corrected the title and left the header claiming what the row does not do. Change: say what S-6 does. Other members: “four named texts” for twelve; the claim of a comparison with `String` in the record.
  - F-22: C-13, MEDIUM, `src/tlisp/repl.ts`: repeated scanning of an accumulated prefix. Change: consume the boundaries once. Other members: the scans repeated by `readForm` for each line of a form.
  - F-23: C-18, MEDIUM, S-21: round 1 left rejected writes checked only for their error when the arity is wrong or the list is empty. Change: keep the list for every refusal. Other members: a negative infinity; the place after the first invalid one.
  - F-24: C-22, MEDIUM, S-25: round 1 left assertions able to succeed outside the promised place. Change: read the node in the built manual and the entry of the table. Other members: three lookups in the whole source; no row that `tlisp-form-complete-p` has one entry.
  - F-25: C-5, C-22, MEDIUM, the manual: a round-trip promise wider than the representation keeps. Change: negative zero and `-Infinity`. Other members: the account of the printer in the census; the example of the overflow in the spec; no negative infinity in three rows.
  - F-26: C-12, LOW, the head comment of S-13: round 1 corrected the title and left the header naming the wrong boundary. Change: name `(a# #|b|# c)`. Other members: “after a dot” and “never after a symbol”, which need their condition.
  - F-27: C-16 to C-18, LOW, Q-11: a comparison whose evidence cannot be located unambiguously. Change: name the log of each row. Other member: the pooled attribution of the measures to two logs in the head comment of the test file.
  - What a change must not break: C-1 to C-22.
- **Classes:** a second scanner that guesses the boundary of a token (the rule of the number written again); a repair that reads an accumulated prefix again at each step; a value newly reachable followed through one profile only; an explanation or a header that says what the assertion does not; a rejected call checked only for its error; an assertion that can succeed outside the place it promises; a promise wider than the representation keeps; a citation whose evidence cannot be located.
- **What the coach named that the census lacked:** `readForm`, which calls `formBalance` once for each line of a form (B-1 now says it); the outcomes of the three names of the editor for NaN and for each infinity, written apart (D-5); the account of the printer for a negative zero and a negative infinity (D-4). The classifier `isSymbolToken` is gone: it was the second scanner.
- **Fix:** by class. (1 and 5) `formBalance` classifies no token and reads no prefix again: for each opener it gives the tokenizer the text since the comment that closed before it, with a `#` appended, and the comment opens unless that `#` joined the token before it (`9b4073d9`); so `-1.`, `-0.`, `-007.`, a signed fraction or exponent let the comment open, as `1` does. Measured: 5,000 adjacent comments took 1,012 ms before, 3 ms after (`probes/editor-mv-before.log`, `editor-mv-after.log`). S-15 reads the signed cases and 20,000 adjacent comments in under three seconds. (2) The spec writes the outcome of each name of the editor for NaN and for each infinity (`1efa8afe`); the census D-5. (3, 4) S-6 compares what the printer writes with `String` for each number of its corpus; the false parenthesis is gone; the head comment says what S-5 and S-6 compare (`3382b33d`). (6) S-21 keeps the list of a call refused for its count of arguments, for a negative infinity and on an empty list. (7) S-25 reads the node of each entry in the built manual and the entry of `tlisp-form-complete-p` in the table. (8) The manual: a negative zero, `-Infinity` (`9b4073d9`); C-5, the spec's line on the infinity (`1efa8afe`). (9) The head comment of S-13 names its first failing case on main; two comments of the row say their condition. (10) Q-11 names the log of each row. The attack on the head after the fixes: 59 mutations, 59 killed (`mutations/attack-5.md`). The commits of the fix: 9b4073d9 fix(tlisp): SPEC-440, 1efa8afe docs(specs): SPEC-440, 3382b33d test(tlisp): SPEC-440, 9b4073d9 fix(tlisp): SPEC-440, 1efa8afe docs(specs): SPEC-440; the spec: `docs/specs/SPEC-440-vectors-reader.md` at the head of the next round.
- **Measured in this round** (a sentence found without a measure, or a measure the fix needed): the `make-vector` of the editor gives the empty list for a negative infinity and throws the error of the engine for NaN and a positive infinity; `formBalance` took 52 ms for 1,000 adjacent comments and 1,012 ms for 5,000 before the fix, 3 ms for 5,000 after (`probes/editor-mv-before.log`, `editor-mv-after.log`); the attack on the code after round 1: 58 mutations, 58 killed (`mutations/attack-4.md`), read in this round.
- **The findings of the round before that this round found still open, or open in another member:** F-1 (its rule of the number forgot the sign: F-18); F-4 (the citation of Q-11: F-27); F-7 (the node in the built manual and the entry of the table: F-24); F-8 (the header still claimed the comparison with String: F-21); F-9 (a wrong count of arguments and an empty list: F-23); F-14 (the negative infinity in make-vector: F-19); F-15 (the head comment named the wrong boundary: F-26); F-16 (the head comment still said what the row does not: F-21).
- **Tokens (bytes / 4):** prompt 7399, spec 5437, verdict 2632, coach 1557.

## Round 3 — 2026-12-22

- **Head:** `09ff85dc docs(specs): RECORD-440` (the record of round 2; the code is that of the fix of round 2). **Grader:** codex (it answered its probe; no model in the command).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-10 NOT MET; C-11 NOT MET; C-12 MET; C-13 MET; C-14 MET; C-15 MET; C-16 MET; C-17 MET; C-18 MET; C-19 MET; C-20 MET; C-21 MET; C-22 MET (C-23, C-24, C-25 are judged at the chain of the end). `GRADE: 8/10`. 8 findings: 1 HIGH, 5 MEDIUM, 2 LOW (`GRADE/440/round-3/grade.md`).
- **Coach:** codex (it answered its probe (`GRADE/440/round-3/COACH.md`), one line by finding; the findings the grader got wrong: none.
  - F-28: C-10, C-11, HIGH, `src/tlisp/tokenizer.ts`: a physical character counted differently on two paths. Change: the same counted advance for the characters of a string. Other members: the end of the string's own span, the next token, the next diagnostic of an unexpected character.
  - F-29: C-13, MEDIUM, `src/tlisp/repl.ts`: a second scanner guesses a boundary when the reader refuses the text. Change: tell the failure of the tokenizer apart and give zero at once. Other members: an illegal `|` after a symbol, an illegal leading dot, a malformed text after a closed comment. The census lacked the failure path.
  - F-30: C-22, MEDIUM, S-25: an assertion that can succeed outside the place it promises. Change: the six names already enumerated, the example in its entry. Other members: the node in the source for `tlisp-form-complete-p`, the exclusivity of the point not decided, the example of the exponent, looked for in the whole source.
  - F-31: C-18, MEDIUM, S-21: a rejected call checked for only part of its answer. Change: one comparison of the message, the kind and the details for every refused write. Other members: twelve assertions of a message alone in S-19, S-20 and S-22.
  - F-32: C-6, C-8, MEDIUM, S-14: a title or an explanation that claims a path its fixture does not exercise. Change: an exponent inside the quasiquote, consumed. Other member: the unconditional agreement claimed in the title of S-15 (F-29).
  - F-33: C-16 to C-18, MEDIUM, the head comment and Q-12: a citation whose evidence cannot be located. Change: cite the criteria. Other members: four citations of the record.
  - F-34: C-2, LOW, the spec: a detached observation whose subject was lost in editing. Change: delete the line, or restore its subject.
  - F-35: C-13, LOW, S-15: an explanation duplicated during a repair. Change: delete one. Other member: the list of commits written twice in the section of round 2 of the record.
  - What a change must not break: C-1 to C-22.
- **Classes:** a physical character counted differently on two paths; a second scanner that guesses a boundary when the reader refuses the text; an assertion that can succeed outside the place it promises; a rejected call checked for only part of its answer; a title or an explanation that claims a path its fixture does not exercise; a citation whose evidence cannot be located; a line whose subject was lost in editing; an explanation duplicated during a repair.
- **What the coach named that the census lacked:** `readString` as a place where a position is counted (A-7 now); the failure of the tokenizer in the opener of `formBalance` (B-1 says it). The assertions of a message alone in S-19, S-20 and S-22 are not a class of the census: the attack holds three mutations of the kind of an error (M-54 to M-56), and a kind changed is killed by the rows that read it whole.
- **Fix:** by class. (1) `readString` reads an escaped character with `skipCounted`, as the characters of a block comment are (`a2cd95d7`): measured before, the `1` of `"a\<new line>b" 1` at line 1, column 8; after, at line 2, column 3 (`probes/editor-str-before.log`, `editor-str-after.log`). S-11 and S-12 read a token, a comment of two lines and a diagnostic after such a string (`839aa44a`). (2) `readerAtHash` tells three answers apart: opens, joined, unreadable; unreadable gives zero at once, whatever is open (`a2cd95d7`); S-15 reads `$ #| unfinished`, `$ #| (`, `(+ $ #| (`, `a#|#| (`, `(+ 1 #|a|# $ #| (`. (3) S-25 reads the example in its entry and counts six entries. (4) S-21 reads the kind, the message and the details of every refused call whose list it keeps; three mutations of the kind of an error were added to the attack (M-54 to M-56). (5) S-14: the exponent is the element of the quasiquote; its comments say what it exercises. (6) The prompt names the logs of the non-finite measures under `probes/`, where they are; the head comment asks the rule of the spec for what a number that is not finite gives (`839aa44a`). (7) The bullet of the spec has its subject again (`50d929eb`). (8) One of the two comments is gone; the list of commits written twice in the section of round 2 is cut to one. The commits of the fix: a2cd95d7 fix(tlisp): SPEC-440, 839aa44a test(tlisp): SPEC-440, a2cd95d7 fix(tlisp): SPEC-440, 839aa44a test(tlisp): SPEC-440, 50d929eb docs(specs): SPEC-440; the spec: `docs/specs/SPEC-440-vectors-reader.md` at the head of the next round.
- **Measured in this round** (a sentence found without a measure, or a measure the fix needed): the positions after a string with a new line written after a backslash, before and after the fix (`probes/editor-str-before.log`, `editor-str-after.log`); the `aref` of the editor on a string with an index NaN gives the string `undefined`, with an infinity `nil` (`editor-str-before.log`).
- **The findings of the round before that this round found still open, or open in another member:** F-1 (the failure of the tokenizer in the opener: F-29); F-4 (the logs named where they are not: F-33); F-7 (the example in its entry, the sixth entry: F-30); F-8 (the head comment told a measure as an oracle: F-33); F-9 (the kind and the details of the error: F-31); F-23 (the kind and the details of the error: F-31); F-24 (the example in its entry, the sixth entry: F-30).
- **Tokens (bytes / 4):** prompt 7630, spec 5570, verdict 2626, coach 1282.

## Round 4 — 2026-12-22

- **Head:** `abbfca0e docs(specs): RECORD-440`. **Grader:** codex (it answered its probe; no model in the command).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-10 MET; C-11 MET; C-12 MET; C-13 MET; C-14 MET; C-15 MET; C-16 MET; C-17 MET; C-18 MET; C-19 MET; C-20 MET; C-21 MET; C-22 MET (C-23, C-24, C-25 are judged at the chain of the end). `GRADE: 9/10`. Six findings came with the 9: four MEDIUM, two LOW, none a defect of the code (`GRADE/440/round-4/grade.md`). The loop stops at its first 9.
- **Coach:** none (a round at 9 has no coach). The classes are named from the verdict: a row that does not tell a value from its copy; a path read in one of two kinds only; an assertion that can succeed outside the place it promises; a comment left behind by a change; an explanation duplicated.
- **Fix:** after the 9, not graded (`8257a9bf test(tlisp): SPEC-440`): S-19 reads `inner` itself after the write; S-20 reads a fractional index on a list; S-21 reads that the value given, the value in the list and the value returned are one list; S-25 names the node of the sixth entry on its own and loses one of two comments; the comment of `skipCounted` says what it counts.
- **Not checked by the grader, and not asked by a row:** `definition-form.ts` (it reads tokens, never the text of a number: the census A); the command `eval-defun` itself (S-17 reads the form it would evaluate, with its place); an interactive session of the REPL of the editor; the answer of the REPL of the standalone to an end of its input inside a comment not closed.
- **Tokens (bytes / 4):** prompt 8174, spec 5724, verdict 2018, coach 0.

## The rebase before the landing — 2026-12-22

Main had moved from `318d44d3` to `10db9d80` (two commits of the engine of the ADW pipeline: no file of this branch). The twenty-seven commits of the branch were rebased on it without a conflict; the head before was `90c14cdd`, the head after is `5b78425f`. A rebase renames the commits of a branch: the sections above name each commit by the sha it had when it was written. Those that the sections and the spec name again are:

- `50d929eb` ("docs(specs): SPEC-440") is now `43ed01e9`.
- `839aa44a` ("test(tlisp): SPEC-440") is now `83ed5224`.
- `a2cd95d7` ("fix(tlisp): SPEC-440") is now `f8f95b22`.
- `1efa8afe` ("docs(specs): SPEC-440") is now `49b98115`.
- `3382b33d` ("test(tlisp): SPEC-440") is now `3a3b1814`.
- `9b4073d9` ("fix(tlisp): SPEC-440") is now `a039748f`.
- `3c6b8a91` ("docs(specs): SPEC-440") is now `dcbf61f9`.
- `1d931a37` ("test(tlisp): SPEC-440") is now `58a6b5e3`.
- `ce03ce3b` ("fix(tlisp): SPEC-440") is now `0af9c1e5`.
- `2caeeb25` ("docs(specs): RECORD-440") is now `6ba14de6`.
- `5e4b29e6` ("test(tlisp): SPEC-440") is now `0c979244`.
- `e034c976` ("test(tlisp): SPEC-440") is now `a7634d4c`.
- `ab893f6f` ("test(tlisp): SPEC-440") is now `9e6d795b`.
- `46061c6e` ("docs(tlisp): SPEC-440") is now `f829d9ee`.

The four typechecks on the rebased head: exit 0 each (`GRADE/440/typecheck-rebase-1.*.out`). The chain of the end runs on the rebased head: the section Evidence.

**The second rebase (2026-12-22, 14:22).** While the push was made, main had moved from `10db9d80` to `db0b8056` (twenty-five commits: the landing of #807 piece 1, the popup at a point). The branch was rebased on it: one conflict, `docs/tmax/tlisp.info` (a built file, as in the first rebase), resolved with the side of `main` at each commit and the file built again from the merged `tlisp.texinfo` after the rebase (`GRADE/440/makeinfo-7.log`). The head before was `dee80266`, the head after is `979a8188`. The shas the sections name are renamed again:

- `dee80266` ("docs(specs): RECORD-440") is now `cb9d70a5`.
- `5b78425f` ("docs(specs): SPEC-440") is now `edf90589`.
- `43ed01e9` ("docs(specs): SPEC-440") is now `901ca0fa`.
- `83ed5224` ("test(tlisp): SPEC-440") is now `1299cffb`.
- `f8f95b22` ("fix(tlisp): SPEC-440") is now `d3ef0e39`.
- `49b98115` ("docs(specs): SPEC-440") is now `5af8e193`.
- `3a3b1814` ("test(tlisp): SPEC-440") is now `8e581864`.
- `a039748f` ("fix(tlisp): SPEC-440") is now `a65cc741`.
- `dcbf61f9` ("docs(specs): SPEC-440") is now `b9a8d861`.
- `58a6b5e3` ("test(tlisp): SPEC-440") is now `a3e0426e`.
- `0af9c1e5` ("fix(tlisp): SPEC-440") is now `7c1384ee`.
- `6ba14de6` ("docs(specs): RECORD-440") is now `0dc88fb6`.
- `0c979244` ("test(tlisp): SPEC-440") is now `eecff8a0`.
- `a7634d4c` ("test(tlisp): SPEC-440") is now `352b457e`.
- `9e6d795b` ("test(tlisp): SPEC-440") is now `b9c11190`.
- `f829d9ee` ("docs(tlisp): SPEC-440") is now `e56635a2`.

The four typechecks on the rebased head: exit 0 each (`GRADE/440/typecheck-rebase-2.*.out`). The delta of the rebase (the twenty-five commits of main) touches the popup of the editor, its client, its server and its manuals, and two test files that read what this piece changes (`tlisp-repl-393.test.ts`, `command-docstrings-429.test.ts`): the pieces of the landing run on the rebased head are the lighter set of the word of the lead (2026-12-18: a lighter set for a landing after a rebase whose delta does not touch the piece) — the twenty files that read the change (`GRADE/440/touched-8.summary`), the four typechecks, the test file, and the check of the content; the full unit suite and the sweep stand as they ran on `dee80266`, whose difference from the rebased head is that delta alone.

**The lighter set, read** (`GRADE/440/touched-8.summary`, on the rebased head): 14 files, 0 with a failure — among them the two that the twenty-five commits of main changed (`command-docstrings-429.test.ts`, which reads the docstrings of the editor; `at-point-popup-807.test.ts` and `editor-api-registry.test.ts`, the piece of #807 beside this one), and the files that read what this piece changes (the reference `tlisp-reference-469.test.ts`: 30 pass; `tlisp-repl-393.test.ts`: 25 pass; the tokenizer, the parser, the cache of parses, `eval-435`, `format-434`, `special-forms-428`, `description-rules-447`, `docstring-reader-448`).


## Evidence (written once, at the end)

Read from the logs under `GRADE/440/` (not committed) after the chain of the end `chain-final-2`, on `dee80266`. The first chain (`chain-final-1`) stopped at its first step: two mutations of the file of mutations were invalid (an id written twice, a `const` given a new value) and one changed nothing; the 62 mutations it ran were all killed (`mutations/attack-final-1.log`, `GRADE/440/known.md`). The second chain ran whole, in one take of the lock (13:30 to 14:13), and stopped at its typecheck step by a fault of the SCRIPT (it read `exit=0` at the start of a line that holds `typecheck:src exit=0`): the four typechecks were clean. They were run again on the same head (`typecheck-chain-final-2b.*.out`), and the check of the content with them.

- **The attack on the tests by mutation**, on `dee80266`, in a copy of the tree: 65 mutations: 65 killed by an expected row, 0 not (none) (`mutations/attack-final-2.md`).
- **The test file** `test/unit/vectors-reader-440.test.ts`: 25 pass and 0 fail (`green-final-2.log`).
- **Red before green**, the same rows on the code of `main` `10db9d80` in a copy of it (`red-final-2.log`, by `red-copy-2.sh`): 1 pass, 24 fail; the one row that passes there states what must stay: S-2.
- **The full unit suite, once**, on `dee80266`: 9737 pass, 10 skip, 1 todo, 18 fail; 9766 tests across 494 files (`full-suite-final-2.log`). Compared BY NAME with the baseline of `main` `10db9d80` (`compare-final-2.log`, its last line: `main-baseline: 17 as on main, 1 new, 6 gone; baseline 10db9d80f6ea4d430f73e0b29dc7eaca79f601e5 (the merge base of the head the log names (dee8026) and origin/main as the copy on this machine stands: nothing is fetched (git fetch origin first, or --sha <sha>)); exit 1`): 17 as on main, 1 NEW, 6 gone. The name NEW (`#497 … tab-ts4-zl`, a real-client row) was run alone twice: on a tree of `main` `10db9d80` it passes (`alone-final-2.log`), and on this branch, alone, its file gives 24 pass and 0 fail at a load of 4 (`alone-branch-tab-ts4-zl.log`; the suite ran at a load of 37 to 44): a failure of the load, not of this branch.
- **The e2e sweep, once**: 64 passed, 1 failed (378.02s) (`sweep-final-2.log`). The name that failed: eval-47-tabs-viewport-misc.yaml — one of the two known failures of the sweeps of the landings on main (#343 and #344: `eval-27-eval-last-sexp-buffer.yaml` and `eval-47-tabs-viewport-misc.yaml`, named in the record of #439, section 7); the other passed in this run.
- **The typechecks of the four projects**: src 0, test 0, tmax-use 0, bench 0 (`typecheck-chain-final-2b.*.out`; the run in the chain, `typecheck-chain-final-2.*.out`, holds the same four exits).
- **The check of the content of the commits**, from `origin/main` to HEAD: exit 0 (`check-content-final-2.log`).
- **Landing:** `l1-440:main` without force after the check; the grade 9 of round 4. The comment on the issue names this record and the fifteen proposals under Open.
