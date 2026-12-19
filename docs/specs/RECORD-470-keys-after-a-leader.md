# RECORD-470 — the record of the run of the keys that follow a leader (#470, piece 2)

The history of the rounds of `SPEC-470-keys-after-a-leader.md`. A section is added after each round,
and a line by finding in the table; nothing that is written is reworded, but for the Status of a
finding, which each round brings up to date. A correction is a new line that says what it corrects.
This file is never read whole in a round: a round reads the spec, the section of the round before,
and the table of findings. Rule: `rules/specs.md`. The record of piece 1 is
`RECORD-470-keys-every-buffer.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-3 | MEDIUM | The item `SPC x C-c` says nothing of a count typed before it | fixed after round 1 |
| F-2 | 1 | C-2 | MEDIUM | The intro of the keys `SPC a` and the item `SPC a b` say the module of `fikra-set-backend` is loaded only by the start of Fikra: `SPC a m`, `SPC a i` and `SPC a C-r` load it too | fixed after round 1 |
| F-3 | 1 | C-2 | MEDIUM | The item `SPC a d` gives one sentence for "nothing to show": the code has three cases (no working folder; nothing changed and a turn completed; no turn) | fixed after round 1 |
| F-4 | 1 | C-2 | MEDIUM | The item `g b` names `markdown-backlinks` and does not say what it does | fixed after round 1 |
| F-5 | 1 | C-2 | MEDIUM | The item `SPC x f` says the prompt offers the folder of the editor: the folder of the buffer, else that of the editor | fixed after round 1 |
| F-6 | 1 | C-2 | MEDIUM | The item `SPC a i` does not say that the composer opens in a second window | fixed after round 1 |
| F-7 | 1 | C-2 | LOW | Five names of buffers are written without their closing star (`*Backtrace:editor`, `*Stagehand`, `*Fikra-Threads`, `*Cheatsheet`, `*tlisp-repl`) | fixed after round 1 |
| F-8 | 1 | C-4 | LOW | The row of the space bar alone cites probe C; its facts are in `probe-a.log` and `probe-b.log` (probe C gives the 13 keys of the popup) | fixed after round 1 |
| F-9 | 1 | C-4 | LOW | The row of the keys `z …` names six keys; `z Left` and `z Right` were measured and have no word | fixed after round 1 |
| F-10 | 1 | C-4 | LOW | The measure of `SPC x r` (`Enter` ends in `Undefined function: rename-buffer-apply`) is in no row, and the fault is not under "Out of this piece" | fixed after round 1 |
| F-11 | 1 | C-2 | LOW | The item `SPC g` says nothing of a folder that is no repository (`Stagehand: not in a repository`) | fixed after round 1 |
| F-12 | 1 | C-2 | LOW | The item `SPC p r` says nothing is shown; with no root the status line says `No project root detected` | fixed after round 1 |
| F-13 | 1 | C-2 | LOW | The item `g $` says the screen line is the line when the lines do not wrap: also when nothing is scrolled sideways | fixed after round 1 |
| F-14 | 1 | C-2 | LOW | The intro of the keys `z`: the sideways keys do nothing also when the lines are filled automatically | fixed after round 1 |
| F-15 | 1 | C-2 | LOW | The item `SPC a R`: the line is said also when the last turn changed no file, with its number | fixed after round 1 | |

## Measured before round 1

One line by measure: what was measured, by what, what was observed. The probes are files of
`GRADE/470-p2/` (not committed) run through the wrapper of the tab (`GRADE/common/private-run.sh`:
a private socket, a private temp folder and a private HOME by run). A probe has no assertion: its
lines are read. A fixture (`createEditorFixture`) has a mock filesystem, a terminal of 80 by 24 and
NO RENDERER: the viewport is what a key itself leaves, and the folder of a mock file is not the
disk.

The census:

| What | By what | Observed |
|---|---|---|
| The keys that are not an item of the section of their state | `GRADE/470-p2/census.ts` on `244c1b1c` | 91, all in the normal state, 91 distinct; the same list as `KEYS_NOT_LANDED` of the test (the script refuses to write otherwise). 370 calls of `key-bind` in 39 files. |
| The keys whose proper prefix is bound in the normal state | `GRADE/470-p2/prefixes.ts` | `SPC e b` and `SPC e e` (the prefix `SPC e`, in every buffer); the twenty `g …` keys (the prefix `g`, in the major mode `adw` only) |
| The test before the text | `bun test test/unit/manual-keys-470.test.ts` on the commit of the test (`GRADE/470-p2/red-1.log`) | 3 pass, 3 fail: row 2 names the 91 keys by state; row 5 and row 6 name `normal SPC` |

The press of each key (`probe-a.test.ts`, `probe-a.log`, on `244c1b1c`; each key in a fresh editor with `alpha beta\n gamma delta\nepsilon zeta\n`): the name the handler gives, the row that answers that name, then the keys of the sequence sent one by one; the mode, the buffer, the count, the status line, the text and the cursor are read.

| What | By what | Observed |
|---|---|---|
| A row answers the NAME the handler gives | probe A | 90 of 91 (the name of the space bar alone is `SPC`; its row is keyed `" "`). A row that answers the name does not say that the SEQUENCE reaches it (the next lines). |
| The keys sent one by one | probe A; `probe-f.log` | 89 do what their binding says, or what the record says below. `SPC e e` and `SPC e b` do NOT: after `SPC`, the key `e` runs `SPC e` (`markdown-edit-src`: the status line says `not in a source block`) and the second key acts alone (`e`: the cursor to the end of the next word; `b`: one word back). |

By family, the measures the items stand on:

| Key | By what | Observed |
|---|---|---|
| the space bar alone | probe C (`c5 after the space bar alone`) | The row keyed `" "` runs `editor-handle-space`: the status line says `SPC-`, the which-key popup is armed for the prefix `SPC` (13 keys). `SPC q` says `Unbound key: SPC q`; `SPC SPC` says `Unbound key: SPC SPC`; `SPC 3 x` deletes ONE character; `SPC Escape` does nothing. |
| `SPC ;` and the eight keys that ask | probe C (`c4`) | Each puts the editor in the mode `mx` with a prompt: `M-x `; `SPC x f`: `Find file: ` (the folder of the editor is offered); `SPC x b`: `Switch to buffer: `; `SPC x r`: `Rename buffer to: `; `SPC h a`: `Apropos (regex): `; `SPC h A`: `Apropos doc (regex): `; `SPC h f`: `Describe function: `; `SPC h v`: `Describe variable: `; `SPC a m`: `Runtime mode: `. `Escape` or `C-g` returns to the normal state. The name at the cursor is not offered by `SPC h f` and `SPC h v` (the input is empty). |
| `SPC h k` | probe B (`b5k` to `b5m`) | `Describe key: press a key` on the status line; the key pressed then acts in the buffer (`x` deletes a character) and no page opens. |
| `SPC h m`, `SPC h c` | probe A, B | The buffer `*Help*` (`Mode: fundamental`, then the minor modes) and the buffer `*Cheatsheet*`. |
| `SPC e` | probe B (`b5p` to `b5r`) | Inside a fenced block: the buffer `*Src-Edit:ts*` holds the block, the status line says `ts src block - C-c C-c write back \| C-c C-k abort`; a block with no language gives `*Src-Edit:text*`; elsewhere `not in a source block`. |
| `SPC x n`, `SPC x p` | probe B (`b5E` to `b5J`) | With one buffer: nothing. With `probe`, `bbb`, `ccc` and `probe` current: `SPC x n` gives `bbb`, then `ccc`; `SPC x p` gives `ccc`. `2 SPC x n` goes ONE buffer on and the count stays (`Count: 2`). |
| `SPC x z` | probe B, C | `Buried probe` on the status line; the current buffer does not change; the next `SPC x n` goes to the buffer after it in the order before. |
| `SPC x s` | probe A, B | `Buffer has no associated file`; with a file (a mock one): the write is tried (`write-file-content: ENOENT` in the mock). |
| `SPC x u` | probe B (`b5M`, `b5X`) | After `x`: `Undid: x`, the character is back; two `x` and one `SPC x u` undo one. `3 SPC x u`: the count stays. |
| `SPC x C-c` | probe A | The key throws `EDITOR_QUIT_SIGNAL` (the editor quits). |
| `SPC v` | probe D (`d2 SPC v`) | `visual-line` is off, on, off, on at four presses; the status line does not change; `2 SPC v` leaves the count. |
| `SPC r d` | probe B, C | The buffer `*Capture*` in insert mode: `capture -> daily/2026-12-19.md`, a line with the hour; `C-g` says `Capture aborted` and returns; `C-c C-c` with nothing typed says `Capture empty - aborted`; with text `Captured to daily/2026-12-19.md` and the editor returns to the buffer. |
| `SPC r t` | probe A, B | The buffer `daily/2026-12-19.md` (`# 2026-12-19`, `## Tasks`, `## Notes`); `Daily note: daily/2026-12-19.md`. In the code: the file is made when it is not there and opened then. |
| `SPC d d`, `SPC p d` | probe B (`b6`) | `dired` lists the folder of the file of the buffer (the mock folder is not a directory: `dired: cannot read /mock/proj`); `project-dired` without a root: `No project root detected`. |
| `SPC p r` | probe A, B (`b6c`) | The root of the project is found from the file of the buffer, else from the folder of the editor; nothing is shown on the status line. |
| `SPC p f`, `SPC p s`, `SPC s o` | probe A, C (`c5`) | The errors of the spec, each time pressed. |
| `SPC l l`, `SPC l r` | probe A, B | In a buffer whose major mode is not lisp the status line says so. In lisp: `SPC l l` opens `*tlisp-repl*`; `SPC l r` loads the file of the buffer (`Reload of module the file failed: Cannot read …` for a file that is not on the disk). |
| `SPC g` | probe A | The buffer `*Stagehand*`: the folder of the project, its branch and its status. |
| `SPC !` | probe A; the code | The mode `terminal`, `-- TERMINAL -- (C-\ to return to editor)`; pressed ONCE, in a fixture; no process was left (the table of processes was read after). |
| the twenty keys of `SPC a` | probe A; the code | A fresh editor: `SPC a a` opens `*Fikra*` and says `Fikra mode started (claude)`; six keys end in `Undefined symbol` (the spec). `SPC a q`: `Fikra mode stopped`. `SPC a i`: `*Fikra-Capture*` in insert mode. `SPC a m`: a prompt. `SPC a w`: `Fikra: local tree dirty beyond the latest checkpoint — commit or stash first`. `SPC a o` turns local, ollama, off, local (probe D). `SPC a t` opens `*Fikra-fix-1*`; `SPC a T` opens `*Fikra-Threads*`; `SPC a p`: `Fikra: interaction mode plan`, then `default`; `SPC a d`: `Fikra: no changes in this turn`; `SPC a R`: `Fikra: no captured diff for turn 0`; `SPC a C-r`: `Fikra: no action to revert in this thread`; `SPC a n`: `Fikra: no completed turns`; `SPC a k`: `Fikra: no skills in .fikra/skills/ and no registered workflows`. The six keys that send a text to a model once fikra is started (`SPC a a`, `SPC a e`, `SPC a f`, `SPC a g`, `SPC a r`, `SPC a s`) were NOT pressed after `SPC a a`: they were read in `fikra/workflow.tlisp` and `fikra/mode.tlisp`. |
| `g e`, `g E` | probe C (`c1`), D | Ten columns of one line and two of a second: the cursor goes back two characters each time, to the first character when fewer are left, and from the first column to the last character of the line above; `g E` gives the same places; `3 g e` goes back six; `g e` then `x` deletes the character the cursor is ON. |
| `g _` | probe C | The last character of the line that is not a blank (the first column of a blank line); `2 g _` does not move and the count stays; the next `j` goes two lines down. |
| `g g` | probe D (`d1`) | No count: the first line, its first character that is not a blank; `5 g g`: the fifth line; a count past the last line: the last line (as `G`). |
| `[ [`, `] ]`, `[ ]`, `] [` | probe C (`c1`), E (`e1`) | A boundary is a line whose first column holds `{` (a section) or `}` (the end of one); a line whose `{` is indented is none; when there is none in the direction, the cursor does not move; a count past the last boundary does not move either; the cursor lands on the first character that is not a blank of the boundary. A line that holds the LETTER `f` is a boundary too (the spec). |
| `g ~ ~`, `g u u`, `g U U` | probe B (`b2a` to `b2f`) | The case of the line of the cursor changes; the cursor stays; `3 g u u` changes ONE line and the count stays (`x` then deletes three). |
| `> >`, `< <` | probe B (`b2g` to `b2n`); the code | Two spaces (the shiftwidth) are added before the line, or taken away up to their number; a count gives the number of lines; the cursor stays at its line. |
| `g i` | probe B, C | No earlier insert: insert mode at the cursor and `No previous insert position`; after an insert: the cursor goes back to where that insert ended and insert mode comes on. |
| `g t`, `g T` | probe D (`d2 three tabs`) | With one tab: nothing. With two: the next tab, wrapping past the last; `g T`: the tab before. `2 g t` goes one tab on and the count stays. `gt` as ONE key: `Unbound key: gt`. |
| `g h` | probe B, C, D | From a heading: its parent heading, also with a level left out and blank lines between (`Parent heading at line 1`); elsewhere `No parent heading`. |
| `g O` | probe C | `Headings: 1: # One \| 3: ## Two` on the status line; no list; `Enter` then says `Unbound key: Enter`. |
| `g x` | probe C, D | A checkbox of a list is ticked or unticked; on a line that is none: `Nothing to do at point`; on a heading the text of the buffer does not change (the code: `fold-toggle`). A link was not pressed. |
| `g b` | probe B, C | `No previous position`; in the major mode `markdown` the key runs `markdown-backlinks` (`No file associated with buffer`). |
| `g X` | probe A; the code | `No URL at point`; with a URL the code calls `browse-url` (not pressed). |
| `z t`, `z z`, `z b` | probe B (`b3a` to `b3f`) | The top line of the viewport becomes the line of the cursor, twelve lines above it, twenty-two above it; near the ends the top stays at the first line; the cursor does not move; `3 z z` leaves the count. |
| `z l`, `z h`, `z L`, `z H`, `z s`, `z e` | probe B (`b3g` to `b3t`), C (`c2`); the code | With the cursor at the column 100 of a line of 200: `z s` puts its character first (the viewport goes to the column 100); `z e` puts it last; `z l` and `5 z l` scroll by one and five cells; `z h` back; `z L` by half the pane (forty cells); at the column 0, `z l` carries the cursor to the column 1 (`x` then deletes the SECOND character): the viewport-left-set moves the cursor into the text the window shows; `z H` at the column 5 moves nothing. In a buffer that wraps (the minor mode `visual-line` on) none of them scrolls. |
| `g 0`, `g ^`, `g m`, `g M`, `g $` | probe C (`c2`), D (`d1`) | `g 0`: the first character of the screen line; `g ^`: its first that is not a blank; `g m`: half the width of the text from the first shown (the last character of a short line); `g M`: half the line, `75 g M`: three quarters, `100 g M`: the last character, `101 g M`: half; `g $`: the last character of the screen line, `3 g $`: two lines lower, a count past the last line: the last line. With the lines wrapping: the screen row of the cursor. |
| the keys `g …` in a buffer of the major mode `adw` | probe G | `g e` and `g g` run as in every buffer. |

Two slips of the tab, told here:

- The probes A to G were run through the wrapper of the tab WITHOUT the runner of the machine
  (`scripts/run-bounded.ts`), against the rule of `rules/machine.md`; each is one file of less than
  four minutes. The test of the red ran through the runner.
- The first run of probe A pressed the keys of fikra in a fixture whose folder of the project was
  THIS WORKTREE: `SPC a t`, `SPC a T` and `SPC a p` made `.tmax/fikra/threads/{fix-1,fix-2,main}/state.json`
  in it (a folder that git ignores; it held nothing before: its three files were newer than the
  census). The three files and the five empty folders were removed by their exact names, and the
  tree was read after each probe: no folder `.tmax` stands.

Lines of correction after round 1 (a row of the table is not changed; a correction is a new line):

- The row "the space bar alone" names probe C for all its facts: the status `SPC-` is in `probe-a.log` (the key `" "`), the four
  cases (`SPC q`, `SPC SPC`, `SPC 3 x`, `SPC Escape`) are in `probe-b.log` (`b5T` to `b5W`), and probe C gives the thirteen keys
  of the popup and the row keyed `" "`.
- The row "`z l`, `z h`, `z L`, `z H`, `z s`, `z e`" is also the row of `z Left` and `z Right` (the same commands; `probe-b.log`
  `b3j`, `b3k`; `probe-h.log` with a count: read, three cells).

The measures of round 1 (each made after the verdict; `probe-j.log`, `probe-j.test.ts`):

| What | By what | Observed |
|---|---|---|
| `SPC a b` after `SPC a m` (then `Escape`), after `SPC a C-r`, after `SPC a i` then `C-c C-k` | probe J (`j1`) | The key no longer ends in `Undefined symbol`: the status line says `Fikra: backend null not available`. The grader had read `Fikra: no backends available` in the code and did not press: the measure names the other line. |
| `SPC a e` after `SPC a C-r` | probe J | `Undefined symbol: fikra-explain` still (the module of the workflows is loaded by the start of Fikra alone). |
| `SPC p r` with a file in a folder that is no project | probe J | `No project root detected` on the status line. |
| A count before `SPC x C-c` | probe H (`3 [SPC x C-c]`) | The key throws the signal of the quit with the count still 3. |
| The second window of the composer of `SPC a i`, the three cases of `SPC a d`, the line of `SPC a R`, the folder of `SPC x f`, the folder that is no repository of `SPC g` | the code (`fikra/capture.tlisp`, `fikra/diff.tlisp`, `completion/file-table.tlisp`, `stagehand/status.tlisp`) | Read, not pressed: a fixture has no renderer for a window, and the three others need a thread, a file or a repository. |

Four keys carry their sentence of a count from the code and not from a press: `SPC a a`, `SPC a t`, `SPC a T` and `SPC a p`
write under the project; no function under `src/tlisp/core/fikra/` reads a count (`grep -r vim-count` there gives nothing), and
the sixteen keys of `SPC a` that were pressed with a count leave it (`probe-h.log`).

## Round 1 — 2026-12-19

- **Head:** `436b1a56`, "docs(manuals): #470 piece 2 — the chapter Key Bindings names the 91 keys that follow a leader…".
  **Grader:** glm-5.4[1m] (codex at its limit until 24 December: `GRADE/470-p2/round-1/FORCE-GLM`); 14:38:09 to 14:49:03.
- **Verdict:** C-1 MET; C-2 MET; C-3 NOT MET; C-4 MET (record); C-5 MET (record); C-6 MET (record); C-7 MET (record);
  C-8 MET (record); C-9 MET (record). `GRADE: 7/10`.
- **Coach:** none (a round without a coach, by the lighter loop).
- **Classes:** (1) a sentence wider or narrower than the code on a case left out (F-2, F-3, F-5, F-11, F-12, F-13, F-14,
  F-15); (2) an effect of a command not said (F-4, F-6); (3) the count of one item (F-1); (4) the names of five buffers (F-7);
  (5) the places and the missing row of the table of the measures (F-8, F-9, F-10).
- **Fix:** the commit `18649143`, "docs(manuals): #470 piece 2 — the fix of round 1…" — the block of the piece is its source
  again (22 items written again, the intro of the keys `SPC a` and of the keys `z`); the lines of correction above; the fault of
  `SPC x r` under "Out of this piece" of the spec and in the list of Q-5. Measured on `18649143` (`green-r1b.log`, `make-info-r1b.log`,
  `typecheck-*-r1.log`): the six rows pass; `make info` with no warning; `tmax.info` byte for byte its build (180,141 bytes); the
  four typechecks exit 0. The thirteen reader files are run on the commit of the spec and the record (the tree must be clean):
  their table is named in the section of the next round.
- **Tokens (bytes / 4):** prompt 22,381 (89,526 bytes), spec 3,377 (13,508 bytes), verdict 4,022 (16,088 bytes), coach 0.
- **After the fix, before round 2:** the thirteen reader files on the commit of the spec and the record of round 1: 13 green,
  219 tests (`GRADE/470-p2/step3-r1.table`); `main` moved to `908b33a7` (the landing of #506: `tmax-use/`,
  `scripts/run-unit-tests.ts`, `bench/`, two test files; nothing under `docs/tmax`, `src/` or the test of the row), and the branch
  is REBASED on it at 15:01, with no conflict: the five commits are renamed — `a5650611` (the red test), `c8700668` (the spec and the
  record), `40dfe432` (the text), `1f2040ca` (the fix of round 1), `6ace7562` (the findings of round 1). On `6ace7562`: the six rows
  pass (`green-rebase-1.log`); `make info` changes no byte; the four typechecks exit 0 (`typecheck-*-rr.log`). The label
  `docs-470-p2` on GitHub stands at the commits before the rebase (`1b187ab1`): it is stale, and nothing is pushed to it (never a
  force push).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
