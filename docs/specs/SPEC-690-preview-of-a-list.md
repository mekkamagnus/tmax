# SPEC-690 — the preview of a list: while the selection moves, the buffer shows the row under it (#690)

Status: landed on main `38348188` on 2026-12-21 at 17:58, grade 9 at round 2 (round 1: 8); piece 2 of 3 — the
issue #690 stays open for piece 3 (the narrowing by a level). The branch was `issue-690-p2`; it started from main
`b09bd781`, where piece 1 is landed, and was rebased once on `709dbb18` before the chain of the end.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-690-preview-of-a-list.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or "Where the
rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

A completion table can declare a PREVIEW: the name of a function, given as `"preview"` in the hashmap its
`metadata` action answers. The completion stack asks that function with the value of the selected row on every
change of the selection, from the opening. When no row is selected, and when the prompt closes, the stack puts the
cursor and the top of the viewport where they were at the opening; the accept function of the prompt starts from
there, as before the piece. A table that declares no preview behaves as it does today.

The list of the headings of `g O` declares it (the issue, point 3): while the selection moves, the buffer shows the
heading under the cursor, on the first row of the window with the lines that follow it. `C-g` gives the line, the
column and the top back. The hook is code of the stack and not of `g O` (the issue, point 6), and one other list
shows it: the unique tags of a Markdown buffer (`markdown-tag-list`), which is a list today where it wrote one
message.

**The points of the issue in this piece:** 3 and 6. The points 1, 5, 7 and 8 were piece 1; the point 2 was #691.
Point 4 (the narrowing by a level) is piece 3.

**What was measured to choose the way (RECORD, M-1).** On the real path, scrolling the viewport alone does not show
a heading that is far from the cursor: the client draws from the top clamped so that the line of the cursor stays in
the window. Moving the cursor does show its line. So the preview moves the cursor and puts it back. Today `C-g`
gives nothing back after a move (the cursor stays where a command put it).

## Decisions of the user

- 2026-12-21, about 05:50: "#690 next" (pane; quoted by the order of the tab).
- 2026-12-21, about 05:56 and 05:57: "The '713' tab will be used to work through those recent issues" and
  "doing the next issue as others land" (pane; the order of the tab quotes them).
- 2026-12-21, about 12:45, a dialog of the lead: **Q-2** "Text without #, indented (Recommended)" and **Q-3** "In a
  later piece (Recommended)" (the narrowing by a level is piece 3; `SPEC-690-pick-a-heading.md` quotes them).
- 2026-12-21, about 12:45: "Now, as a fourth tab" — the tab of RFC-054 U2 is not this one (the order of the tab).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | Through the real client: with the list of the headings open, the screen shows the heading under the cursor. After `g O` the first heading is on the first row of the window of the buffer; after `Down` the second; after `Down` again the third | `test/unit/preview-of-a-list-690.test.ts`, the row of the real client that reads the first row of the gutter in each of the three states |
| C-2 | Through the real client: `C-g` gives line, column AND top back after the preview moved the cursor, and the screen is the one of before `g O` | the real client: two `Down` (the cursor on the third heading, read in the editor), `C-g`, the three facts equal to those read before `g O`, and the first row of the gutter equal to the one before `g O` |
| C-3 | Enter still puts the cursor on the heading picked, and the top of the viewport after Enter is that of the opening: the accept function starts from the place of the opening | the real client: `g O`, `Down`, `Enter`: the cursor on the second heading, the top read before `g O` |
| C-4 | In the editor of the process: a table that declares a preview is asked with the VALUE of the selected row on every change of the selection — at the opening, on `Down`, on `Up`, after typing | the row with a table made for the row, which records every call: the list of the values asked, in order |
| C-5 | When no row is selected the preview is not asked and the cursor and the top are those of the opening | the editor of the process: `g O`, `Down`, then an input that no row matches: the list of calls did not grow, the three facts are those read before `g O` |
| C-6 | `C-g` and `Escape` each give line, column and top back after the preview moved the cursor | the editor of the process, with the cursor and the top set away from 0: `g O`, `Down` (the cursor on the second heading), each of the two keys in its own opening |
| C-7 | A prompt WITHOUT a preview is as before: its session names no preview function; the cursor does not move on `Down`; a cursor moved by a command while it is open stays moved after `C-g` (as today); a prompt without a preview opened over a previewed one gives the place back at its opening | the editor of the process: a table made for the row that answers no `preview`; `read-from-minibuffer` over the list of the headings |
| C-8 | The one other list: `markdown-tag-list` opens the unique tags of a Markdown buffer in the completion stack — one row by tag in the order of its first occurrence, the tag and the number of that line (`#review  8`); the buffer shows the occurrence under the cursor; Enter puts the cursor on it; `C-g` gives the place back; with no tag the message `No tags found` and no prompt | the editor of the process (the rows, their values, Enter, `C-g`, a buffer with no tag); the real client (one row: the list from `M-x`, the line of the tag on the screen, Enter) |
| C-9 | What it costs (the issue, point 3: "any flicker"; point 5). On the real path, after one key of the list every screen the client draws shows the heading under the cursor: no screen shows a state in between. At 500 headings the opening and a key are each under 50 ms in an editor of the process, measured alone | the row of the real client that reads the screens from the first sign of the key, after `Down`, after `Down` again and after `Up` (it prints its counts; the idle screens before the first of the key are the cadence of the client, M-5); the numbers measured alone, with and without the preview, are M-8 of the record |
| C-10 | The manual says, at its two items `g O`, that the buffer shows the heading under the cursor while the list is open; the reference says it at `buffer-index-pick` and names the hook: a table that answers `"preview"` in its metadata | `docs/tmax/tmax.texinfo`, `docs/tmax/tlisp.texinfo`, the `.info` files built from them; a row that reads them |
| C-11 | The rows of the piece are SEEN red on the code before the change, by name `(record)` | the record, "Measured before round 1" |
| C-12 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the typechecks `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The tables that answer a `metadata` action | 24, in 16 files; the metadata of a table is read in two places (`completion-all-completions`, `completion.tlisp:51`; `completing-read`, `minibuffer.tlisp:101`), each for its `category` alone; none names `preview` today | `rg -c '\(string= action "metadata"\)' src/tlisp`; `rg -n '"preview-function"\|"preview-return"' src test` (nothing) |
| The function through which every change of the selection goes | 1: `minibuffer-replace-session` (`src/tlisp/core/completion/minibuffer.tlisp:63`); its callers are `minibuffer-refresh` (`:92`), `minibuffer-move-point` (`:229`), `vertico-next` (`vertico.tlisp:115`), `vertico-previous` (`:124`, `:127`), `vertico-page-next` (`:135`) and `vertico-page-previous` (`:142`); nothing outside those two files calls it or sets the state of the prompt | `rg -n 'minibuffer-replace-session\|minibuffer-state-set' src` |
| The exits of a prompt | 1: `minibuffer-close` (`minibuffer.tlisp:259`), by `minibuffer-cancel` (`C-g` and `Escape`; `:268`, `:311`) and by `minibuffer-accept` (`Enter`; `:289`); no other file calls any of the three | the same search, and `minibuffer-close\|minibuffer-cancel` |
| The tables that declare a preview after the piece | 2: `buffer-index-table` and the table of the tags (both in the piece) | `rg -n '"preview"' src/tlisp/core` |
| The names that enter the callables of the editor | 2: `buffer-index-preview` (`src/tlisp/core/commands/buffers.tlisp`) and `markdown-tag-table`, the table of the list of the tags (`markdown/navigation.tlisp`): the stack finds a table and a preview by NAME, so both are exported. No command is new (`markdown-tag-list` is one since SPEC-039). The callables are the 1681 before the piece and the 1683 after | `test/unit/command-docstrings-429.test.ts` (its lists), `test/unit/tlisp-repl-393.test.ts` (its count) |
| The rows of other pieces that read what the piece changes | 1: `test/unit/markdown-spec-039.test.ts:126`, which reads the message `Tags: …` of `markdown-tag-list` | `rg -n 'markdown-tag-list' test` |
| The texts that say what `g O` does | 3: the two items of `docs/tmax/tmax.texinfo` (`:3280` and `:4453`) and the entry `buffer-index-pick` of `docs/tmax/tlisp.texinfo` (`:3020`); no text of the two manuals names `markdown-tag-list` | `rg -n '@item @kbd\{g O\}' docs/tmax/tmax.texinfo`; `rg -n 'markdown-tag-list' docs` (the specs and one RFC only) |
| The steps of the sweep that drive `g O` | 3, in `tmax-use/playbooks/markdown.yaml` (`:117` to `:131`): the mode after `gO`, the count of the rows, the mode after `C-g` | `rg -n 'gO' tmax-use/playbooks` |
| The callers of `completing-read` and `read-from-minibuffer` | 7 and 16 lines; none changes: the preview is declared by the table, not by an argument | `rg -c '\(completing-read ' src/tlisp`; `rg -c 'read-from-minibuffer' src/tlisp` |
| What a row's value is | a place in the buffer, `LINE:COLUMN` both from 1 (piece 1); the preview of the piece reads it, for the headings and for the tags | `buffer-index-row`, `buffers.tlisp:373` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the text.
The piece goes on at once on the recommended option.

- **Q-1 (asks)** The one other list that shows the hook (the issue, point 6). (a) the unique tags of a Markdown
  buffer: `markdown-tag-list` writes one message today (`Tags: a b c`), is bound to no key and is in `M-x`; the
  row of a tag shows the tag and the line of its first occurrence. (b) the list of the buffers (`SPC b`): refused —
  a preview would switch the buffer, and the hook of the Markdown mode aligns every table of a buffer each time
  the mode comes on, so a preview would change other buffers. The list of the nodes of the manual was refused too:
  `info--render-node` changes the mode and the buffer in the middle of the prompt. Recommended: (a). Built on (a)
  (C-8). State: open.
- **Q-2 (asks)** Who puts the cursor and the top back when no row is selected and when the prompt closes. (a) the
  stack, from the place it keeps in the session at the opening: the hook is asked only with the value of a selected
  row. (b) the hook itself, asked with `nil` when no row is selected. Recommended: (a) — "C-g leaves the cursor and
  the viewport as they were" is then kept by the stack for every list, whatever its hook does; a hook has one
  thing to do. Built on (a) (C-5, C-6, C-7).
- **Q-3 (asks)** What the screen shows for a row. (a) the heading on the FIRST row of the window of the buffer,
  with the lines that follow it (the top of the viewport on its line). (b) only the cursor moved, the window moved
  the least that keeps the line in view. Recommended: (a): a heading is read with what is under it. Built on (a)
  (C-1). State: open.
- **Q-4 (asks)** After Enter the window is that of piece 1 (the stack gives the top back, the accept function
  moves the cursor, the client keeps the line in view), and not the window of the preview. Recommended: leave.
  Built so (C-3). State: open.
- **Q-5** `buffer-index-preview` and `buffer-index-accept` serve the tags too, and their names say "index".
  Recommended: leave (a new name changes the inventories and the reference for a word). State: open.
- **Q-6** `markdown-tag-list` is bound to no key. Recommended: leave. State: open.

## Out of this piece

- **The terminal client repaints the whole screen five times a second while the editor is idle (measured, RECORD
  M-5).** `bufferRevision` of the render-state is `Date.now()` on every response
  (`src/server/serialize.ts:370`; its comment at `:95` calls it "a per-response counter"), so the poll of the
  client, every 200 ms (`src/client/tui-client.ts:417`, `shouldRepaint` in `repaint-decision.ts:70`), always sees a
  change: 3 screens in each window of 600 ms and 10 in 2000 ms with no key. So "the screens a key draws" (M-1: two to
  three) is this cadence, it is the same with and without the preview within the noise of a window, and it cannot
  show a flicker of a key. C-9 asks what can be seen instead: no screen in between. The piece does not touch the
  client or the serialization. To file.
- **The scanner of tags (`markdown-scan-tags`, `src/tlisp/core/commands/markdown/navigation.tlisp:164`) has two
  defects on main (measured, RECORD M-2).** (1) It answers a tag again and again: `see #beta here` answers
  `#beta` five times and `# Top #top-of-title` answers its tag seven times. The check of the blank before the tag is
  a second `string-match`; when it succeeds, its match (the blank) takes the place of the match of the tag, so the
  line is cut by one character and the tag is found again. (2) It THROWS (`substring start and end must be
  numbers`) on a line where `#name` follows a character that is not a blank (`word#gamma`): the check fails and
  leaves no match, and the cut reads `nil`. `markdown-tag-list` was
  right today only because it drops the duplicates; `markdown-next-tag` and `markdown-prev-tag` pay them. The list
  of the piece is built on the scanner as it is: it drops the duplicates, and on a buffer where the scan throws
  the command fails as it does today. To file.
- The place of a tag is the column of the first letter of its name, after its `#`: where `markdown-next-tag` goes.
  Not read further.
- A preview that changes more than the cursor and the top (a buffer, a file): the hook would need a call to undo
  what it did. With Q-2 (a) that call can be added later; no list needs it today. Related: #681.
- A key that moves the point in the input (`Left`, `Right`) refreshes the session and asks the preview again with
  the value of the same row: the screen does not change. Not measured apart.
- The narrowing by a level: piece 3 of #690.
- The value of a row after `Tab` and `M-p`, the number of the line matched by digits typed, the walk of 10,000
  entries, the words "headings" in a buffer of code, `markdown-module-boundaries` red on main: as under "Out of
  this piece" of `SPEC-690-pick-a-heading.md`.
- `markdown-tag-list` is in no manual and in no reference: the piece does not add it (it is bound to no key).

## Where the rest is

- The record of the run: `RECORD-690-preview-of-a-list.md`.
- Piece 1: `SPEC-690-pick-a-heading.md` and its record.
- The order of the tab: `WHICH713-ORDER.md` (not committed); the issue: #690.
- The evidence (logs, verdicts, coaches): `GRADE/690p2/` (not committed).
