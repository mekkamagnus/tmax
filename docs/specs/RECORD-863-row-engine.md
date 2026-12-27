# RECORD-863 — the record of the run of the row engine (#863)

The history of the rounds of `SPEC-863-row-engine.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

The piece lands in pieces (the spec, "The pieces"). The rounds are numbered by piece: round 1.1 is
the first round of piece 1. A round reads the criteria of its piece alone.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| none | | | | | |

## Measured before round 1

What was measured to write the spec of a piece, before its round 1. One line by measure: what was
measured, by what command, what was observed. A sentence that a round finds without a measure is
measured in that round: its row joins this table and names the round. A row is not changed.

### Piece 1

The clock was read before each time named here.

| ID | What was measured | By what | What was observed |
|---|---|---|---|
| M-1 | The three lists on main `e936bf670`, their size and what each holds | `wc -l` on the three modules; the modules read | `occur.tlisp` 214 lines (ONE source buffer by `occur-set-source`; `occur-jump` reads the digits at the start of the line of the list); `grep.tlisp` 895 lines (`grep-hits`); `markdown/datatable.tlisp` 3,346 lines |
| M-2 | The facts of the dialect the engine stands on | `GRADE/863/probes/facts.test.ts` (an editor of the process; not committed) | `(hashmap-get h "b")` of a key that is not there answers nil; `hashmap-set` answers a NEW hashmap and changes nothing; `keymap-mutable-set!` changes the hashmap it is given and answers it; `(assoc "b" …)` compares strings; `(funcall "+" 1 2)` calls by name; `(funcall (hashmap-get h "f") 4)` calls a lambda held in a hashmap; `(buffer-id-name id)` answers nil for a buffer that was killed; the window is 76 cells wide alone and 35 after `split-window-right`; `keymap-all-keys` holds 312 names; `format` knows no directive (`%6d` is printed as it stands) |
| M-3 | The freeze of the datatable: the lines of the buffer, the ranges with a face, the cursor, the window and the status line after each key, on main `e936bf670` (before the engine existed) and on the branch | `ROWS863_FREEZE=1` once on main, then `bun scripts/run-bounded.ts -- bun test test/unit/rows-engine-863.test.ts` on the branch, with `ROWS863_DUMP` for a diff of the whole text | 3,724 lines in sixteen scenes on seven editors (the first run had one editor by scene: 1 min 53 s beside the suite of another tab). On the branch: 3,716 lines are those of main; 8 differ, in three snaps after `q`: `cursor 2:3` where main held `cursor 0:0` (the scene `q`), `cursor 2:0` for `cursor 0:0` (the scene `two views open at once / q in the default view`), and the whole snap after `q in the view gtd` (`*scratch*` where main left `test`): the change C-5 asks for. The first run of the branch was red at its first line: the rows were drawn at 76 cells (the gutter of the numbers of the lines was still on when the width was read); then at a mark (`rows-mark` was not exported), at a view of blocks (the order of the faces in `buffer-faces`), at the marked tasks (a `let` without a body: a closer misplaced) |
| M-4 | The names the editor has on the two trees | `GRADE/863/probes/names.test.ts` (an editor of the process on each tree; not committed) | main: 1846 exported callables, 310 commands, 391 variables. The branch: 1893, 326, 390. Added: 42 functions of the engine and `markdown-datatable-rows`, `-marks`, `-redraw`, `-forget`, `-ensure-keymap`; 16 commands (`rows-jump`, `-show`, `-display-other-window`, `-next-row`, `-previous-row`, `-first-row`, `-last-row`, `-half-page-down`, `-half-page-up`, `-page-right`, `-page-left`, `-first-column`, `-last-column`, `-recentre`, `-mark`, `-unmark`). Eleven variables of the datatable left; ten entered (`markdown-datatable-face` and nine of the engine) |
| M-5 | The commands of the keys of the datatable that the editor counts | `GRADE/863/probes/commands.test.ts` on the two trees (not committed) | On main, of the 24 keys the keymap binds, 11 run a command that is in `(callable-command-details t)`. Thirteen run a function that declares no `(interactive)` and is not a command of M-x. The wrappers of the first build declared it for all seventeen: the count of the commands went to 339 and `description-rules-447` (D5 R1) held eleven descriptions that begin with no act. The wrappers declare it now exactly where main does: #947 |
| M-6 | The files of rows of the datatable and the readers of names, counts and pages, one at a time on the branch (head `05a616a5d`) | `bun GRADE/863/probes/files.ts <file>…` (through `scripts/run-bounded.ts`, four minutes by file; logs under `GRADE/863/logs/`) | Green: `markdown-datatable-851` (49), `-852` (31), `-853` (47), `-860` (51), `-862` (72), `-900` (31), `-907` (38), `-826` (55); `command-docstrings-429` (23), `tlisp-repl-393` (25), `interactive` (9), `description-rules-447` (15), `help-text-424` (28), `variable-page-425` (32), `special-forms-428` (19), `key-names-448` (14), `mode-page-445` (39), `manual-mode-keys-470` (6), `manual-keys-470` (6), `occur-enter-869` (15), `grep-buffer` (36), `helpgrep` (5), `editor-api-context` (12), `describe-help-rendering` (5), `keymap-local` (9). Red: `markdown-module-boundaries` (two rows; red on the tree of main `e936bf670` by the same two, and in the baseline `f87d1ea52`) |
| M-7 | The same readers under a load of the machine of 45 (the suite of another tab under the lock), at 13:52 | the same runner; `uptime` | `key-names-448`: one row ended by its own bound of 30 s (green an hour before, under the same piece). `mode-page-445`: ended by the limit of four minutes (39 rows green an hour before). `tlisp-reference-469`: ended by the limit (red on main in the baseline `f87d1ea52`). Not faults of the piece: run again when the machine is calm |
| M-8 | The datatable through the REAL client, each test alone with the runner of tmax-use | `TMPDIR=<a private folder> bun scripts/run-bounded.ts -- bash bin/tmax-use test ./tmax-use/tests/<name>.tmax-use.ts --reporter term` | Green: `datatable-851` (18 s), `-852` (10 s), `-853` (20 s), `-860` (20 s), `-862` (16 s), `-900` (11 s), `-907` (22 s); the new `datatable-863` (9 s): `j`, `k`, `x` (a star on the row under the cursor), `X`, `Tab` (the file on its heading), then `q`: the buffer the user was in, on line 1 column 3 where the cursor had been put by `j` and `lll`, the status line empty, the buffer of the view gone; a second view opened from another buffer: `q` shows that buffer on line 0 column 5 |
| M-9 | The typechecks | `bun run typecheck:src`, `typecheck:test`, `typecheck:tmax-use`, `typecheck:bench` | exit 0, 0, 0, 0 at `2ea9a530b` |
| M-10 | THE RED WITNESS: the files of rows of the branch copied into a tree of main `e936bf670` (a shared clone at `/tmp/tmax-rows863-main-zLhhjz/tmax`; its head is printed by the tool inside it before anything runs), each file alone, from 14:29 to 14:34 under a load that fell from 30 to 9 | `bun GRADE/863/probes/on-tree.ts <the tree> main --copy <13 test files and the fixture> -- <the 13 files>`; the test of the real client copied in and run by the runner of tmax-use in that tree; logs `GRADE/863/logs/main-<name>.log`, the summary `summary-main-*.txt` | Every file is red where its rows were amended, and each run ended whole: `rows-engine-863` 1 pass 10 fail (the ten rows of the piece: the engine is not on main; the freeze is red there too, since its three intended snaps are not met by main); `markdown-datatable-851` 45 and 4; `-852` 18 and 13; `-853` 26 and 21; `-860` 7 and 44; `-862` 9 and 63; `-900` 25 and 6; `-907` 21 and 17; `command-docstrings-429` 21 and 2; `tlisp-repl-393` 24 and 1; `help-text-424` 27 and 1; `variable-page-425` 31 and 1; `special-forms-428` 18 and 1; the real client `datatable-863`: 0 and 1 ("q did not put the cursor back where it was: {line 0, col 0} against {line 1, col 3}"). The row that is green on main in `rows-engine-863` is "no file of TypeScript under src/editor names the engine", a guard. The file of #826 has no reader to amend and was not copied |
| M-11 | THE EVIDENCE AT THE HEAD `ce81aba48`, run again whole so that every log names its tree: each file alone with the head and the folder of the tree printed inside the log, from 15:01 to 15:12 under a load of 13 to 15 | `bun GRADE/863/probes/files.ts <27 files>`; the eight tests of the real client by the runner of tmax-use with a private `TMPDIR`; logs `GRADE/863/logs/<name>.log`, `tu-<name>.log` | Green: `rows-engine-863` (11), `markdown-datatable-826` (55), `-851` (49), `-852` (31), `-853` (47), `-860` (51), `-862` (72), `-900` (31), `-907` (38), `occur-enter-869` (15), `grep-buffer` (36), `command-docstrings-429` (23), `tlisp-repl-393` (25), `interactive` (9), `description-rules-447` (15), `help-text-424` (28), `variable-page-425` (32), `special-forms-428` (19), `key-names-448` (14), `manual-mode-keys-470` (6), `manual-keys-470` (6), `helpgrep` (5), `editor-api-context` (12), `describe-help-rendering` (5), `keymap-local` (9); the real client `datatable-863`, `-851`, `-852`, `-853`, `-860`, `-862`, `-900`, `-907`: 1 passed each. Red: `mode-page-445` 35 and 4 — the four ended by their own bound of 5 s (5.3 s to 6.0 s), rows of a real server and a real client under the load: the class of #945 (the same file was 39 green at 13:3x and 38 and 1 at 14:58); `markdown-module-boundaries` 3 and 2 (red on main). `tlisp-reference-469` ended by the limit of four minutes three times on 2026-12-27 (13:3x, 14:28, 14:56) and is red on main in the baseline |

## The rounds

### Round 1-1 — <date>

- **Head:** `<sha>`, `<the subject of that commit>`. **Grader:** glm-5.4[1m] (a change of grader is written here).
- **Verdict:** … `GRADE: N/10`.
- **Coach:** …
- **Classes:** …
- **Fix:** …
- **Tokens (bytes / 4):** prompt <n>, spec <n>, verdict <n>, coach <n>.

## Evidence (written once, at the end of each piece)

The criteria marked `(record)` in the spec are judged from these lines. A run a piece does not
make is written `none`, with its reason in a clause.

### Piece 1

- **Full unit suite:** … Log: `GRADE/863/…`.
- **Sweep:** … Log: `GRADE/863/…`.
- **Mutations:** … Log: `GRADE/863/…`.
- **Typechecks:** …
- **Landing:** …
