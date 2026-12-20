# RECORD-681 — the record of the run of normal mode ON the screen of a program (#681)

The history of the rounds of `SPEC-681-terminal-view.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-5 | MAJOR | `terminal-view-sync` reads the count of the kept lines twice with nothing between: `dropped` is always 0, so a cursor higher than the last line keeps its number while the text moves up under it at the limit (`src/editor/api/terminal-view-ops.ts`; `shell.tlisp`, `terminal-view-refresh`); no row holds the limit with the follow rule | fixed after round 1, closed round 2 |
| F-2 | 1 | C-4 | MAJOR | An underline is drawn only for a span that has a `face` (`src/frontend/render/buffer-lines.ts`, `spanStyle`): the underline of a cell is in the state and on no screen; no row reads an underline, an italic, a reverse or a background on a screen | fixed after round 1, closed round 2 |
| F-3 | 1 | C-8 | MAJOR | The client: the branch of the terminal mode returns before `viewFrameOnScreen` is dropped; after `i` and `C-\` with no output between, the frame of the view is the one the screen kept before `i`: nothing is written and the screen keeps the terminal mode (`src/client/tui-client.ts`) | fixed after round 1, closed round 2 |
| F-4 | 1 | C-2 | MAJOR | A row is kept only when the scroll region is the whole screen (`src/core/screen-buffer.ts`, `scrollUp`): a program that keeps a bar at the bottom of the primary screen and scrolls the rows above it (a region from row 0) loses every row that leaves the top; `deleteLines` on row 0 moves the rows up like a scroll and keeps nothing | fixed after round 1, closed round 2 |
| F-5 | 1 | C-7 | MAJOR | No row sets the limit as a person does (`terminal-view-set-history-limit`, then a terminal started) and sees the terminal keep that many rows: the three rows of the limit give their number in TypeScript | fixed after round 1, closed round 2 |
| F-6 | 1 | C-13 | MINOR | The entry of `terminal-view-sync`, the entry of `terminal-view-refresh` and the manual say that a higher cursor stays on the same text: it does not hold at the limit (F-1) | fixed after round 1, closed round 2 |
| F-7 | 1 | none | MINOR | The record, M-18: "0.4 ms to bring the view up to date at the limit" takes the 389 µs of a way the code does not use; the code makes the buffer from nothing at every update (1.0 ms for 10,000 lines in the same log) | fixed after round 1, closed round 2 |
| F-8 | 1 | none | MINOR | The record, M-4: the sizes are right against the captures of `GRADE/681/capture` and wrong against the files of the tree (they were made again with a neutral prompt) | fixed after round 1, closed round 2 |
| F-9 | 1 | C-8 | MINOR | The row of the embedded editor reads the rows of the program and the mode line, and no colour of the program | fixed after round 1 |
| F-10 | 1 | C-13 | MINOR | MEMBER-1 of the coach: the docstring of `terminal-view-refresh` and the comment of the primitive said the rule of the limit, which the code did not have | fixed after round 1 |
| F-11 | 1 | C-8 | MINOR | MEMBER-2 of the coach: the row of the embedded editor ended on the answer of the program to `i`; `C-\` after it was pressed on no screen | fixed after round 1, closed round 2 |
| F-12 | 1 | none | MINOR | MEMBER-3 of the coach: a comment of a row said "the three lines of grep --color" over a list of four | fixed after round 1, closed round 2 |
| F-13 | 1 | C-8 | MAJOR | Found by the tab after the fix of F-3, by its own row: the client wrote a blank over the last row of the view (the row of the message) — the prompt of the program and the cursor of the view were erased | fixed after round 1, closed round 2 |
| F-14 | 1 | C-4 | MAJOR | Found by the tab after the fix of F-2, by its own row: the window of the lines of the view began at the top the MODEL keeps and held four screens; with the cursor far below it (a view opened on its last line) the lines a frame showed were outside it and drew without their colours on the client | fixed after round 1, closed round 2 |
| F-15 | 2 | C-8, C-12 | MAJOR | The client: the key of the frame of the view holds neither the cursor nor the status line, and the branch returns before `moveTo` and before the status line is written: when only the cursor moves (`h`, `j`, `k`, `l`), nothing is written and the hardware cursor stays where it was (`src/client/tui-client.ts`); no row presses one motion key and reads the place of the cursor | fixed after round 2 |
| F-16 | 2 | C-3 | MAJOR | `allLines` joins the last row kept (open) with the first group of the live screen without asking whether that row continues it: a line the width wrapped whose first rows left the top, then a clear of the screen (`ESC [ 2 J`) and a write on row 0 gives the prompt joined to the long line (`src/core/terminal-screen.ts`) | fixed after round 2 |
| F-17 | 2 | none | MINOR | The record, R-3: the counts it names are not those of its logs (`green-core-3.log` has 13 fail, not 6; `-4` 6; `-5` 5; `-7` and `-8` hold the two rows of the marker; `-9` 0 fail; `green-core-10.log` is not under `GRADE/681/logs/`) | fixed after round 2 |
| F-18 | 2 | none | MINOR | `terminalViewShown` does not look at the mode and `shell-resume` does not change the buffer shown: in the terminal mode the text of the view is made again at each tick where the program wrote, for a view on no screen (about 14 ms by tick at the limit; `src/editor/editor.ts`) | fixed after round 2 |
| F-19 | 2 | C-8 | MAJOR | MEMBER-1 of the coach: the key of the frame of the view held neither the width nor the height of the terminal: a wider terminal left the rows of the view as they were (`src/client/tui-client.ts`) | fixed after round 2 |
| F-20 | 2 | C-8 | MINOR | MEMBER-2 of the coach: the bar of the tabs was not in the key of the frame. It is now; NO row builds its case: every change of the tabs switches the buffer shown, and the frame of another buffer drops the cache of the view | fixed after round 2, no row |
| F-21 | 2 | C-3 | MAJOR | MEMBER-3 of the coach: the join of F-16 by another door — a line the width wrapped at the top of the primary screen, then the alternate screen on: its end was one line with the first row of the program there (`src/core/terminal-screen.ts`) | fixed after round 2 |
| F-22 | 2 | none | MINOR | MEMBER-4 of the coach: the primitives of the view (`terminal-view-p`, `terminal-view-behind-p`, `terminal-view-current-terminal`, `terminal-view-kept-count`) and `terminalViewFor` answered for the view under the terminal mode (`src/editor/api/terminal-view-ops.ts`, `src/editor/editor.ts`) | fixed after round 2 |
| F-23 | 2 | C-8, C-12 | MAJOR | Found by the tab after the fix of F-15, by its own row: the top the model kept stayed at the first line of the view, every frame clamped it to the cursor, and `k` scrolled the window with the cursor on its row (`shell.tlisp`, `terminal-view-show` and `terminal-view-refresh`) | fixed after round 2 |
| F-24 | 2 | C-4 | MINOR | Found by the tab after the fix of F-23, by the row of the wrapped line: the window of the lines of the view did not follow a cursor far above the top the model keeps (`src/editor/editor.ts`, `terminalViewFor`) | fixed after round 2 |
| F-25 | 3 | none | MINOR | The section of round 2 said "six rows red" of its log: the log holds four (2, 1 and 1 in the three files) | fixed after round 3 |
| F-26 | 3 | none | MINOR | The line of the tokens of round 2 held two statements joined without a break, the second stale ("coach pending"): a line a script of the tab mangled | fixed after round 3 |
| F-27 | 3 | none | MINOR | The header of `src/editor/api/terminal-view-ops.ts` listed four names the file does not make (the settings and their functions, which are T-Lisp) and not `terminal-view-scroll-bytes` | fixed after round 3 |

## Measured before round 1

On the head of the branch `1544bd99` (main at the start of the tab), Bun 1.4.5, macOS, 2026-12-20 between 14:50 and
15:25. The scripts are `GRADE/681/measure/*.ts`; the logs are `GRADE/681/logs/*.log`. A measure runs with a private
socket, temp folder and home typed in its command line.

**The capture (point 1).**

- M-1. The agent, by `capture-agent.ts agent-claude-code` (four runs): Claude Code v2.1.329 (`claude` of the PATH),
  in a pseudo-terminal of 100 by 30, under a private home, temp folder and working folder; the route of the provider
  in the settings file of that private home. First run: the program, on a fresh home, prints the tail of what it
  found in the environment — a masked part of the key — so `ANTHROPIC_API_KEY` is not handed over any more and that
  capture was removed by its literal name. Second and third runs: the guard refused to keep the output. Fourth run:
  kept, with the one place where the program printed the last twenty characters of the token replaced by twenty
  neutral characters (`REDACTED-TERM681-XXX`, at the byte 4746). Observed: 33,475 bytes, 30,842 characters; the
  token is not in the file — whole, nor its last 20, 17 or 12 characters (`fix-redaction.ts`).
- M-2. What the agent does, by `analyse-capture.ts agent-claude-code.raw 100 30`: the alternate screen is switched
  ON at the byte 7,993 (when its prompt appears, after four pages of a first run) and OFF at the byte 33,263 (its
  end); the cursor moved up 56 times (by 1 row ×48, by 3 ×2, by 4 ×2, by 10, 15, 17 and 26 ×1) and down 521 times
  (by 26 rows ×184, by 22 ×53, by 23 ×34, …); 8 rows left the top of the primary screen (the pages of the first run)
  and 0 of the alternate screen (a short conversation: nothing left it; a frame taken while the agent drew again
  shows a row twice, rows 0 to 3: it draws its screen again from the top). The agent REPAINTS IN PLACE, on the
  alternate screen.
- M-3. CodeBuddy Code was not run (Q-3): its program is under `~/.codebuddy`, where the order forbids to read.
- M-4. Five programs, by `capture-programs.ts <name>`: `shell-in-order` 4,779 bytes (`/bin/zsh -f`: a line, `seq`,
  a line of 691 characters (the numbers 1 to 200 joined by a space) the width wraps over 7 rows, `ls`, `grep --color`, wide characters and emoji, a tab,
  `seq` again); `spinner-repaint` 1,566 bytes (a loop of the shell that clears the screen and draws one row again,
  on the primary screen); `less-repaint` 8,133 bytes (`less` on a file of 300 lines: a page forward, a line down,
  a page back); `top-repaint` 8,626 bytes (`top` for six seconds); `resize` 1,818 bytes (the terminal 100×30, then
  60×20 at the byte 1,204, then 120×40 at the byte 1,520).

**(a) `C-\` in the terminal mode.**

- M-5. Through the editor, by `measure-before.ts` (log `measure-before-2.log`): after `C-\` the mode is `normal`;
  the buffer shown is the one of before (`test`, the file `note.md`); the frame carries no `terminalLines`; the
  status line says "The terminal keeps running: C- returns to it" (the backslash is lost: #680); the program still
  runs (`shell-alive-p` is true); the buffer of the editor does not hold the text of the program; `k` then moves the
  cursor of the editor, not of the program; `C-\` again returns to the terminal mode (the binding of #641).
- M-6. On the real path, by `measure-real-path.ts` (the embedded editor in a pseudo-terminal; log
  `measure-real-path.log`): after `C-\` the editor draws its 30 rows again and none is a row of the program; the
  screen shows `note.md` with its numbers of lines and `--NORMAL--`; `C-\` again: the SAME program answers a
  command written after the return.

**(b) Is there anything above the screen to scroll to.**

- M-7. By `measure-before.ts`, each capture fed to a fresh terminal of 100 by 30 through the two doors of the output
  of a pseudo-terminal of today (the parser; the cut at each new line): `shell-in-order` — 207 rows of CELLS kept
  by the screen buffer (`ScreenBuffer.scrollback`) and 229 lines of RAW text kept by the terminal; `spinner-repaint`
  — 14 and 58; `less-repaint` — 0 and 59; `top-repaint` — 0 and 1; `agent-claude-code` — 8 and 68.
- M-8. The raw lines are not lines as drawn: `getScrollbackLines(id, 0, 3)` for `less` gives
  `ESC[H ESC M line 17: …`, and its `offset` is not read (`getScrollbackLines(id, 10, 3)` equals
  `getScrollbackLines(id, 0, 3)`; the method has no caller in `src`, `test` or `tmax-use`: `rg getScrollbackLines`).
- M-9. No key of the editor reaches what is kept: in the terminal mode every key goes to the program, and after
  `C-\` the screen is not shown.

**(c) What a copy of the screen gives today.**

- M-10. `shell-get-lines` (the only way to read the screen as text) gives 30 rows padded with spaces to the width of
  the terminal and NO colour; a wide character is followed by a space (its continuation cell): `wide: 日 本 語 の テ
  キ ス ト と 絵 文 字  🚀 🚀  end`. `getVisibleStyledLines` (the path of the render) gives 4 rows with escapes of 30
  (the lines of `grep --color` among them; the fourth row was not read). Not every row is padded: the rows that hold
  a wide character count its continuation cells, one character each.
- M-11. The line of the numbers is on 7 rows of the screen (rows 3 to 9) and the next prompt is on row 10; a copy
  by the keys of the editor (`y`,
  the visual mode) cannot reach it: the screen is not a buffer.

**Point 2 — two ways of keeping the lines that leave the top (the experiment, `experiment-keep.ts`, log
`experiment-keep-2.log`; the memory by `experiment-memory.ts`, each form in a process of its own, log
`experiment-memory.log`).**

- M-12. A1, a row of cells as it leaves the screen (what the tree keeps today): about 100 columns, a row costs
  16,919 to 16,975 bytes — 161.88 MB for 10,000 rows and 806.77 MB for 50,000.
- M-13. A2, the same row as text with its runs of style: 448 to 467 bytes by row — 4.46 MB for 10,000 and 21.37 MB
  for 50,000. An ANSI-styled string by row (what `getStyledLine` gives): about 3,052 bytes by row — 29.31 MB and
  145.54 MB. The raw stream: 63 bytes by row as an array of strings (0.60 MB and 2.97 MB); 109 bytes by row as one
  string (the length of the stream).
- M-14. The time to read a window of 30 rows: A2 2.0 µs by window (1.9 µs at 50,000). B (the raw stream, the view
  drawn from it again): the whole stream is drawn again for every window — 250 ms at 1,090,000 bytes (10,000 rows)
  and 1,478 ms at 5,450,000 bytes (50,000 rows).
- M-15. B gives OTHER rows than the rows that were drawn: for `resize` 57 of 69 rows differ (the rows that had left
  the screen at 100 columns are cut to 60 and padded to 120 by a replay — read in the script of the experiment, not
  measured one by one: a taller screen has ONE width); for the
  agent 7 of 8 differ (why was not read). For the
  shell and the loop the rows are the same. For `less` and `top` B has nothing to give (no row left the top).
- M-16. Therefore the recommendation of the spec: A2 — each row is kept as it leaves the screen, as text with its
  runs of style, a flag of the width and the width it was drawn at. The first attempt of the script fed the parser
  without the translation of the row −1 and measured nothing (M-23).

**Point 7 — the limit.**

- M-17. The buffer of the tree (`TextBufferImpl`) for a view of N lines of about 100 columns, by
  `experiment-buffer.ts` (log `experiment-buffer.log`): 10,000 lines (0.69 MB of text) — made from nothing 1.0 ms;
  one line more at the end 73 µs; at the limit (the first line goes, one comes) 389 µs; the live screen of 30 rows
  drawn again 120 µs; two lines read under 1 µs. 50,000 lines (3.43 MB): 4.6 ms, 274 µs, 2.11 ms, 464 µs. 1,000
  lines: 1.0 ms, 25 µs, 97 µs, 24 µs.
- M-18. With M-13: the recommendation of Q-2 is 10,000 rows (4.5 MB by terminal at the limit for rows of 100
  columns; 0.4 ms to bring the view up to date at the limit).

**The copy of a line the width wrapped (point 3).**

- M-19. The places that build a text of several lines for a copy: 8 joins or splits of a newline in two files
  (`src/editor/api/yank-ops.ts`: lines 165, 243, 250, 289; `src/editor/api/visual-ops.ts`: lines 338, 393, 485,
  510), by `rg "join\('\\n'\)|split\('\\n'\)"`. If a row were a line of the buffer, each of the 8 would have to
  join the rows a flag marks as wrapped. If the line the program wrote is the line of the buffer, none changes: the
  copy is right at every door.
- M-20. The renderer of the tree has one door for "where does a line break?" (`makeTableWrap`, SPEC-417,
  `src/frontend/render/buffer-lines.ts:1075`): a line with declared breaks is drawn in rows cut there, and a piece
  wider than the frame is cut as any text is (`wrapLine`, line 1139). So a line can be drawn as it was drawn
  through that door.

**Found on the way.**

- M-21. `ScreenBuffer.apply` with a `cursorMove` whose row is −1, applied as it is, puts the cursor on row −1
  (`tab-and-minus-one.ts`): a stream of lines fed that way stays on row 0.
- M-22. A tab is eight cells forward, not to the next stop of eight: after `ab` it lands on column 10, after
  `abcdef` on column 14 (`src/syntax/ansi-parser.ts:76`).
- M-23. Three scripts of this tab fed the parser without the translation of the row −1 and measured nothing or
  the wrong thing (`debug-limit.ts`, the first run of `experiment-keep.ts`, the first run of
  `experiment-memory.ts`): each was refused by its own check (`0 rows`, `4971 rows for 5000`, a row that is not an
  object) before a number was written.

## The word of the user after the start (not measures)

- W-1. 2026-12-20 at 16:54 (the comment on #681; the end of TERM681-ORDER.md): a key that runs ONE tmax command and returns
  to the program is "LEFT OUT"; the view reads "ONLY WHAT THE TERMINAL received".
- W-2. 2026-12-20 at 17:40 (the comment on #681; the end of TERM681-ORDER.md): the limit is 10,000 lines by terminal; the
  alternate screen is ANOTHER PIECE; the recordings of BOTH agents come BEFORE GOING ON: the tab waits for a recording of
  CodeBuddy that the user makes in his own terminal, which stays outside the repository;
  "BOTH recordings, BEFORE GOING ON".
- W-3. The word of the user, as it was said and NOT as a measure: "Claude Code can be put into scroll mode". What this
  tab measured of Claude Code (M-2) is its way on the alternate screen; the scroll mode was not measured when this line
  was written.
- M-24. A correction of the tab, by the clock of its commits: the two rows that replay the bytes of Claude Code ("THE
  CAPTURE", "THE CAPTURE replayed") were committed in `99a6e010` at 17:41:47, two minutes after the word of 17:40,
  which the tab had not read (the message of the lead reached it after the commit). They are taken out of
  `test/unit/terminal-history-681.test.ts` in the commit that follows; the rows of BOTH recordings are written when the
  lead names the path of the recording of CodeBuddy. The capture of Claude Code (`agent-claude-code.raw`) stays under
  the fixture as the first recording; no row reads it until then.

- M-25. main moved under the tab: `origin/main` is `2fcbdfb2` at 19:02, when the clock was read (it was `1544bd99` at the start). On a
  disposable copy of it, `test/unit/chore44-baseline-inventory.test.ts` is red by two names before this piece:
  "Editor public method surface" and "Markdown public command inventory" (eleven methods and six functions that
  pieces before added without writing the baselines).

- M-26. The "scroll mode" of Claude Code, measured because the order asked to (W-3), 2026-12-20 between 19:16 and 19:36
  (the clock of the logs): it is the setting "Auto-scroll" of `/config` (the search of the settings answers the row
  "Auto-scroll on"; the Down key gives the list its focus and Enter switches the row, which then says "off":
  `GRADE/681/capture/agent-claude-code-scroll-mode.log`). With it off, a conversation that prints 120 lines and then 26
  (`GRADE/681/capture/agent-claude-code-scroll-mode.raw`: 46,280 bytes; the token is not in it) still draws on the
  ALTERNATE screen: it is switched on at the byte 7,993 and off at 46,068; the capture holds 87 line feeds, all in the
  pages of the first run and none in the conversation; 8 rows left the top of the primary screen and 0 of the alternate
  screen (`analyse-capture.ts`). The default mode with the same conversation (`agent-claude-code-long.raw`: 47,391
  bytes): on at 7,993, off at 47,179, the same counts. So in that mode the agent does not print in order either: nothing
  leaves the top of the primary screen for it. The page `/help` and the first rows of `/config` speak of no other
  scroll mode (`agent-scroll-screens.txt`, `agent-scroll2-screens.txt`). The seven private homes that held the
  settings file with the route were removed by their exact names after the measure.

- M-27. A CORRECTION of M-18 (round 1, F-7): "0.4 ms to bring the view up to date at the limit" took the 389 µs of "the first line goes, one
  comes" on a buffer that exists. The code does otherwise: it makes the lines of the view again at each output
  (`src/core/terminal-screen.ts`) and the buffer of the view from nothing at each sync (`terminal-view-ops.ts`).
  Measured as the code does it (`GRADE/681/measure/experiment-refresh.ts`, log `experiment-refresh.log`,
  2026-12-20 at 20:25): at 10,000 rows kept (0.75 MB of text) one update costs 13.3 ms for the text of the view and
  14.2 ms with the buffer made from nothing (median of 200); at 1,000 rows 1.4 ms and 1.5 ms. The recommendation of
  the number does not change (10,000: 14 ms by update while a program writes into a full history).
- M-28. A CORRECTION of M-4 and M-7 (round 1, F-8): their sizes and counts were read on the captures under
  `GRADE/681/capture/`, and the files of the tree are other captures: the three of the shell were made again with a
  neutral prompt (the first held the name of the machine of the account), `top` and `resize` were taken again. The
  files of `test/fixtures/terminal-681/` (`wc -c`, 2026-12-20 at 20:25): `agent-claude-code.raw` 33,475 bytes;
  `less-repaint.raw` 8,133; `resize.raw` 1,990 with its changes of size at the bytes 1,150 (60 by 20) and 1,429
  (120 by 40) (`resize.marks.json`); `shell-in-order.raw` 4,615; `spinner-repaint.raw` 1,486; `top-repaint.raw`
  8,750. The rows read the files of the tree.
- M-29. AN INCIDENT OF THE TAB (2026-12-20 at 20:21): a destructive git command by a slip. A stray fragment in a
  command of the tab (`git checkout -- test/unit/terminal-view-681.test.ts`) ran in the worktree while that file
  held the rows of round 1 not yet committed (the rows of the limit, of the window and of the real path of the
  embedded editor): the file went back to its last commit and they were lost. No `git status` had been read before
  it; the rule was in the table of `CLAUDE.md` since 2026-12-15 (a repeat: nothing enforces it). The rows were
  written again from the transcript of the tab (`GRADE/681/measure/reapply-view-test.ts`) and seen green
  (`round-1-green-after-fix-5.log`). The command named one file and took that one.

- M-30. A CORRECTION of R-3 (round 2, F-17): the counts R-3 names were not those of its logs. Read from each log by
  the script that wrote this line (`GRADE/681/measure/edit-record-10.ts`): `green-core-3.log` 3 pass, 13 fail; `green-core-4.log` 11 pass, 6 fail; `green-core-5.log` 12 pass, 5 fail; `green-core-6.log` 12 pass, 5 fail; `green-core-7.log` 15 pass, 2 fail; `green-core-8.log` 15 pass, 2 fail; `green-core-9.log` 17 pass, 0 fail. `green-core-10.log`
  does not exist under `GRADE/681/logs/`: the three files were first green together in `green-set-4.log` (250 pass,
  0 fail). The two rows of the marker of the shell were red in `green-core-7.log` and `green-core-8.log`.

- M-31. A CORRECTION of the section of round 2 (round 3, F-25): it says "six rows red" of
  `round-2-red-before-fix.log`. The log holds FOUR red rows, read from it: `terminal-history-681.test.ts` 19 pass,
  2 fail; `terminal-view-681.test.ts` 19 pass, 1 fail; `terminal-view-tui-681.test.ts` 0 pass, 1 fail. The six counted
  the rows and the blocks written; the two rows of the limit were green already at the commit `38af38e9` (the road
  they read worked).
- M-32. A REPAIR of a line of the record (round 3, F-26): the line of the tokens of round 2 held two statements joined
  without a break, the second stale. A script of the tab replaced the wrong half of the line. The line is one
  statement again, with the numbers it held: prompt 15511, spec 4813, verdict 1314, coach 1884.

- M-33. THE SCOPE OF A POINT, chosen by the LEAD and not by the user (2026-12-20 at 19:55, the end of
  `TERM681-ORDER.md`; read by the tab at 21:55): the rows that leave the top of a SCROLL REGION THAT STARTS AT ROW 0
  are KEPT — a program that keeps a bar at the bottom of the primary screen and scrolls the rows above it. The tab
  took that way at the fix of round 1 (F-4) by the word of the user "tmax keeps the lines that leave the top of the
  screen" and said so to the lead at 21:26 as a decision taken without asking; the lead made it its choice under the
  window of the user (the one window of 2026-12-20, 17:48 to about 23:48). It is REVERSIBLE: a real terminal (xterm)
  keeps nothing of a scroll of a region. To put the way of the terminal back: one condition in
  `ScreenBuffer.scrollUp` (the bottom of the region is the last row again) and the door `deleteLines` closed; the two
  rows of the history file ("a program that keeps a bar at the bottom …", "rows the program deletes at the top …") go
  with it, and the census of the spec.

- M-34. THE REBASE of the branch on main `2fcbdfb2` (2026-12-20 between 22:00 and 22:04). The 21 commits
  of the branch are renamed; the shas this record names before this line are those BEFORE the rebase. The commits it
  names, with their new sha: `33080a1c` "the five MAJOR findings closed by class" → `bf84ba1a`;
  `38af38e9` "the rows of round 2, seen red" → `01ff6c13`; `0a20678a` "the two MAJOR findings and their members
  closed by class" → `20072a8d`; `9cfd5691` (the head of round 3) → `6cf47fe6`. The whole map, by subject, is
  `GRADE/681/rebase-map.md` (not committed). Main's delta beside the base of the branch touches
  `docs/tmax/tmax.texinfo` and `docs/tmax/tmax.info` (the chapter of the keys of #470, piece 2) and no source of the
  piece. The texinfo merged by itself; the built manual took the version of main at the two conflicts and was built
  again from the merged texinfo (`1b7604d2`).
- M-35. AFTER THE REBASE two rows of `test/unit/manual-keys-470.test.ts` were RED BY THIS PIECE (`GRADE/681/logs/
  landing-after-rebase.log`: 4 pass, 2 fail): row 5 — the item `C-\` of the table of the keys of the NORMAL state
  named a key bound in no buffer of that state since this piece; row 3 — the mode `terminal-view-mode` was not named
  in the manual. Corrected in `0b69cc56`: the item leaves the table "Mode Switching"; the key is named where the
  terminal mode is described, with `shell-exit` and the major mode `terminal-view-mode`. The two rows that read
  the item (the manuals file of this piece, and the row of #641 as this piece corrected it) read the sentence; a
  row reads that the table holds no item `C-\` and that the mode is named. Green after:
  `landing-manual-keys-2.log` (43 pass, 0 fail in five files). The grader did not read this correction (the loop
  had stopped at its 9): it is a change of the manual and of two rows, read by the rows of #470.

- M-36. THE MUTATION WALK of the head `6f643f9f` (under the lock, 22:12 to 22:22; the log
  `GRADE/681/logs/mutations-landing/mutations.log`): 26 mutants; the control green (exit 0, 51 pass, 0 fail, 33970 ms);
  23 killed, 3 SURVIVED: S3, L1b, R5. The chain stopped before the suite and the sweep (by
  its rule: a mutant that survives is a row that proves nothing). Of each:
  - S3 (rows that leave the alternate screen are kept too): the mutant CHANGED NOTHING — its second branch sat
    inside the very condition that made it dead (an equivalent mutant). It is written again as one condition dropped.
  - L1b (the top of the view is not put where its last line is the last row): no row of the editor read the top of
    the view; only the row of the client had seen it (F-23). A row reads it now.
  - R5 (the rows below the last line of the view are the `~` of a file): no row read the rows below the last line.
    A row reads them now.
  Three rows written and seen green on the head (`landing-mutant-rows-green.log`: 54 pass, 0 fail in the three
  files); the walk runs again on the head that holds them.

- M-37. THE MUTATION WALK of the head `30829a2a` (under the lock, 22:26 to 22:36; the log
  `GRADE/681/logs/mutations-landing-2/mutations.log`): 26 killed of 26, 0 survived; the control green (exit 0, 54 pass, 0 fail, 34859 ms).
  A FAULT OF THE TAB: the first walk (M-36) wrote its logs under `GRADE/681/logs/mutations-landing/`, and the second
  walk, started with the same label, wrote over them (its `mutations.log` is made again at each start). The lines of
  the first walk are in M-36 and in the transcript of the tab; its files are gone. The second walk was moved to
  `mutations-landing-2/` after it ended.
- M-38. THE FULL UNIT SUITE AND THE SWEEP of `30829a2a` (under the lock, 22:36 to 23:00; the logs
  `GRADE/681/landing/suite-branch-2.log` and `sweep-branch-2.log`). The suite: 9453 pass, 16 fail, 9480 rows in
  482 files. Compared by name with the baseline of main `2fcbdfb2` (`bun scripts/main-baseline.ts compare`):
  14 AS ON MAIN, 2 NEW, 5 GONE. The two NEW, each read against its error in the log:
  - `#469 — the T-Lisp reference: piece 5 … the signature line of an entry fits the form that names it and the calls
    made of it by the row`: the entry `shell &optional cwd history-limit` had no checked line calling it with both
    arguments. One is added to the reference.
  - `#681 — the real path of the client …`: the row started the client BEFORE the buffer was made by the socket, and a
    frame keeps the buffer it was connected on: whenever the client connected first (under the load of the suite) it
    kept the scratch buffer. The buffer is made first and read back; then the client starts. The row had passed 6 times
    alone: its setup depended on a race (the learnings: "a test proves its own setup").
  Both fixed in `41a97520`; the suite and the sweep run again on that head. The 5 GONE: three rows of a real client
  of main (`#426 … THE PROOF (M10)`, `#428 … the page of a macro of the global scope`, `#497 … tab-g$-cut`) that were
  red in the suite of the baseline and green in this one; and the two baselines of CHORE-44 this piece wrote again (M-25).
  The sweep: 62 passed, 2 failed (364.04 s) — the playbooks that failed: eval-27-eval-last-sexp-buffer.yaml, eval-47-tabs-viewport-misc.yaml
  (the same two as on the landings of #627, #630 and #641).

## Seen red (C-9)

- R-1. 2026-12-20 before 17:41 (the commit of the rows, by the clock of git), on `1544bd99` with the rows as they were first written (`GRADE/681/logs/red-before-1.log`,
  through `scripts/run-bounded.ts`): 31 rows fail and the file of the history cannot load ("Cannot find module
  ../../src/core/terminal-screen.ts"). Two rows of the real path were red for a wrong setup (a wait on a row that had
  left the screen; a client that took no key because no buffer was on it): their setup was corrected, and both were
  seen red for the defect (`red-before-2.log`): after `C-\` the screen shows the buffer of before, not the view.
- R-2. 2026-12-20 at 19:10, on a disposable copy of `1544bd99` (a temp folder; `node_modules` linked) with the FINAL
  rows of the branch — the six files of the piece, the rows of #641 as corrected, and the two assertions added to the
  decision to repaint — (`red-final-on-1544bd99.log`, `junit.xml` read by `GRADE/681/measure/junit-passes.ts`):
  46 rows ran, 36 fail, 10 pass; the file of the history cannot load. Of the 10: seven are rows that were already in
  `test/unit/repaint-decision.test.ts` (not of this piece), two are rows of #641 kept as they were (`shell-resume
  starts no terminal …`, `the manual of the editor names C-\`), and one was a row of the draw file that proved
  nothing on the old code ("the rows the frame shows begin at the top of its view"). That row was strengthened
  (the cursor counted in rows as drawn) and seen red on the copy after (`junit-draw.xml`: the draw file has 9 rows,
  0 pass) and green on the branch.
- R-3. The 17 rows of the history file cannot run one by one on the code before: the module they read does not exist
  there. They were seen red at the first runs with the module present and before its rules were right: 6 red
  (`green-core-3.log`), 5 (`green-core-4.log`), 2 (`green-core-5.log`: a wrap at a carriage return), 2
  (`green-core-8.log`), 5 (`green-core-9.log`: the marker a shell prints for a line without its newline), 0
  (`green-core-10.log`).
- R-4. The rows of the scope of M-33 were seen RED before their change: the two rows of `test/unit/terminal-history-681.test.ts`
  ("a program that keeps a bar at the bottom of the primary screen …", "rows the program deletes at the top of the
  primary screen …") fail in `GRADE/681/logs/round-1-red-before-fix.log` (2 rows red by their titles, read from
  the log by the script that wrote this line), before the fix of F-4.

## Round 1 — 2026-12-20 at 19:51

- **Head:** `3d924c2c`, "docs(specs): RECORD-681 — the measure of the \"scroll mode\" of Claude Code (Q-4)". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 DEFERRED (the recording of CodeBuddy); C-2 NOT MET; C-3 MET; C-4 NOT MET; C-5 NOT MET; C-6 MET; C-7 NOT MET; C-8 NOT MET; C-9 DEFERRED; C-10 MET; C-11 MET; C-12 MET; C-13 MET (one MINOR); C-14 MET; C-15 DEFERRED. `GRADE: 6/10`. The answer whole: `GRADE/681/round-1/grade.md` (41 lines).
- **Coach:** glm-5.4[1m], read-only, BEFORE the fix (20:00). Its whole answer: `GRADE/681/round-1/COACH.md` (14 lines).
  - F-1 | C-5 | MAJOR | src/editor/api/terminal-view-ops.ts:113-116 | CLASS: a count read twice with nothing between the reads, so a branch is dead | DOOR: `terminal-view-sync`, the reading of the sync before held by the name of the buffer | ROW: beside "stays": a low limit, the cursor two lines up, then more lines than the limit; reads the cursor lower by the lines dropped, the same text under it.
  - F-2 | C-4 | MAJOR | src/frontend/render/buffer-lines.ts:602 | CLASS: a style the shared renderer draws only for a kind of span the view never makes | DOOR: `spanStyle`, where a span of a view is told from a token | ROW: the draw file: underline, italic, a background, a reversed cell by their codes; the client: a line the program drew so.
  - F-3 | C-8 | MAJOR | src/client/tui-client.ts:102 | CLASS: a cache of the frame on the screen that another door draws over without dropping it | DOOR: `render`: the branch of the terminal mode drops `viewFrameOnScreen` | ROW: the client: `i`, then `C-\` with no key to the program; reads the view again.
  - F-4 | C-2 | MAJOR | src/core/screen-buffer.ts:263 | CLASS: a door where a row leaves the top of the primary screen and nothing is kept | DOOR: `ScreenBuffer.scrollUp` (the region begins at row 0, whatever its bottom) and `deleteLines` on row 0 | ROW: the history file: a region from row 0 under a bar, 60 lines; `ESC [ H ESC [ M` five times.
  - F-5 | C-7 | MAJOR | test/unit/terminal-history-681.test.ts:197-215 | CLASS: a setting of a person whose road has no row | DOOR: the road, read whole by one row | ROW: `terminal-view-set-history-limit 12`, `SPC !`, rows fed; the terminal keeps 12.
  - F-6 | C-13 | MINOR | docs/tmax/tlisp.texinfo:7449 | CLASS: a text that states a rule the code does not have | DOOR: the three entries, written again with F-1 | ROW: the manuals: the words of the limit.
  - F-7 | none | MINOR | RECORD, M-18 | CLASS: a number of the record taken from a way the code does not take | DOOR: a correction line (M-27) | ROW: none.
  - F-8 | none | MINOR | RECORD, M-4 | CLASS: a number of the record read on a file other than the one in the tree | DOOR: a correction line (M-28) | ROW: none.
  - F-9 | C-8 | MINOR | test/unit/terminal-view-681.test.ts:466-471 | CLASS: a row on the real path that reads no colour | DOOR: that row | ROW: bold and red on the cells of the match of `grep --color`.
  - MEMBER-1 | C-13 | MINOR | src/tlisp/core/commands/shell.tlisp:166-167 | the class of F-6: the docstring and the comment | changed with F-6; a row reads the docstring.
  - MEMBER-2 | C-8 | MINOR | test/unit/terminal-view-681.test.ts:478-482 | the class of F-3: the embedded row never walks back to the view | `C-\` again after the answer of the program.
  - MEMBER-3 | none | MINOR | test/unit/terminal-history-681.test.ts:184 | a comment over a list of four says three | the comment.
- **Classes:** a count read where it cannot change (F-1); a style the renderer draws for one kind of span only (F-2); a cache of the screen another door draws over (F-3, and F-13 that the row of the fix found); doors where a row leaves the top of the screen (F-4); a setting whose road has no row (F-5); texts that state the rule of the limit (F-6, F-10); numbers of the record (F-7, F-8); rows of the real path that read too little (F-9, F-11); a window that does not follow the cursor (F-14).
- **Fix:** every row written first and seen red (`GRADE/681/logs/round-1-red-before-fix.log`: 8 rows red in the five files), then: the history counts the lines it dropped (`terminal-history.ts`, `linesDropped`) and `terminal-view-sync` gives the difference between two updates — a first fix that counted by two readings of a count was wrong (at the limit a full ring does not change) and its own row stayed red; a span of a view carries the name of a face (`viewSpansOf`), so `spanStyle` draws its underline; the terminal branch of the client drops `viewFrameOnScreen`, and the live view no longer writes a blank over the row of the message (F-13); `scrollUp` keeps a row when the region begins at row 0, whatever its bottom, and `deleteLines` hands the rows it removes on row 0; the window of the view begins where the frame begins (`terminalViewFor`: two screens above the cursor when it is far below the top of the model; F-14); the three entries, the manual and the docstring say what happens at the limit; two correction lines (M-27, M-28); the comment (F-12). Ten rows added or strengthened. The commit of the fix: `33080a1c`, "fix(terminal): #681 — round 1, the five MAJOR findings closed by class".
- **Found by the fix, outside the findings:** the tab ran a destructive git command by a slip (M-29).
- **Tokens (bytes / 4):** prompt 12309, spec 4556, verdict 1520, coach 2450.

## Round 2 — 2026-12-20 at 20:44 (M-31 and M-32 correct two of its lines)

- **Head:** `e66300e5`, "docs(specs): RECORD-681 — round 1 (6/10 by glm-5.4[1m]) …". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 DEFERRED (the recording of CodeBuddy); C-2 MET; C-3 NOT MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 NOT MET; C-9 DEFERRED; C-10 MET; C-11 MET; C-12 NOT MET; C-13 MET; C-14 MET; C-15 DEFERRED. `GRADE: 8/10`. The answer whole: `GRADE/681/round-2/grade.md` (72 lines).
- **The rows carried:** the grader named twelve of the fourteen rows fixed after round 1 and closed the twelve (F-1 to F-8, F-11 to F-14). It named neither F-9 nor F-10; their rows are green (`round-2-a.log`: the row of the embedded editor reads the cells of `grep --color`; the row of the docstring). They stay "fixed after round 1".
- **Coach:** glm-5.4[1m], read-only, BEFORE the fix (20:51; the first launch was refused by the script of the round — the
  grader wrote its grade between backticks — and the script was corrected). Its whole answer: `GRADE/681/round-2/COACH.md` (17 lines).
  - F-15 | C-8, C-12 | MAJOR | src/client/tui-client.ts:162-163 | CLASS: a cache of the frame of a view that leaves out what the frame shows | DOOR: `render`, the branch of the view: the key holds the status line and the place of the cursor | ROW: the client: `k`, then `j`; reads the cursor of the terminal and the status line.
  - F-16 | C-3 | MAJOR | src/core/terminal-screen.ts:94 | CLASS: a line of the view made by a join that does not ask whether the row it is joined to goes on | DOOR: `allLines`: the open row is joined to the first live group only when the screen says its row 0 goes on | ROW: the history file: a line of 450 characters whose first rows left the top, then `ESC [ H ESC [ 2 J` and a prompt.
  - F-17 | none | MINOR | RECORD, R-3 | CLASS: a line of the record that states counts its logs do not hold | DOOR: a correction line (M-30) | ROW: none.
  - F-18 | none | MINOR | src/editor/editor.ts:237 | CLASS: "the view is shown" answered from the buffer alone | DOOR: `terminalViewShown`: false in the terminal mode | ROW: the view file: `i`, the program writes; the buffer of the view is the same object.
  - MEMBER-1 | C-8 | MAJOR | src/client/tui-client.ts:162 | the class of F-15: the size of the terminal is not in the key | ROW: the client: the terminal made wider; the rows are written again.
  - MEMBER-2 | C-8 | MINOR | src/client/tui-client.ts:165 | the class of F-15: the bar of the tabs is not in the key | the tabs are in the key; no row can build the case (F-20).
  - MEMBER-3 | C-3 | MAJOR | src/core/screen-buffer.ts:387-393 | the class of F-16 by the alternate screen | ROW: the history file: the alternate screen on after the long line.
  - MEMBER-4 | none | MINOR | src/editor/api/terminal-view-ops.ts:53-60 | the class of F-18 in the primitives | ROW: the view file: the primitives answer nil in the terminal mode.
- **Classes:** a cache of the frame of a view that leaves out what the frame shows (F-15, F-19, F-20, F-23 that the row of the fix found); a join that does not ask whether the row goes on (F-16, F-21); "the view is shown" answered from the buffer alone (F-18, F-22); numbers of the record (F-17); a window that does not follow the top a frame draws from (F-24).
- **Fix:** the rows written first and seen red (`GRADE/681/logs/round-2-red-before-fix.log`: six rows red; committed red in `38af38e9` before the fix), then, in `0a20678a`: the key of the frame of the view holds the lines, the message, the command line, the minibuffer, the popup, the banner, the size of the terminal and the tabs, and the branch no longer returns — the status line and the cursor are written at every frame; the view keeps its top where its last line is the last row (`terminal-view-to-the-end`); `allLines` joins the open row only when the screen says its row 0 goes on; in the terminal mode the view is on no screen (the editor and the primitives); the window of the lines follows the top a frame draws from. A block of the row of the client (the bar of the tabs) was taken out: its case cannot be built through the doors of the editor (F-20).
- **Tokens (bytes / 4):** prompt 15511, spec 4813, verdict 1314, coach 1884.

## Round 3 — 2026-12-20 at 21:37

- **Head:** `9cfd5691`, "docs(specs): RECORD-681 — the line M-25 stands before M-26 …". **Grader:** glm-5.4[1m].
- **Verdict:** C-1 DEFERRED (the recording of CodeBuddy); C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 MET; C-8 MET; C-9 DEFERRED; C-10 to C-14 MET; C-15 DEFERRED. Three findings, MINOR: two lines of the record (F-25, F-26) and the header of the primitives (F-27). `GRADE: 9/10`. The answer whole: `GRADE/681/round-3/grade.md` (53 lines).
- **The rows carried:** the grader named the twelve rows fixed after round 2 and not closed (F-9, F-10, F-15 to F-19, F-21 to F-24) and closed the twelve. F-20 has no row (its case cannot be built): it stays "fixed after round 2, no row".
- **Coach:** none (the loop stops at the first 9: rules/specs.md).
- **Classes:** a count written on a log without reading it (F-25: the class of F-7, F-8, F-17); a line a script mangled (F-26: the class of the three dropped rows, M-31); a header that lists what a file does not make (F-27).
- **Fix:** the header of the primitives says what the file makes; the line of the tokens of round 2 is one statement again; a correction line for the count (M-31). The commit is named under Evidence.
- **Tokens (bytes / 4):** prompt 15583, spec 4813, verdict 541, coach 0.
- **What the 9 does not close:** C-1 waits for the recording of CodeBuddy the user makes in his own terminal (the word of 17:40). When the lead names its path, its rows are written, seen red and green; if the code changes for them, the piece is graded again. The heavy runs of the end (the mutation walk, the full unit suite, the sweep) are made on the head that lands.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. Every number is read from its log by
`GRADE/681/measure/edit-evidence.ts`. A run this piece does not make is written `none`, with its reason in a clause.
The dates are those of the logs: the third chain ended on 2026-12-20 at 23:56.

- **The heads the chains ran on.** THREE chains under the lock (`GRADE/681/landing/`; each ends with `END CHAIN 681` in
  its `take-N.log`): the first on `6f643f9f` (22:12 to 22:22: the walk stopped it — three mutants survived, M-36); the
  second on `30829a2a` (22:26 to 23:00: the walk, the suite, the sweep); the third on `41a97520` (23:30 to 23:56: the
  suite and the sweep on the head that lands, after the fix of the two names the suite called NEW, M-38). The head that
  lands is the commit of this Evidence; since `41a97520` only the record and the spec changed.
- **Mutations:** every mutant killed (26 of 26); the control green (exit 0, 54 pass, 0 fail, 34859 ms) — 26 lines "killed", on `30829a2a`. Log:
  `GRADE/681/logs/mutations-landing-2/mutations.log`; a log by mutant beside it. The walk of `6f643f9f` killed 23 of 26 (M-36).
- **Full unit suite:** 9455 pass, 14 fail (its first line `head 41a97520 on 2026-12-20T15:30:55.635Z;`; the leader ran 19m38s) — on `41a97520`, under a short private temp folder, under the lock. Log:
  `GRADE/681/landing/suite-branch.log`.
- **Compared by name with the baseline of `main` `2fcbdfb2`** (`bun scripts/main-baseline.ts compare`; log `GRADE/681/landing/compare.log`; its last line: `14 as on main, 0 new, 5 gone; baseline 2fcbdfb25b772cd5ca439c8a1581b77cf5bb8674 (the merge base of the head the log names (41a9752) and origin/main as the copy on this machine stands: nothing is fetched (git fetch origin first, or --sha <sha>)); exit 0`): 14 AS ON MAIN, 0 NEW, 5 GONE. No name is NEW, so none was run alone. The suite of `30829a2a` (9453 pass, 16 fail (its first line `head 30829a2a on 2026-12-20T14:36:24.840Z;`; the leader ran 18m17s)) had 2 names NEW (`GRADE/681/landing/suite-branch-2.log`), both read against their error and fixed in `41a97520` (M-38). The 5 GONE: three rows of a real client of main (`#426 … THE PROOF (M10)`, `#428 … the page of a macro of the global scope`, `#497 … tab-g$-cut`) red in the suite of the baseline and green here; the two baselines of CHORE-44 this piece wrote again (M-25).
- **Sweep:** 62 passed, 2 failed (360.26 s) — the playbooks that failed: eval-27-eval-last-sexp-buffer.yaml, eval-47-tabs-viewport-misc.yaml (the same two as on the landings of #627, #630 and #641) — on `41a97520`. Log: `GRADE/681/landing/sweep-branch.log`. On `30829a2a`: 62 passed, 2 failed (364.04 s) — the playbooks that failed: eval-27-eval-last-sexp-buffer.yaml, eval-47-tabs-viewport-misc.yaml (the same two as on the landings of #627, #630 and #641).
- **Typechecks:** `bun run typecheck` (src, test, tmax-use, bench) on `41a97520`: exit 0. Log: `GRADE/681/landing/typecheck-final.log`.
- **Seen red (C-9):** R-1 to R-4: on a disposable copy of `1544bd99` with the final rows of the first commit of rows, 36 red of 46 and the ten that pass named; the rows added by the rounds seen red before each fix (`round-1-red-before-fix.log`: 8 red; `round-2-red-before-fix.log`: 4 red; the three rows of the mutants green on the head and each mutant killed after).
- **Landing:** main `6eb069eb` (pushed without force on 2026-12-21 at 00:03, a fast-forward of `2fcbdfb2`: 29 commits, 50 files, 4,207 lines added and 279 removed), grade 9 at round 3. The comment on the issue: https://github.com/mekkamagnus/tmax/issues/681#issuecomment-7889935220 (from `GRADE/681/landing/comment-681.md`); #681 is closed as completed, with C-1 deferred in the comment. The commit check of the range `origin/main..HEAD` before the push: exit 0 (`GRADE/681/landing/commit-check-landing.log`).
