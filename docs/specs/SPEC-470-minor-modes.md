# SPEC-470 — The minor modes of the editor have their section in the manual (#470, piece 5)

Status: in grading, branch `docs-470-p5` (from `main` `730030b7`, on 2026-12-21); the rounds and the Evidence are in the record

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-470-minor-modes.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or "Where
the rest is" changes, or its Status. Rule: `rules/specs.md`. The piece that came before is
`SPEC-470-modes-that-bind-their-own-keys.md` (piece 4, landed on 2026-12-21). It is the last piece
of #470.

## Goal

Twenty-four minor modes are defined in the source by `(define-minor-mode "NAME" …)`: twenty-three
in `src/tlisp/core/modes/` and one, `fikra`, in `src/tlisp/core/fikra/`. Four were named in the
manual before this piece; twenty were not. The section "Minor Modes" of the chapter "Major Modes" of
`docs/tmax/tmax.texinfo` now tells how a minor mode is turned on and off (in one buffer and in every
buffer), how the status line shows the ones that are on, and what each of the twenty-four does on
this head: its command, its lighter, its key when it has one, and what a press or a typed character
does — as it was measured in a fresh editor before the text was written. Each mode has ONE section
with its statement and its command; each of the three keys that run a command of a minor mode is an
item of a table of keys there with the command it runs. `MINOR_MODES_NOT_LANDED` of
`test/unit/manual-keys-470.test.ts` is empty, so a minor mode defined later cannot appear without a
name. `tmax.info` is the build of its source and is committed with it.

## Decisions of the user

- 2026-12-15: "Lighter loop for docs" (a dialog of the lead; word 13 of `MANUALS-ORDER.md`): a documentation piece has at most three rounds, the coach after round 2 only, the mutation run once at the end.
- 2026-12-17: "Land at 8" (a dialog of the lead; word 23 of `MANUALS-ORDER.md`): a documentation row at 8 after its three rounds lands at 8 with a note; a row below 8 asks.
- 2026-12-17: "Recommended options at once" (a dialog of the lead; word 26 of `MANUALS-ORDER.md`): a question no longer stops a row; the text is built on the recommended options.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | Each of the twenty-four minor modes has ONE section in the manual: the deepest span of a heading that holds its statement, the words `minor mode` followed by `@code{MODE}`, outside the items of the tables (several modes may share one section, each with its own paragraph); the twenty that were not named are named (`MINOR_MODES_NOT_LANDED` of the other test is empty) | `test/unit/manual-minor-modes-470.test.ts`, row 2; `test/unit/manual-keys-470.test.ts`, row 4 |
| C-2 | Each section names, outside the items of tables, the command `@code{MODE-mode}` of the mode and, when the file of the mode defines it, `@code{global-MODE-mode}`; and the section quotes the lighter of the mode as the code holds it, in `@samp{…}` | the same test, row 2 |
| C-3 | Each key of a minor mode (a binding whose form calls a function the file of the mode defines; a key of a keymap attached by `minor-mode-set-keymap`, when there is one) is an item of a table of keys in the section of its mode and names, in `@code{…}`, every function of the mode that its form calls; a table says the state of its keys when it is not `normal`; no item of the section of a mode names a key that is not a key of that mode, no item stands outside a table, and no words stand after the key on the line of an item | the same test, row 3 |
| C-4 | Each paragraph says what the mode does on this head: what was measured in a fresh editor, what is read in the code (marked so), the refusals and the notes of the status line a reader meets, and no sentence wider than the code or the measure; a fault found by a measure is said in the paragraph with "On this head, measured" and told under "Out of this piece" | one independent read of the paragraphs against `src` and the measures of the record |
| C-5 | Before round 1, each of the twenty-four modes was turned on and off by its command (with no argument, and with `t`, `0`, `1`, `-1` and `nil`) and by `minor-mode-toggle`; each of its commands for every buffer was turned on and off across two buffers; each key of the piece was pressed once by editor; and a measure that admitted two readings was made again with a case that tells them apart `(record)` | the table of the measures in the record |
| C-6 | The test is red before the text and fails again when a section loses its statement (also when it is left as a comment of texinfo, and when it stands in an item alone), when a second heading holds the statement, when the paragraphs of a mode name no command of the mode, when they name no command for every buffer though the file defines one, when they do not quote its lighter, when the lighter or the command of a mode stands in the paragraphs of another mode of the same section, when two modes are put in one paragraph and their lighters or commands exchanged, when a message that must stand in the paragraphs of a mode, or in the item of its key, is taken out, replaced by a message of another command, or exchanged with a message of another act of the same mode, when a prompt is written without its colon, when an item of a key is removed, when the key of an item is spelled otherwise (by its letters, or by its case alone), when the two keys of a mode are swapped in its table, when an item names no function of the mode, when an item names a key that is not a key of the mode, when an item stands outside a table, when a bare item gains a second word, when a quoted message is written otherwise than the code prints it, when a refusal or a prompt is written that the code does not print, and when the list of the other test gains a name. A minor mode that the search of the source loses is lost by this test and by the other alike: no row can see it; the limit is named in the head comment of the test `(record)` | the mutation run of the record, judged once at the end |
| C-7 | `tmax.info` is the build of `tmax.texinfo` by the recipe of `docs/tmax/Makefile`, committed in the same commit as its source `(record)` | the comparison of the record, judged once at the end |
| C-8 | The other files of `test/` that read a manual pass, each alone — save a reader, in a file this piece does not change, that fails the same rows alone on `main` and on the head alike: it is named in the record `(record)` | the files that read a manual, each alone, in the record |
| C-9 | The four typechecks pass `(record)` | `typecheck:src`, `typecheck:test`, `typecheck:tmax-use`, `typecheck:bench` in the record |
| C-10 | The landing holds the checks the lead names for it: the full unit suite and the sweep, or the lighter set of a word of the lead; its evidence is read once `(record)` | the Evidence of the record |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

Every member is found by a search of the code on `main` `730030b7`. The numbers are written by
`GRADE/470-p5/census.ts` (not committed) into `GRADE/470-p5/census.md`, by the searches of the two
tests of the row and of the new test, and copied here.

| Class | Count | Where the list comes from |
|---|---|---|
| The minor modes defined under `src` | 24: 23 under `src/tlisp/core/modes/`, 1 under `src/tlisp/core/fikra/` (`fikra`) | `census.md`, class 1; row 4 of `manual-keys-470.test.ts` |
| The functions the files of the modes define | 49; each file defines the command `NAME-mode`; 21 define `global-NAME-mode` (all but `read-only`, `relative-line-numbers` and `fikra`); `edge-marks-set` also in the file of `edge-marks` | the same |
| The functions that declared `interactive` | 12 of the 49: `edge-marks-mode`, `global-edge-marks-mode`, `fikra-mode`, `fikra-start`, `fikra-stop`, `global-truncate-lines-mode`, `visual-line-mode`, `global-visual-line-mode`, `wiki-link-complete-mode`, `global-wiki-link-complete-mode`, `wiki-link-display-mode`, `global-wiki-link-display-mode`. Five commands of a mode (`edge-marks`, `fikra`, `visual-line`, `wiki-link-complete`, `wiki-link-display`) are among them; nineteen are not | `census.md`, class 8; `GRADE/470-p5/real-3.log` (the same 12 in the real editor) |
| The keymaps initialised under `src` | 22, none of a minor mode: `minor-mode-set-keymap` is called nowhere in the code | `census.md`, class 3 |
| The keys of the minor modes | 3, all in the normal state and bound in every buffer: `SPC v` (`visual-line-mode`), `SPC a a` (`fikra-start`), `SPC a q` (`fikra-stop`) | `census.md`, class 4 |
| The primitives of the minor modes | 16 in `src/editor/api/minor-mode-ops.ts` (`define-minor-mode`, `minor-mode-register`, `minor-mode-set-keymap`, `minor-mode-keymap`, `minor-mode-toggle`, `minor-mode-set`, `minor-mode-active-p`, `minor-mode-list-active`, `minor-mode-list-all`, `minor-mode-lighter`, `minor-mode-set-lighter`, `minor-mode-list-lighters`, `minor-mode-global-p`, `global-minor-mode-set`, `global-minor-mode-active-p`, `global-minor-mode-list-active`) | `census.md`, class 5 |
| The functions added to a hook of a mode under `src` | 0 (the hooks `minor-mode-NAME-activate-hook` and `minor-mode-NAME-deactivate-hook` are run by the two primitives and filled by nothing of the core) | the same |
| The modes on in every buffer when the editor starts | 4, measured: `electric-indent`, `wiki-link-complete`, `wiki-link-display` (a call at the top level of their files) and `line-numbers` (the editor evaluates `global-line-numbers-mode` when the bindings of the core are loaded: `src/editor/editor.ts`, line 554) | `census.md`, class 8; `GRADE/470-p5/probe-a-2.log` (A0); `real-1.log` |
| The modes named by no line of the code outside their file | 9: `abbrev`, `auto-save`, `flymake`, `font-lock`, `highlight-changes`, `show-paren`, `subword`, `whitespace`, `which-key` | `census.md`, class 6 |
| The minor modes named in the manual before the piece | 4 (`auto-save`, `read-only`, `which-key`, `whitespace`); the 20 not named are the list `MINOR_MODES_NOT_LANDED` | `census.md`, class 7; `GRADE/470-p5/red-1.log` |

The lighters as the code holds them (`define-minor-mode`): `Abbr` (abbrev), `Fill` (auto-fill), `AS`
(auto-save), `Marks` (edge-marks), `Indent` (electric-indent), `Pair` (electric-pair), `fikra`
(fikra), `Flym` (flymake), `Font` (font-lock), `Chg` (highlight-changes), `Tabs` (indent-tabs), `Ln`
(line-numbers), `Ovwrt` (overwrite), `RO` (read-only), `Rln` (relative-line-numbers), `Paren`
(show-paren), `Snip` (snippet), `SubW` (subword), `Trunc` (truncate-lines), `Wrap` (visual-line),
`WK` (which-key), `WS` (whitespace), `WikiC` (wiki-link-complete), `Wiki` (wiki-link-display).

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. By word 26 of the lead the piece is built on the recommended options and goes on; the lead
brings the questions to the user.

- **Q-1 (asks)** Where the sections stand. (a) In the section "Minor Modes" of the chapter "Major Modes", where four of them were told: an introduction that says what a minor mode is, how each is turned on and off and how the status line shows it; then a subsection by what the modes change — how a line is drawn, what typing does —, a subsection for `visual-line` and one for `fikra` (the two that have a table of keys), and one for the modes that change nothing on this head; several modes share a subsection, each with its own paragraph. (b) One subsection by mode (twenty-four). Recommended: (a) — the twenty-two modes that have no key of their own are one paragraph each; twenty-four subsections of a few lines are harder to read than five subsections by meaning. State: open; built on (a).
- **Q-2 (asks)** A command that M-x lists not. Nineteen of the twenty-four commands declared no `interactive`, so M-x gives no candidate for their name (measured; round 3 named that this is wider than the measure: a name that is part of a listed one, `truncate-lines-mode`, leaves that candidate, and the text says so). (a) The introduction says it once and names the five that M-x lists, and the paragraph of each of the nineteen says that its command is not in M-x on this head and how it is run (a key bound to it in the configuration file, or a form evaluated). (b) The introduction alone says it. Recommended: (a) — a reader who comes for one mode reads its paragraph alone. State: open; built on (a).
- **Q-3 (asks)** `which-key`. The minor mode is defined in a file that nothing loads: the registry of a fresh editor holds 23 modes and not it, and `which-key-mode` is undefined (measured in the fixture and in the real editor). The popup of which-key is on by another way. The manual said that `which-key-mode` is on by default. (a) The section says what was measured and points to the section "Which-Key Popup"; the old sentence goes. (b) The old sentence stays. Recommended: (a) — the manual says what the code does on this head. State: open; built on (a).
- **Q-4** The three modes of the old paragraph that are no minor modes (`comint-mode`, `terminal-mode`, `project-mode`) and the sentence that tells them stay as they were; this piece adds no claim about them. Recommended: leave. State: open; built so.
- **Q-5 (asks)** `snippet`. With the mode on, Tab does not expand a snippet on this head: the status line says `[TL1001] Undefined symbol: word-before-cursor` and a tab is inserted (measured). (a) The paragraph says what a press does on this head, then what the expansion does when its function is called by itself (measured so and marked). (b) Only the fault. Recommended: (a) — the reader learns what the feature is meant to do and that it does not. State: open; built on (a).
- **Q-6** A fault of the code found by a measure (under "Out of this piece"): the paragraph says what the mode does on this head, where the measure says it, and the fault is told to the lead. Recommended: leave. State: open; built so.
- **Q-7** What Fikra is and what its other keys do is told in the table "The Keys SPC a: Fikra" of the chapter "Key Bindings" (piece 2) and in #471; the section of `fikra` tells the mode, its command, its two keys and a cross-reference. Recommended: leave. State: open; built so.

## Out of this piece

For the lead, seen while the modes were measured in a fresh editor and in the real editor (the binary built from `main` `e20d7ab5`, whose `src` differs from `730030b7` by no file) on 2026-12-21. The logs are under `GRADE/470-p5/` and named in the table of the measures of the record. The paragraphs of the piece say what each mode does on this head; nothing of the code is changed here.

- **`which-key` is defined in a file that nothing loads** (`src/tlisp/core/modes/which-key-mode.tlisp`; no `require-module` names it under `src`). The registry of a fresh editor holds 23 minor modes; `which-key-mode` and `global-which-key-mode` give `Undefined symbol`, and `(minor-mode-toggle "which-key")` gives `minor-mode-toggle: unknown mode 'which-key'`. The popup is on without the mode: after `g` it lists the 20 keys of that prefix (`real-1.log`; `probe-a-2.log`, A0; `probe-d2-4.log`, D5b). The manual said that the mode is on by default.
- **M-x lists 12 of the 49 functions of the files of the modes.** The table of M-x is built from the functions that declared `interactive` (`src/tlisp/core/commands/execute-extended-command.tlisp`, lines 22 to 54). Nineteen commands of a mode declared none: `abbrev-mode`, `auto-fill-mode`, `auto-save-mode`, `electric-indent-mode`, `electric-pair-mode`, `flymake-mode`, `font-lock-mode`, `highlight-changes-mode`, `indent-tabs-mode`, `line-numbers-mode`, `overwrite-mode`, `read-only-mode`, `relative-line-numbers-mode`, `show-paren-mode`, `snippet-mode`, `subword-mode`, `truncate-lines-mode`, `whitespace-mode` (and `which-key-mode`, undefined). Their whole name typed at M-x gives no candidate, and Enter leaves the prompt open (`real-3.log`; `probe-d2-4.log`, D2b, D2c; `probe-d3-1.log`, D11), save `truncate-lines-mode`, whose name is part of the listed `global-truncate-lines-mode` and leaves that one candidate (`probe-f-1.log`, K5, round 1). `edge-marks-set` is not interactive either.
- **Enter with `electric-indent` on puts the indent on the new line and leaves the cursor before it.** The next character typed stands before the indent: in a buffer of Go, `z` typed after Enter gives `z` followed by four spaces; the same in TypeScript. Measured in the real editor by the two commands the handler runs (`(insert-newline)`, then `(post-newline-hook)`; `real-2.log`) and in the fixture (`probe-c2-1.log`, C3d). The primitive sets the leading blanks of the line and moves no cursor (`src/editor/api/indent-ops.ts`, lines 335 to 361). The indent is four spaces in Go, a mode whose files are written with tabs.
- **A snippet is never expanded on this head.** `snippet-try-expand` calls `word-before-cursor`, which nothing defines (`src/tlisp/core/commands/snippet.tlisp`, line 10). With the mode on, `lorem` then Tab inserts a tab and the status line says `[TL1001] Undefined symbol: word-before-cursor`; the handler then falls through to `insert-tab` (`src/editor/handlers/insert-handler.ts`, lines 122 to 151). `probe-c-2.log` (C5), `probe-c2-1.log` (C5b), `real-3.log`. Called by itself, `(snippet-expand "…")` writes the template and puts the cursor on its first field.
- **`:set rnu`, `:set relativenumber` and `:set nornu` name `global-relative-line-numbers-mode`, which does not exist** (`src/tlisp/core/commands/command-line.tlisp`, lines 144 to 146). The status line says `[TL1001] Undefined symbol: global-relative-line-numbers-mode` (`probe-d3-1.log`, D8; `real-1.log`). `relative-line-numbers-mode` has no command for every buffer.
- **`read-only-mode` and the minor mode `read-only` are two things with one name.** The command turns the read-only flag of the buffer and never sets the minor mode, so the status line shows no lighter; `(minor-mode-toggle "read-only")` sets the mode, shows `RO`, and protects nothing (`src/tlisp/core/modes/read-only-mode.tlisp`, lines 13 to 22; `probe-a-2.log`, A1; `probe-c-2.log`, C7; `probe-c2-1.log`, C7c).
- **`auto-fill` wraps the display only.** With the mode on, a long line is drawn in several rows and the text is never broken: 45 characters typed give one line of 51 (`src/frontend/render/buffer-lines.ts`, lines 113 to 115; `probe-b-2.log`, B3). Its description says "Automatic line wrapping".
- **On a buffer that is read-only, `S` shows the note of the status line between double quotes** (`"Buffer is read-only"`), where `i`, `x`, `dd` and `u` show it without (`probe-c-2.log`, C7).
- **`line-numbers` turned on or off in ONE buffer writes a setting of the whole editor** (`showLineNumbers`, `src/editor/api/minor-mode-ops.ts`, lines 83 to 121); a buffer draws the numbers when the mode is on there OR when that setting is on: a buffer where the mode was turned off draws them again once another buffer turns them on by hand (measured in round 2, `GRADE/470-p5/probe-g2-1.log`, G2b; this point said the contrary after B4, and the record holds the correction).
- **A buffer where a mode was turned off by hand is not reached by its command for every buffer afterwards** until the mode is turned on there by hand again: `(global-abbrev-mode)` leaves such a buffer without the mode (`src/editor/api/minor-mode-ops.ts`, lines 496 to 506; `probe-a-2.log`, A1). It is what the comment of the code says ("honoring local disables"); a reader may take it for a miss.
- **The key of stop of Fikra turns the mode off in the buffer where it is pressed alone.** After `SPC a a` pressed in a buffer of a file, `SPC a q` pressed in the conversation turns the mode off there, and the buffer of the file keeps it on while the assistant is stopped (`src/tlisp/core/fikra/mode.tlisp`, lines 104 to 114; `chat.tlisp`, line 123; `probe-f-1.log`, K7, round 1).
- **The hook of a mode does not run when a buffer receives a mode that is on in every buffer.** The command for every buffer sets the mode in the buffers whose state the editor holds and runs the hook there; a buffer that gets the mode when its modes are read for the first time runs none (`src/editor/mode-state.ts`, `applyGlobalMinorModes`; measured with a counter of calls in round 2, `GRADE/470-p5/probe-g-1.log`, G1: the note of the status line of K10 told neither case).
- **`truncate-lines` does not stop the wrap of `auto-fill`.** A buffer wraps when either mode is on: with both on the screen wraps and the keys of the side-to-side scroll move nothing (`src/frontend/render/buffer-lines.ts`, lines 113 to 115; `probe-f-1.log`, K1, round 1).

## Where the rest is

- The record of the run: `RECORD-470-minor-modes.md`.
- The order of the tab: `MANUALS-ORDER.md` (not committed).
- The evidence (logs, the census, the probes): `GRADE/470-p5/` (not committed).
