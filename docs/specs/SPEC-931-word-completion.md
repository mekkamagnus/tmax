# SPEC-931 — outside Lisp, `C-/` completes with the words of the buffer (word completion) (#931)

Status: graded **9 at round 1** (glm-5.4[1m], 2026-12-26 at 22:03; eight findings, all MINOR, fixed after the
round); the branch `issue-931` (from main `1652d5ebd`) goes to main on 2026-12-27 — the head of the branch that
holds this line is the head that lands (the record, "The end")

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-931-word-completion.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

In a buffer that is not a buffer of T-Lisp — a file of Markdown, a note, a file of text — the popup of
the completion at the point offers the words that are already written in the buffer, as the list form of
the dynamic abbreviation of Emacs does (`C-M-/` there): the words that BEGIN with the one being typed,
the case ignored, and are longer than it, each once in the order of the buffer from its first line down,
shown as it is written the first time. A word is a run of letters, digits and `_`; the word before the
cursor is read with the same rule, so after `well-mea` the input is `mea`. A word that holds the input in
its middle is not offered; a word that is nowhere else in the buffer offers nothing. The other buffers of
the session are not read.

In a buffer of T-Lisp (the major modes `lisp`, `lisp-interaction` and `tlisp-repl-mode`: a file of
T-Lisp, `*scratch*` and the prompt of the REPL) nothing changes: the symbol before the cursor is read as
a name of T-Lisp and the popup offers the callables of the editor and the names of the session.

In T-Lisp, in `src/tlisp/core/completion/at-point.tlisp`: a second source of the contract,
`cap-source-words`, asked first; it answers nil in a buffer of T-Lisp and a table it matched itself in
every other buffer, empty when no word completes the input. The list of the buffers of T-Lisp is a list
of its own (`cap-lisp-modes`): the list of the modes of the trigger stays the user's
(`completion-at-point-modes-set`) and no longer decides which buffers are of T-Lisp. The keys of the
popup do not change. In TypeScript the piece adds one primitive of the interpreter, `string-match-unique`
(the text of each distinct match of a pattern, in one pass), because a walk of T-Lisp over the matches of
a long buffer is slow (the record, M-3).

## Decisions of the user

- 2026-12-26, about 17:14 (the word of the user, on #931; the body of the issue): **"it works but it
  shouldn't be trying to write lisp in a markdown file. By default it should do that autocomplete that
  Emacs does for words it sees in a buffer. Word completion or something"** — outside Lisp the popup
  offers the words of the buffer by default.
- 2026-12-26, about 17:24 (the word of the user, on #931; the comment of 17:25): **"That complete is
  abbrev right?"** — the model is the dynamic abbreviation of Emacs (`dabbrev`), not its abbrev.
- 2026-12-27 at 01:19 (a dialog of the lead; the block "THE USER DECIDED" of `WORD931-ORDER.md`), on the open
  points of this spec, each as built: **"Leave Enter as a newline (Recommended)"** — Q-1: with the popup open,
  `Tab` takes the word and `Enter` does not (the record, M-1, measured the same on main); **"One row
  (Recommended)"** — Q-2: two spellings of one word are one row, shown as written the first time; **"Every
  language (Recommended)"** — Q-3: a letter of every script is a character of a word outside the buffers of
  T-Lisp; **"Open on one letter (Recommended)"** — Q-5: with one character typed the popup opens, with the first
  ten words and the count. Q-4 and Q-6 were not asked: they stay proposals on their recommended option.
- 2026-12-22 (a decision quoted by the issue and by the module): the automatic popup after a pause arms
  in the buffers of T-Lisp alone; in prose the popup opens by `C-/` only.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | In a buffer that is not a buffer of T-Lisp, `C-/` on a word offers the words of the buffer that begin with it, the case ignored, and are longer than it: in a buffer of Markdown with `alpha beta alphabet` on one line, `alph` then `C-/` on the next line offers `alpha`, then `alphabet`; a word that is also a name of T-Lisp (`length`) is offered when it is written in the buffer, and a name that is not written there offers nothing; no row has an annotation | `test/unit/word-completion-931.test.ts` W-1, W-2 |
| C-2 | The order is that of the buffer from its first line down and each word is once; the case is ignored and the row shows the word as it is written the first time (`tma` offers `tMax` alone in a buffer that holds `tMax tmax TMAX`; `TM` finds it too); `Tab` puts the word as it is shown and one undo brings the input back | the same file, W-1, W-3 |
| C-3 | A word that holds the input in its middle is not offered (`et` offers no `beta`), a word equal to the input is not offered, and a word must begin at the start of a word (`alp` offers nothing in `xalphabet`); the status line says `Completion at point: nothing matches <the input>` | the same file, W-1 |
| C-4 | The input is read with the rule of prose outside the buffers of T-Lisp: after `well-mea` the prefix is `(5 "mea" 8)` and the popup offers `measured`; after `#todo` it is `todo`; letters of every script are characters of a word (`smö` offers `smörgås`), and so are digits and `_`; a hyphen, a point, a slash and the marks of Markdown end a word | the same file, W-4 |
| C-5 | With one character typed the popup shows the first ten words in the order of the buffer and the count of the others (`a` in a buffer of twelve words that begin with `a`: ten rows and `2 more`); a new word offers nothing and the popup closes on the next key; the words are read from the current buffer alone | the same file, W-5, W-6, W-7 |
| C-6 | In a buffer of each mode of T-Lisp (`lisp`, `lisp-interaction`, `tlisp-repl-mode`) the prefix is a name of T-Lisp, the source of the words answers nil and the table is the one of the callables; in a buffer of prose a new word answers an EMPTY table and the source of the callables is not asked; the callables are still offered in a buffer of T-Lisp after a buffer of prose was completed in the same session; the list of the modes of the trigger is the user's and decides where the trigger arms alone (markdown added to it: the trigger fires in markdown with the words of the buffer and no name of T-Lisp) | the same file, W-8; `test/unit/repl-completion-839.test.ts`, `test/unit/repl-completion-client-839.test.ts` (the rows of the REPL that were there) |
| C-7 | The contract of a source: a table that is a hashmap with the key `candidates` is a table its source matched, shown as it is in its order (the VALUE of the row is put by `Tab`); a hashmap whose candidates are not a list is skipped and the next source is asked; `completion-at-point-functions` answers `("cap-source-words" "cap-source-callables")`; a source of names set alone still answers in a buffer of prose | the same file, W-8, W-9 |
| C-8 | The primitive `string-match-unique pattern str [case-sensitive]`: the text of each distinct match in the order of the first; a false flag folds the case and two spellings are one, with the text of the first; `nil` and no flag keep the case; a pattern that does not parse is an error; the words of a buffer of 5,000 lines that begin with one character are read in less than 150 ms (the least of five) | the same file, W-10 |
| C-9 | Through the REAL client: in a file of Markdown `alph` typed, `C-/`, `C-n` and `Tab` put `alphabet` in the file, the rows having been `alpha` and `alphabet`; a new word opens no popup and the status line says so; in a file of text `buff` offers `buffer`, the word of the file, and no name of T-Lisp; in the same daemon a file of T-Lisp offers `buffer-line` after the file of Markdown was completed, and the file of Markdown offers its words again | `test/unit/word-completion-client-931.test.ts` |
| C-10 | The texts say it: the section "Completion at Point" of the manual says what a buffer of prose offers (the words that are already written in the buffer) and names `cap-source-words`; the entry of the command and of `completion-at-point-prefix` in the reference say the two rules; the example of `completion-at-point-functions` is the list of the two sources, as the code answers it; the reference has an entry for `string-match-unique`; the two `.info` are built from the two sources | the same file, W-11; `test/unit/completion-key-905.test.ts` C-5 (the sentences of the key); `test/unit/completion-at-point-807.test.ts` C-9 (the entry lines that were there) |
| C-11 | The new rows of the piece are SEEN red on main `1652d5ebd` before the change, by name `(record)` | the record, "Measured before round 1" |
| C-12 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of main `f87d1ea52` (the nearest ancestor of `1652d5ebd` that has one); the three typechecks `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The sources of the completion at point on main `1652d5ebd` | 1 (`cap-source-callables`), asked in every buffer; after the piece 2, the source of the words first | `rg -n 'cap-source' src/tlisp/core/completion/at-point.tlisp` |
| Who reads the list of the modes of the trigger, `cap-modes` | On main 4 lines, all in the module (its defvar, the reader, the setter and the arm of the trigger), and no test; after the piece the same 4, and the buffers of T-Lisp are read from `cap-lisp-modes` by one helper, `cap-lisp-buffer-p`, that the prefix and the source of the words call (the list of the trigger starts as that list and is set on its own) | `git grep -n 'cap-modes' 1652d5ebd -- src test`; `rg -n 'cap-modes\|cap-lisp-modes' src test` |
| The rows that pin the default of `completion-at-point-functions` | 2 on main, and both move with the piece: the row C-9 of `test/unit/completion-at-point-807.test.ts` (the examples of the reference) and the example of the entry in `docs/tmax/tlisp.texinfo`; the default of `completion-at-point-modes` is pinned in the same two places and does not move | `rg -n 'completion-at-point-functions\)' test docs/tmax/tlisp.texinfo` |
| The names the piece adds | 1 primitive of the interpreter (`string-match-unique`, `src/tlisp/stdlib.ts`), 1 exported callable (`cap-source-words`), 2 helpers that stay in the module (`cap-lisp-buffer-p`; `cap-table-p`, which `cap-answer-p` asks where main asked `listp`), 2 variables of the module (`cap-lisp-modes`, `cap-word-chars`); 0 command of M-x, 0 binding, 0 module | `git diff 1652d5ebd..HEAD -- src` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it was put to the user before round 1 (posted by the tab; the piece goes on on the recommended
option). Q-1, Q-2, Q-3 and Q-5 are decided (2026-12-27, "Decisions of the user"); Q-4 and Q-6 stay
proposals on their recommended option.

- **Q-1, `Enter` with the popup open in the insert state** (the row of the real client presses `Tab`; C-9).
  DECIDED 2026-12-27: "Leave Enter as a newline (Recommended)".
- **Q-2, two spellings of one word** (C-2: `tma` offers `tMax` alone). DECIDED 2026-12-27: "One row
  (Recommended)".
- **Q-3, a letter of every script as a character of a word** (C-4: `smö` offers `smörgås`). DECIDED
  2026-12-27: "Every language (Recommended)".
- **Q-4 (asks)** A primitive of the interpreter for the distinct matches. (a) `string-match-unique`, as
  built; (b) a walk in T-Lisp with the primitives that were there. Measured (the record, M-3): the walk
  takes 186 ms on a buffer of 5,000 lines for one typed character, and seconds on a longer one;
  the primitive a few milliseconds. Recommended: (a). State: open.
- **Q-5, one character typed** (C-5: the first ten words and the count). DECIDED 2026-12-27: "Open on one
  letter (Recommended)".
- **Q-6 (asks)** Two lists: the buffers of T-Lisp (`cap-lisp-modes`, a fact of the editor) and the modes
  of the trigger (`completion-at-point-modes`, the user's). (a) As built; (b) one list, as on main.
  Recommended: (a) — with one list, adding `markdown` to the trigger would offer names of T-Lisp in
  Markdown. State: open.

## Out of this piece

- The form that puts a word in the buffer and goes on to the next (`M-/` of Emacs); the other open
  buffers as a source; the automatic popup in prose; a syntax table by mode (only the rule of prose is
  written here); the change of case of the offered words (the list of Emacs gives the case that was
  typed); `Enter` as a key that takes the word (Open, Q-1).
- The modes that come with their own completion later: a view, the prompt of a command (at the prompt
  of `:` and of M-x, `Tab` still completes the name against the editor).
- `string-match-spans-all` builds its pattern without the Unicode mode of JavaScript: `\p{L}` is an
  invalid pattern there (`(ok nil …)`), where `string-match-spans` takes it. For the lead, to file.

## Where the rest is

- The record of the run: `RECORD-931-word-completion.md`.
- The order of the tab: `WORD931-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/931/` (not committed).
