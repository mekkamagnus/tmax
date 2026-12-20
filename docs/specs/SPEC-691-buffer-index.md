# SPEC-691 — a buffer index per major mode (#691)

Status: landed on main `234d7da9` on 2026-12-21, grade 9 at round 1 (glm-5.4[1m]); the heavy runs of the end
were made on `f54184c4` (the record, Evidence)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-691-buffer-index.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

`(buffer-index)` answers the named places of the current buffer by asking its major mode: the mode
names one function, `<mode>-index`, and `(buffer-index)` calls it. An entry carries its name, its
line and column, its kind or its level, and its children. Markdown gives its headings, from ONE
definition of "a heading" that the outline, the fold and the heading motions share: a `#` line
inside a fenced code block is a heading in none of them. The five languages the editor parses give
their definitions, read from the tree the editor already parsed. A mode that defines no index, a
buffer whose tree was never parsed and a buffer whose tree is older than its text, answer `nil`: that one answer is how every caller learns
that there is no index for this buffer. `(document-symbols)` stays as it is and says what it is.

What was measured to write this is in the record, under "Measured before round 1". Three measures
shape the piece: the parsers of code crash or never answer on most real files of this repository
(3 of 5 TypeScript files crash, 2 never answer in 30 s), so the index never starts a parse; a scan
of the lines in T-Lisp costs 94 ms on 10,000 lines where the same scan in TypeScript costs 0.9 ms,
so the scan lives in TypeScript; and a buffer of this editor has no change counter, so the index is
computed at each call and nothing is kept.

## Decisions of the user

One line by decision: the date, the label the user chose (quoted), where it was said. Nothing is
written here that the user did not decide.

- 2026-12-20: "file the index as it's own issue first. #690 waits for it" (the issue #691, its
  section "What is missing").
- 2026-12-20: "An entry holds: its name (the text a person reads), its place (line and column), its
  kind or its level, and its children (nested), so that a section holds its subsections and a
  module holds its functions." (the issue #691, the section "The piece": the word of the user made
  sharper by the lead; the issue asks that nesting be tried against a flat list and one be
  recommended: Q-3).
- 2026-12-20: "Prototype every choice an experiment can settle and recommend from what you saw."
  (the issue #691, the section "The piece").
- 2026-12-21 (about 02:10, through the dialog of the lead; written in `INDEX691-ORDER.md` at 02:26):
  "Rebuild at every call (Recommended)" — Q-2: the index is computed at each call, the scan in TypeScript.
- 2026-12-21 (the same dialog): "Nested, with levels (Recommended)" — Q-3: each entry holds its children
  and its level.
- 2026-12-21 (the same dialog): "Functions, types, tests (Recommended)" — Q-4: the definitions a person
  jumps to (functions, commands, types, classes, tests); variables and imports are left out until asked for.
  Built in the table of kinds below.
- 2026-12-21 (the same dialog): "1 but can we troubleshoot what's going on with the index parsing for
  code" — Q-6: `(buffer-index)` never starts a parse; it reads the tree the editor already parsed and
  answers `nil` when there is none. The second half is the piece #714 (the parsers of code), not this one.
- 2026-12-21 (the same dialog): "Leave it as it is (Recommended)" — Q-7: `(document-symbols)` stays as it
  is, with one line in its description that says what it is.
- 2026-12-21 (the same dialog): "The standard Markdown rule (Recommended)" — Q-8: a heading is a line with
  up to three spaces, then one to six hashes, then a space, a tab or the end of the line; not inside a
  fenced code block (a fence is a line with up to three spaces and three or more backticks or tildes,
  closed by a line of as many of the same character and nothing else); the name is the text after the
  hashes without the closing hashes. A heading written with a line of `=` or `-` under it is left out, as
  it is today.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `(buffer-index)` asks the major mode of the current buffer: a mode whose function `<mode>-index` exists gets its answer; a mode without one answers `nil`. No other function decides whether a buffer has an index. | `test/unit/buffer-index-691.test.ts`, rows "C-1" |
| C-2 | An entry is a hashmap with `name` (a string), `line` and `column` (numbers, from 0 as the rest of the API), `level` (a number, 1 at the top; in Markdown the number of its hashes), `children` (a list of entries); an entry of code has `kind` too (a string). | `test/unit/buffer-index-691.test.ts`, rows "C-2" |
| C-3 | On each of the ten real Markdown files the index has one entry by heading outside every fence, with the level of its hashes, and no entry for a line shaped like a heading inside a fence: 511 headings by the rule of the decision on Q-8 on the head of the measure, `58bcba7d` (the toggle of the measure gives the same 511; the files live, and main `ed05e8a4` gives 516: the rows compare every heading of every file with its reader and pin no sum, the record M-82), and 298 lines inside a fence that start a range of the fold today. Corrected from "809 headings" (the record, M-75): 809 is the number of lines shaped like a heading, 298 of them inside a fence. Corrected from "515 by the rule" (the record, M-80): the probe of M-75 opened no fence written with spaces before its marks; by the rule rightly read SPEC-022 has 44 headings, not 48. | `test/unit/buffer-index-691.test.ts`, rows "C-3" |
| C-4 | One definition of a heading: after the piece no site of the outline, of the fold and of the heading motions matches a heading with a regexp of its own (18 sites before, 0 after), and on every line of the ten files the outline, the fold and the motions agree with the index. | the census below; `test/unit/buffer-index-691.test.ts`, rows "C-4" |
| C-5 | The motions `] h`, `[ h`, `] H`, `[ H` and `g h` never land on a `#` line inside a fence (today the first of them lands on it in 27 of 27 tries), and use the levels of the index for the same level and the parent. | `test/unit/buffer-index-691.test.ts`, rows "C-5" |
| C-6 | On each sample file of each parsed language (TypeScript, Python, T-Lisp, C, Go) the index equals the named nodes of the tree the parser gives, by the table of kinds below, nested as the tree nests them. | `test/unit/buffer-index-691.test.ts`, rows "C-6" |
| C-7 | A buffer of code with no tree in the cache answers `nil`, and `(buffer-index)` starts no parse. | `test/unit/buffer-index-691.test.ts`, rows "C-7" |
| C-8 | A buffer of a language without a parser (JSON, CSS, shell, text, the scratch buffer) answers `nil`. | `test/unit/buffer-index-691.test.ts`, rows "C-8" |
| C-9 | `(document-symbols)` answers what it answers today (the bindings of the root scope, flat) and its description in the reference says so in one line. | `test/unit/buffer-index-691.test.ts`, row "C-9"; `test/unit/navigation-ops.test.ts` as it is |
| C-10 | On a file of 10,000 lines with 770 headings `(buffer-index)` answers in at most 10 ms (the median of 20 calls read by the clock of the editor). `(record)` | an entry of the record, judged once at the end |
| C-11 | The reference of T-Lisp has an entry for `buffer-index`, for `markdown-headings` and for `ast-definitions`; the manual of the editor says in one place how a mode declares its index. | `test/unit/tlisp-reference-469.test.ts`, `test/unit/tlisp-reference-469.test.ts` as they run on the new text |
| C-12 | Every new row is seen red on the code before its change, by name. `(record)` | an entry of the record, judged once at the end |
| C-13 | The end: the mutation run once; the full unit suite and the sweep once, under the lock; the failures compared with the baseline of main by name. `(record)` | the section Evidence of the record |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The table of kinds of code

What counts as a named place in code, by the language of the tree (Q-4). A node is kept when its
kind is in the column and it has a label; an entry holds the nodes kept among its own children and
their descendants down to the next kept node. A label the parser gives by itself is not a name: the
one it gives a function without a name (`lambda`, `fn`, `func-literal`, `generator`, `async`) and the
keyword that wraps a declaration of TypeScript (`const`, `let`, the `;` of a block of export). An
entry of code carries its `kind` as a string.

| Language | The nodes kept | The kind of the entry |
|---|---|---|
| TypeScript | `function`, `class`, `interface`, `type-alias`, `enum`; and a `variable` with a child `function` or `arrow-function` (`const f = function () {}`, `export const f = async () => {}`; the parser gives no node to an arrow without `async`: out of this piece) | the kind of the node; `function` for such a variable |
| Python | `function`, `class` | the kind of the node |
| T-Lisp | `function` (a defun and a defmacro: the parser gives both this kind; a deftest is a `call` for it) | the kind of the node |
| Go | `function`, `method`, `struct`, `interface` | the kind of the node |
| C | `function`; `struct`, `union`, `enum` with a body (a type named in a declaration is a node of the same kind without one); and a `variable` whose text begins with `typedef` (the shape the parser gives a typedef) | the kind of the node; `typedef` for such a variable |

Variables and imports are left out until asked for. The kinds are those the parsers of today give
(`src/syntax/ast/parsers/`), read on the trees of the samples (the record, M-70); where a parser
gives a kind that is not in this table, the node is passed and its descendants are read. The first
draft of this table named `type`, `namespace` and `module` for TypeScript and `typedef` for C: the
parser gives no node of those kinds (M-70), and the draft is corrected here before round 1.
One limit of the table (the record, F-2 of round 1): the parser gives one label to a function without a name
and to a function so named. A definition whose name is one of the eight words above (`fn`, `async`, `const`
and the like) is not in the index.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The definitions of "a heading" in the editor, before | 7, at 25 sites | A `^#`: `navigation.tlisp` 22, 34, 145 and `formatting.tlisp` 255; A' the hashes alone in a group: `navigation.tlisp` 45, 52, 65, 71, 84, 90; B the hashes and a title: `navigation.tlisp` 107 and `knowledge.tlisp` 52; B' the hashes and a space: `formatting.tlisp` 132, 147, 495, 519 and `links.tlisp` 63; C in TypeScript: `fold-ops.ts` 102; D in the export: `export.tlisp` 48, 83, 119; E in the viewer: `src/steep/oolong/parser.ts` 52, 108; F for the colours: `src/syntax/wiki-link-faces.ts` 63 and `src/syntax/languages/markdown.ts` 11. The search that gives the list: every string of T-Lisp that begins with `^#` and a space, a `+` or a bound, or with a group of hashes, and every regexp of TypeScript that begins with `^#{1,6}` (`GRADE/691/step3/census-sites.ts`; the record, M-74) |
| The sites the piece changes | 18 (A 4, A' 6, B 2, B' 5, C 1) | the rows above: the outline, the table of contents, the fold, the motions, the jump to a heading by its anchor, and the promote and the demote of a heading and of a subtree; after the piece they ask the one scanner |
| The sites that stay outside the piece | 7 (D 3, E 2, F 2) | under "Out of this piece" |
| The sites that call `find-heading-ranges` | 7 (four in TypeScript, three in T-Lisp) | `tlisp-api.ts` 1280, 1310, 1328, 1352; `formatting.tlisp` 337, 401; `knowledge.tlisp` 73 |
| The languages with a parser | 5 | `src/syntax/ast/registry.ts` 69 to 73: tlisp, typescript, python, c, go |
| The modes whose language has a parser | 5 of 38 registered | typescript, python, lisp, c, go (`rg 'major-mode-register' src/tlisp/core/modes`) |
| The real Markdown files of the measure | 10 of 996 | the ten paths of the record, M-30 |
| The sample files of code of the measure | 5 by language | TypeScript, Python, T-Lisp: files of the repository; C, Go: `test/fixtures/index-691/` (the repository holds none: `git ls-files` gives 0 and 0) |
| The sample files of code of the rows of C-6 | 25 (21 files under the fixtures, and the 5 real files of T-Lisp of the measure; `go/main.go` is under the fixtures and is not a sample) | `test/fixtures/index-691/`: 5 of TypeScript, 5 of Python, 5 of C, 5 of Go, 1 of T-Lisp; each seen to parse alone in a child, because the parser crashes or never answers on the real files of TypeScript and of Python (the record, M-71, M-72; corrected from 26 under the fixtures by M-80) |
| The functions of the reference and of the inventory the piece adds | 3 | `buffer-index`, `markdown-headings`, `ast-definitions` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece is BUILT on the recommended option of each
point that asks. Q-1 and Q-5 were not put to the user (2026-12-21): they stay on their recommended
option and are open.

- **Q-1 (asks)** Where a mode declares its index. (a) a function of the mode looked up by its name,
  `<mode>-index`: `(fboundp (intern (concat (major-mode-get) "-index")))` decides, `(funcall …)`
  calls; nothing changes in TypeScript; (b) a slot of `major-mode-register`: a sixth argument or a
  primitive of its own, a field of the registry, rows for the primitive. Recommended: (a). What was
  seen: (a) works today for a function exported by a module, for a primitive and for a defun of the
  top level, and costs less than the grain of the clock (M-50); adding a mode is one defun in its
  file, testing it is one defun and one row; (b) costs a change of `major-mode-ops.ts` and of the
  type of the registry to buy the same. It is the way of Emacs (`imenu-create-index-function` is a
  function the mode sets) and the way of the activate hook here (`major-mode-hook-add` takes a
  NAME). State: open.
- Q-2: DECIDED 2026-12-21: "Rebuild at every call (Recommended)". What was measured is in the record (M-40).
- Q-3: DECIDED 2026-12-21: "Nested, with levels (Recommended)". What was measured is in the record (M-40, M-45).
- Q-4: DECIDED 2026-12-21: "Functions, types, tests (Recommended)". Built in the table of kinds below.
- **Q-5 (asks)** The names. (a) `(buffer-index)` and the fields `name`, `line`, `column`, `kind`,
  `level`, `children`, as the issue writes them; (b) another name. Recommended: (a) (the
  recommendation of the lead). State: open.
- Q-6: DECIDED 2026-12-21: "1 but can we troubleshoot what's going on with the index parsing for code". What was measured is in the record (M-20).
- Q-7: DECIDED 2026-12-21: "Leave it as it is (Recommended)". What was measured is in the record (M-10).
- Q-8: DECIDED 2026-12-21: "The standard Markdown rule (Recommended)"; the rule is written under "Decisions of the user".
- **Q-9** The two primitives `markdown-headings` (the headings of the current buffer as entries) and
  `ast-definitions` (the named nodes of the cached tree as entries) are primitives because a scan
  of the lines costs about a hundred times more in T-Lisp (93.65 ms against 0.90 ms, M-40) and
  because a node of the tree is not a value
  T-Lisp can hold (the primitives `ast-node-children` and its kin answer a hashmap without an
  identity: the grandchildren cannot be reached). Recommended: leave. State: open.
- **Q-10** The motions and the other commands of Markdown read the index through
  `markdown-headings-flat`, which flattens the nested entries in T-Lisp at each call. On the file of 10,000
  lines and 770 headings that costs 20.55 ms a call, where the primitive `markdown-headings` costs 1.60 ms
  (the record, M-79). Before the piece a motion scanned the lines from the cursor in T-Lisp: its cost was
  the distance to the next heading (93.65 ms for the 10,000 lines of the file, M-40); it is now the size of
  the file, a near heading or a far one. (a) leave; (b) a third primitive that answers the flat list
  `(line column level name)`, and the motions ask it: about 1.7 ms on the file of 10,000 lines, for one name
  more in the inventories and in the reference. Recommended: (a) until a person feels the motions slow on a
  file of many thousands of lines. State: open.

## Out of this piece

What was found and belongs to another issue: one line by point. The lead files the issues. The logs
are under `GRADE/691/measure/` (not committed; a copy is in the papers of the tab).

1. The parser of TypeScript crashes with "null is not an object (evaluating 'child.parent = node')"
   (`src/syntax/ast/types.ts` 68, from the parser) on `src/main.ts`, `src/server/server.ts`,
   `scripts/heavy-run.ts` and on 9 of 71 ordinary constructs (a shebang line, a logical assignment,
   `for await`, `satisfies`, `new` with type arguments, a type guard with `in`, an object literal
   with a method, a regexp literal, a static method with a private constructor); it never answers
   on `src/editor/editor.ts`, `src/tlisp/evaluator.ts` and 3 constructs (a mapped type, `keyof
   typeof` with an indexed access, a template literal in an arrow that holds a regexp).
   `repro-typescript-1.log`, `parse-all-1.log`.
2. The parser of Python crashes with "undefined is not an object (evaluating 't.kind')"
   (`src/syntax/ast/parsers/python-parser.ts` 314 and 318: a look past the last token) on
   `demos/demo-runner.py`, `.zcode/skills/chore/validate_chore_name.py`,
   `.zcode/skills/feature/validate_spec_name.py` and on 8 of 52 constructs (a decorator, a
   generator expression, type hints in brackets, star arguments in a call, three constructs cut
   before their end). `repro-python-1.log`.
3. The parser of Go answers "Expected identifier after package"
   (`src/syntax/ast/parsers/go-parser.ts` 220 to 224) for a file whose first line is a comment; it
   never answers on 8 of 71 constructs (an interface, a composite literal with an elided type, a
   variadic parameter, a channel, a struct with a map or a function field, a select with a receive,
   an interface beside a type of int, a test with a table). `repro-go-1.log`.
4. The parser of C never answers on 5 of 83 constructs (a variadic parameter, `typedef enum`, a
   function-pointer parameter, a bitfield, a bracket cut before its end) and gives 3 to 5 error
   nodes on each ordinary file. `repro-c-1.log`, `parse-all-1.log`.
5. A parse that does not answer cannot be stopped: the editor that runs it is gone at full
   processor. `Editor.openFile` calls `(ast-parse-buffer)` at every open (`src/editor/editor.ts`
   3466): what the embedded editor does on a file of points 1 to 4 was not measured.
6. The buffer has no counter of its changes: `bufferRevision` is the clock
   (`src/server/serialize.ts` 370); T-Lisp has `(buffer-modified-p)` and `(buffer-line-count)`.
7. The Markdown mode marks the buffer modified at the open: `(buffer-modified-p)` is `t` right
   after the open of each of the ten files, with the same number of lines. The cause was not read;
   the hook `markdown-align-tables-in-buffer` (`src/tlisp/core/modes/markdown-mode.tlisp` 20) is the
   first to read.
8. The reader of `eval` and the reader of a module file do not read a backslash the same way: the
   pattern of the outline (`navigation.tlisp` 107, four backslashes before the `s`) matches "## hi"
   in no form given to `eval` (M-01), and the outline of its module lists every heading-shaped line
   of a file (M-30).
9. Seven matches of a heading stay outside the outline, the fold and the heading motions: the export
   (`src/tlisp/core/commands/markdown/export.tlisp` 48, 83, 119), the viewer of Markdown
   (`src/steep/oolong/parser.ts` 52 and 108), and two that colour a heading (`src/syntax/wiki-link-faces.ts`
   63 and `src/syntax/languages/markdown.ts` 11). Corrected from two by the search of the census (M-74).
10. The scan of the tags tests a whitespace with a pattern of two backslashes
    (`navigation.tlisp` 173). Not measured.
11. Nothing parses a buffer at an open in the daemon: `(document-symbols)` is `nil` after the open
    of every file of the measure. For the piece that makes a list of symbols for code.
12. `ast-parse-buffer` names the language by the end of the name of the buffer; the mode `lisp`
    registers the syntax language `lisp` and the parser is registered as `tlisp`: a file `.el` or
    `.clj` has a mode and no parser.
13. `cadr`, `split-string`, `hashmap-p` and `insert` are not functions of the editor ("Undefined
    symbol" in the measure) and the example of `CLAUDE.md` calls `split-string`.
14. For #690 (`g O` picks a heading): `(buffer-index)` answers the nested headings of a Markdown
    buffer and `nil` when the buffer has none; one walk of the tree gives the rows (27.9 ms on a
    file of 10,000 lines, M-45).
15. For #702 (the action on the thing under the cursor): this piece gives nothing to it.
16. Points 1 to 5 are the piece #714 (filed by the lead on 2026-12-21). What step 3 found of the
   parsers is there too, from points 17 to 21 (the record, M-70 to M-72).
17. The parser of TypeScript gives no node to an arrow function without `async` (`export const f = () =>
   {}`, the way most of this repository names its functions): such a function is not in the index.
18. The parser of TypeScript nests a declaration with `export` in the declaration without `export` before
   it; a `return x as T` and a method named `get` or `set` nest what follows the same way.
19. The parser of Go never answers on a method of an interface with a result in a pair, a variadic
   parameter, a field of a channel, a field of a map and a `select`; a composite literal is an error node
   and every declaration after it is nested in the one before.
20. The parser of C never answers on a function whose type is an enum, on a typedef that follows an enum,
   on a typedef whose body holds a member of an enum type or of an array of characters when a function
   follows, and on a struct with a member of a typedef type before a union; a type named in a
   declaration is a node of its kind with a label and without a body.
21. The parser of T-Lisp names a deftest a `call`: a test is not a named place of the index, and a defun
   and a defmacro have one kind.
22. `test/unit/markdown-module-boundaries.test.ts` has two rows red on main that this piece does not
   touch: AC11.1 counts 131 public functions of the Markdown where its baseline holds 149 (152 after this
   piece), and AC11.2 reads `src` (the module of `src-blocks.tlisp`) among the seven files its list names
   (the record, M-76).
23. Three keys of the Markdown mode change text wrongly at sites this piece made ask the scanner, and did so
    before it (the record, M-78): `, h` and `, H` on a heading that is not the last line join the line after
    the heading to it (`## A` over `text under A` gives `# Atext under A`; `markdown-promote-heading` and
    `markdown-demote-heading`, `src/tlisp/core/commands/markdown/formatting.tlisp`); `, T` writes links whose
    anchor lost the capital letters of the title (`[Title](#-itle)`, `markdown-generate-toc`,
    `src/tlisp/core/commands/markdown/knowledge.tlisp`). The tab of #470 (piece 4) lists them among the keys of
    Markdown that destroy text. The row of the edits of one heading reads its edits on the last line of the buffer.
24. A row of #681 is red in the full unit suite of `f54184c4` and green alone on the tree of main and on the tree
    of the branch (`test/unit/terminal-view-tui-681.test.ts`, lines 125 and 126: a fixed sleep of 200 ms, then the
    row of the cursor of the terminal; the suite read 28 where 29 was expected). The piece changes no file of the
    view of a terminal. The record, Evidence.
25. The sweep leaves two entries in the folder of the tree it runs in (`bun run test:tmax-use`, 05:33 on
    2026-12-21, in the root of the worktree: `daily/2026-12-21.md` and `test-markdown-full.tex`, 590 bytes). The
    second shows point 23 once more: it holds the links that `, T` wrote (`\item [Top Heading](#-op-eading)`,
    `\item [Section A](#-ection-)`: the anchors are made in `markdown-generate-toc`,
    `src/tlisp/core/commands/markdown/knowledge.tlisp`, and `export.tlisp`, line 137, writes the text of each link
    as an item). The tab read both and removed them by their literal names.

## Where the rest is

- The record of the run: `RECORD-691-buffer-index.md`.
- The order of the tab: `INDEX691-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/691/` (not committed).
