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

## Round 1 — not run

## Evidence (written once, at the end)
