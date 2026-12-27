# SPEC-912 — the view holds the top a renderer draws from: `k` walks the cursor up the rows and the page does not move under it (#912)

Status: at 9 (round 3) on 2026-12-27 — landing by the tab on main `e936bf670` (rebased at 11:36: the delta of main, the landing of #869, shares no file with the piece); round 1 at 7 and round 2 at 7: their findings (nine, with six members of the coaches) fixed or answered; the runs of the end are made on `66f31b669` (the code of the head that lands): 18 mutants killed, the suite once with its 37 rows red compared by name (24 as on main, 13 new, each green alone on the branch, 8 gone), the sweep once (the step of #344 failed, as on main), the three typechecks at exit 0; on the rebased head the lighter set (the record, M-22 and the Evidence)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-912-viewport-follow.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

After each key the editor holds the row the window begins with — the top a renderer draws from —
for the buffer area of the terminal of the key. The view does not move while the cursor stays
inside it: after `j` has pushed the view down and the cursor is on the last row, each `k` walks the
cursor up through the rows and the first row of the window does not move; the view moves only when
the cursor would leave it, and then it moves to the line of the cursor. Where a line takes several
screen rows (a buffer that wraps, the view of a terminal) the same rule holds by screen rows. The
top is one value of the editor, written in the daemon after each key, before and after it: one
value shared by every client, as today. The rule that finds the first visible row
(`getVisibleViewportTop`) is not changed: the defect was that it judged against a top row the user
no longer saw. No command and no primitive is added; nothing of T-Lisp changes.

## Decisions of the user

- 2026-12-25 (the report of the issue #912, a message): "when scrolling with j/k, once the cursor
  reaches the bottom of the page, if I scroll back up the whole page scrolls instead of just the
  cursor going up. The page shouldn't scroll up again until the cursor reaches the top".
- 2026-12-25 at 21:44 (the word of the user for the first run through the engine, #869, quoted in
  the order of the tab `VIEW912-ORDER.md`): the change of a run that stopped is handed to a tab,
  which takes it on, finishes the checks and grades it.
- 2026-12-26 at 17:14 (the choice of the user, quoted in the order of the tab): "On the scrolling
  bug after the three in progress" — this issue is the second run through the engine.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | **The top is held after each key.** After a key that moved the cursor the editor holds the top a renderer draws from for the buffer area of the terminal of the key: `viewport-top-get` answers the first line of the window on the screen. Written only on a change. In a plain buffer of 300 lines, after `30j` the cursor is on the line 31 and the window begins at the line 9 (the rows 8 to 30 of the buffer, zero-based) | `test/unit/viewport-follow-912.test.ts`: the row of the plain buffer (its first assertion); the row of the real client: after 35 `j` the first row of the window is the line 14 and stays through 22 `k`; the row that counts the messages the editor applies while keys leave the window where it is (no top among them) |
| C-2 | **`k` from the last row walks the cursor up; the view stays.** Row 1 of the issue: `j` past the last row, then `k` once: the first visible row is the same and the cursor is one row higher; and so for each `k` until the cursor is on the first row | the same file: the rows of the plain buffer, of the wrap, of the split, of the view of a terminal and the row of the real client |
| C-3 | **At the first row, one more `k` moves the view to the line of the cursor.** Row 2 of the issue: `k` up to the first visible row, then `k` once more: the first visible row is the line of the cursor (it went down by one line) | the same file: the rows of the plain buffer (the cursor 7, the top 7), of the wrap, of the view of a terminal and of the real client (the line 13) |
| C-4 | **`j` from the last row scrolls by a line**, as it does from the first view of the buffer: the usual rule is unchanged | the same file: the row of the plain buffer (`24j` from the line 8: the cursor 31, the top 9), of the view of a terminal (the two `j` past the last row), and of the real client (the `j` to the line 24: the first row is the line 2) |
| C-5 | **By screen rows.** Where a line takes several rows the top held is the top AS DRAWN (`getWrappedViewportTop`), and `k` keeps it: under `visual-line-mode` (a line of two rows); in the view of a terminal (a line of three rows in a frame of 80 columns); in the task list, where a task takes several rows: after `End`, `k` goes to the task above and the view does not move. With a fold the rule reads the folds the focused pane draws: those of the frame in one window, NONE in a split, where every line of a pane takes its rows — the top held is the top the pane draws from, and `k` keeps it there too | the same file: the row of the wrap, the row of the view of a terminal, the row of the task list, the row with a fold under wrap (in one window and in a split: the first row of the pane read in the frame); the measure through a real client (the record) |
| C-6 | **The window is the pane of the focused window as the frame draws it.** Its rows: the buffer area of a frame of the size of the terminal (its status line, a prompt of `:` or of M-x and the bar of the tabs taken out), and in a split the cell of the focused window in that area; its columns, those of the same pane (a line is counted in the columns of the pane of the focused window, under wrap); its folds, those the renderer of that pane is given (C-5). A frame of 24 rows has 23; with the bar of the tabs 22; under a prompt of `:` or of M-x 22 while the prompt is open, and the view stays where it went after the prompt closes; in a split stacked in two, 11 in either pane | the same file: the rows of the split (the frame read: its first eleven rows are the lines 3 to 13, and the lower pane focused: its eleven rows in the frame), under wrap side by side (a line of four rows in the columns of the pane), of the bar of the tabs and of a prompt of `:` and of M-x; `focusedPaneHeight` counts as `captureFrame` and `tui-client.ts` do |
| C-7 | **What reads the top reads the window the keys left.** In a frame of ONE window, without the bar of the tabs and without a prompt, `H`, `L` and `M` go to the first, the last and the middle row of the window on the screen after keys moved it, and the view does not move (`L` and `M` count the rows of the whole terminal: under a bar, under a prompt and in a split they go past the window — out of this piece); after a cursor moved by a command (not by a key) the first key holds the top of the window that follows the cursor, and a key that reads the top reads that one. A switch of window and back keeps the first visible row the keys left (row 4 of the issue: the behaviour that stood) | the same file: the row of `H`, `L` and `M` (a frame of one window; after `30j`: the cursor on the lines 9, 31 and 21 of the buffer; after `(cursor-move 60 0)` and `H`: the line 39) and the row of the switch of window; the twenty files under `test/unit` that name the primitive of the top (`rg -l 'viewport-top-(get|set)' test/unit`), each alone at the head: no row red but by time, and a row red by time (`languages`, `SPEC-423 F2-3`) is red on the main of the branch too (the record, M-17) |
| C-8 | **A client draws the window the editor holds.** The frame of a client is the frame of the capture and the window on the wire begins where the window of the client begins (#449), with the top the editor holds now: a taller capture begins where the frame began and shows more rows below; the rows of other pieces that pinned the top the editor left stale — at 0 after keys moved the cursor, or a top a command set beside a cursor no key had followed — pin the top the screen draws from; the first row of the screen is what it was | `test/unit/wire-window-449.test.ts` (13 rows), `test/unit/capture-size-411.test.ts` (58), `test/unit/markdown-datatable-851.test.ts` (49), and the two files of rows of the heading picker and of the preview of a list, `test/unit/pick-a-heading-690.test.ts` (13) and `test/unit/preview-of-a-list-690.test.ts` (13): green, each alone at the head; their changed pins read in the record (M-4, M-17), and the seven of #690 red by name on the main of the branch |
| C-9 | **The rows are seen red on the main the branch stands on.** The file of the piece, run alone on a disposable copy of main `9ef7ce59f`, has every row red, each at the top the editor holds or at the first row of the window on the screen; and the defect is measured through a real client on that copy: each `k` moves the page under the cursor `(record)` | the record, "Measured before round 1": M-5 and M-6, their logs named |
| C-10 | **The change is the cause and nothing else.** The piece changes two files of code (`src/editor/editor.ts`: the follow of the cursor holds the top; `src/frontend/render/horizontal-scroll.ts`: `focusedPaneHeight`), one new file of rows and five files of rows of other pieces whose pins moved (C-8); no file of T-Lisp; what the change of the engine held that was not the cause is dropped or repaired, and the record says which `(record)` | `git diff --stat 9ef7ce59f..HEAD`; the record, M-1 to M-4, M-17 and M-20; the three typechecks at the head (M-18, the Evidence) |
| C-11 | **The runs of the end.** The walk of the mutants of the two files of code: each killed by a row red on what it received; the full unit suite once, its failures compared by name with the baseline of the nearest ancestor of main that has one; the sweep once; the three typechecks `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The places that write the top of the viewport in TypeScript | 6 | `rg -n 'type: "SetViewport' src`: `editor.ts` — the follow of the cursor (this piece), the load of a workspace, the switch of window, the origin of the view of another buffer; `tlisp-api.ts` — the primitive `viewport-top-set` and a door of the origin |
| The reducers of the two messages | 2 | `src/editor/functional/update.ts`: `SetViewport`, `SetViewportTop` |
| The files of the renderer that find the top on the fly | 7 | `rg -c 'getVisibleViewportTop\(\|getWrappedViewportTop\(' src --glob '*.ts'`: `buffer-lines.ts` (10 calls), `tui-client.ts` (2), `capture-frame.ts` (2), `serialize.ts` (2), `at-point-popup.ts` (2), `editor.ts` (2), `viewport.ts` (1) |
| The files of T-Lisp that read `viewport-top-get` | 5 | `rg -c '\(viewport-top-get\)' src --glob '*.tlisp'`: `motions.tlisp` (9), `comint.tlisp`, `describe.tlisp`, `shell.tlisp`, `minibuffer.tlisp` (1 each) |
| The files of T-Lisp that set the top | 7 | `rg -c '\(viewport-top-set' src --glob '*.tlisp'`: `motions.tlisp` (5), `describe.tlisp` (2), `find-definition.tlisp` (2), `shell.tlisp` (2), `buffers.tlisp`, `comint.tlisp`, `minibuffer.tlisp` (1 each) |
| The keys bound in the normal state that move the cursor by `cursor-move` | 2 | `rg -n 'key-bind "[jk]"' src/tlisp/core/bindings/normal.tlisp`: `j` and `k` (the lines 162 and 163); in the task list `j` and `k` are `markdown-datatable-next-row` and `markdown-datatable-previous-row` (by `markdown-datatable-goto-row`), in the view of a terminal `k` is `terminal-view-up` |
| The files of rows of other pieces whose pins the piece moves | 5 | three read in the diff of the change of the engine: `wire-window-449.test.ts`, `capture-size-411.test.ts`, `markdown-datatable-851.test.ts`; two read when the files that name the primitive ran alone (M-17): `pick-a-heading-690.test.ts`, `preview-of-a-list-690.test.ts`. The full unit suite at the head is the census that counts (C-11) |
| The files under `test/unit` that name the primitive of the top | 20 | `rg -l 'viewport-top-(get\|set)' test/unit` (`GRADE/912/primitive-the-top.txt`); each alone at the head (M-13, M-16, M-17) |
| The mutants of the walk | 18 | `GRADE/912/mutants-list.ts` (uncommitted): T1 to T13 of `editor.ts`, P1 to P5 of `horizontal-scroll.ts` |
| The rows of the piece | 13 | `rg -c '^\s*test\(' test/unit/viewport-follow-912.test.ts` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** Where the top row is written back. (a) In the daemon, after each key, before and
  after it, by the follow that already kept the cursor in the text it shows from side to side
  (#497): one value shared by every client, as today; (b) by the client that draws the window, a
  top by client. Recommended: (a). State: open — built on (a).
- **Q-2** A scroll offset (rows kept above and below the cursor). Recommended: not this piece, as
  the issue says. State: open.
- **Q-3 (asks)** The task list, where a row takes several screen lines. (a) The same rule: the
  view does not move while the cursor stays inside the window as drawn; (b) another rule for the
  list. Recommended: (a). State: open — built on (a).
- **Q-4 (asks)** What the engine changed that is not the cause. (a) A hunk that is not the cause
  named in the issue is dropped and the record says which and why; the three files of rows of other
  pieces keep only the pins the piece must move; (b) the change of the engine kept as it stood.
  Recommended: (a). State: open — built on (a): the hunks of code were the cause and stand, one
  made true; of the rows the record names what was corrected and what was dropped (M-3, M-4).
- **Q-5** The measure. The issue was measured by evals of `cursor-move` and by `tmax --capture`,
  not through a client window. Recommended: one row through a real client (keys as a user types
  them), and a real client for the measure of the record. State: open — built so (the row of the
  real client; M-6).
- **Q-6 (asks)** A prompt of `:` or of M-x takes a row of the buffer area, and so does the bar of
  the tabs. (a) The window is the smaller one, as the frame draws it: a prompt opened while the
  cursor is on the last row moves the view by a line, and the view stays there after the prompt
  closes; (b) the window is counted without the prompt, and the prompt covers the last row.
  Recommended: (a). State: open — built on (a).
- **Q-7** A frame whose buffer area is smaller still (M-x with the list of its candidates, a
  minibuffer, the row of a spinner) draws a window that begins at the top held or below it, never
  above: the top held is counted for the row of the prompt alone. Recommended: leave. State: open.

## Out of this piece

- A top of the viewport by client (the issue, "To decide in the piece"): a piece of its own; each
  frame keeps its own cursor and its own top today (the record, M-7).
- A scroll offset (rows kept above and below the cursor): a separate request.
- The row engine (#863); the faults of the pipeline that the run of the engine showed (#937, #938,
  #939).
- `L` and `M` count the rows of the WHOLE terminal (`terminal-height-get`; `vim-window-bottom` and
  `vim-window-middle`, `motions.tlisp`): with the bar of the tabs, or under a prompt, `L` goes one row under the
  window, and in a split `L` and `M` go below the pane; the follow after the key then moves the view by a line. A
  cause in T-Lisp, which this piece does not touch (findings 3 and 6 of round 1). `H` is right in every frame.
- The lines a minibuffer takes and the row a spinner reserves: not counted by the follow (Q-7).

## Where the rest is

- The record of the run: `RECORD-912-viewport-follow.md`.
- The order of the tab: `VIEW912-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/912/` (not committed).
- The change of the engine this piece takes on: the run `36f1223e` of the workspace `879d078c`
  (the records of the engine; the patch and the file of rows under
  `~/.cache/tmax-lead/engine-912-handoff/`).
