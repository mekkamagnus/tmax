# RECORD-839-repl-clear — the record of the run of a command that clears the REPL (#839, piece 3, item 4)

The history of the rounds of `SPEC-839-repl-clear.md`. A section is added after each round, and
a line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round before, and the table of
findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-2 | MINOR | A draft of several lines is never evaluated after a clear: the row keeps its lines and its cursor and presses no Enter on it | fixed at the bar (round 1): a row evaluates a draft of two lines after the clear and compares the print and the colour with a fresh REPL |
| F-2 | 1 | C-3 | MINOR | The row of the print from a file compares the colour of the buffer of the FILE (current after that print) with itself | fixed at the bar (round 1): the colour is read with the buffer of the REPL current |
| F-3 | 1 | C-10 | MINOR | In the new session the row reads the count of the fixed lines and asks no question that proves the prompt protected | fixed at the bar (round 1): an insert at the start of the prompt is asked for and refused, the text whole |
| F-4 | 1 | none (Q-Y, said once) | MINOR | After `Escape` then `u` the transcript is back in the buffer and the text the module keeps for a reopening still holds the prompt alone: a buffer killed then, and not left with `q`, is opened again cleared | said once (round 1): a consequence of the option Q-Y is built on; Q-Y of the spec says it |
| F-5 | 1 | none (the record) | MINOR | M-19 counts 29 rows and the head has 30: the two commits after M-23 have no red on main written, and the typechecks of M-22 run before them | fixed at the bar (round 1): M-24 and M-25 |
| F-6 | 1 | C-11 | MINOR | The title of S-3 of `command-docstrings-429` says "the 290 commands (the 289 after #839 p3 item 3 and the one of #839 p3 item 2 and the one of piece 3 of #811 …)": the 289 already holds those, and the one that makes the 290 is not named | fixed at the bar (round 1): "the 289 after #839 p3 item 3, and the one of #839 p3 item 4" |

## Measured before round 1

Every line was measured on 2026-12-25 between 00:50 and 01:00 by the tab
`work-839-lisp-environment` (LISPENV839), on main `29449c88` (the base of the branch): NO file of
`src/` was changed. The probes are under `GRADE/839/probes-p3i4/`: `probe-a.test.ts` (the editor of the
process, each row under a HOME of its own, run by `GRADE/839/one.ts`) and `probe-b.ts` (a real daemon of
the tree, started from its source `src/main.ts --daemon`, a private socket, TMPDIR and HOME, and the real
client of the tests in a pseudo-terminal). The command does not exist on main: every measure of "a clear" is
of its PROTOTYPE, the same primitives the command uses, run by an eval: the fixed lines lifted
(`buffer-set-fixed-lines` with one argument), the lines above the prompt deleted (`buffer-delete-range`), the
prefix set again, the cursor put back. A log is never written over, so each run of a probe has its own log
under `GRADE/839/logs/`: `p3i4-probe-a-1.log` (00:50:56 to 00:51:04), `p3i4-probe-a-2.log` (00:58:13, the
row A7 alone), `p3i4-probe-a-3.log` (01:00:21, the row A4 alone, red by its own print), `p3i4-probe-b-1.log`
(00:53:15 to 00:53:52), `p3i4-probe-b-2.log` (00:54:04 to 00:54:19), `p3i4-probe-b-3.log` (00:55:08 to
00:55:44). What a run before the last taught is in M-15.

- **M-1 — what the buffer holds after two inputs (`p3i4-probe-a-1.log`, A1).** Text `TLISP> (+ 1 2)`,
  `=> 3`, `TLISP> (buffer-name)`, `=> "*tlisp-repl*"`, `TLISP> `: 5 lines; 4 fixed lines; 2 ranges in a
  language (`[0 0 "lisp"]`, `[2 2 "lisp"]`: one by input) and 5 with a face (`help-link` on each prompt and
  on the `=> ` of each value); the cursor at (4, 7); the mode `insert`; not modified; the top of the viewport 0.
- **M-2 — a press of `C-l` on main (`p3i4-probe-a-1.log`, A2).** In the REPL, insert state: the buffer does not
  change and the status says `Unbound key: C-l`. Escape, the normal state of the REPL: the same status, the
  mode stays normal. In `*scratch*`, normal and insert: the text and the cursor do not change, the same status.
- **M-3 — what a press of `C-l` reaches, and who binds it (`p3i4-probe-a-1.log`, A3; `rg -n '"C-l"' src
  --glob '*.tlisp'`).** `key-binding-resolve` answers nil for `C-l` in the normal state of the REPL (it answers
  for `A` and `q`: `["major","tlisp-repl-mode","command",…]`; it answers nil for the keys of the insert state
  and for `Up` of the insert state, which it does not read). The keymap of the state `insert` holds no binding of
  `C-l` (nor of `C-j`, `C-k`, `C-e`, `C-r`, `C-p`, `Tab`, `C-d`, `C-w`, `C-y`); it holds `C-n` (the ghost text
  of fikra), `C-u` (`insert-delete-to-bol`) and `C-t` (`transpose-chars`). The keymap of the state `normal` holds
  none. `(key-handler-name "C-l")` is `C-l`. The search of the tree: 2 lines, both in
  `src/tlisp/core/commands/markdown/datatable.tlisp` (the keymap of the datatable, the buffer of its own).
- **M-4 — the real client delivers the key under its name (`p3i4-probe-b-2.log`, `p3i4-probe-b-3.log`, B2 to
  B4).** (1) On main, the byte `0x0c` written in the terminal at the empty prompt: the buffer does not change,
  the status says `Unbound key: C-l`, the mode stays insert. (2) Two bindings made at run time
  (`key-bind "C-l" "…" "insert" "tlisp-repl-mode"` and the same in `normal`, each adding a word to a variable
  of the session): the byte written in the terminal reaches the binding of the insert state once; after Escape
  it reaches the binding of the normal state once; the key `C-l` sent by the socket reaches it too. (3) With
  `buf` typed and a pause: the popup of the completion is open (11 rows drawn with the colour of its
  background; `popup-at-point-open-p` answers t); the byte written: the binding runs (the variable grew by one),
  the popup closes (0 rows), the last line is still `TLISP> buf`, the mode is insert.
- **M-5 — the clear by its primitives (`p3i4-probe-a-1.log`, A4, A5, A6; `p3i4-probe-a-3.log`, A4).** (1)
  With the lines fixed, `(buffer-delete-range 0 0 4 0)` is refused: `Failed to delete range: Cannot delete the
  fixed prefix` (the row A4 of the first run asked for line 4 of a buffer of 3 lines and read the refusal of
  THAT: `Line 4 is out of bounds (0-2)`; the row was written again for a buffer of 5 lines). (2) The prototype
  after three inputs (two values, one error): text `TLISP> `, 0 fixed line, no language, ONE face
  (`[0 0 0 7 "help-link"]`), the cursor at (0, 7), the mode `insert`, the buffer marked MODIFIED. (3) An input
  evaluated then: text `TLISP> (+ 3 4)`, `=> 7`, `TLISP> `; 2 fixed lines; one language; three faces; and a
  FRESH REPL after the same input reads the same on every field, modified false. (4) With a draft of one line
  and the cursor one character before its end (2, 16): after the prototype the draft stands, the cursor at
  (0, 16), and Backspace takes the last character. (5) With a draft of two lines and the cursor on its first
  (4, 14): after the prototype `TLISP> (car 1)`, the cursor at (0, 14). (6) With an open draft of two lines
  and the cursor on the second (3, 0): after the prototype the two lines stay, the cursor at (1, 0).
- **M-6 — the print from a file after the prototype (`p3i4-probe-a-2.log`, A7).** A buffer `zz.tlisp` in the
  mode `lisp` holds `(+ 20 22)`: `SPC l l` prints in the cleared REPL `TLISP> (+ 20 22)`, `=> 42`, `TLISP> `
  with one language and three faces; a second form prints under it with the face of an error on its line. The
  ranges with a face stand in another order than after a print at the prompt (`[2 …]`, `[1 …]`, `[0 …]`): read,
  not judged; the order of a list of faces is pinned by no row of the pieces before.
- **M-7 — the history is not touched by the prototype (`p3i4-probe-a-1.log`, A14).** After two inputs and a
  draft `(zz-dr`: the prototype, then `Up` gives `(car 1)`, `Up` again `(+ 1 2)`, `Down` twice the draft, and
  `M-r` opens the search with `["(car 1)" "(+ 1 2)"]`; the file of the history is under the HOME of the row.
- **M-8 — the undo on main (`p3i4-probe-a-1.log`, A8).** After a print, in the normal state, `u` says `Already
  at oldest change` (`undo-history-count` 0). A draft `(zz-draft` typed, Escape, `u`: the draft goes (`Undid:
  insert`); `C-r` brings it back (`Redid: insert`).
- **M-9 — the undo after the prototype: the insert state (`p3i4-probe-a-1.log`, A9).** (1) Without a forget:
  after the prototype, Escape, `u` puts the buffer of before back WHOLE (the text of 5 lines, 4 fixed lines,
  the languages and the faces of M-1, the cursor at (4, 7)); it differs from the state read before by the flag of
  modification alone (true); the status says `Undid: insert`. `C-r`: the buffer cleared again (`Redid: insert`).
  (2) With `(undo-history-forget)` after the prototype and a draft `(zz-d` typed BEFORE the prototype: Escape,
  `u` says `Already at oldest change`; the buffer stays as the prototype left it, the draft with it: the draft
  typed before the clear is no longer undone.
- **M-10 — the undo after the prototype: the normal state (`p3i4-probe-a-1.log`, A10).** Escape, the cursor at
  (4, 7); the prototype; `u` says `Already at oldest change`, the buffer stays `TLISP> `.
- **M-11 — the cursor (`p3i4-probe-a-1.log`, A11, A12).** In the normal state with the cursor on (2, 4), a
  line of the transcript: after the prototype the cursor is at (0, 0). `(cursor-move 0 99)` gives (0, 7);
  `(cursor-move 9 0)` gives (0, 0): the primitive clamps the line and the column to the buffer. With 20 inputs
  (41 lines) and the top of the viewport set to 15 by hand, the prototype leaves that number: the model keeps
  it, the screen does not (M-12).
- **M-12 — the screen (`p3i4-probe-b-2.log`, `p3i4-probe-b-3.log`, B5, B6).** After 20 inputs typed by keys in
  the real client (41 lines in a window of 30 rows): the first row drawn is `13 │TLISP> (+ 6 1)`, the cursor of
  the terminal at row 29, column 12, the mode line `L41 C8`. After the prototype by eval: the rows are
  ` 1 │TLISP>`, then the empty rows; the cursor of the terminal at row 1, column 12 (4 characters of the gutter,
  the 7 of the prompt, and one: the end of the prompt); the mode line `L1 C8`, `--INSERT--`. An input typed then:
  rows `TLISP> (+ 40 41)`, `=> 81`, `TLISP> `; the cursor at row 3, column 12. A draft `(zz-draft` typed and
  Left: the cursor at (2, 16), the terminal at row 3, column 21.
- **M-13 — the workspace (`p3i4-probe-b-3.log`, B7, B8).** After the prototype (the buffer `TLISP> (zz-draft`)
  `(workspace-save)` answers NOTHING on the wire (the value is `undefined`); the file
  `~/.config/tmax/workspaces/default.json` holds for the REPL: `content` `TLISP> (zz-draft`, `modified` true
  (the prototype does not clear the flag), `majorMode` `tlisp-repl-mode`, `cursorLine` 0, `cursorColumn` 16,
  `fixedLines` 0, `fixedPrefixColumns` 7, `faces` one (`help-link`, 0:0 to 0:7), `languages` none. The daemon
  stopped by `--stop`; a NEW daemon on the same HOME: the current buffer is `*tlisp-repl*` with that text, 0
  fixed line, its face, the mode `normal`, not modified; `(buffer-insert-at-position 0 0 "X")` is refused:
  `Failed to insert text: Cannot insert into the fixed prefix`. The probe then typed its input into the buffer
  while the editor was in its normal state (the row of the probe, not the editor) and stopped there: what an
  input typed by keys prints in that new session is measured by the rows of the piece (C-10 c).
- **M-14 — the model, read on the machine of the user.** `/Applications/Emacs.app/Contents/Resources/lisp/comint.el.gz`,
  line 2691: `(defun comint-clear-buffer () "Clear the comint buffer." (interactive nil comint-mode) (let
  ((comint-buffer-maximum-size 0)) (comint-truncate-buffer)))`, bound at line 561 on `C-c M-o`. `eshell/em-basic.el.gz`,
  line 865: `eshell/clear` scrolls the contents out of sight (it sends a line of blanks as an input) and
  `eshell/clear-scrollback` erases the buffer.
- **M-15 — slips of the tab, named so that none is read as a defect of the editor.** (1) The probe B, run 1,
  stopped on `takeKeys()` of the helper of the real client (`the client of the test never took a key`): it asks
  for the cursor at 1:1 and the prompt of the REPL is on another line (known since item 3). The call was taken
  out. (2) The probe B, run 2, stopped on its own print: `(workspace-save)` answered nothing on the wire and
  the probe called `.slice` on it. (3) The probe B typed `SPC e z` by the socket while the editor was in its
  insert state: the three keys went into the buffer as text (`TLISP> bufSPCez`): the row of the probe. (4) The
  probe B, run 3, typed an input in its second session while the editor was in its normal state (M-13). (5)
  The row A4 of the probe A asked for line 4 of a buffer of 3 lines (M-5). (6) The row A7 read the buffer of
  the file after the print from the file, which stands in the REPL (the run 2 reads the REPL). (7) The probe A
  counts 1850 callables and 295 commands where the counting files say 1791 and 289: the probe requires the
  module of the completion beside that of the REPL; the numbers of the inventories are read by their own files.
  (8) In the first draft of the spec three counts were typed from memory (the files that name the module: 19
  for 21; the files of the real client: 3 for 3 among those that call the command) and corrected against the
  lists before the commit. (9) A folder of the tab `/tmp/l839m` was made again for the two files of Emacs read
  by `gzcat` (`emacs/comint.el`, `emacs/eshell.el`): it is named in the clean of the tab.
- **M-16 — the choices the measures made, and why.** (1) The lines above the prompt are removed through the
  three primitives of the print from a file (`tlisp-repl--print` lifts the prefix the same way): no primitive is
  added and the ranges follow the text by the rule of the buffer (M-5, M-6). (2) `C-l` in the insert state
  alone (Q-X): the precedent of `M-r`, and the undo has one rule there (M-9, M-10). (3) The undo is left to the
  buffer (Q-Y): from the insert state `u` brings the lines back and nothing is lost; a forget would take the
  undo of a draft away (M-9). (4) The command clears the flag of modification, as the print does (M-5). (5) The
  cursor on a line that goes is put at (0, 0) by `cursor-move`, which clamps (M-11). (6) The status line says
  nothing (Q-AA): the prototype says nothing; a print says nothing.

- **M-17 — a CORRECTION of M-5 (5).** M-5 (5) says "with a draft of two lines and the cursor on its first (4, 14)".
  Read again in the log: the probe had typed the two lines of a draft and then pressed `Up` ON THE LAST LINE of the
  REPL, which recalls an input: the prompt then held `TLISP> (car 1)`, the newest input, in place of the draft, and the
  cursor stood at its end (4, 14). What was measured there is a recalled input with the cursor on it, not a draft of
  two lines. The draft of several lines with the cursor on its second line is M-5 (6). The fact both give is the same:
  the line of the prompt keeps its text and the cursor its column. The rows of the piece place the cursor by
  `cursor-move` (C-2, C-5).
- **M-18 — THE DECISIONS OF THE USER (01:14; the last block of the order).** In a dialog of the lead the user chose
  **"Clear the screen only (Recommended)"** (the option said: "The clear wipes the screen and the buffer. Your typed
  inputs stay in the history and stay searchable. The values printed before the clear are gone from the saved
  session.") and **"Ctrl-L in the REPL (Recommended)"** ("Ctrl-L clears the REPL, as it does in a terminal. It is bound
  only if the editor really receives that key there and nothing else uses it."). The piece was built on these options
  from 00:58; the spec closes Q-T, Q-U, Q-V and Q-W in a commit of its own. The condition of the key is the measure
  M-4. The fifth point of the lead (the undo) stays on its recommended option (Q-Y).
- **M-19 — the files of rows and their red on the tree of main.** The files are `test/unit/repl-clear-839.test.ts`
  (the editor of the process, 26 rows) and `test/unit/repl-clear-client-839.test.ts` (the real client, 3 rows); every
  row of the process has a HOME of its own and a limit of 60 s. The red was made FIVE times as the rows were corrected
  (M-20 names each fault of the rows): `p3i4-red-first-1.log` (01:06:49 to 01:07:45: the file of the process did not
  PARSE — a string literal not closed — 0 pass and 1 fail; the file of the real client 3 red, each by the buffer that
  does not change after the byte of Ctrl-L), `p3i4-red-first-2.log` (01:07:59: the same fault of parsing),
  `p3i4-red-first-3.log` (01:08:27: 1 pass, 25 fail — two red by a setup typed from memory, see M-20),
  `p3i4-red-first-4.log` (01:09:13: a patch of the rows broke a parenthesis: 0 pass, 1 fail), `p3i4-red-first-5.log`
  (01:09:26: 1 pass, 25 fail, every red that of main). THE RUN THAT STANDS is on the FINAL rows, in a clone of main
  `/tmp/l839m/m` at `29449c88` with the two files copied in: `p3i4-red-first-main-6.log` (01:21:58 to 01:23:06):
  **29 rows, 29 red, none by time.** By the reason of each, counted in the log: 21 end on
  `Undefined symbol: tlisp-repl-clear` (20 rows, and the row C-9, which asks the command twice); 8 end on an
  expectation: the name is not among the commands (C-1), `key-binding` answers null (C-8), the buffer is whole after
  `C-l` typed at the prompt (C-8), the note of the unbound key in the insert state of ANOTHER buffer is
  `Unbound key: C-l` where the row expects `Unbound key in insert mode: C-l` (C-8: M-21), the manual has no
  `@item C-l` (C-11), and the three of the real client read the buffer whole after the byte of Ctrl-L. So every row
  is red on main by the absence of the piece; no row is green there. The two copies were removed from the clone by
  their literal names after the run; `git -C /tmp/l839m/m status --short` is empty.
- **M-20 — what the rows taught before any code was trusted (01:06 to 01:20).** No fault of the CODE was found by a
  row; the faults were of the ROWS, each read in its log and corrected: (1) three strings not closed and one
  parenthesis broken by a patch (M-19). (2) Two setups typed from memory: a draft of two lines has 8 lines, not 9
  (`Enter` on a draft that is not complete adds a line); the face of the line of an error has the length of ITS
  message. The setup of a row is now what the row derives or a count it proves. (3) `(buffer-text "*tlisp-repl*")`:
  the primitive takes no name (the text of the REPL is read after a switch, and the buffer that was current is put
  back). (4) Two lists compared with `.toBe` where the row means `.toEqual` ("serializes to the same string": the
  arrays were equal; a print in a COPY of the file under the kit showed it, `p3i4-probe-c-4.log`). (5) The note of an
  unbound key in the insert state of another buffer (M-21). (6) The cursor read after a change of the mode, where the
  change had moved it: the row reads the buffer as it is when the command runs. (7) In the real client: the keys
  written before the client attached its listener of keys (` ez` lost: the first row of the file waited 20 s for a
  prompt that never came); `Up` asked for the newest input AFTER an input was typed in the session: asked before.
  The runs on the built tree: `p3i4-rows-1.log` (01:10:34: 21 pass, 5 fail), `-2.log` (01:12:09: 23 and 3), `-3.log`
  (01:15:47: 24 and 2), `-4.log` (01:16:28: 25 and 1, the manual not yet written), `-5.log` (01:18:54: 26 pass; the
  real client 1 pass and 2 fail), `p3i4-rows-client-2.log` (01:20:09: the real client 3 pass).
- **M-21 — two facts measured by the rows, which changed the spec (a commit of its own).** (1) THE NOTE OF THE
  UNBOUND KEY: on main, `C-l` in the insert state of a buffer of another mode says `Unbound key: C-l`; with the
  binding of the mode in the tree it says `Unbound key in insert mode: C-l` (`p3i4-red-first-3.log` against
  `p3i4-rows-1.log`): the handler of the insert state has two notes (`src/editor/handlers/insert-handler.ts`, lines
  220 and 227) and writes the second for a key that a major mode binds somewhere. The same change came with `M-r`
  in item 2 (its record). The buffer changes nothing in either case. C-8 says the two notes. (2) THE TABLE OF #502:
  `p3i4-502-before.log` (01:20:35): `daemon-call-guard-scripts` 11 pass with the new file of the real client present
  and classed nowhere. Its pattern (`ENTRY_IN_A_STRING`) reads a `join` whose LAST argument is `tmax`; the file of the
  piece names the folder in the middle of a `join` (the file of the workspace). The first draft of C-11 and of the
  census said the file had to be classed: corrected.
- **M-22 — the inventories, the manual and the typechecks on the built tree (01:17 to 01:25).** (1) The two counting
  files follow the command: `command-docstrings-429` (the callables 1785, the commands 290; `OF_839_P3I4`) and
  `tlisp-repl-393` (1792); `p3i4-inventories-1.log` (01:18:12 to 01:18:45): 5 files, 5 green — `command-docstrings-429`
  23 pass, `tlisp-repl-393` 25, `description-rules-447` 15, `manual-mode-keys-470` 6, `special-forms-428` 19. (2) The
  manual: `@item C-l` in the table of the insert state of the REPL and two paragraphs; `tmax.info` built again from
  it with `makeinfo --no-split` (exit 0, `p3i4-makeinfo-1.log`). (3) The typechecks: `typecheck-*-p3i4-rows.log`
  (01:21:25 to 01:22:15): `src` exit 0, `test` exit 2, the whole exit 2 — one error, in a file of rows (an element of
  a list typed `unknown`); the list typed as the tuple it is: `typecheck-*-p3i4-rows-2.log` (01:24:03 to 01:24:56):
  `src`, `test` and the whole exit 0.
- **M-23 — slips of the tab after M-15, named so that none is read as a defect of the editor.** (1) An anchor typed
  with one parenthesis too many (the guard refused: nothing was written) and an anchor whose text was found after
  the pieces of it were counted one by one. (2) A patch that replaced a fragment instead of a whole line broke a
  parenthesis of the rows (M-19). (3) A file of rows written with `.toBe` on arrays (M-20). (4) A wait written as a
  condition that always held was read again before its first run and replaced by the wait it meant. (5) The expected
  value of an input was guessed in a first draft (`#<function …>`) and replaced by an input whose print the row knows.
  (6) The first draft of the record and of the spec carried three counts typed from memory (M-15 (8)) and one wrong
  reading of a probe (M-17).

- **M-24 — THE RED OF THE FINAL ROWS ON MAIN (a correction of the count of M-19, which was read before the
  last two commits of rows).** `p3i4-red-first-main-7.log` (01:31:35 to 01:32:43), in the clone `/tmp/l839m/m` at
  `29449c88` with the two files of rows copied in: **30 rows, 30 red** (27 in the editor of the process, 3 through the
  real client), none by time. By `GRADE/839/count-red-i4.ts`: 22 end on `Undefined symbol: tlisp-repl-clear`; 1 on the
  name that is not among the commands; 7 on an expectation — `key-binding` answers null; the buffer is whole after
  `C-l` typed at the prompt; the note of the unbound key in the insert state of another buffer (M-21); the manual has
  no `@item C-l`; and the three of the real client read the buffer whole after the byte of Ctrl-L. The two rows that
  came after M-19 are among them: the row of a reopening (`d30e64cd`) and the row from another buffer with a fixed line
  (`f60ff766`). The copies were removed from the clone by their literal names.
- **M-25 — the evidence before round 1, on `f60ff766`.** (1) The typechecks: `typecheck-*-p3i4-round-1.log` (01:36:27
  to 01:37:28): `src`, `test` and the whole exit 0. (2) `GRADE/839/logs/p3i4-evidence.log` (01:37:37 to 01:52:48; the
  lock free at the start and at the end): FIVE lists, 55 files, every file exit 0 — `p3i4-round-1-rows.log`:
  `repl-clear-839` 27 pass, `repl-clear-client-839` 3 pass; `p3i4-round-1-inventories.log`: `command-docstrings-429` 23,
  `tlisp-repl-393` 25, `definition-source-426` 42; `p3i4-round-1-neighbours-a.log` (20 files that name the module of the
  REPL and the table of #502); `p3i4-round-1-neighbours-b.log` (20 files that read the manual of the editor and the
  registry of the API); `p3i4-round-1-neighbours-c.log` (10 files: the pages of the help, the keymaps, the inventory
  frozen, the prompt of M-x). The counts by file are in `GRADE/839/round-1/SUMMARY.md`, read by `summarize-i4.ts`.
- **M-26 — the lock at the bar.** At 02:01 the lock was held by the baseline of main `29449c88` that the tab
  `work-860-edit-tags` measures (taken 01:58:16, in a worktree of its own): the three files of the bar ran in 54 s,
  25 s and 56 s where they took 9 s, 16 s and 10 s in the evidence, and the typechecks took 2 to 4 minutes each. They
  are green all the same; nothing heavy is started by this tab until that baseline has written its file.

## Round 1 — 2026-12-25

- **Head:** `f60ff766`, the tenth commit from main (the spec and its record; the decisions of the user; the command;
  the rows; the counting files; the manual; C-8 and C-11 corrected; M-17 to M-23; a row of a reopening; the row from
  another buffer with a fixed line). **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET; C-2 MET — finding 1; C-3 MET — finding 2; C-4 MET; C-5 MET; C-6 MET; C-7 MET — finding 4;
  C-8 MET; C-9 MET; C-10 MET — finding 3; C-11 MET — finding 6; C-12 DEFERRED — finding 5; C-13 DEFERRED — finding 5.
  `GRADE: 9/10` (01:57:06; `GRADE/839/round-1/grade.md`, 45 lines).
- **Coach:** none (the bar at the first round: the loop stops there).
- **Classes:** three rows that read less than their criterion says (findings 1, 2, 3: a case not pressed, a reading
  made on the wrong buffer, a protection not asked for); one title that miscounts (finding 6); the record behind the
  head of the round (finding 5); one consequence of an open point, said once (finding 4).
- **Fix at the bar (the loop asked for nothing):** (1) The rows of findings 1 to 3 were written FIRST and run on the
  head of the round, the code untouched: `p3i4-bar-1.log` (01:58:33 to 02:00:49) — `repl-clear-839` 28 pass (one row
  more), `repl-clear-client-839` 3 pass, `command-docstrings-429` 23 pass. GREEN on `f60ff766`: no fault of the code;
  the rows now read what the criteria say (M-26 says why they were slow). (2) The commits: `930652e0`, "test: #839 p3
  item 4 — at the bar of round 1, three rows read what their criteria say …" (the three rows); `85017afe`, "test: …
  the title of S-3 of command-docstrings-429 counts the commands as they stand …" (finding 6). The rows are 31: 28 in
  the editor of the process and 3 through the real client. (3) F-4: the spec says it under Q-Y, in a commit of its own.
  (4) F-5: M-24 and M-25. (5) The list of mutants follows: the two mutants of the prefix set again (K6, K7) run the file
  of the real client too, where the prompt of a new session is asked to be protected since. (6) The three typechecks on
  the fixed tree: `src`, `test` and the whole exit 0 (`typecheck-*-p3i4-bar.log`, 02:01:52 to 02:07:56).
- **Tokens (bytes / 4):** prompt 18247, spec 6171, verdict 905, coach 0.
- **Rebased between 02:08 and 02:09 on main `817aa0d6`.** Main moved under the piece by the landing of #884 (36
  files under `src/tlisp/core/agents/`, `test/`, `docs/`): NO file in common with the piece, in code or elsewhere. Fourteen
  commits rebased without a conflict; `git diff --stat f1c977ba HEAD -- <the nine files of the piece>` is empty: the
  content of the piece is identical before and after. Every sha in this record before this line is the sha BEFORE the
  rebase; the Evidence names each commit by its subject and its two shas.
- **M-27 — THE WALK ONCE, under the lock from 02:38:23 to 02:45:51 (`GRADE/839/landing/i4w1-walk.log`,
  `GRADE/839/logs/mutations-i4w1/`), on `d04bd555`, the head after the rebase.** The take waited from 02:09:31 behind
  the baseline of main `29449c88` that another tab measured. The copy is of HEAD (`git archive`), in a disposable folder
  (`mut839i4-`), removed at the end of the walk. The control green, each file of rows alone: `repl-clear-839` 28 pass,
  `repl-clear-client-839` 3 pass, `tlisp-repl-393` 25 pass, `command-docstrings-429` 23 pass. **19 of 19 mutants KILLED**:
  K1 to K14 (the command: its guard of the buffer, its guard of the empty transcript, the lifting of the fixed lines, the
  deletion, the prefix set again and its width, the cursor put back and a cursor on a removed line, the saved text, the
  flag of modification, the declaration interactive, the export, the note), B1 to B3 (the binding: absent, in the wrong
  state, in every buffer), D1 (the page of the mode), M1 (the item of the manual). K6 and K7 were killed by the file of the
  real client too, where the prompt of a new session is asked to be protected since the bar.
- **M-28 — THE LIGHTER SET on the rebased head `d04bd555` (by the word of the lead in the order: the delta of main
  shares no file of CODE with the piece, so the lighter set is this tab's without asking).** (1) THE SWEEP ONCE and THE
  TYPECHECKS, under the lock from 02:45:52 to 02:53:25 (`GRADE/839/landing/i4l1-*`; the take waited from 02:09:45): the
  sweep **67 passed, 1 failed in 397.52 s** — `eval-47-tabs-viewport-misc.yaml`, the name the sweep of main fails
  (`i4l1-sweep.log`); the typechecks `src`, `test` and the whole exit 0 (`i4l1-chain.log`). (2) THE FILES THAT CAN SEE
  BOTH, ALONE, one list at a time, outside the lock (`GRADE/839/logs/p3i4-evidence-2.log`, 02:54:05 to 03:10:42; the
  lock was held through it by the engine tab, its step 10): the same five lists as M-25, 55 files — **54 green**: the rows
  (`repl-clear-839` 28 pass, `repl-clear-client-839` 3 pass); the inventories (`command-docstrings-429` 23,
  `tlisp-repl-393` 25, `definition-source-426` 42); the 20 files that name the module of the REPL and the table of #502;
  the 20 files that read the manual of the editor and the registry of the API; 9 of the 10 others. One red by TIME:
  `mode-page-445` 38 pass and 1 fail (its row C6, in 65.9 s), under the load of the engine tab. Alone, back to back
  (`p3i4-after-rebase-mode-page-branch.log`, `-main.log`): 39 pass on the branch (53.8 s) and 39 pass on the tree of main
  `817aa0d6` (the clone, moved to that head: 49.4 s). So its red was by time. The full unit suite and a baseline of
  `817aa0d6` were NOT run: the lighter set is the decision.


## Evidence (written once, at the end)

The criteria marked `(record)` in the spec (C-12 and C-13) are judged from these lines. The branch was rebased ONCE
before the landing: on `817aa0d6` between 02:08 and 02:09 (M-28). The full unit suite was NOT run: the delta of main
shares no file of code with the piece, and the lighter set is this tab's by the word of the lead in the order.

- **Rows seen red on the tree of main (C-12):** M-19, M-24 and the section of round 1 — 31 rows (28 in the editor of the
  process and 3 through the real client). (1) The 30 rows before round 1, run together on the tree of main `29449c88`
  (`p3i4-red-first-main-7.log`, 01:31:35 to 01:32:43): 30 red. (2) THE FINAL 31 ROWS, as they are at the landing, run
  together on the tree of the NEW main `817aa0d6` (the clone moved to that head; `p3i4-red-first-main-8.log`, 03:13:53 to
  03:15:01): **31 rows, 31 red, none by time** — 23 end on `Undefined symbol: tlisp-repl-clear`; 1 on the name that is
  not among the commands; 7 on an expectation (the binding answers null; the buffer is whole after `C-l` typed at the
  prompt; the note of the unbound key in the insert state of another buffer; the manual has no `@item C-l`; the three of
  the real client read the buffer whole). So every row of the piece, the row added at the bar and the row changed there
  included, is red where the piece is absent. (3) The three rows changed at the bar were green on the head of the round
  before and after their change (`p3i4-bar-1.log`): they read more than they read, the code being right.
- **Mutations (C-13):** the walk once, `i4w1`, on `d04bd555` (02:38:23 to 02:45:51 under the lock, a disposable copy of
  its commits): the control green (28, 3, 25 and 23 pass, each file of rows alone); **19 of 19 killed** (M-27).
- **Full unit suite:** none. The reason: the delta of main `29449c88..817aa0d6` (the landing of #884, 36 files) shares
  no file with the piece; the order gives this tab the lighter set without asking in that case (the block of the lead of
  2026-12-25 at 00:46); no baseline of `817aa0d6` was needed and none was made by this tab.
- **Sweep:** on `d04bd555`, under the lock: **67 passed, 1 failed in 397.52 s** — `eval-47-tabs-viewport-misc.yaml`,
  the name the sweep of main fails (`i4l1-sweep.log`).
- **On the rebased head (the lighter set, M-28):** 55 files that can see both, alone: 54 green in their lists, and one
  (`mode-page-445`) red by time under the load of the engine tab and green alone, back to back, on the branch and on the
  tree of main `817aa0d6`.
- **Before the rebase, for round 1 (M-25):** on `f60ff766`, 55 files green in the same five lists; the typechecks exit 0,
  0, 0. On the tree with the fixes of the bar (`f1c977ba` before the rebase): the three files of the bar green
  (`p3i4-bar-1.log`); the typechecks exit 0, 0, 0 (`typecheck-*-p3i4-bar.log`).
- **What the landing head differs by:** from `d04bd555`, the head of the walk, of the sweep and of the typechecks of the
  lighter set and of the lists — by this record and by the Status of the spec alone.
- **Typechecks:** `src`, `test` and the whole at exit 0 on `f60ff766` (`typecheck-*-p3i4-round-1.log`), at the bar
  (`typecheck-*-p3i4-bar.log`) and on `d04bd555` under the lock (`i4l1-chain.log`).
- **The check of the content:** `bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD` at exit 0 before
  the push of the branch under its own name (`GRADE/839/logs/p3i4-content-check-1.log`) and just before the push to main
  (the line of the tab says the exit; its log is `p3i4-content-check-2.log`).
- **The commits of the branch, by subject and by their shas:** before the rebase (on `29449c88`) and after it (on
  `817aa0d6`).

| Subject | Before | After the rebase |
|---|---|---|
| docs(specs): the spec and its record, before round 1 | `87833392` | `df79cd02` |
| docs(specs): the decisions of the user of 01:14 | `5a87a002` | `ce9b2afa` |
| feat: a command that clears the REPL | `1b76e59c` | `79dcec39` |
| test: the rows (26 and 3) | `ad972da2` | `56550c52` |
| test: the two counting files follow the command | `d6d3f525` | `5f1f24ae` |
| docs(manual): the section of the REPL tells C-l; tmax.info | `e03835b5` | `8464a6b1` |
| docs(specs): C-8 and C-11 corrected by measures | `023c5c38` | `7611cd32` |
| docs(specs): RECORD: M-17 to M-23 | `c9677ce3` | `f2025d9f` |
| test: a row of what a reopening shows | `d30e64cd` | `2b60ee4f` |
| test: the row from another buffer gives it a fixed line | `f60ff766` | `f89906b9` |
| test: at the bar, three rows read what their criteria say | `930652e0` | `1e769d29` |
| test: at the bar, the title of S-3 | `85017afe` | `f7af3056` |
| docs(specs): Q-Y says a consequence (F-4) | `d8a24e67` | `7d6fc3fb` |
| docs(specs): RECORD: round 1 | `f1c977ba` | `d04bd555` |
| docs(specs): RECORD: the chain of the end, the Evidence | — | the commit that follows `d04bd555` |

- **Landing:** main: the head that carries the Status of the spec, after this Evidence. Grade 9 at round 1. The comment on
  the issue is written from this record and leaves the issue open.
