# RECORD-839-p3 — the record of the run of the completion at the prompt of the REPL (#839, piece 3)

The history of the rounds of `SPEC-839-repl-completion.md`. A section is added after each
round, and a line by finding in the table; nothing that is written is reworded, but for the Status
of a finding, which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the round
before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-8 | MINOR | The criterion says "The new primitive is in the frozen list of the API and the count of the registry": not true at the head and it cannot be — that list is the inventory of `createEditorAPI`, and the primitive goes through `defineRaw`, as `callable-command-details` and `module-registry-generation` do; the census row names four inventories red where two stayed green untouched | fixed at the bar (round 1): C-8 and the census row say two and two; a commit of the spec |
| F-2 | 1 | none | MINOR | The header of the module still says "the default source is every callable of the editor cached by the generation of the registry": the paragraph and the table added below say otherwise | fixed at the bar (round 1): the sentence of the header |
| F-3 | 1 | C-4 | MINOR | The criterion says "its bar at the column of the symbol on the screen"; the row (and the screen, as #807 draws it) puts the bar two cells left of the symbol, its row beginning under the first character: the words of the criterion are the ones off | fixed at the bar (round 1): C-4 says where the row begins; a commit of the spec |
| F-4 | 1 | none | MINOR | The header of the file of the real client says "nothing of the completion is set by an eval"; two rows set the trigger off by an eval. It means the list of the modes | fixed at the bar (round 1): the header says the list, and names the two rows that set the trigger |
| F-5 | 1 | none | MINOR | Two recursive removals of computed paths (`home`, `vault`) in the file of the real client are guarded by a truthy test alone; `docs/learnings.md` asks that the operand be compared with the folder it is expected to be under before the call. The copy of the pattern of #807 carries its gap | fixed at the bar (round 1): `removePrivate` reads its operand (the folder of the run, the prefix of the name) before the call |
| F-6 | 1 | none (a line of the record) | MINOR | M-19 and the summary do not say WHICH tree the 46 neighbours and the cost read: their logs are stamped `3257626d` with the three files of `src` changed in the working tree, and all began before the commits of the rows and of the build; at the head only the 12 files of `p3-round-1-rows.log` ran. M-18 says "in the minute after" where the two runs are three minutes apart. `typecheck-p3-2.log` names no tree and no time | fixed at the bar (round 1): M-20, a new line; the lists and the cost run again on the head that lands (the Evidence) |

## Measured before round 1

Every line was measured on 2026-12-23 between 00:00 and 00:10, by the tab
`work-839-lisp-environment` (LISPENV839), on main `2a4df20a` (the branch's base) unless another
tree is named: NO file of `src/` was changed; where the mode of the REPL had to be in the list it
was put there BY AN EVAL (`(completion-at-point-modes-set (list "tlisp-repl-mode"))`), and where
`Tab` had to be bound it was bound BY AN EVAL. A test ran through `GRADE/839/one.ts`; the probes
are `GRADE/839/probes-p3/repl-cap.test.ts` (three rows of the process, seven of the real client),
`repl-cap-2.test.ts`, `repl-cap-3.test.ts`.

- **M-1 — the own bindings of the global environment are the names of the session (`p3-probe-1.log`,
  A).** In a fresh editor: 3, all functions (`insert-delete-to-bol`, `clear-leader-indicator`,
  `debugger-on-error`); the parent of the global environment is the environment of the builtins
  (`evaluator.ts:4577-4578`: "the user's globalEnv as an empty child of builtinsEnv"). The callables
  are the 1726. What a definition made by evaluation joins (B): a `defun` → bound in the global
  environment (a function) AND in `callable-command-details`; a `defvar` → bound (its value), in no
  list of callables; a `defmacro` → bound (a macro), in no list; a `setq` on a name not bound →
  `ok: false`.
- **M-2 — the cache of the completion does not see a definition made by evaluation (`p3-probe-1.log`,
  B and J).** The table read warm before the definitions: 1726; after a `defun`, a `defvar`, a
  `defmacro` and a `setq`, with no reset: 1726, and the hits of `zz-probe` are none; after
  `completion-at-point-table-reset`: 1727, the hits `("zz-probe-fn")`. Through the real client (J):
  `(defvar zz-typed-var 1)`, `(defun zz-typed-fn () 2)` and `(setq zz-typed-set 3)` typed and
  evaluated at the prompt (the variable reads 1, the function 2); after a reset by eval, `zz-t`
  typed offers `zz-typed-fn` alone. The probe printed the generation ONCE (122): that it did not
  move is read from the cache, which is keyed on it alone and did not rebuild.
- **M-3 — the trigger works in the REPL once its mode is in the list (`p3-probe-1.log`, C, E, K;
  `p3-probe-2.log`, O, S).** In the process: the last line `TLISP> buf`, the prefix `(7 "buf" 10)`,
  the major mode `tlisp-repl-mode`, the editor in the insert state; with the list of main nothing
  arms; with the mode of the REPL in the list the pause is armed and the popup stands after it.
  Through the real client (the REPL opened by `SPC e z`): `buf` typed → 11 rows under the line of
  the prompt (`  ~ ~    │ buffer-append`), the first selected; another character typed → closed and
  opened again (11 rows); on the second line of a draft (`(+ 1`, `C-j`, `   buf`) the popup stands
  under that line at the column of the symbol, and `Tab` gives `   buffer-append`, the fixed lines 0.
  `C-n` (`\x0e`) moves the selection to the second row, `C-p` (`\x10`) back, `C-n` again, and `Tab`
  puts `buffer-append-to` (the cursor at the column 24 of the screen). `M-/` with the trigger off
  opens the popup (11 rows) and closes it; the draft line is whole.
- **M-4 — `Tab` in the REPL writes a tab character on main (`p3-probe-1.log`, G).** With the
  trigger off: `buf`, `Tab` → no popup, the last line `TLISP> buf<TAB>` (a tab character), the
  cursor at the column 12 of the screen.
- **M-5 — `Tab` bound to the completion in the mode of the REPL runs BEFORE the handler of the
  insert state (`p3-probe-2.log`, N).** The binding made by an eval
  (`(key-bind "Tab" "(completion-at-point)" "insert" "tlisp-repl-mode")`), the trigger off: `buf`,
  `Tab` → the popup (11 rows, the first selected); `Tab` again → `TLISP> buffer-append`, the cursor
  at the column 21; on a whole name (`buffer-appen`, three hits) the popup opens with that name
  first; with no symbol before the cursor (the cursor put right after the prompt by an eval): no
  popup, the status `Completion at point: no symbol before the cursor`, the last line unchanged
  (no tab character). The path: `insert-handler.ts:82-88` (a key that is not text and has a mapping
  of the major mode runs it before the state's own handling).
- **M-6 — the other keys of the REPL with the popup open (`p3-probe-1.log`, F, H;
  `p3-probe-2.log`, P).** `Tab` with the popup open → `TLISP> buffer-append`, the popup gone; then
  `Enter` → evaluated (the cursor on the line 3 at the column 8: a value or an error printed). `Enter`
  with the popup open → the popup closed (`popup-at-point-open-p` answers `null`), the form
  evaluated, the cursor at `L3 C8`. `Up` with the popup open (after `(+ 1 2)` was evaluated) → the
  popup gone, the draft line `TLISP> (+ 1 2)` (the input before), the editor still in the insert
  state; `Down` → the draft `TLISP> buf` again; `Escape` → the normal state, the draft whole;
  `A` → the insert state at the end of the draft (the cursor `[2 13]` for a draft of six
  characters). A row of the probe was void by its own fault (the keys `buf` were typed in the
  NORMAL state of that row: `b`, `u`, `f` are commands there) and says nothing.
- **M-7 — a variable typed at the prompt is not offered on main (`p3-probe-2.log`, R).**
  `(defvar zz3-var 7)` typed at the prompt → `=> 7`; `zz3-` typed → no popup, the status empty;
  `M-/` → no popup, the status `Completion at point: nothing matches zz3-`.
- **M-8 — the same blindness in M-x (`p3-probe-2c.log`, M).** The cache of M-x built first
  (`command-completion-refresh`), then `(defun zz2-cmd () (interactive) 1)` evaluated at the top
  level, then a refresh: `zz2-cmd` is among the interactive callables (`callable-command-details t`)
  and NOT among the candidates of M-x. A first run of the row (`p3-probe-2b.log`) built the cache
  AFTER the definition and so proved nothing; the row was corrected. Out of this piece (Q-H; the
  point was posted first as Q-D of the tab).
- **M-9 — the cost, and the order (`p3-probe-2.log`, L; `p3-probe-3b.log`, W, X).** Medians in the
  editor of the process: `(callable-command-details)` 6.26 ms; a rebuild of the table (the reset,
  then the table) 31.02 ms; the table warm 0.02 ms; the hits of `buf` 3.07 ms, of `b` 5.06 ms; the
  `mapcar` of the callables alone 11.5 ms. The `sort` of 1,730 candidates (the 1726 and four names
  of the session put BEFORE them) by their display: 11.46 ms, the result sorted (true). A merge of
  two sorted lists written in T-Lisp for the probe: 50.77 ms, and NOT sorted — its input of the
  session was not sorted (the fault of the probe); the merge of the callables with an empty list
  0.06 ms. The design takes the `sort`: one line, and the order of the popup stays the one the
  manual promises.
- **M-10 — facts of T-Lisp the design stands on (`p3-probe-3b.log`, Y, Z).** `(equal (list
  (hashmap "n" "a")) (list (hashmap "n" "a")))` → `true` (equal is deep on a list of hashmaps);
  `(equal (list) nil)` → `false`; `(equal (list) (list))` → `true`. A recursion that is not a tail
  call answers at the depth 500, 1700, 1726 and 5000 (no limit met). `sort` takes its predicate
  FIRST: `(sort predicate list)` (a first run answered `sort requires a predicate and list`,
  `p3-probe-3.log`).
- **M-11 — a slip of the probe, named so that it is not read as a defect of the editor.** In the
  first probe `C-n` was sent as the arrow key (`\x1b[B`, `Down`): the popup closed and the REPL
  recalled the input after — the behaviour of any key that is not a key of the popup, and the binding
  of `Down` in the REPL. `C-n` is `\x0e` (measured then, M-3). The three failures of the first run
  were faults of the probe: a name private to a module read from the top level (`cap-timer`), and
  twice a `.catch` on a value that is not a promise.
- **M-12 — the decisions of the user on the census, and the labels (2026-12-23, about 00:10 to 00:20).**
  The order of the tab (`LISPENV839-ORDER.md`, its last block) holds them: Q-A "Popup in the REPL
  (Recommended)" — the mode of the REPL joins the list, Tab completes at the prompt, the popup opens
  when the typing rests; Q-B not put apart, as built; Q-C "One by one (Recommended)" — the items 2 to
  7 one by one. The four points of the tab were posted at 00:10 as Q-A to Q-D: three of those labels
  were the census's. They are Q-E to Q-H in the spec since; Q-E and Q-G are decided by the label of
  the Q-A of the census, Q-F (what the built option of Q-B MEANS) and Q-H (M-x: another piece) stand
  on their recommended options. The spec was changed by its own commit for this (`rules/specs.md`).
- **M-13 — a correction of my own numbers before they were committed (00:12).** Two sentences of the
  first census were more than their measure: a search written `"undefine` answers six lines of the
  WORD `undefined` in TypeScript (the search quoted since names the two forms exactly and answers
  nothing), and the probe printed the generation ONCE — that it did not move is read from the cache
  (M-2), not from a number. A third was a slip of syntax: the search was quoted with `\|`, a literal
  pipe to `rg`; it is quoted as it was run.

- **M-14 — the rows and their red (00:20 to 00:25, `p3-red-first.log`, `p3-red-first-2.log`).** The two files
  of rows ran on the clone of main at `2a4df20a` with the files copied in: 25 rows, 3 pass, 22 fail. The three
  passes pin what main already did and say so in their titles (the list set to `lisp` alone arms nothing in the
  REPL; `M-/` is not scoped by the list; `Tab` in a buffer of `lisp` inserts a tab). Each red was read as the
  defect's: the list of two; no popup in the REPL; `Undefined symbol: session-defined-names` (five rows); the
  names of the session not offered, not once, not in order; and nine rows of the real client waiting for a popup
  that main never opens there. Two rows were added after that red (the table built again when a name joins, and
  the row of the manual): both ran on the clone with the file as it stands (`p3-red-first-2.log`, 01:25): 2 fail
  — the table is not built again on main, and the reference has no entry. The rows are 27.
- **M-15 — what the rows taught the build, in their order (00:26 to 00:47, `p3-rows-1.log` to `p3-rows-9.log`).**
  (1) `filter` given a NAME resolves exported functions and builtins only, where `mapcar` given a name resolves
  in the module: a helper of the module passed by name to `filter` made the module fail at its first use
  (`Undefined function: cap-not-callable-p`) and four files red; the filter takes an inline lambda since. (2) The
  cost of the key is paid at every ask: measured below (M-16). (3) Faults of the ROWS, each corrected by a
  measure: a name taken for "a function a module exports" (`buffer-bury`) that the editor of a test does not load
  (the row proves its setup since); a word taken for inside a name (`ffer-mi` in `buffer-append-mid`: the
  characters `append-` stand between); a `no` of the primitive read as `null` where it reads `false`; the reader
  of the eval of the daemon answering `undefined` for a list (the wire carries a plain array); a form in
  parentheses never ending in a symbol (the row of Enter takes a bare name, whose value is the function it
  names); the bar of the popup two cells left of the symbol (the rule of `placePopup`: two leading cells); and
  three counts by eye (`buffer-append-to` has 16 characters; `   buf` six).
- **M-16 — the cost on the built code (01:21, `p3-cost-1.log`, `GRADE/839/probes-p3/repl-cap-4.test.ts`; the
  LEAST of nine runs, the machine under the load of another tab's run: a median there is no time).** With the
  names of the session 3 (a fresh editor), 50, 500 and 2000: `(session-defined-names)` 0.10, 0.11, 0.73, 3.19
  ms; the key read at an ask (the fact and the `equal`) 0.11, 0.25, 1.67, 7.12 ms; the table warm 0.17, 0.29,
  1.84, 8.27 ms; a rebuild (the reset, then the table, the `sort` included) 85.07, 49.61, 70.64, 160.8 ms (the
  least of five); the hits of `buf` 4.42, 4.95, 6.34, 18.74 ms. The table is 3724 candidates at 2000 names.
  Before the piece (M-9): a rebuild 31.02 ms, the table warm 0.02 ms. A key with the popup open is not measured
  again: the keys of the popup did not change (the budget of #807 is that piece's, `RECORD-807`, M-6).
- **M-17 — a row of #807 red by TIMEOUT under the load, green on both trees after (00:36 to 00:49).** In
  `p3-rows-3.log` the row `C-4 C-n moves the selection and scrolls the window` of `completion-at-point-807.test.ts`
  ended by "this test timed out after 5000ms" (6,647 ms with its setup). On the clone of main in the next three
  minutes (`p3-807-on-main.log`) the same row took 6,842 ms and passed; in `p3-rows-7.log` the file is 46 pass on
  the branch (111 s), and in `p3-neighbours-b.log` 46 pass (50 s). The lock of the machine was held by a
  baseline of another tab from 00:28. The same at 01:04 in `p3-neighbours-a.log`: two rows of `mode-page-445`
  ended by the same timeout; the file is 39 pass on the branch (`p3-neighbours-a2.log`) and on the clone of main
  (`p3-mode-page-on-main.log`), in the same minute.
- **M-18 — a red of main among the neighbours (01:21 to 01:24).** `helpful-rich-help.test.ts` is red by its row
  `help-source-location is nil for a TS primitive` on the branch (`p3-neighbours-c.log`) AND on the clone of main
  in the minute after (`p3-rich-help-on-main.log`): 9 pass, 1 fail on both. The lookup finds
  `motions.tlisp:730`, `(defun cursor-move-visible`, a module loaded on main too (`p3-probe-5.log`). Not of this
  piece; the compare by name of the suite will say whether the baseline of main holds it.
- **M-19 — the neighbours by search, 46 files in three lists (00:59 to 01:23).** The A list (20 files: the
  inventories, the rules of the docstrings, the manuals, the pages of the help, the REPL): 20 green after the two
  reds of M-17 were read and the one below was closed (`p3-neighbours-a.log`, `-a2`, `-a3`, `-a4`). The B list
  (20 files: the major modes, the keys, SPEC-428, the rules of the docstrings, the completion of the minibuffer,
  the rows of #807, the help): 20 green (`p3-neighbours-b.log`). The C list (6 files: the help and the two files
  of the real client): 5 green, 1 red of main (M-18). The one the piece CLOSED in the A list: the frozen page of
  `helpgrep-run defun` (`special-forms-428.test.ts`, S-8) — the paragraph on the names of the session and the
  entry of the primitive put three lines that hold the word in the manuals (the count 19 → 22); the row reads
  them apart the way it reads the five of #805, and says so. The row `C-4 C-n moves the selection` of #807 is
  at the edge of the limit of Bun on main (M-17): said for #807 under "Out of this piece".

- **M-20 — a CORRECTION of M-16, M-18 and M-19 (round 1, F-6; 01:41).** (1) M-18 says "in the minute after":
  the run on the branch began at 17:21:34Z (01:21:34) and the run on the clone of main at 17:24:40Z (01:24:40):
  three minutes apart. (2) M-19 and M-16 do not say WHICH tree the three lists and the cost read. They read the
  WORKING TREE before the commits: each log is stamped `HEAD 3257626d` with the three files of `src` changed
  (`3257626d` is the spec before the build). The A list (00:59 to 01:11:48) ran BEFORE two docstrings of the
  module and one line of its reset changed (01:16); the B list (to 01:21:01), the C list (01:21:34 to 01:23:04)
  and the cost (01:21:34) ran on the content that was committed at 01:27:40 (`b8ab0712`), ten minutes before
  the commit. At the head `0e9073e9` only the 12 files of `p3-round-1-rows.log` ran (01:28:34 to 01:31:44):
  12 green. The three lists and the cost are run AGAIN on the head that lands, and the Evidence reads those
  runs. (3) `typecheck-*-p3-2.log`: the script of the typechecks writes no head and no time in its logs. They
  ran on the content that was committed, and ended at 01:25:13 (`src`), 01:26:05 (`test`) and 01:27:09 (the
  whole: four projects — `src`, `test`, `tmax-use`, `bench` — with one exit); the chain of the end runs the
  three again under the lock on the head that lands, and the Evidence reads those.

- **M-21 — the full unit suite of the branch, by name (02:20 to 02:49, under the lock, `GRADE/839/landing/s1-p3-*`).**
  On `97d6b6b3`: 9,901 pass, 10 skip, 25 fail, 9,937 rows across 502 files
  (`s1-p3-suite.log`, 28m16s; the head named by its first line: `97d6b6b3` at 18:20:12Z). The typechecks under the
  lock: exit 0, 0, 0 (`s1-p3-chain.log`, 02:48:34 to 02:49:23). By name against the baseline of main `2a4df20a`
  (`s1-p3-compare.log`): 20 AS ON MAIN, 5 NEW, 6 GONE. The five ran alone on the tree of main by the compare: 0
  red. Alone on the BRANCH (`s1-p3-new-alone-branch.log`, 02:55): three are MINE and real — `eval-435 S-17`,
  `symbols-436 S-22` and `list-library-438 S-19`, one row in each of three files, each pinning the count of the
  lines of `tlisp.texinfo` that hold the word `defun` ("the nine of main and the one of #805: ten"): the entry of
  `session-defined-names` puts two lines more. The class was met once before in this piece (M-19: the frozen page
  of `helpgrep-run defun`) and closed for THAT member alone; `rg -n "lines? with the word" test/unit` names the
  three. The count is twelve in the three rows since (the commit `test: #839 p3 — the three rows that count …
  twelve`); a first repair wrote eleven from the memory of the entry, and the file said twelve
  (`rg -c defun docs/tmax/tlisp.texinfo`: 12). The two others are rows of the real client of #497 (`dots-g$`,
  `tab-ts4-zl`): the whole file alone in the load of another tab's heavy run, back to back — on the branch 22
  pass, 2 fail (`tab-zl`, `tab-ts4-g$`; `s1-p3-497-branch.log`, 264 s), on the clone of main 19 pass, 5 fail
  (`tab-zl`, `tab-g$`, `tab-marks-cut`, `tab-follow-cut`, `tab-wrap-after-g$`; `s1-p3-497-main.log`, 480 s):
  other rows at each run, on both trees.
- **M-22 — the rebase and the lighter set (03:07; the lighter set started at 03:07:57).** Main moved to `e6d7e32c`: one commit, `docs(rfcs)`:
  two files under `docs/rfcs/` (291 lines added, 2 removed) — the delta touches no file of the piece. The branch
  rebased without a conflict: eleven commits, the head `728a889d`; the numstat of the piece against the new main
  is that before the rebase (18 files, +1230 −117). On the rebased head the LIGHTER SET of the order ("the lighter
  set when the delta of main does not touch the files of the piece"): the sweep once and the three typechecks
  under the lock (`e2-p3-light`, started 03:07:57, queued), and the files that can see both run alone — those of
  the piece, the three rows of the count, the files that read the manuals and the docstrings, and the files red
  by the load in M-17 (`e2-p3-light-rows.log`, `e2-p3-light-rows-b.log`). The full suite is that of M-21, on the
  head before the count of three rows of tests and the rebase. The walk `w1-p3` (queued since 01:44:51) takes the
  head it finds when the lock is its. The clone of main for a run alone is at `e6d7e32c`.

- **M-23 — the files that can see both on the rebased head, and a second move of main (03:07 to 05:33).** (1) On
  `728a889d`: the two lists of the lighter set, 39 files of tests and the probe of the cost (`e2-p3-light-rows.log`,
  `e2-p3-light-rows-b.log`, 03:08 to 03:26): 37 green; `helpful-rich-help` red — the red of main (M-18); and two
  files red by a wait that ended under the load of the heavy run of another tab (`completion-at-point-client-807`: the
  deadline of its helper in the row of the session of a popup; `files-439`: the five seconds of Bun in the row S-14b)
  — both green on the branch when that run ended (`e2-p3-two-branch.log`, 03:26: 13 pass and 68 pass) and green on
  the clone of main in the same minute (`e2-p3-two-on-main.log`). The cost on that head, the machine quieter
  (`e2-p3-light-rows-b.log`, the probe): with 3 names of the session the fact 0.05 ms, the key at an ask 0.11, the
  table warm 0.10, a rebuild 29.41; with 50: 0.10, 0.27, 0.29, 29.76; with 500: 0.47, 1.29, 1.34, 39.6; with 2000:
  1.6, 4.37, 4.73, 70.38 (the least of nine; a rebuild of five). (2) Main moved again under the piece while the
  lighter set waited for the lock: `e6d7e32c` → `a300c1a0`, one commit (`docs(rfcs)`: 63 lines added to
  `docs/rfcs/RFC-063-markdown-agenda.md`; no file of a test touched; no test reads that file — `rg -l
  "RFC-063-markdown-agenda|rfcs/RFC-063" test tmax-use scripts` answers nothing). The branch rebased at 05:30
  without a conflict: twelve commits, the head `5834b855`; the numstat against the new main is 18 files, +1258 −117
  (the +28 are the lines M-21 and M-22 of this record). On `5834b855`, outside the lock (`e3-p3-rows.log`, 05:30 to
  05:32): the two files of the piece, the two of #807, the two counting files, the three of the count of the word,
  and five more — 14 files, 14 green (18 + 10 + 46 + 13 rows among them); the three typechecks exit 0, 0, 0
  (`typecheck-*-e3-p3.log`, 05:32 to 05:33). The lighter set under the lock (`e2-p3-light`) takes the head it finds
  when the lock is its.

- **M-24 — the lighter set under the lock (05:35:49 to 05:42:26, `e2-p3-light`), and a slip of its launcher.** The
  sweep once on `5834b855` (`e2-p3-light-sweep.log`): 64 passed, 1 failed in 397 s — `eval-47-tabs-viewport-misc.yaml`,
  by its step "when run inside the tmax repo the github remote resolves": `has-remote` not found in the result. It
  is the name the sweep of main fails (the record of piece 2, its Evidence): as on main. The take ended by exit 1
  at its first typecheck, and wrote no log of one: `light-p3.sh` wrote `BUN`, `L` and `NAME` ESCAPED into its
  inside script, and under `set -u` that line ended the script (`e2-p3-light-under.sh`, read as it was written).
  The typechecks of the lighter set are those the tab ran outside the lock on the same head three minutes before
  (M-23: exit 0, 0, 0) — a typecheck is not a heavy run (`rules/machine.md`). The launcher is corrected since
  (`patch-light-p3.ts`).

## Round 1 — 2026-12-23

- **Head:** `0e9073e9`, `docs(specs): SPEC-839-p3 — the census says what was built (no defun of T-Lisp: the filter takes an inline lambda); two lines under "Out of this piece" …`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1 to C-8 MET; C-9 and C-10 DEFERRED. Six MINOR (F-1 to F-6). `GRADE: 9/10` — the bar, at round 1; the loop stops at the first 9.
- **Coach:** none (a round at the bar).
- **Tokens (bytes / 4):** prompt 18573, spec 4617, verdict about 1040 (4,178 bytes), coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec (C-9 and C-10) are judged from these lines. The piece was REBASED twice
before the landing: main moved by two commits of documentation (`e6d7e32c`, `a300c1a0`: two files and then one,
under `docs/rfcs/`; no file of the piece and no file of a test touched; no conflict), and the numstat of the piece
against the last of them is 18 files, +1258 −117 (M-22, M-23). The head that lands is the one this Evidence is
committed on; its code and its rows are those of `cf5e941c`, the head the walk copied (`git diff --stat
cf5e941c..HEAD -- src test docs/tmax` answers nothing).

- **Rows seen red on the tree of main (C-9):** M-14 — 28 rows; 25 ran on a clone of main `2a4df20a` with the files
  copied in: 3 pass, 22 fail, each red read as the defect's (`p3-round-1-red-on-main.log`); the two rows added
  after that red, both red on the clone (`p3-round-1-red-on-main-2.log`). The row added at the bar (the guard of
  the removal in the file of the real client) is a row about a helper of that file: it pins the guard, and is no
  regression test of the editor.
- **Mutations (C-10):** 22 of 22 killed; the control green, each file of rows alone (`w1-p3-walk.log`, the logs
  under `GRADE/839/logs/mutations-w1-p3/`; on `cf5e941c`, 03:20 to 03:28, under the lock, 8m10s).
- **Full unit suite:** 9,901 pass, 10 skip, 1 todo, 25 fail, 9,937 rows across 502 files, on `97d6b6b3` (02:20 to 02:48,
  under the lock; `s1-p3-suite.log`). By name against the baseline of main `2a4df20a` (`s1-p3-compare.log`): 20
  AS ON MAIN, 5 NEW, 6 GONE. Three of the five were this piece's — three rows that count the lines of the
  reference with a word (M-21) — and are closed; the two others are rows of a real client under the load of a heavy
  run, red on the clone of main by other rows of the same file in the same load (M-21). The head that lands ran the
  LIGHTER SET of the order in the place of the suite again (M-22, M-23), because the delta of main touches no file
  of the piece.
- **The files that can see both, alone:** on `728a889d`, 39 files of tests and the probe of the cost
  (`e2-p3-light-rows.log`, `e2-p3-light-rows-b.log`): 37 green; `helpful-rich-help` red — the red of main
  (M-18); two red by a wait that ended under the load of another tab's heavy run, green on the branch when it
  ended and green on the clone of main (`e2-p3-two-branch.log`, `e2-p3-two-on-main.log`). On `5834b855`, the
  head that lands (`e3-p3-rows.log`): 14 files, 14 green — the two files of the piece (18 and 10 rows), the two
  of #807, the two counting files, the three of the count of the word, and four more.
- **Sweep:** 64 passed, 1 failed — `eval-47-tabs-viewport-misc.yaml`, the name the sweep of main fails: as on main
  (`e2-p3-light-sweep.log`, 05:35 to 05:42 under the lock, on `5834b855`).
- **Typechecks:** src, test, whole: exit 0, 0, 0 on `5834b855` (`typecheck-*-e3-p3.log`, 05:32 to 05:33); under the
  lock on `97d6b6b3`: exit 0, 0, 0 (`s1-p3-chain.log`). The take of the lighter set ran none (M-24).
- **The cost on the built code:** M-16 and M-23 (the least of nine: the key of the table 0.11 ms an ask at the
  three names of a fresh editor, 4.37 ms at 2000; a rebuild 29 ms and 70 ms).
- **Landing:** main: the head this Evidence is committed on. Grade 9 at round 1. The comment on the issue is
  written from this record.
