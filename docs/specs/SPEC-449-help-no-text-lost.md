# SPEC-449: No text of a help page lost at the edge of the window

**Status:** Proposed 2026-12-11, with piece 3 of RFC-054. Branch `rfc054-p3`, from `main` `113fd2fb`; rebased onto `main` `9f3a1ce6` (#438) on 2026-12-11, after grading round 1 and before round 2 (the section "What the rebase onto `main` `9f3a1ce6` met"). The piece is PARKED there by the word of the user: the undo is fixed first (RFC054-ORDER.md, "THE UNDO FIRST").

**Issue:** #449. **Design:** [RFC-054](../rfcs/RFC-054-help-pages-readable.md), sections 1.4 (the records B-page-narrow, B-page-medium, B-page-wide), 1.7, 1.8, 3.5 and 4 (M5).

## Goal

A person reads every word of a page of the help at the width of the window that shows it. Nothing is cut at the edge of the window.

## The rule

### The words of the user

No decision of the user is new in this piece. One decision of RFC-052 holds here and is kept as it is: the value of a variable breaks where the window ends, and `v` puts it on one line, however long, and back (RFC-052, 6.3). The design of the page and the edge of the window is section 3.5 of RFC-054.

### What was wrong, measured on `main` `113fd2fb`

Measured through the daemon on a private socket, before any change (`GRADE/449/evidence/before-report.txt`; the binary is the build of `05c0f00d`, whose code is that of `main` `113fd2fb`), with the reader of the tests: a line of the page is read whole when the rows of the captures are that line cut into rows.

| The page | At 80 columns | At 120 columns | At 200 columns |
|---|---|---|---|
| the page of the mode in a help buffer (233 lines), in captures that scroll | 76 lines not read whole | 25 | 6 |
| the page of the mode after `v` (321 lines), in captures that scroll | 70 | 21 | 4 |
| the page of a function of TypeScript (34 lines) | 1 | 1 | 1 |
| the page of a variable, `help-buffer-name` (22 lines) | 2 | 0 | 0 |
| the page of apropos (184 lines) | 48 | 0 | 0 |
| the page of apropos-documentation (90 lines) | 5 | 0 | 0 |
| the page of helpgrep (4 lines) | 1 | 0 | 0 |

A line not read whole is a line cut at the edge: its row ends with `...` and the words after the cut are on no row. In the captures that scroll, at 80x24, 120x45 and 200x24, 1735, 1079 and 164 rows of the page of the mode end with `...`. Five pages have no line longer than the window of 80 columns and nothing is cut there: the page of a function with its definition (`help-follow`), of a special form, of a key, of a variable whose long value was broken by `format-value` where the window ends, and the page of a variable in its line of one piece read by the scroll to the side. On the terminal client in a pseudo-terminal of 80 by 420, on the source of `main` before the change, 69 rows of the page of the mode end with `...` (`GRADE/449/probe-4c.log`).

### The page and its window (RFC-054, 3.5)

**The buffer keeps the whole text of the page.** Nothing is cut or broken when a page is composed: `help-function-text`, `help-mode-text` and the other functions that return a text answer what they answered on `main`. The buffer `*Help*` has the minor mode `visual-line` while it shows a page: the renderer of each window breaks a line that is longer than the window before a word, and a word longer than the window anywhere (`wrapLine`, `src/frontend/render/buffer-lines.ts`, with the cursor of #321 and #328).

**One function sets it.** `help-set-wrap` (`src/tlisp/core/commands/describe.tlisp`) is called by the two functions that write a page into the buffer, `describe-to-help` and `help-history-render`, after the major mode is set: each page has the wrap of its own state, whatever the page before it did and whatever the person did in the buffer (`SPC v` turns the wrap of a buffer off and on there, as in any buffer).

**The wrap of the buffer is `visual-line` alone.** The renderer wraps a buffer that has `visual-line` or `auto-fill` (`wrapModesActive`), and a person can have `auto-fill` on in every buffer. `help-set-wrap` turns `auto-fill` off in the buffer of the help in every state, in that buffer only: the line of one piece does not wrap then, and no other buffer changes. A minor mode whose module did not load (the editor fell back to its bindings of last resort) is left alone: the page is shown. What it costs is said under Open, 4.

| The page shown | The wrap of `*Help*` |
|---|---|
| every page: the page of a mode, of a function, of a special form, of a macro, of a variable, of a key, apropos, apropos-documentation, helpgrep | on |
| the page of a variable in its line of one piece (after `v`) | off: its value is on one row, however long |
| the page of a variable as it opens (its value broken where the window ends) | on |
| the same page shown again by `l` and `r` | the wrap of its own state |

**The one page that does not wrap.** The page of a variable in its line of one piece does not wrap (the decision of the user on how wide a value is written): its value is on one row, however long, and the window scrolls to the side (`z l`, `z h`) to read a row to its end. The first window shows the beginning of each row and `...` where the row goes on; a window scrolled to the side shows the cells from where it begins, behind a `«`, and `»` where the row goes on. No cell of a row is lost: each is shown when the window begins before it (M5 says so for this page).

### What is chosen where the RFC proposes, and the one sentence of the RFC that is read otherwise

RFC-054, 3.5: "A help page is composed from its whole text with the width of the window that shows it" and "when the window changes its width, the page is written again".

**The page is not written again when the window changes its width. The buffer keeps its whole text and each window lays it out at its own width.** The RFC says that the page is fitted when it is composed (1.8, for the value of a variable) and proposes that it is written again when the window is resized, "and verifies it apart" (section 7). This piece builds the first sentence of 3.5 (the whole text, the width of the window that shows the page, a prose line breaking before a word, a long word anywhere) with the wrap that every buffer of the editor has, and reads the second sentence as what a person sees: after a change of width the page is on the screen again, whole, at the new width. Why not a page written into the buffer at a width:

1. **Every window that shows the page has its own width.** Two panes show one buffer; two clients show one buffer of one daemon. A text written for one width does not fit the other (H-8).
2. **The cursor and the place the person scrolled to survive a change of width.** A page written again begins at its first line.
3. **The text a program reads is not broken by a window.** `help-function-text` and `buffer-text` answer the same text at every width (RFC-052, section 7: the page a person reads and the text a program reads are one composition).
4. **The faces, the references and the languages of the page are set on a text that does not change with the width.** A page written again at each change of width would set them again, each time.
5. **It is the least change.** The wrap of the editor already breaks before a word and a long word anywhere, and already follows the cursor; the change is one function of T-Lisp and two calls.

What the RFC's risk names ("the writing again at each width ... verifies it apart") is verified by H-9: the window of a real client changes its width, and the page is read again whole at each width.

### Outside this piece

- The editor outside the help does not change: no other buffer wraps (H-6).
- The page of a variable as it opens keeps its value broken by `format-value` where the window ends (SPEC-425): unchanged.
- `*Info*` (a node of the manual), `*Cheatsheet*`, the page of a man page and the buffer of the source of a definition (the key `s`) are not pages of `*Help*`: they do not wrap (Open, 2).

## Completion Criteria

Each is checked by a row of `test/unit/help-no-text-lost-449.test.ts`. The reader of a page is `test/helpers/page-cells-449.ts`: the rows of a capture are the lines of the page cut into rows, with the gutter and the padding of each row taken out.

1. **H-2: M5, the whole page at 80, 120 and 200 columns.** Thirteen pages (the page of the mode in a help buffer and in a buffer, of a function with its definition, of a function of TypeScript, of a special form, of a macro, of three variables, of a key, apropos, apropos-documentation, helpgrep) are shown in a window of 24 rows that scrolls a line at a time: at 80, at 120 and at 200 columns every line of the page is read whole from the captures; the capture is the render the daemon makes for `tmax --capture`. A row of its own says that the measure reads pages that do not fit: the longest line of each page.
2. **H-3: the page of a variable in its line of one piece.** After `v` the value is on one line of the buffer, however long (685 characters), the buffer does not wrap, the first window ends the row with `...`, and the windows scrolled to the side show every line of the page to its end. `v` again gives the page first shown, and it wraps. After `v`, the next page that is not the page of a variable wraps. The history gives each page the wrap of its own state. With `auto-fill` on in every buffer (it wraps a buffer as `visual-line` does): the page of a variable in its line of one piece does not wrap, and the row of the value on a window of 80 columns ends with `...`; `v` again wraps; a page of a function wraps by `visual-line`, with `auto-fill` off in the help; the other buffers keep `auto-fill`. In every row whether a buffer wraps is read as the renderer answers it (`wordWrapActive`), never from one mode.
3. **H-4: the reader.** Its rules on rows written in the test: a line is read from its rows when they break before a word, cut hard at the edge, cut a word longer than the row, and end one cell short before a wide character that does not fit (whole characters only; a row one cell short whose next character would have fit is not read); it is not read when a row is missing or a word is changed; the rows of a capture are grouped by their line and the row past the end of the buffer is kept apart; the row of a window that does not wrap, from the start and scrolled, has a mark only where the line goes on past the cells of the row.
4. **H-5: the page of a mode after `v`.** The page written again with the keys of the other major modes wraps, and its list is read whole at 80 columns.
5. **H-8: two panes.** In two panes of different widths (77 and 42 cells in a window of 120), each pane shows the page at the width of the pane, and the page is read whole in each.
6. **H-1: the buffer keeps its text.** The text of the buffer is what `help-mode-text` composes; the buffer is read-only.
7. **H-6: the editor outside the help does not change.** No other buffer wraps, or stops wrapping, after a page of the help was shown: the minor modes of a buffer are what they were; with `truncate-lines` global the other buffers keep it; with `visual-line` and `auto-fill` global they keep them, and the page of a variable in its line of one piece does not wrap. And `SPC v` turns the wrap of the help buffer off; the next page shown turns it on.
8. **H-7: the keys.** In a window of 80 by 24, `Tab` puts the cursor inside the first name in brackets of each of sixty lines of the page of the mode (the walk of `Tab` is by line; the page has more than sixty such lines); the first window ends at its 17th line and 56 of the sixty lines are below it; each name is on the screen when the cursor is in it; `Enter` on the last opens the page of that command. The names and the cursor are read in the editor; that each name is on the screen is read from the capture. On `main` the names, the cursor and the screen are the same; the two counts are those of the page under its wrap (on `main` the first window ends at its 22nd line and 51 of the sixty are below it), so the row fails there.
9. **H-9: THE REAL PATH, a change of width.** The terminal client in a pseudo-terminal of 80 by 420: `SPC h m` shows the page of the mode, read whole at 80 columns and the mode line names the wrap; the window is resized to 120, to 200 and back to 80 columns: after each change the page is on the screen again, read whole, and no row ends with `...`. The frame that is read after a change is the one drawn for the new width: the mark is taken before the window changes its size, and the frame must show the first row of a long line of the page (286 cells) as the wrap makes it at that width, a different row at each width (its last word: `plain` at 80, `the` at 120, `begins` at 200), by a rule written in the test apart from the reader of a page. And: a second terminal client attaches to the same daemon in a window of 120 columns; each client shows the page read whole at its width.
10. **H-10: THE REAL PATH, the line of one piece.** On the page of a variable, `v` puts the value on one row that ends with `...`; `z l` scrolls the window to the side until the row ends: the captures show every line of the page to its end; `v` again breaks the value where the window ends, the page is read whole and the mode line names the wrap.
11. **No docstring of the change says what the code does not** (SPEC-424, H-10).
12. **The attack.** Each mutation of `GRADE/449/mutations/449all.ts` is killed by the test named for it.
13. **The checks.** Typecheck, the four projects; the tests of the piece and the files beside it; the full unit suite and the sweep once, behind the gate, at the end.
14. **The live proof, recorded** (`GRADE/449/evidence/`): before (a binary of `main`) and after (a build of the branch), through the daemon on a private socket: the page of the mode in a help buffer in captures that scroll at 80x24, 120x45 and 200x24, ten other pages, and the page of a variable in its line of one piece scrolled to the side.

### The tests that read the screen of the help change, and why

No function that returns the text of a page changed, no docstring of an existing function changed, and no state of the editor outside `*Help*` changed: no test that compares a page or a count with its record changes. Three things are visible that were not: the mode line of the help names the wrap (`Wrap`), the page of the mode of a help buffer lists `visual-line` among its minor modes that are on (as it lists every minor mode that is on), and a line longer than the window is on several rows of the screen. The third changes two rows that read the screen of a real client:

- `test/unit/key-names-448.test.ts`, A10 (the real path): it read the row of the screen whose number is that of the line of the cursor. Under the wrap a line of the page is on several rows of the screen. The row now reads the rows of the line of the cursor on the screen: its row with its number and the rows the line goes on. What it claims is what it claimed (`GRADE/449/beside-1.log`: the row fails on the code of this piece before its change).
- `test/unit/mode-page-445.test.ts`, THE PROOF (the real path): its terminal of 260 rows held the page of the mode; under the wrap the page takes 276 rows at 100 columns (227 lines), and the line of the count was below the screen (`GRADE/449/beside-1.log`). The terminal has 420 rows. One assertion said that the list of the other modes is longer than the rows the screen has left: that was a property of the terminal of 260 rows, not of the editor; in 420 rows the whole list is on the screen, and the row says so.

The other test files that read a page of the help, each in its own process: 19 that need no terminal (`GRADE/449/light-1.summary`) and 27 that drive the real client (`GRADE/449/beside-1.summary`, `GRADE/449/beside-3.summary`). One row fails there as it fails on `main`: `help-source-location is nil for a TS primitive (no .tlisp source)`, in the known set of `main` (`GRADE/429/known-16.txt`; alone on a clean export of `main` `113fd2fb`: `GRADE/449/alone-helpful-on-main-113fd2fb.log`).

### What the rebase onto `main` `9f3a1ce6` met (2026-12-11, before grading round 2)

`main` gained eleven commits (#438, the list library): no file in common with this piece. The rebase met no conflict. On the rebased head: the test file of the piece (56 pass), the six files beside it that read a page, a screen or a count (`test/unit/key-names-448.test.ts`, `mode-page-445.test.ts`, `special-forms-428.test.ts`, `command-docstrings-429.test.ts`, `help-text-424.test.ts`, `variable-page-425.test.ts`) and the typecheck of the four projects pass (`GRADE/449/beside-5.summary`, `GRADE/449/typecheck-7.log`). The records of before the rebase (the attack, the live proof, the red run on `main` `113fd2fb`) were made on `ce8148f8`, whose code is that of the rebased head.

## Open (proposals, until the user decides)

1. **The page is not written again when the window changes its width.** RFC-054, 3.5 proposes that a page is composed with the width of the window that shows it and written again when the window changes its width. This piece keeps the whole text in the buffer and lets each window lay it out at its own width (the section "What is chosen where the RFC proposes"). The user has not decided between the two. What the second would give more: a row written again under the first word of its sentence (the item below), and a value fitted in each pane.
2. **A continuation row begins at the first cell of the content.** The sentence of a row of the page of the mode that does not fit the window is continued at the left edge, not under the column of the sentences. A row written again under its first word would read better in a list of columns; it needs a rule of the renderer (a hanging indent under wrap), which no buffer has today.
3. **The pages that are not `*Help*` do not wrap.** A node of the manual in `*Info*` (the node Top has one line of 58 longer than 74 cells), the buffer of the source of a definition (the key `s`: 419 of its 2018 lines are longer than 74 cells; it is code as it was written), the page of a man page, `*Cheatsheet*` (no line longer than 59 cells).
4. **The page of the mode of a help buffer names `visual-line` and does not name `auto-fill`.** `visual-line` is a minor mode that is on in that buffer; its row says "Toggle visual-line mode." A person reading `SPC h m` inside the help sees it among the modes. `auto-fill` is off in the buffer of the help: a person who has it on in every buffer does not see it there, and the mode line of the help does not name it (`Fill`).
5. **On a real client, the rows of a scrolled page are blank after some presses of `C-d`, on `main` and on this branch.** In a window of 80 by 24, on the page of the mode of a plain buffer (227 lines), forty presses of `C-d`, then `G` and `gg` (`GRADE/449/evidence/scroll.test.ts`): on a clean export of `main` `113fd2fb` (`GRADE/449/scroll-on-main-113fd2fb-3.log`) the rows have their text for two presses, nine rows of twenty-four at the third, and from the fourth only the mode line has text; on this branch (`GRADE/449/scroll-2.log`, the same test in this worktree) the rows have their text for at least ten presses, then only the mode line has text. After `gg` the first window is on the screen again. The wrap does not cause it and does not cure it: it is the limit of `main` that piece 1 recorded (SPEC-445, Open 9: the rows below the first ones are blank once the window has scrolled, on any buffer), left to the user with piece 2 of #423. The rows of the real path of this spec read the whole page from a window tall enough to hold it. A person who reads a long page in a window of 24 rows on the terminal client cannot read past that point today.
6. **A line with more rows than the window has** cannot be read whole from one capture: the reader of M5 needs a line to fit in a window. On the pages of the editor the longest line (849 cells) takes 12 rows at 80 columns. The one-line value of a variable is read by the scroll to the side, which reads a row in several captures.
7. **The gutter of the line numbers takes five to seven cells of a window of 80.** The help page has line numbers as every buffer has; they are of no use on a page that is read, and the text has 73 cells.
