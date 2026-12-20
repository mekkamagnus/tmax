# SPEC-624 — A save writes over no file that changed on the disk since its buffer knew it (#624)

Status: **landed on 2026-12-20 at 11:10, grade 9 at round 2** (glm-5.4[1m]; the rounds: 8, 9). After the 9: three findings of text closed, and four regressions of the piece found by its own chain of the end and fixed (two rows which proved nothing, the inventory of the callables, the answer of `save-buffer`), with no grader after them. Open at the bar and not fixed, for the lead to file: F-18, F-19, F-20 (LOW); Q-9, Q-10 and Q-11 under Open are not built. Branch `issue-624`, on main `d151aa4d` (the history is in the record)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-624-save-changed-file.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

When the piece is landed, a save never writes over a file that changed on the disk since its buffer came
to know it, whatever door asks for the save (keys, a command of the command line, M-x, a call of a client,
an eval), and whether or not the buffer was saved before in this editor. The buffer comes to know its file
at the open, at a revert and at the load of a workspace, not only at a save. The person is told in the words
of the check of today and `:w!` forces, as today. A door which saves and then goes on (quit, kill a buffer,
count the buffers saved) goes on only when the file was written. Every door of a save asks one function,
`save-buffer`, in T-Lisp.

## Decisions of the user

- 2026-12-17: "Recommended options at once" (a dialog `/ask-user-question` of the lead, about 13:12): a
  question no longer stops a piece; the points under Open are built on their recommended option.
- 2026-12-19: the order of the lead (`SAVE624-ORDER.md`): the bar is 9, STOP at the first 9, ten rounds at
  most; the grader, the verifier and the coach are `glm-5.4[1m]`.

## Criteria

The files of the piece: the live file `test/unit/save-changed-file-624.test.ts` (the real entry
`bin/tmax` and the real client `bin/tmaxclient` of this checkout; every daemon has a real private home folder, a
private temp folder and a private socket) and the table file
`test/unit/save-changed-file-624-table.test.ts` (the server of a daemon and the editor of a terminal, in a
process; a real private home folder and temp folder by row).

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The time of a file is kept when a buffer comes to know the file, by every door of an open: the T-Lisp `find-file-open` (the time is read BEFORE the text), so `revert-buffer` too; the RPC `open`; the open at the start of the embedded editor; a buffer which a load of a workspace brings. The time is kept again after every save, plain or forced, and after a save under a name. A file which is not there is kept as "not there". The times live in T-Lisp, in one table by path. | table, rows "C-1"; live, rows "C-1" |
| C-2 | A save writes over no file which changed on the disk since its buffer knew it, whether or not the buffer was saved before in this editor: the file is not written (its bytes and its time are those the other program left), the buffer keeps its text and its modified flag, the line says `File changed on disk since open — use :w! to force`, and `save-buffer` answers nil. When it writes, `save-buffer` answers what it answered before the piece: the words of the line, `Saved <path>`. (Changed on 2026-12-20 after the suite of the head, in a commit of its own: the criterion said that it answers the path; a row of #506 reads the words `Saved`, and so may the configuration of a person: F-27.) | live, rows "C-2", "C-3"; table, rows "C-2" |
| C-3 | Every door of a save asks `save-buffer` and none writes over the changed file: by keys (`:w`, `:wq`, `:x`, `SPC x s`, `:wa`), by M-x (`save-buffer`, `quick-save`, `save-some-buffers`), by the gate of `kill-buffer` (M-x `kill-buffer`, then `yes`), by an eval (`(save-buffer)`, `(quick-save)`, `(save-all-buffers)`, `(write-file "<the file of the buffer>")`), by a call of a client (`tmaxclient --save`, `--save-as <the file of the buffer>`, `--command save-buffer`), and by the primitive `(file-save)`. | live, rows "C-3" |
| C-4 | A forced save (`:w!`, `:wq!`, `:x!`, `(save-buffer nil t)`) writes over the changed file, and the buffer then knows the file as it was written: a second change of the file is refused again. | live, rows "C-4"; table, rows "C-4" |
| C-5 | A door which saves and then goes on goes on only when the file was written. `:wq` and `:x`, refused: the editor stays open, the buffer keeps its text, and the sentence of the refusal stays on the status line; when the buffer has no file, nothing is written and the editor stays open, the line saying `Buffer has no associated file`. The gate of `kill-buffer` (M-x `kill-buffer`, then `yes`), refused: the buffer is not killed and keeps its text. `:wa` and `save-some-buffers` count what was written and say, in one sentence on the status line, how many were not written because their file changed and how many have no file (`Saved 1 buffer(s); 1 not saved: its file changed on disk — use :w! to force; 1 with no file`). (Made exact after round 1: F-2, F-3, and two members of the coach: a buffer with no file behind `:wq` and `:x`, and the count of the buffers with no file.) | live: the rows `:wq`, `:x`, `:wa`, `M-x kill-buffer` and `M-x save-some-buffers` of "C-2, C-3" (the line read whole), "C-5 :wa, three buffers", "C-5 save-some, three buffers", "C-5 :wq, no file"; table, row "C-5 :wa with one buffer to write" |
| C-6 | What does not change: a buffer whose file is as the buffer knows it saves; a file gone from the disk is written again; a save under another name (save-as) writes as before; a buffer which knows no time of its file saves as before; a file which was not there at the open and is not there at the save; `:w` right after the open; the row of the gate of `:w` (`test/integration/wq-save-gate.test.ts`) and the playbook `eval-37-file-ops` (refusal after a save, then force). A workspace which is registered and never shown (a clean start) tells nothing: a file of the command line whose buffer has the name of a dated conflicting buffer of that workspace is written by `:w` right after the open. (Made exact after round 1: F-1.) | live, row "C-6"; table, rows "C-6 a buffer which knows no time", "C-6, F-1 the editor of a terminal"; the playbook `eval-37-file-ops` (green: `GRADE/624/logs/green-r2-playbooks.log`); `test/integration/wq-save-gate.test.ts` and `save-chain.test.ts` are red under any private home, on main too (under "Out of this piece"), so they prove nothing here; their rows were green at 04:46 under the HOME of the account, before the fix of round 1 (changed after round 2: F-24) |
| C-7 | A file which was not there when the buffer came to know its path and is there at the save counts as changed: the save is refused, the file of the other program is not written. (Built on Q-1.) | live, row "C-1, C-7"; table, row "C-1, C-7" |
| C-8 | The load. A buffer which a load of a workspace brings knows its file as of the load: a change of the file after the load is refused. A buffer whose record in the workspace holds a date of its file and whose file changed since that date (a buffer C-2 of #504 names at the load) knows its file as CHANGED: a save is refused until `revert-buffer` or a forced save. A buffer of a modified text whose file did not change saves. A workspace shown again does not make its buffers forget what they know. (Built on Q-2.) The name of a buffer reaches T-Lisp as it is, a control character included. (Made exact after round 1: F-4.) | table, rows "C-8"; live, rows "C-8" |
| C-9 | The doors of TypeScript answer as the file was written or not. The RPC `save-file`, refused: an error whose words are those of the refusal. The RPC `command save-buffer`, refused: `success: false` with those words. `(file-save)`, refused: the words on the line and nothing written. `tmaxclient --command save-buffer`, refused: it exits with an error and prints the words. A buffer with no file: the same doors say that nothing was written, as before the piece (`No file to save`; `No filename to save to`; the words `Buffer has no associated file` on the line). (Changed on 2026-12-20 before round 1: the criterion said that the RPC answered a success before the piece for a buffer with no file; the code before the piece threw `No file to save`.) The client exits 1 for every `--command` whose answer is `success: false`, not for `save-buffer` alone, and its usage text says so (Q-9). (Added after round 1: F-8.) | live: the raw requests and the clients of "C-2, C-3", the row "C-9, no file"; table, row "C-9" |
| C-10 | The text says what the code does: the docstrings of `save-buffer`, `kill-buffer`, `quick-save`, `save-file`, `write-file`, `save-all-buffers` and `save-some-buffers` (the reference a person reads with `describe-function`), and the items of the quick start and the entries `:w`, `:w!`, `:wq`, `:wq!` (`:x`, `:x!`) of the table of the command mode in the manual (`docs/tmax/tmax.texinfo`, built into `tmax.info`). | read once, at the end |
| C-11 | The evidence of the end is in the record: the mutation run once, the full unit suite once and the sweep once under the lock, the failures compared with the baseline of main by name, the typechecks. `(record)` | the record, judged once at the end |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The doors of a save which reach the file through T-Lisp `save-buffer` | 18 names; 10 places which call `save-buffer` | `rg 'save-buffer' src/tlisp`: `command-line.tlisp:70,72,84,86` (`:w`, `:w!`, `:wq` and `:x`, `:wq!` and `:x!`), `save.tlisp:56,61,73` (the wrappers `quick-save`, `save-file`, `write-file`; `SPC x s` is bound to `quick-save` at `normal.tlisp:333`), `buffers.tlisp:220` (the gate of `kill-buffer`: `:bd`, `:bdelete`, M-x), `save.tlisp:152` (`save-some-buffers`), `save.tlisp:185` (`save-all-buffers`: `:wa`, `:wsave`, M-x) |
| The doors of a save which wrote from TypeScript, with no check at all | 4 before the piece; 3 ask `save-buffer` after it | `rg 'saveFile' src` before the piece (`1ddbdbde`): `rpc/handlers/editing.ts:66` (the RPC `save-file`: `tmaxclient --save`, `--save-as`), `editing.ts:386` (the RPC `command save-buffer`), `editor.ts:1543` (the primitive `file-save`), `api/bindings-ops.ts:88,102` (the keymap before the core bindings load: `w`, `w <name>`, `wq`). After the piece the first three evaluate `save-buffer` (`saveThroughTlisp` in `editing.ts`; `file-save` when the core bindings are loaded); the keymap before the core bindings load still calls `editor.saveFile` (Q-8) |
| What is not a door of a save | 1 | `write-file-content` (a primitive; measured as D20) |
| The doors of an open (a buffer comes to know a file) | 4 | `rg 'find-file-open\|attachFileBuffer\|applyWorkspaceToEditor'`: `find-file.tlisp:58` (`find-file-open`: `:e`, `open-file`, `revert-buffer`, dired, the links of markdown), `editing.ts:101` (the RPC `open`), `editor.ts:3321` (`openOrCreateFile`, the start of the embedded editor, `main.ts:167`), `server.ts:733` (a load) |
| Where the time of a file is kept and compared | 1 table, 1 writer function, 1 reader | `saved-modtimes`, `save.tlisp`; written by `save-know-file` alone (asked by `find-file-open`, by the RPC `open`, by `save-know-buffers` at the start of the editor and at a load, and by `save-buffer` after a write); read by `save-buffer` alone |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. Posted to the lead on 2026-12-20 as `SAVE624: QUESTIONS FOR THE USER 624`; the piece goes on at
once on the recommended options.

- **Q-1 (asks)** A file which was not there when the buffer came to know its path and is there at the
  save (another program made it). (a) It counts as changed: the save is refused. (b) It is written over,
  as today. Recommended: (a). State: open, built on (a).
- **Q-2 (asks)** What a buffer brought by a load of a workspace knows. (a) Every buffer knows its file as
  of the load; a buffer whose record holds a date of its file and whose file changed since that date (a
  buffer C-2 of #504 names at the load) is refused until `revert-buffer` or a forced save; a record with
  no date cannot tell a file which changed while the daemon was down from a modified buffer whose file did
  not change, and knows its file as of the load. (b) No buffer of a load knows a time (the reload is left
  as today). Recommended: (a). State: open, built on (a).
- **Q-3 (asks)** A way to force a save from a client: `tmaxclient --save` has none. (a) None in this piece:
  the error names `:w!`, as the line of the editor does. (b) A parameter `force` of the RPC `save-file`.
  Recommended: (a). State: open, built on (a).
- **Q-4 (asks)** `:wq` and `:x` when the save is refused. (a) The editor stays open and the sentence of
  the refusal stays on the line; `:wq!` forces. (b) A question with three answers (write anyway; quit
  without saving; stay), as Emacs asks. Recommended: (a): the order says "asked as today's check asks".
  State: open, built on (a).
- **Q-5 (asks)** The same for the gate of `kill-buffer`: (a) the buffer stays alive with its text and the
  sentence of the refusal; (b) the question of (b) above. Recommended: (a). State: open, built on (a).
- **Q-6 (asks)** One piece or two: the load (C-8) can be a second piece. (a) One piece: without it a
  buffer brought back at each start of the daemon stays unprotected, and the issue is not closed for the
  everyday case. (b) Two pieces. Recommended: (a). State: open, built on (a).
- **Q-7** A file touched but not changed (the same text, another time) is refused as today: the time
  alone is compared. Recommended: leave. State: open.
- **Q-8** The keymap before the core bindings load (`bindings-ops.ts`) writes without the check. A daemon
  which fails to load the core bindings exits (`binding-runtime.ts:150-160`), so no daemon a person uses
  writes by that door. Recommended: leave; filed under "Out of this piece". State: open.
- **Q-9 (asks)** The client `tmaxclient --command NAME` exits 1 for every command whose answer is
  `success: false`; before the piece it exited 0 and printed the answer. (a) Keep: a script which reads the exit
  must not take a failure for done. (b) Exit 1 for `save-buffer` alone. Recommended: (a). State: open, built on
  (a). (Added after round 1: F-8.)
- **Q-10 (asks)** A buffer which is NOT modified and whose file changed on the disk: `:w`, `:wq` and `:x` refuse, and the sentence advises `:w!`, which would then write the OLD text of the buffer over the newer file. (a) On a buffer which is not modified those doors write nothing and say that the disk holds the newer text (`revert-buffer` reads it); `:w!` stays the way to write the old text on purpose. (b) As today. Recommended: (a). State: open; NOT built: raised by the grader of round 2 at the bar (F-22), after the loop stopped. (Added on 2026-12-20 after round 2.)
- **Q-11 (asks)** The times are kept by the spelling of the path. A save under another spelling of the file the buffer knows (`tmaxclient --save-as a.txt` where the buffer knows `<folder>/a.txt`) finds no time and writes over the changed file. (a) The path is made absolute (against the folder of the buffer, as what a person types is) before the table is asked. (b) As today. Recommended: (a). State: open; NOT built: raised by the grader of round 2 at the bar (F-21), after the loop stopped. (Added on 2026-12-20 after round 2.)

## Out of this piece

- A file which is not a text (bytes which are not UTF-8) opens as an EMPTY buffer and a save writes over
  it: measured R7 — 9 bytes became `X`. `find-file.tlisp:75` (`read-file-content` answers nil for a binary
  file and the buffer opens as "New file"), `rpc/handlers/editing.ts:138-146` and `editor.ts:3323-3329`
  (a file which cannot be read opens as an empty buffer). A bug of the data of the user.
- The RPC `save-file` with a RELATIVE name (`tmaxclient --save-as a.txt`) writes into the working folder of
  the daemon and the file of the buffer becomes the relative name (`rpc/handlers/editing.ts:66`,
  `editor.ts:3391`). Measured on 2026-12-20: `a.txt` was made in the folder of this checkout.
- `M-x write-file` with no name opens a backtrace: `lambda expects 1-1 arguments, got 0`
  (`save.tlisp:68`). Measured as D19.
- The RPC `open` does not reset the modified flag of the editor: a file opened right after a buffer which
  stayed modified comes up modified (`rpc/handlers/editing.ts:169-176`: the new state is the old one spread).
  Measured on 2026-12-20 by the setup proof of a row of the live file (`f3.txt`).
- `:bd` on a MODIFIED buffer, through keys a client sends one by one, opens no prompt and kills nothing:
  the mode stays `normal`, `minibuffer-active` stays false for a second, and the keys which follow are
  taken by the buffer (`command-line.tlisp:114-115`, `buffers.tlisp:245-255`; measured on 2026-12-20 by
  `GRADE/624/measure/probe-bd.ts`). Through M-x `kill-buffer` the prompt opens. The gate is measured by that door.
- `test/integration/wq-save-gate.test.ts` is red under any private home, on main `c4e17774` too (measured on 2026-12-20 at 06:01): its first row types into the buffer of the start, which is read-only unless the init file of the account is loaded (`Buffer is read-only`). Its second file, `save-chain.test.ts`, has three rows red under a private home on both trees.
- `test/unit/save-as-mode-detect.test.ts`, the row "Editor.saveFile(<file>.md) re-detects markdown-mode — the `:w <file>` path (BUG-77)", is RED on main `c4e17774` itself (run on a disposable copy of main on 2026-12-20 at 04:53: `GRADE/624/logs/save-as-on-main-c4e17774.log`), and red on the branch with the same words: the major mode stays `fundamental`. The piece does not touch `editor.saveFile`.
- Seen and not measured (2026-12-20, the row "a workspace shown again" of the table file on the code before the piece): after `i X` in a buffer brought by a workspace and a switch of workspace away and back, the text written by `:w` was `ORIGINAL`, not `XORIGINAL`.
- `save.tlisp:66` says `write-file` is bound to `SPC f w`; `SPC f` is not a prefix: `Unbound key: SPC f`
  (measured on 2026-12-20).
- The keymap before the core bindings load writes with no check (`api/bindings-ops.ts:78-115`; Q-8).
- A daemon stopped by `--daemon` from a synchronous child did not stay: it printed `listening`, and the
  next call found no socket file (`GRADE/624/measure/measure.ts`, the comment of `editorWithFile`). Seen
  once, not read in the code.

## Where the rest is

- The record of the run: `RECORD-624-save-changed-file.md`.
- The order of the tab: `SAVE624-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, the scripts of the measure): `GRADE/624/` (not committed).
