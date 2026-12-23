# SPEC-839-repl-history-search — a search of the history at the prompt of the REPL on `M-r` (#839, piece 3, item 2)

Status: landed on main `d8a86b2c` on 2026-12-24 at 06:12, grade 9 at round 1 (glm-5.4[1m]; the two MINOR of the
round, both lines of the record, fixed at the bar); piece 3, ITEM 2 of the census of the REPL (the item after the
completion at the prompt, landed on main `1b334cfd`) — built on the decision of the user of 2026-12-23 (Q-C "One by
one") and on the recommended options of Q-I, Q-J and Q-K; **the issue STAYS OPEN**: the items 3 to 7 of the census
follow, one by one

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-839-repl-history-search.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

Piece 3 of three of #839 (`LISPENV839-ORDER.md`), its SECOND item. The census of the REPL, posted
2026-12-22 at 23:36, recommended seven items; the first (the completion at the prompt) landed on
main `1b334cfd`; the second is this piece: a search of the history at the prompt. The other items
(a history kept across sessions, a clear, a long value over several lines, the definition of a
name and the expansion of a macro, `eval-region` and the loading of a file, …) are not in it.

## Goal

In `*tlisp-repl*` a key searches the history — the inputs evaluated at the prompt, which today
`Up` and `Down` recall one at a time. `M-r` opens a prompt over that history, as `M-x` opens one
over the commands: the words typed match in any order, the list narrows as they are typed, and
`Enter` puts the input selected at the prompt of the REPL, in place of the draft; nothing is
evaluated. `Escape` leaves the draft, the cursor and the state of the editor exactly as they
were. After `Enter`, `Up` and `Down` go on from the input chosen as if it had been recalled, and
the draft typed before the search comes back with `Down`. The piece is T-Lisp alone, in the module
of the REPL: one command, the table of the list and its accept function, one binding. No handler
of TypeScript changes.

## Decisions of the user

- 2026-12-21 (about 14:00): "let's address the gaps as well. The goal is to get a proper lisp
  developing environment less the debugger" (comment 2 on #805): the three points of #839 are
  the piece of this tab, the debugger is left out.
- 2026-12-22, about 23:00 (the word of the lead): "FIRST a census … posted as a question with a
  RECOMMENDED order …; THEN build the FIRST item of the recommended order only". The census was
  posted at 23:36 with seven items; its second is "search of the history (M-r)".
- 2026-12-23, about 00:10 (a dialog of the lead; `LISPENV839-ORDER.md`, its last block), the census of
  the REPL: **Q-C: "One by one (Recommended)"** — the items 2 to 7 of the census are built one by
  one, each starting when the one before lands. This piece is the second.
- 2026-12-24, about 03:00 (the word of the lead to the fresh session of the tab): item 2 is "a
  search of the history at the prompt (M-r)"; "Every key is measured in a real client before it is
  bound"; "ONE comment on #839 that does NOT close it (the user: One by one)".

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | THE COMMAND AND THE LIST. `tlisp-repl-history-search` is a command of T-Lisp (it declares `(interactive)`) in the module of the REPL. In `*tlisp-repl*` it opens ONE prompt in the minibuffer (`completing-read`: the prompt `History search: `, a match required, the history name `tlisp-repl-history-search`); its table `tlisp-repl-history-table` answers the inputs evaluated at the prompt, the NEWEST first, each a candidate whose value and display are the input itself; an input evaluated twice is two rows (Q-K); a form printed by `SPC l l` is no input and is absent. With an EMPTY history no prompt opens and the status line says that the history is empty. In a buffer of another mode the command opens no prompt and the status line says it runs in the REPL | `test/unit/repl-history-839.test.ts`: the rows `C-1 …` |
| C-2 | THE SEARCH, IN THE PROMPT. The words typed match in any order (the styles of the completion); the list narrows as they are typed; `C-n` and `Down` move the selection down, `C-p` and `Up` up; `Tab` puts the input selected into the input of the search; `Backspace` takes back a character; `Enter` with an input selected closes the prompt and hands that input to the accept function; `Enter` with NO input matching (the list empty) does nothing and the search stays open; `Escape` and `C-g` close the search and hand nothing to the accept function | `test/unit/repl-history-839.test.ts`: the rows `C-2 …` |
| C-3 | ESCAPE AND ENTER, FOR THE DRAFT. The draft typed at the prompt before the search is written by nothing that the search does. After `Escape` or `C-g`: the line of the prompt is the draft, the cursor is where it was, the editor is in the state it was in (the insert state in the REPL), and a character typed goes into the draft. After `Enter`: the input chosen stands at the prompt in place of the draft (or of the input recalled before the search), the cursor at its end, the editor in the insert state, and NOTHING is evaluated (the history has no new input, the buffer no new line of a value or of an error). An input of several lines stands at the prompt on its lines | `test/unit/repl-history-839.test.ts`: the rows `C-3 …` |
| C-4 | AFTER ENTER: THE HISTORY GOES ON. The accept function sets the place of the history to the FIRST place of the input chosen (its newest) and keeps the draft typed before: `Up` gives the input before that one and `Down` the input after it, as if that input had been recalled by `Up`; `Down` past the newest input gives the draft back; when an input recalled before the search is replaced, the draft kept is the one typed before THAT recall. An input handed to the accept function that is not in the history (a caller by hand alone can do it: the search asks for a match) leaves the place at the draft, and that input stands at the prompt as THE DRAFT: `Up` goes to the newest input and `Down` brings it back | `test/unit/repl-history-839.test.ts`: the rows `C-4 …` |
| C-5 | THE KEY, THROUGH THE REAL CLIENT. `M-r` is bound to the command in the INSERT state of the mode of the REPL alone (one line of the module). In `*tlisp-repl*` (opened by `SPC e z`, a history made by keys): with a draft typed, `M-r` opens the search: its prompt `History search: ` stands on a line of its own with the list UNDER it, the inputs newest first, and the draft of the REPL is intact; `zz` typed leaves the inputs that hold it; `C-n` moves the selection; `Enter` puts the input selected at the prompt of the REPL and nothing is evaluated; `Escape` gives the draft back, the insert state, the cursor at the end of the draft, and a character typed joins the draft; with the POPUP of the completion open, `M-r` closes the popup and opens the search, the draft intact; in the NORMAL state of the REPL `M-r` changes nothing; in a buffer of another mode `M-r` is unbound: nothing is typed and the status line says `Unbound key in insert mode: M-r` (the message of the handler of the insert state in a buffer without the mode; in the REPL on main it read `Unbound key: M-r`) | `test/unit/repl-history-client-839.test.ts`: the rows `C-5 …` |
| C-6 | THE INVENTORIES AND THE MANUAL. The two counting files are up to date (`command-docstrings-429`, `tlisp-repl-393`: three callables more, one command more); the frozen list of the API and the count of the registry do NOT change and stay green; the docstrings follow the rules of #447 and #448; the section of the REPL of the manual tells `M-r` in the table of the keys of the insert state with its command, and the mode docstring of the module tells it too; the `.info` files are built from the manuals; `manual-mode-keys-470` and `description-rules-447` are green | those files; `docs/tmax/tmax.texinfo`, `docs/tmax/*.info`; the diff in the record |
| C-7 | The rows of the piece are SEEN red on the tree of main before the code, by name (record) | the record, "Measured before round 1" |
| C-8 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main `1cd8bdd8`; the typechecks (record) | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

Measured on 2026-12-24 between 03:05 and 03:20 on main `1cd8bdd8` (the base of the branch; no file
of `src/` changed), in the editor of the process and through the real client. Where a key had to be
bound it was bound BY AN EVAL, in the private editor of the probe alone. The logs:
`GRADE/839/logs/p3i2-probe-1.log`, `p3i2-probe-2.log`, `p3i2-probe-3.log`; the probes:
`GRADE/839/probes-p3i2/repl-hist.test.ts`, `repl-hist-2.test.ts`. The lines M-1 to M-14 of the record
say each measure.

| Class | Count | Where the list comes from |
|---|---|---|
| The keys BOUND by the piece | 1: `M-r` in the insert state of `tlisp-repl-mode` | `git diff 1cd8bdd8..HEAD -- src` |
| What `M-r` does on main | unbound in every state: the status says `Unbound key: M-r`, the draft stays | `rg -n '"M-r"' src` (nothing); the probe 2 (K1) |
| How `M-r` arrives | ONE key named `M-r` when Escape and `r` come in one read; in two reads Escape leaves the insert state and `r` is a key of the normal state (a fact of the terminal, not of the piece) | the probe 2 (K2) |
| A binding of the mode against a binding with no mode | the mode: the REPL alone; with no mode: every buffer in the insert state (a file buffer too) | the probe 2 (K2, K4) |
| `M-r` with the popup of the completion open | the popup closes, then the binding runs; the draft is kept | the probe 2 (K3); `src/editor/editor.ts`, `handleKey` ("Any OTHER key closes the popup before it runs") |
| The history as it is | newest first; an input joins at each evaluation at the prompt, also when it errors, also a bare symbol; an input evaluated twice is twice; a form printed by `SPC l l` does not join; the variables are private to the module (read from outside only through the registry of the modules) | the probe 1 and 2 (H1); `tlisp-repl--print` |
| What a prompt opened from the REPL does on Escape | the state, the focus, the buffer, the line of the prompt and the cursor as before | the probe 2 (H2, K5) |
| The doors a prompt needs | the table and the accept function are called BY NAME: an accept function that is not an exported function answers `Undefined function` on `Enter` | the probe 2 (H2); `completion.tlisp` (`completion-table-dispatch`), `minibuffer.tlisp` (`minibuffer-accept`) |
| The styles on a table of strings (the category `plain`) | orderless: several words in any order (`buffer buffer-list` and `defun zz` each find their one input); the empty input lists the table in its order | the probe 1 and 2 (H3) |
| An input of several lines in the list | one row by its line; the counter counts it once | the probe 3 (K6) |
| `Tab` in the list | puts the input selected into the input of the search | the probe 3 (K6) |
| The counter at the end of the prompt of a list | MATCHES/TOTAL: the inputs that match over the whole history (`zz` typed over four inputs of which two hold it reads `2/4`), or `No match` | `src/tlisp/core/completion/vertico.tlisp`, the `"message"` of the view ("the badge of RFC-029"); `p3i2-rows-client-1.log` (the rows took it for selected/matches: corrected) |
| The match written on the line of the REPL while the search goes (as comint and SLY show it) | the preview of the list can do it, and on Escape the draft is LOST: nothing tells the module that a prompt was cancelled (`rg -n "hook" src/tlisp/core/completion/` answers nothing) | the probe 2 (H4) |
| An empty range at the end of the buffer | `buffer-replace-range` refuses it (`TL4001`): the replacement of `tlisp-repl-recall` inserts then; the accept function shares that replacement | the probe 3 (K6, a fault of the prototype); `tlisp-repl-recall` |
| A prototype of the accept that sets no place in the history | `Up` after `Enter` gives the newest input; `Down` gives the input chosen again, not the draft | the probe 3 (K7) |
| What Emacs does | `M-r` is `comint-history-isearch-backward-regexp`, bound in the keymap of comint; the search string is typed AFTER `M-r`; the unfinished input is stored and comes back at the end of the ring; `comint-input-ignoredups` is nil by default (the duplicates stay) | the manual on the machine (the node "Shell Ring"); `comint.el`, lines 244, 541, 1544, 1595, 1865 |
| What SLY does | `C-r` at the prompt starts a transient mode; the prompt reads "History-isearch backward" | `sly.info`, the node "REPL commands" |
| The names the piece adds | 3 defuns of T-Lisp exported by the module of the REPL (the command, the table of the list, the accept function), ONE private function that the piece draws out of `tlisp-repl-recall` (`tlisp-repl--put-input`: the replacement of the input at the prompt, which `recall` and the accept share), 2 texts of the status line; the place of an input is read with `position`, the function of the list library (#438: `tlisp.texinfo`, "Give the place of the first element … equal to x"), not with a function of the piece; nothing of TypeScript | `git diff 1cd8bdd8..HEAD -- src` |
| The inventories a new callable turns red | 2 turn red and are updated: `command-docstrings-429.test.ts` (the callables 1769, the commands 287, on this head) and `tlisp-repl-393.test.ts` (1775). 2 stay green untouched: the frozen list of the API and `editor-api-registry.test.ts` (a defun enters neither) | `test/unit/command-docstrings-429.test.ts` (S-3, S-4); `test/unit/tlisp-repl-393.test.ts` (line 429) |
| The files that name the module of the REPL | 17 files under `test/unit`, 2 playbooks under `tmax-use/playbooks` (`tlisp-repl.yaml`, `reload-module.yaml`), 3 files of `src` that are not the module, the manual of the editor (25 lines) and the reference of T-Lisp (7 lines) | `rg -l 'tlisp-repl' test/unit tmax-use src docs`; `rg -c 'tlisp-repl' docs/tmax/tmax.texinfo docs/tmax/tlisp.texinfo` |
| The rows that count the lines of a manual with a word | 4 files name such a count (`eval-435`, `symbols-436`, `list-library-438`, `idioms-437`): all read `docs/tmax/tlisp.texinfo` (12 lines with the word `defun` today: `rg -c defun`). The piece adds its lines to `docs/tmax/tmax.texinfo`, and none of them holds that word | `rg -n "lines? with the word\|with the word defun" test/unit` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

The labels Q-A to Q-C are those of the CENSUS and Q-E to Q-H those of item 1 (the spec of the
completion at the prompt). The points of this item begin at Q-I.

- **Q-I (asks) The way of the search.** (a) A prompt over the history, as `M-x` is a prompt over
  the commands: the words typed match in any order, the list narrows, `Enter` puts the input at the
  prompt of the REPL. (b) An incremental search typed on the line of the prompt itself, as `M-r` of
  comint and `C-r` of SLY do it: the matching input appears on the prompt line as the pattern is
  typed. (b) needs a new door in TypeScript — in the insert state a mode can own no printable key
  (`src/editor/handlers/insert-handler.ts`: "Printable input still follows insert-char") — and a
  way for the module to learn that a search was cancelled, which no hook of the minibuffer offers
  (the census: a match written on the line of the REPL loses the draft on Escape). Recommended:
  (a). State: built on (a). The input chosen stands whole at the prompt after `Enter`, and an
  input of several lines is whole in the list, on one row by its line.
- **Q-J (asks) What the search starts with.** (a) An empty search: the draft typed before `M-r`
  is kept and is at the prompt again on `Escape`; the words are typed in the prompt of the search
  (as comint: the search string is typed after `M-r`, the unfinished input is stored). (b) The
  draft is the first string of the search. Recommended: (a). State: built on (a).
- **Q-K (asks) An input evaluated twice.** (a) Two rows in the list, as `Up` and `Down` meet it
  twice: the history as it is (Emacs too by default: `comint-input-ignoredups` is nil). (b) One
  row, at its newest place. Recommended: (a); what the history KEEPS is the question of item 3 (a
  history kept across sessions). State: built on (a).

## Out of this piece

- The match shown on the line of the REPL while the search goes, and the draft kept on Escape
  then: it needs a door by which the module learns that a prompt was cancelled (the census). With
  it the list of #690 can preview an input at the prompt. For a later item or a piece of the list.
- The list draws the lines of an input of several lines as so many rows, with nothing that says
  they are one input (the census). The list is #690: for the piece of the list.
- An incremental search typed on the line of the prompt (Q-I, option b).
- A history kept across sessions and what it keeps (duplicates, inputs that errored, a bare
  symbol): item 3 of the census.
- The other items of the census of the REPL: a command that clears the REPL, a long value over
  several lines, the definition of a name at point and the expansion of a macro, `eval-region` and
  the loading of a file not open, the inspector, the tracer.
- The points of item 1 that are for other issues stay in its spec (`SPEC-839-repl-completion.md`):
  M-x does not see a command typed at the prompt (#872), a row of #807 at the edge of its limit,
  `helpful-rich-help` red on main.
- The debugger (left out by the user); #835; the gaps #818 to #822.

## Where the rest is

- The record of the run: `RECORD-839-repl-history-search.md`.
- The order of the tab: `LISPENV839-ORDER.md` (not committed); the handoff that led this item:
  `LISPENV839-HANDOFF.md` (not committed).
- The evidence (logs, probes, verdicts, coaches): `GRADE/839/` (not committed).
