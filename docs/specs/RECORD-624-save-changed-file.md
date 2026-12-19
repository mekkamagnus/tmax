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
| F-1 | 1 | C-6 | LOW | In the editor of a terminal (a clean start) the saved workspace `default` is loaded and never shown; `startEditor` (`server.ts:1630`) still hands its `restoreChanged` to `save-know-buffers`: a file of the command line spelled like a dated conflicting buffer of that workspace knows its file as `changed` right after the open, and `:w` is refused. | open |
| F-2 | 1 | C-5 | LOW | The live file reads what was said from `*Messages*`, never the line (`(editor-status)` exists): no row shows the sentence of the refusal on the line for `:wq`, `:x` and the gate of `kill-buffer`; a door which refused and then cleared the line would pass. | open |
| F-3 | 1 | C-5 | LOW | The rows of `:wa` and of `save-some-buffers` assert only `not saved` somewhere in `*Messages*`: neither the count nor the reason of the summary is asserted, and no row has one buffer written and one refused. | open |
| F-4 | 1 | C-8 | LOW | `buffersKnowTheirFiles` quotes the names of the buffers with `JSON.stringify`, while the reader of T-Lisp is quoted by `tlispStringOf`: a name with a control character or a lone surrogate is never a member of the list. A name no person gives a file. | open |
| F-5 | 1 | C-9 | LOW | For a buffer with no file the row asserts `No file to save` and `No filename to save to`, not `(file-save)` (nothing written, the words on the line); `tmaxclient --command save-buffer` on such a buffer is in no row. | open |
| F-6 | 1 | C-4, C-6 | LOW | The Evidence of C-4 says `table, rows C-4` and the Evidence of C-6 says `table, rows C-6`; the table file has no row so labelled. | open |
| F-7 | 1 | C-10 | LOW | The manual (`tmax.texinfo:675`) says `since the editor came to know it` where the code and the spec say the buffer; (`:696-697`) says that a save under another name `is not refused`, where the code refuses when a buffer knew that file and it changed. | open |
| F-8 | 1 | outside the criteria | LOW | Every `--command` whose answer is `success: false` now exits 1 (`src/client/cli.ts:610-612`), `kill-buffer` of a buffer which is not there included, which exited 0 before; no row pins it. | open |
| F-9 | 1 | none (a comment) | LOW | Two doc comments are stacked in `server.ts:730-749`: the one which describes `applyWorkspaceToEditor` sits above `buffersKnowTheirFiles`. | open |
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

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
