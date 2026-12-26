# RECORD-931 — the record of the run of the word completion: outside Lisp, `C-/` completes with the words of the buffer (#931)

The history of the rounds of `SPEC-931-word-completion.md`. A section is added after each round, and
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
| F-1 | 1 | C-10 | MINOR | The two rules of the command (what a buffer of T-Lisp offers, what every other buffer offers) stood INSIDE the `@example` of its entry in the reference, with their first two lines written twice (`docs/tmax/tlisp.texinfo:4398-4408` at the head of the round) | fixed after round 1, closed round 1 (W-12) |
| F-2 | 1 | C-10 | MINOR | The entry of `completion-at-point-table` lost the words "editor and the names defined in the session that are not callables" (`docs/tmax/tlisp.texinfo:4513-4515` at the head of the round) | fixed after round 1, closed round 1 (W-12) |
| F-3 | 1 | C-8 (the text of its entry) | MINOR | The second example of `string-match-unique` said `("ba" "Bo")` for the flag `(< 1 2)`, which KEEPS the case: the editor answers `("ba")`. The case is folded by a comparison that does not hold | fixed after round 1, closed round 1 (W-13) |
| F-4 | 1 | C-8 (a comment beside the primitive) | MINOR | The comment of the primitive said the case is folded "(the flag nil)"; `false` folds it and `nil` keeps it (`src/tlisp/stdlib.ts:703` at the head of the round) | fixed after round 1, closed round 1 |
| F-5 | 1 | C-6 | MINOR | The comment of the row C-6 of `test/unit/completion-at-point-807.test.ts` said the character typed makes `alpha`; the line was `alphabet alpha` with the cursor at column 4, so it made `alphaa` and the word offered was `alphaabet`. The popup opened, and the row read nothing of what it offered | fixed after round 1, closed round 1 |
| F-6 | 1 | none | MINOR | Four titles of the sections of `test/unit/word-completion-931.test.ts` numbered the criteria of the ORDER, not of the spec: (C-7) was C-6, (C-4) was C-7, (C-5) was C-8 and (C-6) was C-10 | fixed after round 1, closed round 1 |
| F-7 | 1 | none (a line of the record, M-3) | MINOR | M-3 named each number of cost with the log AFTER the one that holds it | the correction is the line "M-3, corrected" below; nothing in the code |
| F-8 | 1 | none (the census of the spec) | MINOR | The census said ONE helper stays in the module (`cap-lisp-buffer-p`); `cap-table-p` is new in the piece too and is not exported | fixed after round 1, closed round 1 (the commit `48663214d` of the census alone: `docs(specs): the census of the word completion says two helpers stay in the module`) |

## Measured before round 1

What was measured to write the spec, on main `1652d5ebd` (2026-12-26 from 19:31). One line by measure:
what was measured, by what command, what was observed. The probes are under `GRADE/931/probes/` and
their logs under `GRADE/931/logs/` (not committed); every run went through `scripts/run-bounded.ts`
by `GRADE/931/one-here.ts`, with a private HOME, TMPDIR and socket (`/tmp/w931-pp7VTY`, made at
19:33; its names are in `.private-folders-of-931.txt`). The lock of the machine was free at 19:31:45
and held by `COMINT908` (taken 19:45:52) while the rows and their neighbours ran after; one file is
not heavy and no lock was taken.

- **M-1 — `Enter` with the popup open, on main, in the insert state** (`GRADE/931/probes/probe-raw.test.ts`,
  its lines `R8` to `R10`, 19:37). A buffer of lisp, `(buffer-lin 0)`, the cursor after `buffer-lin`, the
  byte `0x1F`: the popup opens with `buffer-line`, `buffer-line-count`,
  `buffer-line-matches` and the keys `C-n`, `C-p`, `Tab`, `C-/`. `Enter`: the popup closes, the line is
  cut in two (`(buffer-lin` and `0)`; 4 lines in the buffer), the state stays `insert`. **`Tab` is the key
  that takes the word; `Enter` puts a newline.** The order of the tab named `Enter` in its row 8: Open,
  Q-1.
- **M-2 — what a buffer of Markdown is offered on main** (the same probe, `R8`). A buffer whose major
  mode is `markdown`, `alpha beta alphabet length` on one line and `alph` on the next, the cursor after
  `alph`: `C-/` opens NO popup, and the status line says `Completion at point: nothing matches alph`
  (no name of T-Lisp begins with `alph`; the prefix is `(0 "alph" 4)`: the rule of a name and the rule
  of a word read the same here). For `et` the second group of the order would offer every name that
  holds `et`.
- **M-3 — the cost of a walk of T-Lisp over the matches** (`GRADE/931/probes/probe-speed.test.ts`, `S4`;
  `probe-speed2.test.ts`, `T3`). A buffer of N lines of 17 words, the input searched natively by
  `string-match-spans` with a lookbehind and the class of the letters of every script:
  - recursion by `cdr`, 5,000 lines and the input `the` (20,000 matches): **811.7 ms**; the input `t`
    (25,000 matches): **3,810 ms**; 20,000 lines and `the` (100,000 matches): **9,814 ms**. A list is an
    array to the interpreter: the walk is slower than linear.
  - `mapcar` with a closure that keeps the words seen, 5,000 lines: `the` 72 ms, `t` **186 ms**; 20,000
    lines: `t` 753 ms.
  - the same answers by the builtin `string-match-unique` (the primitive of the piece): 5,000 lines
    and `t`, for the whole source, the least of five: **13.2 ms** (`unit-931-3.log`), **12.4 ms**
    (`unit-931-4.log`) and **10.4 ms** (`unit-931-5.log`) in the runs where the row replaced the first
    line alone, and 49.6 ms in the run after, where the row replaces the whole buffer by the 5,000 lines
    (the log of that run of the file names which). No builtin deduped a list before it (`seq-uniq`, `delete-dups` and
    `remove-duplicates` are not bound; read by `fboundp`).
- **M-4 — facts of the dialect read on the way** (the probes `probe-nil.test.ts`, `probe-arity.test.ts`,
  `probe-raw.test.ts`, `probe-car.test.ts`; written in `docs/learnings.md`):
  1. In `string-match-spans` the third argument is read as given when its type is `boolean`: `nil` (of
     the type `nil`) and an argument not given (`undefined`) keep the case; `false`, or a comparison
     that does not hold, folds it. `(string-match-spans "tma[A-Za-z0-9_]+" "tMax tmax TMAX" nil)` gives
     one span, `[5 9]`.
  2. A pattern of T-Lisp in a file of a module takes four backslashes for one: the module of the piece
     loads with `[\\\\p{L}0-9_]` and its class finds `ö` and `å` (the rows W-4); in a string of
     TypeScript that holds T-Lisp, eight.
  3. `string-match-spans` builds its pattern with the flags `gu` and takes a class of the letters of every script and a lookbehind;
     `string-match-spans-all` builds it with `g` alone: the same pattern answers `(ok nil …)` there
     (`R14`: `[]`).
  4. `(buffer-replace-range 0 0 0 99 text)` replaces the first line alone when other lines follow.
- **M-5 — the new rows on the tree of main** (`GRADE/931/logs/red-on-main-1.log`, 20:37). The tree of
  the run: `/tmp/w931-main-AFlcJi`, a copy made by `git archive 1652d5ebd` at 20:31 with `node_modules`
  linked and the two files of rows copied in (33 paths of the copy in the log; none of the worktree).
  `test/unit/word-completion-931.test.ts`: **21 of the 23 rows red**; `test/unit/word-completion-client-931.test.ts`:
  **3 of the 4 rows red**. The three green on main are the rows that guard what must not change: W-8
  "in a buffer of each mode of T-Lisp the table is the one of the callables", W-9 "a source of names
  that is set alone still offers its names in a buffer of prose" and, through the real client, "in a
  file of Markdown a new word offers nothing" (the status line says the same on main). The red by
  name:
  - W-1 (four rows), W-2, W-3 (two), W-4 (two), W-5, W-6, W-7;
  - W-8 "the functions answer the two sources", "the source of the words answers nil…", "the list of the
    modes of the trigger is the user's…", "the table of the callables stays… after a buffer of prose";
  - W-9 "a source may match its candidates itself"; W-10 (three rows: the primitive is not bound on
    main: `Undefined symbol: string-match-unique`); W-11;
  - through the real client: "alph typed, C-/, C-n and Tab put the word alphabet", "in a file of text
    the popup offers the WORDS of the file", "in the same daemon a file of T-Lisp offers the callables
    after the file of Markdown was completed".
- **M-6 — the rows of the pieces before that move with this one.** `test/unit/completion-at-point-807.test.ts`:
  nine setups of its rows put the cursor on a symbol in the buffer of the fixture, whose major mode is
  `fundamental` (a buffer of prose since this piece), and read the names of T-Lisp: they say
  `(major-mode-set "lisp")` now (what they guard), and the row "the list is settable: set to markdown
  alone, the popup fires in markdown" gives its buffer of markdown a word to complete (`alphabet
  alpha`, the character `a` typed after `alph`); the example of `completion-at-point-functions` in C-9
  answers the two sources. `test/unit/completion-key-905.test.ts`: `atTheWord` says `lisp`; the row of
  the real client that opens the popup in a buffer of each major mode gives the files of Markdown and of
  text a word (`linx`) that completes `lin`, the word the cursor stands on outside T-Lisp.
  `test/unit/command-docstrings-429.test.ts`: `OF_931` names `cap-source-words` and
  `string-match-unique`. The other rows that pin a count or a name are read in the run of the
  neighbours (below, M-7).

- **M-7 — the new rows and their neighbours on the tree of the worktree** (`GRADE/931/logs/`, 20:14 to
  20:53, under the suite of `COMINT908`, which held the lock from 19:45). Green, each file alone, through
  `GRADE/931/one-here.ts`: `word-completion-931.test.ts` **23 pass, 0 fail** (`neighbours-2.log`, the line
  `COST` of that run in the log); `word-completion-client-931.test.ts` **4 pass, 0 fail`;
  `completion-at-point-807.test.ts` **46 pass, 0 fail** (`unit-807-3.log`; in `neighbours-2.log` one row was
  red, C-1 "the default sources answer the table of the callables", run in the buffer of the fixture: it says
  `lisp` now, the tenth setup of M-6); `completion-key-905.test.ts` **18 pass, 0 fail`;
  `command-docstrings-429.test.ts` **23 pass, 0 fail** (in `neighbours-1.log` its two rows were red: the file
  was read before `OF_931` was written, and the title of S-4 said 1834; it says 1836, read by the row:
  received 1836). In `neighbours-1.log` (before the last edits of the rows): `description-rules-447.test.ts`
  15 pass, `chore44-baseline-inventory.test.ts` 7 pass, `editor-api-registry.test.ts` 12 pass,
  `stdlib.test.ts` 21 pass — four files that read the sources and the docstrings, which did not change after;
  `tlisp-reference-469.test.ts` **27 pass, 3 fail in 1,564 s**: the count of the names of the standalone
  (172, read by the row: received 173 — it says 173 now), one row that TIMED OUT at 300 s under the load
  ("the line of an entry agrees with its named form…") and the row of the checked lines, which names a
  `make-process` example that did not end. **The last two were not run again and not read on the tree of
  main: they are nobody's until they are.** The other files of the suite that name the completion at point
  are not run on the head yet (the handoff of the tab names them).

- **M-8 — the neighbours on the head before round 1; two rows that pin a count move with the piece; a fault of the
  tab** (`GRADE/931/logs/near-1.log`, `near-2.log`, `near-3.log`, `near-5.log`, `near-6.log`, `near-7.log`,
  `red-393-main-1.log`; 2026-12-26 from 21:40, the second session of the tab; each file ALONE by
  `GRADE/931/one-here.ts`, no lock taken).
  - The list of the handoff (`rg -l 'completion-at-point|at-point' test/unit`) names 40 files
    (`GRADE/931/landing/n1-files.log`): 15 name the completion at point itself, 3 are inventories, and 22 name the
    popup at a point alone (a module the piece does not touch) or match the word otherwise. The fifteen and the
    inventories that read the sources and the docstrings ran first: twenty files, which is not a heavy run
    (rules/machine.md).
  - Green, each alone (`near-1.log`, `near-2.log`): `command-docstrings-429` 23 pass; `completion-at-point-807` 46;
    `completion-at-point-client-807` 13; `completion-key-905` 18; `find-definition-839` 52; `repl-clear-839` 28;
    `repl-completion-839` 18; `repl-completion-client-839` 10; `repl-history-839` 25; `repl-history-file-839` 29;
    `repl-long-value-839` 47; `word-completion-931` 23; `word-completion-client-931` 4; `description-rules-447` 15;
    `editor-api-registry` 12; `stdlib` 21; `chore44-baseline-inventory` 7. `completion-at-point-807` is green with
    all its 46 rows now: its row C-1 "the default sources answer the table of the callables", red in
    `neighbours-2.log` (M-7), says `lisp` in its setup on the head.
  - **`tlisp-repl-393.test.ts` was RED on the head** (`near-2.log`: 24 pass, 1 fail; again in `near-4.log` before the
    fix): its row pins the count of the callables, 1834; the head answers 1836. Green on a copy of main
    `1652d5ebd` (`red-393-main-1.log`). It is a row that moves with the piece, as M-6 says of its twin in
    `command-docstrings-429`: it says 1836 now and its comment names the two names of the piece; 25 pass
    (`near-5.log`).
  - **`vectors-reader-440.test.ts` was RED on the head** (`near-6.log`: 24 pass, 1 fail): its row S-24 pins the
    count of the names the standalone binds, 172; the head answers 173, since `string-match-unique` is a builtin
    of the stdlib. The file is NOT in the list of the handoff; it was found by `rg -n '\b172\b|\b1834\b' test`.
    It says 173 now and its comment says why (`near-7.log`).
  - **A correction of M-7** ("The other files of the suite that name the completion at point are not run on the head
    yet"): a file is a neighbour by what its rows READ. The files that read a frozen list of the names or count the
    callables ran too (`near-7.log`, and `near-8.log` for the one that was red there): `vectors-reader-440` 25
    pass; `at-point-popup-807` 37; `at-point-popup-client-807` 9; `markdown-datatable-851` 49;
    `agent-state-manifest-811b` 39 pass alone (`near-8.log`; in the batch, 38 pass and 1 fail by its own bound:
    below); `interactive` 9; `scratch-buffer-805` 8. The other files of the suite are read by the full unit suite of
    the chain at 9.
  - `markdown-module-boundaries.test.ts`: RED on the head (`near-1.log`: 3 pass, 2 fail: AC11.1 and AC11.2, the
    modules `datatable`, `src` and `tags` of Markdown), red by the same two names on a copy of main `1652d5ebd`
    (`red-393-main-1.log`) and both in the baseline of main `f87d1ea52`: **AS ON MAIN**. The piece touches no
    module of Markdown.
  - `tlisp-reference-469.test.ts`, alone on the head (`near-3.log`): **30 pass, 0 fail in 438 s**. Its two rows that
    were red under the load of the suite of another tab (M-7: "the line of an entry agrees with its named form",
    which TIMED OUT at 300 s, and the row of the checked lines) are green alone: they were red by their own bound
    under a load, not by the piece. **The count of the names of the standalone is moved in the two files that hold
    it**: here (173, by the first session) and in `vectors-reader-440` (below).
  - `agent-state-manifest-811b.test.ts`, in `near-7.log`: 38 pass, 1 fail — its row "agent-of-terminal > C-5, C-6
    the program is the identity: a terminal whose family runs claude answers {id, agent, status, label, folder,
    alive, title, output-ago}…" timed out at its own bound (16 s) "waiting for the prompt of the shell". The name is
    NOT in the baseline of main `f87d1ea52` and the piece touches nothing of the agents. By the order it runs alone
    on both trees before it is called new (`near-8.log` on the head, `red-811b-main-1.log` on a copy of main
    `1652d5ebd`): **green alone on both trees — 39 pass, 0 fail on the head in 88 s (`near-8.log`) and 39 pass,
    0 fail on the copy of main in 85 s (`red-811b-main-1.log`).** The row was red by its own bound under the load
    of the runs of other tabs (DT853 and COMINT908 ran files of theirs at the same minutes); it is not new.
  - **The fault of the tab.** The first run of the neighbours was a take of the lock for the 40 files (`n1`, in the
    queue at 21:29:41, first of it). The inner script its launcher wrote named `$NAME`, which nothing sets there:
    `set -u` stopped it at its first line under the lock, taken at 21:35:13 and given back after 82 ms; nothing ran
    (`GRADE/931/landing/n1-neighbours.log`), and the place in the queue was lost (the walk and the chain of `DT853`,
    arrived after, went ahead). The launcher is corrected, and every launcher of the kit is read by
    `GRADE/931/probes/read-inner.sh` before a take is typed (the inner script generated with the take line cut out,
    and every variable it names checked): the same fault was found in the launcher of the chain (`$CLONE`) before
    any take. The lessons are 10 to 13 of the section of this tab in `docs/learnings.md`.
- **M-3, corrected (after round 1, finding F-7; M-3 above is not reworded):** the three numbers of cost are in
  `unit-931-2.log` (13.2 ms), `unit-931-3.log` (12.4 ms) and `unit-931-4.log` (10.4 ms), read by `rg -n '#931
  COST' GRADE/931/logs/unit-931-*.log`; the 49.6 ms is in `unit-931-5.log`. M-3 named each of the first three with
  the log after the one that holds it.

## Round 1 — 2026-12-26: grade 9 (the bar: the loop stops at the first 9)

- **Head:** `3979ea168`, `docs(specs): the record of the word completion — M-8: the neighbours on the head before
  round 1, the two rows that pin a count, a fault of the tab; four lessons`. **Grader:** glm-5.4[1m] (headless, read
  only; `GRADE/931/round-1/grade.log`: start 21:57:07, end 22:03:45, exit 0). The prompt is
  `GRADE/931/round-1/prompt.txt` (46,353 bytes): the spec whole, the measures M-1 to M-8 of this record, and the
  summary of the evidence `GRADE/931/round-1/SUMMARY.md` (27 files of rows, each alone; the Markdown boundaries
  named as on main alone).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET (finding 5 MINOR); C-7 MET; C-8 MET; C-9 MET;
  C-10 MET (findings 1 and 2 MINOR); C-11 MET (`red-on-main-1.log`: 21 of 23 rows red and 3 of 4, by the names of
  M-5); C-12 at 9. `GRADE: 9/10`. The grader wrote: "All are MINOR: the code and the rows meet C-1 to C-11, and
  what remains is text."
- **Coach:** `none` (a round at the bar: the loop stops at the first 9).
- **Classes:** prose of an entry put inside its example by an edit of the first session, two lines of it doubled
  (F-1); a sentence of an entry cut in the middle (F-2); an example whose flag is read backwards (F-3, with the
  comment of the primitive: F-4); a comment of a row that described another setup than the row's (F-5); the titles
  of a file numbered after the order and not after the spec (F-6); a number named with the wrong log (F-7); a
  census that counts one helper where there are two (F-8). Nothing in the logic of the code.
- **Fix after round 1 (the tab), by class:**
  - F-1 and F-2: the two rules are prose of the entry of the command again, before its `@example`, each line once;
    the entry of the table says "every callable of the editor and the names defined in the session that are not
    callables". The row that sees it is new, W-12 (`test/unit/word-completion-931.test.ts`).
  - F-3 and F-4: the examples of `string-match-unique` are three — no flag; `(< 1 2)`, `("ba")`; `(< 2 1)`,
    `("ba" "Bo")` — and the comment of the primitive says "the flag `false`; `nil` and no argument keep the case".
    The row that sees it is new, W-13: each example line of the entry is read by the editor.
  - F-5: the row C-6 of `completion-at-point-807.test.ts` sets its line to `alphabet alph` with the cursor at its
    end, so the character typed makes `alpha`; the row reads the rows of the popup: `["alphabet"]`.
  - F-6: the four titles say (C-6), (C-7), (C-8) and (C-10).
  - F-7: the line "M-3, corrected" above. F-8: the census of the spec, in a commit of its own.
  - `docs/tmax/tlisp.info` is built again from the edited source by `makeinfo --no-split` OUTSIDE the tree
    (`/tmp/w931-mi-L3IxmA`), after the tool was proven to build the committed `.info` of the head from the
    committed source, byte for byte (`PROVEN`, the compare of the two files).
- **The rows after the fix, each file alone** (`GRADE/931/logs/`, under a load of 50 to 65: other tabs hold the
  lock and run files of theirs): `word-completion-931.test.ts` **25 pass, 0 fail** (`after-r1-3.log`);
  `completion-at-point-807.test.ts` 46 pass and `completion-key-905.test.ts` 18 pass (`after-r1-1.log`). The two
  new rows SEEN RED on a disposable copy of the head of the round, the file of rows copied in
  (`one-on-tree.ts`): W-12 by the prose inside the example and W-13 by the example that answers `("ba")`
  (`red-r1-rows-3.log`, `red-r1-rows-4.log`: 23 pass, 2 fail on `3979ea168`).
- **The commits of the fix:** `538d79ed4` (`fix(completion): after round 1 (grade 9): the eight findings of the
  text, the comment and the rows fixed; two rows read the entry of the command and the examples of the primitive`)
  and `48663214d` (the census of the spec, a commit of its own). The typechecks on the fixed tree:
  `typecheck-src-4.log` and `typecheck-test-6.log`, exit 0.
- **The readers of the reference after the fix, each file alone** (`after-r1b-1.log`, 22:21 to 22:27, under a load
  of 65 to 95: the chain of `COMINT908` ran the full suite under the lock): `command-docstrings-429` 23 pass;
  `word-completion-client-931` 4; `description-rules-447` 15; `stdlib` 21; `editor-api-registry` 12;
  `chore44-baseline-inventory` 7; `tlisp-repl-393` 25; `vectors-reader-440` 25. **`completion-at-point-client-807`
  was red by its two rows of TIME** (11 pass, 2 fail, in 124 s where it took 46 s green at 21:41): "the pause is the
  delay" (expected under 1,600 ms, received 2,120) and "the budget: a key with the popup open adds less than 20 ms
  … at 500 rows" (timed out at 44 s waiting for the popup). Nothing of that file changed in the fix; the rows are
  red by their own bound under the load. They are read again alone and in the suite of the chain: the end, below.
- **A fault of the tab, in the fix:** the two new rows as first written were red by their OWN fault (the entry of
  the command is `@deffn Command`, not `@deffn Function`; a list of strings evaluated as a call): the first red
  (`red-r1-rows-1.log`) proved nothing about the text. The rows were corrected and seen red again on the copy, by
  the text; then green on the fixed tree. And a batch of nine files ran NOTHING for ten minutes: the names of its
  two logs were taken by runs before it, and the runner refuses a log that is there (`after-r1-2.out`,
  `after-r1-4.out`): a log is named for the run that is started, after a look at the names that are taken.
- **Tokens (bytes / 4):** prompt 11588, spec 3293, summary 2517, verdict 1155, coach 0.

## The end — 2026-12-27 (the walk of the mutants, the chain, the runs alone, the landing)

Every log is under `GRADE/931/` (not committed). Each number is read from its log.

- **The heads.** The walk and the chain ran on `0fab8f152`, the head after round 1 and its fixes. Two commits came
  after them and before the runs alone: `8813bd87b` (`test(help): two rows of the pages move with the word
  completion …`) and `8ea6bf064` (the decisions of the user in the spec). Neither touches the code, a manual or a
  row of the piece: the walk is not made again (its files of rows and its files of mutants are as they were), and
  the two rows that moved are read alone below.
- **The walker was proven first** (`logs/mutations-trial-1/`, 2026-12-26 at 21:59, a disposable copy of
  `3979ea168`): the control green in its four files (23, 4, 46 and 18 rows); the mutant `A1` killed by three rows.
- **The walk `w1`** (under one take, 00:19:11 to 00:51:45; `landing/w1-walk.log`, `logs/mutations-w1/`): the
  control green in the four files (25, 4, 46 and 18 rows); **every mutant killed, 33 of 33**. The list is
  `GRADE/931/mutants-list.ts`: A 1 to A 5 (the match of the words), B 1 to B 5 (the buffers of T-Lisp), C 1 to C 4
  (the sources and the tables), D 1 to D 5 (the word before the cursor), S 1 to S 8 (the primitive), T 1 to T 6
  (the texts; T 4 to T 6 were added after round 1, for the rows W-12 and W-13). **The logs were read again by
  `GRADE/931/read-walk.ts w1`, independently of what the runner said:** 106 runs (4 of the control, 102 of the
  mutants), none not whole, none not loaded, no timeout, and every red name the title of a row of one of the four
  files; each mutant has a run that ended whole, in an editor whose bindings loaded, with a red row. The fewest
  rows that kill a mutant is 1 (A 4, D 3, D 4, D 5, S 1, S 2, S 5, S 6, T 1, T 2, T 4, T 5, T 6); the most is 31
  (B 1). The disposable copy is gone after the walk; the worktree was never dirtied.
- **The chain `c1`** (under one take, 00:51:45 to 01:50:25; `landing/c1-chain.log`; the load was under 10 when it
  began). Each step is read from ITS OWN log:
  - **The sweep** (`landing/c1-sweep.log`, 00:51:45 to 00:58:52): **71 passed, 1 failed** (425.74 s); its last
    line is `# exit 1`.
  - **The full unit suite** (`landing/c1-suite.log`, 00:58:52 to 01:48:43): **10,780 pass, 33 fail, 10 skip, 1
    todo; 10,824 rows across 531 files in 2,990 s**; its last line is `# exit 1`.
  - **The typechecks** (01:48:43 to 01:49:47): `landing/c1-typecheck-typecheck:src.log`,
    `-typecheck:test.log` and `-typecheck.log`, each `typecheck … exit 0` in the log of the chain.
  - **The compare by name** (`landing/c1-compare.log`): the baseline of main `f87d1ea52`, the nearest ancestor of
    `1652d5ebd` that has one; the tree of the runs alone a REAL clone at that sha, its head printed in the log of
    the chain (`the tree of the compare: …/l931m/m; its HEAD f87d1ea527b41308d1aaeabcb21b3cd6828b6eea`). **20 AS ON
    MAIN, 13 NEW, 13 GONE**; 14 names ran alone on the tree of main: 1 red there too (the daily note of #374: AS ON
    MAIN, ALONE), 12 green there, and 2 could not be matched by their pattern on that tree.
- **The sweep's one failure is #344** (open since 2026-11-24): `eval-47-tabs-viewport-misc.yaml`, the step `when
  run inside the tmax repo the github remote resolves`. `browse-git-github-remote` reads the `config` of the folder
  a linked worktree's `.git` names, which is not there. The same step failed in the sweep of #907 (71 passed, 1
  failed) and in those of the tab of #811, and #907 landed with it; this piece touches nothing of that function. The
  **The playbook ALONE** (under the lock, 03:56:12 to 03:56:31): in this worktree **0 passed, 1 failed**, by that
  step alone (`logs/a2-eval47-branch.log`); in a PLAIN clone of main `1652d5ebd` whose origin is the GitHub URL
  **1 passed** (`logs/a2-eval47-main.log`). The first line of each log names its tree, its kind and its head.
- **The 13 GONE** are names red in the baseline of `f87d1ea52` and green in the suite of the branch (rows of the
  real client, of the REPL and of the hscroll among them): a baseline is a measure under its own load, not a gate.
- **The 33 red of the suite, by name:**
  - **20 AS ON MAIN:** 19 in the baseline of `f87d1ea52` (among them the two rows of the boundaries of the modules
    of Markdown) and the daily note of #374, red alone on the tree of main too.
  - **2 are the piece's own, and they are moved** (`8813bd87b`): `SPEC-428 S-7 and S-8 … S-8 the page of
    apropos-documentation for `form` is the record of main and fourteen rows` and `… S-8 of the 47 pages of the
    record of main …`, both in `test/unit/special-forms-428.test.ts`. Red in the suite (the first by `same: false`
    at its line 750: the page has one row more than the record, `[cap-source-words]`, whose docstring says "the
    list form of the dynamic abbreviation"; the second at its line 884: the page of `helpgrep-run defun` holds one
    line of the manual more, the paragraph of the names offered being wrapped again); red alone on the branch
    (`logs/alone-c1-1.log`: 17 pass, 2 fail); green alone on the tree of main (the compare: exit 0, twice). The
    first row is in the map of the rows of #851 with the first line of its docstring read from the module by
    `GRADE/931/probes/fix-428.ts`; the second line is read apart in the chain of the replaces, as those of #805 and
    of #839. **After the move the file is green alone: 19 pass, 0 fail** (`logs/fix-428-3.log`); the typecheck of
    the tests after it: `typecheck-test-7.log`, exit 0.
  - **11 are rows of the real client or of time.** Nine were GREEN ALONE ON THE TREE OF MAIN under the lock (the
    compare): `#301 … the banner is drawn over a minibuffer with a candidate list`; `#426 … THE PROOF (M10) …` and
    `#426 … on the page of a function of TypeScript …`; `#497 … tab-ts4-zl …` and `#497 … wrap-after-scroll …`;
    `#807 piece 2 … the pause is the delay`; `#839 piece 3, item 5 … C-12 c the workspace holds the lines of the
    value …`; `#840 … the budget > on the synthetic buffer the recolour of the edited line …`; `RemoteEditor
    socket-drop fail-fast … on socket close, isConnected -> false …`. Two the compare could not match by its
    pattern on that tree, so their run alone was not made there: `#208 … a filter that throws … (attempt 2)` and
    `#807 piece 2 … the session: a stale C-/ closes the popup of its own frame …` (a row of the file that is this
    piece's neighbour). **On the branch, each file ALONE, all eight GREEN** (`logs/a3-files.log`, 03:57 to 04:01,
  the load 15 at the start and 7 at the end, no lock taken: eight files are not a heavy run):
  `completion-at-point-client-807` 13 pass; `process-ops` 5; `remote-editor` 2; `markdown-tags-840` 52;
  `reconnect-tui` 19; `definition-source-426-real` 2; `hscroll-497-client` 24; `repl-long-value-client-839` 4.
  **The two that were not matched, ALONE on a copy of main `1652d5ebd`** (under the lock, `logs/a2-on-main.log`):
  `completion-at-point-client-807` 13 pass and `process-ops` 5 pass. So each of the eleven is red inside the suite
  under a load and green alone on both trees.
- **A fault of the tab in the run under the lock.** `a2` was to run four steps under one take. It took the lock at
  03:55:32 and **its first step ran NOTHING**: the inner script its launcher wrote named `/usr/bin/cat`, which is
  not on this machine (`cat` is `/bin/cat`), and the step ended at once (`the files exit 2 … at 03:55:32`). The
  take itself ended 0, the exit of its last line: read from ITS OWN line, the step had failed. The other three
  steps stand (the two files on a copy of main; the playbook twice). The eight files were run then without the
  lock, the load being low. The reader of the inner scripts (`probes/read-inner.sh`) read their variables and not
  their programs: it reads every program named by its path now, and was seen to refuse the old text (`/usr/bin/cat:
  NOT ON THIS MACHINE`) and to accept the corrected launcher.
- **A fault of the tab, found by the chain.** `special-forms-428.test.ts` was in the list of forty of the handoff
  and among the twenty-two the tab set aside (M-8) as naming the popup at a point alone or the word otherwise. Two
  of its rows count what this piece adds. The tab had cut the list by a word the files name; a list of neighbours
  is cut by what the rows READ, and a row that counts pages, rows of documentation or matches of a word in the
  manuals reads every piece that adds a name or wraps a paragraph. The full suite under the lock found what the cut
  had hidden; the lesson 12 of `docs/learnings.md` says less than this, and the end of this piece says it here.
- **Without the lock, under a load of 100, the same nine files "alone" say nothing** (`logs/alone-c1-1.log`,
  01:53 to 02:07: the chain of `COMINT908` held the lock and ran its suite): red by OTHER rows than in the suite
  (the real client of #301: 7 red there, 1 in the suite; the hscroll of #497: 3 there, 2). A row of time is red by
  its own bound under a load, whichever the code; the runs alone that count are made under the lock (`a2`: it was
  first queued as `a1` at 02:09 and its waiter was stopped by its pid at 02:11, before it took the lock, to add the
  two files on a copy of main; `landing/a1-alone.log` ends `take exit 143`).
- **The rebase before the landing** (2026-12-27 at 04:05). Main had moved by the landing of #908: `1652d5ebd` →
  `f3f3c5e84`, twenty-five commits. **The delta of main and the piece share NO file of code** (nothing under
  `src/`): they share the two manuals (their sources and their built `.info`) and two files of rows that pin counts
  of names (`command-docstrings-429.test.ts`, `tlisp-repl-393.test.ts`). So the LIGHTER SET is the tab's (the
  order; the measure of the lead of 2026-12-23 for #811 piece 1b). The branch was rebased on origin/main
  `f3f3c5e84`: fifteen commits, renamed; by their subjects, the old name → the new:
  - `8d516e02b` → `bb628b319` (the spec and the record before round 1); `162f1f9fa` → `cbd200992` (the code);
    `3ec37a099` → `265710d19` (the rows); `34069fcd8` → `e3bf6dbdc` (the manual);
  - `d6812908b` → `f04b9f4ea` (the two counts); `3979ea168` → `760ab2df1` (M-8, the lessons); `538d79ed4` →
    `b0230299e` (the fix after round 1); `48663214d` → `11d3738ce` (the census); `4c23dc278` → `57f8abf38` (the
    record of round 1); `0fab8f152` → `ac44537ba` (the Status of F-8);
  - `8813bd87b` → `8743655ec` (the two rows of the pages); `8ea6bf064` → `cdf365d24` (the decisions in the spec);
    `159d46c31` → `5a4237208` (the end, the Evidence); `700f2db84` → `1d5eb3e74` (the Evidence names `a2`);
    `b74fb9053` → `538ab2cf4` (the runs alone).
  The runs of the end above were made under the OLD names, on `0fab8f152` (= `ac44537ba` after the rebase).
  **Four stops, each resolved by a script proven on a copy of the conflicted file before it touched the file of
  the rebase, and no marker left in any tracked file after** (`git grep`):
  1. at the commit of the rows: `command-docstrings-429.test.ts`, three blocks — the names of #908 beside those of
     this piece; the one list that spreads both; the count in the title of S-4, which both sides moved from 1834
     (#908 by four, this piece by two): **1840** (`probes/resolve-conflict.ts`). The proof on the copy refused two
     rules of its first version: a prefix copied from the wrong place, and a count rule that changed the 4 of
     `S-4`.
  2. at the commit of the manual: the two built `.info` (their sources merged by themselves). Those of main were
     taken and both were BUILT AGAIN from the merged sources by `makeinfo --no-split` outside the tree
     (`/tmp/w931-mi-L3IxmA/rebase-4/`), after the tool was proven on the two committed pairs of main, byte for byte.
  3. at the commit of the two counts: `tlisp-repl-393.test.ts`, the row of the callables — 1840; the clause of
     this piece at the head of the comment, read from the commit replayed (271 characters), the two lines of #908
     after it; the tail of the comment the same text on the two sides, checked (`probes/resolve-393.ts`). The proof
     on the copy refused a first version whose clause ran 4,332 characters.
  4. at the commit of the fix after round 1: `tlisp.info` built again.
  The typechecks on the rebased head: `rebased-typecheck-src-1.log`, `-test-1.log`, `-whole-1.log`, exit 0.
- **The lighter set `l1`** (under one take, 04:09:46 to 04:31:35, on `538ab2cf4`, the head that lands before the
  commit of this record; the load 7 to 18; `landing/l1-lighter.log.part`, `logs/l1-b1.log` to `l1-b4.log`):
  **33 files of rows, each ALONE: 32 green.** The seven files of test the delta of main touched
  (`comint-prompt-908` 42, `comint-prompt-client-908` 8, `help-text-424` 28, `manual-mode-keys-470` 6,
  `variable-page-425` 32, and the two counts: `command-docstrings-429` 23 and `tlisp-repl-393` 25 — **the two
  counts merged to 1840 are what the editor answers**); the files that read what the piece changes
  (`word-completion-931` 25, `word-completion-client-931` 4, `completion-at-point-807` 46,
  `completion-at-point-client-807` 13 — its two rows of time green under the lock —, `completion-key-905` 18,
  `vectors-reader-440` 25, `tlisp-reference-469` 30 in 343 s, `special-forms-428` 19, `find-definition-839` 52,
  the five files of the REPL 18, 10, 28, 25, 29 and 47, `at-point-popup-807` 37, `at-point-popup-client-807` 9,
  `description-rules-447` 15, `editor-api-registry` 12, `stdlib` 21, `chore44-baseline-inventory` 7,
  `describe-help-rendering` 5, `help-page-languages` 16, `interactive` 9, `scratch-buffer-805` 8). **The one red
  is `markdown-module-boundaries`**, by its two rows AC11.1 and AC11.2: AS ON MAIN (M-8). **The sweep, once: 71
  passed, 1 failed** (460.36 s, `# exit 1`): the step of #344, as in the chain. **The typechecks: exit 0**, the
  three (04:30:30 to 04:31:35).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** once under the lock, on `0fab8f152` (2026-12-27, 00:58:52 to 01:48:43;
  `GRADE/931/landing/c1-suite.log`): 10,780 pass, 33 fail, 10 skip, 1 todo, 10,824 rows across 531 files in
  2,990 s. The 33 by name: 20 AS ON MAIN; 2 the piece's own rows, moved by `8813bd87b` and green alone after; 11
  rows of the real client or of time: red inside the suite under a load and green alone on both trees (nine on the
  tree of main by the compare, two by `logs/a2-on-main.log`, the eight files on the branch by `logs/a3-files.log`).
  Read in "The end".
- **Sweep:** once under the lock, on `0fab8f152` (00:51:45 to 00:58:52; `landing/c1-sweep.log`): 71 passed, 1
  failed. The failure is #344, red from any linked worktree: the playbook alone in this worktree 0 passed, 1
  failed (`logs/a2-eval47-branch.log`); alone in a plain clone of main, its origin at the GitHub URL, 1 passed
  (`logs/a2-eval47-main.log`). The sweep left two files in the root of the worktree, written by playbooks at 00:56
  (`daily/2026-12-27.md` and `test-markdown-full.tex`): never staged; removed at the clean by their exact names.
- **Mutations:** **33 of 33 killed by rows** on `0fab8f152` (`logs/mutations-w1/`, 00:19:11 to 00:51:45; read
  again by `read-walk.ts`): every kill is a red row in a run that ended whole, with the bindings loaded and no
  timeout; the fewest rows that kill a mutant is 1, the most 31.
- **Typechecks:** on the head of round 1 (`typecheck-src-3`, `-test-3`, `-whole-4`), after its fixes
  (`typecheck-src-4`, `-test-6`), after the two rows that moved (`typecheck-test-7`), and under the chain on
  `0fab8f152` (the three, 01:48:43 to 01:49:47): exit 0 each.
- **The rebase and the lighter set:** main moved (`1652d5ebd` → `f3f3c5e84`, the landing of #908); the delta shares
  no file of code with the piece; on the rebased head `538ab2cf4`, under the lock: 33 files of rows each alone, 32
  green and `markdown-module-boundaries` as on main; the sweep 71 passed, 1 failed (#344); the typechecks exit 0.
  The walk is not made again: its files of rows and of mutants are as they were, and the code of the piece is the
  same on both sides of the rebase (`git diff 0fab8f152 538ab2cf4 -- src/tlisp/core/completion/at-point.tlisp
  src/tlisp/stdlib.ts` is empty). Read in "The end".
- **Landing:** 2026-12-27. The branch `issue-931` is pushed under its own name (the stale remote branch deleted
  with a lease and pushed again after the rebase); `bun scripts/git-hooks/check-content.ts --from origin/main --to
  HEAD` at exit 0 JUST BEFORE the push, after the commit of this record (its output is kept in the papers,
  `GRADE/931/landing/check-content-2.log`); the push of `issue-931:main` WITHOUT force; then ONE comment on #931
  that closes it. The head that lands is the head of the branch that holds this line.
