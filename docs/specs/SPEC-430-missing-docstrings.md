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

It says what the code does: what the function answers, what each argument is, what happens at the boundaries (no argument, an empty text, the first or the last line, a name that is not there), and what the status message says when the function says something there (the status message is the text the screen shows on the row above the status line; the status line itself shows the mode). Its first sentence says what the function does. It does not say what the function could do, should do, or does in another editor. It names no function that is not in the editor.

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
- The reads go on until a read marks nothing false. The writer of a sentence is not its reader: a sentence written again is read again in a read of its own.

**The verifier while codex is away** (the word of the user of 2026-12-10: "work-queue-help should use claude/glm as the verifier until codex comes back online"). Codex answered its probe with its usage limit on 2026-12-10 (read 9 has no answer: `GRADE/430/p1b/read-9.log`). While that is so, the reader, the grader and the coach are a SEPARATE Claude session on `glm-5.4[1m]`, headless and read-only (`GLM-VERIFIER.sh <prompt file> <output file>`, a fresh session for each run). It gets the prompt written for that step; it cannot write, run a test or open a socket, and the tab runs every probe behind the guard as for codex. At each new step codex is probed once, and its first `OK` makes it the verifier again. Every document of a read, a round or a coach names its verifier. A reader on the model of the writer passed false sentences before (section 5): so a sentence that `glm-5.4[1m]` marked `true` is read again by codex, once and in batches, before the grading round 1 if codex is back by then (a rule of the lead).

For a read the label of the reader in the files is `codex-read-<k>`, or `glm-read-<k>` for a read made while codex was away: the verdict is `GRADE/430/checks/<piece>/<batch>.reader-<n>.json`, the text it read is `<batch>.proposed-<n>.json`, and both hold the names of that read.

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
- **S-5 The measure on a daemon, recorded.** `GRADE/430/p1b/evidence/population.ts` on a private daemon of the build of the piece: the callables whose `documentation` is empty are `769` less the names of `PIECES`; after the last piece, the two names of #419 and no other. With the same call on the binary of `main`: 769 (the "before").
- **S-6 The record of the checks.** `python3 GRADE/430/tools/piece.py final <piece> <batch>` answers 0 for each batch, and `python3 GRADE/430/tools/piece.py record <piece>` answers 0: every name of the piece has a final entry whose last verdict is `true` by a reader whose label is not the label of the writer of the text it read, each sentence is `true`, the tests read are named or their absence is said; and the table says what the final files say. For the reading by codex: `python3 GRADE/430/p1b/tools/codex-read.py state` answers 0 (the drafts, the final files and the table say the same thing for every name) and `python3 GRADE/430/p1b/tools/codex-record.py --check` answers 0 (every name of the piece has a read of codex whose verdict is `true` on the text that is in the table). What the scripts do not prove is in 3.3.
- **S-7 The probes.** Every probe of a piece was evaluated behind the guard, one run a file (`GRADE/430/probes-<piece>-<n>.test.ts`, its log `GRADE/430/probes-p<n>.log`, its answers `probes-<piece>-<n>.out`). The tab read each answer against the expectation of its probe and the description of its name: its verdict is `GRADE/430/checks/<piece>/probes.verdict.json`, one line a probe. A probe that cannot be evaluated without touching the machine (a process, the network, a file outside the private folder) is not proposed; the file names those and says why. The probes of 2026-12-10, for every sentence written again after a read of codex, are `GRADE/430/p1b/probes-*.json`, run by `GRADE/430/p1b/probes-of.test.ts` (one fresh editor a probe): a probe states the values its witness forms and the cursor should answer, derived from the code and from the sentence before the run, and the out file says `AGREES` or `DIFFERS` for each. A run that reaches its time limit is written as a hang.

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

**Seen on the way by the reading of codex (2026-12-10), not changed** (for the user; each was probed on a live editor unless it says "by reading"):

- `word-previous-WORD` (the key `B`) never looks at the character just before the cursor: from the first or the second character of a WORD the cursor goes to the WORD before it, and from whitespace right after a WORD of one character that WORD is skipped (`GRADE/430/p1b/probes-word-previous-WORD.out`).
- `word-previous-end` and `word-previous-end-WORD` (`ge`, `gE`) land, from inside a word, on the character two characters to its left, which is not the end of a word (`GRADE/430/p1b/probes-lines-and-characters.out`).
- The ten motions of the piece that take a count accept a count of infinity, or one above 2^53, and never return: the loop that counts has no exit (`GRADE/430/p1b/probes-hang-1.log`: the run reached its limit of 40 seconds; the same form with a small count returns).
- The default binding of `i` in the normal mode enters the insert mode, but a binding of higher priority wins: in Info, `i` opens the prompt of a node (`test/unit/major-mode-key-precedence.test.ts`; by reading).
- `editor-execute-command-line` with `wq` answers the signal that quits before the save has ended, and also when the save is refused (by reading, `src/editor/api/bindings-ops.ts:96-116`).
- A function that sets a status MESSAGE does not write the status line: the screen shows the message on the row above the status line, and the status line shows the mode, the file and the position of the cursor (`src/client/tui-client.ts:146-160`, `src/frontend/render/status-line.ts`). Ten sentences of six names of this piece said "the status line" for a message; they say the status message now. The entries that were in the table before this phase say it too (for example in `src/editor/api/documentation/editor.ts`): they are not checked by this phase.
- `(fold-open nil)` acts on line 0, `(fold-open t)` on line 1 and `(fold-open "2")` on line 2: the argument is read with `Number` and its kind is not checked (by reading, `src/editor/tlisp-api.ts:1219`).
- After `SPC x` the prefix of SPC is no longer active (`editor-space-prefix-active-p` answers `false`): `x` is a prefix of the next level (`GRADE/430/p1b/probes-status.out`).

<!-- record-p1-codex -->

**The reading by the verifier (2026-12-10; the decision of the user of that day: codex reads first).** codex made 8 reads and `glm-5.4[1m]`, headless and read-only, made the reads 10 to 16 while codex answered its probe with its usage limit (the word of the user of 2026-12-10). This paragraph and this table are written by `GRADE/430/p1b/tools/codex-record.py` from the documents of the reads (`GRADE/430/p1b/read-<k>.md`, each written from the answer of the verifier `read-<k>.json`, and each naming its verifier) and from the files of the record; every number is counted there. So far: 15 reads; 38 of the 38 names read; 78 readings of a name; 499 sentences judged. The verifier marked 37 sentences `false` and 1 `unsure`. For 37 of them it wrote the true sentence and for 0 it wrote none; each sentence `false` was replaced (by the sentence of the verifier, or by a sentence the tab wrote from the code when it wrote none or had left true words out: a bullet below says which text is whose) and was probed on a live editor by the tab before it was read again. A run of codex used 76144 to 125110 tokens (the runs of glm do not say).
- The names whose last read says `true`, whose text did not change since, and whose text is in the table: **38 of 38**; not read yet: 0; read `true` and written again after that read, to close a class that another name showed: 0; read `true` and waiting only for the table, because another name of their batch is not true yet: 0; whose last read is not `true`: 0 ()
- Who wrote the text of each name as it stands in the drafts: the text of its writer unchanged for 8 names; written again by the tab on 2026-12-09, in the first count, for 5; the true sentences of the verifier in place of the false ones for 15 (`editor-enter-command-mode`, `fold-open`, `line-next`, `line-previous`, `set-prefix`, `visual-enter-char-mode`, `visual-enter-line-mode`, `visual-update-end`, `window-resize-height`, `window-resize-width`, `word-end-WORD`, `word-next-WORD`, `word-previous-WORD`, `word-previous-end`, `word-previous-end-WORD`); a sentence written by the tab on 2026-12-10 from the code and a probe for 10 (`editor-execute-command-line`, `editor-handle-space`, `editor-set-mode`, `error`, `read-string`, `shell`, `visual-enter-block-mode`, `word-end`, `word-next`, `word-previous`).
- The reads in which the verifier marked no sentence false: read 3, read 6, read 10, read 11, read 15, read 16 (the reads go on until a read marks nothing false; a read that holds only names written again and marks nothing false ends them).

| The read | The verifier | The names | Tokens | Sentences: true / false / unsure |
|---|---|---|---|---|
| 1 | codex | 6 | 117782 | 51 / 2 / 0 |
| 2 | codex | 6 | 114681 | 27 / 10 / 0 |
| 3 | codex | 5 | 76144 | 19 / 0 / 0 |
| 4 | codex | 5 | 111620 | 30 / 5 / 0 |
| 5 | codex | 6 | 104454 | 37 / 4 / 0 |
| 6 | codex | 5 | 125110 | 35 / 0 / 0 |
| 7 | codex | 6 | 124147 | 24 / 6 / 0 |
| 8 | codex | 5 | 98402 | 42 / 2 / 0 |
| 10 | glm-5.4[1m], headless | 6 | – | 41 / 0 / 1 |
| 11 | glm-5.4[1m], headless | 5 | – | 35 / 0 / 0 |
| 12 | glm-5.4[1m], headless | 5 | – | 20 / 5 / 0 |
| 13 | glm-5.4[1m], headless | 3 | – | 17 / 1 / 0 |
| 14 | glm-5.4[1m], headless | 5 | – | 24 / 2 / 0 |
| 15 | glm-5.4[1m], headless | 5 | – | 32 / 0 / 0 |
| 16 | glm-5.4[1m], headless | 5 | – | 27 / 0 / 0 |

| The name | The reads | The verdict of each read | The sentences written again between two reads |
|---|---|---|---|
| `delete-other-windows` | 11 | true | — |
| `downcase` | 7 | true | — |
| `editor-enter-command-mode` | 5, 10, 15 | false, true, true | 1, 0 |
| `editor-execute-command-line` | 5, 10, 15 | false, true, true | 2, 4 |
| `editor-exit-command-mode` | 5 | true | — |
| `editor-handle-space` | 5, 16 | true, true | 3 |
| `editor-set-mode` | 5, 10, 15 | false, true, true | 1, 1 |
| `error` | 7, 10, 16 | false, true, true | 2, 1 |
| `fold-open` | 12, 14 | false, true | 1 |
| `half-page-down` | 3 | true | — |
| `half-page-up` | 3 | true | — |
| `line-first-column` | 2 | true | — |
| `line-next` | 2, 4, 6 | false, false, true | 1, 1 |
| `line-previous` | 2, 4, 6 | false, false, true | 1, 1 |
| `page-down` | 3 | true | — |
| `page-up` | 3 | true | — |
| `project-search` | 5 | true | — |
| `read-string` | 7, 16 | true, true | 1 |
| `set-prefix` | 7, 10 | false, true | 3 |
| `shell` | 7, 10, 13 | false, unsure, true | 1, 1 |
| `split-window` | 11 | true | — |
| `symbol-at-point` | 7 | true | — |
| `viewport-left-set` | 3 | true | — |
| `visual-enter-block-mode` | 12, 15 | false, true | 2 |
| `visual-enter-char-mode` | 12, 14 | false, true | 1 |
| `visual-enter-line-mode` | 12, 15 | false, true | 1 |
| `visual-exit` | 13 | true | — |
| `visual-update-end` | 13, 14 | false, true | 1 |
| `window-resize-height` | 11, 14, 16 | true, false, true | 1, 1 |
| `window-resize-width` | 12, 14, 16 | false, false, true | 1, 1 |
| `word-end` | 1, 8 | true, true | 1 |
| `word-end-WORD` | 1, 8, 11 | true, false, true | 1, 1 |
| `word-next` | 1, 8 | true, true | 1 |
| `word-next-WORD` | 1, 8, 11 | true, false, true | 1, 1 |
| `word-previous` | 1, 8 | true, true | 1 |
| `word-previous-WORD` | 1, 2, 4, 6 | false, false, false, true | 5, 2, 1 |
| `word-previous-end` | 2, 4, 6 | false, false, true | 3, 1 |
| `word-previous-end-WORD` | 2, 4, 6 | false, false, true | 3, 1 |

The sentences the verifier marked `false`, in the order of the reads:

| The read | The name | The sentence, as it was read | What the code does, by the verifier |
|---|---|---|---|
| 1 | `word-previous-WORD` | Move the cursor back to the first character of the run of non-whitespace characters (a WORD, punctuation included) found at or before the character that precedes the cursor, and answer nil. | On the same line the helper decrements the column and then examines currentColumn - 1, so it skips the character immediately preceding the cursor. |
| 1 | `word-previous-WORD` | So from inside a WORD the cursor stops at its first character, and from its first character, or from whitespace, at the first character of the WORD before. | In "foo bar", column 5 (the second character of bar) moves to column 0 rather than 4; in "aa b c", the whitespace at column 4 also moves to column 0, skipping b. |
| 2 | `word-previous-end` | Move the cursor to the nearest word character (an ASCII letter, a digit or an underscore) at or to the left of the character two columns before the cursor, and answer nil. | The scanner steps back two characters, whose UTF-16 column widths can exceed one, rather than two columns. |
| 2 | `word-previous-end` | So from the first character of a word the cursor lands on the last character of the word before, punctuation passed over, and from inside a word on the character two columns to its left, or on the last character of the word before when the cursor is on the second character of its word. | Inside a word the landing is two characters to the left, which need not be two UTF-16 columns. |
| 2 | `word-previous-end` | The optional argument COUNT is the number of word ends to move to; without it the cursor moves once, and with 0 it does not move. | COUNT repeats the scanner, which can land inside a word rather than at its end; a positive fractional count also produces a whole extra iteration. |
| 2 | `word-previous-end-WORD` | Move the cursor to the nearest character that is not whitespace at or to the left of the character two columns before the cursor, and answer nil. | The search starts two characters back, rather than two UTF-16 columns back. |
| 2 | `word-previous-end-WORD` | So from the first character of a WORD (a run of characters that are not whitespace, punctuation included) the cursor lands on the last character of the WORD before, and from inside a WORD on the character two columns to its left, or on the last character of the WORD before when the cursor is on the second character of its WORD. | The interior landing is two characters to the left, which need not be two UTF-16 columns. |
| 2 | `word-previous-end-WORD` | The optional argument COUNT is the number of WORD ends to move to; without it the cursor moves once, and with 0 it does not move. | COUNT repeats a scanner that can land inside the current WORD, and positive fractional counts are rounded up by the loop. |
| 2 | `word-previous-WORD` | Move the cursor to the first character of the WORD found by a search backward from two characters before the cursor on its line, or from the last character of the previous line when the cursor is in column 0 or 1, and answer nil (a WORD is a run of characters that are not whitespace, punctuation included: the character just before the cursor is not looked at). | Crossing to the previous line depends on being at character index 0 or 1, not UTF-16 column 0 or 1; after a multi-unit first character this can happen at a larger column. |
| 2 | `word-previous-WORD` | The optional argument COUNT is the number of WORDs to move; without it the cursor moves once, and with 0 it does not move. | COUNT counts scanner repetitions rather than distinct WORDs traversed, and positive fractional counts are rounded up by the loop. |
| 2 | `line-next` | Move the cursor down COUNT lines, one line when COUNT is not given, and put it on the first non-blank character of the line reached; the line stops at the last line of the buffer when COUNT goes past it. | The code accepts fractional numbers and loops once for every integer i below COUNT, so a positive fractional count moves ceil(COUNT) lines. |
| 2 | `line-previous` | Move the cursor up COUNT lines, one line when COUNT is not given, and put it on the first non-blank character of the line reached; the line stops at line 0 when COUNT goes past it. | A positive fractional COUNT is accepted and produces ceil(COUNT) loop iterations rather than COUNT lines. |
| 4 | `word-previous-WORD` | The optional argument COUNT repeats this backward search; without it the search runs once, a finite positive count is rounded up to a whole number of searches, and a count of 0 or less leaves the cursor in place. | A finite count greater than 2^53 never finishes because the loop counter stops increasing at 2^53. |
| 4 | `word-previous-end` | The optional argument COUNT repeats this backward search; without it the search runs once, a finite positive count is rounded up to a whole number of searches, and a count of 0 or less leaves the cursor in place. | A finite count greater than 2^53 never finishes because the loop counter stops increasing at 2^53. |
| 4 | `word-previous-end-WORD` | The optional argument COUNT repeats this backward search; without it the search runs once, a finite positive count is rounded up to a whole number of searches, and a count of 0 or less leaves the cursor in place. | A finite count greater than 2^53 never finishes because the loop counter stops increasing at 2^53. |
| 4 | `line-next` | Move the cursor down COUNT lines (a COUNT that is not a whole number is rounded up: 1.5 lines are two), one line when COUNT is not given, and put it on the first non-blank character of the line reached; the line stops at the last line of the buffer when COUNT goes past it. | Positive Infinity is accepted but never exits the loop, and a finite count greater than 2^53 also prevents termination because incrementing the loop counter eventually stops changing it. |
| 4 | `line-previous` | Move the cursor up COUNT lines (a COUNT that is not a whole number is rounded up: 1.5 lines are two), one line when COUNT is not given, and put it on the first non-blank character of the line reached; the line stops at line 0 when COUNT goes past it. | Positive Infinity is accepted but never exits the loop, and a finite count greater than 2^53 also prevents termination because incrementing the loop counter eventually stops changing it. |
| 5 | `editor-set-mode` | The key 'i' in normal mode uses it to enter insert mode. | The default binding does this, but a higher-priority binding can win: in Info, normal-mode i opens the node prompt instead. |
| 5 | `editor-enter-command-mode` | The key ':' runs it in normal mode. | This is the default binding, but normal-mode search and pending-state handlers can consume ':' before binding lookup. |
| 5 | `editor-execute-command-line` | 'marks' writes ':marks' and the table of the marks to the *Messages* buffer and says ':marks — see *Messages* buffer'; the table keeps its header line 'mark  line  col' when no mark is set, and ':marks — no marks set' is said only when the table could not be built (the editor has no way to evaluate T-Lisp, or (vim-marks-format) did not answer a string). | The fallback also occurs when the formatter answers an empty string, and the factory additionally requires a logging callback. |
| 5 | `editor-execute-command-line` | An empty command line does nothing. | An empty command still clears the command line, sets normal mode, sets buffer focus and answers an empty string. |
| 7 | `error` | When the first argument is a string that contains %s, %d or %% and there is a second argument, each %s is replaced by the next argument as text, each %d by that argument as a whole number (0 when it is not a number) and each %% by a % sign; a directive with no argument left becomes empty. | %d applies Math.floor rather than validating a whole number, so accepted non-finite numeric values produce Infinity, -Infinity or NaN. |
| 7 | `error` | When no handler catches the error, the command that ran it fails: the status line says the message and the message is written to *Messages*. | A message exactly equal to EDITOR_QUIT_SIGNAL is rethrown through the quit path before the normal status and message logging. |
| 7 | `shell` | Each call starts a new terminal. | Each call attempts a fresh spawn, but a spawn failure, such as an unusable working folder or SHELL program, prevents it from starting a terminal. |
| 7 | `set-prefix` | The keys j, k, w and e in normal mode read their count with vim-count-consume, which does not see this count. | The default bindings use the separate Vim count, but normal-mode handlers can consume these keys for a pending operation or dispatch an overriding binding before reaching those defaults. |
| 7 | `set-prefix` | set-prefix does not consume the count: it stays until a command resets it. | The stored count can also be overwritten without being reset, including by another set-prefix, count-set, or a typed Vim count digit. |
| 7 | `set-prefix` | In markdown mode the keys z 1 to z 6 call it with the level N, and markdown-fold-by-level then reads N with prefix-numeric-value. | These are normal-mode markdown bindings, and pending handlers or inner keymaps can intercept their keys before the bindings run. |
| 8 | `word-next-WORD` | When no WORD follows, the cursor stops on the last column of the last line (column 0 when that line is empty). | The final character index is translated to that character's starting UTF-16 offset: on the single line "e\u0301", the result is column 0 rather than the final code-unit column 1. |
| 8 | `word-end-WORD` | When nothing but whitespace follows, the cursor stops on the last column of the last line. | The fallback returns the start of the final character, so a final whitespace character with a combining mark, classified by its whitespace first code point, lands before the final UTF-16 column. |
| 12 | `fold-open` | Remove the fold that starts on LINE: the lines it hid are shown again, unless another fold still hides them (with the folds from line 0 to line 5 and from line 2 to line 4 closed, (fold-open 0) leaves the fold from line 2 to line 4, so lines 3 and 4 stay hidden), and fold-is-collapsed answers false for LINE (it prints as nil and is falsy, but it is not the value nil: (null X) and (eq X nil) answer nil for it). | The example and the first two clauses are true (hidden lines are the union of the ranges; {0 to 5, 2 to 4} minus 0 leaves 3 and 4 hidden). The last clause is not: (null X) and (eq X nil) answer the BOOLEAN false (createBoolean(false), type "boolean"), the same kind of value as X, not the value nil; it prints as nil, as X does. |
| 12 | `window-resize-width` | When a split that divides widths encloses the focused window, the window grows or shrinks by about DELTA columns inside that split, the other side of the split loses or gains the same columns, and the change stops when one of the two sides has 10 columns left. | The stop at 10 columns holds only when the split has 20 or more columns to divide: below that the bound is 0.5 on both sides, so the ratio is forced to 0.5 and the two sides are made equal (9 and 9 in a split of 19 columns, as a third side-by-side split in an 80-column terminal has), whatever DELTA is. |
| 12 | `visual-enter-char-mode` | The status line says '-- VISUAL --'. | The function sets the STATUS MESSAGE to '-- VISUAL --', and the screen draws that message on the echo row ABOVE the status line; the status line itself is drawn from the mode table only (it never reads the message) and shows '--VISUAL--', without the spaces, for every visual selection. |
| 12 | `visual-enter-line-mode` | The status line says '-- VISUAL LINE --'. | The function sets the STATUS MESSAGE to '-- VISUAL LINE --', and the screen draws that message on the echo row ABOVE the status line; the status line has one text for the visual mode, '--VISUAL--', and never shows LINE. |
| 12 | `visual-enter-block-mode` | The status line says '-- VISUAL BLOCK --'. | The function sets the STATUS MESSAGE to '-- VISUAL BLOCK --', and the screen draws that message on the echo row ABOVE the status line; the status line has one text for the visual mode, '--VISUAL--', and never shows BLOCK. |
| 13 | `visual-update-end` | The handler of the keys of the visual mode calls it after the command of each key mapped in the visual mode has run, except the key that follows a pending text object (i or a), which is sent to visual-dispatch-text-object without the call, and the default bindings of the motion keys of the visual mode (h, j, k, l, w, b, e, 0, $, G and others) end with a call to it. | The key that follows a pending text object goes to visual-dispatch-text-object without the call only when it is not Escape or C-g: those two fall through to their mapped command (visual-exit), after which the handler makes the call (visual-handler.ts:28, 42-48, 70-73); and a mapped command that THROWS (not one that answers an error, which only sets the status message) skips the call (visual-handler.ts:65-81). |
| 14 | `window-resize-width` | When a split that divides widths encloses the focused window, the window grows or shrinks by about DELTA columns inside that split, the other side of the split loses or gains the same columns, and the change stops when one of the two sides has 10 columns left; when that split has 20 columns or fewer to divide, its two sides are instead made equal, whatever DELTA is. | With an odd number of columns or fewer than 20 to divide the two sides are not equal: divideRect gives the first side floor(content / 2) and the second side the rest (19 columns to divide give 9 and 10, 15 give 7 and 8); every other part of the sentence is true to the lines read. |
| 14 | `window-resize-height` | When a split that divides heights encloses the focused window, the window grows or shrinks by about DELTA rows inside that split, the other side of the split loses or gains the same rows, and the change stops when one of the two sides has 3 rows left; when that split has 6 rows or fewer to divide, its two sides are instead made equal, whatever DELTA is. | With an odd number of rows or fewer than 6 to divide the two sides are not equal: divideRect gives the first side floor(content / 2) and the second side the rest (5 rows to divide give 2 and 3, 3 give 1 and 2); every other part of the sentence is true to the lines read. |

The sentences the verifier marked `unsure`:

| The read | The name | The sentence | Why reading could not settle it | The probe of the tab |
|---|---|---|---|---|
| 10 | `shell` | Each successful call starts a new terminal; a failure to spawn the program propagates as an error. | The first half is true (a new id and a new spawn per call; the id is put in the map only after spawn returns); the second half depends on Bun.spawn, which no line of the repository and no test shows: a throw AT the call is caught by the evaluator and becomes an evaluation error (evaluator.ts:2008-2016), a failure Bun reports later would leave the terminal registered and alive. | see the probes below |

The probes of the tab on 2026-12-10, evaluated behind the guard on a live editor (`GRADE/430/p1b/probes-of.test.ts`, one fresh editor a probe):

| The file | The probes | That agree with what was derived before the run | That differ |
|---|---|---|---|
| `GRADE/430/p1b/probes-count.out` | 80 | 80 | 0 |
| `GRADE/430/p1b/probes-editor.out` | 7 | 7 | 0 |
| `GRADE/430/p1b/probes-error-set-prefix.out` | 7 | 7 | 0 |
| `GRADE/430/p1b/probes-fold-open.out` | 12 | 0 | 0 |
| `GRADE/430/p1b/probes-hang.out` | 0 | 0 | 0 |
| `GRADE/430/p1b/probes-lines-and-characters.out` | 23 | 23 | 0 |
| `GRADE/430/p1b/probes-resize.out` | 5 | 5 | 0 |
| `GRADE/430/p1b/probes-shell.out` | 2 | 2 | 0 |
| `GRADE/430/p1b/probes-status.out` | 11 | 11 | 0 |
| `GRADE/430/p1b/probes-word-end-column.out` | 9 | 9 | 0 |
| `GRADE/430/p1b/probes-word-previous-WORD.out` | 22 | 22 | 0 |
<!-- end-record-p1-codex -->

## 6. The record of the checks

(per piece, written by `python3 GRADE/430/tools/piece.py record <piece>`, from the final files)

### Piece 1

<!-- record-p1 -->

### The record of piece 1

38 names. Written by one agent and read by a reader that is not its writer, without the notes of the writer. The record is written by `GRADE/430/tools/piece.py record p1` from the final files under `GRADE/430/checks/p1/`, each checked again against the verdict of the reader that made it true: the last verdict of every name is that of the verifier of its read (`codex-read-<k>`, or `glm-read-<k>` for a read made while codex was at its usage limit, by the word of the user of 2026-12-10; each document `GRADE/430/p1b/read-<k>.md` names its verifier). The readers of the record:`codex-read-2`, `codex-read-3`, `codex-read-5`, `codex-read-6`, `codex-read-7`, `codex-read-8`, `glm-read-10`, `glm-read-11`, `glm-read-13`, `glm-read-14`, `glm-read-15`, `glm-read-16`.

| The name | Where it is defined | The tests the last reader read | The reading |
|---|---|---|---|
| `delete-other-windows` | `src/editor/api/window-ops.ts:569-593` | `window-focus-rebind.test.ts` | true as first written; read again (reader `glm-read-11`) |
| `downcase` | `src/editor/tlisp-api.ts:1461-1465` | none names it | true as first written; read again (reader `codex-read-7`) |
| `editor-enter-command-mode` | `src/editor/api/mode-ops.ts:152-163` | `mx-interactive-only.test.ts`, `mode-leader-canary.test.ts` | written again after the verdict 10, then true (reader `glm-read-15`) |
| `editor-execute-command-line` | `src/editor/api/bindings-ops.ts:63-157` | `search-navigation.test.ts`, `architecture-boundaries.test.ts`, `mode-leader-canary.test.ts` | written again after the verdict 10, then true (reader `glm-read-15`) |
| `editor-exit-command-mode` | `src/editor/api/mode-ops.ts:165-176` | none names it | true as first written; read again (reader `codex-read-5`) |
| `editor-handle-space` | `src/editor/api/mode-ops.ts:179-189` | `spc-prefix-status.test.ts`, `spc-semicolon-mx.test.ts`, `mx-interactive-only.test.ts`, `core-bindings.test.ts` | written again after the verdict 11, then true (reader `glm-read-16`) |
| `editor-set-mode` | `src/editor/api/mode-ops.ts:69-96` | `migration-validation.test.ts`, `core-bindings.test.ts`, `editor.test.ts`, `shell-integration.test.ts` | written again after the verdict 10, then true (reader `glm-read-15`) |
| `error` | `src/tlisp/stdlib.ts:840-864` | `trt-self.test.tlisp`, `unwind-protect.test.ts`, `spc-semicolon-mx.test.ts` | written again after the verdict 11, then true (reader `glm-read-16`) |
| `fold-open` | `src/editor/tlisp-api.ts:1217-1224` | `markdown-commands.test.ts`, `markdown-spec-039.test.ts` | written again after the verdict 10, then true (reader `glm-read-14`) |
| `half-page-down` | `src/editor/api/jump-ops.ts:319-362` | `jump-commands.test.ts` | written again after the verdict 4, then true (reader `codex-read-3`) |
| `half-page-up` | `src/editor/api/jump-ops.ts:368-411` | `jump-commands.test.ts` | written again after the verdict 4, then true (reader `codex-read-3`) |
| `line-first-column` | `src/editor/api/line-ops.ts:77-99` | `line-navigation.test.ts`, `jump-commands.test.ts`, `count-prefix.test.ts`, `vim-bindings-smoke.test.ts` | true as first written; read again (reader `codex-read-2`) |
| `line-next` | `src/editor/api/line-ops.ts:254-310` | `line-navigation.test.ts` | written again after the verdict 6, then true (reader `codex-read-6`) |
| `line-previous` | `src/editor/api/line-ops.ts:191-248` | `line-navigation.test.ts` | written again after the verdict 6, then true (reader `codex-read-6`) |
| `page-down` | `src/editor/api/jump-ops.ts:221-264` | `jump-commands.test.ts` | written again after the verdict 4, then true (reader `codex-read-3`) |
| `page-up` | `src/editor/api/jump-ops.ts:270-313` | `jump-commands.test.ts` | written again after the verdict 4, then true (reader `codex-read-3`) |
| `project-search` | `src/editor/api/project-ops.ts:86-130` | `project-ops.test.ts` | true as first written; read again (reader `codex-read-5`) |
| `read-string` | `src/editor/tlisp-api.ts:1484-1488` | `markdown-spec-039.test.ts` | written again after the verdict 11, then true (reader `glm-read-16`) |
| `set-prefix` | `src/editor/editor.ts:1396-1402` | `count-prefix.test.ts` | written again after the verdict 8, then true (reader `glm-read-10`) |
| `shell` | `src/editor/api/shell-ops.ts:29-40` | `terminal-manager.test.ts`, `shell-integration.test.ts` | written again after the verdict 9, then true (reader `glm-read-13`) |
| `split-window` | `src/editor/api/window-ops.ts:124-216` | `window-splitting.test.ts`, `window-hygiene.test.ts`, `window-tree.test.ts`, `window-focus-rebind.test.ts`, `window-stored-dims.test.ts`, `window-resizing.test.ts` | true as first written; read again (reader `glm-read-11`) |
| `symbol-at-point` | `src/editor/editor.ts:1248-1262` | `special-forms-428.test.ts`, `macro-page-428.test.ts` | written again after the verdict 7, then true (reader `codex-read-7`) |
| `viewport-left-set` | `src/editor/api/jump-ops.ts:656-671` | `view-of-next-buffer-420.test.ts`, `search-face-422.test.ts`, `selection-face-421.test.ts` | true as first written; read again (reader `codex-read-3`) |
| `visual-enter-block-mode` | `src/editor/api/visual-ops.ts:158-175` | `visual-block.test.ts` | written again after the verdict 6, then true (reader `glm-read-15`) |
| `visual-enter-char-mode` | `src/editor/api/visual-ops.ts:111-128` | `visual-mode-selection.test.ts`, `indent-ops.test.ts` | written again after the verdict 5, then true (reader `glm-read-14`) |
| `visual-enter-line-mode` | `src/editor/api/visual-ops.ts:133-153` | `indent-ops.test.ts`, `selection-face-421.test.ts`, `search-face-422.test.ts` | written again after the verdict 6, then true (reader `glm-read-15`) |
| `visual-exit` | `src/editor/api/visual-ops.ts:180-192` | `editor-instance-isolation.test.ts`, `mx-interactive-only.test.ts`, `selection-face-421.test.ts` | true as first written; read again (reader `glm-read-13`) |
| `visual-update-end` | `src/editor/api/visual-ops.ts:223-241` | `visual-mode-selection.test.ts`, `visual-case-ops.test.ts`, `indent-ops.test.ts`, `visual-block.test.ts` | written again after the verdict 5, then true (reader `glm-read-14`) |
| `window-resize-height` | `src/editor/api/window-ops.ts:350-399` | `window-resizing.test.ts`, `window-stored-dims.test.ts`, `window-hygiene.test.ts` | written again after the verdict 7, then true (reader `glm-read-16`) |
| `window-resize-width` | `src/editor/api/window-ops.ts:405-451` | `window-resizing.test.ts`, `window-stored-dims.test.ts`, `window-tree.test.ts` | written again after the verdict 7, then true (reader `glm-read-16`) |
| `word-end` | `src/editor/api/word-ops.ts:734-788` | `word-navigation.test.ts`, `vim-operator-motion.test.ts`, `edit-units-causes.test.ts`, `edit-units.test.ts` | written again after the verdict 7, then true (reader `codex-read-8`) |
| `word-end-WORD` | `src/editor/api/word-ops.ts:898-945` | `word-navigation.test.ts` | written again after the verdict 8, then true (reader `glm-read-11`) |
| `word-next` | `src/editor/api/word-ops.ts:614-668` | `word-navigation.test.ts`, `visual-mode-selection.test.ts`, `jump-commands.test.ts`, `count-prefix.test.ts`, `edit-units-causes.test.ts`, `edit-units.test.ts` | written again after the verdict 7, then true (reader `codex-read-8`) |
| `word-next-WORD` | `src/editor/api/word-ops.ts:794-841` | `word-navigation.test.ts`, `edit-units-causes.test.ts` | written again after the verdict 8, then true (reader `glm-read-11`) |
| `word-previous` | `src/editor/api/word-ops.ts:674-728` | `word-navigation.test.ts`, `edit-units-causes.test.ts`, `edit-units.test.ts` | written again after the verdict 7, then true (reader `codex-read-8`) |
| `word-previous-WORD` | `src/editor/api/word-ops.ts:846-893` | `word-navigation.test.ts`, `character-units.test.ts` | written again after the verdict 6, then true (reader `codex-read-6`) |
| `word-previous-end` | `src/editor/api/word-ops.ts:950-997` | `word-navigation.test.ts`, `character-units.test.ts` | written again after the verdict 6, then true (reader `codex-read-6`) |
| `word-previous-end-WORD` | `src/editor/api/word-ops.ts:1002-1049` | `word-navigation.test.ts`, `character-units.test.ts` | written again after the verdict 6, then true (reader `codex-read-6`) |
<!-- end-record-p1 -->

## 7. Open

The reader of a docstring is decided (codex reads first: 3.3). What follows is not decided by the user; the three first are PROPOSALS, and the piece does what is decided and waits:

- **PROPOSAL — the page cuts a long description.** A description is one line (743 characters on average in this piece, 2390 at most). The buffer `*Help*` does not wrap a line: on a terminal of 80 cells the page of a function and the page of a mode show about its first 70 characters (`GRADE/430/p1b/evidence/after/pages.txt`), as they do for the eleven entries of #429 and the sixty-one that were there. The list of M-x shows the first line, which begins with what the function does. Whether a description of the table should be written in short lines, as the docstrings of T-Lisp are, is not decided: RFC-052 (6.1) says that a line longer than the window is cut as today.
- **PROPOSAL — the block of the table under a redefinition.** By decision 7 the table speaks for a function defined again under the name of a piece when the new definition has no docstring, and the page keeps the block of the table under the docstring of the new definition when it has one (S-2). This is how the page treats every name of the table today. Whether the block should leave the page of a definition made live is for the user.
- **PROPOSAL — the categories of the table.** The table has twelve today. A family of primitives that fits none of them (a string, a file, a process) gets a category of its own; each piece names the ones it adds. The categories are on the page of a function (`Category: …`) and in `documentation-by-category`. The names of the new categories, `fold` and `string`, are not decided by the user: the user may rename them.
- **The two names of #419** (decision 9) stay without a line, so M9 reads 2 after the phase.
- **The functions that no test names.** On `main` `0c774211`, 264 of the 769 are named by no file under `test/` (`GRADE/430/p1b/index-main-0c774211.log`, read on a clean export of `src` and `test`). Their docstrings are checked against the code alone; the record of each piece says which they are. Whether tests are written for them is not decided here.
- **The five readers of a docstring that bypass the table** (on #429 and in SPEC-429, section 5): `apropos-command`, `apropos-documentation-search`, `describe-function-info`, `get-command-documentation`, `get-command-documentation-truncated` still answer for a function of TypeScript as they did. Not of #430.
