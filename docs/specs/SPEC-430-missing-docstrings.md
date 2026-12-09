# SPEC-430: the missing docstrings, written by an agent and each one checked (RFC-052, phase 7)

**Status:** Proposed 2026-12-09. Issue: #430. The design is RFC-052 (`docs/rfcs/RFC-052-help-after-helpful.html`), section 6.6 and its measure M9 (section 9). Its decision is decision 5 of section 11, in the words of the issue:

> Beyond the commands, 84 functions of a module and 710 functions of TypeScript have no docstring. An agent writes them in a phase of its own, after the six phases. Each docstring is checked against the code and the tests of its function before it lands. The order: those bound to a key first, then module by module, in the order of the list of M-x.

And its measure:

> Every landed docstring is true to its function: one check by a second reader that reads the code and the tests, before it lands. A wrong docstring is worse than none.

Every number of section 2 was read first on `main` at `790e6579` (2026-12-09), then again on `main` at `0c774211` (2026-12-10), when piece 1 was put on the main of that moment. The table gives the numbers of `0c774211`. The whole difference between the two readings is the two callables that piece 2 of #423 added, `buffer-languages` and `buffer-set-languages`: both functions of TypeScript, bound to no key, so piece 1 is still 38 names. Two scripts behind the guard read the numbers: `GRADE/430/p1b/evidence/population.ts` on a private daemon of the binary of `main` (`GRADE/430/p1b/population-before-main-1.log`) and `GRADE/430/p1b/probe.test.ts` in the editor of the tests, on the code of `main` (`GRADE/430/p1b/probe-main-1.log`). `GRADE/430/p1b/tools/make-fixture.py` writes what they read into `test/fixtures/help-430/without-docstring-of-main.json` and `test/fixtures/help-430/callables-of-main.json`; given the two readings of 2026-12-09, it writes the two files of that day byte for byte.

## 1. Goal

The call `(callable-command-details)` lists no name whose `documentation` is empty. Each line is true to the function it names, and was read a second time by a reader that is not its writer before it landed.

## 2. What happens today

| The count on `main` `0c774211` | On the daemon | In the editor of the tests |
|---|---|---|
| Callables in `(callable-command-details)` | 1673 | 1563 |
| Callables whose `documentation` is empty | 769 | 731 |
| … of a module (15 modules) | 84 | 83 |
| … of TypeScript | 685 | 648 |
| … bound to a key: by the bare cell `(name)`, or named in a form that a key runs | 11 by a cell, 40 in all | the same 40 |
| … that are commands | 2 | 2 |

- The 38 names of the daemon that the editor of the tests does not have are the runner of the tests (`trt-*`, `should-have-been-called`, `should-have-been-called-times`), its primitives of coverage (`coverage-*`) and the nine `workspace-*`.
- The two commands are `split-window-below` and `split-window-right`: the names that a command of T-Lisp and a function of TypeScript share (#419, decision 9).
- A function of TypeScript cannot carry a docstring. Its line is empty unless the hand-written table has an entry for its name (`src/editor/api/documentation.ts`; since #429 the list reads the table as the page does, by `docstringOf`).
- A function of a module carries no docstring when its `defun` has none.

## 3. The rule

### 3.1 Where a docstring lives

- **A function of TypeScript:** an entry in the hand-written table, as the eleven of #429. The entry has a name, a category, a signature, a description of one line that ends with a period, at least one example that is a call of the name, related names and the type `function`. The table keeps one list per family of functions in its own file under `src/editor/api/documentation/`, and `documentation.ts` reads them all; nothing else of the table changes.
- **A function of a module:** a docstring in its own `defun`, as the other functions of the modules do. Nothing else of the module changes.

### 3.2 What a description says

It says what the code does: what the function answers, what each argument is, what happens at the boundaries (no argument, an empty text, the first or the last line, a name that is not there), and what the status line says when the function says something there. Its first sentence says what the function does. It does not say what the function could do, should do, or does in another editor. It names no function that is not in the editor.

### 3.3 How a docstring is written, and how it is checked

Two agents, in two contexts, for every name:

1. **The writer** reads the definition of the function, what it calls, and the tests of the tests tree that name it. It writes the docstring and, for each sentence, where the sentence comes from: lines of the code, or the title of a test. It writes down the probes it proposes: forms to evaluate in an editor, each with the answer the description says.
2. **The second reader is codex** (since 2026-12-10; below). It gets the name, where it is defined and the docstring, and none of the notes of the writer. It reads the code and the tests, judges each sentence (`true`, `false`, or `unsure`, with what it read: the lines of the code and the files of the tests, or that no test names the function), and says what is wrong.
3. A docstring with a sentence `false` or `unsure` is written again and read again by a reader in a new context, until every sentence is `true`. A sentence `unsure` that a probe finds true as written is not changed.
4. The probes are evaluated once by the tab, behind the guard, in one run per piece: a probe whose answer is not the answer the description says is a `false` sentence.

The files are under `GRADE/430/checks/<piece>/`: what each reader was shown (`<batch>.proposed-<n>.json`), its verdict (`<batch>.reader-<n>.json`: each sentence with `true`, `false` or `unsure` and its evidence) and, for each name, the entry as it lands, with the label of the reader that made it true (`<batch>.final.json`). Section 6 holds the record of each piece: for each name, where it is defined, the tests the second reader read, and after how many readings it was true. `python3 GRADE/430/tools/piece.py final <piece> <batch>` must answer 0 for each batch before the record is made: it reads the last verdict of each name and checks that every sentence is `true`, that the sentences of the reader are the description, that the signature, the examples, the related names and the category are approved, that the tests read are named or their absence is said, and that the label of the reader is not the label of the writer. `python3 GRADE/430/tools/piece.py record <piece>` then makes those checks again for every batch, checks that every name of the piece has its entry and that the table says what the final files say, and writes the record from those files. The labels are written in the files by the agents and by the tab: the scripts compare labels; they cannot prove that two labels are two contexts.

**The second reader is codex** (the decision of the user of 2026-12-10: codex reads every docstring against its code before the first grading round). Before that decision the second reader was an agent in a context of its own, on the same model as the writer; the grader, who is another model, then found one sentence false in each of the first three rounds, and none of the 71 readings had seen the three (section 5). So since 2026-12-10 step 2 is made by codex and not by an agent of the model of the writer:

- Codex runs read-only in this worktree, in READS small enough for its budget (six names at most). It gets the name, where the writer says the function is defined, and the entry, and none of the notes of the writer (`GRADE/430/p1b/read-prompt-<k>.txt`).
- It reads the code and the tests and judges each sentence `true`, `false` or `unsure`, with the place it checked (the lines of the code, the title of a test); for a `false` sentence it writes the true sentence when it can. Its answer is `GRADE/430/p1b/read-<k>.json`; the document of the read, `GRADE/430/p1b/read-<k>.md`, is written from that answer by a script and from nothing else.
- A sentence codex marks `false` is replaced (by its true sentence, or by a sentence the tab writes from the code and a probe), and the name is read again by codex in a later read. A sentence codex marks `unsure` is one that reading cannot settle: the tab evaluates a probe on a live editor behind the guard and gives the answer to the next read; the sentence stays when the probe agrees with it and is written again when it does not. A true sentence of codex is a claim like any other: the tab probes it before it lands.
- The reads go on until a read marks nothing false. The writer of a sentence is not its reader: a sentence written again is read again by codex in a read of its own.

For a read of codex the label of the reader is `codex-read-<k>`: the verdict is `GRADE/430/checks/<piece>/<batch>.reader-<n>.json`, the text it read is `<batch>.proposed-<n>.json`, and both hold the names of that read.

### 3.4 The order, and the pieces

Decision 5 gives the order: those bound to a key first, then module by module, in the order of the list of M-x. The phase is 769 docstrings on `main` `0c774211` (767 on `790e6579`): too many for one reading by the grader (the grader stops at about 60 000 tokens). So it is landed in pieces that each mean something on their own, each with its own count of ten rounds and its own landing at 9, by the rule of the user for every grading loop (docs/learnings.md, "two rules of the user for every grading loop"). The first piece is on the branch `issue-430-p1b` (the commits of `issue-430` on the `main` of 2026-12-10); each next one is on `issue-430-p<k>` from the `main` of that moment.

| The piece | What it holds | The names | Its branch |
|---|---|---|---|
| 1 | Every callable bound to a key, by a cell or by a form. Functions of TypeScript. | 38 | `issue-430`, then `issue-430-p1b` |
| 2 and the next | The functions of the modules, module by module, in the order of the first appearance of the module in the list of M-x. | 84 | `issue-430-p2`, … |
| then | The other functions of TypeScript, by the file that defines them, in pieces of about 130. | 647 | `issue-430-p<k>` |

The two names of #419 are in none of them (decision 9): after the last piece M9 reads 2, not 0.

## 4. Completion Criteria

Each criterion is a test in `test/unit/docstrings-430.test.ts` unless it says otherwise. `PIECES` is `test/fixtures/help-430/pieces.json`: the names of each piece, as they are written. `MAIN` is `test/fixtures/help-430/without-docstring-of-main.json`.

- **S-1 M9, in the editor of the tests.** The callables of `(callable-command-details)` whose `documentation` is empty are exactly: the 731 names of `MAIN.fixture`, less every name of `PIECES`. So no piece documents a name outside the population, and no name of the population is left out; after the last piece the two names of #419 remain, and they alone (`MAIN.fixture` is in `without-docstring-of-main.json`).
- **S-2 Each name of a piece has its line, and the list and the page agree.** For each name of `PIECES`: `documentation` of the list is not empty, has one line, and ends with a period; it is the first line of `docstring` of `(describe-function-data "name")`, and that page does not say `No documentation available`. For a function of a module: the page says `from module <its module>`, so the page is that function's. For a function of TypeScript: the page says no module.
- **S-3 An entry of the table for each function of TypeScript.** For each name of `PIECES` that is a function of TypeScript: `getDocumentation` answers an entry; its `name` is the name; its `category` is one of the categories of the table, which are the twelve of `main` and the ones the pieces add (`test/fixtures/help-430/categories.json`) and no other; its `signature` begins with `(<name>` and ends with `)`; its `description` is one line that ends with a period; every example reads as one form, a list whose first element is the symbol of the name (read by the parser, never evaluated); every name of `related` is a callable of a daemon of `main` (`test/fixtures/help-430/callables-of-main.json`) or of the editor of the tests, is not the name of its own entry, and is written once; its `type` is `function`.
- **S-2 The limit, by decision 7 of RFC-052.** A function defined again under the name of a piece shows the docstring of the new definition in the list and on the page, and the page keeps the block of the table (its description, its examples, its related names) under that docstring; defined again without a docstring, it shows the description of the table in both. That is the page of every name of the table on `main` (`describe-function-data`, `describe-ops.ts`), not a path of this issue: the test pins it with one name of the piece and with the names that were in the table before.
- **S-4 The keys.** For each name of `PIECES` bound to a key by the bare cell `(name)`: the entry of that key in `describe-mode-data` of its mode is the description of the name, and the page of that mode has the line `KEY  →  [(name)]  ; description`. The pages of the modes of the tests of #424, #425 and #428 differ from their record of `main` in these entries and in nothing else (`test/helpers/help-pages-430.ts` names each key).
- **S-5 The measure on a daemon, recorded.** `GRADE/430/evidence/population.ts` on a private daemon of the build of the piece: the callables whose `documentation` is empty are `769` less the names of `PIECES`; after the last piece, the two names of #419 and no other. With the same call on the binary of `main`: 769 (the "before").
- **S-6 The record of the checks.** `python3 GRADE/430/tools/piece.py final <piece> <batch>` answers 0 for each batch, and `python3 GRADE/430/tools/piece.py record <piece>` answers 0: every name of the piece has a final entry whose last verdict is `true` by a reader whose label is not the label of the writer of the text it read, each sentence is `true`, the tests read are named or their absence is said; and the table says what the final files say. What the scripts do not prove is in 3.3.
- **S-7 The probes.** Every probe of a piece was evaluated behind the guard, one run a file (`GRADE/430/probes-<piece>-<n>.test.ts`, its log `GRADE/430/probes-p<n>.log`, its answers `probes-<piece>-<n>.out`). The tab read each answer against the expectation of its probe and the description of its name: its verdict is `GRADE/430/checks/<piece>/probes.verdict.json`, one line a probe. A probe that cannot be evaluated without touching the machine (a process, the network, a file outside the private folder) is not proposed; the file names those and says why.

## 5. Piece 1: the 38 names bound to a key

The 40 callables of `main` that a key runs, by its bare cell or by a form, less the two names of #419. All are functions of TypeScript. Their entries are in eight files under `src/editor/api/documentation/`, one per family: `motions.ts` (16), `windows.ts` (5), `visual.ts` (5), `editor.ts` (8), `search.ts`, `folding.ts`, `strings.ts`, `eval.ts` (1 each). `documentation.ts` reads the eight after the sixty-one entries that were there on `main` `0c774211` (sixty on `790e6579`). No primitive and no binding changes.

**The categories.** The piece adds two to the twelve of `main`: `fold` (`fold-open`) and `string` (`downcase`). No category of `main` fits a fold primitive or a string function. The other 36 take a category of `main`: `cursor` (16), `editor` (7), `window` (5), `editing` (5), `eval`, `keymap`, `search`.

**The readings** (`GRADE/430/checks/p1/`, section 6): four writers, each in a context of its own, wrote the 38 docstrings (222 sentences); each docstring was then read by a reader in a context of its own, without the notes of its writer. There were 71 readings. The 38 first readings: 30 true, 8 with a false sentence. A docstring with a false sentence was written again, each false sentence replaced by the sentence its reader said was true, and read again in a new context; the six motions of a line, to which the tab added one sentence, were read a second time too. The grading found two sentences that no reading had seen: after round 1, `set-prefix` (the count read by `prefix-numeric-value` when it is 0): replaced by the sentence of the coach, proved by a probe, read a fourth time; after round 2, `editor-handle-space` (it said what the next key does, and the handler answers some keys before that lookup): two sentences narrowed, one added, proved by keys sent to the editor of the tests, read twice more (the first of the two found one more sentence too wide: a key that only starts a longer sequence does not say `Unbound key`). The class of round 2, a description that says what a key or a command that calls the function does, was then read as a class: one reader traced the key paths of the ten other descriptions that speak of one (`GRADE/430/checks/p1/keys.reader-1.json`): ten true. So 33 readings followed the first ones: in the end 20 docstrings are true as first written, 12 after one rewrite, 6 after two or more.

**A reader can be wrong.** In the first reading of `word-previous` the reader judged two sentences false and wrote two others. Probes showed that the two sentences of the writer were true and the two of the reader false (`GRADE/430/probes-p1-6`, `-7`). The second reading judged the sentences of the first reader false too. So a sentence of a reader is never landed on its own: it is read again by a reader in a new context, and probed where a probe is possible.

**The probes** (`GRADE/430/checks/p1/probes.verdict.json`, by `GRADE/430/tools/probes-verdict.py`): 282 forms and sequences of keys evaluated in 11 runs behind the guard, one fresh editor for each. 146 were proposed by the writers; the others were written by the tab with a witness form, for the facts the first run could not see (the number of a window, the count, the selection) and for every sentence written again. The tab read each answer against its expectation and the description: each agrees. Three names have no probe or a partial one, and the file says why (`shell` starts a process).

**Seen on the way, not changed** (for the user; each was read, and probed where a probe exists):

- `word-previous` (the key `b`) goes to line 0, column 0 from a blank or from punctuation, and on an indented line stops on the indentation.
- `word-end` (the key `e`) does not move on a word of one character in the first column of a line.
- Only an ASCII letter is a word character: an accented letter is passed as punctuation by the eight motions.
- `isWordChar(undefined)` answers true (the regular expression reads the word `undefined`).
- `project-search` refuses a third argument, and `project-search-cmd` passes three: by reading, `SPC p s` always answers an error.
- `saveFile` never rejects: a save that fails or is refused ends with `File saved` on the status line.
- The handler of the command mode answers `Enter` and `Escape` itself; their bindings are not what the keys run.
- Those two exits of the command line never give the focus back to the buffer: `(editor-cursor-focus)` keeps answering `command` in the normal mode (seen by reading).
- `:marks` never says that no mark is set.
- `set-prefix` sets a count that `vim-count-consume` does not read.
- `page-down`, `page-up` and their halves move the cursor and never the viewport, although their comments say scroll.
- The fold primitives do not check the type of their argument; `fold-is-collapsed` answers the boolean `false`, not `nil`.
- `error` with one string puts the double quotes of the string in its message.
- An entry that was there before this phase is wrong: `buffer-create` is said to take an optional argument, and the primitive requires one. This phase checks the docstrings it writes, not the 904 that were there (1673 callables less 769).

## 6. The record of the checks

(per piece, written by `python3 GRADE/430/tools/piece.py record <piece>`, from the final files)

### Piece 1

<!-- record-p1 -->

### The record of piece 1

38 names. Written by one agent and read by another, in a context of its own, without the notes of the writer. The record is written by `GRADE/430/tools/piece.py record p1` from the final files under `GRADE/430/checks/p1/`, each checked again against the verdict of the reader that made it true.

| The name | Where it is defined | The tests the second reader read | The reading |
|---|---|---|---|
| `delete-other-windows` | `src/editor/api/window-ops.ts:569-593` | `window-focus-rebind.test.ts` | true at the first reading (reader `p1d-reader-1`) |
| `downcase` | `src/editor/tlisp-api.ts:1461-1465` | none names it | true at the first reading (reader `p1b-reader-1`) |
| `editor-enter-command-mode` | `src/editor/api/mode-ops.ts:152-163` | `mx-interactive-only.test.ts` | true at the first reading (reader `p1c-reader-1`) |
| `editor-execute-command-line` | `src/editor/api/bindings-ops.ts:63-157` | `search-navigation.test.ts`, `architecture-boundaries.test.ts` | written again after the reading 2, then true (reader `p1c-reader-3`) |
| `editor-exit-command-mode` | `src/editor/api/mode-ops.ts:165-176` | `test-core-bindings-split.test.ts`, `mx-interactive-only.test.ts` | true at the first reading (reader `p1c-reader-1`) |
| `editor-handle-space` | `src/editor/api/mode-ops.ts:179-189` | `spc-prefix-status.test.ts`, `core-bindings.test.ts`, `which-key-popup.test.ts`, `escape-leaves.test.ts` | written again after the reading 5, then true (reader `p1c-reader-6`) |
| `editor-set-mode` | `src/editor/api/mode-ops.ts:69-96` | `editor.test.ts`, `core-bindings.test.ts`, `shell-integration.test.ts` | true at the first reading (reader `p1c-reader-1`) |
| `error` | `src/tlisp/stdlib.ts:840-864` | `trt-self.test.tlisp`, `debugger-buffer.test.ts`, `tlisp-make-promise.test.ts`, `unwind-protect.test.ts` | true at the first reading (reader `p1b-reader-1`) |
| `fold-open` | `src/editor/tlisp-api.ts:1217-1224` | none names it | written again after the reading 1, then true (reader `p1b-reader-2`) |
| `half-page-down` | `src/editor/api/jump-ops.ts:319-362` | `jump-commands.test.ts` | written again after the reading 1, then true (reader `p1b-reader-2`) |
| `half-page-up` | `src/editor/api/jump-ops.ts:368-411` | `jump-commands.test.ts` | written again after the reading 1, then true (reader `p1b-reader-2`) |
| `line-first-column` | `src/editor/api/line-ops.ts:77-99` | `line-navigation.test.ts`, `jump-commands.test.ts` | true at the first reading (reader `p1b-reader-1`) |
| `line-next` | `src/editor/api/line-ops.ts:254-310` | `line-navigation.test.ts` | written again after the reading 1, then true (reader `p1b-reader-2`) |
| `line-previous` | `src/editor/api/line-ops.ts:191-248` | `line-navigation.test.ts` | written again after the reading 1, then true (reader `p1b-reader-2`) |
| `page-down` | `src/editor/api/jump-ops.ts:221-264` | `jump-commands.test.ts` | written again after the reading 1, then true (reader `p1b-reader-2`) |
| `page-up` | `src/editor/api/jump-ops.ts:270-313` | `jump-commands.test.ts` | written again after the reading 1, then true (reader `p1b-reader-2`) |
| `project-search` | `src/editor/api/project-ops.ts:86-130` | `project-ops.test.ts` | true at the first reading (reader `p1c-reader-1`) |
| `read-string` | `src/editor/tlisp-api.ts:1484-1489` | `markdown-spec-039.test.ts` | true at the first reading (reader `p1c-reader-1`) |
| `set-prefix` | `src/editor/editor.ts:1396-1402` | none names it | written again after the reading 3, then true (reader `p1c-reader-4`) |
| `shell` | `src/editor/api/shell-ops.ts:29-40` | `shell-integration.test.ts`, `pty.test.ts` | true at the first reading (reader `p1c-reader-1`) |
| `split-window` | `src/editor/api/window-ops.ts:124-216` | `window-splitting.test.ts`, `window-hygiene.test.ts`, `window-tree.test.ts`, `window-focus-rebind.test.ts` | true at the first reading (reader `p1d-reader-1`) |
| `symbol-at-point` | `src/editor/editor.ts:1246-1260` | `special-forms-428.test.ts`, `macro-page-428.test.ts` | written again after the reading 2, then true (reader `p1b-reader-3`) |
| `viewport-left-set` | `src/editor/api/jump-ops.ts:656-671` | `view-of-next-buffer-420.test.ts`, `selection-face-421.test.ts`, `search-face-422.test.ts` | true at the first reading (reader `p1b-reader-1`) |
| `visual-enter-block-mode` | `src/editor/api/visual-ops.ts:158-175` | `visual-mode-selection.test.ts`, `visual-block.test.ts` | true at the first reading (reader `p1d-reader-1`) |
| `visual-enter-char-mode` | `src/editor/api/visual-ops.ts:111-128` | `visual-mode-selection.test.ts`, `editor-instance-isolation.test.ts`, `mx-interactive-only.test.ts` | true at the first reading (reader `p1d-reader-1`) |
| `visual-enter-line-mode` | `src/editor/api/visual-ops.ts:133-153` | `visual-mode-selection.test.ts`, `indent-ops.test.ts`, `search-face-422.test.ts` | true at the first reading (reader `p1d-reader-1`) |
| `visual-exit` | `src/editor/api/visual-ops.ts:180-192` | `editor-instance-isolation.test.ts`, `selection-face-421.test.ts`, `test-core-bindings-split.test.ts`, `mx-interactive-only.test.ts` | true at the first reading (reader `p1d-reader-1`) |
| `visual-update-end` | `src/editor/api/visual-ops.ts:223-241` | `visual-block.test.ts`, `visual-case-ops.test.ts`, `indent-ops.test.ts`, `visual-mode-selection.test.ts` | written again after the reading 1, then true (reader `p1d-reader-2`) |
| `window-resize-height` | `src/editor/api/window-ops.ts:350-399` | `window-resizing.test.ts`, `window-stored-dims.test.ts`, `window-hygiene.test.ts` | written again after the reading 1, then true (reader `p1d-reader-2`) |
| `window-resize-width` | `src/editor/api/window-ops.ts:405-451` | `window-resizing.test.ts`, `window-stored-dims.test.ts`, `window-tree.test.ts` | written again after the reading 1, then true (reader `p1d-reader-2`) |
| `word-end` | `src/editor/api/word-ops.ts:734-788` | `word-navigation.test.ts`, `vim-operator-motion.test.ts` | written again after the reading 2, then true (reader `p1a-reader-3`) |
| `word-end-WORD` | `src/editor/api/word-ops.ts:898-945` | `word-navigation.test.ts` | true at the first reading (reader `p1a-reader-1`) |
| `word-next` | `src/editor/api/word-ops.ts:614-668` | `word-navigation.test.ts`, `visual-mode-selection.test.ts`, `jump-commands.test.ts`, `count-prefix.test.ts`, `edit-units.test.ts` | written again after the reading 1, then true (reader `p1a-reader-2`) |
| `word-next-WORD` | `src/editor/api/word-ops.ts:794-841` | `word-navigation.test.ts` | true at the first reading (reader `p1a-reader-1`) |
| `word-previous` | `src/editor/api/word-ops.ts:674-728` | `word-navigation.test.ts`, `vim-operator-motion.test.ts` | written again after the reading 2, then true (reader `p1a-reader-3`) |
| `word-previous-WORD` | `src/editor/api/word-ops.ts:846-893` | `word-navigation.test.ts` | true at the first reading (reader `p1a-reader-1`) |
| `word-previous-end` | `src/editor/api/word-ops.ts:950-997` | `word-navigation.test.ts` | written again after the reading 1, then true (reader `p1a-reader-2`) |
| `word-previous-end-WORD` | `src/editor/api/word-ops.ts:1002-1049` | `word-navigation.test.ts` | true at the first reading (reader `p1a-reader-1`) |
<!-- end-record-p1 -->

## 7. Open

- **Who the second reader is.** Decision 5 asks one check by a second reader. Here the second reader is an agent in a context of its own, on the same model as the writer, that gets none of the notes of the writer; codex reads a sample in each grading round. If the user wants codex to read each docstring, that is a count of about 50 runs of codex for the phase, in batches small enough for its budget.
- **The page cuts a long description.** A description is one line (636 characters on average in this piece, 2211 at most). The buffer `*Help*` does not wrap a line: on a terminal of 80 cells the page of a function and the page of a mode show about its first 70 characters (`GRADE/430/evidence/after/pages.txt`), as they do for the eleven entries of #429 and the sixty that were there. The list of M-x shows the first line, which begins with what the function does. Whether a description of the table should be written in short lines, as the docstrings of T-Lisp are, is not decided: RFC-052 (6.1) says that a line longer than the window is cut as today.
- **The block of the table under a redefinition.** By decision 7 the table speaks for a function defined again under the name of a piece when the new definition has no docstring, and the page keeps the block of the table under the docstring of the new definition when it has one (S-2). This is how the page treats every name of the table today. Whether the block should leave the page of a definition made live is for the user.
- **The categories of the table.** The table has twelve today. A family of primitives that fits none of them (a string, a file, a process) gets a category of its own; each piece names the ones it adds. The categories are on the page of a function (`Category: …`) and in `documentation-by-category`. The names of the new categories are not decided by the user: the user may rename them.
- **The two names of #419** (decision 9) stay without a line, so M9 reads 2 after the phase.
- **The functions that no test names.** On `main` `0c774211`, 264 of the 769 are named by no file under `test/` (`GRADE/430/p1b/index-main-0c774211.log`, read on a clean export of `src` and `test`). Their docstrings are checked against the code alone; the record of each piece says which they are. Whether tests are written for them is not decided here.
- **The five readers of a docstring that bypass the table** (on #429 and in SPEC-429, section 5): `apropos-command`, `apropos-documentation-search`, `describe-function-info`, `get-command-documentation`, `get-command-documentation-truncated` still answer for a function of TypeScript as they did. Not of #430.
