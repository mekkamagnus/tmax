# RECORD-839-repl-history-search — the record of the run of the search of the history at the prompt of the REPL (#839, piece 3, item 2)

The history of the rounds of `SPEC-839-repl-history-search.md`. A section is added after each round, and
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
| F-1 | 1 | none (a line of the record) | MINOR | M-19 says "25 files, 25 green" and leaves out a warning of its own log: the runner of `scratch-buffer-805` ended six processes and could not verify three of them (`GRADE/839/logs/p3i2-round-1-neighbours-b.log`) | fixed at the bar (round 1): M-21 carries the line, and the process table was read by the three numbers before it was written |
| F-2 | 1 | none (a line of the record) | MINOR | The lines of M-19 name the logs of round 1 without the tree they ran on: each opens `HEAD 5f21eab2` with nine tracked files modified — the working copy, before the commits of 04:50:51 | fixed at the bar (round 1): M-20 says the tree and reads that the content committed is the content that ran |

## Measured before round 1

Every line was measured on 2026-12-24 between 03:05 and 03:35 by the tab
`work-839-lisp-environment` (LISPENV839), on main `1cd8bdd8` (the base of the branch) unless
another tree is named: NO file of `src/` was changed; where a key had to be bound it was bound BY
AN EVAL, in the private editor of the probe alone. A test ran through `GRADE/839/one.ts`. The
probes are `GRADE/839/probes-p3i2/repl-hist.test.ts` (four rows of the process, five of the real
client) and `repl-hist-2.test.ts` (two rows of the real client); their logs
`GRADE/839/logs/p3i2-probe-1.log` (03:09), `p3i2-probe-2.log` (03:12), `p3i2-probe-3.log` (03:16).

- **M-1 — `M-r` on main, in the real client (`p3i2-probe-2.log`, K1).** A draft `dra` typed at the
  prompt of the REPL, then Escape and `r` in ONE write: the status line says `Unbound key: M-r`, the
  last line is `TLISP> dra`, the editor stays in the insert state. `rg -n '"M-r"' src` answers
  nothing: the key is bound in no state.
- **M-2 — `M-r` bound by an eval (`p3i2-probe-2.log`, K2, K3, K4).** With
  `(key-bind "M-r" "(editor-set-status \"MR-SEEN-MODE\")" "insert" "tlisp-repl-mode")`: one write →
  the status `MR-SEEN-MODE`. Escape, then `r` in TWO writes: the normal state, the status `r` (a key
  of the normal state): a key pressed with Meta is the key of the piece only when both arrive in one
  read. With the popup of the completion open (11 rows): `M-r` → 0 rows, `popup-at-point-open-p`
  `null`, the status `MR-SEEN-POPUP`, the last line `TLISP> buf` kept (`src/editor/editor.ts`,
  `handleKey`: any key the popup does not name closes it before it runs). The same binding with NO
  mode: it runs in the file buffer too (the insert state of a buffer of `lisp`); with the mode, the
  REPL alone.
- **M-3 — the history as it is (`p3i2-probe-2.log`, H1).** In the editor of the process six inputs
  typed by the primitives of the insert state and evaluated by Enter: `(+ 1 2)`,
  `(defun zz-f (x) (* x 2))`, `(+ 1 2)`, `(car 1)`, `(zz-undefined 3)`, `zz-typed-set`. Up gives
  `zz-typed-set`, Up again `(zz-undefined 3)`: the newest first; an input that errored joins; a bare
  symbol joins; an input evaluated twice is twice. Down twice from the third gives the empty draft.
  The variables are private to the module: `editor/commands/tlisp-repl/tlisp-repl--history` answers
  `Undefined symbol` at the top level; `moduleRegistry.modules[name].env` holds them (read in the
  probe to learn the shape; no row of the piece reads them). A form printed by `SPC l l` does not
  join (the code: `tlisp-repl--print` conses in its branch of the prompt alone).
- **M-4 — a prompt over a list, opened from the REPL (`p3i2-probe-2.log`, H2 and K5).** In the
  process, with the draft `dra`: the prompt opens in the mode `mx`, the focus `command`; after
  `minibuffer-cancel`: the mode `insert`, the focus `buffer`, the buffer, the last line `TLISP> dra`
  and the cursor `[0, 10]` as before; the accept function of an `Enter` is called with the value.
  In the real client, `M-r` bound by an eval to a `completing-read` over a COPY of three inputs: the
  screen reads `History search: … 3/3` and under it the three rows; `zz` typed → `1/3` and one row;
  Escape → the insert state, `TLISP> dra`, the mode line `L7 C11` (the line 7 and the column 11,
  counted from one: the cursor `[6, 10]`); again with `buf` → `1/3`; Enter → the accept function
  received `(buffer-name)`, the insert state. The list stands UNDER the line of its prompt.
- **M-5 — the styles on a table of strings (`p3i2-probe-2.log`, H3).** The category `plain`, six
  inputs: the empty input lists the six in the order of the table; `defun zz` → one;
  `buffer buffer-list` → one (several words, in any order).
- **M-6 — the doors a prompt needs (`p3i2-probe-2.log`, H2).** An accept function that is not an
  exported function: `Undefined function: zz-no-such-accept` on `Enter`. The table and the accept
  are called BY NAME (`completion.tlisp`, `completion-table-dispatch`: `(funcall table input action)`;
  `minibuffer.tlisp`, `minibuffer-accept`): both are exported by the module of the REPL.
- **M-7 — an input of several lines in the list (`p3i2-probe-3.log`, K6).** Five inputs typed by
  real keys, one of three lines (`C-j`): at the opening the counter says `5/5` and the rows are
  `(buffer-name)`, `(mapcar (lambda (b) (buffer-name b)) (buffer-list))`, `(zz-long 4)`,
  `(defun zz-long (x)`, `  (let ((y (* x 2)))`, `    (+ y 1)))`, `(+ 1 2)`: an input of several
  lines stands on one row by its line and is counted once. `Tab` after `C-n` twice puts `(zz-long 4)`
  into the input of the search (`1/5`).
- **M-8 — the match written on the line of the REPL while the search goes (`p3i2-probe-2.log`, H4).**
  A table whose metadata answers `preview` with a function that writes the input selected into the
  line of the REPL (the preview of the list, #690): after `zzl` the line holds the last line of the
  input of three lines, and after the prompt was CANCELLED the line still holds it: the draft `dr`
  is gone. Nothing tells the module that a prompt was cancelled (`rg -n "hook" src/tlisp/core/completion/`
  answers nothing). So Q-I is built on (a), which writes nothing at the prompt before `Enter`.
- **M-9 — an empty range at the end of the buffer (`p3i2-probe-3.log`, K6; a fault of the prototype).**
  The prototype of the accept called `buffer-replace-range` on an empty draft:
  `[TL4001] Failed to replace range: Delete failed: Delete position 262 is out of bounds (0-261)`,
  and a backtrace buffer opened. `tlisp-repl-recall` inserts then (its comment says why): the accept
  function shares the replacement of `recall`, it does not copy it.
- **M-10 — a prototype of the accept that sets no place in the history (`p3i2-probe-3.log`, K7).**
  With the draft `dra`, the search, `buf`, `Enter`: `TLISP> (buffer-name)`, the insert state, the
  cursor at the end (the mode line `L7 C21`), no popup of the completion (none 1.5 s later either),
  the status empty. Then Up → `(zz-last)` (the newest input) and Down → `(buffer-name)` again: with
  no place set, `Down` gives back the input chosen instead of the draft. The accept sets the place.
- **M-11 — what comint of Emacs does (the manual on the machine, the node "Shell Ring";
  `/Applications/Emacs.app/Contents/Resources/lisp/comint.el`).** `M-r` is
  `comint-history-isearch-backward-regexp` (`comint.el:541`, bound in the keymap of comint;
  `:1544`, the command): the search string is typed AFTER `M-r`; the unfinished input is stored
  (`comint-goto-input`, `:1595`, `comint-stored-incomplete-input`) and comes back at the end of the
  ring; `comint-input-ignoredups` is nil by default (`:244`), so the duplicates stay (`:1865`). The
  node "Isearch Minibuffer" was read too.
- **M-12 — what SLY does (`~/.emacs.d/elpa/sly-20230425.2123/sly.info`, the node "REPL commands").**
  `C-r` at the prompt "starts a special transient mode turning the prompt into the string
  History-isearch backward". `C-r` is `redo` in the normal state of tmax (`normal.tlisp:281`).
- **M-13 — the counts a new callable moves, on this head.** `command-docstrings-429.test.ts`: the
  callables 1769 (S-4), the commands 287 (S-3); `tlisp-repl-393.test.ts`: 1775 (its line 429).
- **M-14 — slips of the tab, named so that none is read as a defect of the editor.** (1) A scratch
  file written straight under `/tmp` (against the order): removed at once by its literal name;
  `comint.el` was decompressed under `/tmp/l839m/` since. (2) The first run of the probe
  (`p3i2-probe-1.log`, 6 pass, 3 fail) had three rows red by `set!` on names nobody defined: the
  fault of the probe. (3) A patch of the probe was refused twice by its own guard: a `from` typed
  from memory, then one that had lost a `)`. (4) A prompt opened over a prompt that was still open
  recorded the mode of the first as its mode of return (H4 read `mx` after a cancel for that
  reason). (5) The launcher of the baseline was started under the name `b1`, the name of the
  baseline of piece 1: refused, well (a log is never written over); started again as `i2b1`.
- **M-15 — the rows and their red (03:26 to 03:33; `p3i2-red-first-1.log`, `p3i2-red-first-2.log`,
  `p3i2-red-first-3.log`, `p3i2-red-first-client-1.log`).** The two files of rows ran in the worktree
  on the tree of main `1cd8bdd8` (the branch at that head, NO tracked file changed: the first line of
  each log says the head). The first run of the file of the process (24 fail) had nineteen rows red
  at the SETUP of its helper, which placed the form on the wrong line: the fault of the helper,
  corrected. Then: `test/unit/repl-history-839.test.ts`, 24 rows — 23 red and one pass
  (`p3i2-red-first-2.log`); the pass was the row of `C-g`, which read the draft after the key without
  proving first that a prompt was open (green on main, where `M-r` does nothing): it proves its setup
  since and is red too (`p3i2-red-first-3.log`). So the 24 rows are red, each read as the defect's:
  the command absent from the commands M-x lists (1); `no prompt of the search is open` after `M-r`
  (15); `Undefined symbol: tlisp-repl-history-search` (2), `tlisp-repl-history-accept` (1);
  `Undefined function: tlisp-repl-history-table` (1); `Unbound key: M-r` where the text of an empty
  history is waited for (1); the binding `null` (1); no `@item M-r` in the manual (1). Each count
  here is read from the logs by `GRADE/839/count-red-i2.ts` (the block of an error runs to its own
  `(fail)` line); the second row said its red as a `TypeError` on a session that is `null`: it says
  since that the prompt is not open, and it is red so on the tree of main too
  (`p3i2-red-first-4.log`, 03:35).
  `test/unit/repl-history-client-839.test.ts`, 8 rows — 5 red and 3 pass: each red waits 15 s for the
  prompt of the search and the screen at the end shows the history made by keys, the draft `TLISP> dra`
  and no search; the three passes are the two rows whose title says "(as on main)" (in the normal
  state of the REPL, in a buffer of another mode: `M-r` is unbound there on main and after the piece)
  and the row of the guard of the removal. Two rows were added after that red (the search on an EMPTY prompt,
  in the editor of the process and through the real client: the path where a replacement over an empty range is
  refused, M-9): both ran on the clone of main `/tmp/l839m/m` at `1cd8bdd8` with the files copied in
  (`p3i2-red-first-5.log`, 04:12): 2 fail, each `no prompt of the search` / a wait of 15 s; the copies were
  removed by their literal names. The rows are 25 in the editor of the process and 9 through the real client.
- **M-16 — what the rows taught the build, in their order (03:39 to 03:51; `p3i2-rows-1.log`, `p3i2-rows-2.log`,
  `p3i2-rows-3.log`, `p3i2-rows-client-1.log`, `p3i2-rows-client-2.log`, `p3i2-dbg-1.log`).**
  (1) A helper given to `mapcar` BY NAME answers `Undefined function` when the function that calls it is reached
  BY NAME from another module, unless the module exports it (the first run: 19 rows red by
  `Undefined function: tlisp-repl-history-candidate`): the lambda is inline since.
  (2) An input handed to the accept that is not in the history: the criterion first said "Down gives the draft
  typed before"; the module reads the draft AT THE PROMPT whenever the place is the draft's, so what stands there
  IS the draft. C-4 was corrected in a commit of its own (the input stands as the draft), and a guard that no
  key could tell (`(>= place 0)`) was not written: it would have been an equivalent mutant.
  (3) Faults of the ROWS on the built code, each corrected by what the editor answered: a value printed was
  guessed (a string is printed with its quotes: read now from the evaluation of the same input); the direction of
  `Up` and `Down` was written turned around in two rows (`Up` recalls the OLDER input, as the manual says); a
  `.toBe` on an array, twice (the second was probed before it was read: `p3i2-dbg-1.log` shows the editor right);
  the counter of a list was taken for selected/matches, where it reads MATCHES/TOTAL (`vertico.tlisp`); the
  message of an unbound key in a buffer without the mode was taken from the message in the REPL
  (`Unbound key in insert mode: M-r` there). With them the 24 rows of the process were green (`p3i2-rows-3.log`,
  03:47) and the 8 of the real client (`p3i2-rows-client-2.log`, 03:51).
  (4) The first search for a helper looked among the builtins of TypeScript alone and found nothing: the
  inventory of #438 (`OF_438`, read while the two counting files were updated) names `position`, a function of
  the list library written in T-Lisp. The private recursion of the first build was taken out for it.
- **M-17 — the first neighbours (03:51 to 04:08; `p3i2-neighbours-a-1.log`: the inventories, the rules of the
  text and the files that hold a frozen page of apropos, 17 files).** 14 green. `command-docstrings-429`: S-3
  (the commands: `tlisp-repl-history-search` is missing) and S-4 (1778 received for 1775 expected: three
  callables more); the title of S-4 said "the 1769 names" where its code expected 1775 on this head (a title of
  another piece behind its code): both say 1778 since. `tlisp-repl-393`: 1778 received for 1775.
  `definition-source-426`: its row `D-8 undo and redo change nothing in the source buffer` ended by TIMEOUT
  (6.3 s for the limit of 5 s; the file ran 199 s) while the baseline of main of another tab held the lock: a red
  by timeout under a load is read again alone on both trees before it is called anything (M-18).
- **M-18 — the baseline of main `1cd8bdd8` (`GRADE/839/landing/i2b1-baseline.log`; `b1-baseline.log.refused`).**
  The first start took the name `b1`, the name of the baseline of piece 1: refused (a log is never written
  over). Started as `i2b1` at 03:18:40 under the lock: the suite was ended by the limit of the runner (40 m 8 s,
  exit 124) and NOTHING was written (`main-baseline: … nothing is written`). In the same minutes the tab ran
  its probes, the red of its rows and its typecheck of the tests. Another tab's baseline of the same head took
  the lock at 03:58:48 (`tmax.wt-adw056-main2`): its file is the one every tab reads; the tab started nothing
  more than one file at a time until it ended.
- **M-19 — the runs before round 1 on the final code (04:35 to 04:50), and two corrections of M-17 and M-18.**
  (1) M-18 says the tab started nothing but one file at a time: a list of 17 files (M-17), started at 03:51
  before the tab knew of the other baseline, went on to its end at 04:08 beside it. (2) The baseline of main
  `1cd8bdd8` was written at 04:34 by that other tab's run (27 failures named in its file): the one the chain
  of the end compares with. (3) The lock was then taken by a heavy run of the engine tab (read at 04:35:
  "ADWS9: step 9 of the order of the engine"): every run below is ONE file or a list of at most seventeen,
  through `GRADE/839/one.ts`. (4) `p3i2-round-1-rows.log`: the 25 rows of the process, 25 pass (10 s).
  The real client: 8 pass and 1 fail — the row of the popup read a screen HALF DRAWN (the line of the prompt
  with neither counter nor rows): green in the two runs before under a load, red on the quiet machine; its
  wait asks since for the counter of the list (`p3i2-round-1-rows-2.log`, `-3`, `-4`: 9 pass, three times).
  (5) `p3i2-round-1-inventories.log`: `command-docstrings-429` 23 pass, `tlisp-repl-393` 25 pass (as
  corrected: 1778 and 288), and `definition-source-426` 42 pass in 31 s alone: its red of M-17 was a timeout
  under the load. (6) `p3i2-round-1-neighbours-a.log` (8 files: the rules of the text, the manuals, the frozen
  pages of apropos and their counts) and `p3i2-round-1-neighbours-b.log` (17 files: the files that name the
  module of the REPL, the inventories of the API, the page of a mode, the prompts and the completion): 25
  files, 25 green. With M-17 the files around the piece are 30, all green on the final code but the two that
  were corrected and are green since. (7) The three typechecks on the final tree: `typecheck:src` exit 0,
  `typecheck:test` exit 0, `typecheck` exit 0 (`typecheck-*-p3i2-round-1.log`, 04:49 to 04:50).
- **M-20 — WHICH TREE the logs of round 1 read (round 1, F-2; a correction of what M-19 leaves unsaid).** Every
  log of M-19 opens with `HEAD 5f21eab2 (issue-839-p3i2)` and nine tracked files modified: the runs read the
  WORKING COPY, and the three commits that hold it — `ec04f8c7` (the spec and its record), `29231a1c` (the
  code, the manual, the two inventories), `026e9c37` (the rows) — were made at 04:50:51, after them. That the
  content committed is the content that ran is read from the moments the files were last written
  (`stat -f '%Sm' -t '%H:%M:%S'`, 04:58), each before the start of its last green run:
  `src/tlisp/core/commands/tlisp-repl.tlisp` 04:09:29; `test/unit/command-docstrings-429.test.ts` 04:10:44 and
  `test/unit/tlisp-repl-393.test.ts` 04:10:58 (their run 04:38:32); `test/unit/repl-history-839.test.ts` 04:11:49
  (its run 04:35:50); `test/unit/repl-history-client-839.test.ts` 04:36:58 (its three runs from 04:37:22);
  `docs/tmax/tmax.texinfo` 03:45:21 and `docs/tmax/tmax.info` 03:45:43. At 04:58 the working copy holds no
  tracked file changed against `026e9c37`. The logs of the END (the walk, the chain) are made on the head that
  lands, from its commits.
- **M-21 — the warning of the runner in a log of M-19 (round 1, F-1).** M-19 says "25 files, 25 green" and
  leaves out what `p3i2-round-1-neighbours-b.log` says of `scratch-buffer-805` (its lines 392 to 399): "its
  leader left processes behind, the runner ended them … WARNING: 3 processes were not signalled by pid and may
  be alive". The runner ended six processes of that file (three shells and the three clients of the real
  terminal they started, `tui-client.ts` on the sockets of that test); of the three clients it could not
  VERIFY the end — pid 72300 (started 04:44:29), 72392 (04:44:30), 72698 (04:44:38): gone before its look, or
  not read. The tab read the process table at 04:57 by those three numbers: none is there; no process names
  the client of this worktree (`tmax.wt-839/src/client/tui-client.ts`) or the private folders of that run
  (`p72245w0`), and the three sockets the test made straight under `/tmp` are gone. Nothing of the run is left.
  The file is not this piece's (`scratch-buffer-805.test.ts` names the module of the REPL; it was not changed):
  that its leader leaves processes behind is for #805.

## Round 1 — 2026-12-24

- **Head:** `026e9c37`, `test: #839 p3 item 2 — the rows corrected by what the editor answers, and two rows of
  the search on an empty prompt`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 DEFERRED; C-8 DEFERRED. `GRADE: 9/10`
  (04:55; `GRADE/839/round-1/grade.md`).
- **Coach:** none (the bar at the first round: the loop stops there).
- **Classes:** two lines of the record, each about what a line leaves unsaid — a warning of its own log (F-1),
  and the tree its logs ran on (F-2).
- **Fix at the bar (the loop asked for nothing):** M-20 and M-21, two new lines of the record; the process
  table read by the three numbers the runner named before the line was written. The commit:
  `docs(specs): RECORD-839-repl-history-search — round 1 …` (its sha is named in the Evidence, a rebase
  renames it).
- **Tokens (bytes / 4):** prompt 13985, spec 4539, verdict 534, coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec (C-7 and C-8) are judged from these lines. The piece was NOT
rebased before the landing: main stood at `1cd8bdd8`, the base of the branch, from the first commit to the
push. The head that lands is the one this Evidence is committed on; its code and its rows are those of
`55f3bce2`, the head the walk copied and the chain ran on (`git diff --stat 55f3bce2..HEAD` names the
record alone).

- **Rows seen red on the tree of main (C-7):** M-15 — 34 rows; 32 ran in the worktree on the tree of main
  `1cd8bdd8` (the branch at that head, no tracked file changed) and 2, added after, on the clone of main with
  the files copied in; each red read as the defect's. The three passes say "(as on main)" or guard a removal.
- **Mutations (C-8):** 27 of 27 killed; the control green, each file of rows alone (`repl-history-839`: 25
  pass; `repl-history-client-839`: 9 pass; `tlisp-repl-393`: 25 pass; `manual-mode-keys-470`: 6 pass). On
  `55f3bce2`, a disposable copy of its commits, under the lock from 05:17:32 for 12 m 19 s on 2026-12-24.
  Logs: `GRADE/839/landing/i2w1-walk.log`, `GRADE/839/logs/mutations-i2w1/`.
- **Full unit suite:** 10,160 pass, 10 skip, 1 todo, 25 fail; 10,196 rows across 510 files, in 29 m 14 s, on
  `55f3bce2` (05:36:29 to 06:05:43, under the lock). By name against the baseline of main `1cd8bdd8`
  (27 failures in its file; written at 04:34 by another tab's run of the same head, M-19): **19 AS ON MAIN,
  6 NEW, 8 GONE.** The six NEW are rows of a budget of time or of the handling of processes, in four files
  that do not name the module of the REPL: `#497 … tab-ts4-zs`, `#807 … the budget: a key with the popup open
  adds less than 20 ms`, `#807 … the pause is the delay`, `#840 … the budget > on the synthetic buffer the
  recolour of the edited line`, and two of `run-bounded` (`endTreeOfPid signals neither a group nor a pid…`,
  `a look at the processes that cannot be made does not end the run…`). Each ran ALONE on the tree of main
  (`/tmp/l839m/m`): 0 red. Each ran alone on the branch (`p3i2-landing-alone-1.log` to `-4.log`): five green
  at once; the budget of `#807` was red once — a wait of the popup that did not end while the landing suite
  of the engine tab held the lock from 06:06:56 — and green three times out of three on the branch and three
  out of three on the tree of main, back to back under that same load (`p3i2-landing-807-branch-1..3.log`,
  `p3i2-landing-807-main-1..3.log`). None of the six is this piece's; each is a row that goes red under a
  load, on main as on the branch. The compare exits 1 although none is red alone ("6 named with the separator
  of the log made wide"): its line says so, and is for the tool. Logs: `GRADE/839/landing/i2e1-suite.log`,
  `i2e1-compare.log`, `i2e1-chain.log`.
- **Sweep:** 66 passed, 1 failed — `eval-47-tabs-viewport-misc.yaml`, the name the sweep of main fails (in
  397 s, on `55f3bce2`). Log: `GRADE/839/landing/i2e1-sweep.log`.
- **Typechecks:** src, test, whole: exit 0, 0, 0 on `55f3bce2`, under the lock after the suite (06:05:43 to
  06:06:39: `i2e1-typecheck-typecheck:src.log`, `i2e1-typecheck-typecheck:test.log`,
  `i2e1-typecheck-typecheck.log`), and before round 1 on the tree that was committed (M-19).
- **The check of the content:** `bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD` exit 0
  before each push (`GRADE/839/logs/p3i2-content-check-1.log`, `-2.log`).
- **Landing:** main: the head this Evidence is committed on. Grade 9 at round 1. The comment on the issue is
  written from this record.
