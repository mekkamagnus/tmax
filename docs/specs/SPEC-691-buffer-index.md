# SPEC-691 — a buffer index per major mode (#691)

Status: planned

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
their definitions, read from the tree the editor already parsed. A mode that defines no index, and
a buffer whose tree was never parsed, answer `nil`: that one answer is how every caller learns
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

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `(buffer-index)` asks the major mode of the current buffer: a mode whose function `<mode>-index` exists gets its answer; a mode without one answers `nil`. No other function decides whether a buffer has an index. | `test/unit/buffer-index-691.test.ts`, rows "C-1" |
| C-2 | An entry is a hashmap with `name` (a string), `line` and `column` (numbers, from 0 as the rest of the API), `level` (a number, 1 at the top), `children` (a list of entries); an entry of code has `kind` too. | `test/unit/buffer-index-691.test.ts`, rows "C-2" |
| C-3 | On each of the ten real Markdown files the index has one entry by heading the fold tree treats as a heading (the same starts, the same levels), and no entry for a `#` line inside a fence: 809 headings, 298 lines in a fence that the fold takes today. | `test/unit/buffer-index-691.test.ts`, rows "C-3" |
| C-4 | One definition of a heading: after the piece no site of the outline, of the fold and of the heading motions matches a heading with a regexp of its own (13 sites before, 0 after), and on every line of the ten files the outline, the fold and the motions agree with the index. | the census below; `test/unit/buffer-index-691.test.ts`, rows "C-4" |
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
their descendants down to the next kept node.

| Language | The kinds kept |
|---|---|
| TypeScript | `function`, `class`, `interface`, `type`, `enum`, `namespace`, `module`; and a `variable` whose value is a function or an arrow function (the way most of this repository names its functions) |
| Python | `function`, `class` |
| T-Lisp | `function` (a defun, a defmacro, a deftest as the parser names them) |
| Go | `function`, `method`, `struct`, `interface` |
| C | `function`, `struct`, `union`, `enum`, `typedef` |

Variables and imports are left out until asked for. The kinds are those the parsers of today give
(`src/syntax/ast/parsers/`); where a parser gives a kind that is not in this table, the node is
passed and its descendants are read.

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The definitions of "a heading" in the editor, before | 6, at 17 sites | A `^#`: `navigation.tlisp` 22, 34, 145 and `formatting.tlisp` 255; A' the hashes alone: `navigation.tlisp` 45, 52, 65, 71, 84, 90; B the hashes and a title: `navigation.tlisp` 107 and `knowledge.tlisp` 52; C in TypeScript: `fold-ops.ts` 102; D in the export: `export.tlisp` 48, 83, 119; E in the viewer: `src/steep/oolong/parser.ts` 52 |
| The sites the piece changes | 13 (A 4, A' 6, B 2, C 1) | the rows above; after the piece they ask the one scanner |
| The sites that stay outside the piece | 4 (D 3, E 1) | under "Out of this piece" |
| The sites that call `find-heading-ranges` | 7 (four in TypeScript, three in T-Lisp) | `tlisp-api.ts` 1280, 1310, 1328, 1352; `formatting.tlisp` 337, 401; `knowledge.tlisp` 73 |
| The languages with a parser | 5 | `src/syntax/ast/registry.ts` 69 to 73: tlisp, typescript, python, c, go |
| The modes whose language has a parser | 5 of 38 registered | typescript, python, lisp, c, go (`rg 'major-mode-register' src/tlisp/core/modes`) |
| The real Markdown files of the measure | 10 of 996 | the ten paths of the record, M-30 |
| The sample files of code of the measure | 5 by language | TypeScript, Python, T-Lisp: files of the repository; C, Go: `test/fixtures/index-691/` (the repository holds none: `git ls-files` gives 0 and 0) |
| The functions of the reference and of the inventory the piece adds | 3 | `buffer-index`, `markdown-headings`, `ast-definitions` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. The piece is BUILT on the recommended option of each
point that asks.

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
- **Q-2 (asks)** How the index is kept. (a) computed at each call, the scan in TypeScript; (b) kept
  from one call to the next and computed again when the buffer changes. Recommended: (a). What was
  seen on a file of 10,000 lines (M-40): the scan in TypeScript takes 0.90 ms, in T-Lisp 93.65 ms;
  one character at 0:0 changed the index from 770 entries to 769 while `(buffer-line-count)` and
  `(buffer-modified-p)` did not change, and the buffer has no counter of its changes (Out of this
  piece, point 6): (b) needs a counter the core does not have to save less than a millisecond.
  The time after one key is the time of the next call: 0.87 ms after that edit. State: open.
- **Q-3 (asks)** How entries are nested. (a) nested: each entry holds its children and its level;
  (b) flat, with a level on each entry. Recommended: (a). What was seen on the file of 10,000 lines
  and 770 entries (M-40, M-45): flat costs the pick-list about half: to show the rows indented 11.2
  ms against 27.9, to filter by a name 13.5 against 29.5, to narrow to the levels 1 to 3 8.3
  against 17.1; to build the nested tree from the flat list costs 20 ms in T-Lisp and is not seen
  in TypeScript, where the piece builds it. Both carry the same information and each is one walk from
  the other. (a) is the shape of the issue and of Imenu of Emacs, and the only one that says which
  entries belong to which; #690 makes its rows with one walk. State: open.
- **Q-4 (asks)** What counts as a named place in code. (a) the definitions a person jumps to:
  functions, commands, types, classes, tests; variables and imports are left out until asked for;
  (b) every binding the scope table declares, as `(document-symbols)` does today. Recommended: (a)
  (the recommendation of the lead). Built on (a) in the table of kinds above. State: open.
- **Q-5 (asks)** The names. (a) `(buffer-index)` and the fields `name`, `line`, `column`, `kind`,
  `level`, `children`, as the issue writes them; (b) another name. Recommended: (a) (the
  recommendation of the lead). State: open.
- **Q-6 (asks)** A buffer of code whose tree was never parsed. (a) `(buffer-index)` never starts a
  parse: it reads the tree the editor already parsed and answers `nil` when there is none; (b) it
  parses when the cache is empty. Recommended: (a). What was seen: the parsers crash or never
  answer on ordinary code (M-20): 3 of 5 real TypeScript files crash and 2 never answer in 30 s, 3
  of 5 Python files crash; of 320 small constructs of the five languages 17 crash the parser and 16
  never answer in 3 s (14 and 15 of them whole constructs; the others were cut before their end); a
  parse that does not answer cannot be stopped, and the editor that runs it is gone (three copies
  of the measure were ended by hand by their pid). State: open.
- **Q-7 (asks)** `(document-symbols)`. (a) it becomes one provider of the index; (b) it stays as it
  is with one line in its description that says what it is. Recommended: (b). What was seen (M-10):
  it is flat and lists the bindings of the root scope: imports and variables among them, a class
  counted as a function, the methods of a class not at the top, and the nineteen functions of a
  module listed flat while the root of its tree is the module itself: a view of the scope table,
  not a list of definitions. The index of code reads the tree. State: open.
- **Q-8 (asks)** The one definition of a heading. (a) a line with up to three spaces, then one to
  six hashes, then a space, a tab or the end of the line; not inside a fenced code block (a fence is
  a line with up to three spaces and three or more backticks or tildes, closed by a line of as many
  of the same character); the name is the text after the hashes without the closing hashes;
  (b) the rule of the fold today (one to six hashes and a space at the first column) and the fence.
  Recommended: (a). It is the rule of CommonMark for a heading and a fenced block, except a heading
  written with a line of `=` or `-` under it, which is left out as it is today. State: open.
- **Q-9** The two primitives `markdown-headings` (the headings of the current buffer as entries) and
  `ast-definitions` (the named nodes of the cached tree as entries) are primitives because a scan
  of the lines costs about a hundred times more in T-Lisp (93.65 ms against 0.90 ms, M-40) and
  because a node of the tree is not a value
  T-Lisp can hold (the primitives `ast-node-children` and its kin answer a hashmap without an
  identity: the grandchildren cannot be reached). Recommended: leave. State: open.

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
9. Two matches of a heading stay outside the outline, the fold and the motions: the export
   (`src/tlisp/core/commands/markdown/export.tlisp` 48, 83, 119) and the viewer of Markdown
   (`src/steep/oolong/parser.ts` 52).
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

## Where the rest is

- The record of the run: `RECORD-691-buffer-index.md`.
- The order of the tab: `INDEX691-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/691/` (not committed).
