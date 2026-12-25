# RECORD-839-repl-long-value — the record of the run of a long value printed over several lines in the REPL (#839, piece 3, item 5)

The history of the rounds of `SPEC-839-repl-long-value.md`. A section is added after each round, and
a line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round before, and the table of
findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-12 | MINOR | C-12 (a) says "each element on its own row": the model of the first spec (one element by line), which the word of the lead replaced (M-17); the code and the rows fill the rows | fixed at the bar (round 1): C-12 (a) says rows filled under the first element (`0ef0d9ce`) |
| F-2 | 1 | C-2, C-3 | MINOR | The spec, the manual, a comment of the module and three titles of rows say "three cells in" and "under the first character of the value": the lines after the first stand four cells in (three blanks and one of indentation), under the first ELEMENT; a value broken inside a pair has its lines after under its first element | fixed at the bar (round 1): the words in the spec (`0ef0d9ce`), in the manual and in the comment (`b280db0a`), in the titles (`45bfbf1a`); no code changed |
| F-3 | 1 | C-13 | MINOR | "TWO rows … each in a commit of its own": only the row V-4 has one; the checked examples of the arity of the door are two and moved in the commit of the door | fixed at the bar (round 1): C-13 and Q-AL count the commits and the examples as git holds them (`0ef0d9ce`) |
| F-4 | 1 | C-11 | MINOR | No row drives `SPC e e` | fixed at the bar (round 1): a row drives the key in a buffer of T-Lisp and proves its setup (`45bfbf1a`) |
| F-5 | 1 | C-6 | MINOR | No row loads an init file that calls the command | fixed at the bar (round 1): a row gives the editor its init file (`45bfbf1a`) |
| F-6 | 1 | C-13 | MINOR | `editor-api-registry` and `docstring-reader-448` are in no log of the item | fixed at the bar (round 1): both run, green (M-25), and in the lists of the evidence |
| F-7 | 1 | none (the record) | MINOR | M-22 says "61 files in five lists": they are 63 | corrected (M-24) |
| F-8 | 1 | none (the record) | MINOR | `p3i5-469-3.log` names `ecb55e29` while the tree held the entry of the manual changed; the three logs of the typecheck name no head | corrected (M-24): said as it was; the typechecks of the end name their head |
| F-9 | 1 | none (the summary) | MINOR | The lists of the evidence ran on `ecb55e29`, one commit of the manual before the head of the round; the summary lists neither `p3i5-469-3.log` nor the eight files green when the lock was free | said (M-24) |

## Measured before round 1

Every line was measured on 2026-12-25 between 07:59 and 08:17 by the tab `work-839-lisp-environment`
(LISPENV839), on main `2dbfee8d` (the base of the branch): NO file of `src/` was changed. The probes are under
`GRADE/839/probes-p3i5/`: `probe-a.test.ts` and `probe-c.test.ts` (the editor of the process, each row under a
HOME of its own, run by `GRADE/839/one.ts`) and `probe-b.ts` (a real daemon of the tree, started from its source
`src/main.ts --daemon`, a private socket, TMPDIR and HOME, and the real client of the tests in a pseudo-terminal of
100 columns and 30 rows). The piece does not exist on main: every measure of "a value over several lines" is of its
PROTOTYPE — the line of a value replaced, by the primitives of the buffer, with the text `format-value` writes and
a margin of three cells — or of `format-value` and of the pretty printer of Emacs themselves. A log is never
written over, so each run has its own log under `GRADE/839/logs/`: `p3i5-probe-a-1.log` (07:59:15 to 07:59:34:
8 pass, 2 fail by two names guessed and one parenthesis short), `p3i5-probe-a-2.log` (08:04:35 to 08:05:04: 13 pass),
`p3i5-probe-c-1.log` (08:16:30: red by an import missing), `p3i5-probe-c-2.log` (08:16:37: 3 pass),
`p3i5-probe-b-1.log` to `p3i5-probe-b-8.log` (08:06:55 to 08:14:53), `p3i5-pp-emacs-1.log` (about 08:02) and
`p3i5-pp-emacs-2.log`. What a run before the last taught is in M-15.

- **M-1 — what the REPL does today with a long value (`p3i5-probe-a-2.log`, A7).** A value is ONE line, however
  long, and the buffer is as for any value: a string of 71 cells at the prompt (its line `=> "…"` has 76 cells, the
  width of the text of the window in the editor of the tests) and one of 72 (its line 77) are each on one line; the
  buffer has one range in a language by input and one face by marker. A string that holds a newline is on two lines
  of the buffer by itself (A7). The row A1 of both runs is not a measure of a value: its form was forty names
  without a quote, and the line of 443 cells is the INPUT, followed by an error of 34 cells (the record says it:
  the first reading of A1 took it for a value).
- **M-2 — the real client cuts a wide line (`p3i5-probe-b-8.log`, B2; `p3i5-probe-b-2.log` to `-8.log` the
  same).** A list of forty numbers: the line of the value has 204 cells; the window has 96 (a terminal of 100
  columns less the gutter of 4); the row of the screen holds 100 cells and shows `=> (1000 1001 … 101` and no
  more; the cursor is at the end of the prompt (2, 7), `viewport-left-get` 0. The cursor taken to the end of the
  line of the value in the normal state: the row shows the END of the line (`030 1031 … 1039)`): the window
  scrolled sideways; nothing wraps.
- **M-3 — the cells of a string (`p3i5-probe-a-2.log`, A5).** `string-display-width`: ten ASCII letters 10; `a`,
  a tab, `a`: 9; three CJK signs: 6; two emoji: 4; a base with three combining marks: 1.
- **M-4 — the door of the evaluation (`p3i5-probe-a-2.log`, A2).** `editor-eval-tlisp` answers on a value
  `{"ok" t "value" "3" "error" nil}` and on a failure `{"ok" nil "value" nil "error" "…" "diagnostic" {…}}`: the
  value is a STRING. A function value is written `#<function car>`.
- **M-5 — the printers and the reader of the editor (`p3i5-probe-a-2.log`, A3, A4).** `prin1-to-string` is not
  bound in the editor (`Undefined symbol`); the manual says of it "Available in the standalone runtime profile".
  `(format "%s" …)` writes `[object Object]` for a list, `[object Map]` for a hashmap and the text of a function
  in TypeScript for a function. So the door's `valueToString` is the one printer of a value the editor has. It
  writes a string RAW between quotes (`"a"b"` for a string that holds a quote; a newline as a newline), a lambda
  `#<function>`, an empty list `()`. `read-from-string` reads `(1 2 (3 4))`, `12`, `"abc"`, `zz` (a symbol), and
  answers an error for `{"a" 1}` (`Unexpected character '{'`); for `#<function car>` it reads the symbol
  `#<function`: the string of the door cannot be read back into the value.
- **M-6 — a formatter of a value over several lines is in the tree (`rg -n "format-value" …`; `variable-page-425`,
  lines 100 to 250).** `format-value (VALUE &optional WIDTH)` in `src/editor/api/describe-ops.ts:558`: "the text of
  a value (RFC-052, 6.3)". Its rule, read in its comment and in the rows of SPEC-425: a collection that fits is one
  line; one that does not is broken before EACH element, an element one cell right of the opening bracket; the
  closing bracket on the last row, or on a row of its own when that row is full; WIDTH is the same right edge at
  every level; at most 50 elements (25 pairs of a hashmap), then `... N more`; 20 levels; a word is never broken.
  Its atoms: a string with six escapes, `#<function NAME>`, `#<function anonymous>` for a lambda. ONE caller uses
  it (`describe.tlisp:1106`, the page of a variable). No line of the two manuals names it (the search answers
  nothing). Its arguments are pinned: `test/unit/variable-page-425.test.ts:250` asks an ERROR for
  `(format-value (list 1) 10 20)` ("a call … with two widths").
- **M-7 — the pretty printer of Emacs (`p3i5-pp-emacs-1.log`, `p3i5-pp-emacs-2.log`).** GNU Emacs 30.1, `pp-to-string`,
  run in batch with `-Q` under a private HOME (`/tmp/l839m/emacs/pp-measure-2.el`). The first run set
  `fill-column` in the buffer of the script only: the buffer `pp` writes in took the default of 70 (so the run is
  no measure of 40 columns; kept). At 40 columns: `(1 2 3)` on one line; ten names of ten characters on FIVE lines,
  each filled to the width, the lines after the first begun under the first element; `(("aa" "bb") ("cc" "dd"))` on
  one line; nested lists with long members broken inside, aligned under their own first element; a call
  `(my-function argument-one argument-two …)` broken after what fits, aligned under the first argument; a string of
  99 cells with its quotes and a symbol of 76 on ONE line each (never broken), the element after on a new line; a vector and
  a hash table written the same way, the pairs of the hash table as units; forty numbers on three lines. The run
  ended on a name that does not exist in 30.1 (`pp-default-fill`): after its last measure.
- **M-8 — what `format-value` writes on the shapes of the piece, width 73 (`p3i5-probe-a-2.log`, A11).** Ten short
  numbers: `(1 2 3 4 5 6 7 8 9 10)`, one line. A nested list that fits: one line. A hashmap of two pairs:
  `{"name"`, ` "zz"`, ` "items"`, ` (1 … 20)}`: four lines, a part by line. A string of 102 cells (a hundred letters between quotes) and a symbol of
  90: one line each, not broken. A list of a string that holds a quote and a newline, written `("a\"b\nc" (…))`:
  one line (the escapes make it shorter than the raw form). A lambda in a list that does not fit:
  `(#<function anonymous>` then ` (…))`. Sixty numbers: 51 lines, `(0`, ` 1` … ` 49`, then ` ... 10 more)` with the bracket. A list nested
  25 deep: `((((…(((…)))…` with `...` at the twentieth level. With no width, with nil and with 0 the text has 15
  cells each (one line). A third argument answers the error of the symbol first (the row asked a name not bound).
- **M-9 — the prototype in the real client (`p3i5-probe-b-8.log`, B3 to B6; the rows of the screen in
  `p3i5-probe-b-3.log`).** The line of a value of sixty numbers replaced by `format-value`'s text with a margin of
  three cells: the screen shows `=> (100` on the row of the value and `    101` and so on under the first character
  of the value (the rows 27 to 53 of the buffer: `27 │    123` … `54 │    ... 10 more)`, `55 │TLISP>`); the window
  scrolled so that the prompt is the last row of the text; the mode line `--INSERT-- … L55`; the cursor at (54, 7).
  An input typed then prints `=> 3` under it (57 lines, 56 fixed). `C-l`: the buffer is `TLISP> `, the cursor
  (0, 7), insert. `Escape` then `u`: `Undid: insert`, the 57 lines are back (the clear was made in the insert state:
  item 4, C-7 a). Three such prints, then `workspace-save`: the entry of the REPL in the workspace holds 1,706
  bytes of content, `fixedLines` 99, the cursor (99, 7). A NEW daemon on the same HOME: the buffer comes back with
  100 lines and 99 fixed; a NEW client, an input by keys: `=> 11` under the lines; 11 faces, 6 languages.
- **M-10 — the cost, read while another tab held the lock (no time is a time).** In the editor of the process
  (`p3i5-probe-a-2.log`, A9): the door alone for a list of 1,000 elements 2 ms (the value 3,891 cells), of 10,000
  55 ms (48,891 cells), nested 200 deep 16 ms. In the daemon, by the socket (`p3i5-probe-b-8.log`, B7): the door
  for 10,000 elements 597 ms; `format-value` on them, width 93: 2 ms, 51 lines; the replacement by the primitives
  5 ms.
- **M-11 — two facts of the dialect (`p3i5-probe-c-2.log`, C1, C2).** (1) `hashmap-set` answers a NEW hashmap
  (`{"a" 1}` with `"b" 2` answers both) and leaves the one it was given as it was: a value that holds itself was
  not made this way; through the door `zz-self` is `{"n" 1}`. (2) A variable exported by a module is read from
  outside by its qualified name (`editor/commands/tlisp-repl/tlisp-repl-history-size` answers 1000);
  `(setq editor/commands/tlisp-repl/tlisp-repl-history-size 7)` is an error (`set!: variable '…' is not defined`);
  a private one is `Undefined symbol`.
- **M-12 — the types of the dialect (`src/tlisp/types.ts:15`; the probe A, A4).** Ten: nil, boolean, number, string,
  symbol, list, function, macro, hashmap, promise. No vector. `listp` answers t for `(list)` and for `(quote ())`
  and nil for `nil`; `hashmapp` nil for a list, for `nil` and for the boolean; `atom` t for a hashmap; `null` t for
  `nil` and for `(list)`.
- **M-13 — the names (`p3i5-probe-a-2.log`, A6).** the editor of the probe answers 1861 callables and 299 commands (it had
  loaded the module of the completion by hand: the two counting files say 1802 and 295 for an editor of the tests); none
  holds `pretty`; none begins with `pp`. The commands of the REPL are four: `tlisp-repl`, `tlisp-repl-clear`,
  `tlisp-repl-eval-at-point`, `tlisp-repl-history-search`. The commands whose name ends in `-toggle` are four.
- **M-14 — what pins the two primitives the piece touches (`rg -l "editor-eval-tlisp" test tmax-use scripts`;
  `sed -n 10820,10862p docs/tmax/tlisp.texinfo`).** The door: 7 files name it (`tlisp-repl-393`, `eval-435`,
  `repl-history-839`, `repl-completion-839`, `definition-source-426`, `tlisp-reference-469`,
  `test/fixtures/help-429/callables-of-main.json`); `eval-435.test.ts:586` compares the WHOLE answer of a value
  with `{ ok: true, value: "3", error: null }` (S-16 "two names of today do not change"); the manual has 8 examples
  of a value, 3 of a failure and 4 of an error of the call, 2 of them on the arity. `format-value`:
  `variable-page-425.test.ts` names it in 51 lines; the line 250 asks an error for three arguments.
- **M-15 — what the runs before the last taught.** Probe A, run 1: two names were guessed (`minor-mode-list`,
  `minor-mode-get`: neither is bound) and a parenthesis was short (A5); the label of a line held `%s`, which
  `console.log` took for its own. Probe B: run 1 asked `format-value` for a third argument (refused: the text of
  the prototype was `undefined`) and sent `scroll-column-right` as KEYS, which typed the words at the prompt; run
  2 lifted the prefix alone, and a fixed line was neither deleted nor moved; run 3 left the cursor at the start of
  the prompt; runs 4 to 7 read the cursor moved by the client after a change made by the socket (the client syncs
  its own cursor): `evaluate` asks for the prompt first since run 8, and the rows stand on that run; run 2 sent a
  form of 48,891 characters in one line on the socket and got no answer in 30 s: since run 3 the list is built in
  the daemon. Probe C, run 1: an import was missing.
- **M-16 — two rules of `pp` the build chooses (`p3i5-pp-emacs-3.log`, about 08:25).** Emacs 30.1, 40 columns,
  the same way as M-7. A list inside that is broken begins a line of ITS OWN, also after an element that would
  leave room on its line: `((one two)` then ` (a-long-name-here` on the next line, and that list fills its own lines
  (`and-a-third-one-here more)`). A hash table is filled WORD by word, as pp writes it (the data of a form): in a
  table of short pairs `"dd"` ends a line and `4` begins the next; with a value that is broken the key stands alone
  on its line. A list whose head alone passes the width: the head on one line, the element after under it.
- **M-17 — a correction of the spec of `ebded9c8` (the word of the lead, 2026-12-25 after 08:20).** The first spec
  built Q-AE on the way of the page (one element by line) and said so to the lead as a POINT; the lead answered in
  the pane of the tab that the six points of 07:57 stand unless the user answers otherwise. Q-AE is built since on
  the model of `pp` (a line filled; a hashmap a pair by line), as the fourth argument of `format-value`: the
  criteria C-2 and C-3 say it, and the criterion of the atoms is C-4 since (the rows after it moved by one number;
  no round was run under the old numbers).
- **M-18 — the build and its runs before round 1 (`p3i5-rows-1.log` to `-5.log`, `p3i5-client-1.log` to `-3.log`).** The
  code was written in three places: `formatValue` with `whole` and `fill` (`src/editor/api/describe-ops.ts`), the third
  argument of the door (`src/editor/api/eval-ops.ts`), the switch, the command and the print in the module of the REPL.
  The file of rows in the editor of the process: 44 rows, red 13 at its first run (08:35:24), 2 at its second (08:37:10),
  green at its third (08:37:43); every red was a fault of the ROW, read in its log: a parenthesis short in a form, the
  helper of the fill that counted the marker twice on the first line, two expectations typed from an arithmetic that
  took the width of a line for 5m−1 cells (it is 5m), a value that holds a newline (two lines by itself, as before the
  piece), the pattern of a key, a list too short to be broken, `answer()` that answers an object, `[true, "abc"]`, five
  fixed lines. No fault of the code was found there: the formatter wrote by its rule each time. One row was added for
  a mutant (a string wider than the window that holds a quote is written as the door writes it): 45 rows, green (09:30:12).
  The file of the real client: 4 rows, red 3 at its first run (09:23:23: four cells in on the screen, not three; the
  screen trims the blanks of a row; two digits of the nineteenth number on the row of 96 cells), red 1 at its second
  (09:24:05: the row of the input on the screen, and the cursor of the terminal one row lower than the row of the text),
  green at its third (09:24:37). The typechecks: `typecheck:src` exit 0 (08:29), `typecheck:test` exit 2 at its first run
  (two values possibly undefined in the new file of the real client; 08:51), then the three exit 0, 0, 0 (09:22 to 09:27:
  `p3i5-typecheck-src-2.log`, `-test-2.log`, `-all-2.log`). The commits: `21d54e96` (the formatter and its switches),
  `0ac2ef71` (the row V-4 of `variable-page-425`), `093e9f93` (the door), `1e4b5287` (the module and the manual of the
  editor), `eee57530` (the rows), `d8c24e6d` (the two counting files), `a9017201` (C-11 and C-4 of the spec).
- **M-19 — the files around, before the commits (`p3i5-neighbours-1.log`, twenty files; `p3i5-neighbours-2.log`, three).**
  The first run, from about 08:40 under the suite of the engine (the lock was held by another tab): 14 of 20 files exit
  0. Six red: three were the piece's own and were fixed — `tlisp-reference-469` ("no checked line is the one form of
  its line": the entry of the door had no example that calls it with its three arguments), `command-docstrings-429`
  (the list `COMMANDS` did not name the new command in its place) and `description-rules-447` (D5 R1: the docstring of
  the command began with "Turn", which is not an act of the list; it begins with "Toggle" since). Three were red by
  TIMEOUT at 5 s, rows that are not of the piece: `repl-colour-490` (C-2 the terminal client, C-4 the capture, C-4 the
  terminal client), `definition-source-426` (D-8) and `fixed-lines-393` (one row by timeout, then the file did not end
  before the limit of ten minutes: exit 124). The second run (after the three fixes, about 09:10 to 09:22):
  `description-rules-447` green (15 pass); `command-docstrings-429` green but for two rows of S-6 by timeout (`tab-prev`,
  `delete-other-windows`: neither of the piece); `tlisp-reference-469` did not end before the limit of ten minutes (exit
  124: it had taken 438 s in the first run). The five files red by time are run again back to back, on the branch and on a
  copy of main, when the lock is free (M-22).
- **M-20 — the rows seen red on the tree of main (`p3i5-red-first-main-1.log`, 09:27:56 to 09:28:50;
  `p3i5-red-first-main-2.log`, 09:29:47).** A copy of main `2dbfee8d` under `/tmp/l839m/m` (`git archive`, the two files of
  rows copied in, `node_modules` linked), run with `ONE_TREE`. First: 35 of 45 red in the editor of the process and 4 of 4
  through the real client; 10 green on main. Two of the ten claimed a broken value without proving it (the list of a
  hundred written whole; the undo and the clear after a broken value): each proves its setup since. Final: 37 of 45 red
  and 4 of 4; the 8 green on main pin what the piece keeps as it was — the width of the window, a value whose line fits
  (compared with the string the door writes), an error, a hashmap that fits and an empty one, an atom wider than the
  window, a string with a quote wider than the window, the door with one or two arguments (compared whole), `M-:` on one
  line — and say so in their titles. By the reason of the error (`count-red-i5.ts`): 5 × `Undefined symbol:
  tlisp-repl-pretty-print`, 2 × `format-value` refuses its switches, 1 × the door refuses its third argument, the rest
  another value (the line of the door where the row expects several).
- **M-21 — the list of mutants (`mutants-list-i5.ts`; `bun GRADE/839/mutations-i5.ts --check`: 32 mutants, every text found
  once).** V1 to V7 the switch and the command; P1 to P10 the print (the marker counted, a collection alone, an atom
  never handed to the formatter, the cells left, the two switches, the margin, the two calls of the door); F1 to F7 the
  formatter; E1 to E4 the door; M1 to M4 the manuals. NOT in the list: a comment; the branch of `formatValue` that is the
  code of main (its rows are those of `variable-page-425`).
- **M-22 — the evidence of round 1 read (`p3i5-evidence.log`, 09:32:48 to 10:31:17, on `ecb55e29`; its lists
  `p3i5-round-1-rows.log`, `-inventories.log`, `-neighbours-a.log`, `-b.log`, `-c.log`).** 61 files in five lists, each at most
  twenty. Green: the rows (45 and 4), the inventories (`command-docstrings-429` 23, `tlisp-repl-393` 25, `variable-page-425` 32),
  the list a (20 files: all that name the module of the REPL or the two primitives, among them the four that were red by time in
  M-19 — `definition-source-426` 42 pass, `fixed-lines-393` 39 pass, `repl-colour-490` 38 pass — and `eval-435`,
  `description-rules-447`), and the list c (18 files that read a manual). Red: `tlisp-reference-469` (one row: "no successful
  checked line is a call with its 1 required words and 2 of its 2 optional words" — the entry had the call with its three
  arguments inside a `let` only; a plain call was added: commit `528eefbd`; green alone, 30 pass, `p3i5-469-3.log`), and four
  files red by TIME under the walk and the sweep of #900 (the lock was held from 09:24): `adw-flow` (three rows at 5 s),
  `agent-hooks-811d` (two: a hook of before each by time, and a cost of 42 ms asked under 40), `agent-state-manifest-811b` (one
  by time), `files-439` (S-14b by time). None of the four reads a file of the piece. When the lock was free (10:38 to about
  10:50) the eight files red by time ran again on the branch, back to back: 8 of 8 exit 0 (`p3i5-time-red-branch-1.log`).
- **M-23 — the typechecks before round 1 (`p3i5-typecheck-src-3.log`, `-test-3.log`, `-all-3.log`).** Run on `528eefbd`; the
  head of round 1 differs from it by the record alone. Exits 0, 0, 0 (read at 10:53). The logs name no head (F-8).
- **M-24 — three corrections and one saying, after round 1.** (1) M-22: "61 files in five lists" is wrong: the lists hold 2, 3, 20,
  20 and 18 files — 63 (F-7). (2) M-22: `p3i5-469-3.log` names `ecb55e29` because its run (10:32:57 to 10:37:47) was made on the
  working tree with the entry of the reference changed and not yet committed (`528eefbd` at about 10:38): the tree was that commit's
  (F-8). (3) M-23: the three typechecks were started after the push of `528eefbd` (10:50); their logs name no head, and the first log
  that names its tree is `p3i5-typecheck-test-4.head` (the tree of the fixes of the bar, before their commit). (4) F-9: the five lists of
  the evidence ran on `ecb55e29`; the head of round 1 (`65bea10f`) differs from it by the entry of the reference and its built file
  (`528eefbd`) and by the record (`65bea10f`). The green of `tlisp-reference-469` on that entry is `p3i5-469-3.log` (30 pass); the
  files red by time are green in `p3i5-time-red-branch-1.log` (8 of 8). The summary of the evidence carries the five lists only.
- **M-25 — the files the round named and the rows of the bar (`p3i5-bar-1.log`, 11:07:54 to 11:08:42, on the tree of the fixes before
  their commit).** `editor-api-registry` 12 pass and `docstring-reader-448` 10 pass: the frozen list of the API, the count of the
  registry and the reader of the docstrings are green. The rows with the two added and the three titles changed: 47 and 4, green;
  `variable-page-425` 32, `description-rules-447` 15. The two rows added at the bar pin what the piece keeps as it was, so they are
  green on the tree of the round; each proves its setup (the value is wider than the window and the status line is one line; the switch
  is read off after the init file). They are read under the mutants of the walk (the Evidence says which mutant turned each red).
- **M-26 — the rebase (`p3i5-rebased-rows-1.log`, 11:11 to 11:16).** Main moved from `2dbfee8d` to `d5e203bf` (the landing of #900 and
  of the default switch of the engine): 26 commits over 60 files, and TWO files in common with the piece — the manual of the editor and
  its built `tmax.info` — and NO file of code. So the LIGHTER SET is this tab's without asking (the word of the lead of 13:24 on
  2026-12-24, the order of 07:57). The rebase of the 15 commits stopped twice, on `tmax.info` (the built file): each time the file of
  main was taken and BUILT from the merged source; the manual itself merged by itself (no marker). The sha of every commit changed. By
  subject, the old sha and the new: the spec `ebded9c8` → `d3d23af9`; Q-AE on the model of pp `81e7c3ec` → `12578ce6`; the formatter
  `21d54e96` → `1801719b`; the row V-4 `0ac2ef71` → `826745fb`; the door `093e9f93` → `387d2c62`; the module and the manual
  `1e4b5287` → `c884b781`; the rows `eee57530` → `32c9443a`; the counting files `d8c24e6d` → `dff2860b`; C-11 and C-4 `a9017201` →
  `8b086a6a`; the record of the build `ecb55e29` → `1acc1cd1`; the entry of the reference `528eefbd` → `0e4a744f`; the record of the
  evidence `65bea10f` → `9663062c`; the two rows of the bar `0dd93c35` → `45bfbf1a`; the words of the spec `8f2b0548` → `0ef0d9ce`;
  the manual and the comment `d9af6fba` → `b280db0a`. On the rebased head `b280db0a`: the rows 47 and 4, `variable-page-425` 32,
  `tlisp-reference-469` 30, `command-docstrings-429` 23, `tlisp-repl-393` 25 — 6 of 6 exit 0.

## Round 1 — 2026-12-25

- **Head:** `65bea10f`, "docs(specs): #839 p3 item 5 — RECORD-839-repl-long-value: the evidence of round 1 read (M-22) and the typechecks
  before round 1 (M-23)" (before the rebase: `9663062c` after it). **Grader:** glm-5.4[1m] (10:54:32 to 11:05:07).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-10 MET; C-11 MET; C-12 MET; C-13 MET;
  C-14 DEFERRED; C-15 DEFERRED. `GRADE: 9/10`.
- **Coach:** none (the bar at the first round: the loop asks no fix; the answer of the grader is `GRADE/839/round-1/grade.md`).
- **Classes:** (1) the WORDS of a model that was replaced stayed in a criterion, in the manual, in a comment and in three titles (F-1, F-2):
  the spec was changed at 08:27 on Q-AE, C-2 and C-3, and not where the first model was said in other words; (2) a sentence that counts
  commits and examples was not read again against git and the manual after they changed (F-3); (3) two claims of criteria without a row
  (F-4, F-5); (4) numbers and heads of the record and of the summary not read again from their logs after a late change (F-7 to F-9).
- **Fix (at the bar, by the tab; the loop did not ask):** (1) the words: four cells in, under the first element (`0ef0d9ce`, `b280db0a`,
  the titles in `45bfbf1a`); (2) C-13 and Q-AL as git holds them (`0ef0d9ce`); (3) two rows (`45bfbf1a`); the two files of the
  inventories run and green (M-25); (4) M-24.
- **Tokens (bytes / 4):** prompt 21805, spec 8066, verdict 1124, coach 0.

- **M-27 — the mutation walk (`GRADE/839/landing/i5w1-walk.log`, under the lock from 11:17:28 to 11:32:37 on `b280db0a`; the logs of the
  mutants under `GRADE/839/logs/mutations-i5w1/`).** The control green (each file of rows alone: 47, 4, 25, 23 pass). 29 of the 32 mutants
  killed. Three SURVIVED, all three of the manuals and all three by the same fault of two rows: M1 and M2 (the manual of the editor without
  the name of the switch, without the name of the command) and M4 (the third argument of the door spelled `with_object` on the line of its
  signature). The rows searched the section and the entry for a bare name: the name of the switch is held by the name of the command, the
  init file of the manual names the command, and the paragraph of the entry says `with-value` and `object` whatever the signature spells. The
  two rows read since each name as the manual marks it — the switch as "the variable @code{…}" and alone between its quotes in the built file,
  the command as the one that turns it, the signature on its own line and as the built file writes it (`45b6ef69`; the rows green,
  `p3i5-rows-manual-1.log`; `typecheck:test` exit 0, `p3i5-typecheck-test-5.log`). Of the two rows added at the bar (M-25): the row of the init
  file is red under V4 (the command changes nothing) and under P2 (the switch is not read); the row of `SPC e e` is red under no mutant of the
  list: the path it pins (`eval.tlisp`) is the text of main, and its witness is its setup.
- **M-28 — the final rows seen red on the tree of the NEW main (`p3i5-red-first-main-d5e-1.log`, 11:20 to 11:21).** A copy of `d5e203bf`
  under `/tmp/l839m/m-d5e` with the two files of rows copied in: 38 of 47 red in the editor of the process and 4 of 4 through the real client —
  42 of 51. By the reason: 5 × `Undefined symbol: tlisp-repl-pretty-print`, 2 × `format-value` refuses its switches, 1 × the door refuses its
  third argument, the rest another value. The 9 green pin what the piece keeps as it was: the 8 of M-20 and the row of `SPC e e`.
- **M-29 — the trial of the three mutants that survived (`GRADE/839/logs/mutations-t1/`, about 11:34, on `45b6ef69`; a trial, outside the
  lock, by `MUT839I5_ONLY=control,M1,M2,M4`).** The control green; M1, M2 and M4 killed, each by one row: 3 of 3. So 32 of 32.
- **M-30 — the lighter set (`GRADE/839/landing/i5l1-chain.log`, `i5l1-sweep.log`, `i5l1-typecheck-*.log`; under the lock from 11:32:38 to
  11:40:48 on `4150c068`).** The sweep from 11:32:38 to 11:39:46: 69 passed, 1 failed — `tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml`,
  the failure known on main (the sweep of item 4 ended on the same playbook: `i4l1-sweep.log`). The typechecks: `typecheck:src` exit 0 (0
  errors), `typecheck:test` exit 0 (0 errors), `typecheck` exit 0 (0 errors). The head `4150c068` differs from `b280db0a`, where the walk ran,
  by the record alone; the head of the landing differs from `4150c068` by the two rows of the manuals (`45b6ef69`: `typecheck:test` exit 0
  after them, M-27) and by the record and the Status.
- **M-31 — the files that can see both, alone and outside the lock (`GRADE/839/logs/p3i5-evidence-end.log`, 11:41:44 to 12:11:55 on
  `45b6ef69`; its lists `p3i5-end-a.log` to `-f.log`).** 70 files in six lists, each at most twenty, from searches run as written
  (`GRADE/839/make-evidence-end.ts`): the rows of the piece with its two counting files (5), the frozen inventories (6: `editor-api-registry`,
  `chore44-baseline-inventory`, `docstring-reader-448`, `description-rules-447`, `special-forms-428`, `manual-mode-keys-470`), the test files
  the delta of main touched (5), the files that name the module of the REPL or the two primitives (20), those that read a manual (20 and 14).
  69 exit 0 at the first run. The seventieth, `check-content.test.ts`, was red by ONE row by time (the hook without bun on the PATH: 5 s; real
  commits): green alone right after, 39 pass (`p3i5-end-check-content-2.log`, 12:13:00), with the lock free.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** none — main moved under the piece (from `2dbfee8d` to `d5e203bf`: 26 commits) and the delta shares NO file of CODE
  with the piece (two files: the manual of the editor and its built `tmax.info`), so the LIGHTER SET ran by the decision of the lead
  (2026-12-24 at 12:54 and 13:24; the order of 07:57 on 2026-12-25): the sweep once, the three typechecks, and the files that can see both
  alone (M-30, M-31).
- **Sweep:** 69 passed, 1 failed (`eval-47-tabs-viewport-misc.yaml`: the failure known on main, the same in the sweep of item 4). Log:
  `GRADE/839/landing/i5l1-sweep.log`.
- **Mutations:** 32 of 32 killed (29 in the walk `i5w1`, 3 in the trial `t1` after the two rows of the manuals were written again). Logs:
  `GRADE/839/logs/mutations-i5w1/`, `GRADE/839/logs/mutations-t1/`.
- **Typechecks:** src, test, whole: exit 0 (0 errors each), under the lock on `4150c068`; test again exit 0 on the tree of `45b6ef69`.
  Logs: `GRADE/839/landing/i5l1-typecheck-*.log`, `GRADE/839/logs/p3i5-typecheck-test-5.log`.
- **The files that can see both:** 70, of which 69 exit 0 at the first run and the seventieth green alone right after (one row by time). Log:
  `GRADE/839/logs/p3i5-evidence-end.log`, `p3i5-end-check-content-2.log`.
- **The rows:** 51 (47 in the editor of the process, 4 through the real client); 42 seen red in a copy of the new main (M-28), 41 in a copy of
  the old (M-20).
- **Landing:** main is the head that carries the Status of the spec, grade 9 at round 1; the link of the comment on the issue is in the lines of the
  tab (`LISPENV839: LANDED`).
