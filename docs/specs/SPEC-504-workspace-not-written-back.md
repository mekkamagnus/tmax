# SPEC-504 — a daemon that did not open the workspace must not write it back (#504)

Status: **landed on 2026-12-19, grade 9 at round 11** (glm-5.4[1m]; the rounds: 5, 7, 8, 8, 6, 2, 6, 7, 8, 8, 9). Round 11 was beyond the cap of ten by the interim word of the lead of 2026-12-18 13:23, reported to the user. Two LOW findings of round 11 are open and not fixed at the bar: F-57 (the fold of `..` after a link) and F-58 (a copy of a sentence in a frame when the editor's line moved first); with the correction about a rename (the field `workspace` left behind) and the lines under "Out of this piece", they are for the lead to file. Branch `issue-504`, on main `00075f52`; the history is in the record

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-504-workspace-not-written-back.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this piece"
or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

When the piece is landed, a daemon that brings a saved workspace back gives its editor the text of
each buffer as it was saved: the text of the file on disk never replaces it. When the file of a
buffer is not the text that was saved, the person is told, and the buffer keeps its saved text. A
daemon that nobody sees (started by a call, never with a frame) writes none of the saved workspaces
of the home, by none of its doors. A workspace that a daemon registered without applying to its
editor is not written either. The folder of the workspaces keeps several previous versions of each
workspace, not one. Each point is proven by a test with a real private home folder.

## Decisions of the user

- 2026-12-17: "Keep saved text" (dialog `/ask-user-question` of the lead, about 13:08): on Q-7, the
  saved text is kept and the user is told once.
- 2026-12-17: "All first options" (the same dialog): on Q-1 to Q-6 and Q-8, the first option of each.
- 2026-12-17: "Recommended options at once" (a dialog `/ask-user-question` of the lead, about
  13:12): a question for the user no longer stops a piece. The questions are posted with their
  recommended options and the piece goes on at once on them; an answer which differs is a change the
  lead brings.

## Criteria

The two files of the piece: the table `test/unit/workspace-keep-saved-text-504.test.ts` (the manager,
in a process; every row has its own real private home folder) and the live file
`test/unit/workspace-not-written-back-504.test.ts` (the real entry `bin/tmax` with a real private
home folder, a private temp folder and a private socket).

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | A load keeps the saved text of every buffer. A buffer with a filename whose saved text is not the text of its file keeps it, whatever its flag `modified`, when its file did not change since the save (the date of the file written by the save is the date of the file at the load). The ranges of the buffer (SPEC-495) are kept with the text | table, rows "C-1" |
| C-2 | When the file of a buffer changed since the save and does not hold the saved text, the buffer keeps its saved text and the workspace says so: the name of the buffer is in `restoreConflicts`, and `restoreWarnings` holds ONE line by buffer with the name of the buffer and the path of its file. The daemon writes each line in `*Messages*` at warn | table, rows "C-2"; live, row "C-2" |
| C-3 | A file that changed since the save and holds the saved text says nothing: no name, no line | table, rows "C-3" |
| C-4 | A workspace saved before this piece has no date for its files. Its buffers keep their saved text; a line when the file differs from the saved text, none when it is the same | table, rows "C-4" |
| C-5 | A file that cannot be read at the load (gone, a folder, no right): the saved text is kept and nothing is said, as before | table, rows "C-5" |
| C-6 | A save writes the date of the file of each buffer whose text is the text of its file: its size, its time of modification in ms and its number of inode, in the field `fileStamp` of the buffer — the date of the last save which matched. A buffer whose text is not its file's keeps the date of its last save which matched; the field is absent when there was none. A file which cannot be read at the save keeps the date it had, absent when there was none; its text is not read at all: a file which has no date to take (a pipe would wait for a writer) is not opened. (Made exact after round 9: F-50.) The date is NOT part of the content hash: a file that changed on disk alone makes no write. (Changed after round 5, in a commit of its own: before, the criterion said that EVERY save writes the date and that the field is absent when the file cannot be read — a date beside a text which is not the file's answered "did not change" for a file which changed, F-22 of round 4.) (Made exact after round 10: F-56. The carry by the FILE of the workspace about to be replaced is for a RENAME alone: the entry of that file whose name is no more the name of a buffer of that file, when there is one such entry and one such buffer — a second buffer of the file, which no save matched, carries no date; two buffers of one file renamed at once carry none, which entry was which cannot be known.) | table, rows "C-6"; the rows "C-2, C-6 a file that changes on disk BETWEEN two saves" and "C-1, C-6 the everyday case"; the row "C-6 two buffers of ONE file in the dates" |
| C-7 | A daemon started by a call, that never had a frame, writes nothing of the saved workspace: after `tmax -e`, the debounce of a change, the timer of the autosave and `tmax --stop`, the file of the workspace and every previous version hold the same bytes as before the start | live, rows "C-7" |
| C-8 | From its first frame a daemon writes as before: a change made through its frame is in the file of the workspace after `tmax --stop`, with the saved text of the other buffers kept | live, rows "C-8" |
| C-9 | Without a frame, the other doors write nothing and make no file: `workspace-save` answers `success: false` with the reason; `workspace-switch`, `workspace-load` and `workspace-kill` of a name with no file answer an error which names the workspace and leave the folder as it was; `workspace-move-window` answers `success: false` with the reason and moves nothing. (Changed on 2026-12-19 after round 11, by the decision of the lead written in the order at 23:55 — in a commit of its own: before, the criterion said that the move "changes the editor and writes no file"; nothing being written before the first frame, the move could not persist, and the switch which followed read the target again without the buffer — the two rows U-4 of #452 were red on the branch since round 2 for that reason. One rule for every door: a daemon that did not open the workspace neither writes it nor moves its windows. The two rows of #452 now connect a frame before the move, as a person's move is seen in a window.) The marker `last-workspace` is not written. ("and make no file" was added after round 5: a failed load fell through to `create`, which wrote a new file — F-21 of round 4.) | live, rows "C-9"; table, rows "C-9" (the move refused, its rows red before the refusal and under the mutant which removes it), "C-9, C-10 without a frame, a switch, a load or a kill of a name with no file makes no file", "C-9, C-13 without a frame, a switch to a name with no file answers the words of its mode" |
| C-10 | A workspace that a daemon registered without applying it to its editor (`--clean`; the embedded editor) is written by no door at the exit of the daemon | table, rows "C-10" (in a process) |
| C-11 | The previous versions. A write moves the file of the workspace and the versions that are there one step back: `~` is the file before the last write, `<name>.json.1` the one before that, and so on up to `<name>.json.N`; a version past N is dropped. After N + 2 writes from nothing, each of the N + 1 previous versions holds the text of its own write | The previous versions. A write which changes a TEXT of a buffer moves the file of the workspace and the versions that are there one step back: `~` is the file before the last such write, `<name>.json.1` the one before that, and so on up to `<name>.json.N`; a version past N is dropped. A write which changes no text (the cursor, the view, the date of access) replaces the file in place and moves no version: the file carries the hash of the texts of its buffers, which tells the one from the other. A file saved before that hash was carried moves the versions once, at the write which follows. A text is the text, not empty, of a buffer of a person: the buffers between stars, but `*scratch*`, are the editor's own (the log of the daemon changes at each connection) and are left out; a buffer renamed, its file renamed, an empty buffer made or killed, and two buffers which exchange their texts, change no text. (Made exact after round 9, in a commit of its own: the hash held the name and the file of each buffer, so a rename cost a version — F-51.) After N + 2 writes which change a text, each of the N + 1 previous versions holds the text of its own write. (Changed after round 7, in a commit of its own: before, every write moved the versions; F-39.)
| C-12 | The four paths that know the name of a version: `list` counts no version; `delete` removes the versions with the file and `~`; `rename` renames them; `load` falls back to them in order (`~`, then `.1`, …) when the file before cannot be read or parsed | table, rows "C-12" |
| C-13 | The status line: the first frame connected to a daemon whose active workspace has buffers told (C-2, C-4) carries ONE sentence that names those buffers; a frame of a workspace with none carries no such sentence. When a kept open (C-16) was made before the first frame of a workspace, the sentence of the frame has the status line and the sentence of the open stays in `*Messages*`; when the frame has nothing to say, the sentence of the open stays on the status line; and when the editor is shown ANOTHER workspace, by whichever door asks for it (the frame of a person, the switch, an open which names another workspace), the sentence goes with the workspace of the open and the status line is made empty; it is given back when that workspace is shown again, if it is still true, and dropped otherwise. (Added after round 8: F-46. Made exact after round 9: the giving-back was built on a call which no door makes — F-49.) (Made exact after round 10: F-54, F-55. EVERY sentence of the piece — of a kept open; of the buffers told; of the clean session — follows its workspace at a switch, and none is carried into the next; a sentence whose buffer left the workspace shown by a move of its window is dropped; the line is made empty AT THE SWITCH, in the editor and in every frame which holds a copy, and a sentence given back is said on the line of the frames of its workspace with nothing to say — a frame gives its line back to the editor at its next sync; a sentence of the clean session is never kept, for it is true of a workspace only while that workspace was never applied; a sentence kept for a workspace goes with a rename and dies with a kill.) | live, rows "C-13"; table, the rows of round 11 |
| C-14 | The tests of the piece are seen RED on the code they replace: each file run alone on the commit before the change, its failures recorded by name | `GRADE/504/red-*.log` (record) |
| C-15 | The full unit suite, the sweep, the mutations and the typechecks at the end; the failures compared with those of `origin/main` by name | the record, Evidence (record) |
| C-16 | The door of an open. An open of a file whose live buffer keeps a text which is not the text of that file on disk — by the RPC `open` (`tmax file` on a running daemon sends it before the TUI attaches) and by the T-Lisp `find-file-open` (`open-file`, `:e`, the status bar) — shows that buffer as it is and tells the person, in the status line and in `*Messages*`, in the same words by the two doors: the text of the disk does not replace the kept text. The RPC answers `kept: true` and the name of the buffer shown. (Changed after round 7, in a commit of its own: the answer named the spelling of the request; F-43.) The open is the one a plain open makes, on the buffer which is there: the buffer is current, the cursor and the view are at their origin, the file is the one the editor knows for that buffer, the mode is the one of that file, the modified mark is the buffer's own, and no buffer is made. The fact is asked of the EDITOR at the time of the open and by the TEXT alone: the file is matched by what it denotes (`./`, a path through `..`, a link, a path spelled with `~` which leads to the home as the editor reads it, the case of a letter on a disk which folds it — for a file which is not there yet, through the part of its path which is, and through a link whose target is not there yet; the case of a name which is not there cannot be folded), and what a load told takes no part. (Made exact after round 10: F-53. A CYCLE of links which leads nowhere denotes ONE name by each of its doors: the least of the links of the cycle, on the real path of its folder — the same for a link which leads into the cycle.) (Made exact after round 9: F-52.) A buffer whose text is the text of its file opens as before. A file which cannot be read, and a file which is not a text, hold no text: a buffer of such a file which holds one is shown; an empty one opens as before. A file which is there and is not a regular file (a folder: the listing of dired carries its folder for its file) is not the file of a text: the buffer keeps nothing, and is told nothing. `revert-buffer` reads the disk again: a person asks for it. (Added after round 5: the door R-5 of the census was named and held by no criterion — F-23. Changed after round 6, in a commit of its own: the criterion said "a file whose buffer keeps the text saved in the workspace", and the first door read that as the buffers TOLD at a load — a buffer of the everyday case was read over (F-30), a buffer saved since stayed kept (F-31), and the buffer was found by its spelling (F-33). The words of the telling no longer say "saved in the workspace": the fact is true of a buffer of any session, saved in a workspace or not (Q-14). Made exact after round 8, in a commit of its own: a buffer made by `:e ~/a.txt` was read under a name the file does not have, and the listing of dired was told to keep a text — F-44, F-45.) | table, rows "C-16 a buffer whose file is spelled with ~" (two), "C-5, C-16 a buffer whose file is a FOLDER", "C-13, C-16 a kept open made BEFORE the first frame", "C-1, C-16 the EVERYDAY case" (by RPC, by the T-Lisp door), "C-5, C-16 a file which is not a text", "C-16 an open reads the file of ONE buffer", "C-16 a buffer which kept its text and whose text is now its file's", "C-16 the file is matched by what it DENOTES", "C-5, C-16 a file which cannot be read at the open" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census

### The paths by which a daemon reads or writes the saved workspace

Read from the code at main `1c4fd690`. One line by path: who, when, and from what text.

**Reads**

- **R-1 `list`** (`src/core/workspace.ts:409-453`, the read at 433). Reads WHOLE every file of the folder whose name ends in `.json`, keeps `metadata` only. At the start of a daemon that is not `--clean` (`src/server/server.ts:337`) and at each `workspace-list` (`src/server/rpc/handlers/workspaces.ts:59`; `tmax --workspaces`).
- **R-2 `load` → `loadFromFile`** (`workspace.ts:463-551`, the reads at 496, 500, 520). Reads the main file; the backup `~` when the main cannot be read, and again when it cannot be parsed. At the start of a daemon (not `--clean`: `server.ts:344`, `360`; `--clean`: `329`), and by `loadWorkspace` (`server.ts:375`) from `workspace-switch`, `workspace-load`, `workspace-kill` and `workspace-move-window`.
- **R-3 `dataToWorkspace`** (`workspace.ts:558-749`, the read at 595-607). Reads the FILE of every buffer that has a filename. A buffer with `modified: true` keeps its saved text and its name goes to `restoreConflicts` when the file differs (596-599). A buffer with `modified: false` gets the text of the DISK in the place of its saved text (601-602) and loses its ranges (609). **This is the line of the loss.**
- **R-4 the marker `last-workspace`** (`server.ts:553-560`). Read at the start (340) and at each `connect-frame` that names no workspace (1278).
- **R-5 the files of the buffers by other doors**: the `open` RPC and the T-Lisp command `find-file-open` read a file when a person or a call OPENS it (`src/server/rpc/handlers/editing.ts:101`, `src/tlisp/core/commands/find-file.tlisp:33`). Not a read of the workspace; listed to say that the disk text enters a buffer only there after this piece.

**Writes**

- **W-1 `writeWorkspaceData`** (`workspace.ts:295-337`): the ONE place a file of a workspace is written. The text is the JSON of the `WorkspaceData` it is given: the tmp file is written (312), the main file becomes `~` (317), the tmp file becomes the main (323). Reached by `save` and by `create` (through `saveInternal`, 289) and by `saveWithContentHash` (776).
- **W-2 `saveWorkspaceSnapshot`** (`server.ts:465-470`), always forced. From the SHUTDOWN of the daemon: `saveAllWorkspaces` (1791 → 478-483) writes every workspace of the map, each replaced before by what the editor exports (`captureActiveWorkspace`, 479 → 405-409). From `workspace-switch` (the workspace left: `workspaces.ts:88`), `workspace-save` (105) and `workspace-move-window` (281-282).
- **W-3 `saveDirtyWorkspace`** (`server.ts:485-520`). From the TIMER of the autosave, every 30 s (1069-1071 → 523-528), and from the DEBOUNCE of 5 s that follows each call which changes the editor (`scheduleDirtyWorkspaceSave`, 530-539; called at `editing.ts:137, 187, 224, 262, 282, 323`: open, eval, insert, keypress, kill-buffer). A daemon which has not written yet has no last hash: its first passage writes (490, 497-500). Before the write it CLEARS the flags `modified` of the buffers (496 → 411-420).
- **W-4 `create`** (`workspace.ts:193-284`): a NEW file, under a name that has none (it refuses a name that exists). From `workspace-new` (`workspaces.ts:76`) and from the start when there is no workspace (353) or under `--clean` (325).
- **W-4, the fourth caller (round 5):** `loadWorkspace` (`src/server/server.ts`, `loadWorkspace`) when the load of a name fails — from `workspace-switch`, `workspace-load`, `workspace-kill` and the move of a window to an unknown target. Since round 4 it makes a workspace only after a frame came; before, it answered an error which names the workspace. The census above was read at main `1c4fd690` and did not name it.
- **W-5 `delete`** (`workspace.ts:886-918`): the main file and `~`, by `workspace-kill` (`workspaces.ts:126`).
- **W-6 `rename`** (`workspace.ts:925-985`): the main file and `~`, by `workspace-rename` (`workspaces.ts:143`).
- **W-7 the marker `last-workspace`** (`server.ts:542-550`): by `workspace-switch` (`workspaces.ts:92`) and by a `connect-frame` that names a workspace (`server.ts:1295`).
- **W-8 `messages.log`** (`src/editor/log-persist.ts`, the path at 25-29): every message of the editor of the daemon, line by line, among them `client-connected` and `client-disconnected`.

**The other facts of the census**

| Class | Count | Where the list comes from |
|---|---|---|
| The reads of a file of the folder in `src/core/workspace.ts` | 4 | `rg -n "readFile\(" src/core/workspace.ts`: 433, 496, 500, 520 |
| The reads of the file of a buffer | 1 | the same search: 595 |
| The calls which write, rename or remove a file of the folder | 7 | `rg -n "writeFile\(\|fs\.rename\(\|fs\.unlink\(" src/core/workspace.ts`: 312, 317, 323, 901, 908, 961, 968 |
| The doors of the server which write | 2 | `saveWorkspaceSnapshot` (`server.ts:465`), `saveDirtyWorkspace` (`server.ts:485`) |
| The callers which ask the debounce after a change | 6 | `rg -n "scheduleDirtyWorkspaceSave\(" src`: `editing.ts:137, 187, 224, 262, 282, 323` |
| The places which know the name of the backup | 4 | `getBackupPath`: the write (304), the load (470), the delete (897), the rename (956) |
| The places which make a frame | 1 | `createFrameForWorkspace` (`server.ts:274`), from `connect-frame` (1296) and from the public `createFrame` (267-268) |
| The files of the folder of the configuration written by a daemon | 3 kinds | a file of a workspace and its versions (W-1, W-4, W-5, W-6), the marker (W-7), the log (W-8) |
| The settings which name a place for a daemon | 5 | the type `Setting` of `src/cli/daemon-call-guard.ts:163`: `TMAX_SOCKET`, `HOME`, `TMPDIR`, `TMAX_WORKSPACE_DIR`, `TMAX_LOG_PATH` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marked a point whose answer changes the code or the
text: it was put to the user before round 1. The eight which ask are decided: the code stands as
built on the option the user chose; each keeps its line here, which sends the reader to "Decisions of
the user".
Q-12, Q-13 and Q-14, found in rounds 5, 4 and 6, ask and are OPEN: the code stands on their recommended
options, and an answer which differs is a change the lead brings. The three which ask nothing
stand as built on what they recommend.

- **Q-1 (asks)** How many previous versions of a workspace are kept beside the copy `~`. (a) five
  numbered versions (`<name>.json.1` to `<name>.json.5`): six previous versions in all; (b) two;
  (c) ten. Recommended: (a). State: DECIDED 2026-12-17: "All first options".
- **Q-2 (asks)** What a person is told when the text of a buffer is not the text of its file after
  a load. (a) one line by buffer in `*Messages*` at warn, and the status line of the first frame
  of the daemon carries one sentence which names the buffers; the buffer is not marked modified;
  (b) the lines in `*Messages*` alone; (c) (a) and the buffer is marked modified. Recommended: (a). State: DECIDED 2026-12-17: "All first options".
- **Q-3 (asks)** What "a daemon which shows the workspace to a person" is. From the code:
  `tmax file.txt` with a daemon running attaches the TUI, which makes a frame (`connect-frame`,
  `src/editor/remote-editor.ts:68`); with no daemon it is the embedded editor, which brings no
  workspace back (`src/main.ts:203-208`). (a) a daemon shows the workspace from its FIRST FRAME,
  whoever sits behind it; (b) only a frame which declares `clientKind: "human"` (the TUI of today
  declares nothing: it would have to). Recommended: (a). State: DECIDED 2026-12-17: "All first options".
- **Q-4 (asks)** The marker `last-workspace` (which workspace the next bare `tmax` opens, W-7).
  (a) a daemon without a frame does not write it: the same rule; (b) left as it is. Recommended: (a). State: DECIDED 2026-12-17: "All first options".
- **Q-5 (asks)** `messages.log` (W-8). A daemon without a frame appends its lines to the log of
  the home (13 lines after four calls: M1). (a) left: a line of a log is not data of the user, and
  the log is how a daemon is seen; (b) a daemon without a frame writes no line (its log stays in
  memory until a frame comes). Recommended: (a). State: DECIDED 2026-12-17: "All first options".
- **Q-6 (asks)** A workspace registered without being applied (`--clean`, `server.ts:318-335`; the
  embedded editor). At its exit the daemon writes its own editor over the saved workspace: every
  buffer of the saved one is gone (M3). (a) such a workspace is written by no door until it is
  applied to the editor; (b) left as it is. Recommended: (a). State: DECIDED 2026-12-17: "All first options".
- **Q-7 (asks)** A workspace saved before this piece has no date for its files. When the saved text
  of a buffer is not the text of its file (one buffer of the account today: M4): (a) the saved text
  is kept and the person is told, once by buffer at the first load; after the first save the dates
  are there; (b) for a buffer marked unmodified the text of the disk is taken, as before.
  Recommended: (a). State: DECIDED 2026-12-17: "Keep saved text".
- **Q-8 (asks)** `workspace-save` asked in words on a daemon without a frame. (a) not written, and
  the answer says so (`success: false`, with the reason): ONE rule, no door before the first frame;
  (b) written: the call asked for it. Recommended: (a). State: DECIDED 2026-12-17: "All first options".
- **Q-9** `workspace-new`, `workspace-rename` and `workspace-kill` by a call on a daemon without a
  frame: a request in words which names a workspace, and `workspace-new` never replaces a file.
  Recommended: leave. State: open.
- **Q-10** A file which cannot be read at the load (gone, a folder, no right): the saved text is
  kept and nothing is said, as today (`workspace.ts:604-606`). Recommended: leave. State: open.
- **Q-11** The autosave of the workspace clears the flag `modified` of a buffer before it writes
  (`server.ts:496`), so a file of the workspace says `modified: false` beside a text which is not
  in its file (M2). After this piece the load reads that flag for nothing. Whether the editor
  should show such a buffer as modified: under "Out of this piece". Recommended: leave. State: open.
- **Q-12 (asks)** A buffer whose saved text was never the text of its file (the one buffer of the account: M4) gets no date at any save, and is told at EVERY load — a line in `*Messages*` and the sentence of the first frame, at each start. Q-7 said "told once; after the first save the dates are there": for these buffers the dates never come. (a) keep the telling at each load, and the words of Q-7 (a) read "told by buffer at each load, until a save whose text is the text of the file": the line is true, and it is the only telling which protects that text; (b) write a date beside a text which is not its file's, so that the buffer is told once: that date answers "did not change" for a file which changed after the text was saved. Recommended: (a). State: open (the code stands on (a)). Found in round 5 (F-28).
- **Q-13 (asks)** `workspace-kill` of a name with no file, on a daemon without a frame: (a) answers an error and makes nothing (before this piece: a file was written and removed, and `success: true` was answered) — the one rule of C-9, "no file without a frame"; (b) answers `success: true` as before, writing and removing a file. Recommended: (a). State: open (the code stands on (a)). Found in round 4 (F-21) and named by its coach.
- **Q-14 (asks)** An open of a file whose buffer holds a text which is not in its file, in a session
  which saves no workspace (the embedded editor; a daemon started with `--clean` whose workspace was
  never applied): the fact of C-16 is asked of the editor there too, since the fix of round 6 (it was
  asked of the buffers told at a load, which such a session has none of). (a) the same rule as C-16: the
  buffer is shown and the person is told, in the same words — which are true in every session, since
  they do not say that the text is saved in a workspace; the disk comes back by `revert-buffer` alone;
  (b) as before the piece: the open reads the disk into the buffer and the text which was never saved
  is lost. Recommended: (a). State: open (the code stands on (a)). Found in round 6 (the fix of F-30).


## Out of this piece

- The autosave of the workspace clears the flags `modified` of the buffers (`src/server/server.ts:496`
  and `411-420`) while their files are not saved: in the editor of the user a buffer typed into and
  left five seconds shows as unmodified, and its saved text was replaced by the text of the disk at
  the next start (M2). The second half is closed by this piece; the first is a behaviour to decide.
- The buffer `*daemon*` (the events of connection, SPEC-047) is saved in the workspace with the
  others (`src/core/workspace.ts:789-815` takes every buffer; the hash at 339-390 counts it): each
  connection of a client changes the hash, so the next passage of the timer writes the workspace
  for a line of a log (M2: the buffer is in the file written by the debounce). `*Messages*` is left
  out (`workspace.ts:644-646`); `*daemon*` is not.
- The old line of a conflict names a prompt and three choices which do not exist
  (`src/core/workspace.ts:739-743`): replaced by the line of C-2 in this piece; nothing to file.
- The lesson 13 of `docs/learnings.md` (RFC-057) says the mechanism was "inferred from the times
  and the sizes, not read in the code". It is read now: R-3 and W-3 above.
- `create('default')` at a start which finds no workspace (`src/server/server.ts`, `initializeWorkspaces`) writes a new file with no frame: a new file, not a saved workspace, and it is on main. Named in rounds 3 and 4, "seen and not counted".
- A frame attached to the socket of the embedded editor meets the sentence of `--clean` in the place of the sentence of the embedded editor (`src/server/server.ts`, `createFrameForWorkspace`): the embedded editor has no frame by design. Named in round 4, "seen and not counted".
- The errors of the handlers of the workspaces which say "daemon" or "frame" to a person at the terminal of the embedded editor, other than the one of the guard (`src/server/rpc/handlers/workspaces.ts`): not searched. Named by the coach of round 5.
- `revert-buffer` (`src/tlisp/core/commands/buffers.tlisp:123-130`) on a buffer which is NOT named by the
  path of its file (renamed; a buffer of a workspace saved under another name): `find-file-open` with
  force opens the disk under a NEW buffer named by the path, beside the first — two buffers for one file
  afterwards, and the first still keeps a text which is not in its file (an open of the file shows it).
  Older than this piece; the prompt of round 6 put it to its grader, which did not count it. Measured
  in the fix of round 6 (the row of `:w` and of revert seeds its buffers named by their path).
- `workspace-move-window` asked on a daemon WITHOUT a frame (`src/server/rpc/handlers/workspaces.ts`): CLOSED IN THE PIECE on 2026-12-19 —
  it answers `success: false` with the reason and moves nothing (C-9), by the decision of the lead written in the order at 23:55. Before:
  `success: true`, the buffer moved in the editor and in the map, no file written, and the switch re-read the target without the buffer; the
  two rows U-4 of #452 (`test/unit/undo-per-buffer-452.test.ts`) were red on the branch since the commit of round 2. They now connect a
  frame before each move (the lead, 00:12: the precedent of round 6). The line stays here as the history of the point.
- The forced write of the timer (`src/server/server.ts`, `saveDirtyWorkspace`): `lastSavedAt` is moved at EVERY
  passage which ends well, at one which writes nothing too. So the time since "the last save" is always
  shorter than the forced interval while the timer is faster than it (30 s against 120 s by default), and
  the forced write never comes on an idle daemon. The finding F-39 of round 7 was read there, not run.
  The versions are safe from it all the same since round 7 (a write which changes no text moves none).
  Whether the forced write should come: for the lead.
- Two rows of other pieces, red on this branch and not of it (seen in the runs of round 7):
  `test/unit/buffer-default-directory.test.ts`, "the daily note from a buffer in another folder", asks for
  the file of the date of `toISOString()` (the clock of UTC) while `markdown-daily-note` names it by
  `date +%Y-%m-%d` of the shell (the local clock): red every day between midnight and eight here.
  `test/integration/emacs-aliases.test.ts`, "save-file persists the buffer", inserts into the splash
  buffer of a fresh daemon and answered "Buffer is read-only" three times under load; green alone. For the lead.
- To open a FOLDER by the RPC `open` or by `find-file-open` (`:e <dir>`) makes an empty buffer named by the
  folder and says `Opened` (the T-Lisp door says `New file`), as before this piece: since round 8 that buffer
  is not told to keep a text. The listing of dired is opened by `:dired` alone. For the lead.
- The buffers `*src-edit*.<ext>` (`src/tlisp/core/commands/markdown/src-blocks.tlisp`) carry a NAME given to
  the highlighter for their file, not the file of their text: they are not file buffers. For the lead.
- To open a PIPE by the RPC `open` or by `find-file-open` reads it, as before this piece: the call waits for a
  writer. The dates do not read it since round 9. For the lead.


## Where the rest is

- The record of the run: `RECORD-504-workspace-not-written-back.md`.
- The order of the tab: `BUG504-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/504/` (not committed).
