# SPEC-681 — normal mode ON the screen of a program: `C-\` leaves it, `i` or `a` returns, the view scrolls through the lines tmax kept (#681)

Status: landed on 2026-12-21 on `main` (the chains of the end ran on `30829a2a` and `41a97520`, on `main` `2fcbdfb2`; the head that lands is the commit of the Status); grade 9 at round 3 (6 at round 1, 8 at round 2; glm-5.4[1m]); C-1, C-9 and C-15 were DEFERRED by the grader: C-1 waits for the recording of CodeBuddy the user makes (the word of the user of 2026-12-20 at 17:40: the record, W-2); C-9 and C-15 are judged from the Evidence of the record

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-681-terminal-view.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In the terminal mode `C-\` leaves the program and the editor is in its normal mode ON a read-only
view of that terminal: a buffer of its own in the list, where every tmax command works (motions,
visual selection, copy, search, `:` and M-x). The program keeps running; `i` or `a` in the view
gives it the keys back. tmax keeps each line that leaves the top of the screen as it was drawn
(with its colours) and the view scrolls through those lines, sending no key to the program; only
when the cursor is on the first line and nothing is kept above does `k` send the scroll keys to the
program in the terminal. The view is live: it follows the new output while the cursor is on the
last line and stays where it was put when it is not. Both frontends show the same view.

## Decisions of the user

- 2026-12-20 at 13:19, after the filing (a pane of the lead): Q-2 "back to the keys of the program: `i` or `a`
  only. `C-\` only leaves the program"; Q-3 "the view is a buffer of its own"; Q-4 "live, and it follows".
- 2026-12-20 at 14:19 (the pane of the lead, "change it"): Q-1 "tmax KEEPS THE LINES THAT LEAVE THE TOP OF THE
  SCREEN, as they were drawn (rendered, styled lines), and the view scrolls through them, sending no key to the
  program. Only when the cursor is on the top line and no line is kept above does `k` send the scroll keys to THE
  PROGRAM IN THE TERMINAL, whatever it is".
- 2026-12-20 at 14:36 (`/sharpen`, the comment on #681): the goal is "the SCROLLING view only"; the action on the
  thing under the cursor is "ANOTHER piece of development"; the nine points of the prompt (the capture, the
  experiment of the two ways, the wrapped line, the colours and the copy, the follow rule, the keys of the scroll,
  the limit, both frontends, red before green).
- 2026-12-20 at 16:54 (a dialog of the lead after the tab started, the comment on #681): a key that runs ONE tmax
  command and returns to the program is "LEFT OUT" ("Leave it out"); the view reads "ONLY WHAT THE TERMINAL
  received" ("Only the terminal"): no saved session of any agent on the disk.
- 2026-12-20 at 17:40 (a dialog of the lead on the questions of the tab, the comment on #681): Q-2 "10,000"; Q-3
  "BOTH recordings, BEFORE GOING ON" (the tab waits for a recording of CodeBuddy that the user makes in his own
  terminal before the rows that replay the bytes of an agent are written; that recording stays outside the
  repository and a row reads only a copy with the key parts and the personal data replaced); Q-4 "1 but it should
  be noted that Claude Code can be put into scroll mode" (the alternate screen is another piece; the note is the
  word of the user, not a measure: the record holds it so).
- 2026-12-20 at 17:45 (the second dialog of the lead, the comment on #681): Q-5 "the Up arrow, one by k, as one setting
  that can be changed"; Q-6 "they return to the program too, as i and a do"; Q-11 "the view stays in the list with its
  text, and i says that the program has ended". Q-7 to Q-10 were not put to the user: they stand on the recommended
  options of the tab.

## Criteria

The nine points of the prompt are C-1 to C-9; the decisions of the user are C-10 to C-13. "Done when" every one
of them holds.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | (1) The raw bytes of a real session with EACH of the two coding agents are in the tree under a fixture (Claude Code, made by the tab in a private home, temp folder and working folder; CodeBuddy, recorded by the user in his own terminal: only a copy with the key parts and the personal data replaced); no fixture holds a token of a provider (neither whole, nor its last twelve characters); a row replays each and states what the agent does: the alternate screen on and off, the rows that left the top of each screen. The rows of the agents are written when BOTH recordings are there (the word of 17:40) | `test/unit/terminal-history-681.test.ts`, the describe of the agents — NOT WRITTEN YET |
| C-2 | (2) A row that leaves the top of the PRIMARY screen is kept AS IT WAS DRAWN: its text (no continuation cell of a wide character, no trailing blank without a style), its runs of style, a flag that says the width ended it, and the width it was drawn at. The raw stream is not kept. On the captures: the shell that prints in order keeps one row by row that left the top, each equal to the row the screen drew; `less` and `top` (the alternate screen) keep none; after a change of size every kept row keeps the width it was drawn at | the same file, the rows of "what is kept" |
| C-3 | (3) A line the program wrapped over several rows is ONE line of the view (the line the program wrote); the view draws it as it was drawn (the rows of the view are the rows the screen drew, at the width of the frame of the capture); the copy gives ONE line | `test/unit/terminal-view-681.test.ts`, rows "a line the width wrapped"; the drawing: `test/unit/terminal-view-draw-681.test.ts` |
| C-4 | (4) The view keeps its colours: every cell that carried a style in the capture carries it in the state of the editor (the palette, the truecolour, bold, italic, underline, reverse) and on the screen of a real client; the copy gives plain text, equal to the lines of the capture (each without its trailing blanks) | the state: `test/unit/terminal-view-681.test.ts`, row "the colours"; the screen of a client: `test/unit/terminal-view-tui-681.test.ts` |
| C-5 | (5) The follow rule, with a program that keeps writing through a real pseudo-terminal: the cursor on the last line — the view follows (the cursor is on the new last line and it is on the screen); the cursor higher — the view stays where it was put (the same text under the cursor and at the top of the view) | `test/unit/terminal-view-681.test.ts`, rows "follows" and "stays" |
| C-6 | (6) The cursor on the first line and no line kept above: `k` sends the scroll keys to the program (real `less`, which scrolls: its top row changes); while kept lines remain above, NO byte reaches the program (a witness that writes every byte it receives to a file: the file stays empty and the cursor moves up) | the same file, rows "the keys of the scroll go" and "no key goes" |
| C-7 | (7) A limit on the rows kept: a number a person can set; at the limit the oldest row goes first; the memory and the time at the limit are in the record `(record)` | `test/unit/terminal-history-681.test.ts`, rows "the limit"; the numbers: the record |
| C-8 | (8) Both frontends show the SAME view on the real path, by the bytes of a pseudo-terminal where a person acts: `C-\` shows the view (the rows of the program, the colours, the status line of the normal mode), `i` returns to the program, which answers | the embedded editor: `test/unit/terminal-view-681.test.ts`, the describe "the real path"; the client: `test/unit/terminal-view-tui-681.test.ts` |
| C-9 | (9) Every row of the four files is seen RED on the code before the change, and GREEN after `(record)` | the record: "Seen red" |
| C-10 | `C-\` in the terminal mode leaves the program: the mode is `normal`, the buffer shown is the view of that terminal, the program keeps running; `i` and `a` in the view return the keys to the SAME program; `C-\` is bound to nothing in the normal state; the view is in the list of buffers and one switches away and back while the program runs | `test/unit/terminal-view-681.test.ts`, rows "C-\\ leaves", "i and a return", "a buffer of its own" |
| C-11 | Nothing of the text of the view is changed by a command: the view is read-only (`buffer-read-only-p`), and `x`, `dd`, `p`, `r`, `c`, `:w` leave its text what the program wrote | the same file, row "read-only" |
| C-12 | Every command of the editor works in the view: a motion, a selection of the visual mode and its copy, a search (`/`), `:` and M-x; a search finds a pattern that spans the break of a wrapped line | the same file, rows "every command" |
| C-13 | The entries of the reference and of the manual say what the code does: `shell-exit` shows the view, `shell-resume` returns the keys and is bound to no key, `i`/`a` in the view return to the program, the mode `terminal-view`; the rows that said that `C-\` returns are corrected | `test/unit/terminal-view-manuals-681.test.ts` |
| C-14 | The four typechecks pass | `bun run typecheck` (exit 0) |
| C-15 | The full unit suite, the sweep and the mutation run pass as on main, by name; the pins of the docstrings and of the inventory are brought up to date `(record)` | the Evidence of the record |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The ways a row leaves the top of a screen | 2 doors in `ScreenBuffer`, and both keep the row: a scroll whose region begins at row 0 of the primary screen, whatever its bottom (`scrollUp`; a bar at the bottom of the program stays out of what is kept), and lines the program deletes on row 0 (`deleteLines`). A scroll of a region that begins lower, or of the alternate screen, keeps nothing: those rows leave the region, not the screen. The first door is the choice of the LEAD under the window of the user (2026-12-20 at 19:55, reversible), not a decision of the user: the record, M-33 | `src/core/screen-buffer.ts`: `onRowLeaving?.(` (two calls) |
| The places that build a text of several lines for a copy | 8 joins or splits in 2 files: `yank-ops.ts` (4), `visual-ops.ts` (4) | `rg "join\('\\n'\)|split\('\\n'\)" src/editor/api/yank-ops.ts src/editor/api/visual-ops.ts` — none changes: the line the program wrote is the line of the buffer |
| The doors that draw a buffer | 2 frontends, one shared renderer | `src/steep/assam.ts` and `src/client/tui-client.ts` over `src/frontend/render/buffer-lines.ts` (the breaks of a line: `makeTableWrap`) |
| The keys that leave or return to a terminal | 3: `C-\` in the terminal mode leaves; `i` and `a` in the view return | `src/editor/handlers/terminal-handler.ts`; `src/tlisp/core/commands/shell.tlisp` |
| The commands of the shell | 3, unchanged by name: `shell-start`, `shell-exit`, `shell-resume` | `src/tlisp/core/commands/shell.tlisp` |
| The places that said that `C-\` returns | the row "THE TOGGLE" and the row of the manuals of #641, one binding, the reference, the manual | `test/unit/shell-resume-641.test.ts`, `shell.tlisp`, `docs/tmax/tlisp.texinfo`, `docs/tmax/tmax.texinfo` |
| The captures | 5 now, 6 when the recording of CodeBuddy is there: a shell, a loop that repaints on the primary screen, `less`, `top`, a change of size (and the copy of a session of Claude Code, whose rows wait for the recording of CodeBuddy) | `test/fixtures/terminal-681/*.raw` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. Every point marked "asks" is built on its recommended option.

- **Q-1** DECIDED 2026-12-20 at 16:54: "Only the terminal".
- **Q-2** DECIDED 2026-12-20 at 17:40: "10,000" (one value, easy to change: `terminal-view-history-limit`).
- **Q-3** DECIDED 2026-12-20 at 17:40: "BOTH recordings, BEFORE GOING ON".
- **Q-4** DECIDED 2026-12-20 at 17:40: "1 but it should be noted that Claude Code can be put into scroll mode".
- **Q-5** DECIDED 2026-12-20 at 17:45: "the Up arrow, one by k, as one setting that can be changed" (`terminal-view-scroll-keys`, a
  key by its name; changed with `terminal-view-set-scroll-keys`).
- **Q-6** DECIDED 2026-12-20 at 17:45: "they return to the program too, as i and a do".
- **Q-7** No numbers of lines in the view: the recommended option stands (not put to the user).
  State: settled on the recommended option.
- **Q-8** A tab in a copy as blanks up to the stop of the tab: the recommended option stands (not put to the user).
  State: settled on the recommended option.
- **Q-9** A blank cell at the end of a row kept only when it carries a colour: the recommended option stands (not
  put to the user). State: settled on the recommended option.
- **Q-10** The cursor on the last line, column 1, when the view opens: the recommended option stands (not put to
  the user). State: settled on the recommended option.
- **Q-11** DECIDED 2026-12-20 at 17:45: "the view stays in the list with its text, and i says that the program has
  ended".
- **Q-12** A program that writes while a command of the view runs is at most one tick (100 ms)
  behind the view; a command whose answer depends on the first line (`k`) brings the view up to
  date before it decides. Recommended: leave. State: open.
- **Q-13** The name of the view: `*terminal*`, then `*terminal*<2>`, `*terminal*<3>`; the major
  mode `terminal-view-mode`, shown as `terminal-view` on the status line. Recommended: leave.
  State: open.
- **Q-14** After this piece `C-\` is bound to nothing in the normal state, as before #641. A
  terminal is reached from its view with `i`, and the view from the list of buffers.
  Recommended: leave. State: open.

- **Q-15** The rows of the frame below the last line of the view are blank, not `~` as in a file (a terminal has
  none). Recommended: blank. State: open.

## Out of this piece

For a later piece — the action on the thing under the cursor (a path, a directory, a link,
`file:line`), as the packages `embark` and Hyperbole of Emacs do. What it needs from this one, and
what this one gives:

- The view is an ordinary buffer: the thing under the cursor is read from its text as from any
  buffer (`buffer-scan-forward-from`, `buffer-get-char-at-position`); a match can be marked with a
  face. The text of the view is the line the program wrote, so a path is never cut by the wrap of
  the terminal.
- The terminal of the view is known to T-Lisp (`terminal-view-terminal`): its id and the lines
  kept above (Q-4: none for a program on the alternate screen).
- Not given, to be built there: the working folder of the program at the moment of the action (a
  terminal does not report it; the folder the terminal was started in is not where its shell is
  now); and for a program on the alternate screen, what left its top (Q-4: it needs every change
  of that screen, which the screen buffer applies today without keeping any).

Another piece (the word of the user, 2026-12-20 at 17:40): what leaves the top of the ALTERNATE screen. This
piece keeps nothing there, as a terminal does. The word of the user, not a measure: "Claude Code can be put into
scroll mode". What that piece needs from this one: every change of the alternate screen passes through
`ScreenBuffer.apply`, where a row that leaves the top of a region or of the alternate screen is dropped today
(`scrollUp`, the condition of the full primary screen); a program there scrolls by drawing its screen again, so
the piece compares the rows before and after a change, which this piece does not record.

Found on the way by the building of the piece, for the lead to file:

- A write on a row BELOW the scroll region of the primary screen scrolls the region and writes on its last row
  (`src/core/screen-buffer.ts`, `writeChar`: `if (this.cursor.row > this.scrollRegion.bottom) { this.scrollUp(1); … }`): a
  program that sets a region under a bar and then writes on the bar loses the bar (seen with `GRADE/681/measure/probe-bar.test.ts`:
  the bar read `eHE BAR`). Before this piece.
- Bringing the view up to date at the limit of 10,000 rows costs about 14 ms by update, of which 13 ms are the lines
  of the view made again at each output (`src/core/terminal-screen.ts`, `allLines`), while the rows kept do not
  change (the record, M-27). The lines of the kept rows could be made once and kept until a row is dropped.

- A status message draws over the LAST row of the buffer (`src/client/tui-client.ts`, the row `height - 2` in
  `render`; the embedded editor likewise): in a view the cursor is on the last line by design, so a message hides
  the cursor until the next message. The view says no message when it opens for that reason (it ends the message of
  the terminal mode).
- The switch of a buffer puts the cursor on its first line (#127, `src/editor/api/buffer-ops.ts`, `buffer-switch`):
  one who comes back to a view by the list of buffers is at its first line, not where the program writes now.
- The primitive `key-binding` with a state answers the first mapping of the key in that state, whatever the major
  mode of the buffer shown (`src/editor/editor.ts`): with one state bound by two major modes its answer depended on
  the order of the loads. This piece makes it answer the binding of the major mode shown; without a state it still
  answers the first mapping.
- The pin of the baselines of CHORE-44 was red on main by two names before this piece (measured 2026-12-20 at 19:00
  on a copy of `origin/main` `2fcbdfb2`: "Editor public method surface" — eleven methods; "Markdown public command
  inventory" — six functions); this piece wrote the baselines again as the editor has them.


- `ScreenBuffer.apply` with a `cursorMove` whose row is −1 PUT the cursor on row −1 when the op was
  applied as it is; the translation lived in the caller (`src/core/terminal-manager.ts`). Measured before the
  piece: a whole stream of lines fed that way stays on row 0 and nothing leaves the top; three measures of this tab
  fell into it (`GRADE/681/measure/tab-and-minus-one.ts`). CHANGED BY THIS PIECE: `apply` reads −1 as the row (or
  the column) of the cursor, and one door feeds the parser (`TerminalScreen`, `TerminalInstance.feed`).
- A tab is "eight cells forward", not "to the next stop of eight": after `ab` a tab lands on
  column 10, after `abcdef` on column 14 (`src/syntax/ansi-parser.ts:76`; measured by the same
  script).
- `shell-get-lines` gives the continuation cell of a wide character as a space: `日 本 語`
  (`src/core/terminal-manager.ts:150`, `src/core/screen-buffer.ts:359`; measured before round 1).
- The rows of cells the screen buffer keeps are capped at 10,000 by a `shift()` of the array at
  every scroll past the cap (`src/core/screen-buffer.ts:216-217`), and each costs about 17 KB at
  100 columns (measured: 162 MB for 10,000). This piece keeps the view's rows in another form and
  leaves that cap to the leads of #649.
- `ScreenBuffer.resize` changes the screen that is shown; the rows of the primary screen it keeps
  while the alternate screen is on are not resized (`src/core/screen-buffer.ts:343-355`). Read,
  not measured.
- The message of the shell mode loses its backslash on the status line (`C-\` shows as `C-`):
  #680.
- `less` and `top` of macOS switch the alternate screen on from their first byte and off at their
  last (measured before round 1): a view has nothing kept above for them.

## Where the rest is

- The record of the run: `RECORD-681-terminal-view.md`.
- The order of the tab: `TERM681-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, the scripts of the measures): `GRADE/681/` (not
  committed; a copy in `~/.cache/tmax-tabs/work-681-terminal-view/papers/`).
