# SPEC-690 — the narrowing by a level: a digit typed at the head of the input keeps the rows of one level (#690)

Status: landed on main `8ed09b58` on 2026-12-21 at 20:11, grade 9 at round 1 (the bar reached at its first round);
piece 3 of 3, the last of #690. The branch was `issue-690-p3`; it started from main `88d4d03b` and was not rebased.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-690-narrowing-by-a-level.md` beside this file. This file changes only when the
goal, a criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In the list of the headings of `g O`, one digit typed at the HEAD of the input keeps the rows of that
level alone: `3` or `3 ` lists the headings of the third level, and what is typed after narrows them as
it narrows the list (`3 Folds`). The digit is not matched against the text of a row or against the
number of its line. Backspace, which takes the digit away, widens the list again. No key is bound: the
narrowing is the input itself, so the history of the prompt and every key of the prompt work as before.
The same holds in a buffer of another major mode, where the rows are the entries of the index of that
mode.

**The issue, point 4:** "Try what the completion stack offers for groups, and a plain indented list with a
typed filter. Measure the keys needed to reach a level-3 heading in a file of 500 headings. Recommend
one." Measured before the piece (RECORD, M-1 to M-3): the stack offers nothing for a level today — its
components are split at blanks, so the indentation of a row cannot be typed, and a digit typed matches the
numbers of the lines — and the piece is the typed filter on the plain indented list.

**How:** the table of the list answers the rows of the level the input asks; the category of the table
gets a completion style of its own, which gives the rest of the input to `orderless`. The stack itself
(the prompt, its keys and its session) does not change.

## Decisions of the user

- 2026-12-21, about 12:45, a dialog of the lead: **Q-3** "In a later piece (Recommended)" — the first
  piece lands as it is and the narrowing by level is a later piece (`SPEC-690-pick-a-heading.md` quotes it).
- 2026-12-21, about 14:15, the word of the user "okay, make it so": #690 piece 3 is the second piece of
  the tab (`WHICH713-ORDER.md`, "THE PLACE OF THE PIECES").

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | One digit at the head of the input keeps the rows of that level alone: `3` and `3 ` list the headings of the third level, `2 ` those of the second, `1 ` those of the first; a row of another level whose line holds that digit is not listed | `test/unit/narrow-by-a-level-690.test.ts`, the rows of the editor of the process on a buffer where the numbers of the lines hold the digits |
| C-2 | The rest of the input narrows the rows of the level as it narrows the list, and the digit is matched against nothing: not the text of a row, not the number of its line | the editor of the process: `2 f`, `3 deep`, `1 3` (a heading whose text holds the digit) |
| C-3 | Without a digit at the head of the input the list is as before: every row is listed; a digit inside the input and two digits at the head match the text and the line as before | the editor of the process: the empty input; `version 3`; `30 ` |
| C-4 | A level the buffer does not have lists no row: Enter keeps the prompt open (the list asks for a match) and `C-g` gives the cursor and the top back; Backspace takes the digit away and the whole list is back | the editor of the process, with the cursor and the top set away from 0 |
| C-5 | On a narrowed list the preview, Enter and `C-g` do what they do on the whole list: Down shows the next heading of the level, Enter puts the cursor on the heading picked, `C-g` gives the place back | the editor of the process |
| C-6 | The rows of a level are had at the opening with the rows of the list: on a key the table answers them and the index of the buffer is not read again | the editor of the process: the function of the mode that `buffer-index` asks, replaced by a counter |
| C-7 | In a buffer of another major mode the rows of the index of that mode are narrowed by their level the same way; another table of the stack is not narrowed by a digit: the list of the tags keeps its rows | the editor of the process: an index made for the row; `markdown-tag-list` then `1 ` |
| C-8 | Through the real client: after `g O`, `3` typed lists the headings of the third level alone, with its count against the whole; Enter puts the cursor on the first of them | the row of the real client |
| C-9 | The keys of the issue (point 4), each way DRIVEN on a file of 500 headings: for three headings of the third level the row prints the keys of four ways — the word alone; the level typed before the word; moving only from the whole list; moving only from the rows of the level — and reaches each heading by each way; with the level typed every row listed is of the third level; the numbers measured alone are in the record, with what the stack offered before the piece `(record)` | the row that prints them; the record, M-1 to M-5 |
| C-10 | What it costs: at 500 headings the opening and a key typed after the digit are each under 50 ms in an editor of the process, measured alone | the row of 500 (the least of three, under a second on purpose under load; it prints its numbers); the numbers measured alone in the record |
| C-11 | The manual says at its two items `g O` that a digit typed first keeps the headings of that level; the reference says it at `buffer-index-pick` and describes the style; the docstring of the command says it; the `.info` files are built from them | `docs/tmax/tmax.texinfo`, `docs/tmax/tlisp.texinfo`, the two `.info`, `buffers.tlisp`; a row that reads them |
| C-12 | The rows of the piece are SEEN red on the code before the change, by name `(record)` | the record, "Measured before round 1" |
| C-13 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the typechecks `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The keys of the prompt | 15, in `minibuffer-dispatch-key` (`src/tlisp/core/completion/minibuffer.tlisp:332`); none is added: the piece binds no key | `rg -n 'minibuffer-dispatch-key' src` |
| The completion styles registered | 3 before the piece (`orderless`, `basic`, `partial-completion`) and 4 after (`buffer-index-style`) | `rg -n 'completion-register-style' src/tlisp` |
| The categories that name their styles | 1 before (`file`), 2 after (`buffer-index`) | `rg -n 'completion-set-category-styles' src/tlisp` |
| The tables that declare the category `plain` | 15 in 10 files before; 14 in 9 after (`buffer-index-table` takes the category `buffer-index`) | `rg -c '"category" "plain"' src/tlisp` |
| Where a component of the input is cut | 1: `input.split(" ")` (`src/tlisp/stdlib.ts:960`); unchanged — the cause that the indentation of a row cannot be typed (M-1) | `rg -n 'input.split' src/tlisp` |
| The readers of the digit at the head of the input | 2, both in `src/tlisp/core/commands/buffers.tlisp` and both through one function (`buffer-index-level-of`): the table, which answers the rows of the level, and the style, which gives the rest of the input to orderless | `rg -n 'buffer-index-level-of' src` |
| The tables that use the preview of piece 2 | 2: the table of the headings and the table of the tags; the second keeps `plain` and no digit narrows it (C-7) | `rg -n '"preview"' src/tlisp/core` |
| The names that enter the callables of the editor | 1: `buffer-index-style` (a name: a style is found by name); the callables are the 1683 before and the 1684 after | `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts` |
| The texts that say what `g O` does | 3: the two items of `docs/tmax/tmax.texinfo` and the entry `buffer-index-pick` of `docs/tmax/tlisp.texinfo`; the piece adds one entry of the reference (the style) | `rg -n '@item @kbd\{g O\}' docs/tmax/tmax.texinfo`; `rg -n 'buffer-index-pick' docs` |
| The steps of the sweep that drive `g O` | 3, in `tmax-use/playbooks/markdown.yaml`; none changes (the list at the opening is as before) | `rg -n 'gO' tmax-use/playbooks` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the text.
The piece goes on at once on the recommended option.

- **Q-1 (asks)** How a level is narrowed. (a) TYPED: one digit at the head of the input keeps the rows of
  that level, and no key is bound; (b) a key of the prompt of its own, as consult does (a narrow key and a
  digit: `consult-narrow-key` and the levels `1` to `9` in `consult-outline`): two keys for the same
  narrowing, a key to measure in a real client before it is bound, and a state to keep in the session;
  (c) the stack as it is: measured, it cannot (M-1). Recommended: (a). Built on (a). State: open.
- **Q-2 (asks)** What the digit keeps. (a) the rows of that level alone; (b) that level and the shallower
  ones, as `consult-outline` does (its predicate keeps every heading whose level is at most the one
  asked). Recommended: (a): a row of another level listed after `3` would ask why. Built on (a). State: open.
- **Q-3** A count typed before the key (`3 g O`) opens the list narrowed, as the prefix argument of
  `consult-outline`. Measured on main (M-3): the count does nothing there (the prompt opens with an empty
  input and the count reads 0 after). Recommended: not built — nothing asks for it, and the digit typed in
  the prompt costs one key more. State: open.
- **Q-4** The digit asks for a level from 1 to 9. An entry of level 10 or more is had without the digit.
  Recommended: leave. State: open.

## Out of this piece

- The narrowing by the PARENT of a heading (the headings under one chapter), as the menu of Imenu does:
  not asked. The digit keeps a level, wherever its headings stand in the buffer.
- A second word typed is cheaper than the level for most headings (RECORD, M-2 and M-4): the list
  narrows by what is typed, in the order of the buffer, as piece 1 built it.
- The count typed before `g O` does nothing today (M-3): with `g` waiting for its second key the count
  is dropped. Not read further.
- `Tab` and `M-p` put the VALUE of a row in the input, the words "headings" in a buffer of code,
  `markdown-module-boundaries` red on main by itself, the walk of 10,000 entries: as under "Out of this
  piece" of `SPEC-690-pick-a-heading.md`.

## Where the rest is

- The record of the run: `RECORD-690-narrowing-by-a-level.md`.
- Piece 1: `SPEC-690-pick-a-heading.md`; piece 2: `SPEC-690-preview-of-a-list.md`, and their records.
- The order of the tab: `WHICH713-ORDER.md` (not committed); the issue: #690.
- The evidence (logs, verdicts, coaches): `GRADE/690p3/` (not committed).
