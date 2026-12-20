# SPEC-470 — The modes of the buffers of the tools have their section in the manual of the editor (#470, piece 3)

Status: landed on 2026-12-21 on `main`, grade 8 at round 3 (the rounds gave 6, 7, 8; landed at 8 by word 23 of
`MANUALS-ORDER.md`, "Land at 8"); branch `docs-470-p3`; the Evidence in the record

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-470-modes-of-the-tools.md` beside this file. This file changes only when the
goal, a criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`. The piece that came before is
`SPEC-470-keys-after-a-leader.md` (piece 2, landed on 2026-12-20).

## Goal

The chapter "Major Modes" of `docs/tmax/tmax.texinfo` has a section, "The Modes of the Buffers of
the Tools", that tells the buffers a command makes (they open on no file) and the keys that belong
to them; the chapter "Dired" names the command of each of its keys. Nine major modes are covered:
`grep`, `backtrace`, the six of Stagehand (`stagehand-status`, `stagehand-commit`,
`stagehand-diff`, `stagehand-log`, `stagehand-show`, `stagehand-stash`) and `dired`. Each mode has
ONE section in the manual, and each of its 75 keys is an item of a table there with the command it
runs and what a press does on this head, as it was measured in a fresh editor before the text was
written. `MODES_NOT_LANDED` of `test/unit/manual-keys-470.test.ts` is empty and every key of the
piece is green in `test/unit/manual-mode-keys-470.test.ts`. `tmax.info` is the build of its source
and is committed with it.

## Decisions of the user

- 2026-12-15: "Lighter loop for docs" (a dialog of the lead; word 13 of `MANUALS-ORDER.md`): a documentation piece has at most three rounds, the coach after round 2 only, the mutation run once at the end.
- 2026-12-17: "Land at 8" (a dialog of the lead; word 23 of `MANUALS-ORDER.md`): a documentation row at 8 after its three rounds lands at 8 with a note; a row below 8 asks.
- 2026-12-17: "Recommended options at once" (a dialog of the lead; word 26 of `MANUALS-ORDER.md`): a question no longer stops a row; the text is built on the recommended options.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | Each of the nine modes has ONE section in the manual: the deepest span of a heading that holds its statement, the words `major mode` followed by `@code{MODE}`; the eight that were not named are named (`MODES_NOT_LANDED` of the other test is empty) | `test/unit/manual-mode-keys-470.test.ts`, rows 1 and 2; `test/unit/manual-keys-470.test.ts`, row 3 |
| C-2 | Each of the 75 keys of the nine modes is an item of a table in the section of its mode (a line `@itemx` continues the item before it), and the item names, in `@code{…}`, the command its key runs | the same test, row 3 |
| C-3 | Each item says what a press of its key does on this head: the effect, the refusals and the notes of the status line a reader meets, in no sentence wider than the code or the measure; the opening of each buffer says what fills it and how it is reached | one independent read of the items against `src/tlisp/core` and the measures of the record |
| C-4 | Before round 1, every key of the piece was measured against a press in a fresh editor, or was read in its code with the reason it was not pressed; a measure that admitted two readings was made again with a case that tells them apart `(record)` | the table of the measures in the record |
| C-5 | No item of the section of a mode names a key that is not a key of that mode; every keymap initialised under `src` is classed exactly once (a keymap of the section of a mode, of a state of the editor, or of a buffer of no major mode) | the same test, rows 4 and 5 |
| C-6 | The test is red before the text and fails again when an item is removed, when the key of an item is spelled otherwise (by its letters, or by its case alone), when an item names no command, when a second item of a key names another command, when a section loses its statement (also when it is left as a comment of texinfo), and when a keymap is classed nowhere `(record)` | the mutation run of the record, judged once at the end |
| C-7 | `tmax.info` is the build of `tmax.texinfo` by the recipe of `docs/tmax/Makefile`, committed in the same commit as its source `(record)` | the comparison of the record, judged once at the end |
| C-8 | The other files of `test/` that read a manual pass, each alone — save a reader, in a file this piece does not change, that fails the same rows alone on `main` and on the head alike: it is named in the record `(record)` | the files that read a manual, each alone, in the record |
| C-9 | The four typechecks pass `(record)` | `typecheck:src`, `typecheck:test`, `typecheck:tmax-use`, `typecheck:bench` in the record |
| C-10 | The landing holds the checks the lead names for it: the full unit suite and the sweep, or the lighter set of a word of the lead; its evidence is read once `(record)` | the Evidence of the record |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

Every member is found by a search of the code on `main` `e2c46eb1`. The numbers are written by
`GRADE/470-p3/make-record.ts` (not committed) from its own searches, the same as those of the two
tests, and copied here.

| Class | Count | Where the list comes from |
|---|---|---|
| The calls of `key-bind` under `src/tlisp/core`, on lines that are not comments | 371, on 369 lines (two lines of `bindings/normal.tlisp`, 184 and 209, hold two calls) | `GRADE/470-p3/make-record.ts` |
| The calls that name a major mode | 107, in 12 modes (`adw`, `go`, `help`, `help-source`, `helpgrep`, `info`, `lisp`, `man`, `markdown`, `python`, `tlisp-repl-mode`, `typescript`) | the same; `GRADE/470-p3/census-bindings.md` |
| The major modes registered under `src` | 38: 22 of languages (the table "Built-in Major Modes"), 16 of buffers that open on no file | the same |
| The keymaps initialised under `src` | 22: 4 of the states of the editor, 10 of the nine modes of this piece, 8 of buffers of no major mode | the same; `GRADE/470-p3/census-keymaps.md` |
| The major modes with a key of their own | 21: the nine of this piece, the twelve of the calls that name a mode | the same |
| The keys of this piece, by mode | 75: `dired` 14 and its plan buffer 4, `grep` 5, `backtrace` 5, `stagehand-status` 17, `stagehand-commit` 3, `stagehand-diff` 7, `stagehand-log` 8, `stagehand-show` 3, `stagehand-stash` 9 | `GRADE/470-p3/census-tools.md`; the table of the measures of the record |
| The keys of the buffers of no major mode | 46 lines of `keymap-set-key`: 38 attached to one of the eight keymaps (`capture` 3, `fikra-capture` 4, `fikra-chat` 8, `fikra-diff` 5, `fikra-plan` 2, `fikra-threads` 10, `fikra-worktree-review` 3, `src-edit` 3) and 8 that extend a keymap made in another function (five of the approvals of fikra, three of the plan) | `GRADE/470-p3/census-keymaps.md`; the reading of the test |
| The keys of the twelve modes bound by a call of `key-bind` | 107 | `GRADE/470-p3/census-bindings.md` |

The buffers of the nine modes: `*grep*`, `*Backtrace:<owner>*`, `*Stagehand*`, `*Commit-Message*`,
`*Stagehand-Diff*`, `*Stagehand-Log*`, `*Stagehand-Show*`, `*Stagehand-Stash*`, `*Dired*` and the
plan buffer `*Dired-Delete-Plan*` (in no major mode of its own: `fundamental`, measured).

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. By word 26 of the lead the piece is built on the recommended options and goes on; the lead
brings the questions to the user.

- **Q-1 (asks)** The rest of #470 after piece 2 was 182 keys of major modes and 20 minor modes, too
  much for one reading. (a) THREE pieces by meaning: piece 3 is this one (the nine modes whose keys
  live in the keymap of their buffer: Dired, the results of a search, an error report, Stagehand —
  75 keys); piece 4 the twelve modes bound by a call of `key-bind` with the name of the mode (the
  help pages, the Info reader, the man page, the REPL, markdown, the `g =` of four languages, the
  ADW view — 107 keys); piece 5 the twenty minor modes. (b) ONE piece for the twenty-one modes.
  Recommended: (a) — the second piece is of one kind of binding, and markdown alone has 58 keys.
  State: open; built on (a). The branches are `docs-470-p3`, `docs-470-p4`, `docs-470-p5`.
- **Q-2 (asks)** The name of a command in an item: (a) its short name (`stagehand-status-next`),
  with one sentence in the introduction of the section that says the code writes the name of the
  module before it; (b) the name as the code spells it in the binding
  (`stagehand/status/stagehand-status-next`). Recommended: (a) — a reader reads the short name; the
  test accepts both. State: open; built on (a).
- **Q-3 (asks)** Where the sections stand: (a) one section of the chapter "Major Modes", "The
  Modes of the Buffers of the Tools", with a subsection by tool and a subsubsection by buffer of
  Stagehand; Dired keeps its chapter, where each item now names its command; (b) a chapter by tool.
  Recommended: (a) — what each tool IS is the work of #471; this piece tells its buffers and its
  keys. State: open; built on (a).
- **Q-4** The plan buffer of Dired (`*Dired-Delete-Plan*`) is in no major mode of its own
  (`fundamental`, measured). Its four keys are told in the chapter "Dired", and the test classes its
  keymap with the section of `dired`. Recommended: leave. State: open; built so.
- **Q-5** What Stagehand is, and how a search, a diff or a stash is used, is told in #471. This
  piece says what fills each buffer, how it is reached, and what its keys do. Recommended: leave.
  State: open; built so.
- **Q-6** The eight keymaps of the buffers of no major mode (fikra, capture, the source block of
  markdown; 46 keys) are named in the test under `KEYMAPS_OF_NO_MAJOR_MODE`, so that a new keymap of
  `src` cannot appear unclassed; their keys are told with their features (#471). Recommended:
  leave. State: open; built so.
- **Q-7** A key of a buffer that is at fault on this head (under "Out of this piece"): the item says
  what the key does on this head, where the measure says it, and the fault is told to the lead.
  Recommended: leave. State: open; built so.

## Out of this piece

For the lead, seen while the keys of the piece were measured in a fresh editor (2026-12-20; the logs are named in the table of the measures of the record, `GRADE/470-p3/probe-*.log`). The items of the piece say what each key does on this head; nothing of the code is changed here.

- `D` on the HEADER Unstaged of the status buffer of Stagehand asks `Discard worktree changes to ? (y/n)` with no file, and `y` then says `Stagehand: no discard pending`: a header is not refused as `s` refuses it (`src/tlisp/core/stagehand/stage.tlisp`, `stagehand-discard-file`; cases B3, B3b).
- `u` on the header Staged hands git the path `:(literal)` with no name (`stagehand-unstage-argv` of a header row): the status line says `Stagehand: done` and, measured with one file in the index, the file left the index — the effect of `U` (case B2b).
- After `C-c C-c` in the buffer of the commit message the commit is made but no note says so: the status line keeps `commit (new): C-c C-c commits, C-c C-k aborts`; the editor stands in the buffer it picks after a kill (in the fixture: the buffer that was current before the status buffer), and the status buffer is not read again (case C1).
- `c` (cherry-pick) in the log on a commit that the commit checked out already contains fails with exit 1 (`The previous cherry-pick is now empty…`): every row of a log run from the branch that is checked out is such a commit. The key succeeds after `b` on an older commit (case D14). After a cherry-pick that succeeds the log is not read again: its rows keep `(HEAD -> main)` until `g`.
- In the popup of the stashes `n` goes to the empty line after the last row, where `a`, `p` and `D` say `Stagehand: no stash selected`; after `a`, `p` or `D` was carried out the cursor stands on the first line (cases E1, E5, E6, O5).
- In the popup of the stashes `k` is the second key of `z k`, not the motion up: it says `Stagehand: z first (the creation prefix)` and moves nothing; the first line of the popup is reached by no key of it when the cursor is below (case N9).
- `R` in the status buffer does what `C` does on this head (both commit with `--amend`): its docstring says "the rows of the log own the general case, a commit that is not HEAD", and the log binds `r` to a revert: no key rewords a commit that is not the last (cases C4, C5).
- In the compose buffer a `C-c` that waits, then `C-g`, is read as the chord `C-c C-g` (`Unbound key: C-c C-g`): the abort by `C-g` alone works only when no `C-c` is pending (case C3, the first run of the probe).
- No key bound in the core calls `grep-search` on this head, and `M-x grep-search` alone ends in `lambda expects 1-2 arguments, got 0`: the buffer of the results of a search opens only when the function is called with its arguments (case N8; for #471).
- The reader of `test/unit/manual-keys-470.test.ts` (pieces 1 and 2) reads the FIRST call of `key-bind` of a line alone: two lines of `src/tlisp/core/bindings/normal.tlisp` hold two calls (184: `^` and `-`; 209: `X` and `D`), so `-` and `D` are not fenced by that test (both are items of the manual today).
- In an error report of one line, pressing `n` (a key of the state normal) reported an error and the first line of the report said it was seen one more time (case L3): not read further.
- The comment of `stagehand-log-nav` (`src/tlisp/core/stagehand/log.tlisp`) says a cursor on a row of the graph "uses the position of the commit BEFORE it, matching the row's visual grouping": measured, the row is taken for the commit ABOVE it in the buffer (cases O1, P1) — the same thing read from the other end, and nothing to change; the item says what was measured.
## Where the rest is

- The record of the run: `RECORD-470-modes-of-the-tools.md`.
- The order of the tab: `MANUALS-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, the probes): `GRADE/470-p3/` (not committed).
