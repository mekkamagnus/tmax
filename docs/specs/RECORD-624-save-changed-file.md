# RECORD-624 — the record of the run of "A save writes over no file that changed on the disk since its buffer knew it" (#624)

The history of the rounds of `SPEC-624-save-changed-file.md`. A section is added after each round, and a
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
| F-1 | 1 | C-6 | LOW | In the editor of a terminal (a clean start) the saved workspace `default` is loaded and never shown; `startEditor` (`server.ts:1630`) still hands its `restoreChanged` to `save-know-buffers`: a file of the command line spelled like a dated conflicting buffer of that workspace knows its file as `changed` right after the open, and `:w` is refused. | fixed after round 1, closed round 2 |
| F-2 | 1 | C-5 | LOW | The live file reads what was said from `*Messages*`, never the line (`(editor-status)` exists): no row shows the sentence of the refusal on the line for `:wq`, `:x` and the gate of `kill-buffer`; a door which refused and then cleared the line would pass. | fixed after round 1, closed round 2 |
| F-3 | 1 | C-5 | LOW | The rows of `:wa` and of `save-some-buffers` assert only `not saved` somewhere in `*Messages*`: neither the count nor the reason of the summary is asserted, and no row has one buffer written and one refused. | fixed after round 1, closed round 2 |
| F-4 | 1 | C-8 | LOW | `buffersKnowTheirFiles` quotes the names of the buffers with `JSON.stringify`, while the reader of T-Lisp is quoted by `tlispStringOf`: a name with a control character or a lone surrogate is never a member of the list. A name no person gives a file. | fixed after round 1, closed round 2 |
| F-5 | 1 | C-9 | LOW | For a buffer with no file the row asserts `No file to save` and `No filename to save to`, not `(file-save)` (nothing written, the words on the line); `tmaxclient --command save-buffer` on such a buffer is in no row. | fixed after round 1, closed round 2 |
| F-6 | 1 | C-4, C-6 | LOW | The Evidence of C-4 says `table, rows C-4` and the Evidence of C-6 says `table, rows C-6`; the table file has no row so labelled. | fixed after round 1, closed round 2 |
| F-7 | 1 | C-10 | LOW | The manual (`tmax.texinfo:675`) says `since the editor came to know it` where the code and the spec say the buffer; (`:696-697`) says that a save under another name `is not refused`, where the code refuses when a buffer knew that file and it changed. | fixed after round 1, closed round 2 |
| F-8 | 1 | outside the criteria | LOW | Every `--command` whose answer is `success: false` now exits 1 (`src/client/cli.ts:610-612`), `kill-buffer` of a buffer which is not there included, which exited 0 before; no row pins it. | fixed after round 1, closed round 2 |
| F-9 | 1 | none (a comment) | LOW | Two doc comments are stacked in `server.ts:730-749`: the one which describes `applyWorkspaceToEditor` sits above `buffersKnowTheirFiles`. | fixed after round 1, closed round 2 |
| F-10 | 1 (coach) | C-2 | LOW | (The MEMBER-1 of the coach.) C-2 says the line says; in the live file no door had its line read (the rows read `*Messages*`); the line was read by the table for `:w`, `(save-buffer)` and `(file-save)` only. | fixed after round 1, closed round 2 |
| F-11 | 1 (coach) | C-5 | LOW | (The MEMBER-2 of the coach.) Before the piece `:wq` and `:x` on a buffer with no file said `Buffer has no associated file` and quit; now the editor stays open; C-5, C-9, the entry `:wq` of the manual and every row were silent. | fixed after round 1, closed round 2 |
| F-12 | 1 (coach) | C-5 | LOW | (The MEMBER-3 of the coach.) A modified buffer with no file answered `yes` is in neither count of the summary of a bulk save: its reason is said on the way and lost under the summary. | fixed after round 1, closed round 2 |
| F-13 | 1 (coach) | C-9 | LOW | (The MEMBER-4 of the coach.) `tmaxclient --save` on a buffer with no file is in no row (only the RPC is asserted). | fixed after round 1, closed round 2 |
| F-14 | 1 (coach) | C-10 | LOW | (The MEMBER-5 of the coach.) The docstring of `kill-buffer` still says `yes` saves then kills, without the refusal which leaves the buffer alive. | fixed after round 1, closed round 2 |
| F-15 | 1 (coach) | C-10 | LOW | (The MEMBER-6 of the coach.) The comment above the check of `save-buffer` says a buffer knows no time of the path for a save under another name; the code refuses that save when a buffer knew the path. | fixed after round 1, closed round 2 |
| F-16 | 1 (coach) | C-10 | LOW | (The MEMBER-7 of the coach.) The docstring of `save-some-buffers` says file-less modified buffers are skipped; they are asked for and not written. | fixed after round 1, closed round 2 |
| F-17 | 2 | C-10 | LOW | The docstring of `save-some-buffers` says that special buffers are asked for and not written; a special buffer is never a candidate. (Born of the fix of F-16.) | closed after round 2: a text, a commit of its own |
| F-18 | 2 | C-9 | LOW | A write which fails for another reason than the refusal (a read-only file, a folder) throws from `write-file-content`, and `askTlisp` answers `T-Lisp did not run` on the RPC `save-file` and the RPC `command save-buffer`; before the piece those doors answered a success on a failed write. | open at the bar: for the lead to file |
| F-19 | 2 | C-3 | LOW | `(file-save)` writes from a microtask, after the evaluation which called it has ended: a form which goes on after it (another insert, a switch, a quit) writes the later text, another buffer or nothing. No caller in `src`. | open at the bar: for the lead to file |
| F-20 | 2 | C-1 | LOW | In the RPC `open` every failure of `(save-know-file …)` is swallowed with no word, while the same failure in `buffersKnowTheirFiles` is written to the log. | open at the bar: for the lead to file |
| F-21 | 2 | Open: Q-11 | LOW | The table of the times is keyed by the spelling of the path: a save under another spelling of the file the buffer knows finds no time and writes over the changed file. | open at the bar: Q-11 of the spec, not built |
| F-22 | 2 | Open: Q-10 | LOW | A buffer which is not modified and whose file changed: `:w`, `:wq` and `:x` refuse, and the sentence advises `:w!`, which then writes the old text over the newer file. | open at the bar: Q-10 of the spec, not built |
| F-23 | 2 | none (the spec) | LOW | Q-9 was inserted inside Q-8 (born of the fix of F-8). | closed after round 2: a text, a commit of its own |
| F-24 | 2 | C-6 (its Evidence cell) | LOW | The cell named `test/integration/wq-save-gate.test.ts` with no word on its state: its row is red at the head, on main and on the branch. | closed after round 2: a text, a commit of its own |
| F-25 | the mutation run (2026-12-20 07:24) | C-8 | LOW | The row "C-8 a workspace shown again" proved nothing: with two saved workspaces the daemon started on the other one, so `X` was typed into the buffer of `other`, and the buffer of `default` was refused for the reason of the start alone. The mutant M09 (a workspace shown again makes its buffers forget) lived. (Seen and not measured at 04:34 as a typed text lost at a switch: it was this.) | fixed after the mutation run: the row proves the buffer shown before it types, and the daemon starts on the first workspace given; M09 killed |
| F-26 | the mutation run (2026-12-20 07:24) | C-8 | LOW | No row covered a workspace LOADED after the start (a switch to a workspace which was never shown) with a dated conflicting buffer: the mutant M08 (such a buffer is not known as changed) lived. | fixed after the mutation run: the row "C-8 a workspace LOADED after the start"; M08 killed |
| F-27 | the suite of the head (2026-12-20 09:28) | C-2 | MEDIUM | `save-buffer` answered the path alone when it wrote; before the piece it answered the words of the line (`Saved <path>`). The row "#506 … C-2: with NO typed settings …" reads `Saved` in the answer of `(quick-save)` and was red on the branch, green alone on main. | fixed after the suite: the answer of before the piece is kept (nil when it refused); C-2 changed in a commit of its own |
| F-28 | the suite of the head (2026-12-20 09:28) | none (the inventory) | MEDIUM | The two callables of the piece (`save-know-buffers`, `save-know-file`) were not in the list of the callables nor its count: three rows red (SPEC-429 S-3 and S-4, the count of tlisp-repl-393); and the table file constructs an Editor without being on the allow-list of AC12.1. | fixed after the suite: the list, the two counts (1649) and the allow-list with the reason (`38c0e34b`) |
| F-29 | the second walk of the mutations (08:11) | none (the walk) | LOW | The walk ran its rows through a filter of titles: M07 lived although the row added after the first walk kills it. | fixed after the walk: the walk runs its files whole; the third walk killed 23 of 23 |
| F-30 | the chain of the end (09:34) | none (the chain) | LOW | The step of the typechecks did not run: `typecheck.sh` was started without `bash` and the file is not executable ("Permission denied"), and the chain said "0 of 3". | fixed after the chain: the three typechecks ran by hand at `c6f3baee` (3 of 3 at exit 0); the chain calls the script through `bash` |
| | | | | | |

## Measured before round 1

On `1ddbdbde` (the head of the branch, which is the head of main at the start), on 2026-12-20 between
00:16 and 00:37, by `GRADE/624/measure/measure.ts` and `measure-reload.ts`, through the real entry
`bin/tmax` and the real client `bin/tmaxclient` of the checkout, each row on its own private editor
(a home, a temp folder and a socket of its own). Logs: `GRADE/624/logs/measure-1ddbdbde-r2.log`,
`GRADE/624/measure/measure-1ddbdbde-20261219T162802Z.log`,
`GRADE/624/measure/measure-reload-1ddbdbde-20261219T162636Z.log` and `…T163631Z.log`.

The setup of a row D: the file `a.txt` (`ORIGINAL`) is opened by the RPC `open`; another program writes
`WRITTEN BY ANOTHER PROGRAM` into it and puts its time two seconds ahead; the door acts; the disk and the
editor are read. *never* = no save in this editor before the door. *once* = `:w` was made before the other
program wrote. *as opened* = the buffer was not typed into. *typed* = `X` was typed at the head of the
buffer after the open (or after that save). **written** = the file on the disk was written by the door
(its time changed) and the text of the other program is gone. **kept** = the file was not written.

| Door | never, as opened | never, typed | once, as opened | once, typed |
|---|---|---|---|---|
| D1 `:w` | written | written | kept, "File changed on disk since open — use :w! to force" | kept, the same words |
| D2 `:w!` | written | written | written | written |
| D3 `:wq` | written, the daemon is gone | written, the daemon is gone | not written, **the daemon is gone** | not written, **the daemon is gone** |
| D4 `:x` | written, the daemon is gone | written, the daemon is gone | not written, **the daemon is gone** | not written, **the daemon is gone** |
| D5 `SPC x s` | written | written | kept, the words of D1 | kept, the words of D1 |
| D6 `:wa` | no modified buffer: nothing saved, "Saved 0 buffer(s)" | written, "Saved 1 buffer(s)" | nothing saved | kept; the line says the words of the refusal |
| D7 M-x `save-buffer` | written | written | kept, the words of D1 | kept, the words of D1 |
| D8 `:bd`, then `yes` | the keys `yes` fell into the buffer: the row did not reach the gate | the same | the same | the same |
| D9 M-x `save-some-buffers`, then `yes` | no modified buffer: nothing saved | written, "Saved 1 buffer(s)" | nothing saved | kept; the line says the words of the refusal |
| D10 `tmaxclient --save` (the RPC `save-file`) | written | written | **written** | **written** |
| D11 `tmaxclient --command save-buffer` (the RPC `command`) | written | written | **written** | **written** |
| D12 `tmaxclient --save-as <the file>` | written | written | **written** | **written** |
| D13 `tmax -e '(file-save)'` | written | written | **written** | **written** |
| D14 `tmax -e '(save-buffer)'` | written | written | kept, the words of D1 | kept, the words of D1 |
| D15 `tmax -e '(quick-save)'` | written | written | kept, the words of D1 | kept, the words of D1 |
| D16 `tmax -e '(save-buffer nil t)'` (force) | written | written | written | written |
| D17 `tmax -e '(save-all-buffers)'` | nothing saved | written | nothing saved | kept; the line says the words of the refusal |
| D18 `tmax -e '(write-file "<the file>")'` | written | written | kept, the words of D1 | kept, the words of D1 |
| D19 M-x `write-file` with no name | an error (`lambda expects 1-1 arguments, got 0`), a backtrace: not a door | the same | the same | the same |
| D20 `tmax -e '(write-file-content <the file> (buffer-text))'` (a primitive) | written | written | written | written |

One line by measure outside the table:

- **The check of today works after a save made in this editor, and only there.** D1, D5, D7, D14, D15
  and D18 refuse once a save was made; the same doors write the file over when no save was made in this
  editor (`save.tlisp:26-33`: the time is recorded at `save.tlisp:48`, after a save, and nowhere else).
- **Four doors write from TypeScript and never check, not even after a save in this editor:** D10, D11,
  D12 and D13 (`rpc/handlers/editing.ts:66` and `:386`, `editor.ts:1543`, all to `editor.saveFile`,
  `editor.ts:3391`).
- **`:wq` and `:x` after a refusal quit the editor.** D3 and D4, *once*: the file is not written and the
  daemon is gone (its `--ping` answers nothing); in a daemon without a frame the typed text `X` is gone
  with it. Measured again as R5: `daemon alive after :wq: false`.
- **The gate of `kill-buffer` after a refusal kills the buffer.** R6: the buffer typed into, `:w` made,
  the file written by another program, `:bd`, then `yes`: the file is not written and `buffer-list`
  answers `["*scratch*" "*Messages*" "*daemon*"]`. The rows D8 did not reach the gate (the keys `yes`
  were taken by the buffer: `X` and a line break were typed into it); the gate is measured by a row of
  the fixture in round 1.
- **The reload.** R1: a clean buffer brought back by a workspace at the start of the daemon; the file
  was written by another program while the daemon was down; `i X`, then `:w`: written. R2: a modified
  buffer brought back; its file was written by another program while the daemon was down; `:w`: written
  (the text of the other program is gone). R3: a modified buffer brought back; its file was not written
  while the daemon was down; `:w`: written, as it must be.
- **The revert.** R4: the file opened; another program wrote it; M-x `revert-buffer`; another program
  wrote it again; `i X`, then `:w`: written.
- **A file which is not a text.** R7: a file of 9 bytes which are not UTF-8, the RPC `open`: the buffer
  is empty; `i X`, then `:w`: the file holds `X` (1 byte). Out of this piece.
- **`SPC f w` is not a binding.** `Unbound key: SPC f`, although `save.tlisp:66` says it is bound.
- **A relative name to `--save-as`** writes into the working folder of the daemon: `a.txt` was made in
  the folder of this checkout, and the file of the buffer became `a.txt`. Out of this piece.
- **The keymap before the core bindings load** (`api/bindings-ops.ts:78-115`) writes by `editor.saveFile`
  with no check: read, not measured by a client (a daemon which fails to load the core bindings exits,
  `binding-runtime.ts:150-160`).
- **The open at the start of the embedded editor** (`editor.ts:3321`, before the bindings load): read, not
  measured by a client (the embedded editor draws a terminal); its row is in the fixture of round 1.

- **Correction (2026-12-20, 01:10) of the line "The gate of `kill-buffer` after a refusal kills the
  buffer".** R6 was read wrong: in R6 `:w` was made BEFORE the other program wrote the file, so the buffer was
  NOT modified at `:bd` and the gate was not asked at all: an unmodified buffer is killed without a question,
  as designed. What the probes of 01:00 say (`GRADE/624/measure/probe-bd.ts`): (a) a buffer typed into, `:bd`
  through keys a client sends: no prompt opens (the mode stays `normal`, `minibuffer-active` stays false for
  a second), nothing is killed, and the keys which follow are taken by the buffer; (b) a buffer saved, its
  file changed, `:bd`: killed without a question (it is not modified); (c) M-x `kill-buffer`: the prompt
  opens (`mx`, `minibuffer-active` true). That a buffer is killed after a REFUSED save is measured by the live
  file on 2026-12-20 at 01:13: the row "M-x kill-buffer, then yes [saved before, typed into]": the file is not
  written and the buffer is no longer in the editor.
- **The RPC `open` does not reset the modified flag of the editor** (a file opened right after a buffer which
  stayed modified comes up modified): seen by the setup proof of a row of the live file (`f3.txt`, 00:55).
- **A daemon started by the live file stayed alive after a row which failed** (00:44, six daemons): the stop
  of the harness was skipped by a wrong first value of its flag, and the folders were removed under the
  daemons. Ended by their pids after their start times were read (`kill -TERM`, 00:46); the harness stops its
  daemon before anything is removed, and a folder is removed only when the daemon is gone.
Two lessons of the measure itself: a list of 240 names of folders typed by hand in a removal command
missed two (the scripts now remove their own folders, by an operand they check, when their daemon is
gone); and `-e` on a socket whose daemon quit STARTS a daemon, so a row which quits reads nothing but
`--ping`.

## Red before round 1

On `c98556cf` (the code is the code of `1ddbdbde`: the commit adds the spec and the record only), on
2026-12-20 at 01:13, through `bun scripts/run-bounded.ts`:
`bun test test/unit/save-changed-file-624.test.ts` — **4 pass, 4 fail** (40 s). Log:
`GRADE/624/logs/red-624-live-c98556cf-20261220T011318.log`. The three typechecks were not run on this tree:
only `bunx tsc --noEmit --project tsconfig.test.json` was, and it names no error of the live file.

- **Red as meant** (the file of the other program is written over):
  - "C-2, C-3 every door of a save is refused": every row *never saved* of every door is red on "the file on
    the disk"; the rows *saved before* of the four doors of TypeScript (`tmaxclient --save`, `--save-as`,
    `--command save-buffer`, the RPC `save-file`, the RPC `command save-buffer`, `(file-save)`) are red on
    the same check; the rows *saved before* of `:wa`, `save-some-buffers` and `(save-all-buffers)` are red on
    "the summary names what was not saved"; the row *saved before* of the gate of `kill-buffer` is red on "the
    buffer is still in the editor".
  - "C-1, C-7": the open by T-Lisp writes the file over; the revert, the same.
  - "C-8 the load" R1 and R2: the file of the other program is written over.
- **Green on the code of today, as they must stay**: "C-4 a forced save", "C-4 :wq! and :x!", "C-6 what does
  not change", "C-8 the load" R3.
- The table file (`test/unit/save-changed-file-624-table.test.ts`) was not written at that hour.

**The table file, red before the fix (2026-12-20, 04:34).** The tab was parked by the lead between 01:16 and
04:27, then woken. The branch was rebased first on main `c4e17774` (two landings since the base: the tab-name
check and #496; the delta touched `src/editor/editor.ts`, a file of the piece): the three commits are now
`41c21d5a`, `7caf8a05` and `3c071149` (the same subjects; the shas of the record before this line are those
before the rebase). `bun test test/unit/save-changed-file-624-table.test.ts` on `3c071149` — **1 pass, 7 fail**
(10 s). Log: `GRADE/624/logs/red-624-table-3c071149-043359.log`.

- **Red as meant** (the file of the other program is written over, or the door answers a success): the open at
  the start of the editor of a terminal; the RPC `open` (a file there, and a file which is not there yet and
  is made by another program: C-7); the answers of `save-buffer` (it answers the message, not the path or nil);
  a workspace shown again; a buffer whose record holds a date and whose file changed while the daemon was
  down; the doors of TypeScript (the RPC `save-file` answered, the RPC `command save-buffer` a success).
- **Green on the code of today, as it must stay:** "a record with no date: a modified buffer whose file did not
  change saves; a change of the file after the load is refused" (the second half passes because a save was
  made before, which is the check of today).
- Seen in that row and not read: after `i X` and a switch of workspace away and back, the text written by
  `:w` was `ORIGINAL`, not `XORIGINAL` (the typed `X` was not in the buffer when the workspace came back).
  Named under "Out of this piece" of the spec until it is measured.

## Round 1 — 2026-12-20

- **Head:** `d1a9a188`, `docs(specs): SPEC-624 — before round 1: the table file is written; C-5, C-7 and C-9 name the rows which measure them…`. **Grader:** glm-5.4[1m]. The commits of the piece before the round: `1ae40be5` (`fix(save): #624 — a save writes over no file that changed on the disk since its buffer knew it, whatever door asks`, which is the fix), `6797744b` (the live file leaves the buffer of a row not modified), `049ab15d` (the manual), `d1a9a188` (the spec).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 NOT MET; C-6 NOT MET; C-7 MET; C-8 MET; C-9 MET; C-10 MET; C-11 DEFERRED. `GRADE: 8/10`. Nine findings, all LOW: seven by the grader under a criterion or on the text (its findings 1 to 7: F-1 to F-7 in that order) and two outside the criteria (its 8 and 9: F-8, F-9).
- **Evidence the grader read:** `GRADE/624/round-1/SUMMARY.md`: the two files of the piece green at `d1a9a188` (8 pass and 8 pass), the seventeen neighbouring files (309 pass, 1 fail: the row of `save-as-mode-detect` which is red on main `c4e17774` itself), the two playbooks `eval-37-file-ops` and `eval-22-kill-buffer` green, the three typechecks at exit 0.

- **Coach:** glm-5.4[1m], one line by finding, read against the code before the fix; its whole answer is `GRADE/624/round-1/COACH.md`. Its lines, in its order, with what the tab read against the code:
- F-1 | C-6 | LOW | `server.ts:1630` (with `:518-530`; `save.tlisp:39-40`) | CLASS: a list about buffers which are not shown is handed to the door of a load | WRONG: under a clean start the saved workspace `default` is loaded and never shown, and `startEditor` still hands its `restoreChanged` to `save-know-buffers`: a file of the command line whose buffer name is the name of a dated conflicting buffer knows its file as `changed`, and `:w` is refused | DOOR: `startEditor` | CHANGE: hand the list only when the active workspace was shown to this editor, else an empty list | ROW: the table file, the editor of a terminal with a saved `default` whose dated conflicting buffer has that name; `i X`, then `:w` writes. Confirmed: the code at `d1a9a188` passed the list whatever `appliedWorkspaces` held.
- F-2 | C-5 | LOW | `save-changed-file-624.test.ts:387-388` (the reader `:250-255`) | CLASS: the words are read from `*Messages*`, never from the line | WRONG: the rows of `:wq`, `:x` and the gate of `kill-buffer` read `*Messages*`, so a door which refused and then cleared the line passes | DOOR: a helper which asks `(editor-status)`, used right after each door, before `messages` | CHANGE: compare the line with the refusal, whole | ROW: the live row "C-2, C-3", each door. Confirmed.
- F-3 | C-5 | LOW | `save-changed-file-624.test.ts:389` | CLASS: a summary read by one word, not whole | WRONG: the rows assert only `not saved` somewhere; no row has one buffer written and one refused | DOOR: the rows of the live file (the summary itself says what the criterion asks) | CHANGE: read the summary said last, whole; a new row with two modified buffers | ROW: `Saved 1 buffer(s); 1 not saved: its file changed on disk — use :w! to force` whole, the first file written, the second as the other program left it. Confirmed.
- F-4 | C-8 | LOW | `server.ts:751` | CLASS: a name put into code of T-Lisp by `JSON.stringify` | WRONG: the reader of T-Lisp wants `tlispStringOf`; a name with another control character or a lone surrogate is never a member of the list | DOOR: `buffersKnowTheirFiles` | CHANGE: quote the names with `tlispStringOf`, which leaves `editing.ts` for one module both import | ROW: a saved `default` whose dated conflicting buffer has a name holding U+0001; `(save-buffer)` answers nil and the line says the refusal. Confirmed: measured before the row, the reader takes a raw U+0001 in a string (`(length "a<U+0001>b")` is 3).
- F-5 | C-9 | LOW | `save-changed-file-624-table.test.ts:261` | CLASS: a door asked for a buffer with no file in no assertion | WRONG: `(file-save)` and the client `--command save-buffer` on such a buffer are not asserted | DOOR: the row "C-9" of the table file | CHANGE: assert the line after `(file-save)`; a live row for the client | ROW: the line `Buffer has no associated file`; the client exits 1 with `No file to save`. Confirmed.
- F-6 | C-4, C-6 | LOW | the spec, the Evidence of C-4 and of C-6 | CLASS: an Evidence cell names rows which are not there | WRONG: the table file has rows C-1, C-2, C-8 and C-9 only | DOOR: the two cells | CHANGE: write what exists, or add the table rows and keep the cells | ROW: none: a text. Confirmed; the second road was taken.
- F-7 | C-10 | LOW | `tmax.texinfo:675` and `:696-697` | CLASS: a sentence of the manual says another thing than the code | WRONG: `since the editor came to know it`; a save under another name `is not refused` | DOOR: the two sentences | CHANGE: the buffer; refused only when a buffer already knew that file and it changed; build `tmax.info` again | ROW: none: a text. Confirmed.
- F-8 | outside the criteria | LOW | `cli.ts:610-612` | CLASS: a door of a client changed wider than its criterion, with no row and no word | WRONG: the arm `--command` exits 1 for every answer `success: false`; C-9 asks it for `save-buffer` alone | DOOR: the arm `--command` (kept) | CHANGE: write the rule in C-9 and in the line of the usage text | ROW: `tmaxclient --command kill-buffer` exits 1 with `Buffer name required for kill-buffer`; a raw `command kill-buffer` of a name which is not there answers a failure (pinned). Confirmed: read in `cli.ts:602-604`, the client sends no `bufferName`.
- F-9 | none (a comment) | LOW | `server.ts:730-749` | CLASS: a doc comment away from the method it describes | WRONG: the comment of `applyWorkspaceToEditor` sits above `buffersKnowTheirFiles` | DOOR: the two comments | CHANGE: each comment above its method | ROW: none: a text. Confirmed.
- F-10 (MEMBER-1) | C-2 | LOW | the reader of the live file | CLASS: the words are read from `*Messages*`, never from the line (F-2) | CHANGE: the same read in the row of every door and in the rows which read `saidSince` | ROW: the line equal to the refusal after each door. Confirmed.
- F-11 (MEMBER-2) | C-5 | LOW | `command-line.tlisp:87-89` | CLASS: a door which saves and goes on changed for a buffer with no file, with no row and no word (F-8) | CHANGE: the tab chooses and writes it: keep (nothing was written, so the door does not go on) and add the words to C-5 and to the entry `:wq` of the manual | ROW: a buffer with no file, `i X`, `:wq`: the daemon answers, the buffer keeps its text, the line `Buffer has no associated file`. Chosen: keep. Confirmed: before the piece `:wq` on such a buffer quit.
- F-12 (MEMBER-3) | C-5 | LOW | `save.tlisp:223-227` and `:260-264` | CLASS: a buffer asked for and not written, which the summary does not count (F-3) | CHANGE: the tab chooses: a third count with its reason in the summary, or a line under "Out of this piece" | ROW: one modified buffer with no file and `:wa`; the summary whole. Chosen: a third count (`; N with no file`). Confirmed.
- F-13 (MEMBER-4) | C-9 | LOW | the list `refusedDoors` of the live file | CLASS: a door for a buffer with no file in no row (F-5) | CHANGE: a row which hands the client on a buffer with no file | ROW: `tmaxclient --save` exits 1 with `No filename to save to`. Confirmed.
- F-14 (MEMBER-5) | C-10 | LOW | `buffers.tlisp:229-235` | CLASS: a text says what the code did before the piece (F-7) | CHANGE: one sentence in the docstring of `kill-buffer` | ROW: none: a text. Confirmed.
- F-15 (MEMBER-6) | C-10 | LOW | `save.tlisp:68-70` | CLASS: a text says another thing than the code (F-7) | CHANGE: the comment says: nil when no buffer ever knew that path | ROW: none: a text. Confirmed.
- F-16 (MEMBER-7) | C-10 | LOW | `save.tlisp:233-235` | CLASS: a text says what the code did before the piece (F-7) | CHANGE: a buffer with no file is asked for, not written, and said so | ROW: none: a text. Confirmed.
- **Classes:** (A) a door told about buffers it does not show (F-1); (B) a row which reads a weaker witness than its criterion: `*Messages*` for the line, a word for a sentence, no assertion for a door (F-2, F-3, F-5, F-10, F-13); (C) a text which says another thing than the code: the spec, the manual, a docstring, a comment (F-6, F-7, F-9, F-14, F-15, F-16); (D) two spellings of one quoting (F-4); (E) a change wider than its criterion and not written (F-8); (F) a behaviour of the piece not written and not measured: a buffer with no file behind a door which goes on, and behind a bulk save (F-11, F-12).
- **Fix:** by class. (A) `startEditor` hands the list of a workspace only when that workspace was shown to this editor; the table file has the row of the editor of a terminal under a clean start. (B) every door of the live file reads the status line whole, first (`(editor-status)`); the rows which read `*Messages*` read the line too; two rows with one buffer to write, one refused and one with no file read the whole sentence of `:wa` and of `save-some-buffers`; the clients on a buffer with no file and `(file-save)` on one are asserted. (C) the spec: C-5, C-6, C-8, C-9, C-10, the census, Q-9; the manual: the buffer, `:wq` on a buffer with no file, what `:wa` says, a save under another name; the docstrings of `kill-buffer` and `save-some-buffers`; the comment of the check; the two comments of `server.ts`. (D) the names are quoted by `tlispStringOf`, exported from `editing.ts`; the table file has the row of a name with U+0001. (E) C-9 and the usage text of the client say the rule; the live file pins `kill-buffer` by the client and by a raw request. (F) chosen and written: `:wq` and `:x` stay open on a buffer with no file (C-5, the manual, a row); the summary of a bulk save counts the buffers with no file (C-5, two rows). The commits: `f2fab8b9` (`fix(save): #624 — round 1 (8/10): a workspace which is registered and never shown tells nothing…`), `a9f2d975` (`docs(tmax): #624 — round 1: the manual says the buffer…`), and the commit of the spec and of this record which follows them. The rows which needed a fix were seen red on a disposable copy of `5ed6be6f` with the two files of the piece as they are after the fix: 21 pass, 4 fail, the four being the rows of F-1, F-4 and of the two summaries (`GRADE/624/logs/red-624-round-1-rows.log`).
- **Tokens (bytes / 4):** prompt 11523, spec 3615, verdict 1597, coach 0 (the prompt of the coach: 33348 bytes).
- **The neighbours after the fix (a line added on 2026-12-20 at 06:25):** the seventeen files which touch a door of the piece ran on the branch (`608ab79d`) and on a disposable copy of main (`c4e17774`), under the same private settings and with the private home made clean before each group (`GRADE/624/related-tree.sh`, `compare-trees.ts`): 5 rows red on BOTH trees and none on the branch alone (`GRADE/624/logs/related-r2-SUMMARY.txt`). The five: four rows of `save-chain` and `wq-save-gate`, red under any private home (the test needs the init file of the account: `Buffer is read-only`; measured on the copy of main at 06:01), and the row of `save-as-mode-detect` which is red on main. The load of the machine was 50 to 95 during these runs (the suite of the lead and the baseline of main of another tab under the lock): three lines of a timeout on the branch and four on main. A first run of these files at 04:46 (with the code before the fix of round 1, under the HOME of the account, when the load was low) had 309 pass and that one fail.
- **A lesson of the tab (06:00):** the private home of the tab was polluted: a row with a frame saved a workspace there (`default.json`, 05:57), and the next editor which started under that home restored it. Every test command of the tab now makes that home clean first (`private.sh`).

## Round 2 — 2026-12-20

- **Head:** `a59dde14`, `docs(specs): SPEC-624, RECORD-624 — the neighbours after the fix of round 1, compared by name…`. **Grader:** glm-5.4[1m]. The commits since round 1: `f2fab8b9` (the fix of round 1, with its rows), `a9f2d975` (the manual), `608ab79d` (the spec and the record), `a59dde14` (the neighbours compared by name).
- **Verdict:** the rows carried: F-1 to F-16 all closed. C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 MET; C-10 MET; C-11 DEFERRED. `GRADE: 9/10`: every criterion is met and what remains is LOW. Eight findings (the findings 1 to 8 of the grader: F-17 to F-24 in that order); two of them are points for Open (F-21, F-22). The loop stops at this 9.
- **Coach:** none (a round at the bar: the loop stops at the first 9).
- **Classes:** a text born of a fix (F-17, F-23, F-24); a failure whose words or whose silence are not those of what happened (F-18: `T-Lisp did not run` said of a write which failed; F-20: a failure swallowed with no word); a change in the time of a write (F-19); two points which the letter of the goal asks and the criteria do not (F-21, F-22).
- **After the bar (2026-12-20, about 06:50):** the three findings of text were closed in commits of their own, which change no row and no behaviour: the docstring of `save-some-buffers` (F-17), the place of Q-9 under Q-8 and the cell of C-6 (F-23, F-24). The two points for Open are written under Open of the spec as Q-10 and Q-11, with their recommended options, and NOT built: the loop stopped at the 9. F-18, F-19 and F-20 are left open for the lead to file: they change code. No grader read the head after these commits of text: the chain of the end (the mutation run, the suite, the sweep, the typechecks) is what runs on it.
- **Tokens (bytes / 4):** prompt 17985, spec 4249, verdict 1720, coach 0.
- **The first walk of the mutations (07:24 to 07:35, under the lock, on `7bd84e26`):** 23 mutants, 21 killed; M08 and M09 lived (`GRADE/624/mutations/landing/TABLE.md`). The chain stopped before a suite ran. Probed in a disposable copy: under M09 with the row set up right, `:w` wrote `XORIGINAL` over the file of the other program (the buffer had forgotten); the code of the piece is right in both cases (measured on the original code: a workspace loaded after the start keeps the time of its buffers, and a dated conflict of that workspace is refused). The two rows were repaired and added (``test(save): #624 — the mutation run found two rows which proved nothing…``), and each mutant was seen to die by its row. The walk runs again: once whole.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. Written on 2026-12-20 at 11:10, from the
logs. The head which lands is `ac7143ae` (on main `75ebdd5c`). The lock of the machine was taken four times for
this chain: the first three did not end whole, and each stop is told with its cause; what ran ONCE and WHOLE ran
on the head which lands.

- **Mutations: 23 of 23 killed** at `ac7143ae`, 09:53 to 10:13 under the lock, the files of each mutant run whole
  (no filter of title). Log: `GRADE/624/landing/mutation-walk.log`; the table:
  `GRADE/624/mutations/landing4/TABLE.md`. The walks before: `mutation-walk-1.log` (07:24, on `7bd84e26`: 21 of 23;
  M08 and M09 lived by rows which were missing or proved nothing: F-25, F-26, repaired in `e2955e36`);
  `mutation-walk-2.log` (08:11, on `c6f3baee`: 22 of 23; M07 lived by a filter of titles: F-29);
  `mutation-walk-3.log` (08:46, on `c6f3baee`: 23 of 23). After the third walk the answer of `save-buffer` was put
  back (F-27) and one text of a mutation was repaired for it (M13, M21).
- **Full unit suite:** 9349 pass, 23 fail, 14 skip, 1 todo: 9387 tests across 474 files, 20 m 30 s, at `ac7143ae`
  in the copy `/tmp/s624/land-branch` under the short private folder. Log: `GRADE/624/landing/suite-branch.log`.
  Compared with the baseline of main `75ebdd5c` BY NAME (`GRADE/624/landing/compare-ac7143ae.log`): **17 as on main,
  6 new, 2 gone**. The 6 new, each run alone on a detached checkout of main (`alone --tree`): all green there, and
  none is a finding of the piece:
  - `capture meta … P2-6: git is asked from the root`, `P2-6: readCommitFromGit answers the short commit`,
    `P2-6: tmaxCommit answers, on every call, the same commit`, and `daemon capture … P2-1, P2-6, P2-8`: the suite ran
    in a copy made by `git archive`, which has no `.git`. The three rows of P2-6 pass alone in a git tree on the
    branch (4 pass) and on the checkout of main (4 pass), 11:06.
  - `#361 tier 1 … copy-file: two prompts copy, original survives; tilde destination works`: the row copies to
    `~/tmax-u2-copy-dest.txt` and the private home of the chain held that file from the suite before (dated 09:14,
    read at 10:49 in `/tmp/s624/home`). The file alone on the branch, the home clean: 34 pass
    (`GRADE/624/logs/landing-361-alone.log`).
  - `#497 … tab-follow-cut`: the client of the terminal in a pseudo-terminal; it passes alone on the branch and on
    the checkout of main (`GRADE/624/logs/related-r3-SUMMARY.txt`: no row of #497 red on either tree).
  The 2 gone: two rows of #374 and #426, red on main and not on the branch.
- **The suite before (kept under the name of its head):** `suite-branch-c6f3baee.log`: 9342 pass, 30 fail; 14 new
  against the same baseline; five were regressions of the piece, fixed before the head which lands: four of the
  inventory (F-28) and the answer of `save-buffer` (F-27). The other nine are among the six above and rows of the
  client of the terminal which pass alone.
- **Sweep: 62 passed, 2 failed** at `ac7143ae`, 6 m 06 s (`GRADE/624/landing/sweep-branch.log`): the playbooks
  `eval-27-eval-last-sexp-buffer.yaml` and `eval-47-tabs-viewport-misc.yaml`. The same two fail on a disposable copy of
  main `c4e17774` under the same private settings: 0 passed, 2 failed, the same words
  (`GRADE/624/landing/sweep-main-two.log`). The sweep on `c6f3baee`: the same 62 and the same 2.
- **Typechecks: src, test, whole: exit 0** at `ac7143ae` (`GRADE/624/logs/typecheck-landing-ac7143ae.log`). The step
  of the chain refused twice: its script is not executable (F-30), then its log of the run by hand was there
  already; the three ran by hand each time (at `c6f3baee` too: 3 of 3).
- **The two files of the piece at `ac7143ae`:** live 12 pass (`GRADE/624/logs/landing-live-2.log`), table 14 pass
  (`landing-table-2.log`).
- **The rebase before the push (11:07):** main had moved from `75ebdd5c` to `4645678b` (22 commits: #564 and #634; no file of the piece among them, read by `comm` of the two lists). The 21 commits of the branch were rebased on it: their subjects are those named above, their shas changed; the tree of the head differs from the tree of `ac7143ae` (where the walk, the suite and the sweep ran) only by those 22 commits of main. On the rebased head: the live file 12 pass (`GRADE/624/logs/landed-live.log`), the table file 14 pass (`landed-table.log`), the three typechecks at exit 0 (`typecheck-landed.log`), the check of the content of the range at exit 0 (`GRADE/624/landing/check-content-rebased.log`).
- **Landing:** main `d151aa4d`, grade 9 at round 2 (`git push origin issue-624:main`, a fast-forward from `4645678b`, 2026-12-20 at 11:10). The comment on the issue: written after this line; its link is in the papers of the tab (`GRADE/624/landing/comment-issue.md`).
