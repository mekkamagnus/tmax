# SPEC-470 — The keys bound in every buffer have their item in the manual of the editor (#470, piece 1)

Status: in grading, branch `docs-470`

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-470-keys-every-buffer.md` beside this file. This file changes only when the
goal, a criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

The chapter "Key Bindings" of `docs/tmax/tmax.texinfo` names, each as an item of a table of its
state, every key that is bound in every buffer of the normal, insert, visual and command states on
this head, save the keys that follow a leader (`SPC …`, `g …`, `z …`, `[ …`, `] …`, `< <`, `> >`
and the space bar alone): they are the piece that follows, and `KEYS_NOT_LANDED` names them. An item says the key and, in one line, what it
does on this head: the command it runs and what that command does. A unit test reads the manual
and the bindings of the core and fails for a key of these states that is not an item, save the
keys of `KEYS_NOT_LANDED`. `tmax.info` is the build of its source and is committed with it.

## Decisions of the user

- 2026-12-15: "Lighter loop for docs" (a dialog of the lead; word 13 of `MANUALS-ORDER.md`): a documentation
  piece has at most three rounds, the coach after round 2 only, the mutation run once at the end.
- 2026-12-17: "Land at 8" (a dialog of the lead; word 23 of `MANUALS-ORDER.md`): a documentation row
  at 8 after its three rounds lands at 8 with a note; a row below 8 asks.
- 2026-12-17: "Recommended options at once" (word 26 of `MANUALS-ORDER.md`): a question no longer
  stops a row; the text is built on the recommended options.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | Every key bound in every buffer of the normal, insert, visual and command states is an item of a table of the chapter "Key Bindings", in the section of its state; the 91 keys that are not are those of `KEYS_NOT_LANDED` | `test/unit/manual-keys-470.test.ts`, row 2; the place of each item is read by the grader |
| C-2 | Each of the 119 distinct keys of the piece has its line in each state where it is bound (135 items): the command it runs (read from its binding, named in the item) and what that command does on this head, in no sentence wider than the code; a key that runs different commands (in another state, or in another file) is told so | one independent read of the lines against `src/tlisp/core` |
| C-3 | The test is red before the text and fails again when an item of the piece is removed, when a key of the piece is spelled otherwise, when the item of a key bound in two states is removed from the section of one, and when a key of `KEYS_NOT_LANDED` gains its item without leaving the list `(record)` | the mutation run of the record, judged once at the end |
| C-4 | `tmax.info` is the build of `tmax.texinfo` by the recipe of `docs/tmax/Makefile`, committed in the same commit as its source `(record)` | the comparison of the record, judged once at the end |
| C-5 | The other files of `test/` that read a manual pass, each alone — save a reader, in a file this piece does not change, that fails the same rows alone on `main` and on the head alike: it is named in the record, and its failure is not a failure of this piece `(record)` | the files that read a manual, each alone, in the record |
| C-6 | The four typechecks pass `(record)` | `typecheck:src`, `typecheck:test`, `typecheck:tmax-use`, `typecheck:bench` in the record |
| C-7 | The landing holds the checks the lead names for it: the full unit suite and the sweep, or the lighter set of a word of the lead; its evidence is read once `(record)` | the Evidence of the record |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

Every member is found by a search of the code on `main` `00075f52`. A binding is
`(key-bind "KEY" "FORM" "STATE" "MAJOR-MODE")` in a file `*.tlisp` under `src/tlisp/core`. A key is
counted once by its spelling, in each state. A key is bound IN EVERY BUFFER when one of its
bindings in that state names no major mode. A key is an ITEM of the manual when a line `@item KEY`
or `@itemx KEY` stands in the section of its state of the chapter "Key Bindings" (the key alone,
or followed by a space and its description; a key that holds a space is written whole between
`@kbd{…}`). The numbers are read by `GRADE/470/check-spec-3.ts` (the rule of the test after
round 1), not committed. A first reading took an item anywhere in the manual: it counted 33, 1,
22 and 3 keys named and gave 108 keys to this piece by state (the record; `GRADE/470/piece1.ts`).

| Class | Count | Where the list comes from |
|---|---|---|
| The calls of `key-bind` in the core, the lines of comment removed | 370, in 39 files | `git grep -c "(key-bind" -- src/tlisp/core`; `GRADE/470/piece1.ts` |
| The keys bound in every buffer: normal, insert, visual, command | 214, 7, 34, 3 | the same |
| The keys bound in one major mode only: normal, insert | 81, 6 (12 modes name a binding) | the same; they go with the piece of the modes |
| The keys in every buffer that are an item of the section of their state: normal, insert, visual, command | 24 of 214, 1 of 7, 5 of 34, 2 of 3 | `GRADE/470/check-spec-3.ts` on the manual of `main`; the test with an empty list |
| The keys in every buffer that are not an item of the section of their state: normal, insert, visual, command | 190, 6, 29, 1 (226 by state; 210 distinct keys) | the same |
| Of them, the keys of this piece | 99, 6, 29, 1 (135 by state; 119 distinct keys) | the list below |
| Of them, the keys with a prefix (`SPC`, `g`, `z`, `[`, `]`, `<`, `>`): `KEYS_NOT_LANDED` | 91 | `GRADE/470/piece1-not-landed.txt`; the list of the test |
| The keys that the first reading named by an item of another section or chapter: normal, visual, command | 9, 17, 1 (27 by state; 26 distinct) | `GRADE/470/census-sections-on-main.txt`; they belong to this piece |
| The major modes registered and not named in the manual | 12 of 38 | `GRADE/470/census.md`; `MODES_NOT_LANDED` |
| The minor modes defined and not named in the manual | 20 of 24 | `GRADE/470/census.md`; `MINOR_MODES_NOT_LANDED` |

After the text of piece 1, the manual holds `man` and `tlisp-repl-mode` as words (the lines of seven keys say
in which mode the key runs another command): `MODES_NOT_LANDED` holds the other ten names. A word is what the
test asks of a mode; the section of each mode is still the work of piece 3.

The keys of this piece, by state and family:

- `normal`, a single key: `#`, `%`, `'`, `(`, `)`, `,`, `-`, `.`, `;`, `@`, `Down`, `Left`, `Right`,
  `Up`, `"`, `^`, `_`, `` ` ``, `a`, `f`, `gT`, `gt`, `m`, `o`, `s`, `t`, `{`, `}`, `~`, and the
  keys the first reading named by an item of another section: `*`, `+`, `RET`
- `normal`, the operators and the replace: `c`, `d`, `r`, `y`
- `normal`, a capital letter: `A`, `B`, `D`, `E`, `F`, `H`, `I`, `J`, `K`, `L`, `M`, `N`, `O`, `S`,
  `T`, `W`, `X`, `Y`, and `C`, `R`
- `normal`, `C-`: `C-a`, `C-b`, `C-d`, `C-e`, `C-f`, `C-i`, `C-o`, `C-t`, `C-u`, `C-x`, `C-y`
- `normal`, `C-c`: `C-c '`
- `normal`, `C-h`: `C-h A`, `C-h a`, `C-h e`, `C-h f`, `C-h k`, `C-h m`, `C-h s`, `C-h t`, `C-h v`
- `normal`, `C-w`: `C-w +`, `C-w -`, `C-w <`, `C-w =`, `C-w >`, `C-w W`, `C-w h`, `C-w j`, `C-w k`,
  `C-w l`, `C-w o`, `C-w q`, `C-w r`, `C-w s`, `C-w v`, `C-w w`
- `normal`, `M-`: `M-:`, `M-;`, `M-c`, `M-l`, `M-u`, `M-y`
- `insert`, `C-`: `C-n`, `C-t`, `C-u`
- `insert`, `M-`: `M-c`, `M-l`, `M-u`
- `visual`, a key of two signs: `<`, `>`
- `visual`, a capital letter: `B`, `E`, `W`
- `visual`, `M-`: `M-;`
- `visual`, a single key: `_`, `a`, `o`, `{`, `}`, `~`, and the keys the first reading named by an
  item of the normal section: `c`, `i`, `p`, `v`, `x`
- `visual`, the movement and the other keys the first reading named by an item of the normal
  section: `$`, `0`, `G`, `P`, `V`, `b`, `e`, `h`, `j`, `k`, `l`, `w`
- `command`: `q`

Every key bound in every buffer of the visual state is a key of this piece; `c` is in the normal
and in the visual state. The keys of the pieces that follow are in `KEYS_NOT_LANDED` of the test,
and `GRADE/470/piece1.md` gives, by key, the command it runs and the file that binds it.

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The questions were reported to the user by the lead on
2026-12-19 at 03:24; by word 26 the piece is built on the recommended options and goes on.

- **Q-1 (asks)** Are the tables of keys written by hand or produced from the bindings by a script
  and committed? (a) by hand, each line read against the code; (b) by a script. Recommended: (a) —
  the word of the user for the reference ("By hand from code", 2026-12-14), and a line says what
  the command does, which a script cannot read. State: open; built on (a).
- **Q-2 (asks)** Does a key with a prefix (`C-w …`, `C-h …` here; `SPC …`, `g …`, `z …` in the piece
  that follows) get a table of its own or a line in the table of its family? (a) a table by prefix
  inside the section of its state, with a line that says what the prefix is; (b) a line among the
  lines of the family. Recommended: (a) — sixteen keys of `C-w` read as one group. State: open;
  built on (a).
- **Q-3 (asks)** The keys of the insert, visual and command states that are not items: in this
  piece or in a piece of their own? (a) in this piece (18 keys, each distinct; 3 are not keys
  of the normal state of the piece: `C-n`, `<`, `>`); (b) a piece of their own. Recommended: (a). State: open; built on
  (a).
- **Q-4 (asks)** The test asks an ITEM of a table, where the measure of the issue asks a spelling
  anywhere in the manual: 30 keys are spelled in prose and are not items. (a) an item; (b) a
  spelling anywhere. Recommended: (a) — a key named in a sentence is found by no reader who looks
  for it. State: open; built on (a).
- **Q-5 (asks)** The pieces of the row. The lead was told three on 2026-12-19 at 03:01; the measure
  of today asks for more. (a) piece 1: this one; piece 2: the 91 keys with a prefix; piece 3: the
  twelve major modes with the 81 keys bound in one major mode only; piece 4: the twenty minor
  modes; (b) the keys in two pieces of about a hundred by state. Recommended: (a). State: open;
  built so.
- **Q-6** Where the new tables stand: in the section of their state of the chapter "Key Bindings",
  after the tables of today, by family in the order of the census. Recommended: leave. State: open;
  built so.
- **Q-7** How the item of a key that holds a space (`C-w +`, `C-h a`, `SPC ;`) is written: the whole
  item between braces, `@item @kbd{C-w +}`, since the test reads the first word of an item otherwise
  (so `@item SPC ;` of the manual of today names `SPC` alone). Recommended: leave: the braces build
  to the same text as the item without them. State: open; built so.
- **Q-8** The 27 keys (by state; 26 distinct) that the first reading of the test named by an item
  of another section or chapter (the operators `c`, `d`, `r`, `y`, seventeen keys of the visual
  state, `q` of the command state): in this piece, with an item in the section of their state, or
  left to a piece of their own? (a) in this piece: C-1 asks an item in the section of the state,
  and the test cannot protect an item it does not ask for; (b) a piece of their own. Recommended:
  (a). State: open; built on (a) after the verdict of round 1 (found 2026-12-19 at 05:25).

## Out of this piece

- The keys bound in one major mode only (81 in the normal state, 6 in the insert state, in twelve
  modes) are not items of the manual: they go with the piece of the major modes, where each mode
  tells its own keys (#470).
- The major modes `backtrace`, `grep`, `help-source`, `helpgrep`, `stagehand-commit`,
  `stagehand-diff`, `stagehand-log`, `stagehand-show`, `stagehand-stash` and `stagehand-status` are
  not named in the manual (#470, piece 3).
- `man` and `tlisp-repl-mode` are named as words by the items of this piece that say in which mode
  a key runs another command; their sections are still the work of piece 3 (#470).
- The minor modes `abbrev`, `auto-fill`, `edge-marks`, `electric-indent`, `electric-pair`, `fikra`,
  `flymake`, `font-lock`, `highlight-changes`, `indent-tabs`, `line-numbers`, `overwrite`,
  `relative-line-numbers`, `show-paren`, `snippet`, `subword`, `truncate-lines`, `visual-line`,
  `wiki-link-complete` and `wiki-link-display` are not named (#470, piece 4).
- For the lead, seen while the lines of the piece were read against the code (2026-12-19). The
  lines of the piece say what the code does; nothing of the code is changed here:
  - The item `q` of the table "Other" of the normal state says "Quit the editor (single-file mode,
    no daemon)"; `src/tlisp/core/commands/macros.tlisp` binds `q` in the normal state to
    `macro-handle-q` (a recording is begun or ended), as the section "Macro Recording and
    Playback" of the same manual says. The item `q` of the normal state is not a key without an
    item and is not changed by this piece.
  - The jump list has no writer: nothing under `src` calls `vim-jump-record`, so `C-i` and `C-o`
    always say that there is no position.
  - `yank-pop` (`M-y`) is never ended: nothing under `src` calls `yank-pop-reset`, so `M-y` typed
    long after a paste still replaces the text at the place of that paste.
  - `C-h k` (`describe-key-at-point`) sets a flag that nothing reads: the key pressed acts in the
    buffer and no page opens (its docstring says so).
  - The sentence "The history of the undo is one a buffer" of the item `u` reads wrong.
  - Seen in round 2 (2026-12-19): `C-a` and `C-x` record their change under the same name, `C-a`, and `.` cannot
    repeat either (`src/tlisp/core/commands/repeat.tlisp` has no branch for it); `X` and `^` leave a count active for
    the key that follows, as eight other keys do; the item `@item SPC ;` of the manual builds as the key `SPC` alone,
    and the four items of the table "Count Prefix" are read by the test as the keys `3j`, `5dd`, `2yy` and `10G`
    (the fifth row of the test names these twelve items of `main` and refuses any other).
- The state `mx` has one key bound in every buffer that the manual does not spell: `C-g`. The
  issue names four states and not `mx`. For the lead. No issue.

## Where the rest is

- The record of the run: `RECORD-470-keys-every-buffer.md`.
- The order of the tab: `MANUALS-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/470/` (not committed).
