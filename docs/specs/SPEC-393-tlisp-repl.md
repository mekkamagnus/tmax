# SPEC-393 — The REPL buffer `tlisp-repl` (#393; RFC-051)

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
  bound in it.
- **Decision 4, one REPL.** When the debugger pauses, that same buffer is
  where the user looks at variables, redefines a function and continues.
  The pause is not built here.

## Where a pause would sit (decision 4)

A pause would sit at the prompt line: the debugger would print its report
above it and open a new prompt there, for the nested command loop, in the
same buffer. It would need three things from the mode: the function that
prints a line above the prompt, the function that starts a new prompt
line, and the rule that the text above the prompt stays as it is. The keys
would not change.

## The pieces

The work is landed in four pieces. Each one means something on its own,
is graded whole against its own criteria, and lands on its own.

| Piece | What it is | Where | Criteria |
|---|---|---|---|
| 1a | Fixed lines on a buffer | TypeScript | P1-1, P1-1b |
| 1b | The two primitives of the reader, and what `editor-eval-tlisp` says about an error | TypeScript | P1-2 to P1-5 |
| 2 | The mode: the buffer, the prompt, the keys, the evaluation, the printing | T-Lisp | C1 to C9 |
| 3 | `SPC l l`: the form at the cursor, from any buffer | T-Lisp | C10 |

## Piece 1 — the primitives (landed as 1a and 1b)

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
- `(buffer-set-fixed-lines N [name])` sets it; `(buffer-fixed-lines [name])`
  reads it. N is a whole number from 0 to the number of lines of the
  buffer.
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
- The number goes with the text wherever a buffer is made again from its
  text (a workspace saved and restored, brought into the editor, copied; a
  buffer copied to another workspace), and where the editor writes one of
  its log buffers again from the render of its log. It is at most the
  number of lines of the new text. A file opened into the buffer is a new
  buffer: it has no fixed lines.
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
  start-column, end-line, end-column, text}`: the top-level form that
  contains the cursor, reading strings and comments as the reader does.
  When the cursor is outside every form, it is the next top-level form that
  begins after the cursor. When there is none: `{ok nil, error
  "no-top-level-form-at-point"}`.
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

- [ ] P1-1. A change that would alter the text of a fixed line, or the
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
- [ ] P1-1b. Through the editor: `(buffer-set-fixed-lines N)` and
      `(buffer-fixed-lines)`; the primitives that change text are refused on
      a fixed line; the number is still there after a workspace is saved
      and read back, brought into the editor, and cloned; the inventory of
      the primitives is refrozen with the two names; the typecheck is clean
      in the four projects.
- [ ] P1-2. `(tlisp-form-complete-p "(+ 1 2)")` is `t`; `"(+ 1"` is `nil`;
      `"(+ 1 \"abc"` is `nil`; `"(+ 1 ; a comment"` is `nil`; `")"` is `t`;
      `""` and `"; only a comment"` are `nil`.
- [ ] P1-3. A `defun` of several lines: the cursor on its first line, in
      its middle, on its last, and after it gives that `defun`, with its
      place. A `(` inside a string or a comment does not open a form. No
      form: `{ok nil}`.
- [ ] P1-4. An error made by a form of a file: the diagnostic names the
      file, the line and the column. An error of a form typed in the REPL
      has no file: `file`, `line` and `column` are nil, and the message is
      there.
- [ ] P1-5. The inventory of the primitives is refrozen, and the typecheck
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
  protects the prompt prefix too. Each prompt has its own undo history.
  This keeps undo from crossing into a submitted form or the previous file.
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

- [ ] C1. `tlisp-repl` opens `*tlisp-repl*` in `tlisp-repl-mode` with a
      prompt in the buffer. A second call returns to the buffer that
      exists: nothing is added.
- [ ] C2. A key evaluates the form at the prompt in the running editor:
      a command defined there changes the editor at once. The proof: define
      a command, bind it to a key, press the key, see its effect.
- [ ] C3. The value is printed in the buffer under the form, as text, on
      a line that begins with `=> `.
- [ ] C4. The forms stay in the buffer. Both pairs of keys (K3) bring back
      the form before and the form after at the prompt, and Enter evaluates
      it again.
- [ ] C5. An error is shown in the buffer: its message and, when the error
      has them, its file, its line and its column (P1-4). No pause, no
      `*Backtrace*` buffer takes the frame.
- [ ] C6. The state is the live instance: a `defvar` made in the REPL is
      there in the next form, and in the interpreter that `tmax -e` uses.
- [ ] C7. The text above the prompt cannot be changed by the keys of the
      editor: not by typing, not by an operator of normal mode, not by
      paste, not by a key the user adds. The prompt line can.
- [ ] C8. A form of more than one line can be typed and evaluated: Enter on
      an incomplete form makes a newline, on a complete one evaluates
      (P1-2). `C-j` always makes a newline.
- [ ] C9. Closing the buffer (`q`) loses nothing of the instance. Opened
      again in the same session, the forms and the values are there — also
      after the buffer was killed.

## Piece 3 — the form of a file buffer

`SPC l l` (K7) in any buffer: the top-level form at the cursor (P1-3) is
evaluated through `editor-eval-tlisp`; the form, its value or its error is
printed above the current draft in `*tlisp-repl*` (created on demand).
The frame stays in the file at the original cursor position. Evaluation
uses the optional filename argument of `editor-eval-tlisp` and the reader’s
`source` field, which preserves the original line and column with whitespace.

- [ ] C10. A `defun` in a file buffer, the key, then the command runs with
      the new definition. `*tlisp-repl*` shows the form and its value; the
      buffer shown is still the file. Nothing else is bound in `SPC l`.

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
| `Enter` | normal mode, on a form of the buffer | evaluate that form again at a new prompt | proposed |
| `SPC l l` | any buffer | evaluate the top-level form at the cursor; the result in `*tlisp-repl*`; stay in the file | K7 |

Proposed also, a look and not a key: an error is printed as `Error: <the
message>` and, when the error has them, `   at <file>:<line>:<column>` on
the next line.

## Out of this issue

An agent typing into the REPL; the pause of the debugger; a changed module
loaded again (#406); saving the state of the instance.
