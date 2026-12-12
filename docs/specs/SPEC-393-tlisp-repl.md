# SPEC-393 — The REPL buffer `tlisp-repl` (#393; RFC-051)

**Status:** Landed 2026-12-13 (9 of 10 at grading round 2 by glm-5.4[1m]; the criteria of
the evidence judged once in the chain of the end: PASS). The work was done on the
branch `issue-393`, rebased on `main` `55152186` (the undo, #452) on 2026-12-12. Piece 1a had one grading round of its own (`GRADE/393/round-1.grade`: a
blocker and three findings, each answered in `c864c274`), and its second had no verdict.
Then the four pieces were graded together, as the REPL, against the criteria below (each
has a name, R-n: the verdict of a round gives one line by criterion):

- **Round 1 (2026-12-12, 16:56 to 17:03): 8 of 10 by glm-5.4[1m]** (codex answered
  with its usage limit). R-5 not met; six findings (two major, four minor), each read
  against the code, found true, and answered in `b4286cf1` after the coach
  (`GRADE/393/round-1/`). The new rows found a defect round 1 had not: at an empty
  prompt the keys of the history did nothing.
- **Round 2 (2026-12-13, 00:53 to about 01:00): 9 of 10 by glm-5.4[1m]** (codex at
  its limit again). Every criterion met; the six findings of round 1 closed; five
  minor findings, none needing a change of the design. The loop stops at the
  first 9. The five were closed after it, each recorded, without a new round:
  the evidence says on which head the mutations ran; R-6 says its limit and a
  row pins an error inside a function of a file; the way back from an empty
  prompt is asserted; two comments say what the code does (the saved text of
  the REPL; the span of each form in the parser, for the reader of #439).
- **The chain of the end (2026-12-13, 01:02 to 01:21), on `12eda047`:** the full
  unit suite once and the sweep once behind the gate, with the typecheck and
  the playbook alone (the record: R-21 to R-23). The criteria of the evidence
  were read once by glm-5.4[1m] (`GRADE/393/end/READ.md`): PASS, with one
  exception named — the alone-run of the row of #374 was on `b4286cf1` — which
  is closed: the row was run alone on the final head.



## Goal

A REPL **inside the editor**, like the `ielm` buffer of Emacs: a buffer of
its own mode where the user types a T-Lisp form at a prompt, evaluates it
in the running editor, and reads the value under the form. Today no value
ever goes into a buffer: `M-:` and the other eval commands write the status
line and `*Messages*`.

## Who uses it

The user at the keyboard, first (decision 3, "You first"). An agent gets
the same buffer later, by its keys. The buffer is for trying: a live change
counts when it is in a file (decision 5).

## The decisions of the user (2026-11-30; each through a question with options)

- **The name:** buffer `*tlisp-repl*`, command `tlisp-repl`, mode
  `tlisp-repl-mode`, the prefix `tlisp-repl--` for what is not exported.
- **K1, vim modal in the buffer.** The user types at the prompt in insert
  mode. Escape returns to normal mode INSIDE the buffer, where the user can
  move through the forms and the values, search and yank. `A` or `o`
  brings the user back to the prompt. `q` closes the buffer. So the rule of
  the readers of help, info and man — where q AND Escape leave — does not
  hold for this buffer.
- **K2, Enter.** Enter evaluates a complete form and prints the value under
  it. On an incomplete form Enter makes a newline, so a form of several
  lines can be typed. `C-j` always makes a newline.
- **K3, history.** BOTH pairs bring back the form before and the form after
  at the prompt: Up and Down, and `M-p` and `M-n`. Up and Down elsewhere in
  the prompt text move the cursor.
- **K4.** The REPL is opened with M-x only: `tlisp-repl`. No new global key.
- **K5, the look, as in ielm:**

  ```
  TLISP> (+ 1 2)
  => 3
  ```

- **K7.** From any buffer, `SPC l l` evaluates the top-level form at the
  cursor in the running editor and shows the result in `*tlisp-repl*`,
  without leaving the file. A new family `SPC l` (Lisp); nothing else is
  bound in it. Narrowed by decisions 15 and 16: not in the REPL, and only in
  a buffer whose major mode is `lisp`.
- **Decision 4, one REPL.** When the debugger pauses, that same buffer is
  where the user looks at variables, redefines a function and continues.
  The pause is not built here.

**Six decisions more (2026-12-12, about 16:50, through the dialog of questions with
options; the label is the one the user chose):**

- **9. What `u` undoes at a prompt: "Never the transcript".** A form submitted
  and its value stay for good; only what is typed at a prompt is one edit, and
  `u` at a fresh prompt says that there is nothing to undo. As built.
- **10. A draft, then `SPC l l`: "History starts anew".** The draft stays as
  text and is no longer undone after the evaluation from the file: one rule for
  every print. As built.
- **11. `apropos` and a docstring in the table: "A new issue for help".** Every
  primitive of TypeScript will carry the text of the table on its function
  value: #467. Not of this piece; nothing changes here until it is built.
- **12. `workspace-move-window` and a buffer without a file: "A new issue".**
  Filed after the REPL lands, with the log of the probe. Not of this piece.
- **13. A key to evaluate again a form of the transcript: "No key".** A form is
  recalled (`Up`, `M-p`) and submitted with `Enter`. As built.
- **14. A workspace brought into the editor: "Normal mode, press A".** The user
  presses `A` or `o` in the REPL to come back to the prompt. As built.

**Two decisions more (2026-12-12, about 17:10, through the same dialog, put after
the coach of round 1):**

- **15. `SPC l l` inside the REPL: "Refuse in the REPL".** The key does nothing
  there and the status line says to recall a form with `Up` or `M-p` and press
  `Enter`. K7 said any buffer: this one buffer is taken out.
- **16. `SPC l l` in a buffer that is not T-Lisp: "Only in T-Lisp buffers".** In
  a buffer whose major mode is not `lisp` the key does nothing and the status
  line says so. Before, the next token of any buffer was evaluated as T-Lisp: a
  plain word that named a function ran it. K7 said any buffer: it is now the
  buffers whose major mode is `lisp`.

## Where a pause would sit (decision 4)

A pause would sit at the prompt line: the debugger would print its report
above it and open a new prompt there, for the nested command loop, in the
same buffer. It would need three things from the mode: the function that
prints a line above the prompt, the function that starts a new prompt
line, and the rule that the text above the prompt stays as it is. The keys
would not change.

## The pieces

The work is in four pieces. Each one means something on its own. None has landed:
they are on one branch, and the branch is graded whole.

| Piece | What it is | Where | Criteria |
|---|---|---|---|
| 1a | Fixed lines and a fixed prefix on a buffer | TypeScript | R-1 to R-3 |
| 1b | The two primitives of the reader, and what `editor-eval-tlisp` says about an error | TypeScript | R-4 to R-7 |
| 2 | The mode: the buffer, the prompt, the keys, the evaluation, the printing, the undo | T-Lisp | R-8 to R-16, R-18 |
| 3 | `SPC l l`: the form at the cursor, from any buffer | T-Lisp | R-17 |
| — | The tests of earlier pieces, the docstrings, the checks | — | R-19 to R-23 |

**What changed on 2026-12-12**, after the rebase on the undo (#452) and the review of
the lead (seven findings, each closed by a commit of the branch):

1. The undo: ONE design, that of #452. The history of its own that the first session
   gave to a buffer with a prefix is gone (below, "The undo at the prompt").
2. The prefix goes with the text wherever a buffer is made again from its text. Before,
   nine places carried the count of fixed lines and none the prefix: after a workspace
   was applied, Backspace at the start of the prompt ate it.
3. The mode reads the count of the fixed lines from the buffer, never from a variable
   of its own. A buffer that comes back by a workspace brings its own count; with the
   variable, `SPC l l` printed the form at the top of the transcript.
4. The thirteen names the piece adds have a docstring; the tests of earlier pieces keep
   their exact counts, raised by the names of this piece; the record of the pages of
   `main` is that of `main`.
5. The playbook of the sweep runs (alone, then in the sweep).

The census of every class the piece touches is `GRADE/393/census.md`: where a buffer is
made again from its text, the writers of the mode, the readers of the span of a form,
the key `C-j`, the names added to the callables.

**After round 1** (2026-12-12, in `b4286cf1`): the census said wrongly that the parser
of the AST never reads the span of a form (it reads it for the root of the tree: P1-3
below); the place of a form has its row; `SPC l l` acts where its rule holds (decisions
15 and 16); the fixtures of the workspaces name the major mode the mode registers; a
typing recalled at an empty prompt works.


## Piece 1 — the primitives (the pieces 1a and 1b)

Editor logic stays in T-Lisp. A primitive is added only where T-Lisp
cannot do the thing itself, and the least one.

### P1-1. A buffer with fixed lines

Today a buffer is read-only as a whole or not at all: read-only has no
line, so it cannot say "above this line". Criterion C7 (the text above the
prompt cannot be changed by the keys of the editor) must hold for every
key, included the keys a user adds — and the buffer is vim modal (K1), so
the mode cannot take those keys away.

- A buffer has a number of **fixed lines**, 0 for every buffer that exists
  today.
- `(buffer-set-fixed-lines N [name [COLUMNS]])` sets it; `(buffer-fixed-lines [name])`
  reads it. N is a whole number from 0 to the number of lines of the buffer.
- **The fixed prefix.** With COLUMNS, the first COLUMNS characters of the first line
  that is free are fixed too, with the line break before them: the prompt `TLISP> `
  of the REPL. A text put in before the end of the prefix is refused, a deletion that
  begins before it is refused; at its end a text goes in. COLUMNS is at most the length
  of that line (`withFixedLines` refuses more). There is no primitive that reads it:
  the prefix is the buffer's, and travels with its text.

- **The fixed lines keep their text and the line breaks between them.** A
  change that would alter either is refused, whichever way round it is
  asked: text put into them, a character of them taken, a line among them
  taken or joined. The buffer is not changed, and the error names the
  change and the fixed lines — also where the change would not be seen, as
  an empty line put among empty fixed lines. A change that alters nothing
  is allowed anywhere. An empty line is a fixed line like any other: whether a buffer
  has fixed lines is asked of the number, never of the place where its
  text ends.
- **The break after the last fixed line may go, when the free lines taken
  with it end where a line ends**: the free lines can be deleted from the
  first of them to the end in one go (or up to the end of any free line),
  and a line can be opened right below the fixed ones. What remains begins
  on a line of its own; the last fixed line keeps its text. A join of the
  last fixed line with the line after it is refused.
- The rule is enforced in the one place every change of text passes, the
  buffer object itself: its `insert`, `delete` and `replace`. A buffer that
  an allowed edit makes keeps the number.
- The number AND the prefix go with the text wherever a buffer is made again
  from its text. Two doors: `TextBufferImpl.again(source, content)` for a buffer
  written again from the buffer that lives (a workspace brought into the editor or
  cloned, a buffer copied to another workspace, a log buffer rendered again, the log
  cleared); `TextBufferImpl.create(content, fixedLines, fixedPrefixColumns)` for a
  buffer read back from data, which holds the two numbers beside each other
  (`fixedLines`, `fixedPrefixColumns`: the state of the editor, the file of a
  workspace, the older list form). Data saved before has no such field: no prefix.
  Both are bounded by the new text: the number to its lines, the prefix to the first
  line that is free. Every member is in the census (A1 to A15). A file opened into
  the buffer, a buffer created, a tab: a new buffer, which has no fixed lines.

- The decision is written in an ADR: the way a half-fixed buffer is made.

### P1-2. Is this text a complete form?

Use the same reader as the live interpreter. An unfinished form needs more input, while a complete invalid form should produce a diagnostic.

- `(tlisp-form-complete-p TEXT)` is `t` when TEXT holds a complete
  top-level form, and `nil` when it does not: the text stops in the middle
  of a list or of a string, or it has no form at all (nothing typed, blanks
  and comments only). Text the reader refuses for another reason (a `)`
  with no `(`) is `t`: the form is complete and wrong, and the REPL shows
  the error.

### P1-3. The top-level form at the cursor

`buffer-sexp-before-point` scans the current line only. A `defun` has
several lines.

- `(buffer-top-level-form-at-point)` returns `{ok t, start-line,
  start-column, end-line, end-column, text, source}`: the FIRST top-level
  form that ENDS after the cursor, reading strings and comments as the reader
  does. That is the form the cursor is in (from its first character to the
  character before its last); the cursor before a form, or in the gap between
  two, gives the next one. The column after the last character of a form is
  outside it. When no form ends after the cursor: `{ok nil, error
  "no-top-level-form-at-point"}`. The end column is the one after the last
  character. `source` is the text preceded by as many line breaks and spaces
  as keep it at its place, so that an error names the line and the column of
  the file.
- **The parser.** Before this piece every top-level form had the span of the
  FIRST token of the text. Now each has its own: from its first token to its
  last. One reader outside this piece changes with it, and the code is right:
  the root of the tree of a T-Lisp file (`tlispParser.parse`) ends where its
  last form ends, where it ended at the first token. So `getNodeAtPosition`
  and the primitives of the syntax tree find a node in every form of a
  `.tlisp` buffer, where they found none past the first token; after the last
  form they find the root, and after its end nothing. The row pins it.
- A quote, a quasiquote or a comma that touches the opening parenthesis is
  part of the form.

### P1-4. What an error says about its source

`editor-eval-tlisp` keeps the original `{ok, value, error}` fields.
The interpreter also supplies diagnostic information (RFC-043, phase 1).

- On an error the hashmap has `"diagnostic"`: nil when the error carries
  none, or `{code, message, file, line, column}`; `file`, `line` and
  `column` are nil when the error does not have them. Nothing else of the
  hashmap changes.

### Criteria of piece 1

- [x] **R-1** (P1-1). A change that would alter the text of a fixed line, or the
      break between two fixed lines, is refused by `insert`, `delete` and
      `replace`, whichever way round it is asked; the buffer is not changed
      by a refused one. A change that alters nothing is allowed. A change at
      or below the first free line is allowed, and gives what it gives in a
      buffer without fixed lines. The break after the last fixed line goes
      with the free lines taken with it when they end where a line ends, and
      not otherwise: a join of the last fixed line with the line after it
      is refused. The number survives an allowed edit. Every buffer that
      exists today has 0 and behaves as before.
      The proof states the rule a second time as the spec itself: a change
      is made as if nothing were fixed, and the first N lines of its result
      must be the first N lines of the buffer. On eight shapes of buffer
      (an empty buffer; one line; an empty first line; every line empty;
      with and without a last empty line): every position, every text to
      insert, every range to delete and every replacement, against every
      count of fixed lines; and a fuzz with a fixed seed.
      And every key of the editor that changes text and exists: on a fixed
      line the fixed lines stay whole; on a free line the text and the mode
      are those of a buffer without fixed lines. Every cell is seen to act
      (the same keys, with nothing fixed, change something) or is declared
      inert with its reason; pairs are two editors that have lived the same
      life.
- [x] **R-2** (P1-1b). Through the editor: `(buffer-set-fixed-lines N)` and
      `(buffer-fixed-lines)`; the primitives that change text are refused on
      a fixed line; the number is still there after a workspace is saved
      and read back, brought into the editor, and cloned; the inventory of
      the primitives is refrozen with the two names; the typecheck is clean
      in the four projects.
- [x] **R-3** (the prefix, P1-1c). `(buffer-set-fixed-lines N name COLUMNS)` fixes
      the first COLUMNS characters of the first line that is free, with the line
      break before them: an insert or a delete that begins before the end of the
      prefix is refused, at its end a text goes in. The prefix goes with the text
      wherever a buffer is made again from its text, by place: the buffer object;
      saved as data and read back (and the two older forms of the data); saved to
      disk by the workspace manager and loaded again; a workspace brought into the
      editor and taken out of it; one cloned in the daemon; the reconcile of a
      workspace and its log buffer; the log buffer written again by a message and by
      its clearing; a file buffer moved to another workspace by the RPC on a daemon
      of the process. The prefix is at most its line, none when every line is fixed
      or the line is empty. **The real path of the REPL:** the workspace is taken out
      of the editor and brought into it again (`exportWorkspace`, `applyWorkspace`);
      `u` says that there is nothing to undo and changes nothing; Backspace at the
      start of the prompt changes nothing; an insert before the end of the prompt is
      refused and one at its end goes in.

- [x] **R-4** (P1-2).  `(tlisp-form-complete-p "(+ 1 2)")` is `t`; `"(+ 1"` is `nil`;
      `"(+ 1 \"abc"` is `nil`; `"(+ 1 ; a comment"` is `nil`; `")"` is `t`;
      `""` and `"; only a comment"` are `nil`.
- [x] **R-5** (P1-3). A `defun` of several lines: with the cursor before it, on
      its first line, in its middle and on its last line up to the character
      before its end, the form is that `defun` with its place (`start-line`,
      `start-column`, `end-line`, `end-column`: the column after its last
      character) and its `source`. From the column after its end the form is
      the next top-level form, from a line between the two also; after the end
      of the last form of the buffer there is none (`{ok nil, error}`). A `(`
      inside a string and a `( )` inside a comment open and close nothing. And
      the span of each top-level form is its own: the root of the tree of a
      T-Lisp file ends where its last form ends, and the node at a position is
      found in the last form and not after the last.
- [x] **R-6** (P1-4). An error made by a form of a file: the diagnostic names the
      file, the line and the column, and the REPL prints `at <file>:<line>:<column>`
      under the message. The place is that of the error, wherever the form was
      typed: an error made inside a function defined in a file and called at
      the prompt of the REPL names the file, the line and the column. An error
      of a form typed at the prompt, or made inside a function defined there:
      the message is there, no line `at` follows it, and `file`, `line` and
      `column` of its diagnostic are nil.
- [x] **R-7** (P1-5).  The inventory of the primitives is refrozen, and the typecheck
      is clean in the four projects.

## Piece 2 — the mode

All of it is T-Lisp, in `src/tlisp/core/commands/tlisp-repl.tlisp`, on the
pattern of the readers in `describe.tlisp` and of the capture buffer: how
the buffer is made, how it is marked with its mode, how the keys of the
mode are bound, how the buffer is left and the frame goes back to the
buffer the user came from.

- **The buffer** `*tlisp-repl*` is created at the first call, with its
  major mode `tlisp-repl-mode`. A second call returns to the buffer that exists.
- **The prompt** begins on the first line after the fixed transcript.
  The whole draft following `TLISP> ` stays editable across lines. The
  optional column count in `(buffer-set-fixed-lines count name columns)`
  protects the prompt prefix too. The number of fixed lines is read from
  the buffer (`(buffer-fixed-lines "*tlisp-repl*")`): the mode keeps no
  count of its own. The module keeps one value for a buffer that was
  killed: the text as it was left and the number of its fixed lines, to
  make the buffer again from.
- **The undo at the prompt** is the undo of #452, with no history apart:
  the history is the buffer's, by its name, and what is typed between the
  entry of the insert mode and its exit is one edit.
  - A letter typed at the prompt is undone by `u` (`Undid: insert`), and
    typed again by `C-r`. A form recalled in place of a draft goes with
    the draft.
  - **Each print begins the history of the buffer anew.** What is printed
    is transcript: `u` never takes it back. `tlisp-repl--print` ends with
    the primitive `(undo-history-forget)`, which forgets the history of
    the buffer that is current, the edit begun in it and the visit of the
    insert mode open in it, and those of no other buffer. So `u` at a new
    prompt says `Already at oldest change`, and `C-r` there `Already at
    newest change`.
  - Enter leaves the insert mode before the print and enters it again
    after: the visit of the typing is closed (and forgotten with the
    rest), and the next begins at the new prompt.
  - `SPC l l` from a file begins the history anew in the same way: a draft
    typed at the prompt before it stays as text, and is no longer undone
    (decision 10).

- **Terminal input** distinguishes Return (CR) from Ctrl-J (LF). In modes
  without a Ctrl-J binding, LF retains the usual newline behaviour.
- **The evaluation** goes through `editor-eval-tlisp`: the same interpreter
  as `tmax -e` and the daemon's `eval`.
- **The state of the mode** — the list of the forms typed, where one is in
  it, the buffer the user came from — lives in variables of the module.
- **Closing** (`q`) buries the buffer and shows the buffer the user came
  from, as the readers do. The buffer stays: opened again, its forms are
  there. If the buffer is killed, the forms and the values are put back
  from one variable that holds the text of the buffer. That costs one
  variable, so it is kept.

### Criteria of piece 2

- [x] **R-8** (C1).  `tlisp-repl` opens `*tlisp-repl*` in `tlisp-repl-mode` with a
      prompt in the buffer. A second call returns to the buffer that
      exists: nothing is added.
- [x] **R-9** (C2).  A key evaluates the form at the prompt in the running editor:
      a command defined there changes the editor at once. The proof: define
      a command, bind it to a key, press the key, see its effect.
- [x] **R-10** (C3).  The value is printed in the buffer under the form, as text, on
      a line that begins with `=> `.
- [x] **R-11** (C4).  The forms stay in the buffer. Both pairs of keys (K3) bring back
      the form before and the form after at the prompt, and Enter evaluates it again — at a prompt
      where a draft was typed and at an empty prompt too (a recall with no draft puts
      the form at the prompt).
- [x] **R-12** (C5).  An error is shown in the buffer: its message and, when the error
      has them, its file, its line and its column (P1-4). No pause, no
      `*Backtrace*` buffer takes the frame.
- [x] **R-13** (C6).  The state is the live instance: a `defvar` made in the REPL is
      there in the next form, and in the interpreter that `tmax -e` uses.
- [x] **R-14** (C7).  The text above the prompt cannot be changed by the keys of the
      editor: not by typing, not by an operator of normal mode, not by
      paste, not by a key the user adds. The prompt line can.
- [x] **R-15** (C8).  A form of more than one line can be typed and evaluated: Enter on
      an incomplete form makes a newline, on a complete one evaluates
      (P1-2). `C-j` always makes a newline.
- [x] **R-16** (C9).  Closing the buffer (`q`) loses nothing of the instance. Opened
      again in the same session, the forms and the values are there — also
      after the buffer was killed.

## Piece 3 — the form of a file buffer

`SPC l l` (K7), in a buffer whose major mode is `lisp` and not in the REPL
(decisions 15 and 16; elsewhere it does nothing and says why): the top-level form at the cursor (P1-3) is
evaluated through `editor-eval-tlisp`; the form, its value or its error is
printed above the current draft in `*tlisp-repl*` (created on demand).
The frame stays in the file at the original cursor position. Evaluation
uses the optional filename argument of `editor-eval-tlisp` and the reader’s
`source` field, which preserves the original line and column with whitespace.

- [x] **R-17** (C10). A `defun` in a file buffer, the key, then the command runs with
      the new definition. `*tlisp-repl*` shows the form and its value; the
                  buffer shown is still the file. `SPC l l` is the one key under `SPC l`
      (by a row on `key-bindings`). In the REPL the key does nothing and the
      status line says why (decision 15); in a buffer whose major mode is not
      `lisp` it does nothing and the status line says why, and no REPL buffer
      is made (decision 16).
      When the REPL buffer came back by a workspace with its fixed lines,
      into an editor where the module begins fresh, the form and its value
      are printed above the draft and every line above the draft stays
      fixed.

## The rest: the tests of earlier pieces, the docstrings, the checks

- [x] **R-18** (C11). The undo at the prompt, as above: a letter typed is one
      edit, undone with its message and typed again by `C-r`; `u` and `C-r` at a
      new prompt say that there is nothing to do and change nothing; after a
      submitted form, `u` takes back only what was typed at the new prompt; a
      form recalled in place of a draft goes with the draft; `SPC l l` begins
      the history anew; `u` in the REPL never restores the text of another
      buffer, and `u` in a file never touches the REPL. The primitive
      `undo-history-forget` forgets the history of the current buffer alone, the
      edit begun in it and the visit open in it, keeps that of another buffer,
      and refuses an argument.
- [x] **R-19** (C12). Each of the thirteen names the piece adds to the callables
      has a docstring: the page of the function never says that there is no
      documentation, the line of the list of the callables is its first line, and
      the examples the pages give answer what they say.
- [x] **R-20** (C13). A test of an earlier piece keeps its exact counts, raised
      by the names of this piece, and its title says them: S-3 and S-4 of SPEC-429
      (254 commands, 1608 callables); the two S-8 of SPEC-428 (eleven rows; three
      rows more for `form`); the counts are asserted. The record of the pages of
      `main` is the record of `main`. One page of it differs from the page of this
      code: the page of `key-bind` names the module of the REPL among its
      references; the two suites that compare that page (SPEC-424 H-3, SPEC-425
      V-8) read that reference apart, and their titles say so.
- [x] **R-21** (E1). The typecheck is clean in the four projects (`GRADE/393/typecheck-5.log`). This is the record of the chain of the end, on the final code.
- [x] **R-22** (E2). The full unit suite, once in the chain of the end on the final code, behind the gate (`GRADE/393/full-unit-5.log`): 8164 pass, 18 fail, 432 files. The sixteen are exactly the known set (the 16 of #345: each is in the record of the tab of the undo, `GRADE/452/full-suite.log` of `tmax.wt-rfc052`). One more failed in this run, and it is not of this piece: the row of #374 "the daily note from a buffer in another folder", which takes the date in UTC (`toISOString`) where the editor makes the note of the local date, and so fails every day between local midnight and 08:00 (UTC+8); this run crossed midnight. It fails alone the same way on the final head `12eda047` (`GRADE/393/issue-374-alone-final.log`: 01:26, 47 pass, 1 fail). It is the row of a test on `main`, and it is in the record of the undo too. In this run one row outside the set failed under the load of another tab and passes alone on the same head: the row of #290 "a remote-only ref detaches but is NAMED" (`GRADE/393/issue-290-alone.log`: 21 pass, 0 fail).
- [x] **R-23** (E3). The sweep, once in the chain of the end on the final code, behind the gate (`GRADE/393/sweep-5.log`): 60 passed, 3 failed (322.44s) — 60 PASS lines (the 60 of the record and the playbook of this one), and the two known failures (#343 `eval-27`, #344 `eval-47`). The playbook of the piece passes alone too (`GRADE/393/playbook-alone-5.log`). In the sweep `tests/baseline.tmax-use.ts` failed: its two captures were taken one second apart (`time: 17:20:48Z` against `17:20:49Z`); it passes alone on the same head (`GRADE/393/sweep-baseline-alone.log`).

## The keys

Decided (K1 to K5, K7) unless marked *proposed*. Spelled as the key
handler names them (#368).

| Key | Where | What it does | |
|---|---|---|---|
| `M-x tlisp-repl` | anywhere | opens `*tlisp-repl*`, or returns to it | K4 |
| the printable keys | insert mode, at the prompt | type the form | K1 |
| `Enter` | insert mode | a complete form: evaluate it and print the value; an incomplete one: a newline | K2 |
| `C-j` | insert mode | a newline, always | K2 |
| `Up`, `Down` | insert mode, on the last line of the prompt | the form before, the form after | K3 |
| `Up`, `Down` | insert mode, on an earlier line of the prompt text | move the cursor | K3 |
| `M-p`, `M-n` | insert mode | the form before, the form after | K3 |
| `Escape` | insert mode | normal mode, inside the buffer | K1 |
| `A`, `o` | normal mode, in the buffer | back to the prompt, in insert mode | K1 |
| `q` | normal mode, in the buffer | close the buffer: the buffer the user came from is shown | K1 |

| `SPC l l` | the normal mode, in a buffer whose major mode is `lisp` | evaluate the top-level form at the cursor; the result in `*tlisp-repl*`; stay in the file. In the REPL and in a buffer of another mode: nothing, and the status line says why | K7, 15, 16 |

A form of the buffer is evaluated again by recalling it (`Up`, `M-p`) and
pressing `Enter` (R-9). There is no key for it in the normal mode (decision 13).

Proposed also, a look and not a key: an error is printed as `Error: <the
message>` and, when the error has them, `   at <file>:<line>:<column>` on
the next line.

## The census (the classes A to D, as `GRADE/393/census.md` holds them)

<!-- CENSUS:BEGIN (written by GRADE/393/census-to-spec.ts from GRADE/393/census.md) -->
## A. Every place that makes a buffer again from its text (the count of fixed lines and the prefix travel together)

A buffer has two numbers that go with its text: how many lines at its top are fixed, and how many characters at
the start of the first line that is free. `TextBufferImpl.again(source, content)` is the door for a buffer written
again from the buffer that lives; `TextBufferImpl.create(content, fixedLines, fixedPrefixColumns)` is the door for
a buffer read back from data.

| # | Where | What | Closed by |
|---|---|---|---|
| A1 | `src/server/server.ts:427` `cloneWorkspace` | a workspace cloned | `again`; 3b "a workspace cloned in the daemon", "brought into the editor and taken out" |
| A2 | `src/server/rpc/handlers/workspaces.ts:216` `workspace-move-window` | a buffer copied to another workspace | `again`; 3b "a FILE buffer … moved by the RPC" |
| A3 | `src/editor/runtime/workspace-runtime.ts:70` `reconcileWorkspace` | every buffer of a workspace brought in | `again`; 3b "a workspace brought into the editor"; the real path of finding 1 |
| A4 | `src/editor/runtime/workspace-runtime.ts:74` | `*Messages*` written again from the render | `again` of the log of the workspace; 3b "the reconcile … its LOG buffer" |
| A5 | `src/editor/editor.ts:457` (`setBuffer` of the logging) | a log buffer rendered again by a message | `again`; 3b "the log buffer written again by a message" |
| A6 | `src/editor/tlisp-api.ts:1131` `clear-messages` | the log cleared: one empty line | `again`; 3b "…and by its clearing" |
| A7 | `src/core/workspace.ts:798` (`workspaceToData`) | a workspace saved as data | `fixedPrefixColumns` beside `fixedLines`; 3b "saved as data and read back" |
| A8 | `src/core/workspace.ts:598` (the load of a saved workspace) | a workspace read from its file | `create` with the two numbers; 3b "saved to disk … and loaded again" |
| A9 | `src/core/workspace.ts:349` (the hash of a workspace) | whether a saved workspace changed | the field is in the hash; the same row (a load that finds the workspace changed reads it again) |
| A10 | `src/server/serialize.ts:516` (`workspaceToData` of the daemon's serializer) | the state of the editor saved | the field; 3b "saved as data and read back" |
| A11 | `src/server/serialize.ts:589` (`dataToWorkspace`) | the state read back | `create`; the same row |
| A12 | `src/server/serialize.ts:704` (`deserializeBufferList`) | the older list form | `create`; the same row, four records |
| A13 | `src/core/workspace.ts:242` (a workspace created with an initial content) | a NEW buffer | none, by the spec (P1-1): a new buffer has no fixed lines |
| A14 | `src/editor/editor.ts:3175` `createBuffer` (a file opened, a buffer created, a tab) | a NEW buffer (a file attached again is read again) | none, by the spec (P1-1) |
| A15 | `src/tlisp/core/commands/tlisp-repl.tlisp` — the count of the mode | the mode kept its own count (`tlisp-repl--fixed`) and set it on the buffer at `SPC l l` | the count is read from the buffer; the module keeps text and count together only to make a killed buffer again; "the REPL buffer comes back by a workspace … into an editor where the module begins fresh". Found 2026-12-12 while the spec was read against the code; NOT in the review of the lead |

The two numbers are bounded where a buffer is made again: the count to the lines of the text, the prefix to its
first line that is free (`create`).

## B. Every writer of the mode this piece adds (the census of SPEC-452 holds every writer of the editor)

| # | Where | What it does with the visit | Closed by |
|---|---|---|---|
| B1 | `tlisp-repl.tlisp:38` `tlisp-repl-resume` (`editor-set-mode "insert"`) | opens a visit at the prompt | "a letter typed at the prompt is one edit"; "A brings the user back to the prompt" (the real path of finding 1) |
| B2 | `tlisp-repl.tlisp:123` `tlisp-repl-enter` (`editor-set-mode "normal"`) | closes the visit of the typing; `tlisp-repl-resume` opens the next at the new prompt | "after a submitted form, u takes back only what was typed at the new prompt"; the mutation without this line is seen by two rows |
| B3 | `tlisp-repl.tlisp:140` `tlisp-repl-eval-at-point` (`editor-set-mode "normal"` in the file) | the mode of the file after the evaluation | "SPC l l evaluates in the source buffer"; the playbook |
| B4 | `src/editor/handlers/insert-handler.ts:67-75` | a major mode may own a special key of the insert mode (Enter here): the command runs, the mode is not changed | "REPL handles terminal input, multiline drafts, recall, errors, live definitions and reopening"; "Ctrl-J keeps ordinary insert-mode newline behaviour" |
| B5 | `undo-history-forget` (`src/editor/api/undo-redo-ops.ts`) | drops the visit open in the buffer and the edit begun in it | the row of the primitive |
| B6 | `src/editor/editor.ts:3050` (a workspace applied sets the normal mode) | the editor is in the normal mode after a workspace is brought in: the user presses `A` | the real path of finding 1 (the cursor and the mode after `A`) |

## C. Every reader of the span of a form (the parser gives each top-level form its own span)

Before this piece every top-level form had the span of the FIRST token of the text (`findStartToken` answered
`this.tokens[0]`). Now a form's span begins at its first token and ends at its last.

| # | Reader | What it reads | Closed by |
|---|---|---|---|
| C1 | `src/editor/api/eval-ops.ts:103` `buffer-top-level-form-at-point` | `form.span` of a top-level form: its text, its place, its source | "the form at the cursor by the position of the cursor, with its place" |
| C2 | `src/syntax/ast/parsers/tlisp-parser.ts:152-153` `tlispParser.parse` | `forms[0].span.start` and `forms[last].span.end`: the span of the ROOT of the tree (its nodes come from `form.value`). Since this piece that span ends where the last form ends; before, it ended at the first token of the text. So `getNodeAtPosition` (`tree-ops.ts:13`) and the primitives of the syntax tree that use it (`ast-ops.ts`, `navigation-ops.ts`, `navigation.ts`) find a node in every form of a `.tlisp` buffer, where they found none past the first token. | "the span of each top-level form is its own: the root of the tree …" (round 1, finding 1: this row said "never") |
| C3 | `src/tlisp/interpreter.ts:312` `parseProgramCached` | the forms are evaluated; the evaluator reads `getSourceSpan(expr)` of the value (`evaluator.ts:772,1527`, `function-calls.ts:151`, `stdlib.ts:384`), never `ParsedForm.span`. The `.span` at `interpreter.ts:219,236,335` is the span of an error or of a token | no row needed: nothing changed there |

L1 row 7 (#439, parked) fixes the same defect in its own way. It lands after this piece: it takes the fix that is
on main then, and keeps its own rows. Told to the lead.

## D. Every key the terminal sends under another name now (`C-j`)

| # | Where | What |
|---|---|---|
| D1 | `src/frontend/render/input.ts:116` | LF (10) is the key `C-j`; CR (13) stays `\n`, which the key handler names `Enter` (`editor.ts:2795`) |
| D2 | `src/editor/editor.ts:2844` | where nothing is bound to `C-j` for the mode that is current, the key keeps the behaviour of a newline |
| D3 | `src/tlisp/core/commands/tlisp-repl.tlisp:147` | the one binding of `C-j`: a newline, in the insert mode of `tlisp-repl-mode` |
| D4 | `test/unit/alt-chord-399.test.ts` (door 2) | the table of the decoder by hand: the expected value of LF is `C-j` |
<!-- CENSUS:END -->

## Where each criterion is checked

| Criterion | The rows |
|---|---|
| R-1, R-2, R-3 | `test/unit/fixed-lines-393.test.ts` (doors 1 to 4, and 3b for the prefix) |
| R-4, R-5 | `test/unit/tlisp-repl-393.test.ts` (the reader; the enclosing or the next form) |
| R-6 | `test/unit/tlisp-repl-393.test.ts` (the failures of a source carry the place in the file) |
| R-7 | `test/unit/editor-api-registry.test.ts`, `.chore44-baseline/api-names-static.txt` |
| R-8 to R-10, R-12, R-14 to R-16 | `test/unit/tlisp-repl-393.test.ts`; `tmax-use/playbooks/tlisp-repl.yaml` through a daemon |
| R-11, R-18 | `test/unit/tlisp-repl-393.test.ts` (the rows of the undo; THE REAL PATH of finding 1); the playbook |
| R-13 | `test/unit/alt-chord-399.test.ts` (door 2: the table of the decoder); `tlisp-repl-393.test.ts` |
| R-17 | `test/unit/tlisp-repl-393.test.ts` (three rows); the playbook |
| R-19 | `test/unit/tlisp-repl-393.test.ts` (the thirteen names); `command-docstrings-429.test.ts` |
| R-20 | `command-docstrings-429.test.ts`, `special-forms-428.test.ts`, `help-text-424.test.ts` |
| R-21 to R-23 | `GRADE/393/`: the logs of the typecheck, of the full unit suite and of the sweep |

The evidence of the live half (`GRADE/393/`): the logs of every run named here,
made behind the guard of the private socket, temp folder and home
(`GRADE/393/private-run.sh`, `gate.sh`, `chain.sh`). Each log names in its first
line the head it ran on. The runs before the fix of a defect are on the head that
had the defect, by design (`red-*.log`, `probe-*.log`). Four of them name
`9baa1de3`: the work-in-progress commit before its trailer was repaired, the tree
of `54d96e2c` under another message (`git diff 9baa1de3 54d96e2c` is empty), before
the mode was changed by `19878d74`. The four mutations of the fix of round 1
(`mutation-no-set-mode-2.log`, `no-repl-guard`, `no-lisp-guard`,
`recall-by-replace`) name `9b461dcd`, the head before that fix, and ran on the
working tree with the fix in it and not yet committed (`b4286cf1`): two of them
remove guards that do not exist at `9b461dcd`. Each is seen by its row. The probes that measured before
the code: `probe-undo-with-own-history.log`, `probe-undo-452-alone.log`,
`probe-stale-count.log`, `probe-move.log`, `probe-round1.log`.


## Out of this issue

An agent typing into the REPL; the pause of the debugger; a changed module
loaded again (#406); saving the state of the instance.

## Open (proposals, until the user decides; a point here is no finding)

The six points that were here (what `u` undoes at a prompt; `SPC l l` and a
draft; `apropos` and a docstring in the table; `workspace-move-window` and a
buffer without a file; a key to evaluate again a form; the mode after a
workspace is brought in) were decided by the user on 2026-12-12: decisions 9 to
14, above.

1. **The limit of #452 at the prompt.** A typing that leaves the text as it was
   (a letter typed, then erased, in one visit) is recorded when the buffer object
   changed: `u` then says `Undid: insert` and puts back the same text.
2. **L1 row 7 (#439) and the span of a form.** Both fix the same defect of the
   parser (every top-level form had the span of the first token). This piece
   lands its fix first; #439, which comes after, takes the fix on `main`.
