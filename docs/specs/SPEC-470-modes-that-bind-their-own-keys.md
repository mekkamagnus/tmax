# SPEC-470 — The modes that bind their own keys have their section in the manual of the editor (#470, piece 4)

Status: built on `docs-470-p4` from `main` `2c65b6c5` (2026-12-21); round 1 has not run

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-470-modes-that-bind-their-own-keys.md` beside this file. This file changes
only when the goal, a criterion, a decision, the census, a point under Open, a point under "Out of
this piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`. The piece that
came before is `SPEC-470-modes-of-the-tools.md` (piece 3, landed on 2026-12-21).

## Goal

Thirteen major modes bind a key of their own by a call `(key-bind "KEY" "FORM" "STATE" "MODE")`
in the core: the pages of help (`help`, `help-source`, `helpgrep`), the reader of Info (`info`),
the page of a man page (`man`), the buffer of the REPL (`tlisp-repl-mode`), `markdown`, the view
of a terminal (`terminal-view-mode`), the ADW view (`adw`) and the key `g =` of four language
modes (`go`, `lisp`, `python`, `typescript`). Each mode has ONE section in
`docs/tmax/tmax.texinfo`, and each of its 112 keys is an item of a table of keys there with the
command it runs and what a press does on this head, as it was measured in a fresh editor before
the text was written. A key bound in a state that is not the normal state is told with its state.
The list `MODES_WITH_KEYS_NOT_LANDED` of `test/unit/manual-mode-keys-470.test.ts` is gone: every
major mode that has a key of its own has its section, and a major mode that binds a key later
cannot appear without one. `tmax.info` is the build of its source and is committed with it.

## Decisions of the user

- 2026-12-15: "Lighter loop for docs" (a dialog of the lead; word 13 of `MANUALS-ORDER.md`): a documentation piece has at most three rounds, the coach after round 2 only, the mutation run once at the end.
- 2026-12-17: "Land at 8" (a dialog of the lead; word 23 of `MANUALS-ORDER.md`): a documentation row at 8 after its three rounds lands at 8 with a note; a row below 8 asks.
- 2026-12-17: "Recommended options at once" (a dialog of the lead; word 26 of `MANUALS-ORDER.md`): a question no longer stops a row; the text is built on the recommended options.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | Each of the thirteen modes has ONE section in the manual: the deepest span of a heading that holds its statement, the words `major mode` followed by `@code{MODE}`, outside the items of the tables (a statement in an item is the note of a key of a state); `MODES_WITH_KEYS_NOT_LANDED` no longer exists | `test/unit/manual-mode-keys-470.test.ts`, rows 1 and 2 |
| C-2 | Each of the 112 keys is an item of a table of keys (`@table @kbd`) in the section of its mode, and the item names, in `@code{…}`, the command its key runs; each table tells the keys of ONE place in ONE state, and a table of keys bound in a state that is not `normal` says its state before its first item | the same test, row 3 |
| C-3 | Each item says what a press of its key does on this head: the effect, the refusals and the notes of the status line a reader meets, in no sentence wider than the code or the measure; the opening of each buffer says what fills it and how it is reached | one independent read of the items against `src/tlisp/core` and the measures of the record |
| C-4 | Before round 1, every key of the piece was measured against a press in a fresh editor, or was read in its code with the reason it was not pressed; a measure that admitted two readings was made again with a case that tells them apart `(record)` | the table of the measures in the record |
| C-5 | No item of a section of a mode names a key that is not a key of that mode; every keymap initialised under `src` is classed exactly once (a keymap of the section of a mode, of a state of the editor, or of a buffer of no major mode) | the same test, rows 4 and 5 |
| C-6 | The test is red before the text and fails again when an item is removed, when the key of an item is spelled otherwise (by its letters, or by its case alone), when an item names no command, when a second item of a key names another command, when a section loses its statement (also when it is left as a comment of texinfo), when the statement of a mode stands in an item alone, when an item of a key of the insert state stands in the table of the normal state, when a table of the insert state does not say its state, when a table of keys is introduced by another mark, and when a keymap is classed nowhere `(record)` | the mutation run of the record, judged once at the end |
| C-7 | `tmax.info` is the build of `tmax.texinfo` by the recipe of `docs/tmax/Makefile`, committed in the same commit as its source `(record)` | the comparison of the record, judged once at the end |
| C-8 | The other files of `test/` that read a manual pass, each alone — save a reader, in a file this piece does not change, that fails the same rows alone on `main` and on the head alike: it is named in the record `(record)` | the files that read a manual, each alone, in the record |
| C-9 | The four typechecks pass `(record)` | `typecheck:src`, `typecheck:test`, `typecheck:tmax-use`, `typecheck:bench` in the record |
| C-10 | The landing holds the checks the lead names for it: the full unit suite and the sweep, or the lighter set of a word of the lead; its evidence is read once `(record)` | the Evidence of the record |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

Every member is found by a search of the code on `main` `2c65b6c5`. The numbers are written by
`GRADE/470-p4/census-1.ts` and `census-2.ts` (not committed), whose searches are those of the two
tests, and copied here.

| Class | Count | Where the list comes from |
|---|---|---|
| The calls of `key-bind` under `src/tlisp/core`, on lines that are not comments | 375, on 373 lines | `GRADE/470-p4/census-numbers.txt` |
| The calls that name a major mode | 112, in 13 modes (`adw`, `go`, `help`, `help-source`, `helpgrep`, `info`, `lisp`, `man`, `markdown`, `python`, `terminal-view-mode`, `tlisp-repl-mode`, `typescript`) | the same; `GRADE/470-p4/census-bindings.md` |
| The major modes registered under `src` | 39: 22 of languages (the table "Built-in Major Modes"), 17 of buffers that open on no file | the same |
| The keymaps initialised under `src` | 22: 4 of the states of the editor, 10 of the nine modes of piece 3, 8 of buffers of no major mode (unchanged since piece 3) | the same |
| The major modes with a key of their own | 22: the nine of piece 3 and the thirteen of this piece | the same |
| The keys of this piece, by mode | 112: `adw` 5, `go` 1, `help` 10, `help-source` 2, `helpgrep` 1, `info` 12, `lisp` 1, `man` 6, `markdown` 58, `python` 1, `terminal-view-mode` 5, `tlisp-repl-mode` 9 (6 in the insert state, 3 in the normal state), `typescript` 1 | `GRADE/470-p4/census-bindings.md` |
| The keys of this piece that are bound in every buffer in the same state too | 40: `adw` 3 (Enter, `r`, `q`), `help` 7, `help-source` 1, `helpgrep` 1, `info` 11, `man` 5, `markdown` 4 (`g h`, `g O`, `g x`, `g b`), `terminal-view-mode` 5, `tlisp-repl-mode` 3 (`A`, `o`, `q`) | the same |
| The other forms that bind a key under `src` | `keymap-init` and `keymap-set-key` (22 keymaps, all classed by the test); no call of `key-bind` under `src` outside `src/tlisp/core` names a major mode (`src/tlisp/core-bindings.tlisp` binds keys of the states) | `rg -n 'key-bind\|keymap-set-key' src`, read 2026-12-21 |

The buffers of the thirteen modes: `*Help*`, the buffer of the source of a page, the buffer of the
matches of the documentation, the buffer of Info, `*Man*`, `*tlisp-repl*`, the buffer of a file
`@file{.md}`, `*terminal*`, the buffers `*ADW*` and `*ADW file*` of the view, and the buffer of a
file of Go, of Lisp, of Python or of TypeScript. Their names are read in the code and written in
the table of the measures of the record.

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. By word 26 of the lead the piece is built on the recommended options and goes on; the lead
brings the questions to the user.

- **Q-1 (asks)** Where the sections stand. (a) Each mode is told where its feature is already told or beside the modes of its kind: the view of a terminal keeps its section of the chapter "Editing Modes"; the ADW view keeps its chapter (its two tables of keys name their commands, and its introduction says the mode of its buffers); markdown has a chapter "Markdown" after "Dired"; the pages of help, the reader of Info and the page of a man page have one section of the chapter "Major Modes", "The Modes of the Pages of Help", with a subsection by page; the buffer of the REPL has a subsection of "The Modes of the Buffers of the Tools"; the key `g =` of the four language modes has a subheading of "Built-in Major Modes". (b) Every section in the chapter "Major Modes". Recommended: (a) — the reader of a key of markdown finds it where markdown is told; the chapter "Major Modes" keeps to the modes of buffers that open on no file and the key of the language modes. State: open; built on (a).
- **Q-2 (asks)** The reader of the section of a mode. The statement of five of the modes already stands in items of the chapter "Key Bindings" (pieces 1 and 2: "In a buffer of the major mode @code{markdown} the key is bound again"). (a) A statement in an item of a table is the note of a key of a state and is not read as the statement of a mode; the items of a section are read in the tables of keys alone (introduced by `@table @kbd` or `@table @key`), so that a table of another kind in a section (the parts of a run in the ADW view) tells no key. (b) A heading that names each mode. Recommended: (a) — no text of pieces 1 to 3 changes, and the note of a key stays where its key is told. State: open; built on (a).
- **Q-3 (asks)** How the state of a key is said. Six keys of the REPL are bound in the insert state. (a) They stand in a table of their own, and the text before the table says `@code{insert} state`; the test refuses a table of a state that is not `normal` whose text does not say it, and an item of a key of one state in the table of the other. (b) A heading by state. Recommended: (a) — one table by state is enough for one mode. State: open; built on (a).
- **Q-4** Forty keys of this piece are bound in every buffer in the same state too, and the chapter "Key Bindings" tells them with a note on the buffer of the mode (pieces 1 and 2). The item of the section of the mode tells what the key does in that buffer; the item of the chapter stays as it was landed, with no cross-reference added. Recommended: leave as built. State: open; built so.
- **Q-5** What markdown, the help pages, Info or the ADW view ARE is told where it is told today and in #471; this piece tells what fills each buffer, how it is reached, and what its keys do. The commands of markdown that no key runs are not told here. Recommended: leave. State: open; built so.
- **Q-6** A key of a buffer that is at fault on this head (under "Out of this piece"): the item says what the key does on this head, where the measure says it, and the fault is told to the lead. Recommended: leave. State: open; built so.

## Out of this piece

For the lead, seen while the keys of the piece were measured in a fresh editor (2026-12-21; the logs are named in the table of the measures of the record, `GRADE/470-p4/probe-*.log`). The items of the piece say what each key does on this head; nothing of the code is changed here.

- (none yet)

## Where the rest is

- The record of the run: `RECORD-470-modes-that-bind-their-own-keys.md`.
- The order of the tab: `MANUALS-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, the probes): `GRADE/470-p4/` (not committed).
