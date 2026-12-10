# RFC-054: Help pages a person can read: the mode page, colour and the text

**Status:** Proposed 2026-12-10, with the decisions of the user quoted under "Decisions of the user". Written by the lead at the word of the user. Nothing is implemented. Every design, face name, colour and file path below is a proposal, where a decision does not say it.

**Related:** [RFC-052](RFC-052-help-after-helpful.html) (the help after helpful; its section 11 holds the decisions of the user on the help), #423 (the faces on the help page), #426 (the definition that runs), #429 and #430 (the docstrings), #444 (the five readers that do not read the table), #368 (the levels of the keymaps), [RFC index](index.md)

**Measured on:** `main` `390ad1c5`, in the editor of the user (a `*Help*` buffer, the minor modes Indent, Wiki, WikiC and Ln on) and in a private editor.

**How to read the numbers.** Each measured fact is written ONCE, in a table of section 1, in the row of its record (`B-…`), with its input and its rule (`N-…`). Every other place, the summary and the index included, cites the record. Section 8 gives the four rules, the commands, and what a capture can and cannot show. Section 1.8 is the ledger of what the code of today establishes, each statement with its source.

## Decisions of the user

The words of 2026-12-10, quoted. The first two are sentences of the user; the others are the labels of the options the user chose through questions.

1. "What would be the grade for the mode help currently shown on 'demo-editor' tab? Readability and comparison to Emacs mode help space h m"
2. "what about colorization and readability of the content. Create an rfc with the current weaknesses you have listed above"
3. D1, what the mode page lists: "Only the keys that act".
4. D2, a row of a list: "One sentence a row".
5. D3, the keys of the other modes: "One count, v shows".
6. D4, the faces: "Five faces, themed".
7. D5, who corrects the descriptions that break a rule: "A piece of RFC-054".
8. D6, a search in a long help page: "Yes, the key /".
9. D7, the keys of the state of the editor: "The current state".
10. This RFC: "Codex to 9, then land".

Nothing else is a decision of the user. The text under each label (sections 3.1, 3.3, 3.4 and 3.7) says how the lead reads it; that text is a proposal. When the piece of D5 stands is a proposal too (section 5).

## 0. Summary

The page of `SPC h m` got **3 of 10** for readability and **3 of 10** on the comparison with Emacs `C-h m`, from the lead and from a separate session of `glm-5.4[1m]` that read a capture of the same page. These are judgements that were written down. No capture of Emacs was made.

- The page lists every key bound in the state of the editor, taken from every major mode (B-bindings). A key is on several rows (B-keys, B-q), and nothing says which row acts in the buffer. It names no minor mode (B-minors).
- The help pages have colour on the title, the links, the code of a definition and three headings. On the mode page the rows of a binding have no colour (B-style-mode, B-style-function, B-style-primitive).
- The descriptions carry notes for a developer: spec numbers, issue numbers, "Bound to SPC h f. M-x discoverable via this docstring." (B-notes, B-repository).
- At the edge of the window a line is cut with `...`, and the rest of that line is lost (B-page-narrow, B-page-medium, B-page-wide).
- The reader of a docstring takes a backslash out twice, so one sentence lost its key (1.3, 1.8).

The design has seven parts: a mode page with one row for each key that acts in the buffer, by mode; five faces on every help page; rules for the text of a description, held by a test and a reader, and the repair of that reader; one spelling for a key; no text lost at the edge of the window; the same on the other pages; a search in a help page.

## 1. What is wrong today

### 1.1 The page of `SPC h m`

`help-mode-text` asks `describe-mode-data` for the bindings of the state of the editor and writes `key  →  [command]  ; docstring` for each (ledger 1.8). It does not enumerate the minor modes that are on.

| Record | Measure | Input and rule | Value |
|---|---|---|---|
| B-lines | Lines of the page | `mode-help.txt`; N-text | 475 lines: 471 hold text; 4 are empty |
| B-bindings | Rows of a binding | `mode-help.txt`; N-text | 292 rows: 185 with a description; 107 without |
| B-keys | Distinct keys, and keys on more than one row | `mode-help.txt`; N-text | 259 distinct keys; 21 keys on more than one row: `q` on five, `Escape` on four, `Enter` on four |
| B-pairs | The same key and the same action on more than one row | `mode-help.txt`; N-text | 4: `g =` four times; `g h`, `g O`, `g x` twice each |
| B-conflicts | One key with more than one action | `mode-help.txt`; N-text | 17 keys; `g b` is `markdown-backlinks` on one row and `markdown-jump-back` on the next |
| B-notes | Lines with a note for a developer (five kinds) | `mode-help.txt`; N-pattern | 42 lines; the five kinds are in 1.3 |
| B-returns | Lines that state a value the command returns | `mode-help.txt`; N-pattern | 12 lines; with B-notes, 54 |
| B-minors | Minor modes named on the page | `mode-help.txt`; the four names of the status line | none, with four on |
| B-help | The rows of the nine keys of help mode | `mode-help.txt`; N-text | lines 10, 29, 47, 53, 204, 325, 326, 331 and 332 |
| B-q | The rows of `q` | `mode-help.txt`; N-text | lines 7, 10, 15, 18 and 22 |
| B-longest | The longest row | `mode-help.txt`; N-text | 195 characters |

A row without a description shows a raw form, for example `i  →  [(progn (vim-count-reset) (editor-set-mode "insert"))]`.

The buffer was a help buffer. Its nine keys (B-help) were among the keys of markdown, Info, man, the windows and fikra. For `q` the rows (B-q) are: the macro recorder, `help-bury`, the source buffer, the manual, the man page. The first row a person reads is the macro recorder. The row that acts is the second.

The rows are in the order in which the modules were loaded. There is no other order in the list.

### 1.2 Colour on the help pages

| Record | Page | Styled spans, and those that hold text | What has colour in the capture |
|---|---|---|---|
| B-style-mode | The mode page (60 rows at 120 columns) | 12, and 7 | The status line and `Mode: normal` in bold. No row of a binding. The capture has no tab bar. |
| B-style-function | The page of a function of T-Lisp (`help-follow`) | 62, and 53 | The title and the three headings (bold), the links `[name]` (blue), the definition (the colours of T-Lisp), the path (underlined) |
| B-style-primitive | The page of a primitive of TypeScript (`split-window`) | 16, and 11 | The title and the three headings (bold), one link (blue) |

Input: the capture of each page in HTML. Rule: N-style.

In these three captures the docstring under the title and the line of the module are plain. The capture of the mode page shows rows of a binding and headings that are plain, but `Mode: normal`. These captures do not show what the other kinds of page look like, nor what is outside the rows they hold.

### 1.3 The text of a description

| Record | What is on the page | Example | Value |
|---|---|---|---|
| B-notes | A name of a spec, an RFC, an issue, an audit or a decision | "(HELP2, decision 6)", "SPEC-CHANGED (audit P2.5): the which-key popup MUST was descoped…", "(#374, the user's decision on F9…)" | 19 lines on the mode page |
| B-notes | A file of TypeScript | "(handled by macro-dispatch-record in normal-handler.ts)" | 1 line |
| B-notes | A note on a sync stub | "read-string is a sync stub" | 2 lines |
| B-notes | A known limitation with a call to make by hand | "Known limitation: if the SetDescribeKeyPending next-key dispatch is not yet wired end-to-end, drive (describe-key "j") directly via eval" | 2 lines, under `SPC h k` and under `C-h k` |
| B-notes | A line that says where a command is bound | "Bound to RET in help-mode.", "Bound to SPC h f. M-x discoverable via this docstring." | 20 lines on the mode page |
| B-repository | The same lines in the docstrings of the repository | `Bound to`, `Bound to` and a key, the line on M-x | 44 lines in 8 files; 36 lines in 8 files; 10 lines in 3 files |
| B-bindings | A form in the place of a command | `[(vim-delete-char (vim-count-consume 1))]` | the 107 rows without a description |
| B-returns | The value a command returns | "Returns the buried name." | 12 lines |

Input: `mode-help.txt` with N-pattern for the counts on the page; `src/tlisp/core` and `src/editor/api/documentation.ts` on `main` `390ad1c5` with the commands of section 8 for B-repository.

One key has several names on one page: `Enter` and `RET`, `Tab` and `<Tab>`, `g t` and `gt`, `m-;` and `m-:` beside `M-c`. The key `SPC` is printed as a blank in one row.

One sentence lost its key. `shell.tlisp` (line 14) writes `Press C-\\ to return to the editor.`; the page shows `Press C- to return to the editor.`: the reader of a docstring takes the backslash out twice (ledger 1.8).

### 1.4 Text lost at the edge of the window

A line that is longer than the window is cut with `...`. The text between the cut and the next line is not written.

```
q  →  [(help-bury)]  ; Leave the help buffer (q, or Escape, in help-mode...
the buffer that was shown when this help session was opened — the buffer
```

The docstring says "…in help-mode): bury *Help* and show the buffer that was shown…". The words `): bury *Help* and show` are on no line of the capture at 80 columns.

| Record | Width of the capture | Rows of the page | Rows of a binding | Rows of a binding that end with `...` | Other lines that end with `...` |
|---|---|---|---|---|---|
| B-page-narrow | 80 columns | 23 | 5 | 4 | 2 |
| B-page-medium | 120 columns | 44 | 12 | 0 | 1 (the line of the major mode) |
| B-page-wide | 200 columns | 475 (the whole page) | 292 | 8 | 0 |

Input: the capture at each width. Rule: N-page.

The page is written once, without the width of the window (ledger 1.8). The capture cuts it.

### 1.5 The page of a function

| Record | What is on the page of `help-follow` | Value |
|---|---|---|
| B-function-repeat | The docstring | twice: under the title and inside the definition |
| B-function-repeat | The module | three times: in the line of the signature, in the line `From module:` and under `— References —` |
| B-function-repeat | The key of `help-follow` | `Bound to RET in help-mode.` in the docstring, and `Enter` under `— Key bindings —` |

Input: the capture of the page (`private-function.ansi`). Rule: the text of the capture, with the codes of the terminal taken out.

### 1.6 What Emacs gives for `C-h m`

The column of Emacs is a recollection, not an observation: no Emacs was run for this RFC. The column of tmax describes the evidence that is kept.

| Emacs `C-h m` (a recollection) | tmax today (the evidence kept) |
|---|---|
| The major mode and its docstring | yes |
| Each minor mode that is on, with its docstring | no (B-minors) |
| The keys that act in this buffer, one row a key | no: every key of the state of the editor (B-bindings, B-keys) |
| One list under a heading for each mode | no: one list |

The proposal keeps the description beside the key and a heading that names the state of the editor. Nothing here says that Emacs has not these two things.

### 1.7 Each weakness, its answer in the design, and its check

| Weakness | The answer in the design | The measure and its check |
|---|---|---|
| Bindings that do not act here; a key on several rows; one key with several actions (1.1) | 3.1, 3.2 | M1: the rows shown are compared with what the shared function answers, for a key that is hidden and for a prefix |
| The order of the load; the keys of help mode scattered (1.1) | 3.1, 3.2 | M1: the lists and the order of 3.1 |
| No minor mode named (1.1) | 3.1 | M2: the names are compared with the minor modes that are on; the sentence is read |
| A raw form; no description (1.1, 1.3) | 3.1 | M1: a command has its name; `Unnamed action` without a link; a dash when there is no description; no form is shown |
| The length of the page; a description of many lines (1.1) | 3.1, 3.7 | M7: the length proposed; M1: one sentence a row; M8: the filter |
| No colour on a heading, a mode, a key, a note (1.2) | 3.3 | M4: each pair of element and face of 3.3, on each kind of page |
| The notes for a developer; "Bound to"; a value returned (1.3) | 3.4 | M3: R1 to R5 on every description in the scope, those that match no pattern included |
| One key with several names; `SPC` as a blank (1.3) | 3.4 (R6) | M6: the names shown are compared with the names of the key handler |
| The backslash lost (1.3) | 3.4 (the repair of the reader) | M9: the docstring is read from its source and the backslash is in the text of the help |
| Text lost at the edge of the window (1.4) | 3.5 | M5: the whole text compared at each width |
| The docstring and the module repeated on the page of a function (1.5) | 3.6 | M10: the whole page of a function, the definition shown included |
| `RET` and `Enter` on the page of a function (1.5) | 3.4 | M3 and M6: the line "Bound to" is gone; the key has one spelling |

Each check of this table is part of the condition of completion of the measure named. Each weakness named in section 1 has a row with an answer in the design and a check that can be read, or an exclusion that is written as one. A reference to a section is not a check. What is proposed is checked against the proposal, not read from a capture of today.

### 1.8 What the code of today establishes

Each statement below is about `main` `390ad1c5`, with the lines that establish it. A capture establishes only the pages and the regions that it keeps. The sections of the design describe what is proposed; where they speak of the code of today, they cite this ledger. A statement that something is not there names the path that was read, and does not conclude from the name of a function.

| The statement | The source |
|---|---|
| `help-mode-text` asks `describe-mode-data` for the bindings of the state of the editor and writes each with `describe-binding-line`. It does not enumerate the minor modes that are on, and it takes no width for the page. | `src/tlisp/core/commands/describe.tlisp:445`, `:457` |
| A backslash that is escaped is read in the tokenizer and again in the parser. | `src/tlisp/tokenizer.ts:166`; `src/tlisp/parser.ts:324` |
| In normal mode a key is asked of the inner maps (the buffer, the minor modes), then of the major mode; a prefix of the keymap of the state is asked before a prefix of the major mode. | `src/editor/handlers/normal-handler.ts:305`, `:340`, `:365`; `src/tlisp/core/keymaps.tlisp:158` |
| The value of a variable is fitted when its page is composed. `help-variable-page-fit` composes the page again to take the width of the gutter into account, a bounded number of times. | `src/tlisp/core/commands/describe.tlisp:530`, `:546` |
| Opening a page of a variable resets the line of one piece; the key `v` composes that page again and replaces its entry in the history. | `src/tlisp/core/commands/describe.tlisp:567`, `:868` |
| The description of a binding comes from the docstring of the callable, and from the table of the documentation when the callable has none. | `src/editor/api/describe-ops.ts:200`, `:212`, `:435` |

## 2. Goals and non-goals

**Goals**

1. A person opens `SPC h m` in any buffer and finds in one screen what each key does there.
2. A person can tell a key, a command and a description apart without reading them.
3. Every sentence of a help page is written for the person who presses the key.
4. No word of a page is lost at any width of the window.
5. A person can keep the rows of a long page that match a word.

**Non-goals**

- To change what a key does.
- To make the help of tmax the same as the help of Emacs. It takes the four points of section 1.6 and keeps the description under a row.
- The docstrings that are missing (#430). This RFC is about how a docstring is shown and how it is written.

## 3. Design

### 3.1 The page of `SPC h m` (D1, D2, D3, D7)

```
Help mode
Read-only navigation mode for *Help*.

Minor modes on in this buffer
  Indent   <the first sentence on what it does>
  Wiki     <the first sentence>
  WikiC    <the first sentence>
  Ln       <the first sentence>

Keys that act in this buffer
  Help mode
  Enter    help-follow          Open the page of the name under the cursor.
  Tab      help-next-ref        Move to the next name.
  …

  The state of the editor: normal
  SPC h f  describe-function-at-point   Open the page of a function.
  …

Keys of other modes that do not act here: <their number>   (v shows them)
```

- The title names the major mode. The state of the editor stands in the heading of its list, and it is the state that is current (D7).
- Each minor mode that is on has one line: its name and the first sentence of its docstring.
- The keys are in lists: one for the major mode, one for each minor mode that binds keys, one for the state of the editor.
- A row holds the key, the name of the command and the first sentence of its description (D2). `Enter` on a row opens the page of the command, with the whole description.
- A binding whose action has no name shows `Unnamed action` in the column of the command, without a link. A binding with no description shows a dash. The page does not invent the name of a command, and it shows no form.
- The keys of the other major modes are not on a row (D1). One line gives their number (D3); `v` shows that list and hides it again. Their number is the number of rows that `v` shows: one row for each key and action of the other major modes. It is not found by a subtraction from the rows of today, because those rows hold the keys of the state of the editor, which act in every buffer. The mockup writes `<their number>` and not a count: that number is made by the design, not measured.

**A proposal on the order of a list.** Today the rows follow the load of the modules. The proposal: a key of one character first, in the order of the ASCII table, then the keys with a prefix, by prefix. The same order on every page that lists keys.

### 3.2 One row for each key that acts

`describe-mode-data` gives today every key bound in the state of the editor, from every major mode. The page needs the binding a key press reaches in THIS buffer.

After #368 the lookup of a key in normal mode goes through four levels: the keymap of the buffer, the keymaps of the minor modes that are on, the major mode, the keymap of the state of the editor. The first level that knows the key decides (ledger 1.8). One point of that order is not a simple chain: a prefix of the keymap of the state is taken before a prefix of the major mode.

The proposal: one function answers, for a buffer, the key that acts and its level. The page and the key handler call the same function. A key is on one row, under the heading of the level that answers it.

A prefix is a row of its own: `g` is a prefix of the markdown mode, and the page says so.

### 3.3 The faces of the help pages (D4)

| Element | Face (a proposal for the name) | A proposed default in the dark theme |
|---|---|---|
| The title of the page and a heading of a section | `help-heading` | bold, as today, with the colour of a mode in the status line |
| The name of a mode | `help-mode-name` | the colour of `defun` in the code of a definition |
| A key | `help-key` | the colour of a string in the code |
| The name of a command, when it is a link | as today: a link | blue |
| A description | `help-text` | the colour of the text of the editor |
| A note (a count, a row that does not act) | `help-note` | the colour of a comment in the code |

- The same faces are on every help page: the page of a function, of a variable, of a key, the page of apropos, the list of M-x.
- A theme of the user changes each face (D4), as it changes the selection today.
- The faces of #423 on the definition stay.

### 3.4 The text of a description (D5)

Rules for a description:

- **R1.** The first sentence says what the command does for the person who presses the key.
- **R2.** No name of a spec, an RFC, an issue, an audit or a decision.
- **R3.** No line "Bound to …" and no line "M-x discoverable via this docstring.": the page shows the key.
- **R4.** No name of a file of TypeScript, and no name of a function inside the editor that a person cannot use.
- **R5.** No value the command returns, unless the person uses the value.
- **R6.** One spelling of a key: `SPC`, `Enter`, `Tab`, `Escape`, `M-`, `C-`, as the key handler names them.
- **R7.** In a list, one row: the first sentence (D2). The whole text is on the page of the command.

**What holds the rules.** A test holds R2, R3 and R6 by a pattern, on every docstring that a help page can show: the table of the documentation and the docstrings of the modules of the editor. A reader holds R1, R4 and R5, because each asks what a sentence means for a person. The test is written before the first description is changed. The test of the first word on the branch of #430 is not a check of acceptance for this RFC.

**Who corrects the descriptions (D5).** A piece of this RFC corrects the descriptions that break a rule; B-repository records the baseline of the repository for screening.

**The reader of a docstring.** R6 cannot see a key that the reader of a docstring has already changed. The reader takes a backslash out twice (1.3, 1.8). The design repairs the reader: a backslash that is escaped in the source of a docstring stays in the text of the help. A test reads the docstring of `shell-start` from its source and checks that the text of the help keeps the backslash of the key.

### 3.5 No text lost at the edge of the window

A help page is composed from its whole text with the width of the window that shows it.

- A line of prose breaks before a word. A word longer than the line breaks anywhere.
- Every heading, key, description and definition stays in the buffer, and the buffer scrolls: the person can read all of it.
- No text is replaced by an ellipsis.
- When the window changes its width, the page is written again.

The page of a variable keeps its key `v` and its line of one piece, as today (ledger 1.8).

### 3.6 The other pages

- **The page of a function:** the docstring once, under the title: its copy in the definition that is shown is left out; the definition keeps the colours of #423; the module once, in the line of the signature (decision 3 of RFC-052 replaces the list of the modules under `— References —` by callers and callees); the headings with their face.
- **The page of a variable, the page of a key, the page of apropos, the list of M-x:** the same faces and the same rules.
- **#444:** piece 6 names the readers that #444 covers, records where each is in the code, and checks that each reader gives the documentation that is in the table only. The way the page of the mode falls back to the table today is in the ledger (1.8).

### 3.7 A search in a help page (D6)

In a help buffer, `/` asks for a word and keeps the rows that hold it. A second `/` with no word shows every row again. `Escape` leaves the search and shows every row.

- The search works on the page of the mode and on every page that lists keys or names.
- The headings stay on the page, so a person sees where a row comes from.
- `v` keeps its use on the page of a variable (decision 2 of RFC-052) and has a second use on the page of the mode (D3).

## 4. How each part is checked

The baselines of this section cite the records of section 1.

| # | Measure | What it reads | Today | Done when |
|---|---|---|---|---|
| M1 | The keys of a help buffer on its mode page | the text of the page, and what the shared function of 3.2 answers | B-keys and B-bindings | each key that acts on one row; the nine keys of help mode on the first nine rows of its list; the order of 3.1; `Unnamed action` without a link; a dash when there is no description; no form |
| M2 | The minor modes that are on | the text of the page, and the minor modes that are on | B-minors | each one named, with one sentence |
| M3 | The descriptions that break R1 to R5 | the patterns of section 8, then a reader | the union of B-notes and B-returns: a count for screening, not a count of violations | the patterns are run and their matches are kept; a reader writes, for each description it reads, the rule and the reason to accept it or to change it; no violation that a reader confirms is left |
| M4 | The elements with a face on a help page | a capture in HTML | B-style-mode, B-style-function, B-style-primitive | each heading, key, name of a mode and note has its face, on each kind of page |
| M5 | The words of the page lost at 80, 120 and 200 columns | scrolling captures that cover the whole page at each width | B-page-narrow, B-page-medium, B-page-wide | at each width the captured text, with the gutter and the breaks of the layout taken out, is the text of the page before its layout; every piece that is missing or changed makes the check fail |
| M6 | The names of a key | the text of the page and the names of the key handler | `Enter` and `RET`, `Tab` and `<Tab>` (1.3) | one spelling, the one of the key handler |
| M7 | The lines of the mode page of a help buffer | the text of the page | B-lines | under 80 |
| M8 | The search | a test that drives the keys through a real client | none | `/` and a word keep the rows that hold it; a second `/` shows every row |
| M9 | The backslash of a key in a docstring | a test | `C- ` on the page (1.3) | the text of the help keeps the backslash of the key of `shell-start` |
| M10 | A repeat on the page of a function | the whole text of the page of `help-follow`, the definition shown included | B-function-repeat | the docstring once, under the title; the module once, in the line of the signature |

Each measure keeps what it reads on a private editor, behind the guard: a capture, the result of a test, or the written decisions of a reader.

**The editorial gate.** Apart from the measures, codex reads the kept captures and writes a grade of readability with its reasons. It is a judgement, apart from the measures of acceptance. The decision of the user "Codex to 9, then land" is the gate of this RFC; the number of the judgement is not said to come from a capture.

## 5. Pieces

Each piece is a row of a queue: a branch of its own, red tests first, graded to 9.

1. **The page of `SPC h m`:** the function of 3.2 and the structure of 3.1. M1, M2, M7.
2. **The faces:** the five faces and their use on every page. M4.
3. **The text (D5):** the test of 3.4, then the descriptions that break a rule. M3.
4. **The names of the keys, and the reader of a docstring:** R6 and the repair of the backslash. M6, M9.
5. **No text lost.** M5.
6. **The other pages**, with #444: M10, and M3 to M6 on the kinds of page that this piece covers.
7. **The search in a help page** (D6). M8.

The order proposed: 1, 4, 5, 2, 3, 6, 7.

**A proposal on where piece 3 stands.** The user decided who corrects the descriptions (D5), not when. The proposal: piece 3 comes before the next piece of #430 that writes docstrings, so that no piece of #430 writes a line that piece 3 removes. The user has not decided this.

## 6. Against the decisions of RFC-052

RFC-052, section 11, holds ten decisions of the user on the help. This table records each way this RFC touches one of them. The first column quotes the question of each decision as that section writes it. A quoted choice of 2026-12-10 is a decision of the user; an extension that the choice does not establish is a proposal.

| The decision of RFC-052 (its question) | What RFC-054 does | The word of the user |
|---|---|---|
| 1. "Where s leads when the editor is a binary." | Not touched | — |
| 2. "How wide a value is written, and the key of the toggle." | Section 3.1 gives `v` a second use, on the page of the mode. Section 3.5 proposes to compose the other help pages with the width of the window. The page of the variable keeps its width and its key. | D3: "One count, v shows". The composition of the other pages is a proposal. |
| 3. "How exact callers and callees must be." | The module stays once, in the line of the signature | no new decision: RFC-054 keeps decision 3 |
| 4. "Which forms of the language are described first." | Not touched | — |
| 5. "Who writes the missing docstrings, and in which order." | This RFC does not write the missing ones; it corrects the ones that break a rule (3.4) | D5: "A piece of RFC-054" |
| 6. "Which keys the help buffer gains." | The help buffer gains `/` (3.7) | D6: "Yes, the key /" |
| 7. "A function redefined live." | Not touched | — |
| 8. "A function its module does not export." | Not touched | — |
| 9. "Three names shared with a function of TypeScript." | Not touched | — |
| 10. "The order of the phases." | Section 5 proposes that piece 3 of this RFC stands before the next piece of #430. That is a proposal on the order of the phases. | none: the user has not decided it |

When a section of the design changes a behaviour that an earlier decision covers, its row names the section and says whether the behaviour is kept, extended or replaced.

## 7. Risks and open questions

**Risks**

- **The tests that hold the text of a page** (`help-text-424`, `variable-page-425`, `help-page-faces`, `macro-page-428`, `special-forms-428`) compare a page with a record. Each piece changes the record and says why.
- **#430 writes the same docstrings.** If piece 3 does not stand before the next piece of #430, a piece of #430 can write a line that piece 3 removes.
- **The editor of the daemon and the frame of a client** (#418): the minor modes and the major mode of the page must be those of the buffer the client shows.
- **A key that depends on a state:** a key of the operator-pending state is not in the four levels. The page names the states it does not list.
- **The docstrings of the user** in `init.tlisp`: the test of 3.4 reads the editor, not the files, and says which docstring breaks a rule without changing it.
- **A test through a real client under the load of the suite** can lose a typed key (#426, #427, #428, #429). The test of the search (M8) is read alone and in the suite.
- **A page written again at each width** costs work each time the window changes its width. Today the page of a variable fits its value when the page is composed or toggled: `help-variable-page-fit` composes it again to take the width of the gutter into account (ledger 1.8). That fitting does not say that a page is written again when the window is resized: section 3.5 proposes that path.

**Open (proposals, until the user decides)**

- The default colour of each of the five faces (3.3).
- The order of a list of keys (3.1).
- The number of lines of M7.
- Where piece 3 stands against the pieces of #430 (section 5).

## 8. How the measures were read

**The four rules.** Each record of section 1 names its rule. The rule gives the file, what is counted and what is left out; the commands are below.

- **N-text.** The counts on `mode-help.txt` describe that file. It is made from the capture at 200 columns with the codes of the terminal taken out, and it keeps one line for each row of the page that has a number or a fold mark in the gutter: the blank rows (`~`) and the status line of the terminal are left out. A row of a binding is a line with `→  [`; a described row has the sign of the description after its bracket; the key is the text before `→`, without the spaces at its ends; the action is what is between the brackets. A pair that is repeated is a key with its whole action. The longest row is measured in characters of the string.
- **N-pattern.** The patterns below count the lines that match them. A count by a pattern is a count for screening, not a count of violations. A union counts a line once. A count on the repository names its revision, its paths and its pattern.
- **N-style.** A styled span is a `<span>` with a `style` that has not `opacity:0.6`. The number of the current row is one of them. A span holds text when what is between its tags is not empty; that does not say that the text is part of the help.
- **N-page.** With the codes of the terminal taken out, a row of the page is a line that begins with a number or a fold mark and the mark of the gutter. The blank rows and the row of the fold mark are counted; the status line of the terminal is not. The rows of a binding and the lines that end with `...` are counted among the rows of the page.

**The captures.** In the editor of the user (the socket of the demo editor), with the capture of the daemon:

    TMAX_SOCKET=<the socket of the editor> tmax --capture --size 80x24
    TMAX_SOCKET=<the socket of the editor> tmax --capture --size 120x45
    TMAX_SOCKET=<the socket of the editor> tmax --capture --size 200x500
    TMAX_SOCKET=<the socket of the editor> tmax --capture-html --size 120x60 --tab-bar

The page was opened by `tmax -e '(describe-mode)'` on the same socket. In a private editor (a private socket, a private `TMPDIR` and `HOME`): the page of `help-follow` and the page of `split-window`, by `tmax -e '(describe-function "NAME")'`.

A capture is not the page itself: the rows that end with `...` are cut in the capture (B-page-wide), and no count of a capture brings back what the capture cut.

**The patterns** (N-pattern), on `mode-help.txt`:

| Count | The patterns |
|---|---|
| A name of a spec, an RFC, an issue, an audit or a decision | `SPEC-[0-9]`, `RFC-0[0-9]+`, `#[0-9]{2,}`, `audit P`, `decision [0-9]`, `HELP2` |
| A file of TypeScript | `normal-handler\.ts` |
| A note on a sync stub | `sync stub` |
| A known limitation | `Known limitation` |
| A line that says where a command is bound | `Bound to [A-Z]` |
| A value returned | `Returns`, `returns`, `Answers the` |

**The commands on the repository** (N-pattern), on `origin/main` `390ad1c5`, in `src/tlisp/core` and `src/editor/api/documentation.ts`, each counted in lines and in files:

    git grep -n "Bound to" origin/main -- src/tlisp/core src/editor/api/documentation.ts
    git grep -nE "Bound to [A-Z]" origin/main -- src/tlisp/core src/editor/api/documentation.ts
    git grep -nF "M-x discoverable via this docstring" origin/main -- src/tlisp/core src/editor/api/documentation.ts

**The scripts.** `regenerate.ts` makes `mode-help.txt` and counts by N-text, N-pattern and N-page. `faces.ts` counts by N-style. They are kept with the captures, beside the repository (`tmax-lead-captures/`), not in it, with the verdicts of the readers.

The count of Emacs is from memory. No Emacs was run for this RFC.
