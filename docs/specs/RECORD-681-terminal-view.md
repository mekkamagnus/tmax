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
| | | | | | |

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
- M-25. main moved under the tab: `origin/main` is `2fcbdfb2` at 19:02, when the clock was read (it was `1544bd99` at the start). On a
  disposable copy of it, `test/unit/chore44-baseline-inventory.test.ts` is red by two names before this piece:
  "Editor public method surface" and "Markdown public command inventory" (eleven methods and six functions that
  pieces before added without writing the baselines).

## Round 1 — not yet

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** none yet.
- **Sweep:** none yet.
- **Mutations:** none yet.
- **Typechecks:** none yet.
- **Landing:** none yet.
