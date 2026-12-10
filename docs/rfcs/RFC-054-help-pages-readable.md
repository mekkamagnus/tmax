# RFC-054: Help pages a person can read: the mode page, colour and the text

**Status:** Proposed 2026-12-10, with the eight decisions of the user quoted under "Decisions of the user". Written by the lead at the word of the user. Nothing is implemented. Every design, face name, colour and file path below is a proposal, where a decision does not say it.

**Related:** [RFC-052](RFC-052-help-after-helpful.html) (the help after helpful; its section 11 holds the decisions of the user on the help), #423 (the faces on the help page), #426 (the definition that runs), #429 and #430 (the docstrings), #444 (the five readers that do not read the table), #368 (the levels of the keymaps), [RFC index](index.md)

**Measured on:** `main` `390ad1c5`, in the editor of the user (a `*Help*` buffer, the minor modes Indent, Wiki, WikiC and Ln on) and in a private editor. Section 8 says how each number was read and which file holds it.

## Decisions of the user

The words of 2026-12-10, quoted. The first two are sentences of the user; the others are the labels of the options the user chose through questions.

1. "What would be the grade for the mode help currently shown on 'demo-editor' tab? Readability and comparison to Emacs mode help space h m"
2. "what about colorization and readability of the content. Create an rfc with the current weaknesses you have listed above"
3. D1, what the mode page lists: "Only the keys that act". (Each key on one row, by mode; a key of another mode that does not act here is not on a row.)
4. D2, a row of a list: "One sentence a row". (The whole description is on the page of the command.)
5. D3, the keys of the other modes: "One count, v shows". (One line gives their count; `v` shows that list and hides it again.)
6. D4, the faces: "Five faces, themed". (Five faces on every help page; the theme of the user can change each one.)
7. D5, who corrects the descriptions that break a rule: "A piece of RFC-054". (Before piece 2 of #430.)
8. D6, a search in a long help page: "Yes, the key /".
9. D7, the keys of the state of the editor: "The current state".
10. This RFC: "Codex to 9, then land".

Nothing else is a decision of the user. What is still open stands under "Open".

## 0. Summary

The page of `SPC h m` gives **3 of 10** for readability and **3 of 10** against Emacs `C-h m`. The lead gave that number, and a separate session of `glm-5.4[1m]` gave the same number on a capture of the same page.

- The page lists 291 rows: every key bound in the state of the editor, taken from every major mode. It names no minor mode. A key is on up to five rows, and nothing says which row acts in the buffer.
- The help pages have colour on the title, the links, the code of a definition and three headings. On the mode page the rows have no colour at all.
- The descriptions carry notes for a developer: spec numbers, issue numbers, "Bound to SPC h f. M-x discoverable via this docstring."
- At the edge of the window a line is cut with `...`, and the rest of that line is lost.

The design has seven parts: a mode page with one row for each key that acts in the buffer, by mode; five faces on every help page; rules for the text of a description, held by a test and a reader; one spelling for a key; no text lost at the edge of the window; the same on the other pages; a search in a help page.

## 1. What is wrong today

### 1.1 The page of `SPC h m`

`help-mode-text` (`src/tlisp/core/commands/describe.tlisp`) asks `describe-mode-data` (`src/editor/api/describe-ops.ts`) for the bindings of the state of the editor. It writes `key  →  [command]  ; docstring` for each. It does not read the minor modes.

| Measure | Value |
|---|---|
| Lines of the page | 474 (470 hold text; 4 are empty) |
| Rows of a binding | 291 |
| Rows with a description | 184 |
| Rows with a raw form and no description | 107, for example `i  →  [(progn (vim-count-reset) (editor-set-mode "insert"))]` |
| Distinct keys | 258 |
| Keys on more than one row | 21: `q` on five, `Escape` on four, `Enter` on four |
| The same key and the same command on more than one row | 4: `g =` four times; `g h`, `g O`, `g x` twice |
| One key with more than one command | 17 keys; `g b` is `markdown-backlinks` on one row and `markdown-jump-back` on the next |
| Lines with a note for a developer (five kinds) | 42 |
| Lines that state a value the command returns | 12 |
| Minor modes named | none, with four on |
| The rows of the nine keys of help mode | lines 10, 29, 47, 53, 204, 325, 326, 331 and 332 of 474 |
| The longest row | 195 characters |

The buffer was a help buffer. Its nine keys were among the keys of markdown, Info, man, the windows and fikra. For `q` the rows are on lines 7 (the macro recorder), 10 (`help-bury`), 15, 18 and 22. The first row a person reads is the macro recorder. The row that acts is the second.

The rows are in the order in which the modules were loaded. There is no other order in the list.

### 1.2 Colour on the help pages

A capture of a page as HTML holds one styled span for each coloured or bold run of text, and a span that holds no character. The count below is of the spans with a style, without the grey of the gutter of the line numbers; it includes the number of row 1.

| Page | Styled spans (those that hold text) | What has colour |
|---|---|---|
| The mode page (60 rows at 120 columns) | 12 (6) | The status line and `Mode: normal` in bold. No row of a binding. The capture has no tab bar. |
| The page of a function of T-Lisp (`help-follow`) | 62 (52) | The title and the three headings (bold), the links `[name]` (blue), the definition (the colours of T-Lisp), the path (underlined) |
| The page of a primitive of TypeScript (`split-window`) | 16 (10) | The title and the three headings (bold), one link (blue) |

On every page the docstring under the title, the keys and the line of the module are plain. On the mode page the headings are plain too: on a page of 474 lines all the text has one colour but `Mode: normal`.

### 1.3 The text of a description

| What is on the page | Example | How many |
|---|---|---|
| A name of a spec, an RFC, an issue, an audit or a decision | "(HELP2, decision 6)", "SPEC-CHANGED (audit P2.5): the which-key popup MUST was descoped…", "(#374, the user's decision on F9…)" | 19 lines on the mode page |
| A file of TypeScript | "(handled by macro-dispatch-record in normal-handler.ts)" | 1 line |
| A note on a sync stub | "read-string is a sync stub" | 2 lines |
| A known limitation with a call to make by hand | "Known limitation: if the SetDescribeKeyPending next-key dispatch is not yet wired end-to-end, drive (describe-key "j") directly via eval" | 2 lines, under `SPC h k` and under `C-h k` |
| A line that says where a command is bound | "Bound to RET in help-mode.", "Bound to SPC h f. M-x discoverable via this docstring." | 20 lines on the mode page; 44 lines in 8 files on `main` for `Bound to`, 36 in 8 for `Bound to` and a key, 10 lines in 3 files for the line on M-x |
| A description under another key | `C-h f  →  [(describe-function-at-point)]  ; … Bound to SPC h f.` | on the mode page |
| A form in the place of a command | `[(vim-delete-char (vim-count-consume 1))]` | 107 rows |
| The value a command returns | "Returns the buried name." | 12 lines |

The five first kinds together are on 42 lines; with the last kind, 54.

One key has several names on one page: `Enter` and `RET`, `Tab` and `<Tab>`, `g t` and `gt`, `m-;` and `m-:` beside `M-c`. The key `SPC` is printed as a blank in one row. One sentence lost its key. `shell.tlisp` (line 14) writes `Press C-\\ to return to the editor.`; the page shows `Press C- to return to the editor.`: the reader of a docstring takes the backslash out twice.

### 1.4 Text lost at the edge of the window

A line that is longer than the window is cut with `...`. The text between the cut and the next line is not written.

```
q  →  [(help-bury)]  ; Leave the help buffer (q, or Escape, in help-mode...
the buffer that was shown when this help session was opened — the buffer
```

The docstring says "…in help-mode): bury *Help* and show the buffer that was shown…". The words `): bury *Help* and show` are on no line of the page.

| Width of the capture | Rows of the page in the capture | Rows of a binding | Rows of a binding that end with `...` | Other lines that end with `...` |
|---|---|---|---|---|
| 80 columns | 22 | 5 | 4 | 2 |
| 120 columns | 43 | 12 | 0 | 1 (the line of the major mode) |
| 200 columns | the whole page | 292 | 8 | 0 |

The page is written once, without the width of the window. The capture cuts it.

### 1.5 The page of a function

- The docstring is on the page twice: under the title and inside the definition.
- The module is on the page three times: in the line of the signature, in the line `From module:` and under `— References —`.
- The docstring repeats "Bound to RET in help-mode." under the title, and `— Key bindings —` says `Enter`.

### 1.6 What Emacs gives for `C-h m`

From memory of `describe-mode` of Emacs. Emacs was not captured: the second axis of the grade has no capture.

| Emacs `C-h m` | tmax today |
|---|---|
| The major mode and its docstring | yes |
| Each minor mode that is on, with its docstring | no |
| The keys that act in this buffer, one row a key | no: every key of the state of the editor |
| One list under a heading for each mode | no: one list |

tmax gives two things Emacs does not: the docstring under a row, and the state of the editor.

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

Keys of other modes that do not act here: 282   (v shows them)
```

- The title names the major mode. The state of the editor stands in the heading of its list, and it is the state that is current (D7).
- Each minor mode that is on has one line: its name and the first sentence of its docstring.
- The keys are in lists: one for the major mode, one for each minor mode that binds keys, one for the state of the editor.
- A row holds the key, the name of the command and the first sentence of its description (D2). `Enter` on a row opens the page of the command, with the whole description.
- A row with no description shows the name of the command and a dash. It never shows a form.
- The keys of the other major modes are not on a row (D1). One line gives their count (D3); `v` shows that list and hides it again.

**A proposal on the order of a list.** Today the rows follow the load of the modules. The proposal: a key of one character first, in the order of the ASCII table, then the keys with a prefix, by prefix. The same order on every page that lists keys.

### 3.2 One row for each key that acts

`describe-mode-data` gives today every key bound in the state of the editor, from every major mode. The page needs the binding a key press reaches in THIS buffer.

After #368 the lookup of a key in normal mode goes through four levels: the keymap of the buffer, the keymaps of the minor modes that are on, the major mode, the keymap of the state of the editor. The first level that knows the key decides (`keymap-inner-lookup`, `src/tlisp/core/keymaps.tlisp`; `src/editor/handlers/normal-handler.ts`). One point of that order is not a simple chain: a prefix of the keymap of the state is taken before a prefix of the major mode.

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

**What holds the rules.** A test holds R2, R3 and R6 by a pattern, on every docstring that a help page can show: the table of the documentation and the docstrings of the modules of the editor. A reader holds R1, R4 and R5, because each asks what a sentence means for a person. The test is written before the first description is changed.

No test on `main` `390ad1c5` holds the first word of a docstring: the test of #430 on the first word is on the branch of that piece.

**Who corrects the descriptions (D5).** A piece of this RFC corrects the descriptions that break a rule: the 44 lines "Bound to", the 10 lines on M-x, and the notes for a developer. The piece comes before piece 2 of #430, and #430 goes on with the rules from then on.

**The reader of a docstring.** R6 cannot see a key that the reader of a docstring has already changed. The reader takes a backslash out twice (`shell.tlisp` writes `C-\\`; the page shows `C- `). That is a defect of the reader, to file as an issue of its own: it is not closed by a rule on the text.

### 3.5 No text lost at the edge of the window

A help page is written with the width of the window that shows it, as the page of a variable is (#425). A long row breaks before a word, and the next line begins under the description. When the page cannot be written again, the row ends at the end of a word with `…`, and the whole description is on the page of the command. In both cases no word is dropped, on any line of the page.

### 3.6 The other pages

- **The page of a function:** the docstring once, under the title; the definition with its colours; the module once, in the line of the signature (decision 3 of RFC-052 replaces the list of the modules under `— References —` by callers and callees); the headings with their face.
- **The page of a variable, the page of a key, the page of apropos, the list of M-x:** the same faces and the same rules.
- **#444:** the five readers that do not read the table read it. The mode page reads the table today (`describe-mode-data`, `src/editor/api/describe-ops.ts:212`). The five readers of #444 do not: their lines show no description for a name whose docstring is in the table only.

### 3.7 A search in a help page (D6)

In a help buffer, `/` asks for a word and keeps the rows that hold it. A second `/` with no word shows every row again. `Escape` leaves the search and shows every row.

- The search works on the page of the mode and on every page that lists keys or names.
- The headings stay on the page, so a person sees where a row comes from.
- `v` keeps its use on the page of a variable (decision 2 of RFC-052) and has a second use on the page of the mode (D3).

## 4. How each part is checked

| # | Measure | Today | Done when |
|---|---|---|---|
| M1 | The keys of a help buffer on its mode page | 258 distinct keys on 291 rows | each key that acts on one row; the nine keys of help mode on the first nine rows of its list |
| M2 | The minor modes that are on | none named | each one named, with one sentence |
| M3 | The lines of the mode page that break R2 to R5 | 54 (42 for R2 to R4 and the note, 12 that state a returned value) | 0, by the test for R2, R3 and R6 and by a reader for R1, R4 and R5 |
| M4 | The elements with a face on a help page | the title, the links, the code, the three headings, the status line | each heading, key, name of a mode and note has its face, read from a capture in HTML |
| M5 | The words of the page lost at 80, 120 and 200 columns | on each row that ends with `...` | 0: the capture holds every word of the text of the page, line of the major mode included |
| M6 | The names of a key | `Enter` and `RET`, `Tab` and `<Tab>` | one spelling, the one of the key handler |
| M7 | The lines of the mode page of a help buffer | 474 | under 80 |
| M8 | The search | none | `/` and a word keep the rows that hold it; a second `/` shows every row; a test drives the keys through a real client |
| M9 | The grade of a reader that did not write the page | 3 of 10 on the axis of readability | 9 or more, by codex, on the axis of readability. The axis against Emacs has no capture: its grade is a judgement and is given as one. |

Each measure is read from a capture of a private editor, behind the guard, and the capture is kept.

## 5. Pieces

Each piece is a row of a queue: a branch of its own, red tests first, graded to 9.

1. **The page of `SPC h m`:** the function of 3.2 and the structure of 3.1. M1, M2, M7.
2. **The faces:** the five faces and their use on every page. M4.
3. **The text:** the test of 3.4, then the descriptions that break a rule (D5). It comes before piece 2 of #430. M3.
4. **The names of the keys.** M6.
5. **No text lost.** M5.
6. **The other pages**, with #444.
7. **The search in a help page** (D6). M8.
8. **The grade of a reader** on the page: M9.

The order proposed: 1, 4, 5, 2, 3, 6, 7, 8.

## 6. Against the decisions of RFC-052

RFC-052, section 11, holds ten decisions of the user on the help. This RFC touches four of them. On three the user decided on 2026-12-10; on the fourth the decision of RFC-052 stands:

| Decision of RFC-052 | What RFC-054 does | The word of the user |
|---|---|---|
| 2. `v` puts the value of a variable on one line and back | `v` keeps that use and has a second use on the page of the mode (3.1) | D3: "One count, v shows" |
| 3. The list of the modules that mention a name leaves the page | The module stays once, in the line of the signature | no new decision: RFC-054 keeps decision 3 |
| 5. An agent writes the missing docstrings, each one checked | This RFC does not write the missing ones; it corrects the ones that break a rule (3.4) | D5: "A piece of RFC-054" |
| 6. The keys the help buffer gains are `s` and `v` | The help buffer gains `/` (3.7) | D6: "Yes, the key /" |

The six other decisions (1, 4, 7, 8, 9, 10) are not touched.

## 7. Risks and open questions

**Risks**

- **The tests that hold the text of a page** (`help-text-424`, `variable-page-425`, `help-page-faces`, `macro-page-428`, `special-forms-428`) compare a page with a record. Each piece changes the record and says why.
- **#430 writes the same docstrings.** Piece 3 comes before piece 2 of #430 (D5), so that no piece of #430 writes a line that piece 3 removes.
- **The editor of the daemon and the frame of a client** (#418): the minor modes and the major mode of the page must be those of the buffer the client shows.
- **A key that depends on a state:** a key of the operator-pending state is not in the four levels. The page names the states it does not list.
- **The docstrings of the user** in `init.tlisp`: the test of 3.4 reads the editor, not the files, and says which docstring breaks a rule without changing it.
- **A test through a real client under the load of the suite** can lose a typed key (#426, #427, #428, #429). The test of the search (M8) is read alone and in the suite.

**Open (proposals, until the user decides)**

- The default colour of each of the five faces (3.3).
- The order of a list of keys (3.1).
- The number of lines of M7.
- Where the pieces stand against the phases of RFC-052, beside piece 3 before piece 2 of #430.

## 8. How the measures were read

In the editor of the user (the socket of the demo editor), with the capture of the daemon:

    TMAX_SOCKET=<the socket of the editor> tmax --capture --size 80x24
    TMAX_SOCKET=<the socket of the editor> tmax --capture --size 120x45
    TMAX_SOCKET=<the socket of the editor> tmax --capture --size 200x500
    TMAX_SOCKET=<the socket of the editor> tmax --capture-html --size 120x60 --tab-bar

The page was opened by `tmax -e '(describe-mode)'` on the same socket. In a private editor (a private socket, a private `TMPDIR` and `HOME`): the page of `help-follow` and the page of `split-window`, by `tmax -e '(describe-function "NAME")'`.

The counts come from the text of the captures. Each count is made by a command on one file, and the command is kept with the captures:

| Count | The file | The rule |
|---|---|---|
| The lines and the rows of the page | `mode-help.txt` (one line a row of the page, without the numbers of the gutter) | a row of a binding is a line with `→  [`; a row with a description has `  ; ` after the brackets |
| A note for a developer | `mode-help.txt` | five patterns: `SPEC-[0-9]\|RFC-0[0-9]+\|#[0-9]{2,}\|audit P\|decision [0-9]\|HELP2`; `normal-handler\.ts`; `sync stub`; `Known limitation`; `Bound to [A-Z]` |
| A value returned | `mode-help.txt` | `Returns\b\|returns\b\|Answers the` |
| The rows that end with `...` | the capture at each width, with the codes of the terminal taken out | a line that ends with `...` |
| A styled span | the capture in HTML | a `<span>` with a `style` that has not `opacity:0.6` (the gutter) |
| The lines of a docstring on `main` | `src/tlisp/core` and `src/editor/api/documentation.ts` | `git grep -n` on `origin/main` |

The captures, the scripts of the counts and the verdicts of the readers are kept by the lead beside the repository (`tmax-lead-captures/`), not in it.

The count of Emacs is from memory. No Emacs was run for this RFC.
