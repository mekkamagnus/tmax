# SPEC-870 — `keep-lines`, `flush-lines` and `how-many`: the three commands around occur (#870)

Status: **at 9** (2026-12-28 at 05:05): round 2, glm-5.4[1m], 04:49 on 2026-12-28 — every criterion MET, four findings MINOR fixed at the bar. Round 1 was graded 7 (five findings, fixed in `f4699f147`). The chain of the end ran twice under the lock: `c1` at `e3b9355a9` (before round 1) and `c2` on the code that lands (the walk 28 of 28 killed, the full unit suite once, the sweep once, the three typechecks, the compare by name with the baseline `f87d1ea52` and the runs alone on both trees); no line of code changed after `c2`. Main `ab7f61a35` has not moved. The landing is by the tab on the head of the branch.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-870-keep-lines.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

Three commands of one buffer, by their names of Emacs (`replace.el` of Emacs 30.1: `keep-lines`,
`flush-lines`, `how-many`). Each takes a regular expression.

- `keep-lines` deletes every line of its range that has no match.
- `flush-lines` deletes every line of its range that has a match.
- `how-many` says how many matches its range holds, and changes nothing.

The range is from the cursor to the end of the buffer; when a selection of the visual state is
active, it is the region alone.

From `M-x` the expression is read in the minibuffer, with the history of occur. From T-Lisp the
expression is the argument and nothing is asked. No key is bound (Open, Q-1).

Before the piece none of the three exists: `(fboundp 'keep-lines)` is `nil` on main `ab7f61a35`,
and `replace.tlisp` holds `query-replace` and `replace-string` alone (the record, M-1).

**Where the code lives.** The three go into `src/tlisp/core/commands/replace.tlisp`, beside
`query-replace` and `replace-string`. Why there and not in a module of its own: the modules of the
core are loaded by `(require-module …)` rows of `src/tlisp/core/bindings/normal.tlisp` (line 95 for
replace), and that file belongs to another tab in this piece (the order of the tab; #863 changes
it). A module of its own could not be loaded by this piece; `replace.tlisp` is loaded already, and
it is where Emacs keeps the three (`replace.el`). No line of TypeScript changes: the three commands
compose primitives that exist.

## Decisions of the user

- 2026-12-17, 13:12 (the word of the user, the rule of the orders): **"Recommended options at
  once"** — a question no longer stops a piece: the tab goes on at once on the recommended option
  and the lead brings the questions to the user.
- 2026-12-27, 23:30 (the order of the lead for this tab, its seven open points and their
  recommended options; the user decided nothing of them). The piece is built on each recommended
  option; they are under Open.

## What is built

**The doors.**
- `M-x keep-lines`, `M-x flush-lines`, `M-x how-many`: each command declares `(interactive)` alone
  and opens its own prompt (`completing-read`, as the prompt of occur does): the table is the empty
  table of the minibuffer, the input begins with the last pattern of the search
  (`search-pattern-get`), the history is `occur-history`. Enter runs the command with what was
  typed; Escape closes the prompt and nothing runs.
- `(keep-lines "REGEXP")`, `(flush-lines "REGEXP")`, `(how-many "REGEXP")`: the command runs at
  once, with no prompt.
- Prompts: `Keep lines containing match for regexp: `, `Flush lines containing match for regexp: `,
  `How many matches for regexp: ` (the prompts of Emacs).

**The range.**
- No selection: from the cursor to the end of the buffer.
- A selection of the visual state with a character in it (the command is bound to a key of the
  visual state by the user, or is called from T-Lisp while the selection stands): the region alone.
  A selection of lines is its lines whole; a selection of characters or a block is from the first
  character it touches to the last, and the lines it touches are taken whole. A match is in the
  range when it BEGINS there.
- A selection with no character in it (the anchor and the cursor on one cell, a selection of
  characters): from the cursor, and the status line ends with ` (the region is empty: from the
  cursor)`.

**What a line is.** The lines of the range are taken whole, their newline with them. The empty
line a final newline makes at the end of a buffer is not a line: nothing keeps it and nothing
counts it.

**`keep-lines`.** The lines that have no match are deleted. As in Emacs, it works on the lines that
START after the cursor: when the cursor is not at the first column and no region is active, the
line of the cursor is kept and is not searched, and the range begins at the next line. With a
region the first line of the region is searched from the first character of the region. A match
split across lines keeps every line it lies in; a match that reaches the end of the buffer keeps its
last line. The status line: `Deleted 5 lines, kept 2 lines` (one line: `Deleted 1 line, kept 1
line`). The value of a call from T-Lisp is the number of the lines deleted.

**`flush-lines`.** The lines that have a match are deleted; a match split across lines deletes
every line it lies in. The line of the cursor is deleted only when a match begins on it at or after
the cursor: a match that begins before the cursor on that line is not in the range. The status
line: `Flushed 3 lines` (one line: `Flushed 1 line`). The value of a call from T-Lisp is the
number of the lines deleted.

**`how-many`.** The matches of the range are counted (each match once, from the end of the one
before: matches that overlap are not counted twice). The status line: `12 matches for "foo"` (one
match: `1 match for "foo"`; none: `0 matches for "foo"`). The buffer, the cursor and the selection
do not change. The value of a call from T-Lisp is the number of the matches.

**After `keep-lines` and `flush-lines`.** The cursor is at the first column of the line where the
range began (the last line of the buffer when that line is gone). A selection that was active is
gone and the editor is in the normal state. ONE step of the history of the buffer holds the whole
edit: one undo gives every line back and puts the cursor where it was. An edit that changes
nothing makes no step.

**The case rule** (`replace-regexp-case-sensitive-p`, exported by the module of replace): the
expression is matched with its case when it holds an upper-case letter that no backslash quotes
(`\S` does not make it so; `\\S` does); otherwise the case is folded. The same function is the one
occur is to call when it takes the rule (Open, Q-2).

**The expression** is a regular expression of the engine of the editor (JavaScript, in the mode of
Unicode). `^` and `$` are anchors of a LINE, as in Emacs: the command wraps the expression in
`(?m:…)`, and the user's own `(?i:…)`, `(?-m:…)` stand.

**The refusals** (the status line says why; the buffer does not change; the value is `nil`).
- An empty expression: `keep-lines: no expression given` (the name of the command, then the words).
- An expression that does not parse: `keep-lines: ` and the words of the engine
  (`Invalid regular expression: missing )`). When the expression came from the prompt, it is taken
  off the history of occur (#852: the history holds what was accepted alone).
- A buffer read-only: `keep-lines` and `flush-lines` say `Buffer is read-only` — the words of every
  primitive of the editor (#341) — before their prompt opens and in a call from T-Lisp; `how-many`
  counts.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | The three are commands of `M-x` by their names; no file under `src` binds one with `key-bind` or `keymap-set-key`. Asked by name, each opens ONE prompt with its text, the state M-x, the last pattern of the search as input and `occur-history` as history; Enter runs the command with the input; Escape closes the prompt, runs nothing and leaves the history as it was. From T-Lisp each runs with its argument and asks nothing | `test/unit/keep-lines-870.test.ts` (an editor of the process) |
| C-2 | `keep-lines` deletes the lines without a match, whole, from the cursor to the end; the line of the cursor is kept and not searched when the cursor is not at its first column; a match split across lines keeps every line it lies in, and one that reaches the end of the buffer keeps its last line; the status line and the value are as under "What is built" | the same file |
| C-3 | `flush-lines` deletes the lines with a match, whole; a match that begins before the cursor on the line of the cursor does not delete that line, one that begins at the cursor does; a match split across lines deletes every line it lies in; the status line and the value are as under "What is built" | the same file |
| C-4 | `how-many` counts the matches of the range, each once; the status line and the value are as under "What is built"; the buffer, the cursor, the selection and the state of the editor do not change | the same file |
| C-5 | After `keep-lines` and `flush-lines`: the cursor is at the first column of the line where the range began; a selection that was active is gone and the editor is in the normal state; ONE undo gives every line back and the cursor where it was (`undo-history-count` grows by one; after the undo the text is the text before); an edit that changes nothing makes no step | the same file |
| C-6 | The range with a selection of the visual state — a selection of lines, of characters and a block: the region alone, the lines it touches taken whole, a match in the region when it begins there; the lines outside the region do not change. A selection with no character in it: from the cursor, and the status line ends with ` (the region is empty: from the cursor)`. The selection stands through a prompt opened from the visual state (the command bound to a key of the visual state) and the command sees it | the same file |
| C-7 | The case rule: an upper-case letter not quoted by a backslash makes the match keep its case, a quoted one and a lower-case expression fold it; `^` and `$` hold on each line | the same file |
| C-8 | The refusals are as under "The refusals": the empty expression, the expression that does not parse (off the history of occur when it came from the prompt), the buffer read-only (said before the prompt opens; `how-many` counts in it) | the same file |
| C-9 | Through the REAL client — the terminal client of the repository in a pseudo-terminal, on a daemon of a private socket, a real file of a private folder, every key written to the terminal — for each of the three commands: `SPC ;`, its name, Enter, an expression, Enter; the lines of the buffer read back over the socket and the status line read on the screen | `test/unit/keep-lines-client-870.test.ts` |
| C-10 | The manual of the editor tells the three commands (how they are reached, the range, what each does, the undo, the case rule and the refusals), in the chapter of replace; `docs/tmax/tmax.info` is the build of `docs/tmax/tmax.texinfo` (`makeinfo --no-split`, byte for byte) | `test/unit/keep-lines-870.test.ts` (the rows of the manual); the record |
| C-11 | The readers that count follow: the three commands are three more commands of `M-x`; the three values are used from T-Lisp (the list of the commands whose description says its value); every row that pins a count the piece moves is moved | `test/unit/interactive.test.ts`, `command-docstrings-429.test.ts`, `tlisp-repl-393.test.ts`, `description-rules-447.test.ts` and the files the search of the counts names (the census) |
| C-12 | The new rows of the piece are SEEN red on main `ab7f61a35`, where the commands are not, by name; the rows that are green there are named, with why `(record)` | the record, "Measured before round 1" |
| C-13 | At 9: the mutation run once (every mutant killed, every mutated file parsed before the walk); the full unit suite once and the sweep once under the lock, each failure that is new by name run alone on the branch and on a tree of main before it is called new, compared by name with the baseline of main `f87d1ea52` (the nearest ancestor that has one); the three typechecks `(record)` | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The places under `src` that bind one of the three names to a key | 0 after the piece (a guard, green on main too) | the row "C-1 no file under src binds one of the three to a key" (`test/unit/keep-lines-870.test.ts`: every file `.tlisp` and `.ts` under `src` is read) |
| The commands of `M-x` | 314 after the piece, 311 on main | the list `COMMANDS` of `test/unit/command-docstrings-429.test.ts` (23 pass on the head; the record, M-13) |
| The callables | 1857 after the piece, 1850 on main: the three commands, their three accept functions and `replace-regexp-case-sensitive-p` | the list `ALL` of the same file; `test/unit/tlisp-repl-393.test.ts` (25 pass) |
| The names the module of replace exports | 13 after the piece, 6 on main | the `export` row of `src/tlisp/core/commands/replace.tlisp` |
| The primitives, the modules, the lines of TypeScript the piece adds | 0, 0, 0 | `git diff ab7f61a35..HEAD --stat -- src` (one file of T-Lisp) |
| The rows of the piece | 61: 58 in an editor of the process (`test/unit/keep-lines-870.test.ts`) and 3 through the real client (`test/unit/keep-lines-client-870.test.ts`). 54 of the 55 before round 1 were red on main `ab7f61a35` (1 green there: the guard of the bindings); 4 of the 5 rows that round 1 added were red on the head before its fix (the fifth pins what the code already did); one row more at the bar of round 2 | the record, M-8, M-17 and M-18 |
| The mutants of the list | 28, each found once in its file and each leaving it one that parses: 25 of the first list and 3 of the fix of round 1 | `GRADE/870/kit/mutations.ts`, `check-mutations.ts` (not committed); the walk, under Evidence |
| The lines the manual adds | 57 in `docs/tmax/tmax.texinfo` (one section of the chapter of search and replace) and its build | `git diff ab7f61a35..HEAD --stat -- docs/tmax` |
| The files of the piece | 10 at the head that lands: the change (8 — one module of T-Lisp, two files of rows, one new, three readers that count, the manual and its build) and its two papers (the spec and the record) | `git diff --stat ab7f61a35..HEAD` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. The points 1 to 4 are the lead's (the order of the tab) or the tab's own, each with its
recommended option; the piece is built on each recommended option.

- **Q-1 (asks) The keys.** The issue says the keys under `SPC s` are a choice of the user and
  chooses none. (a) No key: the three are commands of `M-x` alone, as in Emacs; (b) a key under
  `SPC s`. Recommended: (a), built. **Proposed set for the user:** `SPC s k` (`keep-lines`), `SPC s l`
  (`flush-lines`), `SPC s c` (`how-many`) — none is bound today (`SPC s o` alone is). State: open.
- **Q-2 (asks) The case rule, one for occur and these three.** The order of the lead says "as occur
  does on main". Measured: occur does NOT do so on main. It matches a LITERAL string, always with
  its case (`search-find-all-matches`, a search by `indexOf`): `(occur "TARGET")` lists one line of
  `TARGET first` / `target second`, and `(occur "^beta")` lists nothing; no setting of occur exists
  (the record, M-5). (a) These three follow the rule of Emacs now, by
  `replace-regexp-case-sensitive-p`, and occur takes the same function when its piece gives it a
  regular expression (it belongs to #863, which owns `occur.tlisp`); (b) these three match a
  literal string with its case, as occur does today. Recommended: (a), built. State: open.
- **Q-3 (asks) The region.** Measured: no key of the visual state reaches `M-x` (its handler reads
  ONE key; `SPC ;` there says `Unbound key in visual mode: ;`), so by the keys of main a selection
  can never be active when the command is asked for. (a) The commands honour a selection whenever
  one stands — from a key the user binds in the visual state (the rows do so with `K`) or from a
  call of T-Lisp — and the key set of Q-1 has a key for the visual state; (b) the region is not
  honoured until a key reaches it. Recommended: (a), built. **Proposed for the visual state:** `K`
  (`keep-lines`) and `L` (`flush-lines`) — both are bound to nothing there (`K` opens the manual of
  a symbol and `L` goes to the bottom of the window in the normal state alone). State: open.
- **Q-4 (asks) What `keep-lines` says.** Emacs says nothing; the issue says nothing. (a) The status
  line counts the lines deleted and kept; (b) silence, as Emacs. Recommended: (a), built. State:
  open.
- **Q-5** The expressions of the three are not patterns of the search: after `flush-lines` the key
  `n` does not go to a match, and the next prompt of occur does not offer the expression (it is
  in the history of occur, under its arrows). Recommended: not this piece.

## Out of this piece

- The keys under `SPC s` and a key of the visual state (Open, Q-1 and Q-3).
- A regular expression, and the rule of the case, in occur: #863 owns `occur.tlisp`.
- The prompt of occur (`SPC s o`) ends in an error on main (#614, the manual says so under its
  item): the prompt of the three does not, measured through the real client (the record).
- `query-replace` and `replace-string`: `replace-find-matches` tries the pattern as a regular
  expression and silently takes it as a literal string when it does not parse, line by line; the
  three commands of this piece refuse an expression that does not parse, as a command that is
  given a regular expression should.
- The replace across files (#863); the own mode of the list of occur (#863).
- The manual says of `SPC s o` that the key ends in an error "on this head": not of this piece.

## Where the rest is

- The record of the run: `RECORD-870-keep-lines.md`.
- The order of the tab: `KEEP870-ORDER.md` (not committed).
- The evidence (logs, probes, verdicts, coaches): `GRADE/870/` (not committed).
