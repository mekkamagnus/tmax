# RECORD-504 — the record of the run of "a daemon that did not open the workspace must not write it back" (#504)

The history of the rounds of `SPEC-504-workspace-not-written-back.md`. A section is added after each
round, and a line by finding in the table; nothing that is written is reworded, but for the Status of
a finding, which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the round
before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| (none: no round has run) | | | | | |

The change as built, before round 1, on the first option of each point under Open: the commit
`613630f3`, "fix(workspace): #504 — a load keeps the text that was saved, a daemon which nobody
sees writes no saved workspace, and five previous versions are kept" (the six files of `src/` and
the two files of the tests); and `1c9c1882`, "test: five rows of landed pieces which pinned what
#504 changes, or which wrote without a frame". A rebase renames these shas: find them by
`git log --grep "#504"`.

## Measured before round 1

Every measure is a script under `GRADE/504/` (not committed), run from the worktree
`tmax.wt-504`. Each daemon of M1 and M2 ran through `bin/tmax` with a real private HOME, a private
TMPDIR and a private socket, given to one program as an environment object. The private folders are
kept; their names are in `GRADE/504/private-folders.txt`. The fifteen folders of M1 to M4 are
still there. The three folders of each run of a test file, and of the red run on the code of main,
were removed after their run, by their names, each in a command of its own.

| What was measured | By what command | What was observed |
|---|---|---|
| M1: a daemon started by a call on a home with a saved workspace of three buffers: `a.txt` unmodified with a text not in its file, `b.txt` modified with a text not in its file, `c.txt` unmodified and equal to its file | `/Users/mekael/.bun/bin/bun GRADE/504/measure-1.ts` (2026-12-17 09:45 CST, main `40705f2f`; the five commits of main up to `1c4fd690` change two documents only); log `GRADE/504/measure-1.log` | `tmax -e (+ 1 2)` answers in 635 ms (the start of the daemon included). At 01:46:00.076, about 6 s after the call (the debounce of 5 s), the file of the workspace is written: 1,401 → 3,097 bytes; `a.txt` holds `"DISK A\n"` in the place of its saved text; `b.txt` keeps its text and its flag `modified` is false; `c.txt` is the same. `default.json~` holds the version before (1,401 bytes, the saved text of `a.txt`). At +38 s (after the timer of 30 s) nothing new. The daemon shows `DISK A` for `a.txt`. `tmax --stop` writes again (3,733 bytes): `default.json~` is now the first damaged version. `messages.log` has 13 lines. No marker `last-workspace`. The folder holds `default.json` and `default.json~`. The files `a.txt` and `b.txt` are the same |
| M2: on a fresh home, `find-file-open` of `b.txt` (`DISK B\n`) and `buffer-insert "TYPED "` through one call | `bun GRADE/504/measure-2.ts`; log `GRADE/504/measure-2.log` (09:49 CST) | Right after the call the file of the workspace (579 bytes, 09:46:35.483) has one buffer (`*scratch*`). At 09:46:40.832 (the debounce of 5 s): the buffer of the file holds `"TYPED DISK B\n"` with `modified=false`; the file on disk is `"DISK B\n`. The saved buffers are three: `*scratch*`, `*daemon*` and the buffer of the file. `--stop` writes again |
| M3: in a process, the server of the daemon in the test mode, with a private HOME: a start under `--clean` (the workspace registered, never applied) and a plain start; each shut down at once, without a frame | the same script | `--clean`: after the shutdown the file of the workspace (1,146 bytes) is 1,651 bytes and holds NO buffer `a.txt` and NO buffer `b.txt`: the saved workspace is replaced by the editor which never opened it. Plain start: `a.txt` holds `"DISK A\n"` (2,231 bytes); `b.txt` keeps its text |
| M4: the workspace files of the account, READ (counts only) | the same script | 2 entries in the folder: one `.json` (124,990 bytes) and one `.json~`. 8 buffers; 2 with a file; 0 with `modified` true; 2 with `modified` false, and ONE of the two holds a text which is not the text of its file |
| The searches of the census of the spec | `rg -n "readFile\(" src/core/workspace.ts`; `rg -n "writeFile\(\|fs\.rename\(\|fs\.unlink\(" src/core/workspace.ts`; `rg -n "scheduleDirtyWorkspaceSave\(" src`; `rg -n "createFrameForWorkspace\(\|createFrame\(" src` | 4 reads of a file of the folder (433, 496, 500, 520) and one of the file of a buffer (595); 7 calls which write, rename or remove (312, 317, 323, 901, 908, 961, 968); 6 callers of the debounce (`editing.ts:137, 187, 224, 262, 282, 323`); one place which makes a frame (`server.ts:274`), called at `server.ts:268` (the public `createFrame`, 267) and at `server.ts:1296` (`connect-frame`) |
| What `tmax --capture` makes | `rg -n "capture\|connect-frame" src/client/cli.ts`; `rg -n -F "connect-frame" src/client tmax-use/src` | the client sends `capture` with a plain `TmaxClient` (`src/client/cli.ts:685`): it makes no frame; under `src/client` no file holds the word `connect-frame`. The handshake is sent by `src/editor/remote-editor.ts:69` (the TUI) |
| The tests of the piece on the code they replace (C-14). The TWO FINAL files, each alone, in a throwaway worktree of main `1c4fd690` with the two files copied in (the worktree was removed after the run) | `zsh GRADE/504/run-files.sh GRADE/504/red-final-1c4fd690.log GRADE/504/list.txt` in that worktree (a copy of the runner of this tab); log kept as `GRADE/504/red-final/red-final-1c4fd690.log` | the table: 9 fail and 2 pass — C-1, C-2, C-4, C-6, C-11, the two rows of C-12, C-9 and C-10 fail; C-3 and C-5 pass. The live file: 3 fail and 1 pass — C-7, C-9 and the row of C-8 fail; the second row of C-13 passes. What each failure showed on that code: the text of the disk in the place of the saved text (C-1, C-2, C-4); no `fileStamp` (C-6); no numbered version (C-11, C-12); `success: true` and files written (C-9); the saved workspace replaced at the exit (C-10); the file of the workspace rewritten after a call and `--stop` (C-7 live); `Server started` in the status line and no line in `*Messages*` (C-8) |
| The three rows which pass on both codes | the same log | C-3 (a changed file which holds the saved text says nothing), C-5 (a file which cannot be read says nothing) and the second row of C-13 (no sentence when no buffer is told) are guards against saying too much: they hold on the old code because the old code said nothing at all |
| The two files of the piece on the code of the change | `GRADE/504/targeted-3.log` (the table, after the last edit of the manager) and `GRADE/504/targeted-2.log` (the live file) | the table 11 pass, 0 fail; the live file 4 pass, 0 fail |
| The eighteen existing files which touch a path changed, each alone, BEFORE their rows were adapted | `zsh GRADE/504/run-files.sh GRADE/504/targeted-1.log GRADE/504/targeted-1.txt` | 13 of 18 exit 0. Five files hold the seven rows at exit 1: `last-workspace-sandbox` (1 row), `daemon-call-guard-live` (1), `fixed-lines-393` (1), `ranges-travel-495` (2) and `workspace-lifecycle` (2) |
| The five files after their rows were adapted, with the two files of the piece | `zsh GRADE/504/run-files.sh GRADE/504/targeted-2.log GRADE/504/targeted-2.txt` | 7 of 7 exit 0. The seven rows: three pinned the old rule of the load (the text of the disk in the place of the saved text): the row "red first" of #393, C-10 of #495 and the row of the restore of the lifecycle file; three wrote through a daemon which no frame ever connected to: C-7 road A of #495, the white-box row of BUG-73 and the stand-in of the live file of #502; one showed a fault of the change itself, closed in the change: at `connect-frame` the marker was written before the frame was made |
| The typechecks | `/Users/mekael/.bun/bin/bun run typecheck:src`; `bun run typecheck:test` | exit 0 and exit 0, on the working tree which became `1c9c1882` (the source checked again after its last edit) |
| The commit check over the three commits of the branch | `bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD` | exit 0 |

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- (none yet: no round has run)
