# SPEC-470 — The keys that follow a leader have their item in the manual of the editor (#470, piece 2)

Status: **landed on 2026-12-20, grade 8 at round 3** (glm-5.4[1m]; the rounds: 7, 6, 8). The findings of round 3 are fixed with no
new round, by word 23 of `MANUALS-ORDER.md` (a documentation row at 8 lands at 8 with a note). The checks of the landing: the whole
unit suite once on the head before the rebases (`1a5c9ff4`), the lighter set of word 30 on the five rebased heads through the head of
the runs (`25e153bb`); by the ruling of the lead of 2026-12-20 at 12:24 no run was made on the two tips rebased after it (their deltas
touch no file of the piece). The Evidence is in the record, read by separate sessions until `EVIDENCE: PASS` (codex). Branch
`docs-470-p2`, made from `main` `244c1b1c` and rebased eight times.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-470-keys-after-a-leader.md` beside this file. This file changes only when the
goal, a criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`. The piece that came before is
`SPEC-470-keys-every-buffer.md` (piece 1, landed on 2026-12-19).

## Goal

The chapter "Key Bindings" of `docs/tmax/tmax.texinfo` names, each as an item of a table of the
section of the normal state, the 91 keys that are bound in every buffer of that state and follow a
leader (`SPC …`, `g …`, `z …`, `[ …`, `] …`, `< <`, `> >`) or are the leader itself (the space bar
alone). `KEYS_NOT_LANDED` of `test/unit/manual-keys-470.test.ts` is empty: the test fails for a
key bound in every buffer of the four states that is not an item of the section of its state. An
item says the key and what it does on this head: the command it runs and what a press of its keys
does, as it was measured in a fresh editor before the text was written. `tmax.info` is the build of
its source and is committed with it.

## Decisions of the user

- 2026-12-15: "Lighter loop for docs" (a dialog of the lead; word 13 of `MANUALS-ORDER.md`): a documentation
  piece has at most three rounds, the coach after round 2 only, the mutation run once at the end.
- 2026-12-17: "Land at 8" (a dialog of the lead; word 23 of `MANUALS-ORDER.md`): a documentation row
  at 8 after its three rounds lands at 8 with a note; a row below 8 asks.
- 2026-12-17: "Recommended options at once" (a dialog of the lead; word 26 of `MANUALS-ORDER.md`): a question no
  longer stops a row; the text is built on the recommended options.
- 2026-12-14: "By hand from code" (a dialog of the lead; word 4 of `MANUALS-ORDER.md`), for the
  reference: an entry is written by hand. The table of the keys of piece 1 was written so (Q-1 of its spec).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | Each of the 91 keys is an item of a table of the section "Normal Mode Key Bindings" of the chapter "Key Bindings"; a key that holds a space is written whole between `@kbd{…}`; `KEYS_NOT_LANDED` is empty; the item `SPC ;` is written between braces, so no item names `SPC` alone | `test/unit/manual-keys-470.test.ts`, rows 2 and 5; the place of each item is read by the grader |
| C-2 | Each of the 91 items names, in `@code{…}`, the command its key runs (read from its binding) and says what a press of its keys does on this head, in no sentence wider than the code or the measure; a key that runs another command in a major mode, or that is reached by no press on this head, is told so in its item | one independent read of the items against `src/tlisp/core`, `src/editor` and the measures of the record |
| C-3 | Every item says what becomes of a count typed before its key: read (and how), or left for the key that follows | the same read; the measures of the record |
| C-4 | Before round 1, every key of the piece was measured against a press of its keys one by one in a fresh editor, or was read in its code with the reason it was not pressed; a measure that admitted two readings was made again with a case that tells them apart `(record)` | the table "Measured before round 1" of the record |
| C-5 | The test is red before the text and fails again when an item of the piece is removed, when a key of an item is spelled otherwise, when the key of an item is cut to its first word, and when `@kbd{SPC ;}` is written `SPC ;` again `(record)` | the mutation run of the record, judged once at the end |
| C-6 | `tmax.info` is the build of `tmax.texinfo` by the recipe of `docs/tmax/Makefile`, committed in the same commit as its source `(record)` | the comparison of the record, judged once at the end |
| C-7 | The other files of `test/` that read a manual pass, each alone — save a reader, in a file this piece does not change, that fails the same rows alone on `main` and on the head alike: it is named in the record, and its failure is not a failure of this piece `(record)` | the files that read a manual, each alone, in the record |
| C-8 | The four typechecks pass `(record)` | `typecheck:src`, `typecheck:test`, `typecheck:tmax-use`, `typecheck:bench` in the record |
| C-9 | The landing holds the checks the lead names for it: the full unit suite and the sweep, or the lighter set of a word of the lead; its evidence is read once `(record)` | the Evidence of the record |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

Every member is found by a search of the code on `main` `244c1b1c`. A binding is
`(key-bind "KEY" "FORM" "STATE" "MAJOR-MODE")` in a file `*.tlisp` under `src/tlisp/core`, on a line
that is not a comment. A key is bound IN EVERY BUFFER when one of its bindings in that state names
no major mode. A key is an ITEM when a line `@item @kbd{KEY}` stands in the section of its state of
the chapter "Key Bindings". The numbers are read by `GRADE/470-p2/census.ts` (not committed), which
compares its list with `KEYS_NOT_LANDED` of the test at `244c1b1c` and refuses to write when they
differ.

| Class | Count | Where the list comes from |
|---|---|---|
| The calls of `key-bind` in the core, the lines of comment removed | 370, in 39 files | `GRADE/470-p2/census.ts` |
| The keys bound in every buffer: normal, insert, visual, command | 214, 7, 34, 3 | the same |
| The keys bound in every buffer that are not an item of the section of their state on the manual of `main` `244c1b1c` | 91 (all in the normal state; 91 distinct) | the same; the list of the test before piece 2 |
| Of them, by leader: `SPC`, `g`, `z`, `[`, `]`, the keys of two signs, the space bar alone | 53, 20, 11, 2, 2, 2, 1 | the same |
| Of them, a key of which a proper prefix is itself bound in every buffer of the normal state | 2 (`SPC e e`, `SPC e b`: the prefix `SPC e`) | `GRADE/470-p2/prefixes.ts`; the measure of the record |
| Of them, a key bound also in a major mode of the core (the same command, or another) | 4 (`g b`: another command in `markdown`; `g h`, `g O`, `g x`: the same command in `markdown`) | `GRADE/470-p2/census.md` |

The keys of the piece:

- `SPC`, alone: the space bar (`" "` in the code), `SPC ;`, `SPC !`, `SPC d d`, `SPC e`, `SPC e b`, `SPC e e`,
  `SPC g`, `SPC s o`, `SPC v`
- `SPC a` (fikra): `SPC a C-r`, `SPC a R`, `SPC a T`, `SPC a a`, `SPC a b`, `SPC a d`, `SPC a e`, `SPC a f`,
  `SPC a g`, `SPC a i`, `SPC a k`, `SPC a m`, `SPC a n`, `SPC a o`, `SPC a p`, `SPC a q`, `SPC a r`, `SPC a s`,
  `SPC a t`, `SPC a w`
- `SPC h`: `SPC h A`, `SPC h a`, `SPC h c`, `SPC h f`, `SPC h k`, `SPC h m`, `SPC h v`
- `SPC l`: `SPC l l`, `SPC l r`
- `SPC p`: `SPC p d`, `SPC p f`, `SPC p r`, `SPC p s`
- `SPC r`: `SPC r d`, `SPC r t`
- `SPC x`: `SPC x C-c`, `SPC x b`, `SPC x f`, `SPC x n`, `SPC x p`, `SPC x r`, `SPC x s`, `SPC x u`, `SPC x z`
- `g`, the screen line: `g $`, `g 0`, `g M`, `g ^`, `g m`
- `g`, the word and the line: `g E`, `g U U`, `g _`, `g e`, `g g`, `g u u`, `g ~ ~`
- `g`, the tabs, the insert position and the URL: `g T`, `g i`, `g t`, `g X`
- `g`, the markdown keys: `g O`, `g b`, `g h`, `g x`
- `z`: `z b`, `z e`, `z h`, `z l`, `z s`, `z t`, `z z`, `z H`, `z L`, `z Left`, `z Right`
- `[` and `]`: `[ [`, `[ ]`, `] [`, `] ]`
- `< <`, `> >`

`GRADE/470-p2/census.md` gives, by key, the form it runs whole, the file and the line, its other
bindings and the docstring of the first function of its form.

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. By word 26 of the lead the piece is built on the recommended options and goes on; the lead
brings the questions to the user.

- **Q-1 (asks)** Where the tables stand: (a) new subsections of the section of the normal state,
  after those of piece 1, one by leader, each opened by a line that says what the leader is;
  (b) the items among the tables of the families of piece 1. Recommended: (a) — the choice of piece 1
  for `C-w` and `C-h` (its Q-2). State: open; built on (a).
- **Q-2 (asks)** The 53 keys of `SPC`: (a) one subsection "The Leader SPC" with a table by second
  key (`SPC a`, `SPC h`, `SPC x`, `SPC p`, `SPC e`, `SPC l`, `SPC r`, and the keys without a second key
  but one); (b) one table of 53 items. Recommended: (a) — a reader who looks for `SPC h f` reads
  seven lines, not fifty-three. State: open; built on (a), with two differences from its letter
  (the verdict of round 1): the subsection is named "The Space Bar and the Leader SPC", the keys of
  `SPC e` stand in its first table, and `SPC l` and `SPC r` share one table.
- **Q-3 (asks)** A key that is reached by no press on this head (`SPC e e`, `SPC e b`: their prefix
  `SPC e` is bound and runs at once), or that ends in an error in a fresh editor (six keys of
  `SPC a`): (a) its item says so and what a press does instead; (b) its item says only what the
  binding is meant to do. Recommended: (a) — so piece 1 wrote its eight (the finding of round 3).
  State: open; built on (a).
- **Q-4 (asks)** The keys of fikra that send the text of the buffer to a model once fikra is
  started (`SPC a a`, `SPC a e`, `SPC a f`, `SPC a g`, `SPC a r`, `SPC a s`): they were not pressed.
  (a) the item says what the code does (a thread is created or reused and the text is sent), with
  the measure of the fresh editor; (b) the item says only "fikra" and the feature is told in #471.
  Recommended: (a). State: open; built on (a).
- **Q-5** A key whose command is at fault on this head (`SPC p f`, `SPC p s`, `SPC s o` end in an
  error; `g e` and `g E` go back two characters; `[ [` and `] ]` take a line that holds the letter
  `f` for a boundary; `g O` writes the headings on the status line and opens no list): the item
  says what the key does on this head, and the fault is told to the lead under "Out of this
  piece"; the rename of a buffer (`SPC x r`) is of their number (round 1, F-10). Recommended:
  leave. State: open; built so.
- **Q-6** The item of the space bar alone, a key of one space: written `@item @kbd{ }`, the key whole
  between braces, as the reader of the test asks of a key that holds a space. Recommended: leave.
  State: open; built so.

## Out of this piece

For the lead, seen while the keys of the piece were measured in a fresh editor or read in their
code (2026-12-19; the logs are under "Measured before round 1" of the record). The items of the
piece say what each key does on this head; nothing of the code is changed here.

- `SPC e e` (evaluate the form before the cursor) and `SPC e b` (evaluate the buffer) are reached by
  NO PRESS: `SPC e` is bound in every buffer (`markdown-edit-src`), and it runs as soon as `e` is
  pressed; the second key then acts alone (`e` moves the cursor to the end of the next word).
- `SPC a e`, `SPC a f`, `SPC a g`, `SPC a r`, `SPC a s` and `SPC a b` end in a FRESH EDITOR, before
  any key of `SPC a` was pressed, in `Undefined symbol: fikra-explain` (and so on): the buffer
  `*Backtrace:editor*` opens. Their functions stand in modules that `fikra-start` loads. The module
  of the five that send a text is loaded also by `SPC a k` when the project has no skill (round 2,
  F-16: measured by `(featurep "fikra-workflow")`); the module of `SPC a b` is loaded also by
  `SPC a m`, `SPC a i`, `SPC a t` and `SPC a C-r` (round 1, F-2; round 2, F-17).
- `SPC a i` opens the composer of fikra without the mode; `C-c C-k` then returns to the buffer of
  the user in INSERT mode and the status line says `Buffer '*Fikra*' not found`; `C-g` says
  `Unbound key in insert mode: C-g`.
- With a root of a project found, `SPC p f` ends in `project-files-walk requires exactly 1
  argument` and `SPC p s` in `project-search requires exactly 2 arguments` (the minibuffer is not
  opened); with none, each says `No project root — cannot …` on the status line; `SPC s o` in
  `[TL4001] marginalia-annotate-builtin-candidates requires a category string, a candidate list,
  and a level number`, each time it is pressed.
- `g e` and `g E`: the cursor goes back two characters and skips every character between them that is not of a word
  (`src/editor/api/word-ops.ts`, `findPreviousWordEnd`); it does not go to the end of the word
  before. From the first column it goes to the last character of the line above.
- `[ [` and `] ]`: a SECTION boundary is a line that begins with `{` at its first column, or a line
  that holds the letter `f` — the reader of T-Lisp reads `\f` (the form feed of
  `vim-line-contains-formfeed`) as the letter `f`: `(string= "\f" "f")` gives `t`.
- `g O` (`markdown-heading-outline`): its docstring says "Show all headings in the minibuffer"; the
  headings are written on the status line (`Headings: 1: # One | 3: ## Two`) and no list opens: the
  keys pressed then act in the buffer.
- `SPC h k` (as `C-h k` in piece 1): the status line says `Describe key: press a key`; the key
  pressed then acts in the buffer and no page opens.
- `SPC x r` (give the buffer another name): the minibuffer asks, and `Enter` then ends in the
  error `[TL4001] Undefined function: rename-buffer-apply`; the buffer keeps its name. The
  function is defined in `src/tlisp/core/commands/buffers.tlisp`.
- `SPC a b`: after one of the keys that load its module, the key says `Fikra: backend null not
  available` in a fixture where no backend is found (the prompt says `Fikra: no backends available`
  first; `fikra-set-backend` is then called with `nil` and its line covers it).
- `SPC a q` says `Fikra mode stopped` in an editor where fikra was never started.
- `SPC x s` refuses a file changed on the disk only after a save made in this editor (the time of
  the file is kept at the save, and the check needs it): a file opened and not saved in this
  editor is written over (`src/tlisp/core/commands/save.tlisp`).
- The keys of fikra that make or change a thread write under `<project>/.tmax/fikra/` of the
  folder the editor runs in, not under the HOME: a private HOME does not hide them from a test.
- In a buffer of the major mode `adw`, `g` alone is bound (`adw-refresh`); the keys `g …` are still
  reached there (measured with `g e` and `g g`): the binding of a major mode does not end the
  sequence, when a binding of the state does (`SPC e`). No issue.
- The keys bound in one major mode only, the eight major modes and the twenty minor modes not named
  are the work of pieces 3 and 4 (#470).

## Where the rest is

- The record of the run: `RECORD-470-keys-after-a-leader.md`.
- The order of the tab: `MANUALS-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, the probes): `GRADE/470-p2/` (not committed).
