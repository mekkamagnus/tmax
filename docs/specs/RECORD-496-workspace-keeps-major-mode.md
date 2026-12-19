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
| F-1 | 1 | C-4 (Q-7) | LOW | The spec said, under "Out of this piece", that the rules of indentation of a mode are lost "on every road, even in one daemon": not exact for the buffer shown with a file on road B. Before this piece `I4` detected the mode of its file again at every bring-back in a daemon which has its modes, and set that mode again with its hook, its language of the syntax and its rules. Since this piece the detection is skipped when a mode came back: that buffer keeps the name of its mode and is not activated again (`src/editor/editor.ts`, the end of `applyWorkspace`). Said once, as Q-7. | fixed after round 1, not graded again |
| F-2 | 1 | C-1 | LOW | When a state says `fundamental` and the metadata names a mode, `majorModeToData` writes the mode of the metadata; the design said "the states win" and no row read the case (`src/core/contracts/workspace.ts`, the helper; the table, C-1). | fixed after round 1, not graded again |
| F-3 | 1 | C-6 | LOW | On road B `major-mode-get` was read only after keys were pressed: with no key pressed, the state of a frame alone was read (the live file, C-6). | fixed after round 1, not graded again |
| F-4 | 1 | C-9 | LOW | "The mode line says its name" was read by no row; in the buffer of the unknown mode only the line of the cursor was compared, not its column (the table, C-9). | fixed after round 1, not graded again |
| F-5 | 1 | C-11 | LOW | The row C-11 read the data written alone: no buffer was made again by `applyWorkspace` with its minor modes read; the minor modes of a file buffer after an apply were read by no row of the piece (the table, C-11 and C-3). | fixed after round 1, not graded again |
| F-6 | 1 | C-11 | LOW | A text of the spec: for a buffer whose name is not its path the minor modes come back too since the change (they were lost with the major mode, under the key nobody read); the design did not say it (`src/editor/runtime/workspace-runtime.ts`, `reconcileWorkspace`). | fixed after round 1, not graded again |
| F-7 | 1 | C-12 | LOW | The entry `major-mode-set` of the reference said "the hook runs here alone": `major-mode-auto-detect` runs the hook as well (`src/editor/api/major-mode-ops.ts`, `activateConfig`). | fixed after round 1, not graded again |
| F-8 | 1 | C-11 | LOW | `GRADE/496/alone.sh` wrote the exit of `private.sh` as "the exit" of a file (0 whatever the test answered): "0 not at exit 0" was false for five files of the first two calls. And the two failures of `chore44-baseline-inventory` were "compared with main at the end" with no log of main. | fixed after round 1, not graded again |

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
- **R3, the row of the manual** (C-12, `GRADE/496/logs/red-5-manual.log`): red on the manual of
  `main` (the two files of the manual put back from `HEAD` for the run, and the new ones put in
  their place after, compared byte for byte): line 314, no sentence says that a buffer brought back
  by a workspace is in its major mode again.
- **R4, the row of the move of a window** (C-3, the live file, `GRADE/496/logs/red-5-move.log`): red
  on the source of `main` (the five files of the source put back from `1ddbdbde` for the run, and
  the tree put in its place after, compared file by file): line 377, after the move the buffer is
  in `fundamental` in the memory of the daemon.
- **The neighbouring files, one at a time** (`GRADE/496/alone.sh`; a summary by call under
  `GRADE/496/logs/`):
  - `neighbours-1` (20 files at `002f7b11`, the first change): 17 whole. `ranges-travel-495`: its
    row C-12 red because the manual was being edited while the file ran (the new sentence said
    "saved before" too, which the row of #495 counts; it says "from before" since).
    `workspace-keep-saved-text-504`: 63 pass, 1 fail — the row of its C-11 which sets a mode in the
    METADATA alone and reads it in the file (`:1792-1794`): the first change read the states alone.
    A row of #504 may not turn red: the metadata stayed a source, after the states (`8b9b5eed`).
    `chore44-baseline-inventory`: 5 pass, 2 fail (the two rows of the frozen inventory; compared
    with `main` at the end).
  - `neighbours-2` (20 files at `ded01ea6`, the helper of `8b9b5eed` in the tree):
    `workspace-keep-saved-text-504` 64 pass. `ranges-travel-495`: 16 pass, 2 fail — the private HOME
    of the tab held workspaces which rows of #495 had written in the run before (the incident I3);
    the 18 others whole, the files which read the manual included.
  - `neighbours-3` (4 files at the final tree, the home clean): `ranges-travel-495` 18 pass,
    `fixed-lines-393` 39, `tlisp-repl-393` 25, `repl-colour-490` 38.
- **Green at the tree before round 1:** the table 8 pass (`green-6-table.log`); the live file 8 pass
  (`green-3-live.log`, 2 minutes 10 s); the three typechecks exit 0 (`typecheck-5.log`).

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
- **I4 (2026-12-20, 02:01).** A run named `red-7-c3` was not red: the five files of the source
  were not swapped (their names were in a variable which zsh does not split — learnings, RFC-057),
  and the row ran on the fixed tree. The log is kept under a name which says so
  (`void-red-7-c3.the-source-was-not-swapped-a-variable-was-not-split.log`); the five files were
  then put in place one by one, by their names typed in five commands (`red-9-c3.log`).

## The rows changed after the 9 of round 1, seen red on what they replace

The fixes of the eight LOW findings of round 1 were made AFTER the 9 and are not graded again
(`rules/specs.md`: a finding of a 9 is closed in the piece or filed). What they added which can be
red was seen red on what it replaces.

- **R5, the row C-3 with the buffer made again** (`GRADE/496/logs/red-9-c3.log`; the five files of
  the source put back from `1ddbdbde` one by one, and put in place after, compared file by file):
  red at line 199, the modes after the way back in one editor (`*Dired*` in `fundamental`), before
  the row reaches the buffer made again with its minor mode, its fixed line and its face. That
  assertion is killed by a mutant of its own in the walk (M18: the reconcile gives no minor mode).
- **R6, the row C-12 on the entry before its correction** (`GRADE/496/logs/red-8-c12.log`; the
  `tlisp.texinfo` of `HEAD` put in the tree for the run, and the new one after, compared): red on
  the words "the hook runs here alone".
- **The rows C-1 (a state which says `fundamental`), C-9 (the mode line and the column of the
  cursor) and C-6 (road B, before any key) add reads of what was already true before the change:
  they pass on `main` and stay guards; their mutants are in the walk (M20 for C-1).**
- **A correction of the summaries of the neighbouring files (F-8):** their column "exit" is the exit
  of `GRADE/496/private.sh`, which is that of its last read. The exits of the tests are the lines
  `exit N` of their logs. `alone.sh` reads that line since. And `chore44-baseline-inventory`, run
  alone on a disposable copy of `origin/main` `3e221b75`
  (`alone-main-chore44-baseline-inventory.log`): 5 pass, 2 fail, the same two rows as on the branch.
- **Green after the fixes:** the table 8 pass (`green-8-table.log`); the live file 8 pass
  (`green-4-live.log`, 5 minutes 33 seconds under a load of 52: another tab held the lock with a
  suite of main); the three typechecks exit 0 (`typecheck-6.log`).

## Round 1 — 2026-12-20

- **Head:** `3333c2d1`, "docs(specs): RECORD-496 — the rows of the manual and of the move seen red on
  main". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 to C-12 MET; C-13 and C-14 DEFERRED. `GRADE: 9/10`. Eight findings, all LOW
  (`GRADE/496/round-1/grade.md`). What it read and found holding: the change in its five files; the
  `.info` with the phrases of the row C-12 (its two NUL bytes are those of `main`); it read `SPC d d`
  in the code and not by a measure (`dired-render` sets the mode and the keymap again).
- **Coach:** none (a round at the bar has no coach). Its whole answer is `GRADE/496/round-1/grade.md`.
- **Classes:** (1) a sentence of the spec or of the reference wider or narrower than the code (F-1,
  F-2, F-6, F-7); (2) a row which does not read all that its criterion says (F-3, F-4, F-5); (3) a
  tool of the evidence which answers what it did not read (F-8).
- **Fix:** after the 9, not graded again. `82d3663f` (the class 1 in the reference: F-7, with the
  `.info` and the words of the row C-12), `88e8e7e8` (the class 2: F-2 to F-5, and the operand of
  the removal of the folders of a row compared with what the row made), the commit of this record
  (the class 1 in the spec: F-1, F-2, F-6; and the record of the class 3, F-8). One departure from
  the findings: F-1 asked to tell the lead that Q-7 carries a consequence; it is written under
  "Out of this piece" of the spec, for the lead.
- **Tokens (bytes / 4):** prompt 18231, spec 6516, verdict 1373, coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. The chain ran UNDER THE LOCK
of the machine on 2026-12-20 from 02:38 to 03:17 (`GRADE/496/landing/chain.log`; queued at 02:06
behind the baseline of main of the lead and a suite of another tab; the lock read before and while
it ran: ONE holder). The head it ran on is `54f66e06`.

- **Full unit suite:** ONCE on the head `54f66e06`, in the disposable copy `/tmp/s496/land-branch`
  under the short folder `/tmp/s496` (`GRADE/496/landing/suite-branch.log`, 25 minutes 36 seconds):
  9355 rows in 472 files — 9311 pass, 29 fail, 14 skip, 1 todo. **Compared with the baseline of
  main `1ddbdbde` BY NAME** (`bun scripts/main-baseline.ts compare`, the baseline made by the lead
  on 2026-12-20 at 02:17: 9339 rows, 9304 pass, 24 fail): 20 as on main, 9 new, 4 gone.
  - **Each of the nine run alone on a checkout of main at `1ddbdbde`**
    (`bun scripts/main-baseline.ts alone GRADE/496/landing/suite-branch.log --tree /tmp/s496/main-tree`;
    `GRADE/496/landing/alone-main.log`): one red there too — `BUG-16 … server-daemon-hardening:
  all tests pass under 150s guard` (as on main, alone); eight green alone on main.
  - **The eight, read one by one:** four rows of the capture (`capture-meta-411`: three rows P2-6
    which ask git for the commit of the tree, and "the page of a live editor") failed in the copy in
    14 to 85 milliseconds at their reads of git: the copy is made by `git archive` and has no
    `.git`. Alone on the head under the same short folder (`alone-head-shorttmp-*.log`):
    `capture-meta-411` 38 pass, `daemon-capture-parity` 3 pass; on main alone, the same. Three rows
    of #497 (the real client of `hscroll-497-client`: `tab-follow-cut`, `tab-ts4-zl`,
    `tab-wrap-after-g$`) are red with their file under the load of the machine (112 at that hour)
    and green alone by their name on the head (`alone-head-497-three.log`: 3 pass); two other rows
    of that file are red on main and not here. **One was real and is closed:** the row C-14 of #502
    (`daemon-call-guard-scripts`): the live file of this piece names the entry `bin/tmax` in a
    string and was not classed in its table. It is classed since (`4a1c7f29`, the way `settings`, as
    the live file of #504; the census of SPEC-502 counts seventeen callers): the file 11 pass
    (`neighbours-4`).
  - **A run alone which is not evidence:** `alone-head-new-*.log` (03:22): the two files of the
    capture red on the head by "Socket … never appeared". The cause is the LENGTH of the private
    temp folder of this tab (41 bytes), under which the daemon of that row does not come up: the
    same file fails the same way on the checkout of main under that folder
    (`alone-main-hand-longtmp-capture-meta-411.log`: 29 pass, 1 fail) and both trees are green
    under `/tmp/s496`. And `alone-head-new-5-hscroll-497-client.log` ended at the limit of four
    minutes under the load.
  - **The four gone** (red on main, not on the head): `#426 … the real path: on the page of a
    function of TypeScript`, two rows of #497 (`tab-ts4-g$`, `tab-ts4-zs`), `SPEC-448 … A5 M6`.
- **Sweep:** ONCE on the head `54f66e06` (`GRADE/496/landing/sweep-branch.log`, 6 minutes 21
  seconds): 62 passed, 2 failed — `eval-27-eval-last-sexp-buffer.yaml` and
  `eval-47-tabs-viewport-misc.yaml`: the known failures (the sweep of main kept by the lead from
  the landing of #498: 62 passed, 2 failed, the same two names). No other.
- **Mutations:** 20 of 20 killed at `54f66e06` (`GRADE/496/mutations/landing/TABLE.md`; the walk
  in its own copy `/tmp/s496/mut`; `GRADE/496/mutations.ts --check`: every text stood once).
- **Typechecks:** src, test, whole: exit 0 at `54f66e06` (the chain, `typecheck.out`) and at
  `4a1c7f29` (`typecheck-7.log`).
- **What changed after the chain:** `4a1c7f29` alone (the class of the live file in the table of
  #502 and the census of its spec): no file of the source changed after the mutation run and the
  suite; the file of that row ran alone, and the three typechecks ran again.
- **The criteria of the record:** C-13 MET — each file was seen red on the code before the change
  ("Seen red on the code of main": the table 7 of 7, the live file 4 of 7 and three guards), and
  each row added since was seen red on what it replaces ("The rows changed after the 9"). C-14 MET
  — the lines above.
- **Landing:** see the Status of the spec and the comment on the issue.
- **The rebase (2026-12-20, 03:40):** main had moved to `c3194092` — three commits after
  `1ddbdbde`, on `CLAUDE.md` and on `scripts/lead-watch.ts` with its test: no file of the piece, so
  the suite did not run again (`rules/specs.md`: a rebase renames the commits; the shas of the
  sections above are those of BEFORE the rebase):

  | Before | After | The subject (cut) |
  |---|---|---|
  | `a12b4f9d` | `70e21a61` | docs(specs): SPEC-496 and RECORD-496 — planned on 1ddbdbde |
  | `002f7b11` | `0808bb4a` | fix(workspace): the major mode of a buffer travels with a saved workspace |
  | `ded01ea6` | `c9529abb` | docs(specs): what the rows found before round 1 |
  | `8b9b5eed` | `3231bf92` | fix(workspace): the metadata of a buffer stays a source of its major mode |
  | `18520da0` | `607fef79` | docs(tlisp): the manual and the reference say what a saved workspace keeps |
  | `df3fa928` | `75aaa51b` | test(workspace): the row of the move of a window |
  | `422f69a0` | `b0400b21` | docs(specs): the states first, the metadata second |
  | `3333c2d1` | `068d197a` | docs(specs): RECORD-496 — the rows seen red on main |
  | `82d3663f` | `7a90edea` | docs(tlisp): round 1 (F-7) |
  | `88e8e7e8` | `728234c9` | test(workspace): round 1, the rows read what their criteria say |
  | `54f66e06` | `95af1c27` | docs(specs): round 1 (9/10) |
  | `4a1c7f29` | `bf7b2cca` | test(guard): the live file classed in the table of #502 |
  | `d40cad73` | `815307cc` | docs(specs): RECORD-496 — the Evidence of the end |

  The lists are `GRADE/496/landing/commits-before-rebase.txt` and `commits-after-rebase.txt`.
- **At the rebased head `815307cc`:** the three typechecks exit 0 (`typecheck-8.log`); the table 8
  pass, the live file 8 pass, `daemon-call-guard-scripts` 11 pass, `lead-watch` 29 pass
  (`rebased-1-SUMMARY.txt`).
- **The check of the commits** (`bun scripts/git-hooks/check-content.ts --from origin/main --to
  HEAD`, after the last rebase): exit 0 — its output is `GRADE/496/landing/commit-check.log`.
