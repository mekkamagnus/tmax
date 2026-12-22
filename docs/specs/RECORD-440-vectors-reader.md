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
| — | — | — | — | No round has run. | — |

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
`(setf (aref v 3) 7)` is an error (rows 15 and 39). `(fboundp 'make-vector)` gives `NIL` (row
  18) and `(file-exists-p ".")` is an undefined function (row 34): sbcl has neither name.
- `#| ... |#` is a comment, nested: `(+ 1 #| nested #| inner |# still a comment |# 2)` gives `3`;
  a comment of two lines gives `3`. A comment that is not closed is an error of the reader
  (END-OF-FILE). `(read-from-string "1e")` gives the symbol `1E`; `(read-from-string "1e+")` gives
  `1E+`; `1.e3` is `1000.0`; `1.` is `1`.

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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** none yet.
- **Sweep:** none yet.
- **Mutations:** none yet.
- **Typechecks:** on the branch as it stands, exit 0 each (`typecheck-start-1.*.out`).
- **Landing:** none yet.
