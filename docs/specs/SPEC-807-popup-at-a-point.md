# SPEC-807 — the popup at a point of the buffer: the display primitive (#807)

Status: landed on main `90f916d4` on 2026-12-22 at 13:26, grade 9 at round 4 (rounds 1 to 3: 6, 8, 7); piece 1 of 2 of
#807 — the issue stays open for piece 2 (the completion at point: the contract, the command on its key, the order of
the rows, the scroll with the selection, the manual's section). The branch was `issue-807`; it started from main
`c1fb14c9` and was rebased twice before the landing (main `318d44d3`, then `10db9d80`).

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-807-popup-at-a-point.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or "Where the
rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

T-Lisp can show a POPUP AT A POINT OF A BUFFER — a box of rows over the text, tied to a line and a column of
the buffer, the way corfu draws a completion at the cursor — and nothing else decides where it goes. The
display primitive is `popup-at-point-show` with `popup-at-point-hide`: T-Lisp gives the rows (a text and an
annotation apart), the row that is selected, an optional last row of its own (a count) and the keys that are
the popup's own; the frontends place the popup at every frame, from the frame they draw: under the line of
its point, in the pane of its point, cut at the edge of that pane, over the line when no room is left under it,
and nothing when its point is not in the window. A scroll, a wrap or a terminal resized under it move the popup
with its point, with no round trip to the daemon.

Two rules of the editor come with it. A key the popup names as its own runs the form the popup holds for that
key, and the popup stays; any OTHER key closes the popup before that key runs (so a command of that key may
open a popup again). And a popup belongs to the frame that opened it: another frame of the same daemon neither
shows it nor answers its keys, and a popup is never drawn over a buffer that is not the one it was opened in.

TypeScript decides nothing about WHAT the popup says: no candidate, no table, no rule of completion is here.

**The split of #807 by meaning** (the lesson of #408: a part too large for one reading): piece 1, this
primitive with its two rules and its placing; piece 2, the completion at point that uses it — the contract
`(completion-at-point)` (a start, an end and a table; the sources pluggable), the command on `M-/` in the
insert state, the order of the rows, the scroll with the selection, the names offered, the manual's section.

## Decisions of the user

- 2026-12-21, about 14:58: "The UI choice is MADE: the corfu-like option" — a popup at the cursor is the
  design; the completions window and the minibuffer-only are dropped (a comment on #807).
- 2026-12-21, about 15:00: "every key is measured in a REAL client before it is bound, never assumed from an
  Emacs key name" (a comment on #807): the standing note of every key of the T-Lisp environment. The keys
  this piece names were measured through a real client before they were chosen (the record, M-1 and M-8);
  no key is BOUND by this piece.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `(popup-at-point-show LINE COLUMN ROWS CURRENT KEYS [COUNT])` shows a popup tied to LINE and COLUMN of the buffer that is current, and answers the number of its rows. A row is a text and an annotation apart (a string alone: a text with no annotation); `KEYS` is a list of a key and the form it runs; `CURRENT` is a row of ROWS; `COUNT`, when it is given, is its first line alone. `(popup-at-point-hide)` closes it. An argument of another shape — a line or a column that is not a whole number from 0 among them (round 1) — a row of another shape, a `CURRENT` outside the rows and a `KEYS` that is not a list of a key and its form are the error of the primitive, whose message names it, and the popup that stood stands | `test/unit/at-point-popup-807.test.ts`: rows in the editor of the process, the model read |
| C-2 | While a popup that is DRAWN is open, a key it names runs the form it holds for that key and the popup stays open (the form may close it or change it); the key is not given to the state of the editor. ANY other key closes the popup before it runs, and then runs as it would have run. A popup that is not drawn (its line or its point left the window, another buffer or the view of a terminal is shown) is no popup to the keys: the next key closes it and runs as it would have run with no popup (round 1) | the same file: `handleKey` in the editor of the process, with a popup whose line left the window and one over another buffer; `test/unit/at-point-popup-client-807.test.ts`: `C-n`, `Tab` and a printable key through the real client |
| C-3 | The popup is drawn UNDER the line of its point, its bar and a blank left of the point, so the text of a row begins under the first character of the symbol; OVER that line when no row is free under it (its last row right above the line), and against the last row of the pane, over its line, when it fits neither under nor over it; NOTHING when the line of its point is not in the window — the window of the PANE of its point, with the rows of that pane (round 2) —, under wrap when the ROW of its point is not (round 1), and nothing when its line is hidden in a fold, which is on no row — with wrap off and with wrap on, in a frame of ONE window, where the renderer draws folds; in a frame of several windows the renderer of a pane is given none and every line takes a row (round 3) —, nor over a buffer that is not the one it was opened in. The cell of the CURSOR is read from the same row (`getCursorScreenOffset`): with a closed fold in a frame of one window it now stands on its line, where before the piece it stood as many rows under it as the fold hides — a change outside the popup, pinned by rows of the piece in one pane and in two (round 3) | the capture of a state of the editor of the process (`captureFrame`), with wrap off and on, in one pane, in two panes stacked one over the other, and with a closed fold; a real client row for the last line of the window |
| C-4 | The popup is placed and cut in the PANE of its point: in two panes side by side nothing of it covers the divider or the pane beside it, and none of its rows leaves the rows of that pane | the capture with two windows; a real client row with two panes |
| C-5 | The annotation is cut to the room left right of its point once its text is there, and left out when nothing is left; the whole popup is moved left only when even its text does not fit; a popup wider than its pane takes the whole width of the pane and each of its rows is cut; no row passes the last cell of the pane; every row is as wide as the popup (round 1) | the capture at four widths; real client rows at the right edge, wider than the window, and with a count wider than the window |
| C-6 | `COUNT`, when it is given and its first line is not empty, is the LAST row of the popup: it is never the selected row, it is painted in the colour of an annotation at the right edge of the popup, and it makes the popup as wide as it needs | the capture; a real client row |
| C-7 | A popup belongs to the frame that opened it. With two frames on one daemon, the state a frame is sent carries ITS popup alone, a key of another frame does not close it, and a key of another frame never runs a form of it. A popup shown by the daemon with no frame (a command of the socket) is given to the frames that are there with the rest of the state of the editor, as the cursor is, and to the first frame that comes when there was none (round 1): then it is that frame's | rows of the server of the test's own process with two clients; a row with a command of the socket sent before any frame; the rows through the real client, whose popups are shown that way (changed in a commit of its own before round 1: the criterion left the second sentence out) |
| C-8 | The two painters paint the same cells: what the terminal client writes for a frame holds, on every row of the popup, the text the capture of the same state holds, and the text of the row BEHIND the popup that is left of it and right of it stays on the screen — also on the row of a message, which is shorter than a row of the frame (round 1) | real client rows read against the capture of the state of the editor |
| C-9 | The popup follows its point with no key: a scroll of the window moves it with its line and stops drawing it when the line leaves the window; a terminal resized under it places it again for the new size | real client rows: a scroll, a resize from 100 x 30 to 70 x 20 and to 70 x 6 |
| C-10 | What the popup costs is measured alone: a frame of the string twin (100 x 30, a buffer with faces) with no popup, with ten rows and their annotation under the point, with the same and its count, and in two panes; the bytes of the frame on the wire with ten rows and three keys against one without. A popup of ten rows adds less than a quarter of a millisecond to a frame and about 1,200 bytes to the wire `(record)` | the record, "Measured before round 1" (changed in a commit of its own before round 1: the criterion said "nothing measurable", and the first measure alone read 0.40 ms without the popup and 0.54 ms with ten rows) |
| C-11 | The two primitives are in the inventories of the API (the frozen list and the count of the registry), and the reference describes them as the code answers them; the `.info` is built from it | `.chore44-baseline/api-names-static.txt`, `test/unit/editor-api-registry.test.ts`, `docs/tmax/tlisp.texinfo`, `docs/tmax/tlisp.info`; rows that read them |
| C-12 | The rows of the piece are SEEN red on the code before the change, by name `(record)` | the record, "Measured before round 1" |
| C-13 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the typechecks `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The painters of an overlay over the buffer | 2: `render(state)` (`src/client/tui-client.ts:79`) and `captureFrame` (`src/render/capture-frame.ts:24`); Steep paints through the capture (`src/steep/render-frame.ts:28`) | `rg -n "whichKeyPopup" src --glob '*.ts'` |
| The hops of a field of the model to a frame (the way of `whichKeyPopup`) | 10: the contract (`src/core/contracts/editor.ts:311`), the model (`src/editor/functional/model.ts:82`, `:268`), the message (`messages.ts:62`), the reducer (`update.ts:107`), the serializer (`src/server/serialize.ts:387`, `:518`), the type of the wire (`src/server/rpc/types.ts:274`), the state of a frame (`src/server/server.ts:1586`), the key of a frame of the terminal client (`src/client/tui-client.ts:164`), and the two painters | the same search |
| The frames of one daemon | one editor, one interpreter shared by every frame (`src/core/contracts/workspace.ts:271`); `Frame` (`:273`); the state is swapped by `syncFrameToEditor` (`src/server/server.ts:1182`), `syncEditorToFrame` (`:1225`) and `syncEditorToAllFrames` (`:1252`); what a frame is sent is built by `frameToEditorState` (`:1532`) | `rg -n "Frame" src/core/contracts/workspace.ts`; `rg -n "private (sync\|frameTo)" src/server/server.ts` |
| The place of a point on the screen | `getCursorScreenOffset` (`src/frontend/render/buffer-lines.ts:416`): the row and the cell of the CURSOR only; under wrap `getWrappedCursorRow` (`:375`) and `getWrappedCursorColumn` (`:399`); the first cell of the pane is not added there (`:433-436`) | the file |
| The panes | `computeLayout` (`src/core/window-layout.ts:203`) answers by window its `x`, `y`, `width`, `height` (`WindowCell`, `:3`); `focusedPaneWidth` (`src/frontend/render/horizontal-scroll.ts:63`) | the files |
| The keys a popup may take today | `Tab` in the insert state: taken by the handler (`src/editor/handlers/insert-handler.ts:121`: the ghost, then the snippets, then a tab); `C-n` in the insert state: the word of a ghost (`src/tlisp/core/bindings/insert.tlisp:25`); `C-p`: bound in no buffer in the insert state; `M-n`, `M-p`: the recall of the REPL in its mode alone (`src/tlisp/core/commands/tlisp-repl.tlisp:282-283`) | `rg -n 'key-bind "(C-n\|C-p\|M-n\|M-p\|Tab)"' src --glob '*.tlisp'` |
| The primitives of the piece | 2: `popup-at-point-show`, `popup-at-point-hide` (none in the tree before) | `rg -n "popup-at-point" src` (nothing at main `c1fb14c9`) |
| The keys BOUND by the piece | none: the keys of a popup are forms the popup holds, not bindings (`key-bind` is not called) | `git diff c1fb14c9..HEAD -- src` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. Q-1 to Q-7 were posted with the spike (2026-12-22 at
05:12 and 06:09); this piece builds on the recommended option of Q-3 and Q-6 and of Q-8 to Q-10.

- **Q-1 (asks)** The key that opens the completion: `C-M-i` and `M-TAB` cannot be bound (the same bytes,
  `ESC TAB`, are read as Escape then Tab). (a) `M-/`; (b) `M-i`; (c) `Tab` when no ghost shows. Recommended:
  (a). It is
  bound by piece 2. State: open.
- **Q-2 (asks)** The trigger: (a) manual only first (a key opens the popup); (b) at each key; (c) a
  debounce. Recommended: (a): the numbers say (b) is affordable, and it is a second piece of its own.
  State: open.
- **Q-3 (asks)** The place: (a) under the line of the point, the text of a row under the first character
  of the symbol, over the line when no room is left under it; (b) always over the line. Recommended: (a).
  Built on (a) (C-3). State: open.
- **Q-4 (asks)** The order of the rows: (a) the names that BEGIN with the word first, then the others,
  alphabetical in each group; (b) the order of the table (as M-x). Recommended: (a). Piece 2.
  State: open.
- **Q-5 (asks)** The second column: (a) the first line of the documentation of the function; (b) its first
  key; (c) its module. Recommended: (a). Piece 2. State: open.
- **Q-6 (asks)** Who closes the popup: (a) the next key, by the editor — save a key the popup names as its
  own (Q-8); (b) a timer; (c) only Escape. Recommended: (a). Built on (a) (C-2). State: open.
- **Q-7 (asks)** The names offered: (a) every function of the editor (the API, the commands, the modules);
  (b) the commands alone (as M-x). Recommended: (a). Piece 2. State: open.
- **Q-8 (asks)** The keys of the popup while it is open: (a) `C-n` the next row, `C-p` the row before,
  `Tab` the row selected into the buffer, any other key closes it; (b) `M-n`, `M-p` and `Tab`; (c) `M-/`
  again for the next row, `Tab` to accept. Recommended: (a): `C-n`, `C-p` and `Tab` are single bytes and
  arrive in every terminal, where an Alt chord arrives only when the terminal sends Escape first (the
  record, M-1 and M-8). The primitive is built so that any of the three holds: the popup names its keys
  (C-2). Piece 2 binds them. State: open.
- **Q-9 (asks)** Where the count is: (a) the last row of the popup, at its right edge, shown only when
  more rows match than are shown; (b) a first row above the rows; (c) no count. Recommended: (a). Built on
  (a) (C-6). State: open.
- **Q-10 (asks)** A frame is told nothing when another frame opens a popup: the completion piece 2 keeps
  for each popup is kept for the last popup opened. (a) a popup opened before in another frame is closed
  when one of its own keys is pressed there (nothing is put in a buffer); (b) one completion by frame.
  Recommended: (a). Piece 2 decides it; this piece gives each frame its popup (C-7). State: open.

## Out of this piece

- In a frame of several windows the renderer of a pane is given no fold (`renderBufferLines`,
  `src/frontend/render/buffer-lines.ts`: `renderSingleWindow` and `renderSingleWindowWrapped` are called there with
  `undefined` for the folds): every line of the window takes a row there, where in one window a line hidden in a fold
  takes none. The popup and the cursor follow that renderer (round 3). The two renderers disagree with each other.

- While the spinner of a client renders, the client keeps one row more from the buffer than the capture does
  (`src/client/tui-client.ts`: `spinnerRowReserved`; `src/render/capture-frame.ts`: `bufferHeight`): every row of the
  frame differs between the two painters then, and the popup with them. It is the divergence of the two painters, not
  of the popup; no row has the spinner on (round 1, MEMBER-2).
- The pane of a popup is the pane of the FOCUSED window (`atPointPopupOnScreen`, `src/frontend/render/at-point-popup.ts`):
  a focus moved to another pane by a command while a popup is open moves the popup with it (a key would have closed
  it). A popup keeps a buffer, a line and a column, not a window (round 1, MEMBER-8).
- A popup that is not drawn is asked of the renderer with the rows of the terminal less its status line
  (`handleKey`, `src/editor/editor.ts`): the bar of the tabs and a prompt hide the last rows more, and the
  editor does not know them.
- The completion at point: the contract, the command, its key, the order of the rows, the scroll with the
  selection, the sources (the callables; the visible variables, which no primitive lists today; the index of
  #691): piece 2 of #807 (`SPEC-807-…`, to be written).
- A source of thousands of definitions (a large buffer under #691) was not measured: the spike measured
  1,814 to 1,938 names (the record, M-4). Piece 2, with its sources.
- Under wrap, the rows of a line are counted on the width of the WHOLE terminal (`getWrappedRowOfPosition`,
  `src/frontend/render/buffer-lines.ts`), as the cursor's are: in a frame of several panes with wrap on, the
  popup goes where that calculation puts the cursor of its point. Counted on the width of the pane instead (tried
  in round 2), a point on the second row of a line in two panes side by side was placed on the rows 3 and 4 at
  the right edge of the pane: the wrapped renderer of a pane and the calculation of the cursor's cell do not agree
  there (the record, M-20). The top of the window IS asked with the rows of the pane (C-3).
- `syncFrameToEditor` (`src/server/server.ts:1182`) does not give back to the editor the ghost text a frame
  saved (`frame.ghostText`, `:1236-1237`): the popup of this piece is given back (C-7); the ghost is as it was.
- A popup is tied to a line and a column, not to a character of the text: an edit made in its buffer with no
  key of its frame (a command of the daemon, a callback) leaves the popup at its line and its column.
- `totem` (#702) stays the way to act on a completed symbol; backends for other languages; snippets: the
  issue names them.

## Where the rest is

- The record of the run: `RECORD-807-popup-at-a-point.md`.
- The order of the tab: `WHICH713-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/807/` (not committed); the spike, its capture and its
  measures: `GRADE/807/DESIGN.md`, `GRADE/807/CAPTURE-807.md` (not committed; the spike is the commit
  `9ade83a7` on the branch `spike-807-popup`, never landed).
