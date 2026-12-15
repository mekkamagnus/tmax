# SPEC-495 — The ranges of a buffer go with its text when the buffer is made again (<issue #495>)

Status: in grading, branch `issue-495`

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-495-ranges-travel.md` beside this file. This file changes only when the goal, a
criterion, a decision or a point under Open changes. Rule: `rules/specs.md`.

Planned 2026-12-15 on the branch `issue-495`, from `main` `3641eae9`, before any change of the
source. Every fact below was read on `3641eae9`, and where it was measured is in the record.

## Goal

After a saved workspace is brought back into tmax, the buffer `*tlisp-repl*` has its colours before
any key is pressed, whichever way it is reached: by the first screen of a client, or by a switch to
its name only. The colours of a buffer are its ranges: the faces and the lines declared in a
language (SPEC-423). Today a range is lost wherever the editor makes the buffer again from its text.
The ranges go with the text as the fixed lines do (ADR-0334, point 5 and lesson 1), so that every
buffer that declares ranges — the REPL, a help page — keeps them when it is made again. The mode of
the REPL still makes the colour of a buffer that has none.

## Decisions of the user

- 2026-12-15, about 12:44, on the question "the REPL buffer shows up without colours until you press
  one of its keys … Is that small delay okay?" (the question Q-5 of #490, brought by the lead in the
  pane): "Make it immediate" (pane).
- 2026-12-15, about 14:40, the three questions of step d answered in the dialog of the lead
  (`/ask-user-question`), on the way the colours come back at once, on a colour this editor does not
  know, and on a file that changed on the disk: "Colours travel with buffer", "Keep it, draw nothing",
  "No colours then" (dialog).

The way is the first: Q-1 is decided.

## The design

The way, decided by the user (Q-1) and supported by the census below: **the ranges travel with the buffer**.

1. **The buffer object is the one door.** `TextBufferImpl.create` takes the ranges of the buffer as
   its fourth argument, and `TextBufferImpl.again` hands on the ranges of the buffer it was asked
   of. Every place that makes a buffer again from its text goes through one of the two (the census,
   class 1), so no place has to remember to ask.
2. **A buffer made again keeps at most the cells of its new text.** A range whose first cell is not
   a cell of the new text is dropped. A range that crosses the end of the new text ends at the last
   cell of its last line. A range left with no cell is dropped. This is the rule of the fixed lines
   (ADR-0334, point 6) for ranges: the editor writes its log buffers again from a render that may be
   shorter, and a load may take a text from the disk. An end on a line before the first is none too
   (round 1: it threw).
2b. **A log buffer written again from its render keeps its ranges as far as the render begins with
   the same lines** (round 2). A log is a ring: when it lets its oldest lines go, the render loses
   its first lines and every other line goes up. `TextBufferImpl.fromRender` keeps a range while its
   lines are the first lines of the render; a range that reaches a line which differs is cut to the
   last line that is the same; a render whose first line is gone gives none. A colour on other text
   than the one it was declared for is a wrong colour (the reason of Q-3). The three places that
   write a log again go through it (`src/editor/editor.ts`, the `setBuffer` of the logging
   collaborator; `src/editor/runtime/workspace-runtime.ts`, the `*Messages*` of a reconcile;
   `src/editor/tlisp-api.ts`, `clear-messages`). The fixed lines and the prefix go with the text
   there as before (#393).
3. **The data of a saved workspace has two optional fields by buffer**, `faces` and `languages`, the
   ranges as plain JSON. They are written only when the buffer has some: the file of a workspace
   whose buffers have no range does not change by one byte. Data saved before has no such field: no
   range. A range that is not a range (a field that is missing, a number that is not a whole number,
   a position outside the text) is none, and nothing is thrown: the data comes from a file.
4. **A buffer whose text the load takes from the disk has no range** (Q-3): the ranges were declared
   for the text of the workspace. A buffer that keeps the text of the workspace keeps them.
5. **Nothing else changes.** The three readers of the ranges of a buffer (the census, class 2) read
   the buffer; a buffer made again gives them the same spans as the buffer it came from. The wire,
   the renderers and the primitives do not change. The function of the mode of the REPL
   `tlisp-repl--colour-again` is as it is: it reads a buffer that has no colour (one killed and
   reopened, made by `buffer-create`) and leaves one that has its ranges alone.

**The other way, not built (Q-1, option b):** a new hook in the core, run when a buffer becomes the
one shown. The editor has six primitives of a hook, and the hooks that run are those of the modes:
`mode-<name>-activate-hook`, at three places, and the hook of each minor mode, at two. No hook runs
when a buffer is switched to (`buffer-switch`, `src/editor/api/buffer-ops.ts:141`). A buffer becomes
the one shown by ONE message of the model, `SetCurrentBuffer`, sent from seven places of the editor,
by the binding of a window (`switchWindow`), by the state a frame hands to the editor
(`setEditorState`), and by a frame on another workspace, which shows the buffers of that workspace
without the editor changing at all (`frameToEditorState`). A hook would have to be called from each.

**Limits, written so that a change is seen.**

- The count of fixed lines of a log buffer is NOT cut when its render lets its first lines go (the rule
  of #393 stands): as many lines at the top are protected, whichever they are. The ranges are, by
  point 2b.
- The order of the ranges inside a buffer's one list is not kept: a buffer made again holds its faces
  first, then its languages, each list in its order. That is the order `withFaces` and
  `withLanguages` give today, and no reader reads across the two lists.
- A range is not made true again. The ranges are carried as they were saved; nothing reads the text
  to check that a form is still where its range says. The REPL and the help pages declare their
  ranges for a text that does not change under them (the fixed lines of the REPL, ADR-0334). A range
  set by hand in a buffer that is edited after keeps following its text by the rule of the zone
  (`src/core/buffer-faces.ts`), as it does today.
- A buffer killed and made again by `buffer-create` is a NEW buffer: it has no range, as it has no
  fixed line. The REPL makes its colour again there, by its mode.

## Criteria

The rows are in `test/unit/ranges-travel-495.test.ts` unless another file is named. Shown red on
`main` `3641eae9` before the change (step c; `GRADE/495/red-on-main-6.log`): 17 rows, 17 fail, each on
the assertion of its criterion. The file of the rows is committed with the change: on the source of `main`
it fails the typecheck of the tests by 12 errors, each naming the fourth argument of `create` or a field of
the data that `main` does not have (`GRADE/495/typecheck-test-red-2.log`).

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The buffer object: a buffer made again by `TextBufferImpl.again` keeps the ranges of the buffer it was asked of — its faces, then its languages, each list in its order — and its fixed lines and its prefix as before. `TextBufferImpl.create` takes the ranges as its fourth argument. A buffer made by `create` with no ranges has none; a buffer that cannot hold ranges gives none. | `C-1 …` |
| C-2 | At most the cells of the new text: a range that begins past the last line of the new text is dropped; one that ends past it ends at the last cell of the last line; one left with no cell is dropped; one whose first cell is still there keeps its first cell. A number that is not a whole number and a position outside the text make no range. Nothing is thrown, whatever the list holds (a non-object, a string for a position, a missing name). | `C-2 …` |
| C-3 | The data: `workspaceToData` writes `faces` and `languages` for a buffer that has some and no field for one that has none; `dataToWorkspace` and `deserializeBufferList` read them back. Data saved before (no such field) gives no range. The data goes through JSON and back unchanged. A field that is not an array is none. | `C-3 …` |
| C-4 | The disk: the workspace manager saves the ranges with the workspace and loads them again. Its content hash changes when ONLY a range of a buffer changed; it is the same when nothing changed. | `C-4 …` |
| C-5 | The editor: a workspace brought into the editor (`applyWorkspace`) gives every buffer its ranges again; taken out of it (`exportWorkspace`), the data holds them. The log buffer `*Messages*` written again by a message keeps its ranges as far as its render begins with the same lines; a render that let its first lines go (the ring turned, the size of the log lowered) gives none, and so does the render of `clear-messages`. | `C-5 …` |
| C-6 | The daemon: a workspace cloned (`cloneWorkspace`) keeps the ranges of its buffers; a buffer moved to another workspace by the RPC `workspace-move-window` keeps them THERE. | `C-6 …` |
| C-7 | THE REAL PATH, through the daemon's socket: the REPL with three entries is taken out of the editor and brought into it again by `workspace-switch`, and saved, read again by a new server. With NO key of the mode pressed, the state of a frame carries the spans of the faces and of the languages of the REPL, and the capture of the frame draws the prompt blue, the tokens of the form and the line of the error red, cell for cell as before. `A` pressed in it and `tlisp-repl` add no range. | `C-7 …` (one row by road) |
| C-8 | A help page (`*Help*`), which declares faces and a language, keeps them when its workspace is brought back. | `C-8 …` |
| C-9 | A guard: the ranges change no text and no row of ADR-0334. A buffer made again has the text, the fixed lines, the prefix and the modified flag of the buffer it came from; an edit moves or removes the ranges of a made-again buffer as it moves or removes those of a buffer that was never made again. | `C-9 …`; the rows of `fixed-lines-393.test.ts`, `tlisp-repl-393.test.ts`, `buffer-faces.test.ts`, `faces.test.ts` and `languages.test.ts` pass unchanged |
| C-10 | A buffer whose text the load takes from the DISK, because the file changed and the buffer was not modified, has no range; the same buffer, modified in the workspace (the text of the workspace is kept), keeps them. (Q-3) | `C-10 …` |
| C-11 | A range whose face or language this editor does not know (a workspace saved by an editor that has it) is kept by a buffer made again, is in the data again, and draws no cell. (Q-2) | `C-11 …` |
| C-12 | The manual says only what is true, read by sentences: `docs/tmax/tlisp.texinfo`, the section "The REPL of the Editor", says that a buffer brought back by a workspace has its colours as soon as it is shown; the making again from the text of the buffer is said only of a buffer that has no colour (a new one, or one killed and opened again); no sentence keeps the colours through a kill; none says that a buffer brought back is plain until a key is pressed; and one says that a workspace saved before the piece brings its REPL back plain once, until `tlisp-repl` has coloured the buffer again. Its `.info` is built again in the same commit. | a row reads the section and the `.info` |
| C-13 | The chain of the end: the three typechecks exit 0; the full unit suite has the failures of `main` by name and no other; the sweep has its known failures and no other; the mutations of the piece are killed. `(record)` | the record file, "Evidence" |
| C-14 | The real client: the script of the step a, on the final head, behind the gate: after the workspace is brought back on each road and the REPL is reached by a switch to its name only, the cells of the rows of the buffer are drawn with their colour by `tmax --capture` and on the screen of the client. `(record)` | `GRADE/495/proof/` on the final head, judged once at the end |

Each criterion has one ID that no round changes.

## The census of each class

Each member was read in the code on `3641eae9`. The command that lists a class is with it.

| Class | Count | Where the list comes from |
|---|---|---|
| 1. Places that make a buffer again from its text | 13 | `rg -n "TextBufferImpl\.again\(\|TextBufferImpl\.create\([^)]*," src` (every `again` and every `create` with a second argument) and `rg -n "fixedLines\|fixedPrefixColumns" src`: **the buffer object** `create` (`src/core/buffer.ts:217`, its empty list at `:232`) and `again` (`:245`); **the data written** by `workspaceToData` (`src/server/serialize.ts:533`) and by the manager (`src/core/workspace.ts:773`), typed in `src/core/contracts/workspace.ts:108-124`; **the hash of the data** (`src/core/workspace.ts:335`, its fields `:349-350`); **the data read** by the load of the manager (`src/core/workspace.ts:598`), `dataToWorkspace` (`src/server/serialize.ts:623`) and `deserializeBufferList` (`:737`); **brought into the editor** by `reconcileWorkspace` (`src/editor/runtime/workspace-runtime.ts:63`: every buffer at `:70`, the log buffer at `:74`), called by `applyWorkspace` (`src/editor/editor.ts:2965`); **cloned** by `cloneWorkspace` (`src/server/server.ts:427`); **copied to another workspace** by `workspace-move-window` (`src/server/rpc/handlers/workspaces.ts:216`); **the log buffer written again** by a message (`src/editor/editor.ts:465`) and by `clear-messages` (`src/editor/tlisp-api.ts:1132`). The other 24 calls of `create` take the text alone: they make a NEW buffer, which has no range. `createBuffer` (`src/editor/editor.ts:3186`) makes a new buffer by `create` with the text alone; `this.buffers.set` at `editor.ts:548` and `:3803` puts a buffer object that the caller hands over, as it is |
| 2. Readers of the ranges of a buffer | 3 functions, 8 calls | `rg -n "getFaces\(\)\|getLanguages\(\)\|faceSpansOf\(\|languageSpansOf\(\|languagesOf\(" src`: `faceSpansOf` (`src/syntax/faces.ts:67`, reads `getFaces` at `:73`), `languageSpansOf` (`src/syntax/highlight-buffer.ts:85`, reads `getLanguages` at `:86`, `:90`) and `languagesOf` (`src/core/contracts/buffer.ts:133`). Each is called at three places: the state of the editor (`src/editor/editor.ts:3710`, `:3715`, `:3718`), the state of a frame (`src/server/server.ts:1025`, `:1037`, `:1039`) and the render of several windows (`src/frontend/render/buffer-lines.ts:1455`). The client, the capture and the cursor read no range of a buffer: they read the spans the state carries (`src/client/tui-client.ts:134`, `src/render/capture-frame.ts:70`, `src/client/repaint-decision.ts:57`, `:61`, `buffer-lines.ts:1365-1368`), and the language of a buffer by the name of its file (`tui-client.ts:109`, `capture-frame.ts:49`, `src/editor/api/cursor-ops.ts:252`). In T-Lisp: `buffer-faces` and `buffer-languages` (`src/editor/api/face-ops.ts:114`, `:214`) |
| 3. Buffers that declare ranges today | 2 modules, 2 buffers | `rg -n "buffer-set-face\|buffer-set-languages" src`: `*tlisp-repl*` (`src/tlisp/core/commands/tlisp-repl.tlisp`: `:65`, `:94`, `:107`, `:140`) and the help page `*Help*` (`src/tlisp/core/commands/describe.tlisp`: 30 calls of `buffer-set-face`, 2 of `buffer-set-languages` at `:551`, `:559`). And any buffer where a user sets one by hand |
| 4. Hooks the editor offers | 6 primitives, 5 places where one runs | `rg -n "api.set\(\"[a-z-]*hook" src`: `add-hook`, `remove-hook`, `run-hooks`, `hook-list` (`src/editor/api/hook-ops.ts:75`, `:124`, `:157`, `:186`) and `major-mode-hook-add`, `major-mode-hook-run` (`src/editor/api/major-mode-ops.ts:537`, `:564`). The hooks that run: `mode-<name>-activate-hook` (`major-mode-ops.ts:94`, `:275`, `:578`) and the hook of each minor mode (`src/editor/api/minor-mode-ops.ts:144`, `:153`). `rg -n "run-hooks" src -g '*.tlisp'`: none. None announces that a buffer is shown |
| 5. Tests that assert what this piece changes | 2 rows | `rg -n "plain until then\|has no range" test`: `test/unit/repl-colour-490.test.ts:613` (C-8 of SPEC-490: a buffer brought back by a workspace has NO range) and `:680` (C-11 of SPEC-490: the manual says "plain until then"). Both are rewritten with the piece: the first asserts that the buffer HAS its ranges, the second reads the new sentence. The criteria of SPEC-490 that they stand for are still met: the ranges are the same before and after the buffer is made again |
| 6. Doors by which a buffer becomes the one shown (for the other way) | 1 message, 7 senders; 3 more | `rg -n "type: \"SetCurrentBuffer\"" src`: the message is one (`src/editor/functional/messages.ts:53`), sent at `src/editor/editor.ts:588`, `:2334`, `:3003`, `:3153`, `:3190`, `:4089`, `:4234`. Beside them: a window is bound by `switchWindow`; a frame hands its state to the editor (`setEditorState`, the frame-to-editor sync of the daemon); a frame on another workspace shows the buffers of that workspace (`frameToEditorState`, `src/server/server.ts:966`) |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** The way. (a) The ranges travel with the buffer when it is made again: the buffer
  object carries them through its two doors, and the data of a saved workspace holds them. No
  reader, no renderer and no mode changes; the help pages keep their ranges too. (b) A new hook in
  the core, run when a buffer becomes the one shown; the mode of the REPL hangs its function on
  it. It must be called from every door of the class 6 of the census (a message with seven
  senders, the binding of a window, the state a frame hands over, a frame on another workspace);
  it saves nothing to the disk for a buffer whose mode is not brought back (road A of the proof: the
  REPL comes back in `fundamental`, where a hook of its mode does not run); and it does nothing
  for a help page. Recommended: (a). State: DECIDED 2026-12-15: "Colours travel with buffer" (dialog).
- **Q-2 (asks)** A range whose face or language this editor does not know, in a workspace saved by
  an editor that has it. (a) It is kept, it is in the data again, and it draws no cell (the readers
  already answer nothing for a name they do not know). (b) It is dropped when the workspace is read.
  Recommended: (a): an editor that knows the name again finds the range. State: DECIDED 2026-12-15: "Keep it, draw
  nothing" (dialog).
- **Q-3 (asks)** A buffer whose file changed on the disk while the buffer was not modified: the
  load takes the text of the disk. (a) The buffer has no range then: the ranges were declared for
  the text of the workspace (the rule of a file opened again, ADR-0334: a new buffer has none).
  (b) The ranges are kept, cut to the new text, as the count of fixed lines is. Recommended: (a):
  a colour on other text than the one it was declared for is a wrong colour. State: DECIDED 2026-12-15:
  "No colours then" (dialog). This changes no row for the REPL and the help pages, which have no file.
- **Q-4** A line for the ranges beside point 5 and lesson 1 of ADR-0334. Recommended: leave; this
  spec holds the census. State: open.

## Out of this piece

- **The major mode of a buffer without a file is not in the file of a saved workspace.** The proof
  of step a read the file the save wrote: the entry of `*tlisp-repl*` has no `majorMode`. So after a
  new daemon brings the workspace back, the REPL is in `fundamental` and none of its keys is bound
  (`A` is the key of vim there) until `tlisp-repl` is run again. Both serializers take the mode from
  the metadata of the buffer (`src/server/serialize.ts:537`, `:551`; `src/core/workspace.ts:779`,
  `:792`: `majorMode: meta?.majorMode`), and the export of the editor writes it in the states of
  the modes only (`src/editor/runtime/workspace-runtime.ts:136-137`), not in the metadata
  (`:129-135`). The lead files it (the word of the lead, 2026-12-15 13:22: an issue of its own).
  This piece does not depend on the mode: the ranges are on the buffer.
- **`help-source` and `backtrace` show T-Lisp text with no colour** (SPEC-490, "Out of this
  piece"): unchanged.
- **A new daemon brings the last workspace back and shows it in the normal mode, the cursor of the
  workspace kept.** Seen in the proof (A1), not a defect named by anyone.

## Where the rest is

- The record of the run: `RECORD-495-ranges-travel.md`.
- The order of the tab: `IMMEDIATE-ORDER.md` (not committed).
- The proof of step a and the evidence (logs, verdicts, coaches): `GRADE/495/` (not committed).
