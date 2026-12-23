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
  and the row of the guard of the removal.
