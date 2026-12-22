# RECORD-807 — the record of the run of the popup at a point of the buffer (#807)

The history of the rounds of `SPEC-807-popup-at-a-point.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-8 | MAJOR | A count wider than its rows widened the box and not the rows: a hole in the popup in the client, cells of the row behind dropped in the capture (`src/frontend/render/at-point-popup.ts:111`) | fixed after round 1, closed round 2 |
| F-2 | 1 | C-8 | MAJOR | The capture began the popup right after a message shorter than its column: the row of a message is not padded (`src/render/capture-frame.ts:119`) | fixed after round 1, closed round 2 |
| F-3 | 1 | C-3 | MAJOR | Under wrap a line below the window was not refused (the row of the cursor is clamped to the window): the popup was drawn on the last rows of the pane | fixed after round 1, closed round 2 |
| F-4 | 1 | C-3 | MINOR | The doc of the placing did not name a popup that fits neither under nor over its line | fixed after round 1, closed round 2 |
| F-5 | 1 | C-2 | MINOR | A popup that was not drawn still took its keys (`src/editor/editor.ts:2954`) | fixed after round 1, closed round 2 |
| F-6 | 1 | C-1 | MINOR | LINE and COLUMN were checked for their type alone: a line under zero was accepted and kept its keys | fixed after round 1, closed round 2 |
| F-7 | 1 | C-8 | MINOR | MEMBER-1 of the coach: the client was said to hold blanks right of a popup drawn on the row of a message, where the capture holds the rest of the message | not a defect: measured after round 1 (M-17) |
| F-8 | 1 | C-8 | MINOR | MEMBER-2: while the spinner renders, the client keeps one row more from the buffer than the capture does | out of this piece (the spec, after round 1) |
| F-9 | 1 | C-3 | MAJOR | MEMBER-3: under wrap, a point on a row of its line below the window was drawn on the last rows | fixed after round 1, closed round 2 |
| F-10 | 1 | C-5 | MINOR | MEMBER-4: an annotation that could keep less than four cells was kept whole and the popup moved left, against C-5 | fixed after round 1, closed round 2 |
| F-11 | 1 | C-2 | MINOR | MEMBER-5: a popup that the painter refuses in the terminal mode or on the view of a terminal took its keys | fixed after round 1, closed round 2 |
| F-12 | 1 | C-1 | MINOR | MEMBER-6: a count kept its newlines, and a count of a newline alone was kept | fixed after round 1, closed round 2 |
| F-13 | 1 | C-7 | MINOR | MEMBER-7: a frame made after a popup was shown with no frame was given none | fixed after round 1, closed round 2 |
| F-14 | 1 | C-4 | MINOR | MEMBER-8: the pane of a popup is the pane of the focused window; a focus moved by a command moves the popup with it | out of this piece (the spec, after round 1) |
| F-15 | 1 | C-13 | MINOR | The first walk of mutations (w1) left R5 standing: a count wider than its pane | fixed after round 1, closed round 2 |
| F-16 | 1 | C-13 | MINOR | The first walk left O3 standing: a key that is no list (the row read only that there was an error) | fixed after round 1, closed round 2 |
| F-17 | 1 | C-13 | MINOR | The first walk left I3 standing: the name of an entry of the reference was matched by its head | fixed after round 1, closed round 2 |
| F-18 | 1 | C-13 | MINOR | The first walk left R2 standing: a check of the widths that the fix of F-1 took out | fixed after round 1, closed round 2 |
| F-19 | 2 | C-3 | MAJOR | In two panes stacked one over the other the top of the window was asked with the height of the whole buffer area, where the renderer draws the focused pane from a top asked with the height of that pane: a line on the screen drew nothing, a line above the pane was drawn over its first rows | fixed after round 2, closed round 3 |
| F-20 | 2 | C-3 | MAJOR | MEMBER-1 of the coach: the same under wrap (the wrapped top advanced by the rows of the whole buffer area) | fixed after round 2, closed round 3 |
| F-21 | 2 | C-3 | MAJOR | MEMBER-2 of the coach: with wrap off a line hidden in a fold takes no row, and the row of a point did not know it | fixed after round 2; closed round 3 in one pane with wrap off; closed round 4 with F-22 to F-24 |
| F-22 | 3 | C-3 | MAJOR | The fix of round 2 read the folds in every frame: the renderer of a pane is given none (`renderBufferLines`), so with two panes and a closed fold the popup stood as many rows above its line as the fold hides, and a line hidden in one pane drew nothing on the screen; the cell of the cursor went with it | fixed after round 3, closed round 4 |
| F-23 | 3 | C-3 | MAJOR | Under wrap a line hidden in a fold was not refused: it took the row of the line after the fold | fixed after round 3, closed round 4 |
| F-24 | 3 | C-3 | MAJOR | MEMBER-1 of the coach: the same under wrap in a frame of two panes (the rows of a point counted the hidden lines as no row) | fixed after round 3, closed round 4 |
| F-25 | 3 | C-3 | MAJOR | MEMBER-2 of the coach: the piece changed the row of the block cursor with a closed fold, and no row read it | fixed after round 3 (rows of the piece pin the cell of the cursor in one pane and in two); closed round 4 |
| F-26 | 4 | C-7 | MINOR | A command of the socket with no frame was said to hand a popup one frame opened by a key to every other frame (`syncEditorToAllFrames`), where the making of a frame refuses that hand-over; no row read the case | not a defect: measured after round 4 (M-25); a row reads the case now |
| F-27 | 4 | C-3 | MINOR | Three rows turned wrap on without saying that it is on, on lines too short to wrap: they could not tell that the branch under wrap ran | fixed after round 4 (the rows say that wrap is on) |
| F-28 | 4 | none | MINOR | A comment of `placePopup` counted the column of the point from the terminal, where the code counts it from the first cell of the pane | fixed after round 4 |

## Measured before round 1

Every measure was taken in a daemon of the test's own process on a private socket; a time is the LEAST of
the runs its line names, in milliseconds. A line says who held the lock of the machine when it is a time.
The logs are under `GRADE/807/logs/` (not committed).

- **M-1 — which keys arrive through a REAL client in the insert state** (the spike, 2026-12-22 at 05:10;
  main `661f325b`; `probe-keys-1.log`). `M-/` (the bytes `ESC /`) arrives as `M-/` and the editor stays in
  the insert state; `M-i` arrives as `M-i`. `M-Tab`, `C-M-i`, `M-C-i` (the same bytes, `ESC TAB`) are
  Escape then Tab: the editor leaves the insert state. Ctrl+Space (the byte NUL) arrives under no name
  ("Unbound key"). `Tab` (the byte `0x09`, that of `C-i`) inserts a tab.
- **M-2 — what those keys are bound to today** (the spike; `probe-keys-2b.log`): `M-/`, `M-i`, `Tab` are
  bound to nothing in the normal state; `M-n` and `M-p` are the recall of the REPL in ITS mode alone
  (`src/tlisp/core/commands/tlisp-repl.tlisp:282-283`, the fourth argument of the binding); `C-n` in the
  insert state is the word of a ghost (`src/tlisp/core/bindings/insert.tlisp:25`); `C-p` is bound in no
  buffer in the insert state (the census of the spec, by a search).
- **M-3 — no keyboard protocol is asked** (the spike): nothing in `src` for `modifyOtherKeys` or the kitty
  protocol; the tokenizer reads `ESC` and a printable byte as an Alt chord.
- **M-4 to M-7 — the measures of the record of the spike** (2026-12-22, the lock held by this tab, taken at
  07:08:35, load 4.4; `measure-alone-1.log`, copied whole into `GRADE/807/DESIGN.md`): 1,814 callables; the
  table of the candidates 36.18 ms once and 2.59 ms warm; the filter 1.05 to 3.40 ms by the number of hits;
  a frame of the string twin (100 x 30) 0.53 ms without the popup and 0.55 ms with ten rows; the frame on
  the wire 1,768 bytes without the popup and 2,548 with ten rows; through the real client `M-/` that opens
  the popup 21.22 ms and a printable key 20.91 ms, byte written to frame seen.
- **M-8 — the keys of the popup and the order, measured for this piece** (2026-12-22 at 07:31; the tree of
  the spike `9ade83a7`; the lock held by "main-baseline 661f325b" of the tab of #805, load 87; the lines are
  not times of the record; `piece-measure-1.log`). Through the real client, each key bound in the insert
  state to write its name on the status line: `M-p` (the bytes `ESC p`) → the status `PROBE M-p`, the mode
  `insert`; `M-n` → `PROBE M-n`, `insert`; `M-/` → `PROBE M-/`, `insert`. `Tab` alone: the first line
  `alpha beta` becomes `alpha beta<TAB>`, the mode stays `insert`. After the probe the registry of the
  editor held for `M-p` the pair (`insert`, `(tlisp-repl-recall 1)`) beside the binding of the probe.
- **M-9 — the order of the rows (piece 2)** (the same probe, the same load): the table of the callables has
  1,939 names at that moment and is alphabetical by name (each name not below the one before it). To put
  the names that BEGIN with the word first, keeping the order of the table in each group, measured with the
  filter alone: `"buf"` (146 hits) 1.97 ms, + 2.97 ms by two passes of `filter` with a function by name,
  + 1.90 ms by one walk in T-Lisp, + 2.70 ms by the builtin asked for `^buf` and `filter` for the rest;
  `"b"` (477 hits) 2.27 ms, + 5.37, + 4.45, + 2.71; `"-"` (1,847 hits) 5.70 ms, + 65.27, + 99.60, + 4.11.
  A walk in T-Lisp costs a call by hit (two passes of it: 65 ms at 1,847 hits); the builtin asked for
  `^word`, then `filter` for the rest, is the least of the three at 477 and at 1,847 hits (4.98 and 9.81 ms
  whole) and 0.8 ms behind the one walk at 146 (4.67 against 3.87 ms whole).
- **M-10 — the panes** (the same probe): `(split-window-right)` on a terminal of 100 columns whose buffer
  area has 28 rows makes two cells, `{x: 0, y: 0, width: 49, height: 28}` and `{x: 50, y: 0, width: 50,
  height: 28}` (the divider is the column 49); `getCursorScreenOffset` answers the cursor of line 0,
  column 3 at the row 0 and the cell 7 (the gutter of 4 and the column), with the first cell of the pane
  not added. On the tree of the spike, with the same two panes, a popup tied to the column 3 drew its bar
  at the column 5 OVER the divider at the cell 49 (`spike-client2-4.log`, case J).
- **M-11 — the frames of a daemon** (a reading of the code, not a time): the frames share one editor, one
  interpreter and one configuration (`src/core/contracts/workspace.ts:271`); the state of a frame is built
  from the fields of the frame and from the shared state of the editor (`frameToEditorState`,
  `src/server/server.ts:1532`). On the tree of the spike every frame was sent the popup of the editor
  (`atPointPopup: shared.atPointPopup`, the commit `9ade83a7`), and `syncEditorToFrame` saved none: the
  keys of one frame acted on the popup of another.
- **M-12 — the rows red on the code before the change** (2026-12-22 at 07:52 and 07:53; the branch at
  `4c0c1540`, whose `src/` is that of main `c1fb14c9`; `red-first-3.log`): `test/unit/at-point-popup-807.test.ts`
  0 pass, 24 fail; `test/unit/at-point-popup-client-807.test.ts` 0 pass, 7 fail. Every one of the 31 rows is
  red for `Undefined symbol: popup-at-point-show` (one for the name of a row of the popup, inside that call).
  The two runs before it (`red-first-1.log`, `red-first-2.log`) were red for the SETUP of three rows, not for
  the defect, and the rows were corrected: an import missing; the message of the start of the editor
  (`Welcome to tmax`) drawn on the last row of the buffer, as any message is, which hid the line of a row; and a
  window put at the end of a file by its top alone, where the renderer keeps the line of the cursor in view
  (the row moves the cursor to the last line first).
- **M-13 — what the popup costs a frame, measured alone** (2026-12-22, the lock held by this tab, taken at 08:28:56,
  load 8.14, 7.91, 12.01 — the tail of the landing of another tab; `measure-piece-1.log`; the tree at `ef8b1a82`
  with the simplification of the reducer and two rows of its mutants not committed; `probe-piece-measure-2.test.ts`;
  the least of thirty): a frame of the string twin (100 x 30, a buffer with faces, the point on the line 8): no
  popup 0.40 ms; ten rows with their annotation under the point 0.54 ms (10 rows on the screen); the same with its
  count and its ninth row selected 0.47 ms (11 rows); ten rows of 124 cells moved to the edge and cut 0.39 ms. In
  two panes side by side (49 and 50 cells): no popup 0.97 ms; ten rows in the left pane 1.12 ms; a popup wider than
  the pane, cut, 1.08 ms. The frame on the wire (`editorStateToJson`): without the popup 0.01 ms, 1,760 bytes; with
  ten rows and three keys 0.01 ms, 2,915 bytes. **Read:** a popup of ten rows adds 0.14 ms to a frame of 0.40 ms
  and 0.15 ms to a frame of 0.97 ms; its rows add 1,155 bytes to the wire. A first look not under the lock
  (`measure-piece-look-1.log`, load 5.4) read 0.48, 0.73, 0.68 and 0.57 ms: it is not a number of the record.
- **M-14 — the rows of the reference** (a search, not a run): on main `c1fb14c9` the reference, its `.info` and the
  frozen list of the API hold no line with `popup-at-point` (`git show HEAD:<file> | rg -c`, three times nothing),
  so the two rows added after the red run are red there by their first assertion (the entry of the name is not
  found; the `.info` names neither). They were not run on main.
- **M-15 — a row of chance under the load of another tab** (`neighbours-2.log`, 08:27, the landing of #805 holding
  the lock): `test/unit/capture-size-411.test.ts` was red in one row ("tmax --capture --size 1000x500 gives 500
  lines": 463 read); the same file alone nine minutes later, the lock free (`neighbours-3.log`): 58 pass, 0 fail.
  The file is not touched by the piece; the row is of chance under a load.
- **M-16 — the first walk of mutations, before round 1** (`w1`, 2026-12-22, the lock taken at 08:37, on `c0867487`;
  `GRADE/807/landing/w1-walk.log`, a log by mutant under `GRADE/807/logs/mutations-w1/`): the control green (four
  files of rows alone); 39 of 43 mutants killed; R2, R5, O3 and I3 standing (F-15 to F-18). The walk ran on a
  copy of the head. A second walk was started by mistake at 08:53 outside the lock (`mutations.ts --help` taken for
  a label): ended by its pid at once, the copy it made removed by its exact name; the script refuses a label that
  begins with two dashes since.
- **M-17 — MEMBER-1 of the coach, measured in round 1** (a row through the real client read against the capture of
  the state its frame is sent, `fix-r1-e-1.log`): with a message of thirty cells and a popup over its row, the
  client holds `012345│ row-164567890123456789` on that row and the capture the same: both painters keep the rest
  of the message right of the popup. The member is not a defect.
- **M-18 — the rows of round 1 seen red before their fix** (`red-round-1-1.log`, 08:58, on the code of round 1):
  with the rows of F-1, F-2, F-3, F-5, F-6, F-10 and F-12, `at-point-popup-807.test.ts` 26 pass, 7 fail, each for
  its finding; through the real client (`fix-r1-b-1.log`, 09:04, the fix begun but the frame not yet corrected)
  the row of F-13 was red and the row of F-1 read two rows not whole.
- **M-19 — two reds under the load of another tab after the fix of round 1** (the chain of #829 piece 2 holding the
  lock; the load 10 to 13): `round-2-neighbours.log` (09:14) is red in `chore44-baseline-inventory.test.ts` —
  not a row of chance: the method `popupFormOf` of the fix had entered the frozen surface of the methods of the
  editor (cured in `c604291c`: the rule is asked in `handleKey` itself); `round-2-neighbours-2.log` (09:20, the
  head `6fb7ac6a`) is red in one row of `which-key-major-prefix-713.test.ts`, a row through the real client that
  reads the whole popup of which-key in one frame; the same file alone a minute later (`round-2-713-again.log`,
  the load 10.2): 14 pass, 0 fail. The file is not touched by the piece; that row is of chance under a load.
- **M-20 — under wrap in two panes side by side, measured in round 2** (`fix-r2-b-1.log`, 09:41): with the rows of a
  line counted on the width of the PANE (tried in the fix), a popup tied to the column 60 of the second line of
  lines of a hundred cells was drawn on the rows 3 and 4 with its bar at the column 44 (the right edge of the left
  pane), where the pane's wrapped rows put the point on the row 4. The cursor's own calculation counts on the
  width of the whole terminal (`getWrappedCursorRow`); the popup follows it, and the point is under "Out of this
  piece" of the spec.
- **M-21 — the rows of round 2 seen red before their fix** (`red-round-2-2.log`, 09:39, on the code of round 2,
  `07b077c1`): `at-point-popup-807.test.ts` 33 pass, 2 fail — the row of two panes stacked one over the other (no
  popup drawn for the line of the cursor) and the row of a closed fold (the popup ten rows under its line). A
  first run of the same rows (`red-round-2-1.log`) was red for their setup: the gutter of a buffer of sixty lines
  is two cells wide (`27 │`, not ` 27 │`).
- **M-22 — the second walk of mutations** (`w2`, the lock held by it at 09:45:01, a reading of `status`; on `07b077c1`, the head of round 2, with
  the list as it stood then: 54 mutants; `GRADE/807/landing/w2-walk.log`): the control green; 53 of 54 killed; R6
  standing ("the popup may be wider than its pane: a count too"): its row lives in the file of the real client and
  the list ran the mutant with the first file alone. The list runs it with both files now (63 mutants).
- **M-23 — the rows of round 3 seen red before their fix** (`red-round-3-1.log`, 10:07, on `93831495`): the row of
  one pane with a closed fold under wrap (a hidden line drawn) and the row of two panes with a closed fold (the
  popup on the rows 16 and 17 for a point on the row 25). Two runs after the first fix were red for the row
  (`fix-r3-a-1.log`, `fix-r3-b-1.log`): a name not imported, a capture taken with a popup still open, and the row of
  the cursor under wrap still counting the folds in two panes (the third was the defect's).
- **M-24 — the load of the machine beside a time** (`fix-r3-a-1.log` to `fix-r3-c-1.log`): while the baseline of
  main `c1fb14c9` ran the full unit suite under the lock (the load 35 to 52), the first file of the piece took 61 s
  and 69 s; the same file on the same code when the load fell (`fix-r3-c-1.log`): 22 s. No row was lost to it.
- **M-25 — the finding 1 of round 4, measured after it** (`probe-frames-4d.log`, 10:56; a daemon of the process,
  the terminal client on the first frame, a second frame of a reader): the first frame opens a popup by a key (the
  editor holds it); a second frame comes; a command of the socket with NO frame at all (a request on a bare socket),
  then one that names the frame of a reader: after each the editor holds no popup, the second frame holds none and
  the first frame keeps its own; its screen still shows it after a key of the second frame. The hand-over the
  finding read in the code does not happen in either path. The first reading of the probe named the frame of the
  reader before the bare one (`probe-frames-4.log`, `probe-frames-4b.log`, `probe-frames-4c.log`): then the editor
  held no popup any more when the bare command came, and the probe proved nothing.

## Round 4 — 2026-12-22

- **Head:** `287db347`, "docs(specs): RECORD-807 — round 3 (7/10): the rows F-22 to F-25…". **Grader:**
  glm-5.4[1m] (started 10:43:08, done 10:50).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-11 MET; C-10,
  C-12, C-13 DEFERRED. The rows carried: F-21, F-22, F-23 and F-24 closed. `GRADE: 9/10`: the bar of the loop, at
  its first 9.
- **Coach:** none (a round at the bar runs no coach), `coach 0`.
- **Findings:** three MINOR (F-26 to F-28): one read from the code and refuted by a measure (a row reads the case
  now); three rows that say that wrap is on; a comment. No row of the code of the popup changed.
- **Fix:** the rows and the comment in the commit `9e420007`, "test(editor-api): #807 piece 1, after the 9 of round 4 — the three MINOR of the
  round…". The chain of the end runs on
  the head of that commit.
- **Tokens (bytes / 4):** prompt 14961, spec 4790, verdict 590.

## Round 3 — 2026-12-22

- **Head:** `93831495`, "docs(specs): RECORD-807 — round 2 (8/10): the rows of round 1 closed…". **Grader:**
  glm-5.4[1m] (started 09:54:06, done 10:00).
- **Verdict:** C-1 MET; C-2 MET; C-3 NOT MET (findings 1, 2); C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET;
  C-9 MET; C-11 MET; C-10, C-12, C-13 DEFERRED. The rows carried: F-19 and F-20 closed; F-21 closed for one pane
  with wrap off. `GRADE: 7/10`.
- **Coach:** glm-5.4[1m], started 10:01:32, done 10:05; one line by the finding and two members; its whole answer
  is `GRADE/807/round-3/COACH.md`. Its lines are the rows F-22 to F-25 of the table above.
- **Classes:** one, the same as in round 2 opened wider — the fold the popup reads is not the fold the renderer
  of the pane draws: it counts in a frame of one window alone (F-22, F-24), under wrap too (F-23, F-24); and
  the cell of the cursor is read from the same row, which no row read (F-25).
- **Fix:** `foldsDrawnOf` names the folds the renderer of the focused pane draws; the row of a point (with wrap
  off and under wrap), the window of the popup and its refusal of a hidden line read those alone. The rows: one
  pane with a closed fold with wrap off and with wrap on; two panes side by side with a closed fold with wrap
  off and with wrap on; the cell of the cursor read in each. The commit `3b097944`, "fix(editor-api): #807 piece
  1, round 3 — a fold counts where the renderer draws it…". The criterion C-3 and a point under "Out of this
  piece" changed in the commit of their own `a5e3d925`, "docs(specs): SPEC-807 — after round 3: C-3 says where a
  fold counts…".
- **Tokens (bytes / 4):** prompt 14068, spec 4553, verdict 875, coach 1695.

## Round 2 — 2026-12-22

- **Head:** `07b077c1`, "docs(specs): RECORD-807 — M-19: two reds under the load of another tab after the fix of
  round 1…". **Grader:** glm-5.4[1m] (started 09:22:56, done 09:33).
- **Verdict:** C-1 MET; C-2 MET; C-3 NOT MET (finding 1); C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET;
  C-11 MET; C-10, C-12, C-13 DEFERRED. The rows carried: F-1 to F-6, F-9 to F-13 and F-15 to F-18 closed.
  `GRADE: 8/10`.
- **Coach:** glm-5.4[1m], started 09:33:45, done 09:36; one line by the finding and two members; its whole answer
  is `GRADE/807/round-2/COACH.md`. Its lines are the rows F-19, F-20 and F-21 of the table above.
- **Classes:** one — the window the popup reads is not the window the renderer draws: its top was asked with the
  height of the buffer area and not of the pane (F-19, F-20, under wrap too); and a line hidden in a fold takes no
  row (F-21).
- **Fix:** `atPointPopupOnScreen` asks the top of the window, the row of a point under wrap and the cell of a
  point with the rows of the pane of the point; with wrap off the row of a point takes the rows a fold hides out
  (`hiddenLinesIn`), and a popup tied to a line hidden in a fold draws nothing (`hiddenInFold`). The rows of
  each, seen red before (M-21); the reference and its `.info`. The commit `1704f6f3`, "fix(editor-api): #807 piece 1, round 2 — the popup reads the window of ITS pane…". The
  criterion C-3 and a point under "Out of this piece" changed in the commit of their own `81e606d5`, "docs(specs): SPEC-807 — after
  round 2: C-3 says that the window of a popup is the window of its pane…".
- **Tokens (bytes / 4):** prompt 14579, spec 4414, verdict 704, coach 6143.

## Round 1 — 2026-12-22

- **Head:** `c0867487`, "test(editor-api): #807 piece 1 — three rows the walk of mutations needs (an annotation that
  is no string; an empty count kept as none; a count narrower than its box, at the right edge); the reducer stores
  the popup as the message gives it". **Grader:** glm-5.4[1m] (started 08:36:14, done 08:44:14).
- **Verdict:** C-1 MET; C-2 MET; C-3 NOT MET (finding 3); C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 NOT MET
  (findings 1, 2); C-9 MET; C-10, C-12, C-13 DEFERRED; C-11 MET. `GRADE: 6/10`.
- **Coach:** glm-5.4[1m], started 08:45:19, done 08:51; one line by finding and eight members; its whole answer is
  `GRADE/807/round-1/COACH.md`. Its lines are the rows F-1 to F-14 of the table above: F-1 to F-6 read as the
  grader wrote them; F-7 (MEMBER-1) was measured and is not a defect; F-8 and F-14 (MEMBER-2, MEMBER-8) are not of
  the popup and go under "Out of this piece" of the spec; F-9 to F-13 (MEMBER-3 to MEMBER-7) are fixed with their
  class.
- **Classes:** (1) what the painters draw is not the model of the popup — a row narrower than its box (F-1, F-10),
  a splice over a row shorter than the frame (F-2); (2) "the point is on the screen" asked of the line and read
  clamped (F-3, F-9); (3) a popup that is not drawn takes its keys (F-5, F-11); (4) arguments of the primitive
  checked less than the others (F-6, F-12); (5) a popup shown with no frame has no frame to hold it (F-13); with
  them the three survivors of the first walk (F-15 to F-17) and one check the fix took out (F-18).
- **Fix:** by class: every row padded to the box on the background of the popup and the annotation cut to the room
  left or left out (`popupWidths`, `renderRow`); the row behind a popup padded to the width in the capture; the
  row of a position counted from the window of the cursor and not clamped (`getWrappedRowOfPosition` in
  `buffer-lines.ts`, asked by `atPointPopupOnScreen` under wrap and by the cell of a point); `Editor.popupFormOf`
  asks the renderer whether the popup is drawn before its keys are read; a line and a column whole numbers from 0,
  a count of its first line; a frame made after a popup shown with no frame is given it unless a frame holds it;
  the rows of each, seen red before; the reference and its `.info`. The commit `22923c4d`, "fix(editor-api): #807
  piece 1, round 1 — close the classes of the three MAJOR and of the MINOR findings…". The criteria changed in the
  commit of their own `2c027a29`, "docs(specs): SPEC-807 — after round 1: C-1, C-2, C-3, C-5, C-6, C-7 and C-8 say
  what the code answers after the fixes of the round…".
- **Tokens (bytes / 4):** prompt 9790, spec 3901, verdict 1032, coach 3333.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **The first red (C-12):** M-12 (31 rows red on main `c1fb14c9`, each for `Undefined symbol: popup-at-point-show`);
  M-14 (the two rows of the reference: a search); then the rows of each round before their fix — M-18 (round 1),
  M-21 (round 2), M-23 (round 3).
- **Full unit suite:** once under the lock (the chain `e1`, 11:34:38 to 12:01:58, 27m20s, on `dc73c9e2`): 9,755
  pass, 20 fail, 10 skip, 1 todo — 9,786 tests in 495 files. By name against the baseline of main `c1fb14c9`
  (`GRADE/807/landing/e1-compare-c1fb14c9.log`): 17 AS ON MAIN — the eight rows of `#210 confirmation/mediate —
  deferred resolution`, `CHORE-44 Change 11` AC11.1 and AC11.2, `CHORE-44 Change 12` AC12.2, `Core Binding Files
  Loading > should load normal mode bindings from normal.tlisp`, BUG-77 (`Editor.saveFile(<file>.md)`),
  `help-source-location is nil for a TS primitive`, the two real paths of #426 and the two of #428; 6 GONE (rows of
  chance of the baseline); 3 NEW — `#497 … dots-g$`, `#497 … tab-g$` and `#428 … THE PROOF: SPC h f, defun, Enter` —
  each run alone by the compare on the tree of the baseline (0 of them red) and twice alone on the head of the chain
  (`e1-new-alone-1.log`, `e1-new-alone-2.log`: `hscroll-497-client.test.ts` 24 pass, 0 fail;
  `special-forms-428-real.test.ts` 2 pass, 0 fail): rows through the real client, of chance under the load of the
  suite. The merge base was `318d44d3`, 33 commits after that baseline (the landing of #805); no baseline of it
  existed. Log: `GRADE/807/landing/e1-chain-suite.log`. The suite did NOT run again on the heads after the chain
  (`59e569ab`, `ab53ff8d`, `00cbfc10`: three rows of one file of the piece, no file of `src/` touched) nor on the
  head rebased a second time, on main `10db9d80` (two commits of the engine: no file of the piece among them).
- **Sweep:** once under the lock (the chain `e1`, 12:01:58 to 12:08:26, 387.06 s): 64 passed, 1 failed —
  `eval-47-tabs-viewport-misc.yaml`, the failure known on main (RECORD-805, RECORD-811, RECORD-690). Log:
  `GRADE/807/landing/e1-chain-sweep.log`. A second sweep on the head rebased the second time: PENDING (`l1`).
- **Mutations:** the chain `e1` on `dc73c9e2` (63 mutants): 61 of 63 killed; R22 and R24 stood. After it: `w3`
  on `59e569ab` (R22, R24): R22 killed by its row, R24 stood; `w4` on `ab53ff8d` (R24): stood — its row read the
  screen at the twenty-nine rows of the capture, where the editor reads the keys at the twenty-three rows of its own
  terminal; `w5` on the head rebased the second time: PENDING. Logs: `GRADE/807/landing/e1-chain-mutations.log`,
  `w3-walk.log`, `w4-walk.log`, `w5-walk.log`.
- **Typechecks:** src, test, whole: exit 0 (the chain `e1`, 12:08:26 to 12:09:36), and again on the head rebased the
  second time, `479432e8` (12:42 to 12:46), with the content check of its 23 commits (`check-content.ts --from
  origin/main --to HEAD`: exit 0).
- **The measure under the lock (C-10):** the chain `e1`, 12:09:36, the load 6.7 (`GRADE/807/logs/e1-measure.log`,
  the tree clean): a frame of the string twin 0.39 ms without the popup, 0.49 ms with ten rows and their annotation,
  0.47 ms with its count, 0.39 ms at the edge and cut; in two panes side by side 0.95, 1.06 and 0.92 ms; the frame on
  the wire 1,760 bytes without the popup and 2,915 with ten rows and three keys. C-10 is MET: a popup of ten rows
  adds 0.10 ms to a frame and 1,155 bytes to the wire.
- **The two lines PENDING above, answered (2026-12-22 at 13:25):** the walk `w5` on `edcfba74` (the head that
  lands; the lock taken after the baseline of main and the suite of #839): R24 KILLED by its third row — `every
  mutant killed (1 of 1); the control green, each file of rows alone`. So the 63 mutants of the list are killed:
  61 in the chain `e1`, R22 in `w3`, R24 in `w5`; no file of `src/` differs between `dc73c9e2` (the head of the
  chain) and `edcfba74` (`git diff --stat dc73c9e2 edcfba74 -- src`: nothing), and the one file of rows that
  differs is the first file of the piece, which ran green alone in each walk since. The sweep `l1` on `edcfba74`
  (13:18:26 to 13:25:06, 398.58 s, under the lock): 64 passed, 1 failed — `eval-47-tabs-viewport-misc.yaml`, the
  one known on main. Log: `GRADE/807/landing/l1-sweep.log`. C-13 is MET.
- **Landing:** the branch `issue-807` (from main `c1fb14c9`, rebased on `318d44d3` and on `10db9d80`), pushed
  to main WITHOUT force on 2026-12-22 after 13:25: the sha of main is in the Status of the spec. Grade 9 at round
  4. The comment on the issue: https://github.com/mekkamagnus/tmax/issues/807#issuecomment-7938363768
