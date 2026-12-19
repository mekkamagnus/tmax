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
| F-15 | 1 | C-2 | LOW | The item `SPC a R`: the line is said also when the last turn changed no file, with its number | fixed after round 1 |
| F-16 | 2 | C-2 | HIGH | The intro of the keys `SPC a` says only the start of Fikra loads the module of the workflows: `SPC a k` loads it too when the project has no skill | fixed after round 2 |
| F-17 | 2 | C-2 | MEDIUM | The item `SPC a b` gives a closed list of the keys that load its module: `SPC a t` loads it too | fixed after round 2 |
| F-18 | 2 | C-2 | MEDIUM | The item `SPC a s` does not say that the key starts Fikra when it is not started | fixed after round 2 |
| F-19 | 2 | C-3 | MEDIUM | `g O`, `g b`, `g h`, `g x` say a count stays: in a buffer of the major mode `markdown` the handler discards it after the command of the mode | fixed after round 2 |
| F-20 | 2 | C-2 | MEDIUM | `SPC p f` and `SPC p s`: the error comes only with a root of a project found; with none, the status line says `No project root — cannot find files` (`… cannot search`) | fixed after round 2 |
| F-21 | 2 | C-2 | MEDIUM | The item `SPC l l` says the result is shown in `*tlisp-repl*`: the editor stays in the buffer; in the REPL itself the key does nothing | fixed after round 2 |
| F-22 | 2 | C-2 | MEDIUM | The item `SPC l r` leaves out two refusals: a buffer without a file, a buffer with changes that are not saved | fixed after round 2 |
| F-23 | 2 | C-2 | MEDIUM | The item `SPC a b` says nothing of the case with no backend found | fixed after round 2 |
| F-24 | 2 | C-4 | LOW | The record says "the sixteen keys of `SPC a`" were pressed with a count: the log holds ten | fixed after round 2 |
| F-25 | 2 | C-2 | LOW | The item `g e` says it skips the blanks: it skips every character that is not of a word | fixed after round 2 |
| F-26 | 2 | C-2 | LOW | The item `SPC a i` leaves out `C-c C-c` with nothing typed (`Empty message — type something first`) | fixed after round 2 |
| F-27 | 2 | C-2 | LOW | The item `SPC a w` says "changes that are not committed": the code refuses on changes beyond the latest checkpoint | fixed after round 2 |
| F-28 | 2 | C-2 | LOW | The item `SPC r d` leaves out the press while a capture is open | fixed after round 2 |
| F-29 | 2 | C-2 | LOW | `SPC e e` with no form before the cursor (`No sexp before point`) and `SPC x s` when the file changed on the disk are not said | fixed after round 2 |
| F-30 | 2 | C-5 | LOW | The row of F-15 ended with an empty seventh cell | fixed after round 2 |
| F-31 | 2 | C-4 | LOW | The row of `g x` says "A link was not pressed" with no reason | fixed after round 2 |
| F-32 | 3 | C-2 | MEDIUM | The item `SPC e e` says the status line shows `No sexp before point`: the message of the log that follows covers it (`eval-last-sexp: no sexp before point`) | fixed after round 3 (no new round: the piece lands at 8) |
| F-33 | 3 | C-2 | MEDIUM | The item `SPC x s` says nothing is written when the file changed on the disk: the refusal needs the time of a save made in this editor | fixed after round 3 (no new round: the piece lands at 8) |
| F-34 | 3 | C-2 | MEDIUM | The item `g E` says it moves the cursor as `g e` does: it skips blanks alone and lands on a sign of punctuation between | fixed after round 3 (no new round: the piece lands at 8) |
| F-35 | 3 | C-2 | LOW | The intro of the keys `SPC a` and five items say `SPC a k` loads the module of the workflows with no condition: when the project has no skill | fixed after round 3 (no new round: the piece lands at 8) |
| F-36 | 3 | C-2 | LOW | `SPC r d` and `SPC r t` give the date of the measure as the name of the note; the note is made from the template of the user when there is one | fixed after round 3 (no new round: the piece lands at 8) |
| F-37 | 3 | C-2 | LOW | The item `SPC a n` does not name the last turn in the view (`Fikra: no further turns with captured diffs`) | fixed after round 3 (no new round: the piece lands at 8) |
| F-38 | 3 | C-4 | LOW | The lines of correction and the measures of rounds 1 and 2 stood at the end of the section of round 1, not under "Measured before round 1" | fixed after round 3 (no new round: the piece lands at 8) |

A CORRECTION (2026-12-19, at the landing; a finding of the seventh read of the Evidence): F-24 above is written LOW in this table; the grade of round 2 gives it MEDIUM (its finding 9, `GRADE/470-p2/round-2/grade.md`). By its grade, round 2 named 1 HIGH, 8 MEDIUM, 7 LOW; by this table, 1 HIGH, 7 MEDIUM and 8 LOW. The row stays as it was written.
A CORRECTION (2026-12-19, at the landing; a finding of the eighth read of the Evidence): F-30 above is filed under C-5, the criterion of the mutation run. It is a point of this table itself (the empty seventh cell of the row of F-15), as the grade of round 2 wrote it (line 19 of `GRADE/470-p2/round-2/grade.md`, LOW); the mutation run is not touched by it. The row stays as it was written.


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

A CORRECTION (2026-12-19, at the landing; a finding of the sixth read of the Evidence): the row above says `on the commit of the test`. The log names `244c1b1c`, the head BEFORE the commit `a5650611` (its first line is stamped 14:12:56; the commit is of 14:13:29). The row stays as it was written.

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

A CORRECTION (2026-12-19, at the landing; a finding of the seventh read of the Evidence): the row `g e`, `g E` of the table above cites probe D as well as probe C. `probe-d.log` holds no line of either key (0 line): their presses are in probe C (`c1`: 20 lines of a press). The row stays as it was written.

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

Lines of correction after round 2:

- "The sixteen keys of `SPC a` that were pressed with a count leave it" is wrong: `probe-h.log` holds TEN (`SPC a q`, `SPC a i`,
  `SPC a m`, `SPC a o`, `SPC a w`, `SPC a d`, `SPC a R`, `SPC a C-r`, `SPC a n`, `SPC a k`). Twenty keys less the six not loaded
  in a fresh editor and the four read in their code give ten.
- The row "`SPC l l`, `SPC l r`" says that `SPC l l` "opens `*tlisp-repl*`": the result is WRITTEN in `*tlisp-repl*`, which is not
  shown; the editor stays in the buffer `probe`, in the normal state, the cursor where it was (`probe-c.log` `c5`).
- The row "`g x`" says "A link was not pressed" with no reason: on a link `markdown-do` follows it (`markdown-follow-link`,
  `markdown-follow-wiki-link`, `commands/markdown/formatting.tlisp`), which opens the target of the link — a file in a buffer, or
  a page in the browser for a link of the web. The probes press no key that acts outside the editor or opens a browser.
- The rows "`SPC p f`, `SPC p s`, `SPC s o`" and the item of `SPC p f`: the two errors come WITH A ROOT FOUND (the fixture's
  folder of the project was this worktree). With no root, the code says `No project root — cannot find files` and `No project
  root — cannot search` (read, not pressed: a fixture finds a root from its folder).
- The row "`g e`, `g E`": `3 g e` goes six characters back on that line; on `alpha beta gamma-delta epsilon` followed by three
  lines, from its last character, it goes seven (`probe-k.log`). The item says "a number of steps back".

The measures of round 2 (each made after the verdict or after the coach; `probe-k.test.ts`, `probe-l.test.ts`, `probe-m.test.ts`
and their logs):

| What | By what | Observed |
|---|---|---|
| `3 g h`, `3 g O`, `3 g x`, `3 g b` in a buffer whose major mode is `markdown`, then `j` | probe K | The count is discarded: `j` goes ONE line down. In a buffer of no major mode the same `3 g h` then `j` goes three lines down. |
| Is the module of the workflows loaded by `SPC a k` | probe L (`(featurep "fikra-workflow")`) | A fresh editor: `null`. After `SPC a k`: `true`; `fikra-adapter` is still `null`; `fikra-mode` `true`. The five keys were NOT pressed after it (they send a text to a model). |
| `SPC a k`, then `SPC a s` with nothing selected | probe M | No `Undefined symbol`: the status line ends with `Fikra: no selection — select text first` (Fikra was started first: the file `state.json` of its thread `main` was written under the project). |
| `g e` on `ab, cd; ef` from the column 5 | probe K | The cursor goes to the column 1: the characters that are not of a word are skipped. |
| `SPC l r` in lisp: without a file; with a file and a change not saved | probe K | `This buffer has no file: there is nothing to load again`; `This buffer has changes that are not saved: save it first, then load its module again`. |
| `SPC l l` pressed in the REPL itself | probe K | `In the REPL, recall a form with Up or M-p and press Enter`; the editor stays there. |
| `SPC a i`, then `C-c C-c` with nothing typed | probe K | `Empty message — type something first`; the composer stays. |
| `SPC r d` while a capture is open | probe K | The editor is in insert mode in `*Capture*`: the keys of the second press are typed as text (five characters). The line `Capture in progress …` of the code is reached from the normal state only. |
| The file that cannot be read (`SPC l r`) | probe B (`b5B`, round 0) | The status line says `Reload of module the file failed: Cannot read …`: the coach wrote that the failure goes to `*Messages*` alone; the measure says the status line. |

A CORRECTION (2026-12-19, at the landing; a finding of the ninth read of the Evidence): the row above says that in a buffer of no major mode `3 g h` then `j` "goes three lines down". `probe-k.log` gives the cursor from line 1 to line 3 after `j`: two lines, on a text of three lines; what tells that the count stays is `count true 3` after `3 g h`. The row stays as it was written.

Read in the code and not pressed: `SPC a t` then `SPC a b` (the key writes a thread under the project: `fikra-thread-new` begins
with `(require-module fikra/adapter)`, `fikra/thread.tlisp`); `SPC p f` and `SPC p s` with no root; `SPC x s` when the file changed
on the disk; `SPC e e` with no form before the cursor.


Lines of correction after round 3:

- The row "`SPC e e`, `SPC e b`" of the first table and the sentence of round 2 that calls the case with no form "read in the code
  and not pressed": it was pressed once (`probe-e.log`, the direct call): the status line says `eval-last-sexp: no sexp before
  point`. The item said the line the command sets, which the message of the log covers.
- The row "`SPC r d`", "`SPC r t`": `daily/2026-12-19.md` is the name of THAT DAY.

The measures of round 3 (made after the verdict; `probe-n.test.ts`, `probe-n.log`):

| What | By what | Observed |
|---|---|---|
| `g e` and `g E` on `ab, cd; ef` from the column 5 | probe N | `g e` goes to the column 1 (`b`); `g E` to the column 2 (the comma). |
| `g e` and `g E` on `ab cd  ef` from the column 7 | probe N | Both go to the column 4. |
| `g e` and `g E` from the first column of a line whose line above is `def ghi, ` | probe N | `g e` goes to the column 6 (`i`); `g E` to the column 7 (the comma). |
| The typechecks and the thirteen reader files after the fix of round 2 | `step3-r2.table` on `6d94d047` | The four exit 0; 13 green, 219 tests. |

A CORRECTION (2026-12-19, at the landing; a finding of the sixth read of the Evidence): the row above and the section of round 1 say `219 tests` for the thirteen reader files. Their tables give 191: the sum of the column of tests of the 13 rows of `step3-r1.table` (on `1b187ab1`) and of `step3-r2.table` (on `6d94d047`), 3 + 3 + 15 + 6 + 5 + 28 + 26 + 5 + 6 + 28 + 19 + 32 + 15; 191 pass in each. The two lines stay as they were written.

Read in the code and not pressed: `SPC x s` when the file changed on the disk after a save (`commands/save.tlisp`: the time of
the file is kept at the save, and the check needs it); `SPC a k` in a project with a skill (`fikra/skills.tlisp`: the test of
the rows stops at the first skill); the template of the user for the note of the day (`markdown/knowledge.tlisp`);
`SPC a n` at the last turn (`fikra/diff.tlisp`).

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

## Round 2 — 2026-12-19

- **Head:** `2048493f`, "docs(specs): RECORD-470 (piece 2) — the rebase of the branch on main 908b33a7 …". **Grader:**
  glm-5.4[1m]; 15:02:47 to 15:12:12 (the file of reasons of the round names 15:03: the clock read 15:02:47 at its start).
- **Verdict:** C-1 MET; C-2 NOT MET; C-3 NOT MET; C-4 MET (record); C-5 MET (record); C-6 MET (record); C-7 MET (record);
  C-8 MET (record); C-9 MET (record). `GRADE: 6/10`.
- **Coach:** glm-5.4[1m], 15:13:07 to 15:17:42, sixteen lines (`GRADE/470-p2/round-2/COACH.md`); they are the rows F-16 to F-31
  of the table. Each was read against the code and a measure before the fix. Two changed what the tab meant to do (F-17: the list
  of the keys that load a module is written open; F-27: `Fikra: already in worktree mode` is not reached by `SPC a w`, and that
  sentence of the draft went). Three did not hold as written: F-16 asked for `SPC a k` then `SPC a e`, which sends the text of
  the buffer to a model (the module was measured by `featurep` instead); F-22 said a failed reload is written to `*Messages*`
  alone (the measure shows the status line); F-23 read the line `Fikra: backend null not available` as the case of a minibuffer
  left without a choice (the code and the measure: `fikra-set-backend` is called with `nil` when no backend is found, and its
  line covers the line of the prompt).
- **Classes:** (1) a module loaded by another key than the tab had read (F-16, F-17); (2) the cases of a command left out or
  widened (F-18, F-20, F-22, F-23, F-26, F-27, F-28, F-29); (3) the count in a buffer of a major mode (F-19); (4) what is shown
  and what is not (F-21); (5) the record (F-24, F-30, F-31); (6) a sentence true of one line and written as a rule (F-25, and
  the "six characters" the tab found by its own measure).
- **Fix:** the commit `82af0b5f`, "docs(manuals): #470 piece 2 — the fix of round 2…" — nineteen items and the intro of the keys
  `SPC a` written again from the source of the block; the lines of correction above; the spec says the same of the keys that load
  a module. Measured on `82af0b5f` (`green-r2.log`, `make-info-r2.log`): the six rows pass; `make info` with no warning;
  `tmax.info` byte for byte its build (182,873 bytes). The four typechecks and the thirteen reader files are run on the commit of
  the spec and the record: their table is named in the section of the next round.
- **Tokens (bytes / 4):** prompt 24,700 (98,800 bytes), spec 3,609 (14,436 bytes), verdict 4,056 (16,227 bytes), coach 2,843
  (11,373 bytes); the prompt of the coach 2,294 (9,176 bytes).

## Round 3 — 2026-12-19

- **Head:** `6d94d047`, "docs(specs): SPEC-470 and RECORD-470 (piece 2) — the findings of round 2 …". **Grader:**
  glm-5.4[1m]; 15:24:20 to 15:38:02.
- **Verdict:** C-1 MET; C-2 NOT MET; C-3 MET; C-4 MET (record); C-5 MET (record); C-6 MET (record); C-7 MET (record);
  C-8 MET (record); C-9 MET (record). `GRADE: 8/10`.
- **Coach:** none (the coach runs after round 2 only).
- **Classes:** (1) a line of the status line that the call which follows covers (F-32); (2) a condition left out of a sentence
  (F-33, F-34, F-35, F-36, F-37); (3) the place of the measures in the record (F-38).
- **Fix:** the commit `0ef63166`, "docs(manuals): #470 piece 2 — the fix of round 3 (the piece lands at 8)…" — thirteen items and
  the intro of the keys `SPC a` written again from the source of the block; the lines and the measures above; the blocks of the
  measures of rounds 1 and 2 stand under "Measured before round 1". Measured on `0ef63166` (`green-r3.log`, `make-info-r3.log`):
  the six rows pass; `make info` with no warning; `tmax.info` byte for byte its build (184,145 bytes).
- **Tokens (bytes / 4):** prompt 26,042 (104,171 bytes), spec 3,690 (14,763 bytes), verdict 3,938 (15,753 bytes), coach 0.
- **The cap:** three rounds gave 7, 6 and 8. By word 23 of `MANUALS-ORDER.md` a documentation row at 8 LANDS AT 8: the findings
  of round 3 are fixed with no new round (no fresh read of the fix), then the chain of the end, and the comment on the issue
  says the three grades and what round 3 named.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
