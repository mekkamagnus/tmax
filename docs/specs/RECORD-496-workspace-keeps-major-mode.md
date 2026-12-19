# RECORD-496 — the record of the run of a saved workspace keeps the major mode of its buffers (<issue #496>)

The history of the rounds of `SPEC-496-workspace-keeps-major-mode.md`. A section is added after each
round, and a line by finding in the table; nothing that is written is reworded, but for the Status of
a finding, which each round brings up to date. A correction is a new line that says what it corrects.
This file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|

## Measured before round 1

Every fact is from the head `1ddbdbde` (`main` at the start of the branch), with no change of the
source. The folder is `GRADE/496/` (not committed).

- **M1, the measure through a real client** (`GRADE/496/measure/measure.test.ts`, the report
  `GRADE/496/measure/report.txt` and the log `GRADE/496/logs/measure-8.log`; a real daemon started
  by the entry `bin/tmax` on a private socket, a private temp folder and a private home, typed in
  `GRADE/496/private.sh`; the client of the terminal in a pseudo-terminal of 110 by 32; the screen
  read on the client and by `-e`). The REPL was opened by its keys (`SPC ; tlisp-repl`) and `(* 6 7)`
  was typed at its prompt: the mode line says `[tlisp-repl]`; `gg` then `A` gives `--INSERT--` with
  the cursor `L3 C8`, the end of the prompt.
- **M2, a shell and comint** (the same report): `(shell-start)` puts the EDITOR in the mode
  `terminal`; the current buffer does not change and the list of the buffers has no buffer of the
  shell: nothing of a shell is in a workspace. `(run-node)` gives the buffer `*node-repl*` in the
  mode `fundamental`. After `(comint-kill "*node-repl*")`, `(comint-list)` still names it.
- **M3, the buffers and their modes before the save** (`buffer-list-details`, name, file, mode):
  `*scratch*` `markdown` (by hand); `*tlisp-repl*` `tlisp-repl-mode`; `*Dired*` `dired`, its file
  the folder it lists; the buffer of `notes.txt` `lisp` (by hand), named by its path; the buffer of
  `a.md` `markdown` (the mode of its file), named by its path; `*node-repl*` `fundamental`.
- **M4, the file the save wrote** (`(workspace-save)` with the frame of the client connected): no
  entry of a buffer has a `majorMode` — the fields are `name`, `filename`, `content`, `modified`,
  `cursorLine`, `cursorColumn`, `minorModes`, `lighters`, `fixedLines`, `fixedPrefixColumns`, and
  for the REPL `faces` and `languages`; the workspace itself has `currentMajorMode=tlisp-repl-mode`.
- **M5, road A (the daemon stopped by `tmax --stop`; a NEW daemon; a new client):** every buffer is
  in `fundamental` (8 buffers), the first screen of the client included. In the REPL `A` gives
  `--INSERT--` at `L1 C15`: the append of vim at the end of the first line, not the prompt. In
  `*Dired*` the key `d` marks no entry (an operator of vim, which waits); in `*scratch*` the keys
  `] h` move the cursor nowhere. `a.md`, reached by a switch to its name only, stays `fundamental`.
- **M6, road A after `tlisp-repl`:** the buffer `*tlisp-repl*` alone is in `tlisp-repl-mode` again;
  the seven others stay in `fundamental`.
- **M7, road B (one daemon: `workspace-new "away"`, `workspace-switch "away"`, then
  `workspace-switch "default"`; a new client):** the buffers WITHOUT a file keep their mode
  (`*scratch*` `markdown`, the REPL `tlisp-repl-mode`), and so does the buffer whose name IS its
  file (`notes.txt` `lisp`); `*Dired*` and `a.md` come back in `fundamental` — by
  `buffer-list-details`, and on the mode line right after a switch to the name. The same with the
  client kept connected across the switch (the switch asked by the stateless door).
- **M8, road B, in `*Dired*`:** after the key `g` the mode is `dired` again, and `d` marks the
  entry. `g` is bound to `dired-refresh` by the keymap bound to the buffer by its name
  (`src/tlisp/core/commands/dired.tlisp:773`), which is state of T-Lisp under the name of the buffer
  and which the daemon kept; `dired-render` sets the mode again (`:204`). Not on road A: a new
  daemon has no keymap of the buffer.
- **M9, the probe in a process** (`GRADE/496/probe/keys.test.ts`, `GRADE/496/logs/probe-keys-2.log`;
  one editor, a workspace exported and applied again): the keys of the states of the editor are
  `filename ?? name` (`/tmp/x/notes` for `*Dired*`, `/tmp/x/a.md` for `a.md`); the export writes the
  states under the NAME; after the apply the editor's states are under the name, and `*Dired*` and
  `a.md` are in `fundamental`; the export which follows writes `fundamental` for them: lost for
  good from the workspace in memory. The keys `gg` and `j` bring nothing back there (M8 is the
  keymap of the buffer, which this probe has none of).
- **M10, the census by count:** 103 `key-bind` which name a major mode, in 9 files; 20 calls of
  `buffer-set-keymap` in 16 files; 2 writers of the data of a workspace, 3 readers; the tests which
  read the mode of a saved buffer: 5 files, and none pins the absence of the field in a file.
- **M11, the runs of the measure which are not evidence:** `measure-1` (the setting of the socket
  named a folder: `listen EADDRINUSE`, no daemon); `measure-2` (an edit of the wrapper glued two
  settings into one word, `TMAX_SOCKET=…skTMPDIR=…`: the guard of the launcher refused the call and
  nothing started; the command line was read in the log and the wrapper repaired); `measure-3`
  (the keys of the switch typed while the REPL was in the insert mode); `measure-4` (the client of
  road A was left connected through road B: two frames; the runner ended them); `measure-5` and
  `measure-6` (the same measure, before the question of M8 was asked); `measure-7` (a request with
  a protocol version typed by hand: 1 where the daemon speaks 2). `measure-8` is the evidence.
- **M12, a daemon applies the workspace before its modes are registered** (read in the code and
  measured by the first run of the row C-10 of the live file, `GRADE/496/logs/red-1-live.log`):
  `startEditor` (`src/server/server.ts:1582-1591`) calls `initializeWorkspaces` BEFORE
  `ensureCoreBindingsLoadedPublic`. So at the START of a daemon the detection of the mode of the file
  of the buffer shown (`I4`) finds no registered mode: a file buffer which is the buffer shown comes
  back in `fundamental` too, in a workspace without a saved mode. In a process, where the modes are
  registered before the `applyWorkspace`, the same detection gives `markdown` to that buffer (the row
  C-4 of the table). The criterion C-10 and the design say so since.

## Seen red on the code of main

The code before the change is `main` `1ddbdbde` (the source unchanged under `a12b4f9d`, the commit of
the spec). Each file was run alone, through `GRADE/496/private.sh` (so through
`scripts/run-bounded.ts`, with the private settings of the tab).

- **R1, the table** (`test/unit/workspace-major-mode-496.test.ts`, 7 rows;
  `GRADE/496/logs/red-3-table.log`): 7 fail, each on the assertion of its criterion, read where
  each stops. C-1, line 118: the data gives `text` for the REPL — the mode of the METADATA, not the
  `tlisp-repl-mode` of the states. C-2, line 162: `[false, false]` — a change of the mode alone
  changes neither the write nor the hash. C-3, line 183: after the way back in one editor `*Dired*`
  and `alias.md` are in `fundamental`. C-3, line 200: the states come back under `a.md` and
  `notes.txt`, and nothing under the file they share. C-4, line 216: `markdown` where `lisp` was
  saved for the buffer shown. C-9, line 267: the name of the unknown mode is not in the data again.
  C-11, line 281: `majorMode` is `text` beside the fixed lines of the REPL.
- **R2, the live file** (`test/unit/workspace-major-mode-live-496.test.ts`, 7 rows;
  `GRADE/496/logs/red-4-live.log`, 1 minute 38 s): 4 fail and 3 pass. C-5 road A, line 267: the file
  the exit of the daemon wrote has no `majorMode` for the REPL. C-8 road A, line 323: after the new
  daemon the four buffers are in `fundamental`. C-8 road B, line 348: right after the way back
  `*Dired*` is in `fundamental`. C-7 road A, line 526: the first screen of the new client says
  `[fundamental]`. The three which pass are GUARDS, true before the change: C-6 road B (the mode of
  the REPL in the memory of one daemon), C-7 road B (the same by the client of the terminal), C-10
  (a workspace saved before the piece).
- **The runs before are not the evidence:** `red-1-table.log` (the premise of the first row of C-3
  stopped on a defect of the ROW: its reader of a hashmap took the keys of the map for values; they
  are plain strings); `red-1-live.log` (C-8: `*scratch*` is read-only in a daemon — the buffer set by
  hand is `*draft-496*` since; C-10: the row expected the mode of the file for the buffer shown at
  the start of a daemon: false, M12); `red-2-live.log` (C-8 and C-10: `*scratch*` was in the list
  of the buffers, and the order of two names was typed wrong); `red-3-live.log` (C-10: the REPL was
  the buffer shown when the workspace was captured, for `tlisp-repl` had been run; the row goes back
  to the file buffer before the switch).
- **Green on the tree with the change, after the red:** `green-4-table.log` (7 pass) and
  `green-1-live.log` (7 pass, 1 minute 49 s). Three runs of the table before it stopped on defects
  of the rows (`green-1` to `green-3`): `"majorMode" in entry` on the data IN MEMORY, where the key
  is there with `undefined` as it is today (the row reads what is WRITTEN, through JSON, since); and
  the count of the buffers of a workspace saved before (the reader adds `*scratch*`).

## Incidents on the way (before round 1)

- **I1 (2026-12-20, 00:10).** An edit of the wrapper of the tab glued two settings into one word
  (`TMAX_SOCKET=…skTMPDIR=…`). The guard of the launcher refused the call and nothing started
  (learnings, RFC-057: the three settings are typed one by one). The command line was read in the
  log of the run, and the wrapper repaired.
- **I2 (2026-12-20, 01:00).** The script `typecheck.sh` of the tab of #498 was run from the papers of
  that tab as it was. Its ROOT names a worktree which the lead had removed. Its `mkdir -p` made an
  empty tree, `tmax.wt-498/GRADE/498/logs`, with one log in it, and the three typechecks failed on
  nothing. The tree was read (that one file alone was in it) and removed at once by EXACT names: the
  file by `/bin/rm -f`, the four empty folders by `/bin/rmdir`. No worktree was there, and nothing of
  another tab was touched. Since: a script of another tab has its root typed inside; it is read and
  copied with the paths of THIS tab (`GRADE/496/typecheck.sh`), never run in place.
- **I3 (2026-12-20, 01:17).** The private HOME of the tab is the HOME of every test command
  (`GRADE/496/private.sh`). Rows of other pieces which start a daemon in a process write
  workspaces there (`ranges-495-*`, `prefix-moved-to`, `default` with a REPL in it). The second run
  of the neighbours read them: two rows of #495 were red for a workspace "already there" and for a
  REPL which came back with the transcript of the run before. The home was put back by
  `GRADE/496/clean-home.sh` and the file ran whole (18 pass). Since: the home is clean before a
  batch of files which did not make their own folders.
