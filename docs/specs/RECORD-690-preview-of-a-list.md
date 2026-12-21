# RECORD-690 — the record of the run of the preview of a list: piece 2 (#690)

The history of the rounds of `SPEC-690-preview-of-a-list.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round before, and the table of
findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of their
round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| | | | | | |

## Measured before round 1

What was measured to write the spec, on main `b09bd781` (the branch `issue-690-p2` starts there; piece 1 is
landed there and there is no preview). The scripts are `GRADE/690p2/` (not committed); their output is in
`GRADE/690p2/logs/`.

- **M-1 — the two ways of a preview on the real path (the issue, point 3).** `GRADE/690p2/probe-preview-1.test.ts`
  through `GRADE/690p2/one.ts`, at 13:16 (`logs/probe-preview-1.log`). The daemon of the process, the terminal client
  in a pseudo-terminal of 100 by 30, a Markdown buffer of 161 lines (the buffer of piece 1 and 150 lines of body), the
  cursor on line 120 (read from 0), column 5, the top of the viewport 80, then `g O`.
  - Scrolling the viewport ALONE does not show a heading that is far from the cursor. With the list open and the top
    set to 10 by a command, the cursor staying on line 120: the screen began at line 98 (`viewport-top-get` said 10).
    The client draws from the top clamped so that the line of the cursor stays in the window
    (`getVisibleViewportTop`, `src/core/viewport.ts`). The top moves the window only while the cursor is inside it:
    set to 100 with the cursor on line 120, the screen began at line 101.
  - Moving the cursor shows its line. The cursor set to line 2 by a command: the screen began at line 3
    (`## Second`), while the top stored stayed 80.
  - Today `C-g` gives nothing back. After `C-g` the editor read `2:0:80`: the cursor where the command put it, and
    the top stored out of date (the screen followed the cursor, not that top). M-3 of RECORD-690 said it in an editor
    of the process; this is the real path.
  - A key draws two to three screens (a screen is one erase of the display in the output of the client since a mark).
    One key of the list (`Down`) made the client draw 3 screens (11,967 bytes of output); one `j` in the normal state
    drew 3; a command that moves the cursor drew 2; a command that sets the top drew 2.
  - So the preview that can work moves the cursor and puts it back, and it must put the TOP back too. "Flicker" is
    measured as the screens a key draws WITH the preview against these numbers, not against zero (C-9).
- **M-2 — the scanner of tags of Markdown, for the one other list (Q-1).** `GRADE/690p2/probe-tags-2.test.ts`, at
  13:30 (`logs/probe-tags-3.log`): the scan line by line, each line the only line of a buffer.
  - A tag is answered again and again. `# Top #top-of-title` answers `[0 7 "top-of-title"]` seven times;
    `see #beta here and #alpha again` answers beta five times and alpha eleven; `one #one and #two end` answers one
    five times and two ten; the document of `markdown-spec-039` answers `important` eighteen times and `review` twelve.
  - The scan THROWS on a line where `#name` follows a character that is not a blank. `word#gamma glued to a word`
    and the document of thirteen lines answer nothing inside a `condition-case`; without one the first probe gave the
    error (`logs/probe-tags-2.log`, 13:30): `EvalError/TypeError: substring start and end must be numbers`.
  - `markdown-tag-list` is right today because it drops the duplicates: on `one #one and #two end` it says
    `Tags: one two`. The place of a tag is the column of the first letter of its name (7 for `#top-of-title`, whose
    `#` is the sixth character of its line, read from 0).
  - The command is bound to no key: no key of the editor holds a command of a tag except `] t` and `[ t`, which go to
    the next and the previous tag.
- **M-2b — a correction of M-2 (the first draft of this record said that one rule gives every count: "a tag is
  answered once for each character before it"; it does not give `two`, ten times, and the sentence is gone).** The
  mechanism, measured: `GRADE/690p2/probe-tags-4.test.ts` at 13:36 (`logs/probe-tags-5.log`), in an editor of the
  process.
  - The string of the check is `\s` (two characters), as the reader makes it from the file: it matches a blank at 0
    and a literal `\s` not.
  - A tag found at `[4, 9]` in `see #beta here`, then a check that SUCCEEDS: the match data is `[0, 1]` — the match
    of the blank took the place of the match of the tag. So the cut of the loop (`substring text (match-end 0)`)
    takes ONE character off the line, not the tag, and the tag is found again.
  - A tag found, then a check that FAILS: the match data is `[nil, nil]`; the cut reads `nil` and throws.
  - The scanner on four lines: `see #beta here` five times; `see #beta here #gamma end` beta five and gamma seven;
    `word#gamma glued` nothing (the throw); `x #a\sy end` three times.
  - A probe that wrote the loop of the scanner again with a trace by iteration (`probe-tags-3.test.ts`) threw on its
    own first line and proved nothing; it was removed by its exact name. `probe-tags-1.test.ts` failed twice on its
    own text before `probe-tags-2.test.ts` gave M-2.
- **M-3 — the census (the table of the spec), read on `b09bd781` at 13:33.** The tables that answer a `metadata`
  action are 24 in 16 files (`rg -c`); the metadata of a table is read in two places, `completion-all-completions`
  (`completion.tlisp:51`) and `completing-read` (`minibuffer.tlisp:101`), each for its `category` alone (both files
  read whole); the searches for `"preview-function"` and `"preview-return"` in `src` and `test` give nothing. `minibuffer-replace-session` has seven callers, in
  `minibuffer.tlisp` and `vertico.tlisp` alone; `minibuffer-close` has two callers, `minibuffer-cancel` and
  `minibuffer-accept`; `minibuffer-cancel` has one caller besides its own defun, the dispatch of `C-g` and `Escape`.
  `completing-read` is called on 7 lines and `read-from-minibuffer` on 16; no line changes in the piece. The items
  of `g O` are at `tmax.texinfo:3280` and `:4453`; the entry `buffer-index-pick` at `tlisp.texinfo:3020`.
  - Read for the place of return: the session of a prompt is carried to the frame of the client and set back into
    the editor at the next key, as JSON (`src/server/server.ts:1215` and `:1242`, `cloneJsonValue`). So the place is
    three numbers in a list in the session, a JSON value, and the rows through the real client prove that it
    survives the trip.
- **M-4 — the red of the rows on the code of today (C-11).** The file `test/unit/preview-of-a-list-690.test.ts`,
  twelve rows, through `GRADE/690p2/one.ts` on `31b02a39` (the branch holds the spec and the record; no file of `src/`
  differs from main `b09bd781`; `logs/red-first-2.log`, 13:42): 10 fail, 2 pass.
  - Red by name: through the real client, "while the selection moves the screen shows the heading" (the wait for the
    first heading on the first row of the window timed out: the screen began at line 98, the cursor on line 120);
    "Enter puts the cursor on the heading picked" (after `Down` the editor read `120:5:80` where the row asks
    `2:0:2`: no preview moved the cursor); "the one other list" (after `M-x markdown-tag-list` the screen held the
    message `Tags: important review` and no list: the wait for `Tag:` timed out). In the editor of the process: "a
    table that declares a preview is asked with the value" (the session names no preview function: `nil`); "the
    opening and each move of the selection put the cursor and the top" (`120:5:80` for `0:0:0`); "`C-g` and `Escape`
    each give the line, the column and the top back" (`120:5:80` for `2:0:2` after `Down`); "a prompt without a
    preview opened over a previewed one" (the same read); "the one other list" (no session: `nil`); "a buffer with no
    tag" (the status line says `Tags: ` and not `No tags found`); "the manual says at its two items `g O`" (the
    items do not say that the buffer shows the heading).
  - Green on that code: two rows that pin what stays. "With the preview one key of the list draws at most four
    screens": without a preview one `Down` drew 3 screens (11,448 bytes; a screen is one `ESC [ 2 J` in the output
    of the client since the mark) — the same number as M-1, counted here by the erase alone. "A prompt WITHOUT a
    preview is as before": its session holds neither key, `Down` moves nothing, and a cursor moved by a command
    stays moved after `C-g`.
  - A first run of the same file (`logs/red-first.log`, 13:40) gave 12 fail, and two of them were not the red of
    the defect: the row of the tags through the real client waited for a word (`intro`) that its buffer does not
    hold, so its setup failed before the command ran; and the row of the prompt without a preview read a key the
    session does not hold as `undefined` where the editor answers `nil`. Both were changed and the file ran again
    under a new name: the red above is the second run.

## Round 1

Not run.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. Not written: the piece has not
reached its first 9.
