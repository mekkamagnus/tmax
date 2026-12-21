# SPEC-690 — `g O` picks a heading: piece 1, the list (#690)

Status: landed on main `eda9c116` on 2026-12-21 at 13:10, grade 9 at round 2; piece 1 of 3 — the
issue #690 stays open for piece 2 (the preview) and piece 3 (the narrowing by a level). The branch was
`issue-690-p1`.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-690-pick-a-heading.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or "Where the
rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In a buffer with headings, `g O` opens the list of them in the completion stack: one row by heading,
indented by its level; typing narrows the list; Enter puts the cursor on that heading; `C-g` leaves the
cursor and the viewport as they were. The rows come from the index of the buffer (`buffer-index`, #691):
one walk of the tree at the opening, and the rows are asked of the table, never built again on a key.

Today `g O` writes every heading on the status line as ONE message. After the piece it writes nothing
there: the manual says what it does.

**This is the first of three pieces of #690**, by meaning (the lesson of #408: a part too large for one
reading is split). Piece 2: the preview (a hook in the completion stack; shown on one other list). Piece 3:
the narrowing by level. Their names and branches come when they start. The points of the issue in this
piece: 1 (checked only), 5, 7 and 8.

## Decisions of the user

- 2026-12-20, at 17:22: "file the index as its own issue first. #690 waits for it" (a comment on #690).
- 2026-12-21, about 05:50: "#690 next" (pane; quoted by the order of the tab).
- 2026-12-21, about 05:56 and 05:57: "The '713' tab will be used to work through those recent issues" and
  "doing the next issue as others land" (pane; the order of the tab quotes them).
- 2026-12-21, about 12:45, a dialog of the lead: **Q-2** "Text without #, indented (Recommended)" — the heading
  text without its `#` marks, indented by level, with the line beside it; **Q-3** "In a later piece
  (Recommended)" — the first piece lands as it is and the narrowing by level is a later piece (the order of the
  tab quotes the labels).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | Through the real client: in a Markdown buffer `g O` opens a prompt that lists the headings, each indented by its level, in the order of the buffer, and no heading is listed twice | `test/unit/pick-a-heading-690.test.ts`, the row of the real client at the opening |
| C-2 | Typing narrows the list: after two letters the rows are the headings whose text holds them | the real client: the rows after two keys |
| C-3 | Enter puts the cursor on the heading that was selected (its line and its column) and returns to the normal state | the real client: Enter on the second row |
| C-4 | `C-g` leaves the cursor and the viewport exactly as they were: line, column and the top of the viewport read before `g O` are those read after `C-g` | the real client, in a buffer longer than the screen with the cursor away from its top |
| C-5 | `g O` writes nothing on the status line: no message `Headings: …` | the real client: the message of the status line read in the editor of the daemon before `g O`, while the list is open and after Enter (a prompt takes the row of the message on the screen); the row of the editor of the process at the same moments; the playbook of the sweep that asserted `Headings:` is changed with the piece |
| C-6 | The rows are the index: every heading of `(buffer-index)` is one row, in the order of the buffer, with its line; a `#` line inside a fenced block is no row | the rows of the editor of the process (on a buffer with a fence and on one of the ten files) |
| C-7 | The rows are built ONCE, at the opening: on a key the table is asked for the rows and does not read the index again | the row of the editor of the process: the function of the mode that `buffer-index` asks (`markdown-index`) replaced in the editor of the test by a counter — a defun of the top level named `buffer-index` is not seen from the module that defines it (M-6) |
| C-8 | A buffer with no index answers a message and opens no prompt | the rows of the editor of the process (Markdown without a heading; a mode with no index) |
| C-9 | In a buffer of another major mode the rows are the entries of the index of that mode (built on Q-1) | the row of the editor of the process: a mode made for the test, whose index has two entries |
| C-10 | What it costs (the issue, point 5): at 500 headings the opening and a key are each under 50 ms in an editor of the process; at 10,000 the numbers are measured and written in the record, and no row asks for less | the row of 500 in the test file (the least of three, under a second on purpose; it prints its numbers); the numbers measured alone under "Measured before round 1" (M-9: M-2 is the prototype on main and M-7 the measure under load) |
| C-11 | The manual says what `g O` does: it lists the headings and Enter jumps; it no longer says that they are written on the status line | `docs/tmax/tmax.texinfo` at its two items `g O`; the `.info` built from it; a row that reads both |
| C-12 | The command by name (`M-x markdown-heading-outline`) does what `g O` does | the row of the editor of the process |
| C-13 | The rows of the piece are SEEN red on the code before the change, by name `(record)` | the record, "Measured before round 1" |
| C-14 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the typechecks `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The bindings of `g O` | 2: `src/tlisp/core/commands/motions.tlisp:680` (every buffer) and `src/tlisp/core/modes/markdown-mode.tlisp:31` (the mode) | `rg -n '"g O"' src` |
| The function behind the key | 1: `markdown-heading-outline`, `src/tlisp/core/commands/markdown/navigation.tlisp:119`; exported by `markdown.tlisp:5` and `navigation.tlisp:4` | `rg -n 'markdown-heading-outline' src` |
| The message of today | 2: `Headings: %s` and `No headings found`, `navigation.tlisp:126` and `:127`; a playbook asserts the first (`tmax-use/playbooks/markdown.yaml:121`) | `rg -n 'Headings: %s\|No headings found' src tmax-use` |
| The items of the manual that say what `g O` does | 2: `docs/tmax/tmax.texinfo:3280` and `:4446` (their text at `:3282` and `:4447`) | `rg -n '@item @kbd\{g O\}' docs/tmax/tmax.texinfo` |
| The rows of other pieces that read the message of today | 1: `test/unit/buffer-index-691.test.ts:378` (C-4 of #691 reads the outline as a message) | the same search in `test/` |
| The entries of an index | `name`, `line`, `column`, `level`, `children` (measured, M-4) | `(buffer-index)` in an editor |
| The modes that answer an index | those of SPEC-691; `(buffer-index)` answers nil when the mode has none or the buffer has no entry | SPEC-691 |
| The names that enter the callables of the editor | 3: `buffer-index-pick` (a command, in M-x), `buffer-index-table`, `buffer-index-accept` (`src/tlisp/core/commands/buffers.tlisp`); the commands are the 274 and the callables the 1681 | `test/unit/command-docstrings-429.test.ts` (its lists `COMMANDS` and `ALL`), `test/unit/tlisp-repl-393.test.ts` (its count) |
| The step of the sweep that read the message of today | 1: `tmax-use/playbooks/markdown.yaml`, `gO shows heading outline` (asserted `Headings:`) | `rg -n 'Headings:' tmax-use/playbooks` |
| A test that drives `g O` or reads the outline | 2: `test/unit/pick-a-heading-690.test.ts` (the piece), `test/unit/buffer-index-691.test.ts` (its row C-4 of the outline) | `rg -n 'markdown-heading-outline' test` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the text.
The piece goes on at once on the recommended option.

- **Q-1 (asks)** `g O` in a buffer that is NOT Markdown. (a) the same pick-list over the index of its
  major mode (the index of a mode is its Imenu: the definitions of a file of code); a buffer whose mode
  has no index answers the message and opens no prompt; (b) only in Markdown: elsewhere the message.
  Recommended: (a) — the comment on #690 says "`g O` is the pick-list over `(buffer-index)`". Built on
  (a) (C-8, C-9). State: open.
- **Q-2 (asks)** What a row shows. (a) the text of the heading WITHOUT its `#` marks, indented by its
  level (two cells by level after the first), and the line of the buffer beside it — as `consult-outline`
  shows it; (b) the line as the buffer holds it, marks and all. Recommended: (a). Built on (a) (C-1).
  DECIDED 2026-12-21: "Text without #, indented (Recommended)".
- **Q-3 (asks)** Whether the narrowing by a level gets a key of its own: decided by experiment in
  piece 3. DECIDED 2026-12-21: "In a later piece (Recommended)".
- **Q-4** The name of the prompt: `Heading: `. Recommended: leave. State: open.

## Out of this piece

- The preview while the selection moves, as a hook in the completion stack, and its proof on one other
  list: piece 2 of #690. Measured for it (M-3): in the state `mx` the primitive `cursor-move` moves the
  cursor and `minibuffer-cancel` does NOT put it back; the top of the viewport does not follow the
  cursor in an editor of the process (the real path is to be measured in piece 2).
- The narrowing by a level and the count of the keys to reach a heading of the third level among 500:
  piece 3 of #690.
- The issue, point 1 (ten real Markdown files): made by #691 (RECORD-691, M-30 and M-75). Checked here
  only (M-1): on the ten files 818 lines are shaped like a heading, 516 are in the index and 302 are
  not (the first of each file are lines of shell inside fenced blocks); no entry of the index is a line
  that is not shaped like one.
- `Tab` in the list inserts the VALUE of the row (the place of its entry, as `42:1`), not its text: the
  accept function of a prompt receives the value of the candidate alone (`minibuffer-accept`), so a
  row whose place is not its text carries the place in its value. After `Tab` the input is that place
  and the rows are those whose text holds it (`src/tlisp/core/completion/minibuffer.tlisp`,
  `minibuffer-accept`; `vertico.tlisp`, `vertico-insert`). The history of the prompt keeps the same values
  (`buffer-index-history`): at the next opening `M-p` puts `3:1` in the input and the list narrows to nothing
  until `M-n` (`minibuffer-history-previous`; round 1, F-5).
- The number of the line is part of the DISPLAY of a row (`src/tlisp/core/commands/buffers.tlisp`,
  `buffer-index-row`), so digits typed also match the numbers of the lines. It is not the annotation
  of the row: an annotation comes from the annotator of the category of the table, which runs in T-Lisp
  once by row on every key and made a key two to four times longer at 500 rows (M-7). An annotation
  that costs nothing by row (a bulk path of marginalia for a fourth category) would take the number
  out of the text that is matched.
- The message (`No headings found`) and the prompt (`Heading: `) say "headings" in a buffer of code,
  where the rows are definitions (`buffer-index-pick`, `buffers.tlisp`). They are those of today: the
  playbook and the row of C-8 read the message.
- With `Enter` on an input that matches no row the list stays open: the prompt asks for a match
  (`require-match` is true in `buffer-index-pick`). It is not a criterion: a row of the file of the piece
  pins it (`test/unit/pick-a-heading-690.test.ts`, "Enter on an input that no row matches"), written for the
  mutant that makes the prompt take free text (M-6).
- `test/unit/markdown-module-boundaries.test.ts` is red on main `730030b7` by itself: its two rows
  AC11.1 (the public functions `markdown-*` of the modules of Markdown: 131 pinned by the test, 152
  read) and AC11.2 (the aggregator `src/tlisp/core/commands/markdown.tlisp` requires a feature file
  `src-blocks` that the list `FEATURE_FILES` of the test does not name). Not of this piece: the piece
  changes no export of a module of Markdown (M-8).
- At 10,000 headings one walk of the tree in T-Lisp takes 434 ms (M-2): the opening is about half a
  second. A faster walk (a primitive that flattens the index) is not built: `src/tlisp/core/commands/markdown/navigation.tlisp`.
- The index of a mode of code is there only after the editor parsed the tree (SPEC-691, Q-6): in a
  fresh editor of the process `(buffer-index)` answers nil for a file of Lisp (M-4). Not read here.

## Where the rest is

- The record of the run: `RECORD-690-pick-a-heading.md`.
- The order of the tab: `WHICH713-ORDER.md` (not committed); the issue: #690.
- The evidence (logs, verdicts, coaches): `GRADE/690/` (not committed).
