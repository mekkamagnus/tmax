# SPEC-496 — A saved workspace keeps the major mode of its buffers (<issue #496>)

Status: **landed on 2026-12-20, grade 9 at round 1** (glm-5.4[1m]). The eight LOW findings of round 1 were
fixed after the 9 and are not graded again. Branch `issue-496`, rebased on main `c3194092` (planned on
`1ddbdbde`); the history, the evidence and the commits renamed by the rebase are in the record

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-496-workspace-keeps-major-mode.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or "Where
the rest is" changes, or its Status. Rule: `rules/specs.md`.

Planned 2026-12-20 on the branch `issue-496`, from `main` `1ddbdbde`, before any change of the
source. Every fact below was read or measured on `1ddbdbde`, and where it was measured is in the
record, under "Measured before round 1".

## Goal

When the piece is landed, the major mode of every buffer is kept by a saved workspace and comes
back with the buffer, by whichever road the workspace is brought back into an editor: a new daemon
that reads its file, or a daemon that holds it in its memory. After the workspace is brought back,
by the same editor or by a new one, the buffer `*tlisp-repl*` is in `tlisp-repl-mode` with no key
pressed and without `tlisp-repl` run again: its mode line says so, and its keys act as before the
save. A buffer whose major mode is not the mode of its file keeps it the same way — one set by
hand, a page, a listing — and a file buffer finds again the mode which was saved for it. The text
that was saved is kept as #504 made it, and nothing else of what a workspace carries changes.

## Decisions of the user

- 2026-12-17: "Recommended options at once" (a dialog `/ask-user-question` of the lead, about
  13:12): a question for the user no longer stops a piece. The questions are posted with their
  recommended options and the piece goes on at once on them; an answer which differs is a change
  the lead brings.

## The design

The way, on the recommended options of Open (Q-1 to Q-6), supported by the measure and by the
census below: **the name of the major mode travels with the buffer, by the road the minor modes
already take**.

1. **The states of the modes are the first source of the major mode of a buffer in a workspace; its
   metadata is the second.** The two functions that write the data of a saved workspace take it
   there, beside the minor modes and the lighters they already take there: `workspaceToData`
   (`src/server/serialize.ts`) and `workspaceToData` of the manager (`src/core/workspace.ts`), by
   one helper, `majorModeToData` (`src/core/contracts/workspace.ts`). Before this piece both read
   it in the metadata of the buffer alone (`meta?.majorMode`), and the export of the editor never
   writes it there: it writes it in the states alone (`src/editor/runtime/workspace-runtime.ts`,
   `serializeWorkspace`). So the file had no mode for any buffer which came out of an editor. The
   metadata stays a source, as before: the readers fill it as well as the states, and a row of
   #504 pins that a mode set in the metadata alone is written
   (`test/unit/workspace-keep-saved-text-504.test.ts`, the row of C-11 which changes "a mode
   alone"). When the two name different modes other than `fundamental`, the states win; a state
   which says `fundamental` is silence (point 2), and then the mode of the metadata is written
   (round 1, F-2).
2. **`fundamental` is not written.** An entry without `majorMode` means the fundamental mode: the
   meaning it has today. So a workspace saved before this piece and one saved after read the same
   for a buffer which was in the fundamental mode, and the file of a workspace whose buffers are
   all in that mode does not change by one byte. The content hash of the manager already counts
   the field: a change of a major mode alone is a change of the workspace.
3. **The reconcile gives each state the key under which the editor reads it.** The editor keeps the
   states of the modes under `filename ?? name` (`getCurrentBufferKey`,
   `getModeStateForBufferName`, `src/editor/editor.ts`); a workspace keeps them under the name of
   the buffer. `reconcileWorkspace` (`src/editor/runtime/workspace-runtime.ts`) writes them back
   under the name today: so the mode of a buffer which has a file — the listing of dired, whose
   file is its folder; any file buffer named by a name other than its path — came back under a key
   nobody reads, on every road. It writes under `filename ?? name` now. Two buffers of one file
   share one state in the editor; the first entry of the workspace gives the mode of that file.
   The minor modes of a buffer travel in the same state: for a buffer with a file whose name is
   not its path they were lost with the major mode before, under the key nobody read; they come
   back now by the same rule (round 1, F-6).
4. **The mode which came back is kept for the buffer shown.** `applyWorkspace` detects again the
   mode of the FILE of the buffer it shows (`I4`, `src/editor/editor.ts`). It runs now only when
   the mode which came back for that buffer is the fundamental mode — which is the absence of a
   mode, as in an entry of a workspace saved before this piece. So a mode set by hand on a file
   buffer, and the `dired` of a listing, are not replaced by the mode of the file; and a file
   buffer saved in the fundamental mode still gets the mode of its file where that detection can
   act (below, the first line of "Out of this piece"). (Q-6.)
5. **What comes back with the name of a mode:** the mode line, `major-mode-get`,
   `buffer-list-details`, and every key bound to that major mode (103 `key-bind` in 9 files, the
   census, class 3). **What does not run again:** the hook of activation of the mode, the language
   of the syntax it sets, its rules of indentation, and a keymap bound to the buffer by its name
   (class 4). They are set when `major-mode-set` runs, and no `major-mode-set` runs at a load.
6. **Nothing else changes.** The readers of the data (`dataToWorkspace` in the two files) already
   give the mode to the metadata and to the states; the hash already counts it; `cloneWorkspace`
   and the move of a window already carry the states; the syncs between a frame and the editor
   write into the state of the current buffer as before. The fixed lines, the ranges, the minor
   modes and the text of a buffer travel as they did (#393, #495, #504).

**Limits, written so that a change is seen.**

- A buffer-local keymap (class 4) is state of T-Lisp under the name of the buffer: a new daemon
  has none. So after a NEW daemon the listing of dired is in the mode `dired` on its mode line,
  and `j`, `k`, `d`, `x` and `Enter` are the keys of vim in it until `SPC d d` renders the listing
  again. Today that buffer comes back in the fundamental mode with the same keys. (Q-5.)
- A mode whose name this editor does not know is kept and named on the mode line, and binds no
  key. (Q-3.)
- A file buffer saved in the fundamental mode comes back in it: the mode of its file comes back
  when the file is opened again by its name, as today. (Q-4.)

## Criteria

The rows are in `test/unit/workspace-major-mode-496.test.ts` (the table: the data, the manager,
the editor, in a process) and in `test/unit/workspace-major-mode-live-496.test.ts` (the live file:
the real entry `bin/tmax`, a real daemon, and by each row its own real private socket, temp folder
and home; a frame through the socket, and the client of the terminal in a pseudo-terminal) unless
another file is named.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The data: `workspaceToData` of `src/server/serialize.ts` and that of the manager write `majorMode` from the states of the modes of the buffer first, and from its metadata when the states name no mode (as before this piece); they write no field when both are silent or say `fundamental`; they write the mode of the states although the metadata says another mode. `dataToWorkspace` (the two) give the mode to the metadata AND to the states of the workspace. Data saved before this piece (no field) gives no mode. The data goes through JSON and back unchanged. | table, rows "C-1" |
| C-2 | The disk: the manager saves the mode with the workspace and loads it again. Its content hash changes when ONLY the major mode of a buffer changed, and is the same when nothing changed: a save asked twice with the hash of the first writes once. | table, rows "C-2" |
| C-3 | The editor: `exportWorkspace` writes the mode of every buffer into the states of the workspace, read under the key of the editor (`filename ?? name`); `applyWorkspace` gives every buffer its mode again under that key — a buffer without a file, and one WITH a file whose name is not its path. Two buffers of one file: the first entry of the workspace gives the mode of that file. Taken out of the editor again, the data still holds the mode of a file buffer. A buffer moved to another workspace by `workspace-move-window` has its mode there, in the memory of the daemon and in the file of that workspace. | table, rows "C-3"; live, row "C-3 the move of a window" |
| C-4 | The buffer shown: `applyWorkspace` keeps the mode which came back for the buffer it shows when that buffer has a file; when the mode which came back for it is the fundamental mode, or none (a workspace saved before this piece), the mode of its file is detected as before. | table, rows "C-4"; live, rows "C-8 road A" (the buffer shown) and "C-10" |
| C-5 | THE REPL BY A NEW DAEMON (road A), through the socket with a frame: the REPL in `tlisp-repl-mode` is saved; the daemon stops; a new daemon brings the workspace back. With NO key pressed: the state of a frame says `tlisp-repl-mode`, and so does `major-mode-get` in the buffer. `A` pressed in it puts the editor in the insert mode with the cursor at the end of the prompt, exactly as before the save. No range and no fixed line changes. | live, rows "C-5 road A" |
| C-6 | THE REPL BY THE SAME DAEMON (road B), through the socket with a frame: another workspace, then back. The same three facts, with no key of the mode pressed: by a new frame, and by the frame which stayed connected across the switch. | live, rows "C-6 road B" |
| C-7 | THE REAL CLIENT: the client of the terminal in a pseudo-terminal, road A and road B. The REPL reached by a switch to its name only: its mode line carries `tlisp-repl`; `A` typed in the terminal gives `--INSERT--` and the cursor at the end of the prompt, as before the save. | live, rows "C-7" |
| C-8 | Other buffers, road A and road B, read by `buffer-list-details` right after the workspace is brought back: a buffer without a file set by hand (`*draft-496*` in `markdown`), a file buffer in the mode of its file (`markdown`), one set by hand on a file buffer (`lisp` on a file whose mode would be `text`), the listing of dired (`dired`). Each keeps its major mode. A key bound to the major mode acts: `] h` in the buffer in `markdown` goes to the next heading. On road A the keys of the listing of dired are NOT claimed (the limit of the design). | live, rows "C-8" |
| C-9 | A mode whose name this editor does not know (a workspace saved by an editor which has it) is kept: the mode line and `major-mode-get` say its name, nothing is thrown, no key of another mode acts in its place, and the name is in the data again at the next export. | table, rows "C-9" |
| C-10 | A workspace saved BEFORE this piece (no `majorMode` in any entry) comes back as it does today. At the START of a daemon every buffer is in the fundamental mode, the buffer shown with its file included: a daemon applies the workspace before its modes are registered, so the detection of the file finds nothing there. Its REPL is in the fundamental mode until `tlisp-repl` is run again. Brought back into a daemon whose modes are registered (away and back), the file buffer shown gets the mode of its file, and a file buffer which is not shown does not. | live, row "C-10"; table, rows "C-4, C-10" |
| C-11 | The guard: the change alters no text and no other field. A buffer made again by `applyWorkspace` has the text, the fixed lines, the ranges, the major mode and the minor modes it was saved with (a buffer with a file whose name is not its path); the entry of a buffer in `fundamental` is byte for byte the entry of today (no `majorMode`); the rows of #393, #495 and #504 pass unchanged. | table, rows "C-11" and "C-3" (the buffer made again); `fixed-lines-393`, `tlisp-repl-393`, `ranges-travel-495`, `workspace-keep-saved-text-504`, `workspace-not-written-back-504` |
| C-12 | The manual says only what is true, read by sentences: `docs/tmax/tlisp.texinfo`, the section "The REPL of the Editor", says that a buffer brought back by a workspace is in its major mode again and that its keys are bound; that a workspace from before the mode was kept brings its REPL back in the fundamental mode once, until `tlisp-repl` is run again; that the hook of a mode does not run again when a workspace brings the mode back; and the entry `major-mode-set` says that the hook runs when a mode is set, and not when a workspace brings the mode back (the hook runs by `major-mode-auto-detect` as well: round 1, F-7). Its `.info` is built again in the same commit. | a row reads the section and the `.info` |
| C-13 | The tests of the piece are seen RED on the code they replace: each file run alone on the commit before the change, its failures recorded by name. `(record)` | `GRADE/496/red-*.log` (record) |
| C-14 | The chain of the end: the three typechecks exit 0; the full unit suite has the failures of `main` by name and no other; the sweep has its known failures and no other; the mutations of the piece are killed. `(record)` | the record file, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

Each member was read in the code on `1ddbdbde`. The command that lists a class is with it. One
line by place: what is kept for a buffer, what is not.

**Written.**

- **W-1 `serializeWorkspace`** (`src/editor/runtime/workspace-runtime.ts:107`), the export of the editor: the major mode IS written, into the states alone (`:137-143`: `majorMode: modeState?.majorMode`, `minorModes`, `lighters`), the state read under the key of the editor (`:127`: `meta?.filename ?? name`); the metadata (`:130-136`) holds the name, the file, the modified flag and the cursor, and no mode.
- **W-2 `workspaceToData`** (`src/server/serialize.ts:538`), a serializer: `majorMode: meta?.majorMode` (`:556`) — the metadata, which W-1 never fills; `minorModes` and `lighters` are taken from the state (`:559-560`). No caller in `src`; its rows are in the tests.
- **W-3 `workspaceToData` of the manager** (`src/core/workspace.ts:1014`), the one door through which a file is written (`saveInternal` `:427`, `saveWithContentHash` `:939`): `majorMode: meta?.majorMode` (`:1038`); `minorModes` and `lighters` from the state (`:1041-1042`). **The line of the loss on road A.**
- **W-4 `workspaceDataContentHash`** (`src/core/workspace.ts:498`): counts `majorMode` (`:509`) with the minor modes, the lighters, the fixed lines and the ranges.
- **W-5 the move of a window** (`src/server/rpc/handlers/workspaces.ts:243`, `:247`): the metadata gets `majorMode: sourceMeta?.majorMode` (none, by W-1), the state is copied under the name of the buffer.

**Read.**

- **R-1 `dataToWorkspace` of the manager** (`src/core/workspace.ts:742`): the metadata AND the states get `majorMode: bufferData.majorMode` (`:794`, `:799`), under the name of the buffer. An entry without the field gives no mode.
- **R-2 `dataToWorkspace`** (`src/server/serialize.ts:630`): the same two lines (`:643`, `:648`).
- **R-3 `deserializeBufferList`** (`src/server/serialize.ts:744`): the buffers alone; no mode, no cursor.
- **R-4 `cloneWorkspace`** (`src/server/server.ts:928`): the states are copied under the name, the mode with them (`:945-949`).
- **R-5 `reconcileWorkspace`** (`src/editor/runtime/workspace-runtime.ts:63`): the states are written under the NAME (`:87-97`, `majorMode: modeState.majorMode ?? "fundamental"`); the editor reads them under `filename ?? name` (`getCurrentBufferKey` `src/editor/editor.ts:3460`, `getModeStateForBufferName` `:3919`). **The line of the loss of a file buffer, on every road.**
- **R-6 `applyWorkspace`** (`src/editor/editor.ts:2993`): installs the maps (`:3017-3021`) and detects the mode of the FILE of the buffer shown (`:3089-3092`), over what came back.
- **R-7 the doors by which a workspace is brought into an editor:** the start of a daemon (`initializeWorkspaces`, `src/server/server.ts:503`: the file), `activateWorkspace` (`:717`: the memory of the daemon when it opened that workspace, the file otherwise — `loadWorkspace` `:562`), asked by `workspace-switch` (`workspaces.ts:84`), by a frame which names another workspace (`server.ts:1832`), by the move of a window (`workspaces.ts:176`). `workspace-load` (`workspaces.ts:169`) applies nothing to the editor.
- **R-8 `syncFrameToEditor`** (`src/server/server.ts:1151`): before each key of a frame, `setEditorState` (`src/editor/editor.ts:3801`) writes the major mode the frame holds into the state of the current buffer (`:3857-3862`); `syncEditorToFrame` (`:1194`) reads it back after the key.
- **R-9 the readers of the mode of a buffer:** `getCurrentMajorMode` (`src/editor/editor.ts:3506`), the mode line (`getEditorState` `:3715`, `:3747`), `buffer-list-details` (`:4071`, `:4093`), and the dispatch of a key (`resolveMapping`, `majorModeBinding`, `src/editor/key-resolution.ts:14`, `:67`).

| Class | Count | Where the list comes from |
|---|---|---|
| 1. Functions that write the data of a workspace | 2 | `rg -n "workspaceToData" src`: `src/server/serialize.ts:538`, `src/core/workspace.ts:1014` |
| 2. Functions that read it back into a workspace | 3 | `rg -n "dataToWorkspace\|deserializeBufferList" src`: `serialize.ts:630`, `:744`, `workspace.ts:742` |
| 3. Keys bound to a major mode: they act by the name of the mode | 103 `key-bind`, 9 files | `rg -n '\(key-bind "[^"]+" "[^"]*" "[a-z]+" "[a-z-]+"\)' src/tlisp`: markdown-mode 55, describe 25 (`help`, `help-source`, `helpgrep`, `info`), tlisp-repl 8, man 6, adw 5, typescript, python, lisp, go 1 each |
| 4. Keymaps bound to a buffer by its name: state of T-Lisp, which no workspace carries | 20 calls in 16 files | `rg -n "buffer-set-keymap" src/tlisp`: dired (2), grep, capture, debugger, the blocks of markdown, fikra (7), stagehand (7) |
| 5. What `major-mode-set` does beside writing the name | 3 | `src/editor/api/major-mode-ops.ts:252-275`: the language of the syntax (`:256`; one for the whole editor, `syntax-ops.ts:80`), the rules of indentation by the OBJECT of the buffer (`:267`), the hook of activation (`:275`) |
| 6. Tests that read the mode of a saved buffer | 5 files | `rg -n "majorMode" test`: `workspace-serialization` (data built by hand), `editor-runtime-delegation` (the export keeps the mode in the states; the reconcile of a buffer without a file), `tlisp-repl-393`, `fixed-lines-393`, `ranges-travel-495` (workspaces built by hand). None pins the absence of the field in a file |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. The six which ask are OPEN and the code stands on their recommended options: posted to the
lead as `REPL496: QUESTIONS FOR THE USER 496` on 2026-12-20, by the rule of the user of
2026-12-17; an answer which differs is a change the lead brings here.

- **Q-1 (asks)** Does the mode travel for every buffer or for the REPL alone? (a) For every
  buffer: the two writers of the data take the mode where they take the minor modes (W-2, W-3);
  every buffer whose major mode is not the mode of its file keeps it — a page, a listing, a
  buffer set by hand — and a file buffer finds again the mode saved for it. (b) The REPL alone: a
  rule by the name of one buffer in two writers. Recommended: (a). State: open (the code stands on
  (a)).
- **Q-2 (asks)** Is the fundamental mode written? (a) No: an entry without the field means the
  fundamental mode, as it does today; a workspace saved before this piece and one saved after read
  the same for such a buffer, and the file of a workspace of fundamental buffers is byte for byte
  what it is today. (b) Written for every buffer. Recommended: (a). State: open (the code stands on
  (a)).
- **Q-3 (asks)** A buffer whose saved mode this editor does not know (a workspace saved by an
  editor which has it, or by a file written by hand). (a) The name is kept: the mode line says it,
  no key is bound in its place, and the next save writes it again — an editor which knows the name
  gives the buffer its keys. The reader asks no registry today. (b) The buffer is put in the
  fundamental mode at the load, and the name is lost at the next save. Recommended: (a), as Q-2 of
  #495 decided for a range whose face this editor does not know. State: open (the code stands on
  (a)).
- **Q-4 (asks)** A FILE buffer saved in the fundamental mode: today every file buffer comes back
  in that mode until its file is opened again, and a save after this piece would keep it so.
  (a) It comes back as it was saved, at the start of a daemon; the mode of its file comes back when
  the file is opened again by its name, and for the buffer shown where a daemon which has its
  modes brings a workspace back (as today). (b) At every load, every file buffer in the fundamental
  mode gets the mode of its file: the detection acts on the current buffer alone today, so it is a
  change of its own.
  Recommended: (a) in this piece; (b) is proposed to the lead as an issue. State: open (the code
  stands on (a)).
- **Q-5 (asks)** The keys of a mode which live in a keymap bound to the buffer by its name (class
  4: dired, grep, capture, the backtrace, the pages of fikra and stagehand). A new daemon has none.
  (a) This piece carries the name of the mode: after a new daemon the listing of dired says
  `dired` on its mode line, and its keys are those of vim until `SPC d d` renders it again (today
  it says `fundamental`, with the same keys). (b) Each mode which has such a keymap hangs its
  making on its hook of activation, and a load asks T-Lisp to activate the mode of each buffer
  again: a change in T-Lisp and in the load, of its own. Recommended: (a) here, and (b) proposed
  to the lead as an issue. State: open (the code stands on (a)).
- **Q-6 (asks)** The buffer shown has a file and a mode was saved for it: (a) the saved mode wins;
  the mode of the file is detected only when no mode was saved (a mode set by hand on a file buffer
  is kept, and the `dired` of a listing is not replaced); (b) the file decides at every load.
  Recommended: (a). State: open (the code stands on (a)).
- **Q-7** The activation of a mode does not run again when its name comes back (the hook, the
  language of the syntax, the rules of indentation). Recommended: leave: a hook is written for the
  buffer where the mode is set, and a load does not visit each buffer. State: open.

## Out of this piece

For the lead, with the place. One line by point.

- **At the start of a daemon the saved workspace is applied BEFORE the core bindings are loaded**
  (`startEditor`, `src/server/server.ts:1582-1591`: `initializeWorkspaces`, then
  `ensureCoreBindingsLoadedPublic`). The detection of the mode of the file of the buffer shown
  (`src/editor/editor.ts`, `I4` in `applyWorkspace`) finds no registered mode there. So before this
  piece every file buffer came back in the fundamental mode at a start, the buffer shown included
  (the record, M12). After it, a file buffer has the mode which was saved for it.
- **A file buffer saved in the fundamental mode** gets the mode of its file only where that
  detection can act: never at the start of a daemon (the line above), only for the buffer shown
  when a daemon which has its modes brings a workspace back. Q-4 (b).

- **The rules of indentation of a mode are kept by the object of the buffer**
  (`indentRulesByBuffer`, `src/editor/api/major-mode-ops.ts:267`), and a workspace brought back
  makes every buffer another object (`TextBufferImpl.again`, `src/editor/runtime/workspace-runtime.ts:70`):
  the rules are lost at every bring-back until the mode is set again. Older than this piece, with
  one case which this piece changes (round 1, F-1): before it, the detection of the mode of the file
  of the buffer shown ran again at every bring-back in a daemon which has its modes, and set that
  mode again with its hook, its language of the syntax and its rules of indentation, when the mode
  of the file was the one the buffer had. Since this piece that detection runs only when no other
  mode came back for that buffer: a buffer whose saved mode came back keeps the name of its mode
  and is not activated again (Q-7). For the lead: Q-7 carries this consequence.
- **The language of the syntax is one for the whole editor** (`s.activeLanguage`,
  `src/editor/api/syntax-ops.ts:80`): the last mode activated decides it for every buffer.
- **A switch to the name of a file buffer detects nothing** (`src/editor/editor.ts`: the buffer
  shown alone, at an `applyWorkspace`): a file buffer which came back in the fundamental mode stays
  in it until its file is opened again by its name. Q-4 (b).
- **The reference has no entry for the functions of a workspace:** `workspace-list`, `-new`,
  `-switch`, `-save`, `-load`, `-kill`, `-rename`, `-move-window` (`rg -n "@deffn Function workspace-"
  docs/tmax/tlisp.texinfo`: none).
- **A read which writes:** `buffer-list-details` gives a state of modes (the fundamental mode) to a
  buffer which has none (`getOrCreateModeState`, `src/editor/editor.ts:3919-3921`). With the keys
  crossed as they are today, the export which follows wrote the fundamental mode over a mode which
  the workspace still held (the record, M9, step 5).
- **`workspace-load`** (`src/server/rpc/handlers/workspaces.ts:169-173`) applies nothing to the
  editor, and reads the file only for a workspace this daemon never opened.
- **A shell has no buffer:** `shell-start` puts the EDITOR in the mode `terminal`
  (`src/tlisp/core/commands/shell.tlisp:15-21`); nothing of a shell is in a workspace.
- **A buffer of comint has no major mode of its own:** `comint-run` makes the buffer by
  `createBuffer` (`src/editor/api/comint-ops.ts:219`); its commands are bound in the normal mode
  for every buffer (`src/tlisp/core/bindings/normal.tlisp:109`). And `comint-list` still names
  `*node-repl*` after `comint-kill` (measured, M2; whether that is wanted was not read).
- **Two holders of one fact:** the model has a field `currentMajorMode` (`src/editor/functional/model.ts:98`,
  written by the message `SetCurrentMajorMode`, `src/editor/functional/update.ts:47`) which
  `getEditorState` replaces by the state of the modes (`src/editor/editor.ts:3747`).

## Where the rest is

- The record of the run: `RECORD-496-workspace-keeps-major-mode.md`.
- The order of the tab: `REPL496-ORDER.md` (not committed).
- The evidence (the measure, the logs, the verdicts, the coaches): `GRADE/496/` (not committed).
