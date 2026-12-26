# RECORD-862 — the record of the run of the datatable: refile (`R` moves a heading with its whole subtree to a file of the folder set; marked rows together)

The history of the rounds of `SPEC-862-datatable-refile.md`. A section is added after each round, and
a line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-9 | MAJOR | A refile into an EMPTY file that a buffer holds cannot land: `final` needs a count above 1, so the one empty line of that buffer (M-1b: `[1,""]`) gives `held` 1 and the code names the EMPTY range the primitive refuses; the branch that takes `buffer-insert` is never reached | fixed after round 1 |
| F-2 | 1 | C-13 | MINOR | A primitive that fails after the first write throws through the carry: the scan, the marks and the word are never reached, so nobody is told the text is in both places; the failure row reads the two files alone, and the order row records the two disk primitives alone | fixed after round 1 |
| F-3 | 1 | C-13, C-4 | MINOR | A row titled "a file of the rows" files the destination; the carriage-return row's last assertion proves nothing (its source is empty); the rows of a source left alone in a buffer, of the line ends of a kept line, and of a destination in a buffer written with carriage returns do not exist | fixed after round 1 |
| F-4 | 1 | C-17 | MINOR | "No key deletes from a file" stood in the manual before the piece, and `R` takes a subtree out of a file; the section says no word on the narrowing or on `Tab`; the row reads the absence of one sentence alone | fixed after round 1 |
| F-5 | 1 | C-4 | MINOR | `markdown-datatable-text-in` and `-read-only-in` restore the buffer of the view, not the buffer that was current: a door called from another buffer leaves the view current | fixed after round 1 |
| F-6 | 1 | none | MINOR | The docstring of `markdown-datatable-refile-headings` names itself for the cache; three lists are built with `append` in a loop (the files of the set are asked at each key and by every row shown) | fixed after round 1 |
| F-7 | 1 | none | MINOR | M-6 says the green was made again at the head `5f72af32`, which is the commit of the code, not the head; the evidence of C-16 names a log that is not in the folder | fixed after round 2 |
| F-8 | 2 | none (the typechecks) | MAJOR | The record said "the three typechecks exit 0" from bare exit codes read without their names: `r2-typecheck-test2.log` and `r2-typecheck-whole.log` end exit 2 (the type of the parse row was fixed the wrong way, `as unknown[]` on the expected array whose parameter is `string[]`) | fixed after round 2 |
| F-9 | 2 | C-3 | MINOR | The cache of the headings held the last file alone: a file the input names twice (a.md ::, b.md ::, a.md ::) was scanned twice | fixed after round 2 |
| F-10 | 2 | none | MINOR | M-6 still named `5f72af32` and the round-1 section said "M-6 now names the head" (false); the logs M-6 names were written over by later runs, and `s2-inventories.log` holds the red run while the spec names it as the green | fixed after round 2 |
| F-11 | 3 | C-15 | MINOR | When the write of the DESTINATION fails nothing moves, and nothing takes the answer off the history: `M-p` offers a destination that moved nothing | open — MINOR at the bar (9): a line for a later piece |
| F-12 | 3 | C-13, C-14 | MINOR | After a failed write of the destination the status line says "Refiled … (the heading is in both files)": both halves are false; the word is built from the plan, not from the writes | open — MINOR at the bar (9): a line for a later piece |
| F-13 | 3 | C-8, C-9 | MINOR | A source left with the subtree alone is `""` on the disk and `"\n"` in a buffer; the title of its row claims one empty line, its value is two | open — MINOR at the bar (9): a line for a later piece |
| F-14 | 3 | none | MINOR | The log names `s2-pieces-a`, `s2-pieces-b`, `s2-inventories`, `s2-playbook` were taken again by the runs of round 3; a log of a later run takes a new name | fixed after round 3 (the section of round 3 names where the green of each round stands) |
| F-15 | 3 | none (C-20) | MINOR | M-2's "compare by name" matched nothing; the measure stands by the run itself (59 `(fail)`, 1 pass) | fixed after round 3 (the section of round 3 says it; the line of M-2 is not reworded) |

## Measured before round 1

What was measured to write the spec. One line by measure: what was measured, by what command, what
was observed. A sentence that a round finds without a measure is measured in that round: its row
joins this section and names the round. A row is not changed.

- **M-1 — the cost of each step on a file of 5,000 lines, before the design was fixed** (2026-12-25
  at 11:43 and at 11:49; the lock FREE at both, `GRADE/862/logs/m1-lock-at-the-measure.log`;
  `GRADE/862/probes/cost.test.ts` through `scripts/run-bounded.ts`, three calls by line, the logs
  `m1-probe-cost.log`). A file of 5,000 lines and 451,390 bytes, every tenth line a heading (500
  headings), once with a final newline and once without. Observed, in ms, by call:
  - `read-file-content`: 1.4, 1.1, 0.9 (and 1.3, 1.3, 1.3 without the final newline).
  - `string-split` of that text: 1.5 to 3.4 (once 19.6).
  - `markdown-datatable-scan-text`, every heading: 285.8, 165.6, 150.1 at 11:43; 244.5, 157.2,
    136.5 and 424.6, 276.2, 180.3 at 11:49; 133.0, 150.8, 133.3 and 167.6, 173.7, 222.2 without
    the final newline. **The scanner is the cost: 133 to 425 ms for 5,000 lines.** The same scanner
    on 500 lines: 11.0 to 21.1; on 283 lines (the size of the file of the user at the copy of the
    record of #860): 6.7 to 15.1.
  - `string-split` and `string-join` of the whole file (a rewrite of every line): 0.9 to 8.0. A cut
    by `list-slice`, twice, and `string-join`: 0.9 to 2.9.
  - `write-file-content` of the whole file: 1.0 to 8.4. `append-file` of four lines: 0.1 to 0.5.
  - `nth` in a `while` loop over the 5,000 lines: 14.7 to 23.6.
  - In a buffer of that file (5,001 lines by `buffer-line-count`): `buffer-text` 0.1; with the
    split 0.3 to 0.4; `buffer-replace-range` of three lines in the middle, in or out: 0.1 to 1.0;
    at the end of the buffer: 0.1 to 0.2.
  **So the headings of a destination cannot be scanned at each key of the prompt (C-3), and a
  destination at the end of a file no buffer holds is appended (C-9): the rewrite of a whole file
  costs no more than its reading, but it rewrites what it need not.**
- **M-1b — what the buffer of a file holds, and what `buffer-replace-range` takes** (2026-12-25 at
  11:40 and at 11:48; the lock free; `GRADE/862/probes/facts2.test.ts` and `end.test.ts`, the logs
  under `GRADE/862/logs/`). In an editor of the process, a file opened with `find-file-open`:
  1. A file `l0\nl1\nl2\n` is held as FOUR lines by `buffer-line-count` (`l0`, `l1`, `l2`, and an
     EMPTY last line) and `buffer-text` gives `l0\nl1\nl2\n`: **the final newline of a file is an
     empty last line of its buffer.** So `string-split` of a text and of the text of its buffer
     give the same list, and the lines of a file can be cut and joined the same way on the disk and
     in a buffer.
  2. `(buffer-replace-range 1 0 2 0 "x\ny")` on `l0\nl1\nl2\n` gives the lines `l0`, `x`, `y`, `l2`,
     ``: a new text of several lines is split into lines.
  3. `(buffer-replace-range 3 0 3 0 "x\ny")`, an insertion at the START of that empty last line,
     is REFUSED (`Delete position 9 is out of bounds (0-8)`): the line cannot be named.
  4. **An EMPTY range at the very END of a buffer is refused**, on a buffer of nine lines
     (`(buffer-replace-range 9 2 9 2 "\na\nb")`), on a buffer without a final newline
     (`2 2 2 2`), and on the buffer of an EMPTY file (`0 0 0 0`): always `Delete position … out of
     bounds`. The same text at the start of a real line is taken (`(buffer-replace-range 0 0 0 0
     "x\ny")`, `2500 0 2500 0`), and so is a range that is not empty and ends at the end of the
     text (`7 0 9 2`) or at the start of the empty last line (`7 0 9 0`, `9 2`).
  **So the edit of a buffer by the refile never names an empty range at the end of a buffer: when
  the block lands after the last line, the line before is replaced together with it (a range that
  is never empty), and an empty buffer takes `buffer-insert`** (C-9; the defect is under "Out of
  this piece" of the spec).
  5. `length` counts the units of UTF-16 (`(length "a😀")` is 3), the units of the columns of the
     primitives.
- **M-2 — the rows and the playbook are SEEN red on the source of main `d5e203bf`** (C-20; 2026-12-25 at 12:02, at
  13:10 and at 13:22; the lock free; a disposable copy of the tree of `d5e203bf` made by `git archive` under the private
  temp folder of the tab, `node_modules` linked, the file of rows and the playbook of the piece copied into it; through
  `scripts/run-bounded.ts` with the private trio; the logs `GRADE/862/logs/m2-red-on-main-tree-2.log` and
  `m2-red-on-main-tree-playbook.log`).
  1. `test/unit/markdown-datatable-862.test.ts` as it stands at `384db1c5`: **60 rows, 59 red, 1 green.** The one
     green there is `the fixture proves its view`, which proves the fixture and nothing of the piece. The names:
     `m2-red-on-main-tree-2-names.txt`; the compare by name: `m2-red-on-main-tree-2-compare.log` (`rows: 60;
     failed: 59`). Why they are red there: on main `R` is no key of the view, so the prompt never opens — 33 rows
     fail reading the input of a session that is not there, 8 reading its prompt, 5 name the table undefined, 9
     compare a file or a view that did not change.
  2. `tmax-use/tests/datatable-862.tmax-use.ts`: **0 passed, 1 failed**, at its second assertion (`expected the
     prompt of the refile after R`).
  3. A first run, before the rows were corrected (`m2-red-on-main-tree.log`, 59 rows): 58 red and ONE green, the
     cancel row: on main nothing is ever open to cancel, so the row passed without proving the cancel. The row now
     proves that the prompt is open before `C-g` and names the input typed; at `384db1c5` it is red on main.
- **M-4 — the census at the head `384db1c5`**, the head that goes to round 1 (2026-12-25 at 13:29; the searches of
  the spec): the module of the datatable holds 218 `defun` (161 on main: the 57 of the refile, 5 exported), 24 →
  26 `defvar`, 23 → 24 keys of its keymap, 11 → 12 commands; the module of the minibuffer 32 `defun` (none added);
  45 → 46 histories; 2 → 3 tables that answer the two keys of the door; 4 → 5 annotators of the marginalia; the call
  1802 → 1807, the commands 295 → 296 (`test/unit/command-docstrings-429.test.ts`, `tlisp-repl-393.test.ts`); the
  frozen list 329 → 386 lines (+57). The files of the change from `d5e203bf`: fourteen with the spec and the record
  (`git diff --name-status d5e203bf..HEAD`). The rows of the piece: 60 in `test/unit/markdown-datatable-862.test.ts`
  (59 of the criteria and the row of the manual), and one measure in the playbook.
- **M-5 — green at the head `384db1c5`, before round 1** (2026-12-25 from 13:23 to 13:29; the lock free at 13:28;
  the logs under `GRADE/862/logs/`): `test/unit/markdown-datatable-862.test.ts` 60 pass (`piece-run-20.log`, on the
  module of `d379e04e`; the head `384db1c5` adds the playbook alone); the seven files of the pieces in two halves —
  `m5-pieces-a.log` (851, 852, 826, tags-840: 187 rows, 0 fail) and `m5-pieces-b.log` (860, 900, 862: 142 rows, 0
  fail); the ten files of the inventories 148 rows, 0 fail (`m5-inventories.log`); the three typechecks exit 0
  (`m5-typecheck-*.log`); the playbook through the client door of the harness: 1 passed in 6.5 s
  (`e2e-playbook-6.log`; no daemon of the harness is left, read in the table of the processes after each run).
- **M-3 — the census on main `d5e203bf`** (2026-12-25 at 11:45; the searches of the spec): the
  module of the datatable holds 161 `defun`, 24 `defvar`, 23 keys of its keymap and 11 commands;
  the module of the minibuffer 32 `defun`; 45 histories; two tables that answer the two keys of the
  door; four categories with a list of styles; four annotators of the marginalia; the frozen list
  `.chore44-baseline/markdown-fns.txt` holds 329 lines.
- **M-6 — the rebase on main `029398ec`, and the green made again at the rebased head** (2026-12-25
  from 13:56 to 14:06; the lock FREE at 13:56, `bun scripts/heavy-run.ts status`; the logs under
  `GRADE/862/logs/`): main took #839 p3 item 5 (a long value printed over several lines in the
  REPL) while the piece stood at `94d57e28`; the branch was rebased on it. The rebase holds three
  files of counting rows — `command-docstrings-429` and `tlisp-repl-393` take the one command of
  #839 p3 item 5 (297 commands, 1808 callables at the head; main `029398ec` holds 296 and 1803,
  as `d5e203bf` held 295 and 1802) — and the manual `tmax.texinfo` with its `.info`, rebuilt by
  `makeinfo` from the merged source (the same build proven first to reproduce the committed `.info`
  of main byte for byte, from a copy of the source under its own name `tmax.texinfo`). No file of
  CODE of the refile is touched by the rebase; the door of the minibuffer is untouched by the piece.
  The green again at the head `5f72af32`: the counting files 48 pass and the file of the piece 60
  pass (`s2-rebase-counts.log`); the seven files of the pieces 187 + 142 = 329 rows, 0 fail
  (`s2-pieces-a.log`, `s2-pieces-b.log`); the ten files of the inventories 148 rows, 0 fail
  (`s2-inventories.log`); the three typechecks exit 0 (`s2-rebase-counts.log`); the playbook
  through the client door of the harness 1 passed in 5.28 s (`s2-playbook.log`; no daemon of the
  harness left, read in the table of the processes at 14:06).

## Round 1 — grade 7/10, the coach, the fix (2026-12-25)

**The grader:** glm-5.4[1m] (`GRADE/862/kit/round.sh grade 1`; the verifier of #900's kit), the head
`c8b9eec4`, from 14:07:08 to 14:19:39. The prompt: 55,024 bytes ≈ **13,756 tokens** (bytes / 4) — the
spec whole, the reading plan by slices of at most 150 lines, the summary of the live evidence, the
measures of the record. **The answer:** `GRADE/862/round-1/grade.md` — seven findings (F-1 to F-7:
one MAJOR, six MINOR), C-9 NOT MET, C-19 and C-21 DEFERRED.

**The coach** ran before the fix (the rule of the loop), the same verifier, 14:20:28 to 14:29:50:
one line by finding, with the class of each and the members the grader did not name
(`GRADE/862/round-1/COACH.md`, its prompt 41,717 bytes ≈ 10,429 tokens).

**The fix, by class** — `e84e7d11` (the module), `a59a7003` (the rows and the frozen list), `8871c7a2`
(the manual and its `.info`):
- F-1, the class "a buffer at its ends, counted from its line count instead of its text": `final` of
  `markdown-datatable-buffer-splice` counts the last empty line whatever the count (the rule the disk
  half already had), and the empty buffer takes `cursor-move 0 0` before `buffer-insert` — a switch
  does not move the cursor of the buffer it enters, and the insert answers where the cursor of the
  editor is. The row: a refile into an empty file a buffer holds, its flag not saved, the disk still
  empty, one step of undo, `u` giving the empty buffer back.
- F-2, the class "a failure of a primitive inside a door that owns state": a write comes back as a
  value (`markdown-datatable-refile-tried`: nil, or the file and the why) and begins no write after a
  failure; the carry reads the files of the plan again, keeps the marks of the rows still at their
  lines, and says the file that did not take the text. Rows: the failure of each of the four writes
  (the edit of the destination's buffer, the append, the edit of a source's buffer, the write of a
  source), each reading the status line; the order row records the edit of a buffer; the marks row
  and its second refile.
- F-3, the classes "a title claims more than its assertions" and "a behaviour the rows do not cover":
  five titles say what their rows assert; rows for the file of a marked row that cannot be read (the
  marks stay, the answer is not kept), a refusal that asks no primitive of a write, a source in a
  buffer left with the subtree alone (the buffer keeps the final newline the file ended with; the
  disk is written empty), a kept line with its carriage return, a destination in a buffer written
  with carriage returns (the lines of the subtree take the destination's line ends).
- F-4: the manual says "Two keys change a file from the view" and the section of the refile says the
  narrowing and `Tab`; the row reads each phrase; the `.info` built again by `makeinfo`.
- F-5, the class "a helper that puts a fixed buffer back instead of the one it found": the three
  helpers keep `(buffer-current)` and give it back; a row calls the parse from another buffer, with
  the named file in a buffer and on the disk alone.
- F-6: the docstring names the variable of the cache; `markdown-datatable-refile-files`,
  `-file-of` and the names of `-headings` are built with `cons` and `reverse`. The cost of the
  annotation at each key is NOT measured (the coach's sentence, taken as a line of the record).
- F-7: M-6 now names the head the green was read at (its own line says of each log at which commit it
  was taken); the evidence of C-16 in the spec names the log that holds the ten files green.

**The green after the fix** (the head `8871c7a2`; the lock FREE throughout,
`bun scripts/heavy-run.ts status`; the logs under `GRADE/862/logs/`): the file of the piece 71 pass,
0 fail (`r2-fix-piece-9.log`, 29.67 s; the runs that read every red row on the way:
`r2-fix-piece-1` to `-8`); the seven files of the pieces 187 + 153 = 340 rows, 0 fail
(`s2-pieces-a.log`, `s2-pieces-b.log`); the ten files of the inventories 148 rows, 0 fail — the
first run red 2 (the frozen list lacked the helper of the writes, and the count of the callables was
raised by mistake: `markdown-datatable-refile-tried` is a defun of the module and NO callable of the
editor, the count stays 1808) and green again after (`s2-inventories.log`, then
`r2-inventories-2.log`); the playbook through the client door of the harness 1 passed in 6.05 s
(`s2-playbook.log`); the three typechecks exit 0 (`r2-typecheck-src2.log`, `r2-typecheck-test2.log`,
`r2-typecheck-whole.log`; the first src and test runs red on the type of one new row, fixed).

**The census at the head `8871c7a2`:** 219 `defun` in the module of the datatable (+1: the helper of
the writes, not exported), 26 `defvar`, 24 keys, 12 commands; the callables of the editor **1808**
(as at the round-1 head: the helper is not exported); every other count as M-4. The rows of the
piece: 71 (60 + the 11 of the fix).

- **M-6b — a correction to M-6 (the round-2 grader, finding 3):** the logs M-6 names were WRITTEN
  OVER by the runs that followed the fix of round 1 (the same names took the green of the fix; the
  round section of round 1 names those runs and their receipts). What M-6 measured was read on the
  tree whose tracked files are those of `c8b9eec4` but for the record itself; the green of the fix
  stands in the round-1 section's logs (`r2-*`), and the evidence of C-16 is
  `r2-inventories-2.log`. A log of a later run takes a new name.

## Round 2 — grade 8/10, the fix (2026-12-25)

**The grader:** glm-5.4[1m], the head `5fa9161c`, from 15:56:10 to 16:03. The prompt: 62,961 bytes
≈ **15,740 tokens**. **The answer:** `GRADE/862/round-2/grade.md` — three findings (F-8 to F-10:
one MAJOR, two MINOR); F-1 to F-6 read closed, F-7 NOT closed; every criterion MET or DEFERRED, and
8 "because the head does not pass the typecheck of the tests by the tab's own log".

**The findings and the fix:**
- F-8 (MAJOR, the class "a green written in the record without its log read, after a fix that did
  not take" — THE TAB'S OWN): the type of the parse row was fixed the wrong way (`as unknown[]` at
  the call, whose parameter is `string[]`), and the record said "the three typechecks exit 0" from a
  reading of bare exit codes without their names: the receipts BY NAME say `r2-typecheck-src2.log`
  exit 0 and `r2-typecheck-test2.log`, `r2-typecheck-whole.log` exit 2. Fixed: the row types its
  own answer (`as unknown[]` on the ANSWER, not on the expected array); the three typechecks run
  again and each receipt is read by name.
- F-9 (MINOR, C-3): the cache of the headings held the last file alone; a file the input names twice
  (a.md ::, b.md ::, a.md ::) was scanned twice. Fixed: the cache is ONE ENTRY BY FILE while the
  prompt is open (`markdown-datatable-refile-headings-held` walks it); the row goes from one file to
  another and back and counts one read by file. The first store of an entry is made alone (cons asks
  a list for its second argument, and the cache begins nil from the opening of the prompt).
- F-10 (MINOR, the papers): M-6 said the green was at `5f72af32` and the round-1 section said "M-6
  now names the head" — FALSE, M-6 was never changed; and the logs M-6 names were written over by
  the runs after the fix, and `s2-inventories.log` now holds the red run of the first inventory run
  of the fix. Fixed: M-6b (a correction line) says which logs were written over and where each
  measurement stands; the evidence of C-16 in the spec names `r2-inventories-2.log`; a log of a
  later run takes a new name.

**The green after the fix** (the head of this section's commit; the lock FREE; the logs under
`GRADE/862/logs/`): the file of the piece 71 pass, 0 fail (`r3-fix-piece-3.log`); the runs on the
way: the cache's first version held the cons onto nil (6 red, `r3-fix-piece-1.log`), then the row's
own input clearing left the prefix (1 red, `r3-fix-piece-2.log`); the inventories and the typechecks
run again at this head (their receipts read by name), with the playbook.

**The green, as it was read (16:19 to 17:00):** the machine was under the baseline take of the tab
work-713 (the lock `main-baseline 029398ec…` from 16:01, then `WHICH713: #811 piece 5: the suite of
main 029398ec …` from 16:41; the load 117, then 52): the two halves of the datatable files and the
ten files of the inventories were KILLED AT THE BOUND of four minutes in the first pass (the
receipts of `s2-pieces-a.log`, `s2-pieces-b.log`, `s2-inventories.log`, exit 124), so the green was
re-read FILE BY FILE and IN TWO HALVES of five — each run inside its bound even loaded: pieces-a
187 pass, 0 fail (148.66 s, `s2-pieces-a.log`); pieces-b BY FILE — 860: 51 pass (`r3-b-860.log`),
900: 31 pass (`r3-b-900.log`), the file of the piece 71 pass (`r3-b-862.log`, and `r3-fix-piece-3.log`
71 pass, 0 fail before them); the inventories IN TWO HALVES — 99 pass (`r3-inv-a.log`) and 49 pass
(`r3-inv-b.log`, 68.55 s) = 148 rows, 0 fail; the playbook through the client door of the harness
1 passed (18.91 s, `s2-playbook.log`); the three typechecks **exit 0, each receipt read by name**
(`r3-typecheck-src.log`, `r3-typecheck-test.log`, `r3-typecheck-whole.log`). The counts at the head
of the fix: 220 `defun` (+1: `markdown-datatable-refile-headings-held`, not exported), the
callables of the editor **1808** (unchanged), the rows of the piece 71.

- **M-7 — the measures of C-19, made after round 3 at the bar** (2026-12-25 at 17:14 and 17:21–17:29;
  the probes `GRADE/862/probes/c19-copy.test.ts` and `c19-cost.test.ts` through `scripts/run-bounded.ts`
  with the private trio; the logs `c19a-9.log`, `c19b-5.log`, `c19b-6.log`).
  1. **The file of the user, on a COPY** (the file read at `~/Documents/md-journal/tmax-task.md`,
     copied to `~/.cache/tmax-tabs/work-862-refile/c19/`, the copy then copied into the private temp
     folder of the run; the file of the user itself NEVER opened): the heading `### Refile a heading
     to another file #doing` refiled to a file of the same folder set through the door the prompt
     uses. Every line of the copy outside the cut is equal before and after, in its order (the
     blanks above the heading go with it, the trailing blanks of the subtree stay — the cut's own
     shape); the destination holds the subtree at its end with one blank line parting it. The status
     line: `Refiled: 1 heading to refile-target.md`.
  2. **The cost of the whole move on files of 5,000 lines** (a file of 5,000 lines and 451,390 bytes,
     every tenth line a heading, as M-1's file; the move through the door the prompt uses — the Enter
     of the accept carries the check, the writes, the scan of the two files again and the draw; three
     calls by shape): **the destination appended 2.4 s, 11.6 s, 10.9 s; under a heading of the
     destination 10.7 s, 11.6 s, 12.4 s; the destination written whole 10.7 s, 10.4 s, 9.9 s.** THE
     LOCK: the take of the tab work-713 (`WHICH713: #811 piece 5 …`, bound three hours) stood over
     the runs of 17:21–17:29, and its load was on the machine (117, then 52) — **a time read while
     another tab holds the machine is an upper bound** (the rule the record of #691 already names).
     The primitive costs beside are M-1's (the scanner 133 to 425 ms for 5,000 lines): the whole move
     is dominated by the scans of the two files and the draw, and the load multiplied them. A free-
     machine reading waits for a quiet window; the record of the landing names this line as the
     measure of C-19 with its caveat.

## Round 3 — grade 9/10 at the bar (2026-12-25)

**The grader:** glm-5.4[1m], the head `732d7252`, from 17:05:44 to about 17:17. The prompt: 63,939 bytes
≈ **15,985 tokens**. **The answer:** `GRADE/862/round-3/grade.md` — F-1 to F-9 read closed, F-10 NOT
closed (finding 4); five findings, all MINOR (F-11 to F-15); every criterion MET or DEFERRED. **GRADE:
9/10 — the bar is met at the third round.** The loop stops at the first 9: the five findings stay in the
table as lines to read at a later piece; none is fixed here.

**The findings left open (MINOR):**
- F-11 (C-15): when the write of the DESTINATION fails nothing moves and nothing takes the answer off
  the history.
- F-12 (C-13, C-14): after a failed write of the destination the word says "Refiled … (the heading is
  in both files)" where both halves are false — the word is built from the plan, not from the writes.
- F-13 (C-8, C-9): a source left with the subtree alone is `""` on the disk and `"\n"` in a buffer; the
  title of its row claims what its value contradicts.
- F-14 (the papers): the log names `s2-pieces-a`, `s2-pieces-b`, `s2-inventories`, `s2-playbook` were
  taken again by the runs of round 3; the green of each round stands in its own logs — round 1 in
  `r2-fix-piece-9`, `r2-inventories-2`, `r3-b-860`, `r3-b-900`, `r3-b-862`, `r3-inv-a`, `r3-inv-b`; the
  first session's green (M-5, M-6) in `piece-run-20`, `m5-*`, `e2e-playbook-6`; `r2-fix-piece-5.log`
  was never written (its run died before its log opened: `-4` then `-6`).
- F-15 (C-20): M-2's "compare by name" matched nothing (the names in the run carry their describe's
  prefix); the measure stands by the run itself: 59 lines `(fail)` and 1 pass in
  `m2-red-on-main-tree-2.log`.

**The mutation walk, ONCE at the bar** (`GRADE/862/kit/mutations.ts w1`, under the lock from 18:25:10
to 18:30:48 after 55 minutes in the queue; the logs under `GRADE/862/logs/mutations-w1/`): CONTROL
GREEN (the file of the piece alone: 71 pass, 0 fail); **11 of 12 mutants KILLED, 1 SURVIVED — R8.** The
mutants are written from the criteria (`GRADE/862/kit/mutants-list.ts`): the empty answer (R1), a
spelling that names no file (R2), the destination that is the file of a row (R3), the two halves of the
fix of F-1 (R4, R5), a failure answered as a success (R6), the walk's guard (R7), the marks after a
failure (R8), the cache of the headings (R9), the blanks above the heading (R10), the level under a
heading (R11), the refused answer in the history (R12).

**R8 SURVIVED — a real fault, not an equivalent mutant.** The filter that keeps "the marks of the rows
still at their lines" after a failed write was a no-op: a mark was kept whenever SOME task stood at the
marked (file, line) — and a row that moved makes room for another at its old line. No row had a mark
not at its line, so nothing could refuse. **The fix:** a mark survives when the task the scan finds now
at its key carries the NAME of the row that was marked there (`markdown-datatable-mark-still-there-p`,
`markdown-datatable-marks-still-there`); the row: two marked rows in two files, the write of the first
source stands, the second fails — the mark of the row that moved is gone, the other stays. **The way
to it cost four runs of the file** (`r4-piece-1` to `r4-piece-6`): the row's own stub answered a
standing write WITHOUT writing it; the sources are written in the order the rows were marked, not the
order of the view; and the first shape of the helper did not LOAD (point 13 of the learnings of the
tab: a nested binding list lost its closer, the depth by line said "balanced", the loader said no —
`normal.tlisp`: "Expected ')' to close list"; then "let binding must have exactly 2 elements"). The
helper was rewritten as a predicate of one key and a filter. **At the head of the fix: the file of the
piece 72 pass, 0 fail (`r4-piece-6.log`).**

## The second rebase, on main `34904728` (2026-12-26, after the word of the lead at 00:26)

**Why.** At 00:21 the tab posted `DT862: WAITING FOR THE LEAD`: the whole end had been read on `00de7e7c`
(rebased on `0aa3d1a6`), and main moved to `34904728` (#839 p3 item 6, twenty commits) with a delta that
SHARES files of code with the piece. The lead answered at 00:26 in `DT862-ORDER.md`: the tab goes on — the
head the record cites is kept under a name, the rebase is made, the three are resolved as the first time, and
THE WHOLE END IS READ AGAIN on the rebased head.

**Kept:** `00de7e7c` is pushed under `issue-862-before-rebase-2026-12-26`. Everything the sections above
cite stands on that head: the walk w1 and w3, the chain c2, the runs alone a3 and a4.

**What main's delta touched in the files of the piece** (read, `git diff --stat 0aa3d1a6 34904728`): the
module of the datatable — ONE line, an export added (`markdown-datatable-buffers-holding`, which the piece
calls by its bare name inside the module: no row and no call of the piece needs the export); the manual
`tmax.texinfo` (+80 lines: the section of #839 item 6) and its `.info`; the three counting tests. **The three
new callables of main** (`find-definition`, `find-definition-other-window`, `macroexpand-at-point`: three
commands and seven callables) are in no row of the piece — only the two counting tests count the callables.

**The resolutions.**
1. `test/unit/command-docstrings-429.test.ts`: the side of the piece, with the names of #839 p3 item 6 —
   `COMMANDS_OF_839_P3I6` in the list of the commands and `OF_839_P3I6` in the list of all; S-3 names **300
   commands** (292 + 3 + 1 + 3 + 1) and **1815 callables** (1792 + 10 + 1 + 7 + 5); S-4 reads 1815.
2. `test/unit/tlisp-repl-393.test.ts`: ONE line — main's file whole, its count `1815`, and the sentence of
   the piece after the sentence of #839 p3 item 5 (its five callables; its four helpers are defuns of the
   module and no callables).
3. `docs/tmax/tmax.info`: built again by `makeinfo` from the merged `tmax.texinfo`. The build was proven
   first to reproduce the committed `.info` of main `34904728` byte for byte (from a copy of its source
   under the name `tmax.texinfo`), and at the end the final `.info` was compared with a build of the final
   source under its own name: equal.

**A fault of the tab on the way, and its repair.** The first resolution of the REPL test was made by a
script whose pattern ran past the hunk: it took the top of the file (436 lines) for the hunk's first side
and wrote a file of 997 lines with a marker in it. The rebase went on (the tab did not read the file after
the script's `grep` said 2), the damaged file was carried by three commits, and the repair was smuggled
into the commit of the manual (−458 lines). A history so built cannot be read by a reviewer. So the line
was BUILT AGAIN: the branch was reset to the commit of the spec; the seventeen commits were cherry-picked
one by one onto `34904728` (the first and the next six apply clean); the commit of the rows of round 1 was
made by hand (its two real files from the original, the REPL test's one line written from main's whole
file); the manual's commit was made with the two files of the manual alone. **Proofs** (`GRADE/862/session2/`,
the commands in the transcript of the tab): every one of the seventeen commits holds the two counting tests
whole — 557 lines, no marker, one line from main's (the spec commit: main's file untouched); the final
`.info` is the build of the final source; every file of the piece that is not in main's delta is
byte-identical to the kept head `00de7e7c`. The head of the rebased line: `40a1daaa5`. A first proof of
the tab reported all seventeen commits bad: its own read was broken (the shell read `$c:test` as a
parameter); a check that says bad of everything is no check — it was tried on one commit before it was
trusted.

**The whole end again, on `40a1daaa5`, under the lock:** the walk (w4) and the chain (c3: the sweep, the
suite, the typechecks, the compare by name with `ce3bf118`) — their lines are written below when their logs
stand.

**The walk and the chain on the rebased head, and what they found.** The walk (`w4`, under the lock from
03:26:16 to 03:32:53 on `47f5b7b1e`, a disposable copy of HEAD): **every mutant killed, 12 of 12; the control
green (72 pass, 0 fail).** The chain (`c3`, under the lock from 03:32:54): the sweep **70 passed, 1 failed**
(the piece's playbook `datatable-862.tmax-use.ts` PASSED; the one red is
`tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml` at its step "when run inside the tmax repo the github
remote resolves", red on main alone too — the records of #851, #852 and #900 name it); the suite **10,562
pass, 46 fail, 2 errors** in 54 min (524 files; 8 timeouts); **typecheck:src exit 0, typecheck:test exit 2,
typecheck exit 2**; and the compare by name REFUSED the log: "the summary says 46 fail, the log holds 45 fail
lines: nothing is compared".

**The typecheck and the 46th were ONE fault of the tab.** The first resolution of
`test/unit/command-docstrings-429.test.ts` kept the USE of `COMMANDS_OF_839_P3I6` in the list of the commands
and dropped the two lines of main that DEFINE it (the comment and the constant: the first lines of main's side
of the hunk). Bun strips types, so nothing in the rows said it; the typecheck said `Cannot find name
'COMMANDS_OF_839_P3I6'`; and in the suite that file THREW AT LOAD, so its rows never ran — the 46th "fail"
was an unhandled error of that file (the other: an `ECONNRESET` between the rows of SPEC-032). **The per-commit
proof of the line built again counted LINES and MARKERS; it did not ask whether each name the lists spread is
defined.** A second proof was written (`GRADE/862/session2/proof-names.ts`): for every commit of the line,
each `...COMMANDS_OF_*` and `...OF_*` the two lists spread has its `const` in the same file. Run on the second
line it said: **sixteen commits, from the commit of the code to the record, use a name that is not defined**;
only the commit of the spec (main's file) was right.

**So the line was built a third time**, from the commit of the spec on `34904728`: the commit of the code was
REBUILT (its eleven files from the second line, and the two lines of main restored before the list of the
commands: the file then differs from the second line's by those two lines alone); the seventeen others were
cherry-picked one by one from the second line, both proofs green after each. **The proofs of the third line:**
18 of 18 commits — each name the lists spread is defined; 0 of 18 hold a broken counting file (the REPL test
557 lines, no marker, one line from main's). **Its tree is IDENTICAL to the tree of `40a6b56f1`** (the second
line plus the repair: `git diff --quiet` answers nothing), which differs from `47f5b7b1e` — the head the walk
w4 read — by exactly one file and two lines: the comment and the constant of main. No file of code, no row of
the piece, no other file differs. The head of the third line: `e40756fdd`.

**What the two lines change in the readings.** The walk's verdict (12 of 12) was read on a tree that differs
from this one by two lines of a test file of inventories: it holds for the module. The suite of c3 ran with
the counting file broken (its rows unrun); the suite must be read once more on this head, with the sweep and
the typechecks. The compare by hand of the 45 names c3 logged: **23 AS ON MAIN** (in the baseline of
`ce3bf118`), **22 not in the baseline** — all in files the piece does not touch: real-client rows of #290,
#301, #399, #497, #690, #807; the time budget of #840; and whole files that lost rows together (SPEC-032
save-file, Server observability — the file BUG-16 names —, memoryPressure, test-suite contracts). They run
alone on the branch and on a tree of main `34904728` (the run alone a6).

## Evidence — the end, on the head that lands (`d2da09710`; 2026-12-26)

Every line below is read from a log under `GRADE/862/landing/` (the takes under the lock, through
`GRADE/862/kit/under-the-lock.sh`) or `GRADE/862/logs/` (the walk). The head that lands is the third line on
main `34904728` (nineteen commits): its tree is the tree the walk w4 read, plus two lines of main in
`test/unit/command-docstrings-429.test.ts` (the comment and the constant the first resolution dropped).

- **C-21, the mutation run once — every mutant killed.** `w4-walk.log`: on `47f5b7b1e` (under the lock from
  03:26:16 to 03:32:53; a disposable copy of HEAD; 0 tracked files changed): CONTROL GREEN (the file of the
  piece alone: 72 pass, 0 fail); **12 of 12 killed**, no survivor. (The first walk, w1 on `24494005`, had
  one survivor, R8 — fixed at the root; then w3 on `00de7e7c`: R8 killed; w4: the whole walk, every mutant.)
  The mutants: `GRADE/862/kit/mutants-list.ts`, each found once in the module at the landing head
  (`mutations.ts --check`).
- **The sweep once.** `c4-sweep.log`: **70 passed, 1 failed** (494.77 s). The playbook of the piece,
  `tmax-use/tests/datatable-862.tmax-use.ts`, PASSED (7.97 s). The one failure:
  `tmax-use/playbooks/eval-47-tabs-viewport-misc.yaml`, at its step "when run inside the tmax repo the github
  remote resolves" (`has-remote` not found in the eval result) — red on main alone too; the records of #851,
  #852 and #900 name the same playbook at the same step.
- **The full unit suite once.** `c4-suite.log`: **10,585 pass, 45 fail, 10 skip, 1 todo**, 10,641 rows
  across 524 files, in 54m50s (under the lock from 06:07:18 to 07:02:09). **No row of the piece is red** (0
  names of `#862`; 0 in the files of the datatable pieces); the two counting files the rebase resolved
  (`command-docstrings-429`, `tlisp-repl-393`) loaded and passed in the suite. 7 timeouts (2 at 15 s, 2 at
  30 s, 1 at 240 s, 2 at 300 s). The suites of the takes before it, read and not kept as the evidence: c2 on
  `00de7e7c` (10,473 / 100, a loaded machine: 39 timeouts), c3 on `47f5b7b1e` (10,562 / 46 — the 46th the
  counting file that did not load).
- **The compare by name** (`c4-compare.log`, the baseline of main `ce3bf118`, the nearest in the captures):
  **27 AS ON MAIN, 18 NEW, 5 GONE.** Of the 18 NEW: one is `callable-command-details with interactive-only
  excludes stdlib + internal helpers` (the run alone a6: red on the BRANCH and on the TREE OF MAIN
  `34904728` alike, an assertion — the row pins the commands under 300 and the primitive answers 300: a row
  of main at its own bound, not in the baseline; to re-pin on main). The other 17 are the load class of the
  suite (real-client rows of #208, #399, #469, #497, #805, #807, #839, SPEC-448, the contracts of the suite):
  they run alone on the branch and on the tree of main (the run alone a7; its lines follow).
- **The runs alone of the compares before** (on `00de7e7c`, a tree of main `029398ec`): a3 (the 14 names of
  the compare of w1) and a4 (the 77 of the compare of c2) — `a3-alone.log`, `a4-alone.log`: every file green
  alone on the branch except two timing files red ONCE on the branch and green on main (a3), then green on
  the branch and red once on main (a4), then read a third time (a5): `hscroll-497-client` 24/0 on both
  trees; `languages` red on both trees by a 5-second timeout only — no assertion failed on either tree in
  three readings. `save-as-mode-detect` red on both trees (the BUG-77 row, AS ON MAIN in the compare).
- **The runs alone of the third suite** (on `d2da09710`, the tree of main `34904728`): `a6-alone.log`, 26
  runs — 13 files: **12 green on BOTH trees**; `interactive.test.ts` red on both (the row named above).
- **The three typechecks.** `c4-typecheck-src.log`, `c4-typecheck-test.log`, `c4-typecheck-whole.log`: exit
  0 each, read by name (07:02:16, 07:02:37, 07:03:12). Before them on the same tree: `l3-typecheck-*` and
  `l4-typecheck-whole.log` exit 0.
- **The lighter set at the rebased heads** (the tab's own runs, the private trio typed): the file of the
  piece 72 pass (`l2-piece.log` on `00de7e7c`; `r4-piece-6.log` at the fix of R8); the ten files of the
  inventories 99 + 49 pass under the lock (`l1-lighter.log`), 99 + 49 and 48 again after the third line
  (`r4-inv-*.log`, `l3-counts.log`).
- **The content check** at the landing: its line is written below with the push.
- **The GONE 5** (`c4-compare.log`): rows red in the baseline of `ce3bf118` and green on the branch —
  #201 (shell-mode end to end); one row of #301 (a daemon that never answers); one row of #807 (the first
  popup closed by a key of the second); the guard row of BUG-16 (the suite of the daemon under 150 s); the
  row of the killed holder of the lock. None in a file of the piece: rows that chance green in one run and
  red in another; named for the record.

**The run alone of the compare of c4** (`a7-alone.log`, under the lock from 07:10:08 to 07:28:38, on
`d2da09710` and the tree of main `34904728`): **26 runs — 13 files, and EVERY ONE GREEN ON BOTH TREES**
(`alt-chord-399` 40, `at-point-popup-client-807` 9, `completion-at-point-client-807` 13,
`confirm-empty-answer` 14, `frame-terminal-size` 11, `hscroll-497-client` 24, `key-names-448` 14,
`process-ops` 5, `repl-completion-client-839` 10, `repl-long-value-client-839` 4, `scratch-buffer-805` 8,
`test-suite-contracts` 2, `tlisp-reference-469` 30 — the same count on each tree). So of the 18 NEW names
of the compare, 17 were the load of the suite (green alone on the branch and on main), and the eighteenth
is the row of main at its own bound (`interactive.test.ts`, red alone on both trees in a6). **No name red
in the suite is the piece's.**

**A row of main to re-pin — for the lead.** `test/unit/interactive.test.ts`, "callable-command-details with
interactive-only excludes stdlib + internal helpers": the row pins the interactive commands under 300
("207 today", #249); the primitive answers 300 on main `34904728` and 300 on the branch — the bound is
met by neither tree. Not in the baseline of `ce3bf118`: it turned red on main between `ce3bf118` and
`34904728`. The piece adds one command (`markdown-datatable-refile`) to a count that was already at the
bound; the row wants a new bound and a word on main, not in this piece.

### A correction to the lines above on the runs alone (2026-12-26 at 07:40) — THE TOOL OF THE RUNS ALONE WAS BROKEN

**What was wrong.** `GRADE/862/kit/alone-in.sh` set the tree of main for the existence check and for the
first line of the log, but ran the test command WITHOUT changing its working folder: the relative path
`test/unit/<file>` resolved to the file of THE WORKTREE. **So every line "main …" of the runs alone a3, a4,
a5, a6 and a7 is the BRANCH run a second time under the name of main.** Those lines prove the branch alone
(together with the "branch" lines: two runs alone on the branch, both green for every name but one) and
say NOTHING of main. The lines above that read them as "green on both trees" or "red on both trees" are
withdrawn: a3, a4 (the 77 and the 14 names), a5, a6, a7.

**What the fault hid.** The row "callable-command-details with interactive-only excludes stdlib + internal
helpers" (`test/unit/interactive.test.ts`) was read as "red on both trees: a row of main at its own
bound". Measured in a STARTED editor on each tree (the row's own way: `GRADE/862/probes/count-started.test.ts`
in the worktree and in the tree of main `34904728`): **main answers 299 interactive commands, the branch
300.** The row pins the count under 300. **So the row is RED BECAUSE OF THE PIECE**: its one command,
`markdown-datatable-refile`, takes the count from one under the bound to the bound. The piece's row, not a
row of main to re-pin. **Fixed in the piece** (`ec50c1a0e`): the ceiling moves by the one command the piece
adds — 300 under 301 — as it moved at #198 when the surface of the commands grew with a feature landing;
the file: 9 pass, 0 fail (`l5-interactive.log`). The paragraph "A row of main to re-pin — for the lead" is
withdrawn with the rest.

**The tool is fixed** (`alone-in.sh`: the command runs with the tree as its working folder, in a
subshell). **The runs alone of the last compare are MADE AGAIN with the fixed tool** on the head that lands
and on the tree of main `34904728`: every name red in the suite of c4 that is not in the baseline — the 17
of a7's list and the row of the ceiling (now green on the branch by its fix) — each on the branch and on
main; their lines follow under "The runs alone, made again".

**The runs alone, made again with the fixed tool** (`a8-alone.log`, under the lock from 07:31:45 to 07:49:18,
on `60cbc1011` and on the tree of main `34904728`; every name red in the suite of c4 that is not in the
baseline, and the row of the ceiling): **28 runs — 14 files on two trees; 27 green on BOTH trees; one red.**
- Green on both trees, the same count on each: `alt-chord-399` 40, `at-point-popup-client-807` 9,
  `completion-at-point-client-807` 13, `confirm-empty-answer` 14, `frame-terminal-size` 11,
  `key-names-448` 14, `process-ops` 5, `repl-completion-client-839` 10, `repl-long-value-client-839` 4,
  `scratch-buffer-805` 8, `test-suite-contracts` 2, `tlisp-reference-469` 30. The 17 names of a7's list were
  the load of the suite.
- `interactive.test.ts`: **9 pass, 0 fail on the branch (its ceiling at 301, `ec50c1a0e`) and 9 pass, 0 fail on
  main (main's own file, the bound 300, 299 commands).** The two trees hold different bounds and each run
  passed with its own file: **the proof that the fixed tool runs in the tree it names.**
- **The one red: `hscroll-497-client.test.ts` — the BRANCH 23 pass, 1 fail; main 24 pass, 0 fail, in the same
  run.** The row: "#497 — the real client … > tab-rows (a tab: the whole row, as Neovim draws it …)". What it
  received (`a8-alone-branch-hscroll-497-client.test.ts.log`): `no gutter of 4 cells on the row of the cursor;
  the row: "--NORMAL--L1 C1 [text] (Indent Wiki WikiC Ln)"` — the helper read the STATUS LINE as the row of
  the cursor: a frame the client drew before its first screen, a start-up race of the real client. Not a
  wrong cell. Read before it is called chance: the piece changes ONE file of `src/` (the module of the
  datatable) and adds no mode, no key outside its buffer-local keymap, no hook at load and no timer — nothing
  a client's first frame carries; and the file is not the piece's. The readings of that file ALONE on the
  branch, run by run (the "main" lines before a8 were the branch a second time — see the correction above;
  the branch lines are readings of the branch): a3 23/1 (the row `tab-wrap-after-g$`: the same helper, a
  wait that ended on the wrong frame), a4 24/0, a6 24/0, a7 24/0, a8 23/1 (`tab-rows`). **Red twice in
  five readings alone on the branch**, each time a row of the real client's start. **In the full suite of c4
  the FILE of #497 holds seven red rows: five AS ON MAIN** (in the baseline of `ce3bf118`: `tab-ts4-g$`,
  `tab-ts4-zl`, `tab-ts4-zs`, `tab-zl`, `wrap-after-scroll`) **and two NEW** (`tab-g$-cut`,
  `tab-ts4-gM`), which ran alone and are green on both trees (a7: the file 24/0; a8: the file 24/0 on main).
  The row `tab-rows` itself is not among the red of c4. A second reading on both trees is made (a9; its
  line follows).

## The third rebase, on main `f87d1ea5` (2026-12-26)

**Why.** While the second reading a9 waited for the lock, main moved again: forty commits to `f87d1ea5` (#811
piece 5 and the engine went on). **Kept:** `2c67ab3df` (the head of the Evidence above) under
`issue-862-before-rebase-2-2026-12-26`.

**What the delta of main shares with the piece** (read, `git diff --name-only 34904728 f87d1ea5` against the
files of the piece): the three counting tests (`command-docstrings-429`, `tlisp-repl-393`,
`special-forms-428`), `test/unit/interactive.test.ts`, `docs/learnings.md`, the manual and its `.info`. No
file of CODE of the piece (the module, the rows of the piece, the playbook) is touched by main.

**`interactive.test.ts`: the piece's change DROPPED.** The piece had moved the ceiling of the interactive
commands to under 301 (its one command took the count to the bound of 300). Main's #811 piece 5 moved the same
line to under 400 (303 commands today), for the same reason. The piece's one command makes 304, under main's
bound: the file is taken WHOLE as main's (0 lines of diff) and the piece's commit became empty — git dropped
it. The row is main's now.

**The resolutions — on MAIN's side this time** (the second rebase took the piece's side and dropped two lines
of main; main's side as the base makes that impossible):
1. `command-docstrings-429`: main's two lists with the piece's two spreads inserted before their close; S-3
   names **307 commands** and **1830 callables** (main's 306 and 1825, the piece's one and five); S-4 reads
   1830. The names-proof on the file: 62 names spread, none used and not defined; the file's diff from main is
   the piece's two constants, its two spreads and the counts (13 lines).
2. `tlisp-repl-393`: main's file (557 lines) with ONE line changed — its count 1830 and the piece's sentence
   on its four helpers, main's chain of comments kept whole.
3. `docs/learnings.md`: both sides kept — main's 61 lines of new sections, then the piece's section (79
   sections: main's 78 and the piece's 1).
4. `docs/tmax/tmax.info`: built again from the merged `tmax.texinfo`. **A proof that was missing before:** the
   build of main's source did NOT reproduce main's committed `.info` — `makeinfo` SPLIT the file (an indirect
   `.info` and two parts) because the manual grew past its threshold; the committed file is made with
   `--no-split`. With `--no-split`, under its own name, the build reproduces main's committed `.info` byte for
   byte (at the first code commit, at the manual's commit, and at the end: 0 lines differ after the name line).
   The earlier proofs of this record ("byte for byte") held for a manual small enough not to split.

**A fault of the tab on the way, and what it taught.** The first attempt resolved each conflict by a script
and CHAINED the continue after it in one command. One script refused on its guard (it saw the next hunk's
markers and wrote nothing) — and the chain went on: the commit of the rows of round 1 was made WITH THE
CONFLICT MARKERS IN THE FILE. Seen at the next step; the rebase was ABORTED (the branch back at `2c67ab3df`,
kept also on the remote) and made again **step by step: one resolution, one read of the file on disk, then
the continue as its own command.** So the rule of the line: never a chain through a guard.

**The proofs of the rebased line** (21 commits on `f87d1ea5`, head `a95eb08c1`): no marker in the three
counting files at ANY commit; every commit defines each name its lists spread (the names-proof,
`GRADE/862/session2/proof-names.ts`); no file of the piece differs from the kept head `2c67ab3df` except the
files main's own delta touched (and `interactive.test.ts`, now main's); the final `.info` is the build of the
final source. **The judges:** the three counting files 57 pass, 0 fail (`l6-counts.log`); `typecheck:test`
exit 0 (`l6-typecheck-test.log`); `typecheck:src` and the whole typecheck: their receipts follow.

**The whole end is read again on `a95eb08c1`** under the lock — the walk (w5), the chain (c5: the sweep, the
suite, the typechecks, the compare by name with `ce3bf118`), the runs alone of its new names on the branch and
on a fresh tree of main `f87d1ea5`, and the reading a9 of the hscroll file (queued before the rebase; it reads
the branch as it stands when it starts): their lines follow.

**The reading a9** (`a9-alone.log`, under the lock from 08:53:08 to 08:55:32; on `15addeda2` — the take was
queued before the third rebase and read the branch as it stood — and on the tree of main `34904728`):
`hscroll-497-client.test.ts` **24 pass, 0 fail on the branch and 24 pass, 0 fail on main.** The row red once
alone on the branch in a8 (a start-up race of the real client) is green on both trees at its second reading.
The file is not main's delta between `34904728` and `f87d1ea5`: the reading stands for the tree that lands.

**The walk on the head that lands** (`w5-walk.log`, on `15addeda2`, under the lock from 08:58:28 to 09:05:16;
a disposable copy of HEAD; 0 tracked files changed): **every mutant killed, 12 of 12; the control green (72
pass, 0 fail).** The walk has now been read whole on three rebased heads (w1 with the survivor R8; w3, w4 and
w5 with every mutant killed).

**The chain on the head that lands** (`c5-*`, under the lock from 09:05:17 to 10:06:33; its steps read the
files of the worktree, which are those of `15addeda2` — the commits of the record since touch that document
alone, which no test reads):
- **The sweep** (`c5-sweep.log`): **70 passed, 1 failed** (436.43 s). The playbook of the piece,
  `tmax-use/tests/datatable-862.tmax-use.ts`, PASSED (6.35 s). The one failure: `eval-47-tabs-viewport-misc.yaml`
  at its github-remote step, the known row red on main alone too.
- **The full unit suite** (`c5-suite.log`): **10,628 pass, 34 fail, 10 skip, 1 todo**, 10,673 rows across
  525 files, in 53 min 3 s. **No row of the piece is red** (0 names of `#862`; none in the files of the
  datatable pieces); the counting files the rebases resolved hold no red row. 4 timeouts (one each at 30 s,
  60 s, 240 s and 300 s).
- **The compare by name** (`c5-compare.log`, the baseline of `ce3bf118`): **24 AS ON MAIN, 10 NEW, 8 GONE.**
  The 10 NEW are real-client and timing rows in seven files the piece does not touch — #399 (one), #497
  (three: `cjk-zl`, `tab-g$-cut`, `tab-ts4-gM`), #807 (three), #839 item 3 (one), SPEC-423's terminal-client
  row (one), and the dired question of item G (one): they run alone on the branch and on a fresh tree of main
  `f87d1ea5` (the run alone a10; its lines follow). The 8 GONE are rows red in the baseline and green here
  (#201; one of #301; #374; two of #497; one of #807; the cost row of #811; the killed holder of the lock):
  none in a file of the piece.
- **The three typechecks**: `c5-typecheck-src.log`, `c5-typecheck-test.log`, `c5-typecheck-whole.log` — exit
  0 each, read by name (10:05:43, 10:06:02, 10:06:33).

**The run alone of the compare of c5** (`a10-alone.log`, under the lock until 12:02:51, on `325753528` and on
a FRESH tree of main `f87d1ea5`; the fixed tool, each run in its own tree): **14 runs — 7 files on two trees.**
- Green on BOTH trees, the same count on each: `alt-chord-399` 40, `at-point-popup-client-807` 9,
  `completion-at-point-client-807` 13, `confirm-empty-answer` 14, `hscroll-497-client` 24,
  `repl-history-file-client-839` 3. So nine of the ten NEW names were the load of the suite: green alone on
  the branch and on main.
- `languages.test.ts`: **36 pass, 1 fail on the BRANCH and 36 pass, 1 fail on MAIN — the same row on both:**
  "SPEC-423 F2-3 … > F2-3 the terminal client", and on both a TIMEOUT (6023 ms and 5360 ms against its bound
  of 5 s). Red alone on the tree of main too, the same way: **AS ON MAIN.** (The same row was read four times
  before: red once on each tree in turn, by the same bound.)

**So of every name red in the suite on the head that lands, not one is the piece's**: 24 are in the baseline
of `ce3bf118`, nine are green alone on both trees, and the tenth is a row of main that times out alone on
main too.

**A correction to the title of this section.** It names `d2da09710` as "the head that lands". Two rebases
came after it was written. **The head that lands is the third rebased line on main `f87d1ea5`: the code,
the rows and the playbook of the piece are those of `2c67ab3df` (kept on the remote under
`issue-862-before-rebase-2-2026-12-26`), and the record commits made since change that document alone.**
The Evidence that stands for the landing is: the walk w5 (12 of 12), the chain c5 (the sweep, the suite,
the typechecks, the compare) and the run alone a10 — each on the rebased line, each read by its log above.
The suites of the earlier heads (c2, c3, c4) stay as history.

**The landing** (2026-12-26): main had not moved since the third rebase (`origin/main` is `f87d1ea5`, an
ancestor of the head — no rebase, no lighter set); the Status line of the spec says done; the content check
ran at exit 0 just before the push (its line follows); the push is `issue-862:main` without force; the
issue is closed by ONE comment that names what landed and the three points to file. The binary is not
rebuilt and the tab is not closed: the lead does both.

**The content check** (`bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD`, run as its own
command that its exit be the check's own): **exit 0** on `3ab7bd3a4` — 26 commits, no conflict marker and no
raw NUL byte (`GRADE/862/landing/content-check.log`, empty: the check says nothing when all is well). No
subject of the line closes an issue by keyword and none names the issue: the issue is closed by the ONE
comment of the landing. The check ran once more at exit 0 on the commit that carries this line, just before
the push.

**A correction to the line of the landing: how the issue was closed.** The line above says the issue "is
closed by ONE comment". The comment was posted (its first line carries "Closes #862", by the author of the
issue) and the issue stayed OPEN: a comment does not close an issue here — the landing of #900 was the same
(its `closed` event carries no commit). After the comment, the issue was closed by the close command with
the reason completed, at 04:08:45 UTC on 2026-12-26; the state was read right after each act (OPEN after the
comment; CLOSED, completed, after the close). The issue holds ONE comment.
