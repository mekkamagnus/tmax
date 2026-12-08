# SPEC-430: the missing docstrings, written by an agent and each one checked (RFC-052, phase 7)

**Status:** Proposed 2026-12-09. Issue: #430. The design is RFC-052 (`docs/rfcs/RFC-052-help-after-helpful.html`), section 6.6 and its measure M9 (section 9). Its decision is decision 5 of section 11, in the words of the issue:

> Beyond the commands, 84 functions of a module and 710 functions of TypeScript have no docstring. An agent writes them in a phase of its own, after the six phases. Each docstring is checked against the code and the tests of its function before it lands. The order: those bound to a key first, then module by module, in the order of the list of M-x.

And its measure:

> Every landed docstring is true to its function: one check by a second reader that reads the code and the tests, before it lands. A wrong docstring is worse than none.

Every number of section 2 is from `main` at `790e6579`, read on 2026-12-09 by two scripts behind the guard: `GRADE/430/evidence/population.ts` on a private daemon of the binary of `main` (`GRADE/430/population-before-3.log`) and `GRADE/430/probe.test.ts` in the editor of the tests (`GRADE/430/probe-main-2.log`). The names are kept in `test/fixtures/help-430/without-docstring-of-main.json`.

## 1. Goal

The call `(callable-command-details)` lists no name whose `documentation` is empty. Each line is true to the function it names, and was read a second time by a reader that is not its writer before it landed.

## 2. What happens today

| The count on `main` `790e6579` | On the daemon | In the editor of the tests |
|---|---|---|
| Callables in `(callable-command-details)` | 1669 | 1559 |
| Callables whose `documentation` is empty | 767 | 729 |
| … of a module (15 modules) | 84 | 83 |
| … of TypeScript | 683 | 646 |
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
2. **The second reader** gets the name, where it is defined and the docstring, and none of the notes of the writer. It reads the code and the tests, judges each sentence (`true`, `false`, or `unsure`, with what it read: the lines of the code and the files of the tests, or that no test names the function), and says what is wrong.
3. A docstring with a sentence `false` or `unsure` is written again and read again by a reader in a new context, until every sentence is `true`.
4. The probes are evaluated once by the tab, behind the guard, in one run per piece: a probe whose answer is not the answer the description says is a `false` sentence.

The verdicts are files under `GRADE/430/checks/<piece>/`. Section 5 of each piece is its record: for each name, where it is defined, the tests the second reader read, and whether the first reading found it true. The record is written by a script from the files (`GRADE/430/tools/record.py`) and compared with the files by the same script.

The second reader is an agent in a context of its own, on the same model as the writer. Codex reads a sample of each piece in the grading of that piece. Whether codex must read each one is a question for the user (section 7).

### 3.4 The order, and the pieces

Decision 5 gives the order: those bound to a key first, then module by module, in the order of the list of M-x. The phase is 767 docstrings: too many for one reading by the grader (the grader stops at about 60 000 tokens). So it is landed in pieces that each mean something on their own, each with its own count of ten rounds and its own landing at 9, by the rule of the user for every grading loop (docs/learnings.md, "two rules of the user for every grading loop"). The first piece is on the branch `issue-430`; each next one is on `issue-430-p<k>` from the `main` of that moment.

| The piece | What it holds | The names | Its branch |
|---|---|---|---|
| 1 | Every callable bound to a key, by a cell or by a form. Functions of TypeScript. | 38 | `issue-430` |
| 2 and the next | The functions of the modules, module by module, in the order of the first appearance of the module in the list of M-x. | 84 | `issue-430-p2`, … |
| then | The other functions of TypeScript, by the file that defines them, in pieces of about 130. | 645 | `issue-430-p<k>` |

The two names of #419 are in none of them (decision 9): after the last piece M9 reads 2, not 0.

## 4. Completion Criteria

Each criterion is a test in `test/unit/docstrings-430.test.ts` unless it says otherwise. `PIECES` is `test/fixtures/help-430/pieces.json`: the names of each piece, as they are written. `MAIN` is `test/fixtures/help-430/without-docstring-of-main.json`.

- **S-1 M9, in the editor of the tests.** The callables of `(callable-command-details)` whose `documentation` is empty are exactly: the 729 names of `MAIN.fixture`, less every name of `PIECES`, less the two names of #419. So no piece documents a name outside the population, and no name of the population is left out.
- **S-2 Each name of a piece has its line, and the list and the page agree.** For each name of `PIECES`: `documentation` of the list is not empty, has one line, and ends with a period; it is the first line of `docstring` of `(describe-function-data "name")`, and that page does not say `No documentation available`. For a function of a module: the page says `from module <its module>`, so the page is that function's. For a function of TypeScript: the page says no module.
- **S-3 An entry of the table for each function of TypeScript.** For each name of `PIECES` that is a function of TypeScript: `getDocumentation` answers an entry; its `name` is the name; its `category` is one that `documentation-categories` answers; its `signature` begins with `(<name>` and ends with `)`; its `description` is one line that ends with a period; every example is a call of the name; every name of `related` is a callable of the editor, is not the name of its own entry, and is written once; its `type` is `function`.
- **S-4 The keys.** For each name of `PIECES` bound to a key by the bare cell `(name)`: the entry of that key in `describe-mode-data` of its mode is the description of the name, and the page of that mode has the line `KEY  →  [(name)]  ; description`. The pages of the modes of the tests of #424, #425 and #428 differ from their record of `main` in these entries and in nothing else (`test/helpers/help-pages-430.ts` names each key).
- **S-5 The measure on a daemon, recorded.** `GRADE/430/evidence/population.ts` on a private daemon of the build of the piece: the callables whose `documentation` is empty are `767` less the names of `PIECES`; after the last piece, the two names of #419 and no other. With the same call on the binary of `main`: 767 (the "before").
- **S-6 The record of the checks.** `python3 GRADE/430/tools/record.py <piece>` answers 0: every name of the piece has a verdict file of a reader whose context is not the writer's, each sentence is `true`, the reader names what it read, and the record in section 5 of the piece is the one the files give.
- **S-7 The probes.** Every probe of a piece was evaluated in one run behind the guard (`GRADE/430/probes-<piece>.log`), and each answer is the answer its description names. A probe that cannot be evaluated without touching the machine (a process, the network, a file outside the private folder) is not proposed; the record of the piece says which names have no probe and why.

## 5. Piece 1: the 38 names bound to a key

(written with the piece)

## 6. The record of the checks

(per piece, written by `GRADE/430/tools/record.py`)

## 7. Open

- **Who the second reader is.** Decision 5 asks one check by a second reader. Here the second reader is an agent in a context of its own, on the same model as the writer, that gets none of the notes of the writer; codex reads a sample in each grading round. If the user wants codex to read each docstring, that is a count of about 50 runs of codex for the phase, in batches small enough for its budget.
- **The categories of the table.** The table has twelve today. A family of primitives that fits none of them (a string, a file, a process) gets a category of its own; each piece names the ones it adds. The categories are on the page of a function (`Category: …`) and in `documentation-by-category`. The names of the new categories are not decided by the user: the user may rename them.
- **The two names of #419** (decision 9) stay without a line, so M9 reads 2 after the phase.
- **The functions that no test names.** On `main`, 264 of the 767 are named by no file under `test/`. Their docstrings are checked against the code alone; the record of each piece says which they are. Whether tests are written for them is not decided here.
- **The five readers of a docstring that bypass the table** (on #429 and in SPEC-429, section 5): `apropos-command`, `apropos-documentation-search`, `describe-function-info`, `get-command-documentation`, `get-command-documentation-truncated` still answer for a function of TypeScript as they did. Not of #430.
