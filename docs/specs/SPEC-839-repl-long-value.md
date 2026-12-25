# SPEC-839-repl-long-value — a long value printed over several lines in the REPL (#839, piece 3, item 5)

Status: GRADE 9 at round 1 (glm-5.4[1m], 2026-12-25 at 11:05; the six MINOR of the record on the code and the rows fixed at the bar,
three lines of the record corrected or said) and LANDING on main on 2026-12-25: the commit that carries this line, pushed without force
(its head and its hour are in the comment on the issue and in the lines of the tab: a time is read from the clock, never typed for a
push to come); piece 3, ITEM 5 of the census of the REPL (after the completion at the prompt, main `1b334cfd`; the search of the history,
main `d8a86b2c`; the history kept across sessions, main `1dccb184`; the clear, main `ce3bf118`) — built on the decision of the user of
2026-12-23 (Q-C "One by one"), on the six points the lead wrote at 07:57 on 2026-12-25 (they stand by the word of the lead in the pane
of the tab, unless the user answers otherwise) and on the recommended options of Q-AF, Q-AI, Q-AL and Q-AM below; the branch was rebased
once before the landing (on main `d5e203bf`, whose delta shares no file of CODE with the piece) and the LIGHTER SET ran on the rebased
head by the decision of the lead (the sweep once, the three typechecks, the files that can see both alone), and the mutation walk ran on
the head after the rebase; **the issue STAYS OPEN**: the items 6 and 7 of the census follow, one by one

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-839-repl-long-value.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

Piece 3 of three of #839 (`LISPENV839-ORDER.md`), its FIFTH item. The census of the REPL, posted
2026-12-22 at 23:36, recommended seven items; the user chose that they are built one by one. Item 5 is this
piece: "a long value over several lines". The other items (the definition of a name and the expansion of a
macro, `eval-region` and the loading of a file, the inspector, the tracer) are not in it.

## Goal

In the buffer `*tlisp-repl*` the value of an input is written on ONE line, however long. The real client cuts that
line at the edge of the window: of a list of forty numbers written on one line of 204 cells in a terminal of 100
columns, the screen shows the first 96 and nothing says that the rest is there (the cursor must be taken to the end
of the line, in the normal state, for the window to scroll sideways). After the piece, when the line of a value —
the marker `=> ` and the value — is wider than the cells of the text of the window, the value is written over
several lines by the formatter the page of a variable in *Help* already uses (`format-value`), with two switches
the piece gives it: the opening bracket and the first element stay on the line of the marker, the elements after
fill the lines under the first element and go on on the next line when the edge comes, a hashmap
writes a pair by line, a collection inside that fits stays on its line, and the whole value is written. The page of
a variable keeps the way it writes a value today. A value that fits is on one line, character for character as
today. An atom is never broken. One variable of the module turns it off, and one command
by M-x turns it.

## Decisions of the user

- 2026-12-21 (about 14:00): "let's address the gaps as well. The goal is to get a proper lisp
  developing environment less the debugger" (comment 2 on #805): the three points of #839 are
  the piece of this tab, the debugger is left out.
- 2026-12-23, about 00:10 (a dialog of the lead; `LISPENV839-ORDER.md`), the census of
  the REPL: **Q-C: "One by one (Recommended)"** — the items 2 to 7 of the census are built one by one,
  each starting when the one before lands. This piece is the fifth.

No decision of the user was given on this item before round 1. The six points of the lead of 2026-12-25 at 07:57
(`LISPENV839-ORDER.md`, its last block) are proposals, each with its recommended option: they are the points Q-AD,
Q-AE, Q-AH, Q-AI, Q-AJ and Q-AK under Open.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | WHEN. A value whose line fits — the marker `=> ` and the value together take at most as many cells as `window-text-width` answers in the REPL — is on ONE line, character for character as before the piece: the line is `=> ` and the string the door of the evaluation gives as `value`, for a list, a hashmap, a string, a symbol, a number, `nil`, `t`, a function, and for an empty list and an empty hashmap. The line of exactly the width is on one line; ONE cell more is broken. An error is written as before, over as many lines as before | `test/unit/repl-long-value-839.test.ts`: the rows `C-1 …` |
| C-2 | THE BROKEN VALUE: A LIST IS FILLED. A list that does not fit: `=> (` and its first element on the first line. An element after it that is written on ONE line joins the line of the element before, after one space, while that line still ends before the edge of the text of the window; when it does not, and for every element that is itself written on several lines, the element begins a line of its own, begun FOUR cells in (three blanks for the marker and one of indentation: under the first element of the list, one cell right of its bracket). A list inside that fits on the line it is begun on stays on that line; one that does not is broken the same way, begins a line of its own, and its own lines are begun under its first element. The closing bracket is at the end of the last line when that line still ends before the edge, and else on a line of its own under the opening bracket | same file: the rows `C-2 …` (the text of the buffer compared line by line) |
| C-3 | THE BROKEN VALUE: A HASHMAP, A PAIR BY LINE. A hashmap that does not fit: `{` and its first pair on the first line; every pair after on a line of its own, begun four cells in, under the first key; a key and the value of a pair are written as the page writes them (`"key"` and the value), in the order the hashmap holds them; a value that is broken inside a pair has its lines after the first under its first element (one cell right of its first character: the cell of its bracket is not written twice). An empty list `()` and an empty hashmap `{}` are never broken. In both, the text of a broken value is the text `format-value` gives for the cells left after the marker, with its two switches on, every line after the first begun by three blanks before the indentation the formatter gives it | same file: the rows `C-3 …` |
| C-4 | THE ATOMS. A string or a symbol wider than the window is on ONE line, as before the piece: nothing of it is broken; a number is never wider than the window (a long number is written in its short form with a power of ten: `9.9999999999998e+27`); inside a broken list such an element stands alone on its line, and the element after it begins a new line. The dialect has no vector: there is none to break | same file: the rows `C-4 …` |
| C-5 | THE WHOLE VALUE, AND THE PAGE AS IT WAS. A list of a hundred elements is written whole: the hundred, and no part that says how many are left out; so is a hashmap of sixty pairs; so is a list on ONE line when the switch is off. The limit of twenty levels stays: a collection at the twenty-first is written `...`. The page of a variable keeps both its rules: `format-value` with ONE or TWO arguments answers as before the piece — at most 50 elements, then `... N more`, and a list broken before EACH element — and every row of `variable-page-425` holds but the one whose count of arguments moves (C-13) | same file: the rows `C-5 …` (and a row that calls `format-value` with two arguments beside the call with four); `test/unit/variable-page-425.test.ts` |
| C-6 | THE SWITCH. `tlisp-repl-pretty-print` is a variable of the module of the REPL, exported, `t` in a fresh editor; its docstring follows the rules of #447 and #448. nil: every value is on one line, as before the piece, a list of a hundred elements included; `t` again: the values that do not fit are broken. The variable is read from outside the module by its qualified name. An init file turns it by the command (C-7), as it changes the two settings of the history by their functions: `setq` on a qualified name is an error | same file: the rows `C-6 …` |
| C-7 | THE COMMAND. `tlisp-repl-pretty-print-toggle` is a command of the module of the REPL, among the commands `M-x` lists; its docstring follows the rules. It turns the variable and changes no buffer, no cursor and no mode: it can be run from any buffer. After it the status line says `The REPL prints a long value over several lines` when the variable is now `t`, and `The REPL prints a long value on one line` when it is now nil | same file: the rows `C-7 …` |
| C-8 | THE VALUE, BY THE DOOR. `editor-eval-tlisp` takes an optional THIRD argument. With ONE or TWO arguments it answers exactly as before the piece (the row S-16 of `eval-435` holds untouched). With a third argument that is not nil and a form that gives a value, the hashmap has also `object`: the value as the interpreter holds it — a list, a hashmap, a string, a function, `nil` — and its other keys are as before. With a form that fails, the hashmap is as before: no `object`. The manual says the third argument and its examples are checked | `test/unit/repl-long-value-839.test.ts`: the rows `C-8 …`; `test/unit/eval-435.test.ts`, `test/unit/tlisp-reference-469.test.ts` green; `docs/tmax/tlisp.texinfo` |
| C-9 | THE BUFFER AFTER A PRINT. The lines of a broken value are lines of the transcript, as the lines of an error of several lines are: fixed; the form is ONE range in the language; the marker on the first line has the face and the lines of the value have none; the cursor is at the end of the new prompt in the insert state; the buffer is not modified; an input evaluated then prints as before, under the lines; the history holds the input once and `M-r` offers it on one row | same file: the rows `C-9 …` |
| C-10 | THE UNDO AND THE CLEAR. After a broken value `u` says `Already at oldest change`, as after any print. `C-l` removes the lines with the rest of the transcript and leaves the prompt as item 4 says; in the insert state `Escape` then `u` puts them back, as it puts a transcript back | same file: the rows `C-10 …` |
| C-11 | THE OTHER DOORS. `M-:` (`eval-expression`) and `SPC e e` (`eval-last-sexp`) echo a long value on ONE line on the status line, as before. A form evaluated by `SPC l l` in a buffer of T-Lisp prints in the REPL as the prompt prints it: broken when it does not fit and the switch is on (it is the buffer of the REPL). `tmax -e` is not on the path of the piece: the launcher hands the form to the client, which prints what the socket answers (`src/cli/launcher.ts:394`); neither the module of the REPL, nor `format-value` with its switches, nor the third argument of the door is on that way — read in the code; no row drives the launcher (a file of tests that names it is classed in the table of #502) | `test/unit/repl-long-value-839.test.ts`: the rows `C-11 …` |
| C-12 | THROUGH THE REAL CLIENT. In a terminal of 100 columns: (a) a list whose line has 204 cells prints its elements on rows FILLED under the first element of the list (eighteen numbers of four digits on a row: three rows), the new prompt on the row after them, the cursor of the terminal at the end of the prompt, the mode line in the insert state; (b) `C-l` clears it; (c) THE WORKSPACE: after `workspace-save` the entry of the REPL holds the lines, its count of fixed lines grown by the lines of the value; in a NEW daemon and a NEW client on the same HOME the buffer comes back with them and its prompt protected, and an input typed by keys prints under them; (d) after the toggle command the next long value is on one line and its row is cut at the edge of the window, as before the piece | `test/unit/repl-long-value-client-839.test.ts`: the rows `C-12 …` |
| C-13 | THE INVENTORIES, THE MANUAL AND THE FILES AROUND. The two counting files are up to date (`command-docstrings-429`: the callables 1802 → 1803 and the commands 295 → 296; `tlisp-repl-393`: 1802 → 1803); the frozen list of the API and the count of the registry do NOT change (no primitive is added: `editor-eval-tlisp` takes one optional argument and `format-value` two) and stay green; the docstrings of the piece follow the rules of #447 and #448; the section of the REPL of the manual says when a value is broken, how, the name of the formatter and its two switches, the variable and the command; the reference says the third argument of `editor-eval-tlisp`, and its examples are checked; the `.info` files are built from the manuals. Rows of landed pieces move with the signatures: the row V-4 of `variable-page-425` that counts the arguments of `format-value` (four arguments are a call, five are an error), in a commit of its own that says why; and the TWO checked examples of the manual that show the arity of `editor-eval-tlisp` (their message names the third argument), in the commit of the door, which says so. The files of the pieces before that evaluate at the prompt in the editor of the process or read the real client are green | those files; `docs/tmax/tmax.texinfo`, `docs/tmax/tlisp.texinfo`, `docs/tmax/*.info`; the diff in the record |
| C-14 | The rows of the piece are SEEN red on the tree of main before the code, by name (record) | the record, "Measured before round 1" |
| C-15 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of the main the branch stands on after the rebase — or, when main moved and its delta shares no file of CODE with the piece, the lighter set the order gives this tab (the files that can see both, alone; the three typechecks; the sweep once); the typechecks (record) | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

Measured on 2026-12-25 between 07:59 and 08:20 on main `2dbfee8d` (the base of the branch; no file of `src/`
changed), in the editor of the process, in a real daemon of the tree with its real client, and in the Emacs 30.1 of
the machine of the user. The probes: `GRADE/839/probes-p3i5/` (`probe-a.test.ts`, `probe-c.test.ts`: the editor of the
process; `probe-b.ts`: the real client; each row under a HOME of its own). The logs: `GRADE/839/logs/p3i5-probe-a-1.log`
and `-2.log`, `p3i5-probe-b-1.log` to `-8.log`, `p3i5-probe-c-1.log` and `-2.log`, `p3i5-pp-emacs-1.log` and `-2.log`
(a log is never written over: the record says what each run taught). The lines M-1 to M-14 of the record say each
measure.

| Class | Count | Where the list comes from |
|---|---|---|
| What the REPL does today with a long value | one line, however long: a list of forty numbers is a line of 204 cells. The real client (100 columns, 30 rows) shows the first 96 cells of it and nothing says that the rest is there; with the cursor taken to the end of the line in the normal state the window scrolls sideways and shows the end (M-1, M-2) | the probe A (A1, A7); the probe B (B2) |
| The width of the text of the window | `window-text-width`: 76 in the editor of the tests (a window of 80), 96 in the real client (100). The page of a variable asks it for the lines of its own page (`window-text-width 1`); the REPL has the gutter of the buffer shown | `(window-text-width)`; `src/editor/api/window-ops.ts:729` |
| The cells of a string | `string-display-width`: a CJK sign and an emoji 2, a tab to the next multiple of the width of a tab, a base with its marks 1 (M-3) | the probe A (A5); `src/tlisp/stdlib.ts:657` |
| The door of the evaluation | `editor-eval-tlisp` gives `ok`, `value` (a STRING: the value as `valueToString` writes it), `error`, and `diagnostic` on a failure. The value itself is not given: the module of the REPL cannot break what it does not hold (M-4) | `src/editor/api/eval-ops.ts:145`; the probe A (A2) |
| The printers in the editor | ONE writes a value as text: the door's `valueToString` (a string between quotes, raw; a lambda `#<function>`). `prin1-to-string` is the standalone's (not bound in the editor: `Undefined symbol`); `(format "%s" …)` in the editor writes `[object Object]` for a list and `[object Map]` for a hashmap (M-5) | the probe A (A3); `src/tlisp/values.ts:207`; `docs/tmax/tlisp.texinfo` (`prin1-to-string`: "the standalone only") |
| The reader | `read-from-string` reads lists, symbols, numbers and strings between quotes with their escapes; it reads no hashmap (`{"a" 1}`: `Unexpected character '{'`) and no function: the printed string of the door cannot be read back into a value (M-5) | the probe A (A4) |
| A formatter of a value over several lines EXISTS | `format-value (VALUE &optional WIDTH)`: the text of a value (RFC-052, 6.3; decision 2 of the user: "Window width"): a collection that fits is one line; one that does not is broken before EACH element, an element one cell right of its opening bracket; the closing bracket on the last row; at most 50 elements then `... N more`; 20 levels. Its atoms are written by its own printer: a string with six escapes, a lambda `#<function anonymous>`. It is used by ONE caller, the page of a variable; it has no entry in the manual. Its arguments are pinned: three are an error (M-6) | `rg -n "format-value" --glob '!*.info' --glob '!GRADE/**' --glob '!agents/**' --glob '!docs/**'`: `src/editor/api/describe-ops.ts` (5 lines), `src/tlisp/core/commands/describe.tlisp:1106`, `test/fixtures/help-429/callables-of-main.json`, `test/fixtures/help-428/pages-of-main.json`, `test/unit/variable-page-425.test.ts` (51 lines); `rg -c "format-value" docs/tmax/tmax.texinfo docs/tmax/tlisp.texinfo`: nothing |
| What the pretty printer of Emacs does (Emacs 30.1, `pp-to-string`, 40 columns) | a list that fits is one line; one that does not is FILLED: as many elements as the line holds, the lines after the first begun under the first element; a list inside that fits stays on its line; a string and a symbol are never broken (the next element begins a new line); a hash table writes its pairs as units; a vector as a list (M-7). Two more rules, measured after the word of the lead: a list inside that is broken begins a line of its OWN, never after an element on the same line, and fills its own lines; a hash table of pp is filled word by word, a key at the end of a line and its value on the next (pp writes a hash table as data of a form): the pair by line is the point 4 of the lead, not a measure of pp (M-16) | `GRADE/839/logs/p3i5-pp-emacs-2.log` and `-3.log` (`/tmp/l839m/emacs/pp-measure-2.el`, `-3.el`, run with `-Q --batch` under a private HOME) |
| What `format-value` writes on the shapes of the piece (width 73) | ten short numbers: one line; a hashmap of two pairs: its four parts on four lines; a list of sixty numbers: 51 lines, the last `... 10 more)`; a string of 102 cells and a symbol of 90: one line each; a list nested 25 deep: `...` from the twentieth (M-8) | the probe A (A11, `p3i5-probe-a-2.log`) |
| The prototype in the real client | the line of the value replaced by `format-value`'s text with a margin of three cells: the rows show `=> (100` then `    101` and so on, under the first character of the value; the window scrolls to the prompt; the cursor at its end. `C-l` clears; `Escape` then `u` puts the lines back (the clear made in the insert state); the workspace holds them (99 fixed lines after three prints) and a new daemon brings them back; an input prints under them (M-9) | the probe B (B3 to B6, `p3i5-probe-b-8.log`) |
| The cost (no time is a time: the lock was held by another tab) | the door alone, in the editor of the process: a list of 1,000 elements 2 to 9 ms, of 10,000 55 to 67 ms, nested 200 deep 16 ms. In the daemon, by the socket: 597 ms for 10,000; `format-value` on it, 2 ms (M-10) | the probe A (A9); the probe B (B7) |
| A value that holds itself | cannot be made by `hashmap-set`: it answers a NEW hashmap and leaves the one it was given as it was (a list is never changed in place) (M-11) | the probe C (C1) |
| A variable of a module, set from outside | `setq` on a qualified name is an error (`set!: variable '…' is not defined`); read by its qualified name it answers. An init file changes a setting of the REPL by the COMMAND or the function of the module, as the manual says of the two settings of the history (M-11) | the probe C (C2); `docs/tmax/tmax.texinfo:1741` |
| A number wider than the window | there is none: the printer of the door writes a long number in its short form with a power of ten (`(* 99999999999999 99999999999999)` gives `9.9999999999998e+27`), and `1` followed by thirty zeros `1.2345678901234568e+29` (the probe `show-small`, `p3i5-show-5.log`) | the door, read in the editor of the process |
| The types of the dialect | ten: nil, boolean, number, string, symbol, list, function, macro, hashmap, promise. No vector (M-12) | `src/tlisp/types.ts:15` |
| The names the piece adds | 1 command of T-Lisp (`tlisp-repl-pretty-print-toggle`), 1 variable of T-Lisp exported (`tlisp-repl-pretty-print`), 1 key of a hashmap (`object`), 0 primitive of TypeScript: `editor-eval-tlisp` takes an optional third argument; `format-value` takes two: WHOLE and FILL. No callable of the editor holds `pretty` today (1861 callables, 295 commands) | the probe A (A6); `git diff 2dbfee8d..HEAD -- src` |
| The two primitives the piece touches, and what pins them | the door: 7 files under `test`, `tmax-use` and `scripts` name it; ONE row pins its whole answer (`eval-435`, S-16 "two names of today do not change"); the manual has 8 examples of a value, 3 of a failure and 4 of an error of the call (2 of the arity). `format-value`: the row V-4 "a width that is neither a number nor nil is an error; so is a call without a value or with two widths" counts its arguments (`variable-page-425.test.ts:250`; after the piece four are a call and five an error) | `rg -l "editor-eval-tlisp" test tmax-use scripts`; `sed -n 10820,10862p docs/tmax/tlisp.texinfo`; `test/unit/variable-page-425.test.ts` |
| The inventories a new command turns red | 2: `command-docstrings-429.test.ts` (the callables 1802 and the commands 295 on main) and `tlisp-repl-393.test.ts` (1802) — each by one. The frozen list of the API and the count of the registry change not | the two files |
| The test files that name the module of the REPL, and those that evaluate at its prompt | 23 files under `test/unit` name the module; 10 call `(tlisp-repl)`: 6 evaluate at the prompt in the editor of the process (`tlisp-repl-393`, `repl-colour-490`, `repl-completion-839`, `repl-history-839`, `repl-history-file-839`, `repl-clear-839`) and the other 4 type nothing at its prompt (`ranges-travel-495`, `reload-module-406`, `scratch-buffer-805`, `workspace-major-mode-496`); 4 files drive the real client (`repl-clear-client-839`, `repl-completion-client-839`, `repl-history-client-839`, `repl-history-file-client-839`). Every one of them can see the piece (the switch is ON by default): each runs after the build. The piece adds one file to each group, both with a HOME of their own (`repl-long-value-839`, `repl-long-value-client-839`) | `rg -l 'tlisp-repl' test/unit` (23 lines); `rg -l '\(tlisp-repl\)' test/unit` (10 lines) |
| The playbooks of the sweep that open the REPL | 2: `tmax-use/playbooks/tlisp-repl.yaml`, `tmax-use/playbooks/reload-module.yaml` (read after the build: a value they print wider than their window would change the rows of the playbook) | `rg -l 'tlisp-repl\|TLISP>' tmax-use` |
| The rows that hold the texts the piece writes | `manual-mode-keys-470` (no key is bound: the piece adds none); `description-rules-447` (R1 to R6 on the two docstrings); the checked examples of the section "Evaluating T-Lisp" (`tlisp-reference-469`, `eval-435`) | `test/unit/manual-mode-keys-470.test.ts`, `test/unit/description-rules-447.test.ts` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or
the text: it is put to the user before round 1.

The labels Q-A to Q-C are those of the CENSUS, Q-E to Q-H those of item 1, Q-I to Q-K those of
item 2, Q-L to Q-S those of item 3, Q-T to Q-AC those of item 4. The points of this item begin at Q-AD.
Q-AD, Q-AE, Q-AH, Q-AI, Q-AJ and Q-AK are the six points the lead wrote at 07:57 with their recommended
options; none is decided by the user.

- **Q-AD (asks) When a value is written over several lines.** (a) When its LINE — the marker `=> ` and the value —
  is wider than the cells of the text of the window (`window-text-width`); a value whose line fits is on one line,
  character for character as today. (b) When the value alone is wider than the window (a line three cells past the
  edge is kept on one line). Recommended: (a), the point 1 of the lead; the whole line is what the window shows.
  State: built on (a).
- **Q-AE (asks) How the value is broken.** The lead recommended at 07:57: "the model of the pretty printer of
  Emacs (`pp`): an opening bracket and its first element on the line, a break where the content does not fit, the
  elements aligned in a column". The census found that the editor HAS a formatter of a value over several lines:
  `format-value`, built for the page of a variable under decision 2 of the user (RFC-052: "the value breaks where
  the window ends"), whose rule is one element by line. (a) [built] The model of `pp` as it was measured, as a
  switch of that formatter (its fourth argument, FILL): a list is FILLED — as many elements as a line holds — the
  lines after the first under the first element, a collection inside that fits stays on its line, and one that is
  broken begins a line of its own; a hashmap writes a PAIR by line (the point 4 of the lead). The walk of the
  value is the one the page uses: no second formatter is built, and the page of a variable keeps its way (one
  element by line, fifty at most). (b) The way of the page as it is today, with no switch: one element by line,
  a key on a line and its value on the next, fifty elements at most — one way to write a value in the editor, but
  not the model the lead recommended (forty numbers are 40 lines there and 3 here). (c) The model of `pp` for the
  REPL AND for the page: the way of the page changes under the decision of RFC-052. Recommended: (a), the point 2
  of the lead; the tab had proposed (b) at 08:20 as a POINT FOR THE LEAD and the lead answered that the six points
  stand. State: built on (a).
- **Q-AF (asks) Where the lines after the first begin.** (a) Four cells in on the screen: three blanks for the marker and the
  indentation of the value, so the elements stand under the first element (what the prototype showed: `=> (100` and `    101` under
  it). (b) At the
  first column, as the page of a variable writes its continuation. Recommended: (a): the elements of one list are
  in one column. State: built on (a).
- **Q-AH (asks) The switch.** (a) One variable of the module of the REPL, `tlisp-repl-pretty-print`, `t` by
  default, exported (read from outside by its qualified name); nil gives the one-line output of today; one command
  by M-x turns it, from any buffer; an init file turns it by the command. (b) A variable of the core, set by
  `setq` from an init file. Recommended: (a), the point 3 of the lead as it can be built: `setq` on a qualified
  name is an error (measured), so every setting of the REPL is changed by its command or its function. State:
  built on (a).
- **Q-AI (asks) What is never cut, and whether a long value is written whole.** An atom — a string, a symbol, a
  number, a function — is never broken, even wider than the window: built as the point 4 of the lead says. A list
  and a hashmap are broken; the dialect has no vector. The element left OUT is the point here: `format-value`
  writes at most 50 elements, then `... N more` (the rule of the page). (a) The REPL writes the WHOLE value:
  `format-value` takes an optional third argument, WHOLE, and the page of a variable keeps its fifty; the limit
  of 20 levels stays. (b) The fifty of the page stay in the REPL: a list of a hundred elements shows fifty and
  says `... 50 more`. Recommended: (a): a REPL answers what it was asked whole, and a page of help is a summary.
  State: built on (a).
- **Q-AJ (asks) The other doors.** (a) `-e` on the socket, a script, `M-:` and `SPC e e` keep the one-line
  answer (they do not print in the buffer of the REPL); `SPC l l` — the form of a file, printed in the buffer of
  the REPL — is written as the prompt writes it: broken when it does not fit. (b) `SPC l l` keeps one line too.
  Recommended: (a), the point 5 of the lead ("the pretty printer is of the buffer of the REPL alone"): it is the
  same buffer and the same print. State: built on (a).
- **Q-AK The buffer and the transcript.** Built as the point 6 of the lead says: the lines are IN the buffer;
  the undo, the clear (`C-l`) and the workspace (SPEC-495) see them; `M-r` is not touched. No option.
- **Q-AL (asks) How the module of the REPL gets the value.** The door gives the value as a STRING only, and
  that string cannot be read back (no hashmap, no function). (a) `editor-eval-tlisp` takes an optional THIRD
  argument: when it is not nil, the hashmap has also `object`, the value as the interpreter holds it. A call with
  one or two arguments answers as before. (b) Every answer of the door has `object`: the row S-16 of `eval-435`
  ("two names of today do not change") and the 8 examples of a value in the manual change. (c) A new primitive
  beside the door that evaluates and gives the value: a second door. Recommended: (a): one door, and nothing
  changes for those who do not ask. The price, said: the TWO checked examples of the manual that show the arity of the
  call move (their message names the switch), and the row V-4 of `variable-page-425` that counts the arguments of `format-value` moves with Q-AI (a).
  State: built on (a).
- **Q-AM (asks) How an atom is written inside a broken value.** (a) As `format-value` writes it, its own
  printer: a string with its six escapes (`"a\"b"`), a lambda `#<function anonymous>`. A value that FITS is
  written by the door's printer, as today (a string raw between its quotes, a lambda `#<function>`): so ONE string
  can be written two ways, by whether its collection fits. (b) The atoms of a broken value as the door writes
  them: a change in `format-value`. Recommended: (a): the formatter is taken as it is, and the escaped form is
  the one that can be read back. State: built on (a).

## Out of this piece

- `format-value` and the primitives of the help pages have no entry in the manual (measured: no line names it in
  the two manuals): a documentation piece. This piece says the name and the two switches in the section of the REPL
  alone.
- The way the page of a variable writes a value (one element by line, fifty at most) is a decision of RFC-052;
  a change of it (Q-AE (c)) is a piece of its own.
- A string that holds a newline is on several lines of the buffer by itself, today and after the piece (the
  printer of the door writes a newline as a newline): read, not judged.
- In the editor of the tests a long line is not shown; in the real client one is cut at the edge of the window
  and scrolls sideways with the cursor (#497). The REPL does not wrap: out of this piece.
- A form of 48,891 characters sent in ONE line on the socket got no answer in 30 seconds (the reader of the probe
  or the daemon's): read, not judged; for the tool.
- After a new daemon brings the buffer of the REPL back as the buffer shown, the client comes up in the normal
  state with the REPL current (the probe B, session 2): as before the piece.
- The other items of the census of the REPL: the definition of a name at point and the expansion of a macro,
  `eval-region` and the loading of a file not open, the inspector, the tracer.
- The points of items 1 to 4 that are for other issues stay in their specs: M-x does not see a command typed at
  the prompt (#872), the list draws an input of several lines on one row by its line (#690), a row of #807 at the
  edge of its limit, `helpful-rich-help` red on main, `json-read-from-string` reads no escape.
- The debugger (left out by the user); #835; the gaps #818 to #822.

## Where the rest is

- The record of the run: `RECORD-839-repl-long-value.md`.
- The order of the tab: `LISPENV839-ORDER.md` (not committed); the handoff that led the items before:
  `LISPENV839-HANDOFF.md` (not committed).
- The evidence (logs, probes, verdicts, coaches): `GRADE/839/` (not committed).
