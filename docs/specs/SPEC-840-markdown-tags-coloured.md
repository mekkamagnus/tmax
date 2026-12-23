# SPEC-840 — markdown-mode colours #tags inline (per-line, the agenda tag rule, a settable palette) (#840)

Status: landed on main `b7613d51` on 2026-12-23 at 08:03, grade 9 at round 2 (glm-5.4[1m]); the code head `1c4d5675`, the heavy runs of the end on it (`e2`; the walks `w1` and `w2` before the second rebase: their delta touched no line of the piece); the issue is closed; the comment: https://github.com/mekkamagnus/tmax/issues/840#issuecomment-7972744023

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-840-markdown-tags-coloured.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In a buffer whose major mode is `markdown`, every `#tag` is coloured: on a heading and in prose
alike. The word rule is the one of the agenda scanner, reused and not copied (`agenda-spans-of`
of `markdown/agenda.tlisp`). Each tag has the face its name has in the list
`markdown-tag-faces`, which the init file changes; a tag that is not named has one default face.
A tag that stands in code is not coloured: in a fenced code block, or in a span of inline code.
On the screen the colour of a tag is seen on a heading too: a face is drawn over a token,
property by property (Q-7).

The cost is per line. The ranges with a face live on the buffer and follow its text, as SPEC-423
made them. When a frame is read from a buffer that changed, the lines that changed (and the lines
after them whose place in code changed, and the lines
above them whose open span of code the change closes or opens) are read
again and no other: one pass under a millisecond
on the synthetic buffer of the issue. The whole buffer is read at its first frame, and again when
the user asks for it. No whole-buffer scan runs on a keystroke.

The logic is T-Lisp (`src/tlisp/core/commands/markdown/tags.tlisp`): what a tag is, its face,
where a tag is not coloured. TypeScript answers facts and runs no decision of its own: which
lines of a buffer are not those of the buffer read before (a comparison by text), where the code
of a line is (the rule of the fence is the one of the scanner of the headings), and four
primitives (C-11).

## Decisions of the user

- 2026-12-22, at about 18:40, a dialog of the lead: "A settable list" — the palette. Each tag
  name gets its own colour, from a list the init file can change, as `org-todo-keyword-faces`
  does; it starts with colours for the state tags (`#todo`, `#next`, `#doing`, `#completed`,
  `#cancelled`); a tag not in the list gets ONE default colour (the issue #840, its comment).
- 2026-12-22, at about 18:40, the same dialog: "Every #word" — the scope. Any whole word after
  `#` is coloured, in headings and in normal text; the WORD rule is still the scanner's; the
  agenda keeps reading headings only (the issue #840, its comment).
- 2026-12-22, at about 18:40, the same dialog: "Queue it" (the issue joins the queue).
- 2026-12-22, the ask of the user: "tags in markdown-mode colorized" (the issue #840 quotes it).

- 2026-12-23, at about 03:26, a dialog of the lead (the order `TAGS840-ORDER.md`, its last block): "These five
  (Recommended)" — Q-1, the default colours of the five state tags (todo `help-key`, next `help-link`, doing
  `help-mode-name`, completed `help-note`, cancelled `error`; a tag that is not named has the default face), each
  changed from the init file by `markdown-tag-faces-set`.
- 2026-12-23, at about 03:26, the same dialog: "Tag over heading (Recommended)" — Q-7: a face is drawn OVER a
  token, property by property; a tag on a heading has its own colour. This changes F1-6 of SPEC-423.
- 2026-12-23, at about 03:26, the same dialog: "Not coloured (Recommended)" — Q-3: a state tag inside inline code on
  a heading is not coloured, and the agenda counts that heading for now; the agenda learning to skip a tag inside
  inline code is filed by the lead as its own issue at the landing.
- 2026-12-23, at about 03:26, the same dialog: "Tag colours own it (Recommended)" — Q-8: the fontifier owns the
  ranges of the lines of a Markdown buffer; a face set by hand stands until the next frame.
- 2026-12-23, the same dialog: Q-2, Q-4, Q-5 and Q-6 stand as built on their recommended options (the user answered
  otherwise on none).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The word rule is the scanner's, to the letter: `#todo` is coloured; `#todolist` is ONE tag; the `#` of the marks of a heading is not a tag, at their start and when they close it; `C#` and `issue#12` are not tags; a tag is read as it is written (`#TODO` is a tag of another name); a letter outside ASCII is not a letter of a tag, as the scanner reads it (`é#café` colours `#caf`, `中文#tag` colours `#tag`); a sign of punctuation before a tag leaves it a tag | `test/unit/markdown-tags-840.test.ts`, the rows of the word rule |
| C-2 | Every line is read, not the headings alone: a tag in a line of prose and on a checkbox line is coloured; the same buffer read by `markdown-agenda-scan-text` holds no task for a tag in prose | the same file, the rows of the scope |
| C-3 | A tag in code is not coloured: on a line of a fenced code block (backticks, tildes, more marks than the opening line, a fence inside that does not close it; a line of backticks whose information holds a backtick opens no fence); in a span of inline code on its line; in a span that crosses the lines of a paragraph (open on the line above, closed on the line); a blank line, a fence or the end of the buffer ends an open span, so the tags after it are coloured. The information of the line that opens a fence is not code; a line of marks with words after them inside the block does not close it | the same file, the rows of code; `test/unit/markdown-code-840.test.ts`, the rows of the scanner of the code (28) |
| C-4 | The palette is the user's. By default each of the five state tags has its own face and a tag that is not named has the default face (`help-count`). `markdown-tag-faces-set` takes an alist of `(tag "face")` (a name without the hash, or `t` for every tag that is not named) and every buffer is read again, whole, at the frame that follows, once. The setter refuses what is not its own, says why, and keeps what stood: a face that is not one of the nine, an entry that is not a pair, a key that is neither a name a tag can spell nor `t` | the same file, the rows of the palette |
| C-5 | Per line: after an edit on a line, that line alone is read (`buffer-get-line` is asked for it alone, by a witness on the primitive); its neighbours keep their ranges as they were; a line whose ranges did not change makes no other buffer | the same file, the rows of the per-line pass |
| C-6 | No whole-buffer scan on a keystroke, and no read of a line at an idle frame: the whole buffer is read at its first frame (the synthetic buffer of the issue, 5,000 lines and 1,000 tagged: 5,000 reads) and at the frame that follows `markdown-tags-fontify-buffer` (M-x) or a new list of faces; after an edit on one line of that buffer one frame asks `buffer-get-line` for ONE line | the same file, the rows of the count |
| C-7 | The lines after the edited line are read again when their place in code changed, and not otherwise: a fence opened by the edit takes the colour from the lines of the block and from no line below it; a fence closed gives it back; an edit inside a fence reads the edited line alone; a line ABOVE the edit whose run of code is open at its end is read again when the change takes its close away or gives it (the close typed or taken away on the line below, every line between an open run and its close, the closing line deleted whole, the last line of the buffer gone), and not when the edit is under a line whose run is closed on it (round 1) | the same file, the rows of the lines after and the four rows of a close taken away or given; `test/unit/buffer-fontify-840.test.ts` (29); round 2: the closing line gone with a range of its own on it reads nothing, not the whole buffer |
| C-8 | Every way a buffer changes brings the same frame: the keys of the insert mode and of the normal state, a paste of several lines, the undo (`u`), an insertion by T-Lisp, M-x. A frame read from a buffer that did not change reads nothing and no line of it (twenty polls of an idle client; the buffer shown is compared with the one the fontifier left). A buffer edited while it was shown in another major mode, and a buffer made again under its name without its ranges, are read whole. A buffer whose major mode has no fontifier is left as it is | the same file, the rows of every way; `test/unit/buffer-fontify-840.test.ts` (the door: a witness on the reads of a line of the buffer) |
| C-9 | The colours and the scanner agree on every heading whose tags stand outside code: on each heading of a table the tags `markdown-agenda-scan-text` reads are exactly the words coloured on that heading, columns for columns and in their order (values compared on each heading, no sum pinned); a heading inside a fenced block has no task and no colour | the same file, the row of agreement |
| C-10 | The recolour of the edited line on the synthetic buffer costs at most 5 ms: the pass a frame runs on the buffer an edit left, measured in the record; one row holds a generous ceiling on the same measure | the same file, the row of the budget; the record, M-3 |
| C-11 | The four primitives, each by its contract. `buffer-set-face-line LINE ((start end "face") …)`: the ranges that lie on LINE and only those are replaced by the list, in one call; the same list again makes no other buffer; a range that crosses LINE stays; each refusal names its cause and changes nothing. `markdown-code-spans LINE`: the spans of LINE that are code while a fontifier runs; asked outside a pass it is an error. `major-mode-fontify-set MODE FUNCTION`: the fontifier of a registered mode; a fontifier set again asks for every buffer to be read again; an empty name takes it away. `buffer-fontify-request`: every buffer is read again at its next frame; it answers nil | `test/unit/face-line-840.test.ts` (14) |
| C-12 | Through the real client as a user does. The capture of the daemon, the keys through the harness of tmax-use: a journal buffer opened shows its tags coloured (a state tag on a heading with the colour of its face and the bold of the heading; a tag in prose with the face of its name; a tag not named dim); a tag typed is coloured; a tag in inline code and in a fenced block is drawn as the code around it; two captures a second apart while nothing is typed are equal. THE REAL PATH: the terminal client in a pseudo-terminal on a daemon of the process — the same colours on the cells of the screen, and a second with no key changes no cell | `tmax-use/tests/tags-840.tmax-use.ts`, one measure; the row THE REAL PATH of `markdown-tags-840.test.ts`; the record, M-6 |
| C-13 | The manual says it: the chapter of the agenda has the tags (what is coloured, where not, the list, the setter, the command, line by line); the reference of T-Lisp has an entry by primitive, and every line of their examples that carries an expectation gives what it says; their `.info` are built from them | `markdown-tags-840.test.ts` (the manual, 2 rows), `face-line-840.test.ts` (the reference), `test/unit/tlisp-reference-469.test.ts` |
| C-14 | TypeScript decides nothing of the colours: it is asked which lines are not those read before and where the code of a line is, and it hands the lines to the fontifier of the mode. The rule of the fence is the one of `markdown-headings.ts` (exported, not copied); the tag rule is the one of `agenda.tlisp` (exported, not copied). The inventory of the primitives: 496 → 500 | a search of the piece (`rg -n "fenceOpened\|closesFence\|agenda-spans-of" src`); `test/unit/editor-api-registry.test.ts`, `test/unit/chore44-baseline-inventory.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts` |
| C-15 | (Q-7) A face is drawn over a token, property by property: on the cells of a face a token keeps what the face sets none of (its colour under a face that sets no colour; it takes the bold of a bold face); a face with a colour gives its colour; the flash of a range is over both; a buffer with no face is drawn as the frames recorded on main. The rows of SPEC-423 that pinned the face under the token are written for this rule, and its criterion F1-6 is changed in a commit of its own that says why | `test/unit/faces.test.ts` (F1-6, F1-5), `test/unit/languages.test.ts` (F2-2), `git log -- docs/specs/SPEC-423-faces.md` |
| C-16 | The rows of the change are SEEN red on the source of main `2a4df20a`, by name: every row of the four files of the piece `(record)` | the record, M-1 |
| C-17 | The cost is measured and is in the record: the first frame of the synthetic buffer and of two journals, the pass on a line without a tag and on a tagged line, the frame of a buffer that holds 2,000 ranges, the idle frame, the wire `(record)` | the record, M-2 to M-5 |
| C-18 | At 9: the mutation run once (every mutant killed or measured equivalent); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the three typechecks; the content check `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The functions of the module `editor/commands/markdown/tags` | 11: 3 exported (`markdown-tag-faces-set`, `markdown-tags-fontify`, `markdown-tags-fontify-buffer`) and 8 helpers (`markdown-tag-face-of`, `markdown-tags-colour-line`, `markdown-tags-entry-refusal`, `markdown-tags-face-p`, `markdown-tags-name-p`, `markdown-tags-of-line`, `markdown-tags-outside-code`, `markdown-tags-touch-code-p`) | `rg -n '^\(defun ' src/tlisp/core/commands/markdown/tags.tlisp` (2026-12-23) |
| The commands that enter M-x | 1: `markdown-tags-fontify-buffer` | `(interactive)` in the file; `COMMANDS_OF_840` of `test/unit/command-docstrings-429.test.ts` |
| The variables of the module | 2: the list of the faces, the default face when the list has no entry keyed `t` | `rg -n '^\(defvar ' …` on the file |
| The registrations the module makes at its load | 1: `major-mode-fontify-set "markdown"`; the aggregator `markdown.tlisp` loads the module (1 `require-module`) | `rg -n 'major-mode-fontify-set\|require-module editor/commands/markdown/tags' src` |
| The calls of `key-bind` in the module | 0 | `rg -c 'key-bind' …` on the file answers nothing |
| The names the agenda exports for the tags | 1: `agenda-spans-of` (the word rule is read there alone: 9 names exported by the agenda now) | the `(export …)` of `agenda.tlisp` |
| The primitives of TypeScript added | 4: `buffer-set-face-line`, `buffer-fontify-request`, `major-mode-fontify-set`, `markdown-code-spans` (496 → 500) | `git diff origin/main HEAD -- src/editor/api/face-ops.ts src/editor/api/major-mode-ops.ts src/editor/tlisp-api.ts` |
| The files of TypeScript added | 2: `src/editor/api/markdown-code.ts` (197 lines: the code of a buffer, line by line) and `src/editor/runtime/buffer-fontify.ts` (236 lines: the door) | `git diff --numstat origin/main HEAD -- src` |
| The places that merge the spans with a face | 2, both through `mergeFacesOverSpans` (the window of the frame, and each pane); `mergeUnderSpans` stays for the tokens of the declared lines under the tokens of the file (the same two places) and in 1 unit row of `languages.test.ts` | `rg -n 'mergeFacesOverSpans\|mergeUnderSpans' src --glob '*.ts'` |
| The rows of the piece | 123 in the editor of the process: `markdown-code-840` 28, `buffer-fontify-840` 29, `face-line-840` 14, `markdown-tags-840` 52 (THE REAL PATH among them); one measure through the real client (`tags-840.tmax-use.ts`) | `rg -c '^\s+test\(' …` on the four files (2026-12-23) |
| The rows of other pieces written again | 6: `faces.test.ts` (F1-6: one row written again and one added; F1-5: two rows, their title and one assertion — a pane), `languages.test.ts` (F2-2: two rows by their renderer, their title and one assertion); the row of the flash over a face is as it was and is green | `git diff origin/main HEAD -- test/unit/faces.test.ts test/unit/languages.test.ts` |
| What a new primitive, a new command and a new defun turned red, and where each was written | 5 files: `editor-api-registry` (the count), `chore44-baseline-inventory` (two frozen lists), `command-docstrings-429` (the lists and the counts), `tlisp-repl-393` (the count), `tlisp-reference-469` (an entry by primitive); `markdown-module-boundaries` is red on main too (its two rows are as on main: 3 pass, 2 fail there and here) | `GRADE/840/logs/pre-r1-neighbours-1.log`, `pre-r1-neighbours-2.log` |
| The files of the change | 35: 33 on the branch beside this spec (SPEC-423 and its two built `.info` among them), this spec and the record; every count of this census was read at the head of the fix of round 2 (`rg -c '^\s+test\('`, `wc -l`, `git diff --name-only origin/main HEAD`) | the three commands in their cells |

## Open (proposals, until the user decides)

The eight points are DECIDED on 2026-12-23 (the labels under "Decisions of the user"); each keeps its line
below, as rules/specs.md asks. A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece goes on at once on the recommended option.

- **Q-1 (asks)** The faces of the five state tags among the nine faces of the editor, and the
  default face of a tag that is not named. Recommended: `todo` `help-key`, `next` `help-link`,
  `doing` `help-mode-name`, `completed` `help-note`, `cancelled` `error`, and `help-count` for a
  tag that is not named; the entry `(t "face")` of the list is that default. Built on it (C-4).
  DECIDED 2026-12-23: "These five (Recommended)".
- **Q-2 (asks)** What is code, where a tag is not coloured: a fenced code block by the rule of
  the scanner of the headings; a span of inline code across the lines of a paragraph, ended by a
  blank line, a fence or the end of the buffer; an indented code block (four spaces) is NOT code,
  as the scanner of the headings and the agenda read it (a list item nested under another keeps
  its tags). Built on it (C-3). The user answered otherwise on none of the four that were not put:
  it stands as built. DECIDED 2026-12-23: as built on the recommended option.
- **Q-3 (asks)** A state tag inside inline code on a heading (`## show `#todo` here`): the agenda
  scanner reads no inline code, so that heading is a task of the agenda and its tag is not
  coloured. Recommended: the piece keeps the rule of the issue (the tag in inline code is not
  coloured) and the agenda learns to skip a tag inside inline code in its own piece; C-9 holds
  on every heading whose tags stand outside code. Built on it. DECIDED 2026-12-23: "Not coloured (Recommended)";
  the agenda's skip of a tag inside inline code is filed by the lead as its own issue at the landing.
- **Q-4 (asks)** The first frame of a buffer reads the whole buffer once (measured in the record,
  M-4). Recommended: leave as it is; a later piece can read the lines of the window first. Built
  on it. DECIDED 2026-12-23: as built on the recommended option.
- **Q-5** A span of inline code that is not closed before a line that starts another block (a
  heading, a list item, a block quote): the piece reads the paragraph as ended by a blank line, a
  fence or the end of the buffer alone, so a tag on that line can be read as inside the span
  where CommonMark ends the paragraph there. Recommended: leave. DECIDED 2026-12-23: as built on the recommended option.
- **Q-6** A markdown buffer shown in a pane that is not focused is coloured when it becomes the
  buffer shown (the pass reads the buffer shown alone). Recommended: leave. DECIDED 2026-12-23: as built on the
  recommended option.
- **Q-7 (asks)** A tag on a heading was not coloured on the screen: a heading is one token of the
  theme, and SPEC-423 drew a face under the tokens. (a) a face is drawn over a token, property by
  property; (b) keep SPEC-423 and carry the tags on the wire as a family of their own, as the
  flash; (c) keep SPEC-423: a tag on a heading keeps the colour of the heading. Recommended: (a).
  Built on it (C-15). DECIDED 2026-12-23: "Tag over heading (Recommended)".
- **Q-8** A range with a face set by hand (`buffer-set-face`) in a buffer whose major mode has a
  fontifier — a Markdown buffer with its tags — stands until the next frame, and `buffer-face-clear`
  is undone at it: the frame reads the buffer whole and the fontifier leaves the tags alone on every
  line (round 2). (a) leave: the fontifier owns the ranges of the lines of its buffer (built; the
  reference and the manual say it); (b) a range set by hand stands beside the tags. Recommended:
  (a): no user and no module of the editor sets a face on a Markdown buffer today, and the help
  pages, the only users of a face, are not in a mode that has a fontifier. DECIDED 2026-12-23: "Tag colours own it
  (Recommended)".

## Out of this piece

- The colours of the view `*Agenda*` and of a table of data (RFC-063: they will read the same
  list `markdown-tag-faces`).
- The agenda scanner and a tag inside inline code (Q-3).
- An indented code block and an HTML comment as code (Q-2 says the first; no scanner of the
  editor reads the second as code).
- A face that is not one of the nine (a theme piece).
- The wire carries every span with a face of the buffer shown at each frame, as it did for
  SPEC-423: on the synthetic buffer 142 KB by frame beside a state of 1.9 MB (M-5). A transport
  by window is another piece.
- The frame of a buffer that holds 2,000 ranges costs more than the pass itself: after an edit
  the spans of a face are made again for the whole buffer (about 3 ms on the synthetic buffer,
  M-5; the rule of SPEC-423: the spans are kept by buffer, and an edit makes another buffer).
- `test/unit/markdown-module-boundaries.test.ts` is red on main `2a4df20a` (2 rows: the count of
  its inventory and the pattern of a name of the aggregator), as SPEC-826 wrote of `88d4d03b`.
  Not changed here.
- The titles of S-3 and S-4 of `command-docstrings-429` said 283 commands and 1721 callables on
  main while the lists held 283 and 1724: piece 2 of #807 at its round 2 added three without
  writing them there. The titles say the counts of this head (284 and 1734).
- A tag inside the information of the line that opens a fence (` ```md #x `) is coloured: the
  information is not a line of the block.

## Where the rest is

- The record of the run: `RECORD-840-markdown-tags-coloured.md`.
- The order of the tab: `TAGS840-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/840/` (not committed).
