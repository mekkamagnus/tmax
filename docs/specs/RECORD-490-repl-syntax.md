# RECORD-490 — the record of the run of the REPL buffer gets its colours (#490)

The history of the rounds of `SPEC-490-repl-syntax.md`. One line is added after each round; nothing
that is written is reworded. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-6 | MEDIUM | The row of the unfinished draft types it after prints, where the function never runs: it holds for an implementation that declares the draft too. The criterion's case is the made-again buffer read with an unfinished draft at its prompt (it comes back with `q`). | fixed `937f61bd` and `58e65cc3`, closed round 2 |
| F-2 | 1 | C-5 | LOW | The modified flag and the undo history are not told apart by their rows: the print ends with both reset after the colour, and the paths with no reset (reopen, workspace, the mode by hand) check neither. | fixed `937f61bd` and `58e65cc3`, closed round 2 |
| F-3 | 1 | C-1, C-7 | LOW | A limit of the family of Q-6 is in the code, in no Limit of the spec and in no row: the lines of an entry after its first whole prefix (a line of comment after a whole form; a line that begins with the prompt). | fixed `937f61bd` and `58e65cc3`, closed round 2 |
| F-4 | 1 | C-11 | LOW | The manual says the colours are made each time the buffer is made again, and not that it waits for a key of the mode (Q-5), nor the limit of Q-6. | fixed `937f61bd` and `58e65cc3`, closed round 2 |
| F-5 | 1 | C-3, C-8 | LOW | Two titles say more than their assertions tell apart: "at A, at tlisp-repl and at Enter" (Enter is pressed after A); the print from a file is the first print, into a REPL that has no colour yet. | fixed `937f61bd` and `58e65cc3`, closed round 2 |
| F-6 | 2 | C-2, C-4 | MEDIUM | A line of an input that begins with the text of the prompt and holds only a comment is an entry of its own whose reader reads on into the line of the error of the entry it belongs to: that line is declared in lisp and has no face. The row of round 1 covered the sibling with a whole form on that line only. | fixed `623b492b` and `086799ba`, closed round 3 |
| F-7 | 2 | C-11 | LOW | The form typed at the prompt has no colour until Enter, and neither the Limits nor the manual nor a row says so. | fixed `623b492b` and `086799ba`, closed round 3 |
| F-8 | 2 | C-4 | LOW | The rows of the renderers read one line of an error only: the line of its place is proven by the ranges, not by a frame. | fixed `623b492b` and `086799ba`, closed round 3 |
| F-9 | 3 | C-3, C-4, C-11 | LOW | A line of an input after its first whole form that begins with `=> ` or with `Error: ` is taken for the print: the Limits and the manual named the text of the prompt only. | fixed `a50f5a10` and `4cb1a6bc`, closed after the 9, not graded again |
| F-10 | 3 | C-2, C-11 | LOW | "That line … stays plain" was wider than the code: the lines of the print swallowed with it are declared in `lisp` and the tokenizer reads them (a comment, a number take the colour of their token); they have no face. | fixed `4cb1a6bc`, closed after the 9, not graded again |

## Measured before round 1

Every number is from the head `8f5e4e74` (`main` at the start of the branch), with no change of the
source. The folder is `GRADE/490/look/` (not committed).

- **M1, step a** (`LOOK.md`, `report.txt`, `look-5.log`). As it is, every row of the REPL is one run
  with no code. `(syntax-set-language "lisp")` typed at the prompt, and the mode registered with
  the language `lisp` and the REPL opened again: the screen does not change. A key at the prompt of
  a transcript of 500 lines through the real client, 64 keys in two rounds: without a language
  median 31.6 ms, nine of ten under 49 ms; the fixed lines declared in one range, median 71.3 ms,
  under 194 ms.
- **M2, the reader** (`reader-report.txt`, `reader-3.log`; `reader.test.ts`). `buffer-top-level-form-at-point`
  answers the form and its place at the column after each prompt when the whole buffer is a
  program. With an unfinished draft at the prompt (`TLISP> (+ 1`) it answers `ok` nil for EVERY
  prompt; after `)` was typed once ("Error: Unexpected closing parenthesis at line 1") for every
  prompt for good. A walk of 499 lines with it, one call by prompt: 864 to 1664 ms by round.
- **M3, the function written in a probe** (`walk-report.txt`; `walk-2.log`, `walk-4.log`,
  `walk-6.log`; `walk.test.ts`, nothing of the source changed). With `tlisp-form-complete-p` asked
  of each prefix by whole lines, the ranges are right on: a form of one line and one of several
  lines; an unfinished draft at the prompt; `)` and `(a))` in the transcript; a form whose second
  line begins with `=> ` and one whose second line begins with the text of the prompt; an error
  with a line `   at …`. The cursor and the editor mode are the same before and after. After `q`
  and `tlisp-repl` the ranges are still there (the buffer was not made again). An input of two
  forms on two lines defines both and prints one value; its range covers the first line only.
  - The entries of 499 lines read: 9 to 44 ms.
  - The function whole (the read, the languages, 747 faces one call each): 38 to 60 ms on an idle
    machine (`walk-4`, `walk-6`); 119 to 314 ms in `walk-2`, a run made while the machine was
    loaded.
  - One entry read where it is, and three faces set: 0.1 to 0.2 ms.
- **M4, the key through the real client** (`walk-2.log`, the test J; 501 lines, 250 languages and
  501 faces; 96 keys by state, three rounds): no range, median 31.7 ms, nine of ten under 55.4 ms;
  the fixed lines in one range, median 35.5 ms, under 83.6 ms; the ranges of the design, median
  47.0 ms, under 95.5 ms. The capture of the last state (`walk-J.capture.ansi`): the prompt and
  the marker blue, the form with its tokens, the value plain.
- **M5, step c: the rows shown red on `main`** (`red-on-main-5.log`; `test/unit/repl-colour-490.test.ts`).
  26 rows: 22 fail, each on the assertion of its criterion; 4 hold on `main` by nature (the two
  guards of C-5 and the two rows of C-2 in the renderers). Three earlier runs (`red-on-main-1` to `-4`) had
  rows red for a reason of the test, not of the defect: a name not taken from the fixture, a window too short
  for the transcript, a line counted wrong twice; each was repaired before it was called red. On `main` one
  Enter at 249 entries asks the reader once (the gate of Enter) and sets no face. `typecheck:test`: 0 errors
  on the file (`typecheck-test-2.log`; the first run had three type errors of the test, `-1`).

- **M6, step e: the change in place** (`green-1.log` to `green-5.log`). `green-5`: the 26 rows, 25 pass
  (C-11 waited for the manual, written after). Between `green-1` (15 pass) and `green-5` the rows were
  repaired seven times for a reason of the TEST, not of the change: the rows from a file opened the REPL
  before `SPC l l`; a form of several lines was compared as if each of its lines began with the prompt; the
  faces expected left the error out; the block cursor stood on a compared line; the transcript after a
  fourth entry was counted wrong; "no other cell is blue" is false on a screen where an operator of the
  theme has the colour of the face. ONE defect of the change was found on the way (`debug-colour-1.log`,
  `debug-colour-2.log`): the outputs were painted over the entries in the order of the transcript while the
  list the painter wants has the last entry first, so an error took for its end the line the entry BEFORE
  it begins at. One Enter at 249 entries asks the reader twice and sets two faces (`C-9 on this head`).

- **M7, step e, the rest of the change.** The manual: the section "The REPL of the Editor" in the chapter
  Evaluation of `docs/tmax/tlisp.texinfo`, its `.info` built by `make info` (texinfo 7.3; the only other lines
  of the `.info` that moved are the table of the places of the nodes). `faces.test.ts`, the row `F1-2`: five
  faces. The lead's second answer (04:48): Q-4 DECIDED as its first option; Q-5 put to the user alone
  (`COLOR: QUESTIONS FOR THE USER 1`, posted 04:50).

- **M8, step e, the checks on the tree before the commits** (the logs name `8f5e4e74`, the base: the changes
  were not committed). The 26 files that can see the change, one at a time (`rows-e1.log`): the 26 rows of the
  piece pass; 23 other files pass. `fixed-lines-393.test.ts` had no end in the cap of 240 s there and passes
  alone in 230 s, 39 rows (`alone-fixed-tree.log`: no hang, a file that takes four minutes). Two rows of
  `chore44-baseline-inventory.test.ts` fail (markdown names and the method surface of the editor): the same two
  fail with the source of `HEAD` in place of the source of the piece (`alone-chore44-on-main.log`): failures of
  `main`. The four typechecks: 0 errors (`typecheck-1.log`).

- **M9, the evidence on `88d08584`, and two mutations that lived** (`rows-r1.log`, `typecheck-r1.log`,
  `mutations-r1.log`). The rows of 25 files pass (643 rows); the four typechecks 0 errors; 18 of the 20 mutations
  killed. Two lived, and each named a gap of the rows: m16 (the form found by reading the line of a value): the
  row of C-7 typed `   => 2)` after spaces, where its title said "begins with"; m19 (the function moves the
  cursor): every door that calls the function ends by placing the cursor itself, so the row of C-6 could not see
  a cursor moved. Two rows were written before the grader asked: a form whose second line begins with `=> ` at
  its first cell (C-7), and the mode set by hand on a buffer that has no colour (C-6). The evidence is made again
  on the head that holds them.

## Round 1 — 2026-12-15

- **Head:** `633823b8`. **Grader:** glm-5.4[1m] (codex at its limit: its probe answered with the usage limit).
- **Verdict:** C-1 to C-9 MET; C-11 MET; C-10 and C-12 DEFERRED. `GRADE: 7/10`. Five findings (one MEDIUM,
  four LOW), `GRADE/490/round-1/grade.md`. What it attacked and found holding: the print that comes first on
  a made-again buffer; `buffer-set-languages` given the whole list with the new ranges appended; the three
  logs of the evidence on the head.
- **Coach:** glm-5.4[1m], read whole against the code before any fix (its whole answer is
  `GRADE/490/round-1/COACH.md`; the lines of the table above are its lines):
  - F-1, C-6, MEDIUM, `repl-colour-490.test.ts:320`, `tlisp-repl.tlisp:49-56`: the path of the row stops at the
    guard; write the row of the buffer made again under the draft. Member: the row of the workspace does not say
    that the buffer comes back plain.
  - F-2, C-5, LOW, `repl-colour-490.test.ts:293`, `:307`, `tlisp-repl.tlisp:224-226`: a guard read after a reset;
    read the flag and press `u` in the row of the mode set by hand. No other member.
  - F-3, C-1 and C-7, LOW, `tlisp-repl.tlisp:80-85`, `SPEC-490:74-75`: a limit of the code in no Limit and no row;
    a sentence in the Limits and a row for the line of comment. Members: the manual `:237`; the line that begins
    with the prompt (the coach: a sentence, no row, under Q-6).
  - F-4, C-11, LOW, `tlisp.texinfo:242-244`: a sentence on the remaking wider than its callers; replace it, with
    the doors and the limit. Members: the list of the doors in the spec (design 3) and under Q-5.
  - F-5, C-3 and C-8, LOW, `repl-colour-490.test.ts:215`, `:417`, `:475`: titles wider than their assertions;
    the Enter with no key of the mode before it, a print from a file into a REPL that has its colour, the title
    of the row of the manual. Member: the word `error` met by the noun (`:483`).
- **Classes:** (1) a row that asserts a state the function never ran on, read also from a title (F-1, F-5);
  (2) a guard read after another line of the same command reset what it reads (F-2); (3) a limit of the code
  that neither the Limits nor a row say, and a sentence wider than the code (F-3, F-4).
- **Fix:** `937f61bd` (the code and the rows) and `58e65cc3` (the manual). By class: (1) five rows written or made
  true; (2) the row of the mode set by hand reads the flag and `u`; (3) the sentence of the manual, the Limits,
  the doors. One departure from the coach: the line of an input that begins with the text of the prompt is
  closed in the code, not left as a limit (a limit there made C-8 false for that input). The new rows found two
  defects of the tab's own: a prompt painted twice by a whole read, and the marker of a value without its face
  after a line of comment; both closed in `937f61bd`. The spec is changed in a commit of its own.
- **Tokens (bytes / 4):** prompt 1411, spec 4076, verdict 1490, coach 2707.

## Round 2 — 2026-12-15

- **Head:** `a9b68772`. **Grader:** glm-5.4[1m] (codex at its limit again).
- **Verdict:** C-1, C-3, C-5, C-6, C-7, C-8, C-9, C-11 MET; C-2 and C-4 NOT MET; C-10 and C-12 DEFERRED.
  `GRADE: 8/10`. Three findings (one MEDIUM, two LOW), `GRADE/490/round-2/grade.md`. The five findings of
  round 1 are closed by this verdict: none is named again.
- **Coach:** glm-5.4[1m], with the section of round 1 as its history (its whole answer is
  `GRADE/490/round-2/COACH.md`; the lines of the table above are its lines). A first run of the coach was
  started by the tab WITHOUT that history: it was stopped before it answered and its half-written file is
  `COACH.without-history.stopped.md`.
  - F-6, C-2 and C-4, MEDIUM, `tlisp-repl.tlisp:72-89`: a sentence of the spec wider than the code; narrow
    the sentence and pin the limit with a row, change no code: the text cannot tell that line from the first
    line of an input that holds a form on its next line. Members: the prompt typed alone; two such lines.
  - F-7, C-11, LOW, `tlisp-repl.tlisp:52-56`, `:161-165`: a limit of the code in no Limit, in no row, and
    sentences of the manual wider than the code; a sentence in the Limits, three in the manual, one row.
  - F-8, C-4, LOW, `repl-colour-490.test.ts:299-308`: a title wider than its assertions; the rows of the two
    renderers read the error of two lines. Member: the row of C-2 in the renderers.
- **Classes:** the three classes of round 1 again: a sentence wider than the code and a limit that neither
  the Limits nor a row say (F-6, F-7); a title wider than its assertions (F-8).
- **Fix:** `623b492b` (three rows and one comment of the code) and `086799ba` (the manual). No line of the code
  changed: the tab had a rule in the reader in mind for F-6, and gave it up on the argument of the coach,
  read against the reader. The spec is changed in a commit of its own.
- **Tokens (bytes / 4):** prompt 2131, spec 4273, verdict 904, coach 2494.
- **Correction, before round 3:** the commit of the rows (`623b492b`) carried two type errors of the test file
  (TS2571 in the row of the draft): the tab committed the rows without running the typecheck of the tests
  after them. The builder of the prompt refused the evidence (`typecheck-r3.log`), as it should. The two
  types are repaired in `c13c9851` (`typecheck-test-r3.log`: 0 errors); the evidence of round 3 is made again on
  `c13c9851`.

## Round 3 — 2026-12-15

- **Head:** `40b48522`. **Grader:** glm-5.4[1m] (codex at its limit again).
- **Verdict:** C-1 to C-9 MET; C-11 MET; C-10 and C-12 DEFERRED. `GRADE: 9/10`. Two LOW findings,
  `GRADE/490/round-3/grade.md`. The three findings of round 2 are closed by this verdict: none is named again.
  The loop stops at the first 9.
- **Coach:** none: the round gave 9.
- **Classes:** the class of round 2 (a sentence wider than the code, in the limits of the transcript), on two
  members the rounds before had not named (F-9, F-10).
- **Fix, after the 9 and not graded again:** `a50f5a10` (four rows, no line of the code) and `4cb1a6bc` (the manual). A
  row that pins a limit has no mutation: it is shown by the run (`after9-3.log`: 38 rows pass), and the
  typechecks of the four projects ran before the commits (`typecheck-after9.log`: 0 errors).
- **Tokens (bytes / 4):** prompt 2000, spec 4524, verdict 802, coach none.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. All on the head that lands,
`e0750604` (the branch rebased on `main` `ec0f9ec9`, which moved while the piece was graded: the shas of
the three rounds above are those before the rebase), unless a line says that the source is `main`'s. The
gate: its line is kept for the full unit suite on the source of `main`, for the two sweeps and for the
last measure of the time of a key. The first measure of the time, the rows, the typechecks and the
mutations and the full unit suite on `e0750604` were made by `GRADE/490/end.sh`, which asks the gate
before each of them and throws its line away: it ran its five steps and stopped before the sweep, the
gate being closed at 09:07 (`GRADE/490/end-rebased.log`); the sweep was run apart, behind the gate. The
files alone ran without the gate, each file twice within three seconds, the load falling from 11.74 to
7.88 from the first pair to the last.

- **Full unit suite on `e0750604` (C-12):** 8346 pass, 1 todo, 19 fail; 8366 tests in 445 files; 1147 s.
  Log: `GRADE/490/full-unit-rebased.log`. The 19, by name: #210 confirmation/mediate (8 rows), CHORE-44
  Step 0 (2), Change 11 (2), Change 12 (1), the loading of the bindings of the normal mode (1), BUG-77 (1),
  the help of a primitive of TypeScript (1), #428 the real client in a pseudo-terminal (2 rows), the 150 s
  guard of BUG-16 (1). No other.
- **Why each of the 19 is `main`'s, and what is not shown:**
  1. Sixteen fail alone, the same rows, once with the source of `main` `ec0f9ec9` in place of the source of
     the piece and once on the tree: `GRADE/490/alone-files-rebased.log` (ten files, twenty runs; the tree
     unchanged by every swap).
  2. The full unit suite on the source of `main` itself: the two files of the piece put back to what
     `ec0f9ec9` has (written in `GRADE/490/main-chain-ec0f9ec9.log`), behind the gate (load 7.12,
     `gate-main-ec0f9ec9.log`): 8312 pass, 1 todo, 53 fail; 8366 tests in 445 files; 1218 s
     (`GRADE/490/full-unit-main-ec0f9ec9.log`). Of the 53, 34 are the rows of the piece's own file and its
     row in `faces.test.ts` (red on the source of `main`, as they were shown in step c), and 19 are others,
     by name in `GRADE/490/failures-main-ec0f9ec9.txt`: the sixteen above, one row of #428 (the proof of
     `defun`), one row of #426 (M10) and one row of the order of the keys of a client. Seventeen of the 19
     of this head are among them by name.
  3. Two of the 19 are in no full run of `main` of today, and pass alone on both sides. The second row of
     #428 (`SPC h f, deftest`) fails in the full run of another tab on `eb73925f`, a tree with no line of
     this piece (`tmax.wt-rfc054-adw-base.adw-229880c5/GRADE/r054/full-unit-end.log`: 8299 pass, 23 fail);
     its file passes alone on both sides (19 rows, about 5 s). The 150 s guard of BUG-16 is a bound of time
     on a child run of `server-daemon-hardening.test.ts`, which takes 7 s alone on both sides (7.09 s with
     the source of `main`, 7.86 s on this tree); the file of the guard, `server-test-exit-regression.test.ts`,
     passes alone on both sides (2 rows: `GRADE/490/alone-files-end2.log`). Why the guard failed in the full
     run: at 73.4 s, under its bound, on `allPassed` (`GRADE/490/full-unit-rebased.log`, the block of the
     row): a row of its child run failed under the load of the full run, and the text of that row is in no
     log, for the guard keeps the output of its child to itself. It is not shown on `main`: the one full run
     of `main` of today passes the guard. By the letter of C-12 ("the failures of `main` by name and no
     other") this one failure is not met; the eighteen others are.
  4. The same 16 are 16 of the 17 of a full run of the manuals tab on `d2aa3c0f`: the `main` of that hour
     (`8621a0c3`) and the seven files of #469 piece 3, all under `docs/` and `test/` (manuals, their rows
     and specs), no line of this piece; `tmax.wt-manuals/GRADE/469/full-unit-62.log`: 8310 pass, 1 todo,
     17 fail; the names in `GRADE/490/failures-manuals-469-b.txt`. The seventeenth there, a row of #399
     (K6), is not among the 19 here.
  5. Before the rebase, on `f49f6faa`: 8230 pass, 1 todo, 17 fail (`GRADE/490/full-unit-end.log`), proved
     the same way against `main` `8f5e4e74` (`GRADE/490/alone-files-end.log`).
- **Sweep (C-12):** on `e0750604`, behind the gate (load 6.13, `gate-sweep-rebased.log`): 62 passed, 2
  failed: `eval-27` and `eval-47` (`GRADE/490/sweep-rebased.log`). On the source of `main`, the two files
  at `ec0f9ec9` (written in `GRADE/490/rest-end2.log`), behind the gate (load 5.55,
  `gate-sweep-main-end2.log`): 62 passed, 2 failed, the same two (`GRADE/490/sweep-main-end2.log`). Before
  the rebase the same two (`GRADE/490/sweep-end.log`).
- **Mutations (C-12):** 25 of 25 killed on `e0750604`; the three files as they were after. Log:
  `GRADE/490/mutations-rebased.log`, one log by mutation under `GRADE/490/mutations-20261215-084623/`.
- **Typechecks (C-12):** the four projects (src, test, tmax-use, bench): exit 0, 0 errors, on `e0750604`.
  Log: `GRADE/490/typecheck-rebased.log`.
- **C-10:** on `e0750604`, behind the gate, its line kept (load 7.52, `GRADE/490/gate-time-end2.log`): a
  key typed at the prompt of a transcript of 501 lines through the real client, 64 keys in two rounds:
  median 37.8 ms, nine of ten under 79.1 ms; an Enter that evaluates a form, 230 times: median 29.9 ms,
  nine of ten under 56.2 ms (`GRADE/490/time-end2.log`). The limits are 80 and 200 ms. A first measure,
  an hour and a half before: median 37.1 ms, nine of ten under 72.6 ms (`GRADE/490/time-rebased.log`). The colour is
  the one the head makes (250 languages, 501 faces).
- **The reads of the evidence:** the first (glm-5.4[1m], read only; `GRADE/490/end/read.md`): C-10 PASS,
  C-12 GAPS, `EVIDENCE: GAPS`, four gaps: the sentence on the gate wider than the logs; three failures
  named without a run of `main`; "the 16" for 17; the two of the sweep without a sweep of `main`.
  The second (glm-5.4[1m]; `GRADE/490/end/read-2.md`): C-10 GAPS, C-12 GAPS, `EVIDENCE: GAPS`, five
  gaps, all in the words of the Evidence: four are corrected above (the script did stop before the sweep;
  the load of the files alone; "the same hour"; the tree of the other tab). The fifth was a CAUSE the tab
  gave without reading the log: the guard of BUG-16 was written "a bound of time met under the load", and
  the log says it ended at 73.4 s on `allPassed`. It is written as the log says in 3, and it stands: by
  the letter C-12 is not met for that one failure. The tab asked the lead for the landing (C-12 by the
  letter against one failure under load that passes alone on both sides); the lead's word is in the
  Landing line.
- **Landing:** main `e2d77233` (eighteen commits on `main` `ec0f9ec9`: the piece, its rows, the manual and
  the evidence), grade 9 at round 3, by glm-5.4[1m]; pushed without force, by a fast-forward, `main` not
  having moved since the rebase. By the word of the user "Ship it, with a note": C-12 not met by the letter
  for one failure, said in the comment that closed the issue. Rounds 1 to 3 were all given by
  glm-5.4[1m] (codex at its limit at each probe); the coaches of rounds 1 and 2 also. Under Open after the
  landing: Q-5 (the user's, built as "leave"), Q-6 (a written limit).
