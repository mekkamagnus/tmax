# SPEC-445: The page of `SPC h m`: one row for each key that acts in the buffer

**Status:** Proposed 2026-12-10, with piece 1 of RFC-054. Branch `rfc054-p1`, from `main` `71da6226`.

**Issue:** #445. **Design:** [RFC-054](../rfcs/RFC-054-help-pages-readable.md), sections 1.1, 1.7, 1.8, 3.1, 3.2 and 4 (M1, M2, M7).

## Goal

A person opens `SPC h m` in any buffer and finds what each key does there: one row for each key that acts in the buffer, under the heading of the level that answers it.

## The rule

### The words of the user (2026-12-10, the labels of the options chosen; RFC-054, "Decisions of the user")

- D1: "Only the keys that act".
- D2: "One sentence a row".
- D3: "One count, v shows".
- D7: "The current state".

### The one function (RFC-054, 3.2)

`key-binding-resolve` (`src/tlisp/core/keymaps.tlisp`) answers, for the buffer that is current, what a press of a key reaches when the editor is in its normal state, nothing is pending and no macro is being recorded:

- `(WHERE NAME KIND COMMAND)`: WHERE is `buffer` (the keymap of the buffer), `minor` (a minor mode; NAME is the mode), `major` (the major mode) or `state` (the state of the editor; NAME is the state). KIND is `command`, and COMMAND is the action that the binding holds, or `prefix`, and the key begins a sequence.
- nil, when no level answers the key.
- nil for every key when the editor is in another state than normal. The one function is the lookup of the normal handler: the other states have their own dispatch (the handlers of insert, visual, command and replace), which this function does not read. A person reads the page of the mode in `*Help`, which is always in the normal state; a program that composes the page in another state gets its title, its docstring and its minor modes, no key, and one sentence that says so (Open, 12).

At every level a key that is a binding and the beginning of a sequence of the same keymap is answered a command: a binding wins over a prefix of its own keymap (`SPC e` runs a command of the state and begins `SPC e b`; the two sequences after it cannot be typed and are on no row).

The function takes a second argument, PRESS: t when the normal handler dispatches a press of the key. Only then the chain of the keymaps is linked (`current-keymap`), and it is linked where the handler of `main` linked it: for every answer but a binding the major mode declares itself. Without PRESS the function changes nothing at all: no buffer, no mode, no cursor and no keymap. The page of the mode and a program ask without PRESS. The state of the editor is asked through its own keymap (`keymap-prefix-p`, `keymap-ref-own`), not through the chain: no level inner to it knows the key there, and `keymap-prefix-p` on that keymap alone keeps the rule of the chain (a binding wins over a prefix). The first fix of grading round 1 asked the state through `keymap-prefix-own-p`, which does not read the binding: `SPC e` was answered a prefix, the press waited for a key where `main` ran its command, and the page gained two rows. The live proof showed it (239 lines and 223 rows), and a row of the test file reads the keymaps of the editor for it.

The order of the levels is the order of the normal handler of `main` `71da6226` (RFC-054, 1.8), unchanged:

1. the keymap of the buffer, then the keymaps of the minor modes that are on (the last one turned on first): the first that knows the key decides, a command over a prefix;
2. the binding the major mode declares itself;
3. a prefix: of a level of 1, then of the keymap of the state, then of the major mode;
4. the keymap of the state of the editor;
5. the wider rows of the major mode (the precedence of the table);
6. nothing.

The keys that the handler takes before it asks the levels are answered as the handler takes them, so that the page never names a key that cannot act:

- `C-g`: the binding of the keymap of the buffer, as the handler reads it (through the parents that were linked before); else nil.
- `Escape`: a binding only when the keymap of the buffer, a minor mode or the major mode binds it; else nil (the handler cancels what is pending, even with nothing pending).
- `1` to `9` alone: nil (they feed the count). `0` is a key of the levels.
- A key the handler cannot name (`keymap-named-key-p`): nil. A key is named by one space (the space bar) or by no space at its ends and no two spaces beside each other.
- A sequence acts only when its beginning is a prefix: `C-x b` is a row of the table on `main`, and `C-x` is the command that decrements a number (SPEC-067); the row cannot be typed, and it is on no page.
- A sequence that goes on with `Escape` or with `C-g` (any key of it after the first) answers nil: with a prefix pending, the handler takes those keys before it asks the levels, and cancels what is pending. `Escape` or `C-g` alone is not a sequence: a binding of either alone, and a prefix `Escape …` of a level, are answered.

The normal handler (`src/editor/handlers/normal-handler.ts`) asks this one function where it asked the levels itself, and acts on the answer. The four lookups of the table that were in the handler are in `src/editor/key-resolution.ts`, behind one primitive. The handler names no level of the keymaps itself: a row of `test/unit/vim-dispatch.test.ts` reads its source.

`C-g` is asked of the keymap of the buffer through the chain that the presses before linked, as the handler of `main` always read it. So when a minor mode binds `C-g` and the keymap of the buffer does not, `C-g` reaches the minor mode after a key of the state or of a level inner to the major mode was pressed, and reaches nothing after a binding the major mode declares itself, after a digit of the count or after `Escape` with nothing pending: that is what the editor did on `main`. The rows of the test state each expectation from the handler of `main`, in an editor where nothing was pressed.

### The primitives (TypeScript, facts of the table of the key mappings)

- `(key-table-lookup KEY MAJOR-MODE)`: a hashmap, read for the normal state of the editor. `own` is the command of the row the major mode declares for KEY; `binding` the command of the best row by the precedence of the table; `prefix` is t when KEY begins a sequence of the major mode and is not one of its complete bindings. For `fundamental` the three answers are nil.
- `(key-table-other-modes MAJOR-MODE)`: the rows of the table whose major mode is another one, each `(key command major-mode)`. Whether a key and a command of one of those rows also act in a buffer of MAJOR-MODE, by a row of its own, is not asked here.

### The page (RFC-054, 3.1)

`help-mode-text` takes no argument: the page is the page of the buffer and of the state that are current (D7), in the normal state of the editor. `describe-mode` takes none either.

```
Mode: help
<the docstring of the major mode>

— Minor modes —
  electric-indent   <the first sentence of the docstring of the mode>

— Keys that act in this buffer —
  Help mode
  Enter    [help-follow]    Open the page of the name under the cursor.

  The state of the editor: normal
  SPC h f  [describe-function-at-point]   Open the page of a function.

Keys of other major modes: 83   (v shows them)
```

- The title names the major mode. Each minor mode that is on has one line: its name and the first sentence of the docstring of its function (`NAME-mode`); a dash when there is none.
- The lists: the major mode, each minor mode that is on and has a key on the page, the keymap of the buffer when it has one, the state of the editor. Each list has a heading and one row for each key the one function answers at that level. A prefix has a row of its own: `Prefix` is written where a command has its name, and a dash.
- A row: the key, the name of the command in brackets and the first sentence of its description (D2). The brackets are the link of every page of the help: `Enter` on a row opens the page of the command, with the whole description. The faces of the links and the references of a page (which `Tab` and `S-TAB` walk) read the same names as `Enter` does, through `help-bracket-names`: a name of several modules is one name (`stagehand/status/stagehand-status`, the command of `SPC g`), and a name with a question mark or any other character of a symbol is a name. The primitive `help-scan-references` knows a letter, digits, a dash and a slash only: the page reads it no more (Open, 6). A placeholder between brackets that is made of the characters of a symbol (`[<name>]` in the docstring of `markdown-complete-link-text`) is a link too, as a placeholder made of letters was before: `Enter` on it opens the page of a name of no function, which says so. The description is what `documentation` answers for the name: the docstring of the function, else the text of the table.
- The rows are what the one function answers over `keymap-all-keys`: every key of the keymaps and of the table, and every beginning of those keys. A key is on one row. A key that another level writes with angle brackets (`<Tab>`) is left out when the name in them (`Tab`) is a key too: it is the same key, and the row is spelled as the level that binds it spells it. The keys are spelled as their level holds them otherwise (`RET` in the keymap of the state beside `Enter` in the help mode, the space bar as one space): one spelling for each key is piece 2 (#448).
- On the page of a mode, `Enter` follows a name in brackets only: the cursor must be inside one `[name]` of its line, from its first letter to its closing bracket. The names in brackets are read by one function, `help-bracket-names`: what stands between an opening bracket and the first closing bracket after it, when it is made of the characters of a symbol (`help-symbol-name-p`: one of the two rules that write the name of the command of a row, with the one cell `(name)`). So a bracket that is itself a key of a row (`[` and `]` are keys of the state) and a bracket around words in a description are no name. Every other cell says: `Nothing to open here: Enter follows a name in brackets`: `Prefix`, `Unnamed action`, the name of a minor mode, the spaces between a key and its name, those brackets. Inside a name in brackets the whole name is followed, on every page; elsewhere on a line the word at the cursor is, as before. A name in brackets is made of the characters the tokenizer of T-Lisp gives a symbol (`help-symbol-name-p`, one of the two rules that give the command of a row its name, with the one cell `(name)`): it begins with a letter or one of `_ + - * / = < > ! ? & # :`, and holds those or digits; so it has no whitespace, no parenthesis, no bracket and no point. So a bracket around words (with a space, a tab or a line break) and a notation between brackets such as `[...]` (the example of `browse-url` says so) are no name. Without this, `Enter` on `Unnamed action` opened the page of a symbol `Unnamed`; with a count of the brackets of the line instead, the key `[` of a row made `Prefix` a link, and the key `]` of a row hid the link beside it; with an alphabet of letters only, `Enter` on a name of several modules said there was nothing to open.
- An action that is not one named command shows `Unnamed action`: no brackets, no link, no reference. A named command is one cell, `(name)`, whose name is made of the characters the tokenizer of T-Lisp gives a symbol (`help-symbol-name-p`: it begins with a letter or one of `_ + - * / = < > ! ? & # :`, and holds those or digits; the reader reads `-1` as a number, so the characters alone do not make a name). An action with arguments, a form, an action with a whitespace inside the parentheses (a space, a tab, a line break, a carriage return, a no-break space: a line break would cut a row in two) and an action whose name is no symbol (it has a point) are no named command. An action without a description shows a dash. No form is shown.
- One line gives the number of the rows of the table that belong to the other major modes; that number is the number of rows the list holds (D3). `v` shows the list and hides it again. Each row of that list: the key, the command in brackets and the name of its mode. The line says "Keys of other major modes": it is a count of rows of the table, not a proof that each of those keys fails to act here (the same key and command can act here by a row of the major mode of the buffer; Open, 4).

### The page of a key reads the one function

`help-key-text` (`describe-key`, `SPC h k`) is another reader of the levels. With the editor in its normal state it asks `key-binding-resolve` for the key, in the buffer that is current: the page names the command that acts there, the one the page of the mode lists (before, it named the first row of the table for the key of the editor state: in `*Help*` it named the macro recorder for `q`, where `q` is `help-bury`). A prefix says that the key begins a sequence of keys in this buffer. A key that no level answers is "unbound in this mode", though the table holds a row of another major mode for it. The row of the table (its docstring and its mode) is read only when its command is the command that acts: a command without documentation shows `No documentation available`, never the documentation of the row of another binding. In another state than normal the page is the row of the table for that state, as before.

### What is chosen where the RFC proposes

- The first sentence ends at the first `.`, `!` or `?` followed by a space or by the end of the text (the rule of `findSentenceEnd` in `src/editor/api/delete-ops.ts`). A line break inside the sentence becomes one space.
- The order of the rows is the order RFC-054 proposes in 3.1: a key alone before a sequence of keys; then by the spelling, compared by the ASCII table. It is one function (`help-key-less-p`).
- The two titles of the sections are written as the titles of the other pages (`— … —`), so they have the face of a heading today (SPEC-423).

## Completion Criteria

Each is checked by a row of `test/unit/mode-page-445.test.ts` unless said.

1. **The one function answers at each level.** In a buffer with a keymap of its own, a minor mode that binds keys and a major mode: a key bound at one level answers that level. C2: a key bound at two levels answers the inner one (the outer one is hidden); a prefix at each of the four levels answers `prefix` with its level; a key of a prefix context (`SPC h`) answers prefix, and the whole sequence (`SPC h f`) a command; a key that is a binding and the beginning of a sequence at one level is answered a command, at the state (`SPC e` in the keymaps of the editor) and at a minor mode, and the press runs the command.
2. **The keys the handler takes first.** `C-g` bound in the keymap of the buffer is answered; `Escape` in a help buffer is answered at the major mode and in a fundamental buffer is nil; a digit 1 to 9 bound at a level is not answered; `0` is; a sequence that goes on with `Escape` or with `C-g` is not answered, though a level holds it, and the press cancels the prefix; in another state than normal no key is answered.
3. **The handler asks the one function.** For every row of the page, in a help buffer, in a markdown buffer and in a buffer with a minor mode that binds keys and a keymap of its own: a press of the key of the row through the handler (`handleKey`) asks the editor to run the command of the row, or sets the prefix of the row. For a key of no row the handler answers `Unbound key`.
4. **M1: the rows are what the one function answers.** The rows of the page are compared with the answers of the one function over every key of the levels and every beginning of those keys, in the three buffers. Each key is on one row.
5. **M1: a row.** The name of the command is in brackets; `Unnamed action` has no bracket and is not a reference of the page; an action with a whitespace inside its parentheses (a line break, a tab, a carriage return, a no-break space), or whose name is not made of the characters of a symbol, is `Unnamed action`, on one row; a dash when the action has no description; the action of no row is written on the page as a form.
6. **Enter on a row opens the page of the command.** Every other cell of the page of a mode says so: a bracket that is a key of a row, the spaces before a name, the name of a minor mode, a bracket around words in a description. A name of several modules, and a name with a question mark, are followed whole (the page of the question-mark command shows its docstring), have the colour of a link and are reached by `Tab`, in the fixture and in the keymaps of the editor (`SPC g`). A notation such as `[...]` has no face of a link and `Tab` does not stop in it. A walk of `Tab` from the top of the page stops at the first name of each line and nowhere else: the stops are compared with the symbols in brackets that the text of the page holds (a rule written in the test, not read from the code). And the references as the page stores them (`help-references-list`, for a program) are every symbol in brackets of the page outside the lines of the definition it shows, in its order, on the page of the fixture, on the page of the editor and on the page of `browse-url`.
7. **D2: one sentence a row.** The description of a row is the first sentence of what `documentation` answers, and no more; the row is one line.
8. **M2: the minor modes.** Each minor mode that is on is on one line with the first sentence of the docstring of its function; a mode whose function has no docstring has a dash. The names are the names `minor-mode-list-active` answers.
9. **D3: the count and `v`.** The line gives the number of rows `(key-table-other-modes)` answers. `v` shows the list, `v` hides it, `l` and `r` give the page as it was (the page come back by `l` too). Through a real client (the terminal client in a pseudo-terminal of 100 by 260, where the whole page is on the screen), `v` shows the list and hides it again.
10. **M7: one line a row.** The page has as many lines as its rows, its headings and its fixed lines: no row is on two lines and no line holds two rows. The number of lines of the page of a help buffer is written in this spec (Open, 1).
11. **The editor outside the help does not change.** The suites of the dispatch pass as on `main`: #206, #286 and #368 (`major-mode-key-precedence`, the tests of the keymap chain), the operators, the count, the macros. And: `C-g` and `Escape` pressed through the handler do what they did on `main`, in each of the cases of C-g: the chain of the keymaps is linked by the presses that linked it on `main`, and by no question of the page or of a program; the one function changes nothing when it is asked without the argument of a press (the parents of the keymaps among the rest). One change is said: a row of the wider table (a row the keymap of the state does not hold) is recorded in a macro when it runs, its sequence whole; `main` recorded nothing of it.
12. **A key of the state that is a binding and a prefix is a command**, as on `main`: `SPC e` runs `markdown-edit-src`; the page has one row for it and none for `SPC e b` and `SPC e e`.
13. **The tests of the help that read the old page change, and why is written here** (below).
14. **No docstring of the change says what the code does not** (SPEC-424, H-10; #429: every command has a docstring).
15. **The checks.** Typecheck, the four projects; the tests of the piece and the files beside it; the full unit suite and the sweep once, behind the gate, at the end.
16. **The live proof, recorded** (`GRADE/445/`): the page before (a binary of the source of `main` `71da6226`) and after (a build of the branch), at 80, 120 and 200 columns, with the numbers of M1, M2 and M7 read from them.
17. **The page of a key names the command that acts in the buffer** (the reader of the levels): the command the page of the mode lists, in a help buffer, in a buffer with a minor mode and a keymap of its own; a prefix says that it begins a sequence; a key of another major mode only is unbound in this mode; a command without documentation shows `No documentation available`, not the documentation of the row of the table for its key; in another state than normal the page is the row of the table.

### The tests that read the old page, and what becomes of each

Every file is read before its record changes. What the page of the mode became is pinned by this spec's file; these rows state the delta of each record.

- `test/unit/help-text-424.test.ts` and `test/unit/variable-page-425.test.ts`: the page of helpgrep for `key-bind` gained line numbers (the manual gained lines above its matches, with the paragraph of the page of the mode and the item of `describe-key`): with `file:NNN:` cut to `file:` the page is the record of `main`, as SPEC-433 does for `defun`.
- `test/unit/help-text-424.test.ts`: `help-mode-text` took an editor mode and began with `Mode: normal`. The page is the page of the buffer and of the state that are current (D7), and its title names the major mode. H-1: the row of the tool calls `help-mode-text` with no argument (in `a.txt`: `Mode: fundamental`); the row "a mode that is not the current one" becomes "the page of the mode is the page of the buffer that is current"; a new row: with an argument, `help-mode-text` and `describe-mode` answer an error and change nothing. H-3: thirteen calls are compared with the record of `main`; the two pages of the mode of that record ("describe-mode (the current mode)" and "describe-mode help") are compared by no test; the page of `help-follow` is compared without the two sentences its docstring gained (`test/helpers/help-pages-445.ts`, which reads them exactly before it cuts them). The helpers of the old entries (`entriesOf`, `keysOf426`, `checkKeysOf426`) are gone.
- `test/unit/command-docstrings-429.test.ts`: S-3 and S-4 count 1574 callables over `main` `71da6226`: the 1566 before, less `describe-binding-line`, and nine names (`key-binding-resolve`, `key-table-lookup`, `key-table-other-modes`, `keymap-all-keys`, `keymap-bindings-local`, `keymap-first-level`, `keymap-inner-levels`, `minor-mode-levels`, `help-references-list`); no command of M-x changes (252). Over `main` `b15c74ab`, which holds the five names of #435, the count is 1579 (the section below). S-7: the page of the mode shows the first sentence beside each of the eleven keys, and asks `describe-mode-data` no more (that primitive is replaced by one that counts its calls: zero calls and the same page; a witness, the replacement of a primitive the page does ask, shows that the replacement acts). `test/helpers/help-pages-429.ts` and its two rows are gone: no test reads the helper.
- `test/unit/vim-dispatch.test.ts` and `test/unit/architecture-boundaries.test.ts`: the row of each that reads the source of the handler names `key-binding-resolve` (the handler reads no keymap itself).
- `tmax-use/playbooks/eval-34-describe-introspection.yaml` (the sweep) looked for `Major mode:` in the page of the mode: it looks for the title `Mode: help`, for the heading of the state and for the row of `j`.
- `test/unit/help-page-faces.test.ts` and `test/unit/help-page-languages.test.ts`: the lines of the page of `help-follow` (its docstring has four lines and its definition twelve: the lines 13 to 24). Under wrap the screen of the row "cell for cell" is 80 rows, and the row proves that the section after the definition is on the screen.
- `test/unit/variable-page-425.test.ts`: V-8 compares ten pages with the record; the page of a help buffer has one row for the key `v`, that of help mode, and none for `visual-enter-char-mode`, which does not act there.
- `test/unit/special-forms-428.test.ts` (the pages of apropos for `describe`): the docstring of `describe-mode` was written again (the list of the other major modes).
- `test/unit/special-forms-428.test.ts`: of the 47 pages of the record, 45 are compared (the two pages of the mode are no page of this code); the pages of apropos state two deltas: the docstring of `describe-mode` (written again) and the row of `describe-binding-line`, which is on the record and not on the page.
- `test/unit/definition-source-426.test.ts`: D-6 (the docstring of `help-follow`), D-8 (`describe-mode` without argument), D-10 (the rows of `s`, `q` and `Escape` on the page of `*Help` and on the page of the buffer of the source: one row a key, with the first sentence).
- `test/unit/lisp-colours-415.test.ts`: the reproduction of #415 was read from the source of the editor. It is the eight lines of `help-follow` as `main` `71da6226` holds them; they are kept in the test as they were seen, and the source of the editor is read no more for it.
- `test/unit/describe-help-rendering.test.ts`: one row reads a row of the new page.
- `test/unit/chore44-baseline-inventory.test.ts`: nothing changes. The two primitives are set on the API after its creation, and the inventory of the frozen set is the same; the two rows of the file that fail are in the known set of `main`.
- The manual (`docs/tmax/tmax.texinfo`): one paragraph says what the page of the mode shows, and the item of `describe-key` says that it names the command of the current buffer; the Info file is rebuilt from it.

### What the rebase onto `main` met (2026-12-11, before the landing)

The branch was made from `main` `71da6226` and rebased onto `main` `b15c74ab`, which holds #435 (three primitives of code as data and the two functions of its library, a docstring for each). No file of the source of this piece met a conflict. Four records of tests did, at three commits; each is a join of the record of `main` and the delta of this piece, and nothing of either side is lost:

- `test/unit/command-docstrings-429.test.ts`: the callables are 1579 (the 1571 of `main` `b15c74ab`, less `describe-binding-line`, and the nine names of this piece).
- `test/unit/special-forms-428.test.ts`: the page of apropos-documentation for `form` has nine rows more than the record (those of #426 and #428, the five names of #435 and `help-references-list`), and lacks the row of `describe-binding-line`.
- `test/unit/help-text-424.test.ts` and `test/unit/variable-page-425.test.ts`: the comparison of each page with the record of `main` keeps what #435 added (the brackets of the signature line of `split-window-below` are taken off on both sides), and what this piece added (the two sentences cut from the docstring of `help-follow`).

One behaviour of `main` changed what a row of the piece reads: since #435 `help-linkify` brackets a name whole on the page of a function, so the signature line of the page of `t445-ok?` reads `[t445-ok?] ()` (C6). The record of that row says so; the row of the mode page itself does not change.

The commits of the branch were written again by the rebase. The commit codex graded (9 of 10, round 3) was `bbcfe0f0` before the rebase and is `e6ac66f0` after it; the branch `rfc054-p1` on GitHub still ends at `bbcfe0f0` when this is written.

## Open (proposals, until the user decides)

1. **M7 and its number.** M7 says "under 80 lines". With D7 the keys of the current state are on rows: the keymap of the normal state holds 199 keys on `main` `71da6226`. The page of a help buffer has 237 lines and 221 rows; the page of a buffer in `fundamental` has 231 lines and 217 rows (`GRADE/445/evidence/after/report.txt`, read on the daemon of the build of this branch). The page of `main` in a help buffer has 475 lines and 291 rows (`GRADE/445/evidence/before/report.txt`). The proposed number is not reached. Question for the user: is the number of M7 changed, or is the list of the state of the editor shown by a key, as the list of the other modes is shown by `v`?
2. **The keymap of the buffer.** RFC-054 names three lists (the major mode, the minor modes, the state). The keymap of a buffer (dired, capture, the buffers of fikra and stagehand) is a level of the lookup (#206): its keys act, and D1 puts them on rows. The proposal: a list of its own, headed `The keymap of this buffer: NAME`.
3. **The order of the rows** (RFC-054, section 7): the order the RFC proposes in 3.1 is used.
4. **A row of the list of the other modes** is a row of the table: the key, the command and its mode. One pair (`g =` `reindent-buffer`) is bound by four major modes on `main`; it is on four rows there. RFC-054 says "one row for each key and action".
5. **The docstring of a minor mode** is read from its function (`NAME-mode`). The description a minor mode was registered with (`define-minor-mode`) is read by no page. The proposal: the page shows it when the function has no docstring.
6. **`describe-mode-data`** is still the primitive of the old page: it answers every row of the table for an editor state, and no page reads it now. **`help-scan-references`** (a primitive of SPEC-110) is read by no page since this spec either: the references of a page are read in T-Lisp, with the names `Enter` follows. `keymap-inner-lookup` and `keymap-ref-inner` (`src/tlisp/core/keymaps.tlisp`) have no caller since this spec: the handler asked them before; the tests of #206, #286 and #368 (`major-mode-key-precedence`) still pin them. The proposal: retire the three in a piece of its own.
7. **A known limit of the first sentence:** an abbreviation followed by a space (`e.g.`) ends the sentence there. The rules for the text of a description are piece 6 of RFC-054.
8. **The spellings on the page.** The page spells each key as its level holds it. On `main` `71da6226` that puts `RET` (the keymap of the state) and `Enter` (the help mode) on two rows of a help buffer, writes the space bar as one space, and lists the leader `SPC` as a prefix beside the space bar. One spelling for each key is piece 2 (#448, M6); the one function answers for each name as the handler does.
9. **The end of the page on a real client.** On the wire of a real client the rows of the window are blank once the window has scrolled. It is a limit of `main`, on any buffer: in a pseudo-terminal of 24 rows, after `G` on a plain file of 300 lines, the 23 rows of the window are blank (`GRADE/445/probe-17-file.txt`); the same on the page of the mode (`probe-17-mode-page.txt`). It was left to the user with piece 2 of #423. This piece touches no file of the wire. The page of the mode is longer than a screen, so on a real client its end is not read by scrolling until that limit is lifted; the row of the real client of this spec uses a terminal of 260 rows, where the whole page is on the screen (`probe-17-mode-page-tall.txt`). Question for the user: is that limit a piece of RFC-054 (it touches M7 and M8)?
10. **The Info file of the manual.** `docs/tmax/tmax.info` is rebuilt from its source for the paragraph of the page of the mode. The rebuild takes the node "Characters" of #381 too: `12bd1848` changed the texinfo and not the Info file, so the Info file of `main` lacked it.
11. **The time of the page.** The page asks the one function for every key the levels hold (285 keys and beginnings in a help buffer, each a sequence also for its beginning). The cited reports record client invocations of `help-mode-text` taking 250 ms after and 129 ms on `main`; control invocations returning the major-mode name took 109 ms after and 121 ms on `main`. Each invocation starts a client, makes a request and exits. The measured `j` press took 0.36 ms after against 0.42 ms on `main`, and `l` 0.35 against 0.41. The measured sequence of three presses, `SPC`, `h`, Escape, took 1.503 ms after against 1.351 ms before, a difference of 0.152 ms (`GRADE/445/evidence/latency-after.txt`, `latency-before.txt`, the reports `after/report.txt` and `before/report.txt`; the presses were measured on the code of commit `b51518a5` and the two reports on the code of commit `0405054c`). The proposal: one primitive of TypeScript that answers for a list of keys at once, the way the list of M-x was made fast; nothing in this piece depends on it.
12. **The other states of the editor.** The one function answers in the normal state only (the lookup of the normal handler); the page of a key reads it there only. The handlers of the other states (insert, visual, command, replace) have their own dispatch, which no page reads as "what acts here". The proposal: a piece of its own makes one function answer for every state, and the page of the mode names the state it was composed for.
