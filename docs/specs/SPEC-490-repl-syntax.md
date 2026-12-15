# SPEC-490 — The REPL buffer gets its colours (<issue #490>)

Status: in grading, branch `issue-490`

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-490-repl-syntax.md` beside this file. This file changes only when the goal, a
criterion, a decision or a point under Open changes. Rule: `rules/specs.md`.

Planned 2026-12-15 on the branch `issue-490`, from `main` `8f5e4e74`, before any change of the
source. Every number below was measured on `8f5e4e74`, and where, is in the record.

## Goal

In the buffer `*tlisp-repl*` a form has the colours of the same form in a `.tlisp` buffer; the
prompt `TLISP> `, the marker `=>` of a value and the lines of an error are told apart by a face; a
value is not painted like code. The colour is a property of the mode of the REPL: it is made again
from the text when the buffer is made again, so no place that makes a buffer again knows it. The
text above the prompt stays fixed, and a key at the prompt of a long transcript answers in the
time written below.

## Decisions of the user

- 2026-12-15: "why doesn't the reple have syntax highlighting?" (message to the lead; issue #490).
- 2026-12-15: "Create an issue for 07 than implement it if it isn't too complicated" (message; the
  issue is #490).
- 2026-12-15, about 03:58, the three labels the user chose in the dialog of the lead (`/ask-user-question`),
  before the questions were posted: the face of the prompt and of the marker "Blue"; the face of a line
  that begins with `Error:` "Red (Recommended)"; the price of a key "Accept the price (Recommended)"
  (the lead wrote them in the order at 12:41, word 5, item 4).
- 2026-12-15, 12:41, the landing (through the lead, in the pane): "Ship it, with a note". By the letter
  C-12 is not met for one failure: a row of the child run of the guard of BUG-16 that failed under the
  load of the full run and is in no log; the file passes alone on both sides; 17 of the 19 failures are
  in `main`'s own full run by name (the record, the Evidence). The piece lands as it stands, and the
  comment on the issue says so in plain words. Q-5 stays with the user, built as "leave", under Open.
- 2026-12-15, 04:00, the three questions of the piece answered in advance (through the lead, in
  the pane of the tab `work-repl-color`):
  - "the prompt and the marker => are BLUE (the mock 6b, face help-link)";
  - "a line that begins with Error: is RED (#e06c75: one line in FACE_STYLES is decided)";
  - "the price of a key is accepted".

## The design

The lead chose it on 2026-12-15 (03:49) over the proposal of the issue, which was measured false
in step a: to register the mode with the language `lisp` gives no colour, because a mode with a
language sets only the language of the session (`syntax-tokenize-line` reads it alone); the colours
of a buffer come from the name of its file or from the ranges of lines it declares in a language
(SPEC-423, piece 2). The four points are the lead's (the answer of 2026-12-15 at 03:49; point 3 as
the second answer of 04:48 has it, which took the recommendation of Q-4).

1. **One range by form, declared in `lisp`.** The lines of each form of the transcript are one
   range of `buffer-set-languages`. A value and an error are not declared: they are not tokenized.
2. **Three faces, by `buffer-set-face`.** The seven cells of each prompt and the three cells `=> `
   of each value have the face `help-link` (blue). Every line of the output of an error — the line
   that begins with `Error: ` and a line `   at FILE:LINE:COLUMN` after it — has the face `error`:
   red `#e06c75`. `error` is ONE line of the table `FACE_STYLES` (`src/syntax/faces.ts`),
   `"error": { fg: "#e06c75" }`. The user decided the colour; the name is the choice of the tab,
   a word by what the face is for, as the other names of the table. That line is the only change
   of TypeScript of the piece.
3. **Made again from the text, by a function of the mode.** A function of the module of the REPL
   reads the text of the buffer and declares the ranges. The ranges of a buffer do not go with its
   text when the buffer is made again (`TextBufferImpl.create` and `.again` carry the fixed lines
   and the prefix only): the buffer is made again when it was killed (from `tlisp-repl--saved`)
   and by a workspace. So the ranges are made again from the text when the buffer is selected AND
   has none: a buffer with no colour — no form declared and no face — is a new one or one made
   again, and the function reads it whole, from line 0, each time the mode is set in it. A buffer
   that has its ranges keeps them: at each print only the entry printed is declared and gets its
   faces, and the whole transcript is never asked again.
   The colour comes back at the next `tlisp-repl`, at `A` or `o` (`tlisp-repl-resume`), at a
   recall at the prompt (Up, Down, M-p and M-n, which resume), at the next Enter at the prompt, and
   at the next print from a file (`SPC l l`). A buffer reached only by a switch to its name is
   plain until then: no hook of the editor runs when a buffer is selected (Q-5).
4. **The lines of a form are found with the reader, never by reading `=> ` at the start of a
   line.** The reader is `tlisp-form-complete-p`. It is asked of each prefix by whole lines of the
   entry, from the column after its prompt: the first prefix that is a whole form ends on the last
   line of the form. `buffer-top-level-form-at-point` is NOT that reader: it reads the whole buffer
   as one program, so it answers nothing on a transcript with an unfinished draft at the prompt or
   with one form that is not a program (`)`, typed once, is in the transcript for good), and a walk
   of 499 lines with it takes 0.9 to 1.7 seconds (the record, M2).

An entry is: a line that begins with the prompt, the lines of its form, then its output (one line
for a value, one or two for an error). The lines of the output are found after the form, never
before it.

**Limits, written so that a change is seen.** The reader answers the FIRST whole form of an
input. An input of several forms is one entry whose range covers its first form (Q-6), and the
lines of an entry after that first whole form are declared nowhere, whatever they hold: a second
form, or a line of comment. A line of an input that begins with the text of the prompt is an
entry of its own when a whole form is on it by itself, at its print and after the buffer is made
again; when it holds no form by itself (a comment, nothing), the reader goes on from it into the
print that follows: the lines of that print are declared in `lisp` with it and have no face, and
the tokenizer reads the declared range, so a comment or a number on one of those lines has the
colour of its token. A line of an input after its first whole form that begins with `=> ` is
taken for the marker of the print, and one that begins with `Error: ` makes every line from it to
the end of the entry red: the buffer cannot tell a line of an input from a line of a print. The
draft has no colour, whole or not: its lines are declared at its print, never while
it is typed or recalled. A form is read again from its own first line, as every declared range is
(SPEC-423, 4.1): nothing is primed from the entry before.

## Criteria

The rows are in `test/unit/repl-colour-490.test.ts` unless another file is named. Shown red on
`main` `8f5e4e74` before the change (step c; `GRADE/490/red-on-main-5.log`): 26 rows, 22 fail. Two rows came after, each one a mutation
that lived asked for it (the record, M9). The file has 38 rows by the count of bun (eight of them run once
for each renderer); the rows of a later round are not shown red on `main`: their mutations are. Four
hold on `main` by nature and take their red from the mutations of the piece: the two guards of C-5
(what the change must not break) and the two rows of C-2 in the renderers (the absence of a token
on a line of an output: nothing is coloured on `main`).

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | After a form is evaluated at the prompt, the lines of the form are ONE range of `buffer-languages`, `(FIRST LAST "lisp")`, both ends in; a form of several lines gives one range of several lines. The frame has, cell for cell on those lines, the tokens of the same lines alone in a buffer of a `.tlisp` file (the capture and the terminal client). | `C-1 …` (one line; several lines; a form with a comment after it; two entries) |
| C-2 | A value and an error are not tokenized: no line of an output is declared, and no cell of a value or of an error has the code of a token (`=> nil`, `=> 42`, a number inside a message are plain). | `C-2 …` |
| C-3 | The seven cells of each prompt and the three cells `=> ` of each value have the face `help-link`, and no other cell has it (a line of an input that begins with `=> ` is taken for a marker: the Limits): `buffer-faces` answers exactly those ranges, the prompt of the draft included. The capture and the terminal client draw them blue. | `C-3 …` |
| C-4 | Every line of the output of an error has the face `error` (a line of an input that begins with `Error: ` is red to the end of the entry: the Limits): the line that begins with `Error: ` and the line `   at …` after it. The face is one line of `FACE_STYLES`, red `#e06c75`; `buffer-set-face` accepts it and an unknown face is still refused. The capture and the terminal client draw those lines red, each cell of the line. | `C-4 …`; the face in `test/unit/faces.test.ts` |
| C-5 | The colour changes no text and no row of ADR-0334: `buffer-text`, `buffer-line`, `buffer-fixed-lines`, the prefix of the prompt, the modified flag and the undo history are the same with the ranges and without. | `C-5 …`; the rows of `tlisp-repl-393.test.ts`, `fixed-lines-393.test.ts` and of the REPL in `reload-module-406.test.ts` pass unchanged |
| C-6 | The function moves nothing: after it the cursor is where it was, the editor mode is the same, and an unfinished draft at the prompt is as it was, declared nowhere, while every entry before it is declared. A whole form typed at the prompt, and the forms a recall puts there, are declared nowhere until the print. | `C-6 …` |
| C-7 | The lines of a form are found by the reader: a form whose second line begins with `=> ` (at its first cell, or after its spaces) has both its lines in one range; a form that is not a program (`)`, `(a))`) has its range. An input of two forms on two lines has a range over its first line and none over its second. A line of comment typed after a whole form is declared nowhere, before and after the buffer is made again. A line of an input that begins with the text of the prompt is an entry of its own when a whole form is on it by itself, with the same ranges at its print and after the buffer is made again. | `C-7 …` |
| C-8 | Made again: a buffer killed and reopened by `tlisp-repl`, and one brought back by a workspace, has at its next selection by the mode the same `buffer-languages` and `buffer-faces` as before. Run again with nothing new, the function adds no range: after several prints in a transcript of 500 lines the buffer has two faces and one language by entry, one more face for an error with a place, and one for the prompt of the draft. | `C-8 …` |
| C-9 | What a print costs: an Enter that evaluates a form of one line at the prompt of a transcript of 249 entries declares that entry, asks the reader for that entry only (the gate of Enter once, the entry once), and sets the faces of that entry and of the new prompt only (two). The whole transcript again would be 249 asks and 747 calls; the entry read where it is takes 0.1 to 0.2 ms (the record, M3). | `C-9 …` |
| C-10 | A key answers in time. At the prompt of a transcript of 500 lines, through the real client, a key typed has a median under 80 ms and nine of ten under 200 ms. `(record)` | an entry of the record file, judged once at the end: the script of step a on the final head, behind the gate |
| C-11 | The manual says what the buffer shows: `docs/tmax/tlisp.texinfo`, the chapter Evaluation, has a section on the REPL of the editor (how it is opened, what a line of the transcript is, the three faces); its `.info` is built again in the same commit. | a row reads the section; `make info` in `docs/tmax` |
| C-12 | The chain of the end: the three typechecks exit 0; the full unit suite has the failures of `main` by name and no other; the sweep has its known failures and no other; the mutations of the piece are killed. `(record)` | the record file, "Evidence" |

C-12 at the landing: NOT MET by the letter for ONE failure, by the word of the user "Ship it, with a
note" (the record, the Evidence, item 3 of the full unit suite). Every other line of it holds.

C-10 in numbers (the record, M1 and M4): without a range a key takes a median of 31.6 ms (nine of
ten under 49 ms); with the fixed lines in one range 71.3 ms (under 194 ms); with the ranges of this
design, 250 languages and 501 faces, 47.0 ms (under 95.5 ms). The limits are the numbers of step a
with a margin for the noise of a measure.

## The census of each class

Each member was read in the code on `8f5e4e74`.

| Class | Count | Where the list comes from |
|---|---|---|
| Modes registered with no language whose buffer shows T-Lisp text | 4 | `rg -n "major-mode-register" src`, the ones whose third argument is `nil` or absent: `help` (`describe.tlisp:1316`), whose Source section is coloured by `help-set-languages` (SPEC-423); `help-source` (`:1473`), the buffers `*Source: PATH*` and `*Source: evaluated live*` (#426), plain; `backtrace` (`debugger.tlisp:392`), a row by a frame's call, plain; `tlisp-repl-mode` (`tlisp-repl.tlisp:161`), this piece. Not members, their text not being T-Lisp code: `helpgrep`, `info`, `dired`, `grep` (a listing of matches), `man`, the six `stagehand-*`, `fundamental` |
| Places that give a face to a line of a buffer without a file | 2 functions, 9 calls | `rg -n "buffer-set-face\|buffer-set-languages" src`: `help-set-faces-from` / `help-set-faces` (`describe.tlisp:121`, `:176`; seven calls) and `help-set-languages` (`:214`; two calls); both called by `describe-to-help` (`:77`, `:78`) and `help-history-render` (`:1110`, `:1111`) |
| Tests that read the mode of the REPL | 3 files, 8 lines | `rg -n "tlisp-repl-mode" test`: `tlisp-repl-393.test.ts:409`, `:483`, `:486`, `:496`; `fixed-lines-393.test.ts:739`, `:741`, `:897`, `:899`; `command-docstrings-429.test.ts:56`. None reads a frame or a capture of the REPL: the colour changes none of them |
| Tests whose title counts the faces of the table | 2 | `faces.test.ts:187` ("the four faces of the table") and `:334` ("draws the four faces"): they set the four by name and do not read the length of the table; the fifth face breaks neither |
| The readers of a form that T-Lisp has | 3 | `eval-ops.ts:96` (`tlisp-form-complete-p`, a string), `:111` (`buffer-top-level-form-at-point`, the whole buffer as a program), `:232` (`buffer-sexp-before-point`, one line) |
| Places that make the buffer of the REPL again from its text | 3 | `tlisp-repl--select` (`tlisp-repl.tlisp:23`, from `tlisp-repl--saved`); `TextBufferImpl.create` and `.again` (`src/core/buffer.ts:217`, `:245`), by which a workspace brings a buffer back (`src/core/workspace.ts:792` carries its mode, `:798` its fixed lines) |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** The face of the prompt and of the marker of a value. (a) blue, `help-link`; (b)
  bold, `help-heading`; (c) two faces of their own. Recommended: (a). State: DECIDED 2026-12-15:
  "the prompt and the marker => are BLUE (the mock 6b, face help-link)".
- **Q-2 (asks)** The face of an error line. (a) a face `error`, red `#e06c75`, one line in
  `FACE_STYLES`; (b) bold, `help-heading`; (c) dim, `help-count`. Recommended: (a). State: DECIDED
  2026-12-15: "a line that begins with Error: is RED (#e06c75: one line in FACE_STYLES is decided)".
- **Q-3 (asks)** The price of a key at the prompt of a long transcript (about twice at 500 lines
  by the measure of step a). (a) accepted, the limits of C-10; (b) a bound at the time of today,
  which asks for a cache of the tokens across edits: another piece. Recommended: (a). State:
  DECIDED 2026-12-15: "the price of a key is accepted".
- **Q-4 (asks)** How much of the text the function reads at a print. The answer of the lead says
  "made again from the text whenever the buffer is selected". (a) the whole text only for a buffer
  that declares no language (made again); after a print, the entry printed only: 0.1 to 0.2 ms
  (M3); (b) the whole text at every selection and at every print, as the answer is written: 38 to
  60 ms at 500 lines on an idle machine, 119 to 314 ms in a loaded run (M3), at each Enter.
  Recommended: (a). State: DECIDED 2026-12-15 by the lead (04:48): "only for a buffer with no
  colour"; it replaces point 3 of the first answer where they differ.
- **Q-5 (asks)** A buffer brought back by a workspace and reached by a switch to its name only
  shows no colour until a command of the mode runs: no hook of the editor runs at the selection of
  a buffer. (a) leave: the colour comes at the next `tlisp-repl`, `A`, `o`, a recall at the prompt,
  Enter or a print from a file; (b) a hook at the selection of a buffer, a primitive of TypeScript:
  another piece. Recommended: (a). State: open, the user's (put at 04:50 on 2026-12-15; the user asked for an
  explanation of the other way before deciding: the lead's word of 12:41). Built as (a).
- **Q-6** An input of several forms on several lines: its range covers its first form. The REPL
  evaluates both and prints one value (M3). Recommended: leave; C-7 writes it as a row. State: open.

## Out of this piece

- **A buffer without a file takes the language of its major mode in the render.** The other way to
  the goal, proposed in step a and not taken by the lead: `computeHighlightSpans` in the client
  (`src/client/tui-client.ts:108`), the capture (`src/render/capture-frame.ts:49`) and the cursor
  (`src/editor/api/cursor-ops.ts:252`) read the name of the file; each would read the mode instead,
  for every buffer without a file. It changes the render for all of them, and it moves to the
  client what SPEC-423 moved to the daemon.
- **`help-source` and `backtrace` show T-Lisp text with no colour** (the census, first class):
  the same design fits them; one issue for the two, if the user wants it.
- **The section "T-Lisp REPL" of the user manual** (`docs/tmax/tmax.texinfo`) speaks of the
  standalone only. The REPL of the editor is told in the reference by C-11; a section of the user
  manual with the keys of the buffer is another piece.
- **The real client stops drawing the rows of the REPL once the transcript passes the bottom of
  the window** (seen in step a; `GRADE/490/look/probe-raw-5.log`): the lead has it.
- **An input of several forms: a reader that answers the end of a whole input** (Q-6): none of the
  three readers of the census does.

## Where the rest is

- The record of the run: `RECORD-490-repl-syntax.md`.
- The order of the tab: `COLOR-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/490/` (not committed).
