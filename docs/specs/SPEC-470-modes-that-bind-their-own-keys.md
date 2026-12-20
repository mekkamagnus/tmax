# SPEC-470 — The modes that bind their own keys have their section in the manual of the editor (#470, piece 4)

Status: landed on 2026-12-21 on main, grade 8 at round 3 (7, 8, 8 by codex; landed at 8 by word 23 of `MANUALS-ORDER.md`, "Land at 8": the findings of the last round are fixed with no new round). Two heads: the whole chain on `1be8a9d3` (from `main` `2c65b6c5`, rebased over `ed05e8a4`), then `main` moved by #691 and the LIGHTER SET ran on the head rebased over `07ca1374`, after the keys that read a heading were measured again with no new round; the checks of the landing and the Evidence in the record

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
| The major modes with a key of their own | 22: the nine of piece 3 and the thirteen of this piece | `GRADE/470-p4/census-numbers-2.txt` (the first count of the census, `census-numbers.txt`, gave 21: it read the keymap `grep-results`, which is the keymap of the buffer of the search, nowhere; corrected after round 1) |
| The keys of this piece, by mode | 112: `adw` 5, `go` 1, `help` 10, `help-source` 2, `helpgrep` 1, `info` 12, `lisp` 1, `man` 6, `markdown` 58, `python` 1, `terminal-view-mode` 5, `tlisp-repl-mode` 9 (6 in the insert state, 3 in the normal state), `typescript` 1 | `GRADE/470-p4/census-bindings.md` |
| The keys of this piece that are bound in every buffer in the same state too | 40: `adw` 3 (Enter, `r`, `q`), `help` 7, `help-source` 1, `helpgrep` 1, `info` 11, `man` 5, `markdown` 4 (`g h`, `g O`, `g x`, `g b`), `terminal-view-mode` 5, `tlisp-repl-mode` 3 (`A`, `o`, `q`) | the same |
| The other forms that bind a key under `src` | `keymap-init` and `keymap-set-key` (22 keymaps, all classed by the test); no call of `key-bind` under `src` outside `src/tlisp/core` names a major mode (`src/tlisp/core-bindings.tlisp` binds keys of the states) | `rg -n 'key-bind\|keymap-set-key' src`, read 2026-12-21 |

The buffers of the thirteen modes, their names read in the code and seen in the measures: `*Help*` (the page of help in `help`; the same buffer holds the results of helpgrep in `helpgrep`), `*Source: <path>*` or `*Source: evaluated live*` (`help-source`), `*Info*`, `*Man*`, `*tlisp-repl*`, the buffer of a file `.md`, `.markdown` or `.mdx`, `*terminal*`, `*ADW*`, `*ADW <workspace>/<run>*` and `*ADW file*` (all in `adw`), and the buffer of a file of Go, of Lisp, of Python or of TypeScript (for `g =`).

The keys the measures could not press, read in the code with the reason: `g x` on a link to an address of the web (it would open the browser of the user: `browse-url`), the choices of the prompt of `g x` on a wiki link whose file is not there other than its first (the first choice was pressed in round 2, K12j: it creates the note; the others were read in the code), `g b` in a buffer with no file (the message of the code), the export of `, x h`, `, x t`, `, x l` (the keys are not reached on this head), and the count typed before `k` in the view of a terminal (the rows of #681 press `k` alone). The commands of `, t f` and `, t i`, not reached by their keys, were each called once by itself for the measure (K10q). Each is said in its item with "read in the code" where the manual says so, or with the fault that keeps it from being pressed.

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. By word 26 of the lead the piece is built on the recommended options and goes on; the lead
brings the questions to the user.

- **Q-1 (asks)** Where the sections stand. (a) Each mode is told where its feature is already told or beside the modes of its kind: the view of a terminal keeps its section of the chapter "Editing Modes"; the ADW view keeps its chapter (its two tables of keys name their commands, and its introduction says the mode of its buffers); markdown has a chapter "Markdown" after "Dired"; the pages of help, the reader of Info and the page of a man page have one section of the chapter "Major Modes", "The Modes of the Pages of Help", with a subsection by page; the buffer of the REPL has a section of its own in the chapter "Major Modes" (it binds its keys by a call that names the mode, not by a keymap of its buffer: it is not told with the buffers of the tools); the key `g =` of the four language modes has a subheading of "Built-in Major Modes". (b) Every section in the chapter "Major Modes". Recommended: (a) — the reader of a key of markdown finds it where markdown is told; the chapter "Major Modes" keeps to the modes of buffers that open on no file and the key of the language modes. State: open; built on (a).
- **Q-2 (asks)** The reader of the section of a mode. The statement of five of the modes already stands in items of the chapter "Key Bindings" (pieces 1 and 2: "In a buffer of the major mode @code{markdown} the key is bound again"). (a) A statement in an item of a table is the note of a key of a state and is not read as the statement of a mode; the items of a section are read in the tables of keys alone (introduced by `@table @kbd` or `@table @key`), so that a table of another kind in a section (the parts of a run in the ADW view) tells no key. (b) A heading that names each mode. Recommended: (a) — no text of pieces 1 to 3 changes, and the note of a key stays where its key is told. State: open; built on (a).
- **Q-3 (asks)** How the state of a key is said. Six keys of the REPL are bound in the insert state. (a) They stand in a table of their own, and the text before the table says `@code{insert} state`; the test refuses a table of a state that is not `normal` whose text does not say it, and an item of a key of one state in the table of the other. (b) A heading by state. Recommended: (a) — one table by state is enough for one mode. State: open; built on (a).
- **Q-4** Forty keys of this piece are bound in every buffer in the same state too, and the chapter "Key Bindings" tells them with a note on the buffer of the mode (pieces 1 and 2). The item of the section of the mode tells what the key does in that buffer; the item of the chapter stays as it was landed, with no cross-reference added. Recommended: leave as built. State: open; built so.
- **Q-5** What markdown, the help pages, Info or the ADW view ARE is told where it is told today and in #471; this piece tells what fills each buffer, how it is reached, and what its keys do. The commands of markdown that no key runs are not told here. Recommended: leave. State: open; built so.
- **Q-6** A key of a buffer that is at fault on this head (under "Out of this piece"): the item says what the key does on this head, where the measure says it, and the fault is told to the lead. Recommended: leave. State: open; built so.
- **Q-7 (asks)** The reader of the messages of the test (row 6, written by piece 3). The sections of this piece quote messages that a call formats, as `Heading at line %d`. (a) A directive `%s` or `%d` of a literal is a value the call computes (a GAP between two parts of the manual), as a second literal is; the reader knows these two directives alone, and its limit is named in its comment. (b) Such messages are paraphrased in the manual and not quoted. Recommended: (a) — a quoted message is checked against the code; a paraphrase is not. State: open; built on (a).

## Out of this piece

For the lead, seen while the keys of the piece were measured in a fresh editor (2026-12-21; the logs are named in the table of the measures of the record, `GRADE/470-p4/probe-*.log`). The items of the piece say what each key does on this head; nothing of the code is changed here. Most of what follows is in the keys of markdown: a reader who uses them on this head loses text.
Read again on the head rebased on `main` `07ca1374` (#691), 2026-12-21 at 06:10: the points stand; the numbers of the lines of the code are those of `main` `2c65b6c5`, and two points say what #691 changed (the record, "The second rebase under the landing").

- Ten keys of three are not reached in a buffer of markdown: `, t f`, `, t i`, `, m s`, `, m S`, `, x e`, `, x h`, `, x t`, `, x l`, `, N d`, `, N m` (`src/tlisp/core/modes/markdown-mode.tlisp`, lines 76, 77, 82, 94, 95, 98 to 101, 108, 113, 114). The key of two that begins each (`, t`, `, x`, `, m`, `, N`) is bound, and it runs as soon as its second key is pressed: `, x h` puts a backquote around the word under the cursor and moves the cursor left; `, t i` aligns the table and enters the insert state; `, m s` writes the frontmatter on the status line, then `s` changes the character under the cursor and enters the insert state; `, N d` creates a blank note and waits for a motion (K7k to K7p, K10b, K10c).
- `, h` and `, H` join the heading to the line under it (`markdown-promote-heading`, `markdown-demote-heading`: `commands/markdown/formatting.tlisp`, lines 128 and 143): the line is deleted with its break and the new heading is written without one (`## Two` over a line of text gives `# Two` followed by that text on the same line) (K3f, K3g).
- `, l` joins the new marker to the text of the line under the item (`markdown-insert-list-item`, line 166: `- item one` over `- item two` gives `- - item two`), and fails on an item numbered with a bracket (`1) one`: `length requires string or list argument`) (K8i, K9d).
- `, e` writes the comment of results in the place of the closing fence of the block (`markdown-execute-block`, `commands/markdown/execution.tlisp`, line 39: the comment and the three backquotes end on one line); what the keys find then depends on the fences that follow: with another block under, a second `, e` takes lines of that block for code and `, k c` says `No results to clear`; with no fence under, both say `Not in a code block` (K7a to K7j, K8a, K10o). `, E` counts the blocks it tries to execute, a block whose language is not read is left alone (K10m).
- `, X` wraps the line under the cursor AND the line under it (`markdown-toggle-code-block`, `formatting.tlisp`, line 89): the closing fence is written two lines under the cursor; when the buffer has no line there (no line under the cursor's, or one empty line alone) the closing fence is not written and the status line holds `Failed to insert text: Line N is out of bounds`; on the line that closes a block it takes that fence off with the NEXT one ahead, the opening fence of the block that follows (with none ahead, with the nearest one above); on a line inside a block it nests a second block (K8e to K8h, K10g to K10i, K11a to K11g, K12g).
- `, k s` took the section after the subtree away too in a buffer of three sections, and on the first heading of another buffer said `Failed to delete range: Delete position 77 is out of bounds (0-76)`; after `, k s` and `, c s`, `p` pastes nothing (`markdown-kill-subtree`, `markdown-copy-subtree`, `formatting.tlisp`, lines 369 and 386) (K5a, K5b, K8j, K8k).
- `markdown-move-subtree-up` and `-down` (`formatting.tlisp`, lines 414 and 449) were never run by their keys: `, m s` and `, m S` are not reached (the point above). What the first measures took for their effect was `, m` followed by `s` or `S` (K5d to K5f; K10b and K10c pressed once by editor). Called once by themselves (round 3), each said `Moved subtree up` or `Moved subtree down` and scrambled the lines of the two sections (`a1 textb1 text## B` on one line) (K14b, K14c).
- `[ f` lands on a wrong column on a line that holds two footnotes: from the line under `x [^a] and [^b]` the cursor goes to the column 5, the end of the first, where the second was due (`commands/markdown/navigation.tlisp`, lines 262 to 283) (K13a).
- `g b` puts the name of the file in a regular expression without escaping its characters (`knowledge.tlisp`, lines 766 to 790; read in the code).
- `markdown-wiki-link-at-point` accepts the cursor right after the closing brackets of a wiki link (`knowledge.tlisp`, lines 164 to 180): by the code; a reader may take it for a miss (K14a).
- `, p s` and `, d s` change more than the subtree: on `## A` of a buffer of three sections the promotion took one `#` off `## B` and `### B1` too; on the first heading of that buffer the demotion demoted every heading (`markdown-promote-subtree`, `markdown-demote-subtree`, lines 483 and 507) (K5g).
- `, f` asks for nothing: `read-string` answers an empty string at once, the status line says `Sparse tree: matching ` with no word, and the folds of the buffer are opened (every heading holds the empty word); the editor stays in the normal state (`markdown-mode.tlisp`, line 82) (K5h, K10e, K10f).
- `, T` writes links whose target lost the capital letters of the heading (`[One](#-ne)` for `# One`) (`markdown-generate-toc`, `commands/markdown/knowledge.tlisp`, line 44) (K4e). Since #691 a line that holds `#` alone is a heading with no name, and the table gives it the row `- [](#)`, a link to nothing (K15h).
- Since #691 (#691's scanner reads `#` alone as a heading of the first level), a fold made on such a line, by `z c` or by `g x`, hides no line: `fold-get-ranges` gives a range from the line to itself (`6 6`) (K17b, K17h).
- `(markdown-table-eval-formula)`, called once by itself on a table that holds the comment the other key writes (`@2$3=@2$1+@2$2`), said `Evaluated 1 formula(s)` and wrote `ERR` in the row of the marks of the table (`commands/markdown/tables.tlisp`, line 512) (K10q).
- The export of markdown changes a final `.md` alone: a file named `.markdown` or `.mdx`, two of the three extensions of the mode, would be exported onto its own name (`commands/markdown/export.tlisp`, lines 30, 61, 70, 87, 96, 150; read in the code).
- A fold of markdown ends before the next heading of ANY level: a section folds to the lines before its first subsection (`src/editor/api/fold-ops.ts`, lines 95 to 115) (K2a, K10a).
- In the reader of Info a cross-reference written `*note` in small letters, as the built manual writes them, is not followed: Enter says `No reference on this line` on the line that holds it (`info-parse-links`, a primitive of TypeScript: `src/editor/editor.ts`, lines 1545 to 1552, reads `*Note` with a capital N alone) (K10r, K10s).
- `, E` takes a block by the first letters of the name of its language: a block named `json` or `python3` is counted and not executed (measured: `Executed 2 blocks` and nothing executed) (`commands/markdown/execution.tlisp`, lines 105 to 124) (K12f).
- `g b` finds a wiki link by the name of the file without looking at its end: `[[notes-old]]` counts for `notes.md` (`commands/markdown/knowledge.tlisp`, lines 766 to 790) (K12k).
- `, e` and `, k c` on the closing line of a block, with another block under: the closing line is taken for an opening one of no language; `, e` says `Unsupported language: ` with no name and `, k c` says `No results to clear` (also between two blocks) (`commands/markdown/execution.tlisp`, lines 10 to 43) (K12c, K12d, K12e).
- `(markdown-table-eval-formula)` counts its tries, even those that fail, and its last message can cover the one of a try (`commands/markdown/tables.tlisp`, lines 512 to 561; read in the code).
- `, N` opens the path of the date before it inserts the text of the note: when a file of that name is there, its buffer receives the text (`knowledge.tlisp`, lines 852 to 878; read in the code).
- The prompt of a wiki link whose file is not there: its first choice creates the note under a name made from the target (`[[Nope]]` gives `nope.md`) and rewrites the link as a link to that file (`knowledge.tlisp`, lines 490 to 534) (K12j).
- `, b`, `, i`, `, s` and `, x` never take the marks off: a word that carries them gets a second pair (`**bold**` gives `****bold****`): the test of "already wrapped" compares the end of the word with the length of the line the wrong way (`(>= (+ word-end (length close)) llen)`, `markdown-toggle-delimiter`, `formatting.tlisp`, line 51) (K3a, K3b, K9e, K9f).
- `g =` is at fault in three of the four language modes (`reindent-buffer`, `commands/indent-ops.tlisp`, line 24): in Go the body of a `func` got eight spaces where four were expected, its closing brace eight in two of three samples and four in the third, and the empty last line of the buffer is indented; in Python a line already indented is changed or left by its rule (`    if a:` became eight spaces, `        return 1` kept eight, `return 2` four) and the empty last line is indented; in Lisp the body of a `defun` and of a `let` is left as it is, and the indent of the lines of a nested form is taken off. The command puts nothing in the history of the undo by itself (Q13 to Q24).
- `man-follow` opens the page of the FIRST `name(section)` of the line, wherever the cursor stands on the line (on `echo(1)` of `builtin(1), echo(1), …` the page of builtin opens), where its docstring says the token under the cursor (`commands/man.tlisp`, line 115). On the title line of a page of macOS the key opens another rendering of the page: the topic is read in capitals (`PRINTF(1)`, 127 lines against 239) (M2, M3, M3b).
- At the prompt of `d` in the reader of Info, Enter alone opens the first manual (tmax), where the docstring of the accept function says an empty answer opens nothing (`commands/describe.tlisp`, lines 2405 to 2410) (I6).
- The page of helpgrep is written in `*Help*`, the buffer of the pages of help, and is in the mode `helpgrep`, which binds Enter alone: there `q` begins the recording of a macro; a page of help opened after it and `l` show it again in the mode `help` (`helpgrep-run`, `describe.tlisp`, line 2043) (G2). For #471.
- Seen once and not read further: after `(buffer-kill "notes.txt")` evaluated from `*Help*` (a buffer that was not the current one), the current buffer was `test`, the first buffer of the fixture (H14b).
- Read in the code, not pressed: `g x` on a link to an address of the web calls `browse-url` (`commands/markdown/links.tlisp`, line 35).

## Where the rest is

- The record of the run: `RECORD-470-modes-that-bind-their-own-keys.md`.
- The order of the tab: `MANUALS-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, the probes): `GRADE/470-p4/` (not committed).
