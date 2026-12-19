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

Two lessons of the measure itself: a list of 240 names of folders typed by hand in a removal command
missed two (the scripts now remove their own folders, by an operand they check, when their daemon is
gone); and `-e` on a socket whose daemon quit STARTS a daemon, so a row which quits reads nothing but
`--ping`.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
