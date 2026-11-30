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

The work is landed in three pieces. Each one means something on its own,
is graded whole against its own criteria, and lands on its own.

| Piece | What it is | Where | Criteria |
|---|---|---|---|
| 1 | The three primitives the mode needs, and what `editor-eval-tlisp` says about an error | TypeScript | P1-1 to P1-4 |
| 2 | The mode: the buffer, the prompt, the keys, the evaluation, the printing | T-Lisp | C1 to C9 |
| 3 | `SPC l l`: the form at the cursor, from any buffer | T-Lisp | C10 |

## Piece 1 — the primitives

Editor logic stays in T-Lisp. A primitive is added only where T-Lisp
cannot do the thing itself, and the least one.

### P1-1. A buffer with fixed lines

Today a buffer is read-only as a whole or not at all, and read-only is
enforced by the buffer primitives of `buffer-ops.ts` alone: about
twenty-five other primitive files change text on the buffer object past
that guard. Criterion C7 (the text above the prompt cannot be changed by
the keys of the editor) must hold for every key, included the keys a user
adds.

- A buffer has a number of **fixed lines**, 0 for every buffer that exists
  today. Lines 0 to N−1 cannot change.
- `(buffer-set-fixed-lines N [name])` sets it; `(buffer-fixed-lines [name])`
  reads it.
- The rule is enforced in the one place every change of text passes, the
  buffer object itself: `insert`, `delete` and `replace` refuse a change
  that begins in the fixed lines, and a change that would take away or cut
  a line break between a fixed line and the next. The buffer is not
  changed, and the error names the line and the number.
- A buffer that an allowed edit makes keeps the number.
- The decision is written in an ADR: the way a half-fixed buffer is made.

### P1-2. Is this text a complete form?

T-Lisp has no access to its own reader.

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

`editor-eval-tlisp` returns `{ok, value, error}` today; the error is the
message alone. The interpreter's error carries more (RFC-043, phase 1).

- On an error the hashmap has `"diagnostic"`: nil when the error carries
  none, or `{code, message, file, line, column}`; `file`, `line` and
  `column` are nil when the error does not have them. Nothing else of the
  hashmap changes.

### Criteria of piece 1

- [ ] P1-1. A line of the fixed lines cannot be changed by `insert`,
      `delete` or `replace`, wherever the change starts; a change at or
      below the first free line can. The buffer is not changed by a
      refused one. The number survives an allowed edit. Every buffer that
      exists today has 0 and behaves as before.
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
  major mode `tlisp-repl`. A second call returns to the buffer that exists.
- **The prompt line** is the last line of the buffer: `TLISP> ` and what
  the user types after it. The lines above it — the forms and their values
  — are the fixed lines of the buffer (P1-1). Only the function that
  prints moves that line down.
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
printed in `*tlisp-repl*` (made if it does not exist); the frame stays in
the file.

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
