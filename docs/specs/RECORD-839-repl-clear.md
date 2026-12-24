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
| | | | | | |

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

## Round 1

Not yet run.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec (C-12 and C-13) are judged from these lines.
