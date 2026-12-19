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
