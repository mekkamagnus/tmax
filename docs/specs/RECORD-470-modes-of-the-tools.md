# RECORD-470 — the record of the run of the modes of the buffers of the tools (#470, piece 3)

The history of the rounds of `SPEC-470-modes-of-the-tools.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`. The records of pieces 1 and 2 are
`RECORD-470-keys-every-buffer.md` and `RECORD-470-keys-after-a-leader.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| (none before round 1) | | | | | |

## Measured before round 1

### The census (read again by `GRADE/470-p3/make-record.ts` at each run, by the searches of the test)

- Calls of `key-bind` under `src/tlisp/core`, on lines that are not comments: 371, on 369 lines (two lines of `bindings/normal.tlisp`, 184 and 209, hold two calls); of the calls 107 name a major mode, in 12 modes (adw, go, help, help-source, helpgrep, info, lisp, man, markdown, python, tlisp-repl-mode, typescript). The reader of the test of pieces 1 and 2 reads the first call of a line alone.
- Major modes registered under `src`: 38 (adw, backtrace, c, conf, cpp, css, dired, dockerfile, fundamental, go, grep, help, help-source, helpgrep, html, info, java, json, lisp, man, markdown, purescript, python, rust, shell, sql, stagehand-commit, stagehand-diff, stagehand-log, stagehand-show, stagehand-stash, stagehand-status, text, tlisp-repl-mode, toml, typescript, xml, yaml).
- Keymaps initialised under `src`: 22 (backtrace, capture, command, dired, dired-delete-plan, fikra-capture, fikra-chat, fikra-diff, fikra-plan, fikra-threads, fikra-worktree-review, grep-results, insert, normal, src-edit, stagehand-commit, stagehand-diff, stagehand-log, stagehand-show, stagehand-stash, stagehand-status, visual).
- The major modes of this piece: 9 (backtrace, dired, grep, stagehand-commit, stagehand-diff, stagehand-log, stagehand-show, stagehand-stash, stagehand-status); in the manual as a word: 9 of 9.
- The keys of this piece: 75, in the 9 modes (71 rows below; the keys of one command share a row).

### The measure of each key

Each key was pressed in a fresh editor started in a disposable repository of git under the private temp folder of the wrapper (three commits, then a file staged, a file changed, an untracked file, a file with two hunks and one stash), or in a folder of files for the buffer of the search. The probes are `GRADE/470-p3/probe-a.test.ts` to `probe-g.test.ts` on `probe-lib.ts`; every run went through `GRADE/common/private-run.sh` and `scripts/run-bounded.ts`. A probe ran more than once while its library or its cases were repaired (a string printed in the form of JSON, the name of the primitive of the major mode, a case pressed on the wrong row): the log a row cites is the run that holds the measure, and a log of the same probe under another number is a run before a repair. The label of a case is the one the log prints (`A1`, `B3`, …).

| Mode | Key | Command | What a press did (measured, or read in the code where it says so) | Cases | Logs |
|---|---|---|---|---|---|
| `dired` | `j` | `dired-next-entry` | the cursor goes down one entry of the listing (the cursor stands on `..` when the listing opens) | `I1` | `probe-c-1.log` |
| `dired` | `k` | `dired-prev-entry` | the cursor goes up one entry | `I1` | `probe-c-1.log` |
| `dired` | `l`, `Enter`, `o` | `dired-open-entry` | a file opens in a buffer named by its path, in the mode of its name (`text` for `two.txt`); on a folder the listing of the folder replaces the listing (`Enter` on `.git/`: 11 lines) and the status line says `Opened <path>` for a file | `I1`, `I8` | `probe-c-1.log` |
| `dired` | `h` | `dired-up` | the listing of the parent folder | `I8` | `probe-c-1.log` |
| `dired` | `g` | `dired-refresh` | the folder is read again; the cursor stays | `I4`, `I8` | `probe-c-1.log` |
| `dired` | `d` | `dired-mark-delete` | a `D` stands before the name and the cursor moves down one entry; on `..` the status line says `dired: cannot mark ..` | `I2`, `I5` | `probe-c-1.log`, `probe-d-1.log` |
| `dired` | `u` | `dired-unmark` | on a marked entry the mark goes and the cursor moves down one entry; on an entry without a mark the listing does not change and the cursor moves down | `I2`, `I5`, `M1` | `probe-c-1.log`, `probe-d-1.log`, `probe-g-1.log` |
| `dired` | `x` | `dired-execute-deletions` | the plan buffer `*Dired-Delete-Plan*` opens (in the major mode `fundamental`: one line by entry `two.txt (file)`, a blank line, `y — confirm in the minibuffer`, `q — cancel (marks are kept)`); with no marked entry the status line says `No marked entries` | `I2`, `I4`, `I6` | `probe-c-1.log`, `probe-d-1.log` |
| `dired` | `+` | `dired-create-directory` | the minibuffer asks `Make directory: ` with the listed folder typed; a new name and `Enter` make the folder (`Created directory <path>`) and the listing is read again; the name of a file that is there: `mkdir: <path> already exists` | `I4`, `I9` | `probe-c-1.log`, `probe-d-1.log` |
| `dired` | `R` | `dired-rename-entry` | the minibuffer asks `Rename <path> to: ` with the path typed; `Enter` on the same path: `dired: rename refused — destination exists: <path>`; `Escape` closes the question | `I4`, `I9` | `probe-c-1.log`, `probe-d-1.log` |
| `dired` | `C` | `dired-copy-entry` | the minibuffer asks `Copy <path> to: `; a new name and `Enter` copy the entry (`Copied <path> to <path>`); `Escape` closes the question | `I4`, `I9` | `probe-c-1.log`, `probe-d-1.log` |
| `dired` | `q` | `dired-quit` | the listing closes and the buffer that was current before is current again | `I4`, `I8` | `probe-c-1.log` |
| `dired-delete-plan` | `y` | `dired-execute-ask` | the minibuffer asks `Delete 1 shown entries? Type yes: ` with an empty input; `Enter` on the empty input: `Not confirmed (type the full word yes) — nothing deleted, the marks are kept`, and the listing is shown again with its mark; `yes` and `Enter`: `Deleted 1 entries (0 refused, 0 failed)`, the entry is gone from the listing | `I6`, `I7` | `probe-d-1.log` |
| `dired-delete-plan` | `n`, `q`, `Escape` | `dired-plan-cancel` | the plan closes and the listing is shown again; the status line says `Deletion cancelled — nothing deleted, the marks are kept` | `I2` | `probe-c-1.log` |
| `grep` | `Enter` | `grep-ret` | the file of the hit opens with the cursor on its line; the status line says `grep: landed at 1` (`… at 9` for the third hit); with no hit: `grep: no hit on this line` | `G2`, `G3`, `G5` | `probe-c-1.log` |
| `grep` | `n` | `grep-next` | the cursor goes to the next hit and around the end; the status line says `grep: hit 2 of 4`; `2 n` goes two hits further (`grep: hit 3 of 4`); with no hit: `grep: no hits` | `G1`, `G4`, `G5` | `probe-c-1.log` |
| `grep` | `p` | `grep-prev` | the cursor goes to the previous hit and around the end | `G1` | `probe-c-1.log` |
| `grep` | `g` | `grep-rerun` | the search runs again (`grep: 4 hits`; with no match `grep: no matches`); the cursor returns to the first line; the order of the hits differed from the first run | `G1`, `G5` | `probe-c-1.log` |
| `grep` | `q` | `grep-quit` | the buffer closes; the status line says `grep: closed` | `G1`, `G5` | `probe-c-1.log` |
| `backtrace` | `j` | `backtrace-next` | the cursor goes down one line of the report (a report of three lines: 0, 1, 2); on the last line it stays; in a report of one line it stays on that line | `H1`, `H3`, `H5` | `probe-c-1.log`, `probe-d-1.log` |
| `backtrace` | `k` | `backtrace-prev` | the cursor goes up one line; on the first line it stays | `H3`, `H5` | `probe-d-1.log` |
| `backtrace` | `Enter` | `backtrace-enter` | a second window opens (one window before, two after): on the first line the place of the failure, on the row of a call the place of the call; the cursor stays in the report | `H1`, `H3`, `H5`, `K4` | `probe-c-1.log`, `probe-d-1.log`, `probe-e-2.log` |
| `backtrace` | `Tab` | `backtrace-toggle` | on the row of a call that has arguments and a local variable, five lines appear under the row (`arg 1: 1`, `arg 2: "two"`, `local local: 2`, `local x: 1`, `local y: "two"`); `Tab` again folds them; on a call without arguments nothing changes; on the first line nothing changes | `H1`, `H3`, `H4`, `K3` | `probe-c-1.log`, `probe-d-1.log`, `probe-e-2.log` |
| `backtrace` | `q` | `backtrace-quit` | the window that `Enter` opened closes (two windows before, one after) and the buffer that was current when the report opened is current again | `H1`, `H3`, `K4` | `probe-c-1.log`, `probe-d-1.log`, `probe-e-2.log` |
| `stagehand-status` | `Tab` | `stagehand-status-fold-toggle` | on the header of Unstaged (2): the two rows of the section leave the buffer (11 lines, then 9) and the header stays; `Tab` again shows them (11 lines); on a file row the status line says `Stagehand: TAB folds section headers`; after `q` and `SPC g` the section is still folded (9 lines) | `A1`, `A4` | `probe-a-6.log` |
| `stagehand-status` | `n` | `stagehand-status-next` | the cursor goes to the next visible row and around the end: 2, 3, 5, 6, 7, 2 with the rows of Unstaged hidden; the headers are rows too | `A1` | `probe-a-6.log` |
| `stagehand-status` | `p` | `stagehand-status-prev` | the cursor goes to the previous visible row and around the end | `A1` | `probe-a-6.log` |
| `stagehand-status` | `Enter` | `stagehand-status-open-file` | on a file row the file opens in a buffer named by its path (the mode of its name); on a header the status line says `Stagehand: no file on this row` | `A2` | `probe-a-6.log` |
| `stagehand-status` | `d` | `stagehand-status-diff` | on a row of Unstaged the diff buffer opens for that file on the side of the files (13 lines for `mod.txt`); on a row of Staged for that file on the side of the index; on the header Unstaged one diff for the files of the section (33 lines), on the header Staged the same for its files; on a row of Untracked `untracked file — no diff`; on the header Untracked `untracked files — no diff`; on the header Conflicted, empty, `Stagehand: nothing to diff in this section` | `A3` | `probe-a-6.log` |
| `stagehand-status` | `s` | `stagehand-stage-file` | on a row of Untracked and on a row of Unstaged the file goes to the index and the status line says `Stagehand: done`; on a row of Staged `Stagehand: s stages Untracked/Unstaged rows`; on a header `Stagehand: s stages file rows` | `B1` | `probe-a-6.log` |
| `stagehand-status` | `u` | `stagehand-unstage-file` | on a row of Staged the file leaves the index and the status line says `Stagehand: done`; on a row of Unstaged `Stagehand: u unstages Staged rows`; on the header Staged with one file in the index the file left it and the status line said `Stagehand: done` | `B2`, `B2b` | `probe-a-6.log` |
| `stagehand-status` | `D` | `stagehand-discard-file` | on a row of Unstaged the minibuffer asks `Discard worktree changes to mod.txt? (y/n)`; `Enter` alone: `Stagehand: discard cancelled`; `D`, `y`, `Enter`: `Stagehand: done` and the row leaves the section; on a row of Untracked `refusing to discard untracked file`; on a row of Staged `Stagehand: D discards unstaged changes` | `B3`, `B4` | `probe-a-6.log` |
| `stagehand-status` | `S` | `stagehand-stage-section` | on the header Unstaged and on the row `mod.txt` of it: `applied 2 of 2 visited`, the two files in the index; on the header Untracked `applied 1 of 1 visited`; on the header Staged and on a row of it `Stagehand: nothing to do for Staged` | `B4b`, `B5` | `probe-a-6.log` |
| `stagehand-status` | `U` | `stagehand-unstage-section` | on the header Staged `applied 4 of 4 visited` and on a row of it `applied 3 of 3 visited`, the files out of the index; on the header Untracked `Stagehand: nothing to do for Untracked` | `B4b`, `B5` | `probe-a-6.log` |
| `stagehand-status` | `c` | `stagehand-commit-new` | with a file in the index the buffer of the commit message opens in the insert state; with none `nothing staged`; in a repository with no commit, with a file in the index, the compose opens and `C-c C-c` makes the first commit | `C1`, `C6`, `L2` | `probe-a-6.log`, `probe-f-1.log` |
| `stagehand-status` | `C` | `stagehand-commit-amend` | the buffer of the commit message opens with the message of the last commit typed (`third`), in the insert state; with no commit `no commits to amend`; with nothing in the index the buffer opens too | `C4`, `C5`, `C6`, `L1` | `probe-a-6.log` |
| `stagehand-status` | `R` | `stagehand-commit-reword` | the buffer opens with the message of the last commit typed; `!` typed after it and `C-c C-c`: the last commit is replaced | `C5`, `L1` | `probe-a-6.log` |
| `stagehand-status` | `l` | `stagehand-log-open` | the log buffer opens; with no commit `no commits yet` and the status buffer stays | `C7`, `C8`, `L1` | `probe-a-6.log`, `probe-f-1.log` |
| `stagehand-status` | `Z` | `stagehand-stash` | the popup of the stashes opens | `E1` | `probe-b-1.log` |
| `stagehand-status` | `g` | `stagehand-status-refresh` | the repository is read again; the cursor stays on the row of its rank; a fold stays (9 lines before and after) | `A1`, `A4` | `probe-a-6.log` |
| `stagehand-status` | `q` | `stagehand-status-quit` | the buffer closes and the buffer that was current before is current again | `A1` | `probe-a-6.log` |
| `stagehand-commit` | `C-c C-c` | `stagehand-commit-dispatch` | with a message typed (`hello`) the commit is made (four commits in place of three) and the buffer closes; the editor is in the state normal, in the buffer that was current before the status buffer (not in the status buffer); the status line keeps its note `commit (new): C-c C-c commits, C-c C-k aborts`; on an empty message `empty message` and the buffer stays | `C1`, `C2`, `C4` | `probe-a-6.log` |
| `stagehand-commit` | `C-c C-k` | `stagehand-commit-abort` | the buffer closes with no commit (three commits before and after) | `C2`, `C4`, `C5` | `probe-a-6.log` |
| `stagehand-commit` | `C-g` | `stagehand-commit-abort` | the buffer closes with no commit; after a `C-c` that waited, `C-g` was read as the second key of a chord (`Unbound key: C-c C-g`: the first run of the probe) | `C3`, `C4` | `probe-a-6.log`, `probe-a-4.log` |
| `stagehand-diff` | `n` | `stagehand-diff-next` | the cursor goes to the next line `@@` (5, 12, 5: around the end) in a diff of two hunks; in a diff of one hunk it stays on it; from the title line it goes to the first | `F1`, `F7` | `probe-c-1.log`, `probe-d-1.log` |
| `stagehand-diff` | `p` | `stagehand-diff-prev` | the cursor goes to the previous line `@@`, around the end | `F1` | `probe-c-1.log` |
| `stagehand-diff` | `s` | `stagehand-diff-stage-hunk` | in the view of the files the hunk under the cursor goes to the index: `Stagehand: hunk applied`, the diff is read again (23 lines, then 16) and the cursor is on the title line; on the title line `Stagehand: no hunk at point`; in the view of the index `Stagehand: s stages worktree hunks (open with d)` | `F1`, `F2`, `F3`, `F4` | `probe-c-1.log`, `probe-d-1.log` |
| `stagehand-diff` | `u` | `stagehand-diff-unstage-hunk` | in the view of the index the hunk under the cursor leaves it: `Stagehand: hunk applied`, the buffer holds `Stagehand-Diff: staged.txt — no changes on this side`; in the view of the files `Stagehand: u unstages cached hunks`; on the title line of the view of the index `Stagehand: no hunk at point` | `F1`, `F3`, `F6` | `probe-c-1.log`, `probe-d-1.log` |
| `stagehand-diff` | `D` | `stagehand-diff-discard-hunk` | in the view of the files the minibuffer asks `Discard this hunk in the worktree? (y/n)`; `Enter` alone: `Stagehand: discard cancelled`; `D`, `y`, `Enter`: `Stagehand: hunk applied` and the diff is read again (23 lines, then 16); in the view of the index `Stagehand: D discards worktree hunks`; on the title line `Stagehand: no hunk at point` | `F1`, `F3`, `F5` | `probe-c-1.log`, `probe-d-1.log` |
| `stagehand-diff` | `g` | `stagehand-diff-refresh-view` | the diff is read again on its side and the cursor returns to the title line (12, then 1) | `F1` | `probe-c-1.log` |
| `stagehand-diff` | `q` | `stagehand-diff-quit` | the buffer closes | `F1` | `probe-c-1.log` |
| `stagehand-log` | `n` | `stagehand-log-next` | the cursor goes to the next commit and around the end (0, 2, 3, 5, 6, 7, 0 in a log with a merge: the rows of the graph 1 and 4 are passed over); with one commit the cursor stays | `D1`, `D7` | `probe-b-1.log` |
| `stagehand-log` | `p` | `stagehand-log-prev` | the cursor goes to the previous commit and around the end (7, 6, 5, 3) | `D1` | `probe-b-1.log` |
| `stagehand-log` | `Enter` | `stagehand-log-show` | the show buffer opens for the commit under the cursor; on a row of the graph `Stagehand: no commit on this row` | `D1`, `L3` | `probe-b-1.log`, `probe-f-1.log` |
| `stagehand-log` | `b` | `stagehand-log-checkout` | the minibuffer asks `Checkout <sha>? (y/n)`; `Enter` alone: `Stagehand: checkout cancelled`; `y`, `Enter`: `detached at <sha>` for a commit without branch, `checked out main` for the row of HEAD, `checked out side` for the row of a branch | `D4`, `D11`, `D12` | `probe-b-1.log`, `probe-c-1.log` |
| `stagehand-log` | `c` | `stagehand-log-cherry-pick` | the minibuffer asks `Cherry-pick <sha>? (y/n)`; `Enter` alone: `Stagehand: pick cancelled`; `y`, `Enter`: `cherry-picked <sha>` after `b` on an older commit; `Stagehand: cherry-pick failed (1) The previous cherry-pick is now empty, possibly due to conflict resolution.` for a commit that HEAD contains; `Stagehand: cherry-pick failed (128) error: your local changes would be overwritten by cherry-pick.` with changes in the working folder | `D5`, `D9`, `D14` | `probe-b-1.log`, `probe-c-1.log`, `probe-d-1.log` |
| `stagehand-log` | `r` | `stagehand-log-revert` | the minibuffer asks `Revert <sha>? (y/n)`; `Enter` alone: `Stagehand: pick cancelled`; `y`, `Enter`: `reverted <sha>` (four commits in place of three); `Stagehand: revert failed (128) error: your local changes would be overwritten by revert.` with changes in the working folder | `D6`, `D10` | `probe-b-1.log`, `probe-c-1.log` |
| `stagehand-log` | `g` | `stagehand-log-rerun` | the log runs again (`Stagehand: log — 6 commits`) and the cursor returns to the first row | `D1`, `D7`, `D14` | `probe-b-1.log`, `probe-d-1.log` |
| `stagehand-log` | `q` | `stagehand-log-quit` | the buffer closes and the buffer that was current before is current again | `D7` | `probe-b-1.log` |
| `stagehand-show` | `n` | `stagehand-show-next` | the show buffer passes to the commit below in the log (the merge, then `side`, `fourth`, `third`, `second`) | `D2` | `probe-b-1.log` |
| `stagehand-show` | `p` | `stagehand-show-prev` | the show buffer passes to the commit above in the log (`third` after `second`) | `D2` | `probe-b-1.log` |
| `stagehand-show` | `q` | `stagehand-show-quit` | the buffer closes and the log buffer is current again | `D2` | `probe-b-1.log` |
| `stagehand-stash` | `n` | `stagehand-stash-next` | the cursor goes down one line: 1, then 2, the empty line after the last row, and stays there | `E1`, `E11` | `probe-b-1.log`, `probe-d-1.log` |
| `stagehand-stash` | `a` | `stagehand-stash-apply` | on the row of a stash the minibuffer asks `Stagehand: Apply this stash? (may conflict) (y/n)`; `Enter` alone: `Stagehand: cancelled`; `y`, `Enter`: `Stagehand: stash apply stash@{0} done`, the stash stays in the list and the cursor stands on the first line; with no stash `Stagehand: no stashes` | `E1`, `E11` | `probe-b-1.log`, `probe-d-1.log` |
| `stagehand-stash` | `p` | `stagehand-stash-pop` | on the row of a stash the minibuffer asks `Stagehand: Pop this stash? (may conflict) (y/n)`; `Enter` alone: `Stagehand: cancelled`; `y`, `Enter`: `Stagehand: stash pop stash@{0} done`, the stash leaves the list; with no stash `Stagehand: no stashes` | `E5`, `E11` | `probe-b-1.log`, `probe-d-1.log` |
| `stagehand-stash` | `D` | `stagehand-stash-drop` | on the row of a stash the minibuffer asks `Stagehand: Drop this stash? <stash@{0}> (y/n)`; `Enter` alone: `Stagehand: cancelled`; `y`, `Enter`: `Stagehand: stash drop stash@{0} done`; with no stash `Stagehand: no stashes` | `E6`, `E11` | `probe-b-1.log`, `probe-d-1.log` |
| `stagehand-stash` | `z` | `stagehand-stash-z` | the first `z` arms the creation: the status line says `Stagehand: z u (untracked) z k (keep-index) z z (create)`; `z` again makes the stash with the two flags and closes the popup: `Stagehand: stashed stash@{0}` (two stashes in place of one); the two `z` pressed in two steps apart create too; with a clean working folder `Stagehand: nothing to stash`; a key other than `z` between two `z` ends the arming (`z`, `n`, `z u`: the toggle was set) | `E3`, `E4`, `E11`, `E13` | `probe-b-1.log`, `probe-d-1.log` |
| `stagehand-stash` | `u` | `stagehand-stash-u` | after `z`: `Stagehand: toggle set` and the first line says `[u]ntracked ON` (a second `z u`: `off` again); without a `z` before: `Stagehand: z first (the creation prefix)` | `E3`, `E7`, `K1`, `K2` | `probe-b-1.log`, `probe-c-1.log`, `probe-e-2.log` |
| `stagehand-stash` | `k` | `stagehand-stash-k` | after `z`: `Stagehand: toggle set` and the first line says `[k]eep-index ON`; without a `z` before: `Stagehand: z first (the creation prefix)` | `E3`, `E7`, `K1`, `K2` | `probe-b-1.log`, `probe-c-1.log`, `probe-e-2.log` |
| `stagehand-stash` | `g` | `stagehand-stash-refresh` | the list is read again; the cursor goes to the first row; the status line says `Stagehand: stash list refreshed` | `E1` | `probe-b-1.log` |
| `stagehand-stash` | `q` | `stagehand-stash-quit` | the popup closes and the buffer that was current before is current again | `E1`, `L4` | `probe-b-1.log`, `probe-f-1.log` |

### The red of the test before the text

- The two files of the manual of the commit `63768da0` (those of `main` `e2c46eb1`) were put in the working tree on the head `299417ce` and the two tests ran (`GRADE/470-p3/red-final.log`; its first line names the head of the worktree, and `git diff --stat` said 2 files changed, 58 insertions, 876 deletions): 7 pass, 4 fail. `test/unit/manual-mode-keys-470.test.ts`: rows 2, 3 and 4 red (nine modes with no section: backtrace, dired, grep and the six of Stagehand); `test/unit/manual-keys-470.test.ts`: row 3 red (the eight modes not named: backtrace, grep and the six of Stagehand). The files were put back from the head (`git restore`), and the tree was clean of tracked changes before and after.
- On the head `299417ce` the same two tests and the two readers of the chapter Dired (`dired-mark-rule`, `docs-dir-332`) pass: 32 pass, 0 fail (`GRADE/470-p3/green-6.log`, before the commits, on the same bytes).
- The four typechecks exit 0 on the bytes that were committed (`GRADE/470-p3/typecheck-*-1.log`).
- `docs/tmax/tmax.info` (206,328 bytes) is byte for byte a second build of the same source under the same name in another folder (`GRADE/470-p3/again-1/`: makeinfo exit 0, `cmp` exit 0).

## Round 1

(not run yet)
