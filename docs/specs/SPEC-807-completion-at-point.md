# SPEC-807 — the completion at point: the contract, the command and the trigger (#807, piece 2)

Status: landed on main `f059bff5` on 2026-12-22 at 21:08, grade 9 at round 3 (7, 8, 9 by glm-5.4[1m]);
piece 2 of 2 built — the issue stays open for the lead (the binary, the stale remote branch, the points
under "Out of this piece"); the comment: https://github.com/mekkamagnus/tmax/issues/807#issuecomment-7952107246.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-807-completion-at-point.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or "Where the
rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

Typing a symbol in the insert state completes against the editor's own names through the popup at a
point that piece 1 landed: T-Lisp gathers the candidates, orders them, and hands the rows to
`popup-at-point-show`; nothing in TypeScript decides what the completion offers.

The completion is a CONTRACT with pluggable sources: `(completion-at-point-functions)` is a list of
source functions; each is asked with the start, the end and the text of the symbol before the cursor and
answers `(START END TABLE)` — a list of the three — or nil; the FIRST that answers wins; TABLE is a list
of the candidates of the completion stack (a hashmap with at least `"value"`, and `"display"`,
`"annotation"`, `"metadata"` beside it as the stack knows them). The command `(completion-at-point)`
(interactive, the key `M-/` in the insert state) runs the sources, orders the hits — the names that BEGIN
with the word first, then the others, alphabetical in each group — shows the first ten rows with the
first line of the documentation of each SHOWN row as its annotation, names the keys of the popup
(`C-n` the next row, `C-p` the row before, `Tab` the row into the buffer, `M-/` closes it), and shows the
count as the last row when more rows match than are shown. `Tab` replaces the symbol before the cursor
with the row selected, puts the cursor after it, and closes the popup.

The popup ALSO opens by itself (the trigger, the word of the user on Q-2): a short pause (the delay, a
variable of the module, 200 ms as built) after a printable character is inserted in the insert state
re-runs the completion for the word at the cursor, with no status message and nothing when the guard of
the fire does not hold (the editor is not in the insert state any more, the cursor or the buffer moved
since the pause was armed, or no symbol is before the cursor). Any key that is not a key of the popup
closes it before it runs, as piece 1 rules — which closes it when the user leaves the word; only typing
re-opens it. The trigger and its delay are set by `(completion-at-point-trigger-set P)` and
`(completion-at-point-delay-set MS)`.

A session belongs to each popup (Q-10, built on the recommended option): the forms of the keys of a
popup embed the number of the session that opened it, and a key of a popup whose session is not the last
one opened closes the popup its frame shows and puts nothing in a buffer — the frames of a daemon share
one interpreter, so the state the keys act on is kept for the last popup opened alone.

TypeScript in this piece carries only: a timer (`run-after`, `cancel-timer`), the two calls that offer
the trigger hook to the insert handler after an inserted character (the ghost's pattern, the source
decides), the frame hand-off of a popup that was set with no key in flight, and the client's noticing
that a popup appeared. No candidate, no order, no trigger rule is in TypeScript.

**The split of the sources, said in a line** (the rule of the smaller pieces, `docs/learnings.md`): this
piece lands ONE source — every callable of the editor (Q-7: every function, not the commands alone),
cached by the generation of the registry as M-x caches its table. The other sources the issue names —
the visible globals beyond the callables (no primitive lists them today: a source needs one first) and
the index of #691 for a Markdown buffer — are a piece of their own; they plug into the contract of this
piece unchanged.

## Decisions of the user

- 2026-12-21, about 15:00: "The UI choice is the corfu-like option" — the popup at the cursor is the
  design (a comment on #807).
- 2026-12-21, about 15:00: "every key is measured in a REAL client before it is bound, never assumed
  from an Emacs key name" (a comment on #807): the standing note. `M-/` was measured through a real
  client in the insert state (the record of piece 1, M-1); the keys of this piece are measured again at
  the census of this piece (the record, M-1).
- 2026-12-22, about 13:37 (WHICH713-ORDER.md), Q-1 of piece 2: "Alt-/ (Recommended)" — the key of the
  popup is `M-/`; it opens and closes the popup on demand. Ctrl-Alt-i and Alt-Tab cannot be bound (the
  same bytes arrive as Escape then Tab).
- 2026-12-22, about 13:37 (WHICH713-ORDER.md), Q-2 of piece 2: "As you type, and by key (Recommended)" —
  the popup opens by itself after a short pause while the user types (the model of corfu) and closes
  when the user leaves the word; the pause is measured at 100 ms, 200 ms and 300 ms in a real client and
  200 ms is said as built (corfu's); a key with the popup open stays under the budget of the issue (less
  than 20 ms at 500 rows and 1,650 candidates) THROUGH THE REAL CLIENT — the guard measure of this
  piece. If the measure says the budget cannot be met, the tab stops and posts (the decision of the
  trigger is the user's).
- 2026-12-22, about 16:59 (WHICH713-ORDER.md, the last block), Q-1 of piece 2: **"3"** — of the three
  options the lead put (every buffer; the Lisp modes alone; a settable list), the user chose the
  settable list of modes: the trigger arms only in a buffer whose major mode is in it, the default
  `(lisp lisp-interaction)`; the variable `completion-at-point-modes` and one defun to set it
  (`completion-at-point-modes-set`) beside `completion-at-point-trigger-set`. This is a change to
  what was built (the trigger armed in every buffer): the arming check and its rows, seen red first.
  Q-2 stands as built on its recommended option (leave).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `(completion-at-point-functions)` answers the list of the sources (the default: the callables); `(completion-at-point-run-sources SOURCES START END TEXT)`-shaped asking is internal, but the CONTRACT is pinned by rows: a source function of the list is asked with the start, the end and the text of the symbol before the cursor, in the order of the list; the first that answers a list of three (numbers, numbers, list) wins and the rest are not asked; an answer of another shape (nil included) is skipped and the next source is asked; when no source answers, the command closes the popup and says so on the status line (a key press) or says nothing (the trigger) | `test/unit/completion-at-point-807.test.ts`: a second source substituted into the list by a row, asked and not asked |
| C-2 | `(completion-at-point-prefix)` answers `(START TEXT END)` for the symbol before the cursor: a maximal run of the characters of a name of T-Lisp as the reader of the tokenizer reads them (`[a-zA-Z0-9_+\-*/=<>!?&#:]`), ending at the cursor; the empty text and the cursor twice when no character of a symbol is before it; the source of the callables answers the TABLE of every callable (the functions of the API, the commands, the exports of the modules), built once by the generation of the registry and read warm; `(completion-at-point-table-reset)` forgets it | the same file: the prefix on lines with punctuation before the cursor; the table before and after a module is registered (the generation bumps) |
| C-3 | `(completion-at-point)` orders the hits: the names that BEGIN with the word (case-sensitively, the orderless prefix component `^word` by the bulk builtin) first, then the others (the bulk builtin over the whole table, the rows it answered that do not begin with the word taken out by one `filter`), alphabetical in each group (the table is alphabetical; the two builtins keep the order of the table); the popup shows the first ten rows, each the display of the candidate with the first line of its documentation (from its metadata) as the annotation, made for the SHOWN rows only; the count, when more rows match than are shown, is a last row that says how many do not fit; the popup is tied to the line of the cursor and the START column of the symbol | the same file: the order for a word with hits in both groups; ten rows and their annotations; the count row; the tie of the popup to the place |
| C-4 | While the popup of the completion is drawn, `C-n` moves the selection one row down (the last row stops it), `C-p` one row up (the first row stops it), the window of ten rows scrolls when the selection leaves it (the selection stays in view), and the popup is shown again with the rows of the window and the count; `Tab` accepts: the text from the START to the END of the symbol on its line is replaced by the value of the row selected, the cursor stands after it (one step of the undo), the popup closes and the state of the completion is cleared; `M-/` closes it; a key of a popup whose session is not the last one opened closes the popup its frame shows and puts nothing in a buffer, and clears nothing of the session that is live | the same file in the editor of the process; `test/unit/completion-at-point-client-807.test.ts`: `C-n`, `C-p`, `Tab` and `M-/` through the real client |
| C-5 | The keys of the popup and the accept work through the REAL client in the insert state: `M-/` opens the popup on a word (its first row selected), `M-/` again closes it (the toggle: the popup names `M-/` among its own keys with a form that closes it), any other key closes it before it runs (a printable character is inserted and the popup is gone), `Tab` replaces the word in the buffer (read from the screen), and the popup stays inside its rules of piece 1 (its place, its keys, its frame) | `test/unit/completion-at-point-client-807.test.ts` |
| C-6 | The trigger: after a printable character is inserted in the insert state (the two paths of the handler: the printable insert and a mapping that inserted), the hook of the completion is offered and arms the pause when the major mode of the buffer is in the list `completion-at-point-modes` (the decision of 2026-12-22, "3"; the default `lisp` and `lisp-interaction`; nothing arms out of it); when the pause ends and the guard holds (the editor is in the insert state, the cursor is where the arm left it in the buffer the arm named, a symbol is before the cursor, the sources answer, and no popup at a point stands — `popup-at-point-open-p`), the popup opens with no status message and no key in flight — the popup appears on the screen of the frame that typed; when the guard does not hold (a mode left, the cursor moved by a key that is not an insert, the buffer changed, a popup the user opened stands), nothing shows and the pause is forgotten; a pause armed again replaces the one before; the delay answers 200 as built and is set by `(completion-at-point-delay-set MS)`; the trigger is set off by `(completion-at-point-trigger-set nil)` and nothing arms then | the same files: the fire through the real client with no key after the typing (the popup appears), the guards one by one in the editor of the process, the pause measured at 100, 200 and 300 ms through the real client (the record, M-6) |
| C-7 | The budget of the issue through the REAL client: a key with the popup open ADDS less than 20 ms to the same key without it — a printable key (it closes the popup, inserts, and arms the pause) and `C-n` with the popup open, at 500 rows and a warm table, measured as the time from the byte written to the frame seen, the least of twelve each, both numbers said, and the first adds less than 20 ms to the second | the record, M-6 (the guard measure of the decision of the user; the issue: "a key with the popup open adds less than 20 ms") |
| C-8 | The session of a popup: two frames of one daemon, a popup opened in each in turn — the keys of the first popup after the second was opened close the first popup and put nothing in any buffer; the keys of the last popup work; no key of a popup of one frame closes or changes the popup of another frame from its own frame | `test/unit/completion-at-point-client-807.test.ts`: two clients on one daemon |
| C-9 | The manual has a section of its own for the completion at point (the key, the trigger and its delay, the keys of the popup, the accept, the variables that set them), the table of the keys of the insert state names `M-/`, and the reference describes `completion-at-point`, `completion-at-point-hide`, `completion-at-point-prefix`, `completion-at-point-functions`, `run-after` and `cancel-timer` as the code answers them; the `.info` is built from it | `docs/tmax/tmax.texinfo`, `docs/tmax/tlisp.texinfo`, `docs/tmax/*.info`; `test/unit/manual-keys-470.test.ts`; rows that read them |
| C-10 | The new callables are in the inventories: the frozen list of the API (the two primitives), the count of the registry, the list and the count of the callables, the command among the commands with a docstring whose first sentence begins with an act; a handler names no mode | `.chore44-baseline/api-names-static.txt`, `test/unit/editor-api-registry.test.ts`, `test/unit/tlisp-repl-393.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/description-rules-447.test.ts`, `test/unit/architecture-boundaries.test.ts` |
| C-11 | The rows of the piece are SEEN red on the code before the change, by name (record) | the record, "Measured before round 1" |
| C-12 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main `db0b8056`; the typechecks (record) | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The timer primitives of the tree before the piece | 0 in T-Lisp; in TypeScript, timers that hold no decision of the editor: the flash (one span, its TTL), the which-key (its timeout), the confirmation (its expiry), the auto-save of a workspace, the ticks of the ADW view and of the fikra spinner (the last two run `evalTlisp` from a timer: the precedent of a timer that evaluates T-Lisp) | `rg -n "setTimeout\\(" src --glob '*.ts'`; `rg -n "run-with-timer\\|idle-timer" src` (nothing) |
| The hooks the insert handler offers after an inserted character | 1 today: the ghost (`src/editor/handlers/insert-handler.ts:95` and `:222`, the printable path and the mapping path); this piece adds the second, of the same shape | the file |
| The sources of completion the stack knows | the tables of the minibuffer stack: the commands of M-x (`execute-extended-command.tlisp`), the buffers, the files, the skills of fikra, the notes of the vault (`markdown-note-completion-table`); none completes at a point of a buffer | `rg -n "completion-table\\|note-completion-table" src/tlisp --glob '*.tlisp'` |
| The names the piece adds | 3 primitives of TypeScript (`run-after`, `cancel-timer`, and `popup-at-point-open-p` of the popup family, round 2), 22 exported defuns of the module (the command `completion-at-point`, the reader of the sources, the two of the sources' seam, the prefix, the table and its reset, the hits, the trigger and its delay and its switch and its list of modes and its setter (the decision of 2026-12-22, "3"), the three verbs the keys of the popup run, the two of the candidate and of the hide of a session — 22, because a key form runs at the top level of the interpreter and reaches the exported names alone), 1 command (interactive: `completion-at-point`), 1 binding (`M-/` in the insert state) | the module `src/tlisp/core/completion/at-point.tlisp`, `src/editor/api/timer-ops.ts` |
| The hops of a popup set with no key in flight | 2: the model to the frame of the arm (`src/server/server.ts`: the listener of the state of the editor), the frame to the screen of the client (`src/client/repaint-decision.ts`: the popup in the snapshot) | the files |
| The states of the editor that type into a buffer | the insert state (the editor state; any major mode under it); the trigger arms from the two paths of the insert handler alone | `src/editor/handlers/insert-handler.ts` |
| The keys BOUND by the piece | 1: `M-/` in the insert state (`key-bind` in the module; bound to nothing there before — the census of the record, M-1) | `git diff db0b8056..HEAD -- src` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** Where the trigger arms: (a) in every buffer (the model of corfu, as the decision of
  Q-2 was taken without a scope; the word of the user — "as you type after a short pause" — names no
  mode; the setters are the knobs); (b) in the buffers of the Lisp modes alone (`lisp`,
  `lisp-interaction` — the T-Lisp environment the issue serves); (c) a settable list of modes.
  DECIDED 2026-12-22 (about 16:59): **"3" — (c)**, the lead put the three options to the user: the
  trigger arms only in a buffer whose major mode is in a SETTABLE LIST of modes, default
  `(lisp lisp-interaction)`; a variable the init file can change
  (`completion-at-point-modes`) and one defun to set it (`completion-at-point-modes-set`), beside
  `completion-at-point-trigger-set`. The key `M-/` is not scoped by the list: the decision scopes the
  trigger arming alone. Built after the rows were seen red (`RECORD-807`, round 3).
- **Q-2** The text of the count row ("12 more" as built). Recommended: leave. State: open; the piece
  is built on it.

## Out of this piece

- The sources beyond the callables: the visible globals that are not functions (no primitive lists them
  today), the words of the buffer (dabbrev), the index of #691 for a Markdown buffer: a piece of their
  own; they plug into the contract of this piece (C-1) unchanged.
- The key `M-/` in the NORMAL state (dabbrev-expand binds it there in Emacs): not asked; the key is
  bound in the insert state alone (the decision of Q-1 of piece 2).
- A popup that follows a cursor moved by a command of the socket: the popup of piece 1 is tied to a
  line and a column; the completion closes and re-opens only by its own rules.
- The completion of the minibuffer prompts (M-x and its friends): the stack of the minibuffer is as it
  was; this piece completes at a point of a buffer only.
- Snippets, totem (#702), backends for other languages: the issue names them, out of this piece.
- A pause that arms while the buffer of the frame is shown by a terminal view (#681): the view swallows
  the keys of the buffer; the insert handler is not reached; nothing arms. Not measured beyond the
  reading of the code.
- Found at the end of the piece (the record, Evidence; filed by the lead):
  - `completion-at-point-prefix`: the branch `(null spans)` is dead code — a starred pattern always answers
    a span, the empty one included (`RECORD-807`, T9). The star could be a `+` with the branch, or the branch
    could go.
  - `cap-doc-of`: the cut of the documentation to its first line is redundant with the primitive's own
    (`popup-at-point-show` keeps the first line of an annotation); harmless.
  - The accept's guard of the buffer is reached by no key (a popup is drawn over its buffer alone, piece 1):
    it is defence for a form run by hand.
  - Rows of timing through the real client that go red under the load of a suite and green alone:
    `test/unit/at-point-popup-client-807.test.ts` (two rows) and the `deftest` page of
    `test/unit/special-forms-428-real.test.ts`.
  - A new module that calls `key-bind` changes the page of `key-bind`: the rows that pin that page to the
    record of main (`help-text-424`, `variable-page-425`) cut its name as they cut three others; a fourth
    module would add a fourth cut.

## Where the rest is

- The record of the run: `RECORD-807-completion-at-point.md`.
- The order of the tab: `WHICH713-ORDER.md` (not committed); the decisions of the user of 13:37 are in
  its last block.
- The evidence (logs, verdicts, coaches): `GRADE/807p2/` (not committed); the spike and its measures:
  `GRADE/807/DESIGN.md` (not committed; the spike is the commit `9ade83a7` on the branch
  `spike-807-popup`, never landed).
