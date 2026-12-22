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
| (no finding: no round has run) | | | | | |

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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

(not yet: no round has run)
