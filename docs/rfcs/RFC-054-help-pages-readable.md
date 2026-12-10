# RFC-054: Help pages a person can read: the mode page, colour and the text

**Status:** Proposed 2026-12-10. Written by the lead at the word of the user. Not approved beyond the two decisions quoted under "Decisions of the user". Nothing is implemented.

**Related:** [RFC-052](RFC-052-help-after-helpful.html) (the help after helpful: the pages of a function, a variable, the special forms), #423 (the faces on the help page), #426 (the definition that runs), #429 and #430 (the docstrings), #444 (the five readers that do not read the table), #368 (the levels of the keymaps), [RFC index](index.md)

**Measured on:** `main` `390ad1c5`, in the editor of the user (a `*Help*` buffer, the minor modes Indent, Wiki, WikiC and Ln on) and in a private editor. The captures are named in section 8.

## Decisions of the user

1. "What would be the grade for the mode help currently shown on 'demo-editor' tab? Readability and comparison to Emacs mode help space h m" (2026-12-10)
2. "what about colorization and readability of the content. Create an rfc with the current weaknesses you have listed above" (2026-12-10)

These decide that the page of `SPC h m` was graded and that this RFC is written. Every design, face, rule, number of lines and name below is a proposal. The questions of section 7 are open.

## 0. Summary

The page of `SPC h m` gives **3 of 10** for readability and **3 of 10** against Emacs `C-h m`. Two readers gave that number: the lead and a separate session of `glm-5.4[1m]` that read the same capture.

- The page lists 291 rows: every key bound in the state of the editor, taken from every major mode. It names no minor mode. A key is on up to five rows, and nothing says which row acts in the buffer.
- The help pages have colour on the title, the links and the code of a definition only. On the mode page the rows have no colour at all.
- The descriptions carry notes for a developer: spec numbers, issue numbers, "Bound to SPC h f. M-x discoverable via this docstring."
- At 80 columns a description is cut at the edge of the window, and the rest of that line is lost.

The proposal has six parts: a mode page with one row for each key that acts in the buffer, by mode; five faces on every help page; rules for the text of a description, held by a test; one spelling for a key; no text lost at the edge of the window; the same on the other pages.

## 1. What is wrong today

### 1.1 The page of `SPC h m`

`help-mode-text` (`src/tlisp/core/commands/describe.tlisp`) asks `describe-mode-data` for the bindings of the editor state. It writes `key  →  [command]  ; docstring` for each. It does not read the minor modes.

| Measure | Value |
|---|---|
| Lines of the page | 470 |
| Rows of a binding | 291 |
| Rows with a description | 184 |
| Rows with a raw form and no description | 107, for example `i  →  [(progn (vim-count-reset) (editor-set-mode "insert"))]` |
| Distinct keys | 258 |
| Keys on more than one row | 21: `q` on five, `Escape` on four, `Enter` on four |
| Lines with a note for a developer | 43 |
| Minor modes named | none, with four on |
| Where the nine keys of help mode stand | lines 5 to 339 of 470 |
| The longest row | 195 characters |

The buffer was a help buffer. Its nine keys were among the keys of markdown, Info, man, the windows and fikra. For `q` the first row a person reads is the macro recorder. The row that acts is the fourth.

### 1.2 Colour on the help pages

A capture of the page as HTML holds one styled span for each coloured or bold run of text.

| Page | Styled spans in the first rows | What has colour |
|---|---|---|
| The mode page (60 rows at 120 columns) | 12 | The status line, the tab, and `Mode: normal` in bold. No row of a binding. |
| The page of a function of T-Lisp (`help-follow`) | 62 | The title (bold), the links `[name]` (blue), the definition (the colours of T-Lisp), the path (underlined) |
| The page of a primitive of TypeScript (`split-window`) | 16 | The title (bold) and one link |

On every page the text that a person reads most is plain: the docstring under the title, the headings (`— Source —`, `— Key bindings —`, `— References —`), the keys, the descriptions. On a page of 470 lines all the text has one colour.

### 1.3 The text of a description

| What is on the page | Example | How many |
|---|---|---|
| A name of a spec, an RFC, an issue, an audit or a decision | "(HELP2, decision 6)", "SPEC-CHANGED (audit P2.5): the which-key popup MUST was descoped…", "(#374, the user's decision on F9…)" | 43 lines on the mode page |
| A line that says where a command is bound | "Bound to RET in help-mode.", "Bound to SPC h f. M-x discoverable via this docstring." | 36 lines in 8 files; 10 lines in 3 files |
| A file of TypeScript | "(handled by macro-dispatch-record in normal-handler.ts)" | on the mode page |
| The value a command returns | "Returns the buried name." | many rows |
| A form in the place of a command | `[(vim-delete-char (vim-count-consume 1))]` | 107 rows |
| A note for the developer in a page of the help | "Known limitation: if the SetDescribeKeyPending next-key dispatch is not yet wired end-to-end, drive (describe-key "j") directly via eval" | twice, under `SPC h k` and under `C-h k` |
| A description under another key | `C-h f  →  [(describe-function-at-point)]  ; … Bound to SPC h f.` | on the mode page |

One key has several names on one page: `Enter` and `RET`, `Tab` and `<Tab>`, `g t` and `gt`, `m-;` and `m-:` beside `M-c`. The key `SPC` is printed as a blank in one row. One sentence lost its key: "Press C- to return to the editor."

### 1.4 At 80 columns a description loses text

The first line of a description is cut at the edge of the window with `...`. The text between the cut and the next line is not written.

```
q  →  [(help-bury)]  ; Leave the help buffer (q, or Escape, in help-mode...
the buffer that was shown when this help session was opened — the buffer
```

The docstring says "…in help-mode): bury *Help* and show the buffer that was shown…". The words `): bury *Help* and show` are on no line of the page. Six rows of a binding end with `...` at 120 columns; at 80 columns most do.

### 1.5 The page of a function

- The docstring is on the page twice: under the title and inside the definition.
- The module is on the page twice: in the line of the signature and under `— References —`.
- The docstring repeats "Bound to RET in help-mode." under the title, and `— Key bindings —` says `Enter`.

### 1.6 What Emacs gives for `C-h m`

From memory of `describe-mode` of Emacs; Emacs was not captured.

| Emacs `C-h m` | tmax today |
|---|---|
| The major mode and its docstring | yes |
| Each minor mode that is on, with its docstring | no |
| The keys that act in this buffer, one row a key | no: every key of the state of the editor |
| One list under a heading for each mode | no: one list |

tmax gives two things Emacs does not: the docstring under each row, and the state of the editor.

## 2. Goals and non-goals

**Goals**

1. A person opens `SPC h m` in any buffer and finds in one screen what each key does there.
2. A person can tell a key, a command and a description apart without reading them.
3. Every sentence of a help page is written for the person who presses the key.
4. No word of a description is lost at any width of the window.

**Non-goals**

- To change what a key does.
- To make the help of tmax the same as the help of Emacs. It takes the four points of section 1.6 and keeps the docstring under a row.
- The docstrings that are missing (#430). This RFC is about how a docstring is shown and how it is written, not about which are missing.

## 3. Design

### 3.1 The page of `SPC h m`

```
Help mode
Read-only navigation mode for *Help*.

Minor modes on in this buffer
  Indent   <one sentence on what it does>
  Wiki     <one sentence>
  WikiC    <one sentence>
  Ln       <one sentence>

Keys that act in this buffer
  Help mode
  Enter    help-follow          Open the page of the name under the cursor.
  Tab      help-next-ref        Move to the next name.
  …
  The state of the editor: normal
  SPC h f  describe-function-at-point   Open the page of a function.
  …

Keys of other modes that do not act here: 280   (v shows them)
```

- The title names the major mode, not the state of the editor. The state stands in a heading of its list.
- Each minor mode that is on has one line: its name and the first sentence of its docstring.
- The keys are in lists, one for the major mode, one for each minor mode that binds keys, one for the state of the editor.
- In a list: the key, the name of the command, and the first sentence of its description on one row. The whole description is on the page of the command (`Enter` on the row).
- The keys of the other major modes are not on the page. One line says how many there are, and `v` shows them.

### 3.2 One row for each key that acts

`describe-mode-data` gives today every key bound in the state of the editor, from every major mode. The page needs the binding a key press reaches in THIS buffer.

After #368 the lookup of a key in normal mode goes through four levels: the keymap of the buffer, the keymaps of the minor modes that are on, the major mode, the keymap of the state of the editor. The first level that knows the key decides.

The proposal: one function that answers, for a buffer, the key that acts and its level. The page and the key handler call the same function. A key is on one row, under the heading of the level that answers it. A binding of a lower level that the key does not reach is in the list of the keys that do not act.

A prefix is a row of its own: `g` is a prefix of the markdown mode, and the page says so.

### 3.3 The faces of the help pages

| Element | Face (a proposal for the name) | Default in the dark theme |
|---|---|---|
| The title of the page | as today: bold | bold |
| A heading of a section | `help-heading` | bold, the colour of a mode in the status line |
| The name of a mode | `help-mode-name` | the colour of `defun` in the code of a definition |
| A key | `help-key` | the colour of a string in the code |
| The name of a command, when it is a link | as today: a link | blue |
| A description | `help-text` | the colour of the text of the editor |
| A note (a key that does not act, a count) | `help-note` | the colour of a comment in the code |

- The same faces are on every help page: the page of a function, of a variable, of a key, the page of apropos, the list of M-x.
- A theme of the user changes each face, as it changes the selection today.
- The faces of #423 on the definition stay.

### 3.4 The text of a description

A description is the first line a person reads. Rules:

- **R1.** The first sentence says what the command does for the person who presses the key. The test of #430 on the first word holds this today for the table.
- **R2.** No name of a spec, an RFC, an issue, an audit or a decision.
- **R3.** No line "Bound to …" and no line "M-x discoverable via this docstring.": the page shows the key.
- **R4.** No name of a file of TypeScript, and no name of a function inside the editor that a person cannot use.
- **R5.** No value the command returns, unless the person uses the value.
- **R6.** One spelling of a key: `SPC`, `Enter`, `Tab`, `Escape`, `M-`, `C-`, as the key handler names them.
- **R7.** In a list, one row: the first sentence. The whole text is on the page of the command.

A test holds the rules. It reads every docstring that a help page can show: the table of the documentation, the docstrings of the modules of the editor. It fails on each pattern of R2 to R5, and on a key written another way than the handler names it. The test is written before the first description is changed.

A row with no description shows the name of the command and a dash. It never shows a form.

### 3.5 No text lost at the edge of the window

A help page is written with the width of the window that shows it, as the page of a variable is (#425). A long row breaks before a word, and the next line begins under the description. When the page cannot be written again, the row ends at the end of a word with `…`, and the whole description is on the page of the command. In both cases no word is dropped.

### 3.6 The other pages

- **The page of a function:** the docstring once, under the title; the definition with its colours; the module once; the headings with their face.
- **The page of a variable, the page of a key, the page of apropos, the list of M-x:** the same faces and the same rules.
- **#444:** the five readers that do not read the table read it. Without it a row shows no description for most names.

## 4. How each part is checked

| # | Measure | Today | Done when |
|---|---|---|---|
| M1 | The keys of a help buffer on its mode page | 258 distinct keys on 291 rows | each key on one row; the nine keys of help mode on the first nine rows of its list |
| M2 | The minor modes that are on | none named | each one named, with one sentence |
| M3 | The descriptions that break R2 to R5 | 43 lines on the mode page | 0, by the test of 3.4 |
| M4 | The elements with a face on a help page | the title, the links, the code | each heading, key, name of a mode and note has its face, read from a capture in HTML |
| M5 | The words of a description lost at 80, 120 and 200 columns | some on each cut row | 0: the text of the page holds every description word for word |
| M6 | The names of a key | `Enter` and `RET`, `Tab` and `<Tab>` | one spelling, the one of the key handler |
| M7 | The lines of the mode page of a help buffer | 470 | under 80 |
| M8 | The grade of a reader that did not write the page | 3 of 10 today | 9 or more on the two axes of section 1, by codex |

Each measure is read from a capture of a private editor, behind the guard, and the capture is kept.

## 5. Pieces

Each piece is a row of a queue: a branch of its own, red tests first, graded to 9.

1. **The page of `SPC h m`:** the function of 3.2 and the structure of 3.1. M1, M2, M7.
2. **The faces:** the five faces and their use on every page. M4.
3. **The text:** the test of 3.4, then the descriptions that break a rule. M3.
4. **The names of the keys.** M6.
5. **No text lost.** M5.
6. **The other pages**, with #444.
7. **The grade of a reader** on the page: M8.

The order proposed: 1, 4, 5, 2, 3, 6, 7. Pieces 1, 4 and 5 change the page; 2 and 3 change how it looks and reads.

## 6. Risks

- **The tests that hold the text of a page** (`help-text-424`, `variable-page-425`, `help-page-faces`, `macro-page-428`, `special-forms-428`) compare a page with a record. Each piece changes the record and says why.
- **#430 writes the same docstrings.** If #430 goes on with its rules and not with R2 to R5, its pieces write lines that piece 3 removes. The rules should stand before piece 2 of #430.
- **The editor of the daemon and the frame of a client** (#418): the minor modes and the major mode of the page must be those of the buffer the client shows.
- **A key that depends on a state:** a key of the operator pending state is not in the four levels. The page names the states it does not list.
- **The docstrings of the user** in `init.tlisp`: the test of 3.4 reads the editor, not the files, and says which docstring breaks a rule without changing it.

## 7. Decisions for the user

- **D1.** What the mode page lists: the keys that act in the buffer (the proposal), or every key of the state of the editor as today, with the keys that act first?
- **D2.** In a list: the first sentence on the row and the whole text on the page of the command (the proposal), or the whole description under the row as today?
- **D3.** The keys of the other modes: one line with a count, shown by `v` (the proposal), or absent?
- **D4.** The five faces and their defaults. Can a theme of the user change each one?
- **D5.** Who corrects the descriptions that break a rule today (the 36 lines "Bound to", the 10 lines "M-x discoverable", the notes): a piece of this RFC (the proposal), or #430 as it goes?
- **D6.** A way to search in a long help page, for example `/` to keep the rows that match.
- **D7.** The page shows the keys of the state of the editor that is current (the proposal), or of the three states (normal, insert, visual)?

## 8. How the measures were read

In the editor of the user (the socket of the demo editor), with the capture of the daemon:

    TMAX_SOCKET=<the socket of the editor> tmax --capture --size 80x24
    TMAX_SOCKET=<the socket of the editor> tmax --capture --size 200x500
    TMAX_SOCKET=<the socket of the editor> tmax --capture-html --size 120x60 --tab-bar

The page was opened by `tmax -e '(describe-mode)'` on the same socket. In a private editor (a private socket, a private `TMPDIR` and `HOME`): the page of `help-follow` and the page of `split-window`, by `tmax -e '(describe-function "NAME")'`.

The counts come from the text of the captures: a row of a binding is a line with `→  [`; a styled span is a `<span>` with a `style`, without the gutter of the line numbers. The captures and the verdict of the second reader are kept by the lead beside the repository (`tmax-lead-captures/`), not in it.

The count of Emacs is from memory. No Emacs was run for this RFC.
