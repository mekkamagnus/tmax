# SPEC-892-history-rows — the list of the completion stack draws an input of several lines as ONE row (#892)

Status: landed on main (the head this file's landing commit holds; the record's Evidence names it), 2026-12-28, grade 9 at round 1 (glm-5.4[1m]; the five MINOR of the round fixed at the bar; the walk 11 of 11, the suite compared by name with the baseline `f87d1ea52` — none of its reds the piece's, the sweep with the one name of main)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-892-history-rows.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

The list of the completion stack is the list #690 built (`completing-read` over a table, the
rows drawn by `vertico-publish` from the candidates of the table). The REPL uses it for the
search of its history since item 2 of piece 3 of #839 (`M-r`). An input evaluated at the
prompt of the REPL may hold several lines (typed with `C-j`); it is ONE entry of the history,
so it is ONE candidate — and ONE row of the list.

## Goal

One candidate of the list is drawn as ONE row, whatever the number of the lines it holds: the
row shows the first line of the candidate that has a character, with a mark that it continues
(`…`), and the row never holds a newline in its text — the terminal shows one screen line for
it. A candidate whose display holds no newline is drawn exactly as before. What the user types
in the prompt of the list matches any line of the candidate, not its first line alone (as
main already does), and the row is the same whatever line matched. Choosing the row puts the
WHOLE candidate at the prompt (the value was whole on main; nothing changes there). The cut is
made in the two builders of the rows of the list — `vertico-row` (the T-Lisp reference) and
`vertico-rows-bulk` (its TS bulk port) — so every caller of the list gets it; the candidate
itself keeps its whole value and display (the mark is drawn, never kept); the files of the row
engine are not edited by this piece.

## Decisions of the user

- 2026-12-23, about 00:10 (the census of the REPL, a dialog of the lead;
  `LISPENV839-ORDER.md`): **Q-C "One by one (Recommended)"** — the items of the census are
  built one by one; the drawing of a multi-line input was left to the piece of the list (it is
  this piece, filed as #892).
- No decision of the user names this piece yet. The points below stand on the recommended
  options of the lead (the order of the tab, `HIST892-ORDER.md`, points 1 to 7), which the tab
  goes on without asking.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | THE ROW. In the list opened over the history of the REPL (`M-r`), a candidate whose display holds several lines is drawn as ONE row: the view of the list holds one row for it, no segment text of the row holds a newline, and the row shows the first line of the display that has a character followed by `…` at its end (the mark drawn in the face `annotation`). A candidate whose display holds no newline is drawn exactly as before: one row, its display, no mark (as on main). On the SCREEN (the capture of the frame) the list under the line of its prompt holds one line for the candidate | `test/unit/repl-history-rows-892.test.ts`: the rows `C-1 …` |
| C-2 | A CANDIDATE THAT BEGINS WITH BLANK LINES. The row shows the first line of the display that has a character, with the mark BEFORE it and a space after the mark (`… (+ 1 2)` for the display `"\n(+ 1 2)"`); one mark by row: before when a head of blank lines was cut, at the end otherwise | same file: the rows `C-2 …` |
| C-3 | THE FILTER AND THE CANDIDATE (as on main, pinned). A word typed in the prompt of the list matches the candidate when it stands on ANY line of it (a word only on the second line matches, the candidate counted once); the row of such a match shows the first line with the mark, and no span of the match paints the row (the spans of a match on a cut line paint nothing). The candidate itself is untouched by the drawing: its value and its display still hold the newlines while the list is open — the mark is not kept in the candidate | same file: the rows `C-3 …` |
| C-4 | THE PROOF OF THE ISSUE, THROUGH THE REAL CLIENT. In `*tlisp-repl*` (opened by `SPC e z`, a private editor): an input of three lines typed at the prompt (`C-j` between the lines) and evaluated by `RET`; `M-r` opens the search; the screen shows ONE row for it — one line between the line of the search prompt and the mode line, its text the first line with `…` — and the counter counts it once (the proof row holds a second input of one line beside it, so its counter reads `2/2`); `RET` puts the THREE lines at the prompt in place of the draft (the last lines of the buffer are the three lines of the input), the cursor at its end, and nothing is evaluated (no line of a value); `Up` recalls the input before and `Down` comes back to it, as after a recall. A single-line input drawn before and after the piece shows one row without the mark (as on main) | `test/unit/repl-history-rows-client-892.test.ts`: the rows `C-4 …` |
| C-5 | THE PARITY OF THE TWO BUILDERS. `vertico-row` (the T-Lisp reference) and `vertico-rows-bulk` (the TS bulk port) answer IDENTICAL rows for a display that holds newlines (cut, mark, clamped spans) and for a display that holds none — as `vertico-bulk-rows.test.ts` pins the port for one-line displays today | same file: the rows `C-5 …` (both builders asked with the same candidates) |
| C-6 | THE OTHERS ARE AS BEFORE. No caller of the list whose candidates never hold a newline changes what it shows (the census names every caller): the rows of the prompts around the piece are green on the head (`command-docstrings-429`, `tlisp-repl-393`, the rows of #807, of #839 items 1 and 2, of #931, and the rows of the prompts of the buffers and of the files); `git diff e0a05217f..HEAD -- src/tlisp/core/commands/occur.tlisp src/tlisp/core/commands/grep.tlisp src/tlisp/core/commands/rows.tlisp src/tlisp/core/commands/markdown/` is EMPTY | the runs in the record; the diff in the record |
| C-7 | THE MANUAL. The sentence of the section of the REPL that says an input of several lines stands on several rows of the list says now that it stands on one row, shown by its first line and a mark that it continues (an input evaluated twice still stands on two); the `.info` files are built from the manuals | `docs/tmax/tmax.texinfo` (the key `M-r` of the REPL), `docs/tmax/*.info`; the row of the manual in `test/unit/repl-history-rows-892.test.ts` |
| C-8 | The rows of the piece are SEEN red on the tree of main before the code, by name (record) | the record, "Measured before round 1" |
| C-9 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main `f87d1ea52`; the typechecks (record) | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

Measured on 2026-12-28 between 14:02 and 14:05 on main `e0a05217f` (the base of the branch; NO file
of `src/` changed), in the editor of the process. The probe is `GRADE/892/probes/census.test.ts`
run by `GRADE/892/one.ts`; the logs `GRADE/892/logs/census-1.log` (two rows red by a wrong count of
the tab alone: the draft lines were counted twice), `census-2.log` and `census-3.log` (4 pass, 0
fail). The lines M-1 to M-4 of the record say each measure.

| Class | Count | Where the list comes from |
|---|---|---|
| The row builders of the list | 2: `vertico-row` (the T-Lisp reference, `src/tlisp/core/completion/vertico.tlisp:62`) and the bulk builtin `vertico-rows-bulk` (`src/tlisp/stdlib.ts:999`, the port `verticoRowOf` at `:133`); pinned identical by `test/unit/vertico-bulk-rows.test.ts` for one-line displays | `rg -n "vertico-rows-bulk|defun vertico-row" src` |
| What main draws for a candidate of three lines | ONE candidate (the session holds 1 match, the counter `1/1`); ONE row in the view whose ONE segment (face `candidate`) holds the whole display WITH the newlines; the drawn line of the capture holds the newlines: the terminal shows so many screen rows | `GRADE/892/logs/census-2.log`, A/B/C/H |
| What main draws for a candidate that begins with a blank line | the value `"\n(+ 1 2)"` exists (typed `C-j` then a form, `RET` evaluates it, the history holds it); the row's segment text begins with the newline | the same log, E |
| The reference and the bulk on main | identical for the multi-line candidate (both give the whole display as one segment) — the parity holds before the piece | the same log, F |
| A single-line candidate | one row, its display, no mark — what the piece must not change | the same log, G |
| Where the filter matches | against the WHOLE display: `zz-long` (the first line) gives spans `[7,14]`; `let` (only on the second line) matches too, spans `[22,25]` — a word on any line matches already on main | the same log, D, D2 |
| The callers of the list | about 40 call sites of `completing-read` / `read-from-minibuffer` in 25 files under `src/tlisp/core/`; every one prompts over names (buffers, files, commands, functions, tags, headings, lines of occur, backends, skills, entries of agents and stagehand, yes/no tables) or takes a raw typed answer (the input of a prompt is one line). None of their candidates can hold a newline; the table of the history of the REPL (`tlisp-repl-history-table`) is the ONE table whose candidates can | `rg -n "completing-read\|read-from-minibuffer" src/tlisp/core --glob '*.tlisp'` (the record names them by file) |
| The files of the row engine | 4 files are NOT edited by this piece (`occur.tlisp`, `grep.tlisp`, `rows.tlisp`, `markdown/datatable.tlisp`): the fix is in the row builders, not in any caller; `occur.tlisp` calls the list once (its candidates are lines of a buffer, which never hold a newline) and shows as before | the order of the tab, point 7 |
| The readers of the rows of the view | 3 draw them, all through `renderMinibuffer` (`src/frontend/render/minibuffer.ts`): the TUI client (`src/client/tui-client.ts:114`), Steep (`src/steep/assam.ts:56`), the capture (`src/render/capture-frame.ts:35`); the view reaches them through `MinibufferRenderView` (one row = one screen line; `renderSegments` cuts at the width). No reader is changed: after the piece no segment of a row holds a newline | `rg -n "renderMinibuffer" src` |
| The keys BOUND by the piece | none. The names the piece adds: two PRIVATE helpers of the reference builder (`vertico-row-cut`, `vertico-row-span-in`, in `vertico.tlisp`, in no export list — no inventory of callables moves), no primitive, no binding | `git diff e0a05217f..HEAD -- src` |
| The inventories a new callable turns red | none (no new callable); the manuals change by one sentence (C-7); the rows that read the built reference stay green when the `.info` files are rebuilt | `rg -n "several rows of the list" docs/tmax` |
| The manual | one sentence pins the old drawing (`docs/tmax/tmax.texinfo:1824`): "An input of several lines stands on several rows of the list, and an input evaluated twice on two." | `rg -n "several rows" docs/tmax/tmax.texinfo` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The points of the order (1 to 7) are carried here
with their recommended options; the tab goes on on all of them without asking.

- **Q-1** What is one candidate (the order, point 1). ONE entry of the history, whatever the number
  of its lines; the row shows its first line that has a character and the mark `…`. Recommended:
  as said. State: built on.
- **Q-2** A candidate that begins with blank lines (the order, point 2). The row shows the first
  line that has a character, the mark before it too (`… def f():`); a row that shows nothing cannot
  be chosen with its eyes. Recommended: as said. State: built on.
- **Q-3** The filter of the prompt (the order, point 3). What the user types matches ANY line of
  the candidate, not its first line alone; the row is the same. Recommended: as said — and main
  already matches this way (the display of the candidate is whole); the piece pins it. State: built on.
- **Q-4** Choosing the row (the order, point 4). Enter puts the WHOLE input at the prompt, the
  cursor at its end; the list closes as today. Recommended: as said — main already does this (the
  value is whole); the piece pins it through the real client. State: built on.
- **Q-5** The mark (the order, point 5). `…` at the end of the first line shown; never a character
  of the input (drawn by the list, not kept in the candidate); drawn in the face `annotation` (dim),
  before the shown text with a space after it when a head of blank lines was cut. Recommended: as
  said. State: built on.
- **Q-6** Who else draws a candidate with several lines (the order, point 6). The change is in the
  builders of the rows; every caller of the list is named in the census; a row that never holds a
  newline shows as before. Recommended: as said. State: built on.
- **Q-7** The files of the row engine (the order, point 7). Not edited by this tab; the fix needs
  none of them. State: built on.

## Out of this piece

- The door that tells a module its prompt was cancelled (#893: the next row of the task file).
- An incremental search on the line of the REPL (`Q-I` option b of item 2 of #839).
- A history kept across sessions and what it keeps: landed already (item 3 of the census, on main).
- The preview of the list writing an input at the prompt of the REPL (needs the door of #893).
- The files of the row engine (the open point 7): another tab is changing them.
- A row of the view WIDER than the terminal holds is cut at the width by `renderSegments` (#379):
  the first line of a long candidate is cut as any row is — not this piece.

## Where the rest is

- The record of the run: `RECORD-892-history-rows.md`.
- The order of the tab: `HIST892-ORDER.md` (not committed); the handoff: `HIST892-HANDOFF.md` (not committed).
- The evidence (logs, probes, verdicts, coaches): `GRADE/892/` (not committed).
