# SPEC-713 — the popup of which-key after a prefix of the major mode (#713)

Status: in grading, branch `issue-713`

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-713-which-key-major-prefix.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

After a prefix that belongs to the MAJOR mode of the buffer (`,` in a Markdown buffer, and any
such prefix of a mode a user writes) the popup of which-key lists the keys that follow
it, as it does after `SPC`, `g` and `z`. The popup opens after the same delay, names for each key
what a press of the sequence reaches, and closes as every popup closes.

The rows of the popup are asked of the ONE function of the lookup (`key-binding-resolve`,
`keymaps.tlisp`): the page of the mode, the dispatch and the popup cannot disagree about what a
key reaches. TypeScript decides nothing new: the handler schedules the popup for a prefix of the
major mode as it does for a prefix of the keymap chain, with the rows a new function of T-Lisp
answers (`major-mode-prefix-bindings`, `keymaps.tlisp`).

The comma of a plain text buffer (`vim-repeat-find-reverse`) runs at once, as today. How a key
runs that is both a command and the start of longer sequences (`, m`, `, m s`) is NOT changed.

## Decisions of the user

- 2026-12-21, about 00:55: "put 713 in the queue" (pane; the order of the tab quotes it).
- 2026-12-21, at about 00:45: "it seems that ',' doesn't launch which key. Is that behavior correct?"
  (pane; quoted by the issue).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | Through the real client (the daemon of the test's own process on a private socket, the terminal client in a pseudo-terminal, a private HOME made before the editor): `,` pressed in a Markdown buffer opens the popup; its header is `,` and its rows name `b`, `i`, `s`, `x` (each with the command the mode binds) and `k` as a prefix | `test/unit/which-key-major-prefix-713.test.ts`, the row of the real client after `,` |
| C-2 | The popup after `,` lists EVERY key the mode binds after the comma: the set of its rows is the set read from the source of the mode (`markdown-mode.tlisp`), no more and no fewer | the same file, the rows of the editor of the process (the set from the source) |
| C-3 | The second level: after `,` then `k` the popup lists `s` and `c` (`, k s`, `, k c`); the header is `, k` | the same file: the real client after `,` `k`, and the row of the editor of the process |
| C-4 | The other levels of the comma (`, c`, `, p`, `, d`) open the popup with the key the mode binds under each (`s`), and no other | the rows of the editor of the process |
| C-5 | A key that is both a command and the start of longer sequences (`, x`, `, t`, `, m`, `, N` in Markdown) is ONE row, and the row names the command a press runs; the longer sequences are no row. Nothing changes in how the key runs | the rows of the editor of the process (`, x` pressed marks the word as code) |
| C-6 | The rule of #445 stands: a level INNER to the major mode that binds a sequence under the same comma (the keymap of a buffer binds `, b`) takes the comma. The comma is not a prefix of the mode then, no key of the mode is a row, and the key runs the command of that level | the row of the editor of the process (the one function answers `buffer` for the comma) |
| C-7 | A mode a user writes (a call of `key-bind` with a major mode) gets the same popup; a row of ANOTHER major mode under the same prefix is not listed | the row of the editor of the process |
| C-8 | A buffer whose mode binds no such prefix (a plain text buffer): `,` still runs `vim-repeat-find-reverse` at once and no popup opens | the real client in a plain text buffer; the row "regression: , outside markdown" of `test/unit/markdown-comma-leader.test.ts` |
| C-9 | The popup after a prefix of the major mode closes as the others close: by the next key of a command (`,` `b` applies the bold and leaves no popup), by Escape; an unbound key after the comma (`,` `q`) says `Unbound key: , q` and closes it | the real client (`, `b`), the rows of the editor of the process |
| C-10 | `major-mode-prefix-bindings` changes nothing: asked with no press, it moves no cursor, changes no text, sets no prefix and opens no popup; its rows are the rows of the popup | the row of the editor of the process |
| C-11 | The manual says that a prefix of the major mode opens the popup too, with its keys (the section "Which-Key Popup") | the row of the manual in `test/unit/which-key-major-prefix-713.test.ts`, which reads `docs/tmax/tmax.texinfo` and the `.info` built from it |
| C-12 | The rows of the change are SEEN red on the source of main `ed05e8a4`, by name: the row of the real client by its wait for the popup; the rows green there are the three that pin what the change keeps `(record)` | the record, "Measured before round 1" |
| C-13 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main; the four typechecks `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The places of the handler of the normal mode that SET a prefix after the lookup | ONE (`src/editor/handlers/normal-handler.ts`, `act?.kind === "prefix"`): before the change the branch `major` returned early; now the two levels (the major mode, the chain) share it and differ in the rows only | `rg -n 'SetWhichKeyPrefix' src/editor/handlers` gives 7 rows: in the normal handler the one that sets the prefix of a lookup, the one that sets it after a command (`schedulePrefixPopup`), and two that clear it; three in `insert-handler.ts` (the insert state sets a prefix and schedules no popup) |
| The major modes that bind their own keys by a call of `key-bind` with a major mode | 13: `adw`, `go`, `help`, `help-source`, `helpgrep`, `info`, `lisp`, `man`, `markdown`, `python`, `terminal-view-mode`, `tlisp-repl-mode`, `typescript`; 106 rows | `rg -n 'key-bind [^\n]*"normal" "[a-z][a-z0-9-]*"\)' src/tlisp` (the script of the record, M-1) |
| The rows of those modes with more than one key | 61: 57 of `markdown`, and `g =` in each of `go`, `lisp`, `python`, `typescript` | the same search |
| The beginnings of those rows that come from a MAJOR mode (the keymap of the state has no prefix there and no level inner to it knows the key) | 5, all of Markdown: `,`, `, c`, `, d`, `, k`, `, p`. The other beginnings are prefixes of the STATE (`g`, `z`, `[`, `]` are bound in `bindings/normal.tlisp`): `g` in the four programming modes and `g`, `z`, `[`, `]` in Markdown take the other branch | `key-binding-resolve` asked for each beginning of the 61 rows: M-2 in the record (`GRADE/713/measure-prefixes.test.ts`) |
| The beginnings of the rows that are a command of the mode AND the start of longer sequences, as the lookup answers them | 4: `, x`, `, t`, `, m`, `, N` answer `major … command` | the same measure |
| The keys that are both a command and the start of longer sequences, in the tree | 4, all of Markdown: `, x`, `, t`, `, m`, `, N` | the script of M-1 |
| The modes a user writes | not counted (a user's file of init) | — |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece goes on at once on the recommended option.

- **Q-1 (asks)** A key that is both a command and the start of longer sequences (`, m` is bound
  to `markdown-frontmatter-show`, and `, m s` to `markdown-move-subtree-up`): what does its row
  in the popup say? (a) the command a press runs (`m : markdown-frontmatter-show`): the longer
  sequences stay out of the popup, since no press reaches them; (b) the row says that the key goes
  on too (a second row for each longer sequence), which names sequences no press reaches.
  Recommended: (a). Built on (a) (C-5). How such a key RUNS is not changed either way.
  State: open.
- **Q-2** The header of the popup for a prefix of the major mode is the prefix itself (`,`, `, k`), as it is for a prefix with no label of its own today (`prefixLabel`). A label of the
  mode (`, — markdown`) was not asked for. Recommended: leave. State: open.

## Out of this piece

- A prefix of a level INNER to the major mode (the keymap of the buffer, a minor mode): the popup opens with NO row. Measured 2026-12-21 at 04:35 (`GRADE/713/probe-inner.test.ts`): with a keymap of the buffer that binds `, b`, `,` answers `buffer … prefix`, `whichKeyActive` is true and the rows are `[]`, in a Markdown buffer and in a text buffer. `tLispPrefixBindings` (`src/editor/handlers/normal-handler.ts`) asks `keymap-prefix-bindings` of the keymap of the state alone; the key runs (`b` ran its command). The row of C-6 pins the boundary.
- A prefix of the STATE under which the major mode adds keys: in Markdown `g` (`g h`, `g O`, `g x`,
  `g b`, `g r`), `z` (`z c`, `z o`, `z M`, `z R`, `z 1` to `z 6`), `]` (`] h`, `] H`, `] t`, `] f`, `] l`)
  and `[` (`[ h`, `[ H`, `[ t`, `[ f`, `[ l`): 25 rows; and `g =` in `lisp`, `go`, `python` and
  `typescript`. After them the popup lists the rows of the state alone and no row of the mode
  (`src/editor/handlers/normal-handler.ts`, the branch of the chain; `tLispPrefixBindings` asks
  `keymap-prefix-bindings` of the keymap of the state only). The keys run: `]` `h` jumps to the
  next heading. A key of the mode under such a prefix still runs (the binding the mode declares
  itself is asked before the keymap of the state: `major … command`); the popup does not name it.
- Ten sequences of three keys of Markdown (under `, x`, `, t`, `, m`, `, N`: `, x e`, `, x h`, `, x t`,
  `, x l`, `, t f`, `, t i`, `, m s`, `, m S`, `, N d`, `, N m`) are reached by no press: the command
  of the two keys runs on the second key. Filed with #470 piece 4 (the ten keys of three that are
  unreachable); the issue says to read it here, and C-5 keeps how the key runs.
- A prefix of the major mode clears the status line at the press (`SetStatusMessage ""`), whatever
  the message says; a prefix of the chain keeps the message until the popup writes its line
  (`src/editor/handlers/normal-handler.ts`, the branch `major`). Kept as it was.
- In the INSERT state no prefix opens the popup: `src/editor/handlers/insert-handler.ts` (lines 42
  to 44 and 185 to 187) sets the prefix of a chord and returns, and never schedules which-key.

## Where the rest is

- The record of the run: `RECORD-713-which-key-major-prefix.md`.
- The order of the tab: `WHICH713-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/713/` (not committed).
