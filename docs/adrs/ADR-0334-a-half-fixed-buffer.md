# ADR-0334 — A half-fixed buffer: the fixed lines are a property of the buffer object

**Issue:** #393 (piece 1a) · **Spec:** [SPEC-393](../specs/SPEC-393-tlisp-repl.md)
**Status:** accepted · **Date:** 2026-12-01

## Context

The REPL buffer (`*tlisp-repl*`) has a prompt on its last line. The forms
and their values above it must stay as they are, whoever tries to change
them: a key typed in insert mode, an operator of normal mode, a paste, a
command over a range of lines, a key a user adds later. The buffer is vim
modal by the decision of the user (K1): the user is in normal mode inside
it and may move, search and yank there, so the mode cannot take those keys
away.

What existed:

- **Read-only** is whole-buffer. Since #341 (ADR-0330) every primitive that
  changes the current buffer asks one question before it does. It has no
  line: it cannot say "above this line".
- **A region that cannot change** did not exist.

A rule by line needs the lines. Two places could hold it:

1. the primitives, each asking "does my change begin above the line?" —
   every primitive in thirteen files would have to know the place of its
   change, and one that forgot would be a hole;
2. the buffer object, whose `insert`, `delete` and `replace` are the one
   place every change of its text passes — a key, a primitive, a mode, a
   buffer written to by name.

## Decision

**A buffer has a number of fixed lines. It is a property of the buffer
object, and the rule is the buffer's own.**

```
TextBuffer.getFixedLines(): number
TextBuffer.withFixedLines(count): Either<BufferError, TextBuffer>
(buffer-set-fixed-lines COUNT [NAME])   → COUNT
(buffer-fixed-lines [NAME])             → number
```

1. **The default is 0.** Every buffer that existed has no fixed lines and
   behaves exactly as before. `withFixedLines` takes a whole number from 0
   to the number of lines of the buffer; it returns a buffer that shares
   the text and holds the number. The buffer it was asked of is not
   changed.
2. **What the fixed lines keep: their text and the line breaks between
   them.** A change is refused when it would alter either, whichever way
   round it is asked:
   - text that goes in before the end of the text of the fixed lines;
   - a delete that takes a character of that text, or the break between two
     fixed lines.

   A change that alters nothing is allowed anywhere: no text, a range
   whose two ends are the same place, a range given the other way round
   (the buffer makes nothing of that, fixed lines or not).

   **Whether a buffer has fixed lines is asked of the count, and only of
   the count.** The end of the text of the fixed lines is an offset, and
   that offset is 0 both when no line is fixed and when the first fixed
   line is empty. The first grading of this piece took the offset for the
   answer: on an empty buffer with one fixed line every insert was
   allowed. An empty line is a fixed line like any other.
3. **The break after the LAST fixed line may go, when the free lines taken
   with it end where a line ends.** A linewise delete of the free lines, from
   the first of them to the end of the buffer, or up to the end of any free
   line, takes that break: what remains begins on a line of its own, and the
   last fixed line keeps its text. A join, a delete of part of the next
   line, or one that takes the break after that line too (the fixed line
   would be joined to the line after it) would add to its text: refused. In
   the same way, text may be added at the very end of the last fixed line
   when it begins with a line break (it opens a line below the fixed ones),
   and not otherwise.
4. **A buffer that an allowed edit makes keeps the number.** `insert`,
   `delete` and `replace` hand it on.
5. **The number goes with the text wherever a buffer is made again from its
   text**, so that the property does not vanish when the editor's buffers
   are rebuilt: a workspace saved to `WorkspaceData` and read back
   (`workspaceToData` / `dataToWorkspace` in `src/server/serialize.ts`; the
   load and save of `src/core/workspace.ts`), a workspace brought into the
   editor (`reconcileWorkspace` in `src/editor/runtime/workspace-runtime.ts`),
   a workspace cloned in the daemon (`cloneWorkspace` in
   `src/server/server.ts`), a buffer copied to another workspace
   (`src/server/rpc/handlers/workspaces.ts`). `TextBufferImpl.create` takes
   the number as its second argument for these sites. So do the places
   where the editor writes one of its LOG buffers again from the render of
   its log (`*Messages*`, `*daemon*`, the output buffers): the logging
   callback in `src/editor/editor.ts`, `clear-messages` in
   `src/editor/tlisp-api.ts`, and the reconciliation of a workspace into
   the editor.
6. **A buffer made again keeps at most the lines of its new text.** When
   the text a buffer is made again from has fewer lines than the count (a
   log buffer whose new render is shorter; a file that changed on disk),
   the count is the number of those lines: no count names a line that is
   not there. A number that is not a positive whole number is none. A
   buffer that is NEW (a file opened, `buffer-create`) has 0.
   `withFixedLines` stays strict: it refuses a count past the end.
7. **The error says what was asked and why it is refused.** It names the
   change and the fixed lines ("… would change line 1 or a line above it:
   the first 2 lines of this buffer (lines 0 to 1) are fixed …"). A mode
   shows it or replaces it with its own words.

What is NOT decided here:

- how many lines a mode fixes, and when: the mode's (the REPL sets the line
  of its prompt);
- what a key that is refused shows: the mode's;
- undo. Undo puts back the buffer object of before, with the number it had
  then. A prompt may also protect a prefix of the first editable line.
  Edits of that draft share a prefix object and an undo history keyed by
  that object. Submitting a form starts a fresh history for the next
  prompt. Undo in the REPL cannot restore a previous transcript or
  consume the file’s undo history.

## Consequences

- Every path is covered by construction, also a buffer written to by name
  and a primitive written after this decision. Nothing has to remember to
  ask.
- The work the rule adds does not grow with the buffer. In `insert` and
  `delete`: comparisons of offsets. For a deletion that begins at the end
  of the last fixed line, two look-ups of a character more: is the
  character after the end of the deletion a line break, or is there none?
  (The whole edit is not of constant cost: `replace` is a delete and an
  insert, and the buffer rebuilds the lines an edit touches.)
- An operator whose range reaches up from a free line into the fixed lines
  is refused as a whole (`dgg` from a free line, a Backspace at the first
  column of the first free line, `:%s`). The buffer is not changed by a
  refused change; a command over many lines may stop at the first refusal
  and leave the lines it did before as they are.
- A file opened into the buffer (`:e FILE`, find-file) is a new buffer: it
  has no fixed lines. A mode that needs them sets them again when it is
  entered.
- `TextBuffer` has two methods more. The three mocks of the tests answer 0
  and refuse; the view of the rows in `serialize.ts` answers 0 and refuses.
- The inventory of the primitives changes by two names
  (`buffer-set-fixed-lines`, `buffer-fixed-lines`); the frozen list of
  CHORE-44 is refrozen with them.

## Lessons (added 2026-12-15)

The REPL landed on 2026-12-13 (#393, grade 9 at round 2), then the reload of
a changed module (#406, grade 9 at round 1). The two were built and graded
in one tab. Its order and its evidence (`GRADE/393`, `GRADE/406`) were never
in the repository; the lessons below are taken from them before that folder
is removed. Each line says where it was learned.

### Design

1. **A property of a buffer is safe only when every place that makes the
   buffer again from its text carries it.** The fixed lines were carried
   (point 5 above). The fixed prefix of the prompt was not: after a
   workspace was applied the REPL buffer came back with no prefix, and an
   insert at the start of the prompt was accepted. (The review of the lead,
   2026-12-12.) The census of a piece names each of those places.
2. **One undo for the editor.** The first design gave a prompt a history of
   its own. #452 gave each buffer a history. Two designs of undo met on one
   branch. The one of #452 is the base: a typing is one edit, and each
   print begins the history of the buffer anew, so the transcript is never
   undone. A second design is kept only where a row proves the first one
   does not hold.
3. **A key that acts "in any buffer" must say what it does in a special
   buffer.** `SPC l l` was bound in the normal mode everywhere, the REPL
   included, where the text above the prompt is a transcript, not a program.
   Decisions 15 and 16 of the spec followed: the key does nothing in the
   REPL and acts only in a buffer whose major mode is `lisp`. (Round 1.)
4. **A fixture must be a workspace the editor can make.** Two test files
   gave the major mode the name `tlisp-repl`; the mode registers
   `tlisp-repl-mode`. In those buffers the keys were not bound, and no row
   pressed them. (Round 1.)
5. **Each sentence of a criterion has its row.** A criterion said that a
   REPL error has no file, line or column; no row asserted it. Another
   pressed Enter on a recalled form without asserting the printed value.
   (Round 1.)
6. **A census is read against the code, reader by reader.** The census said
   that the parser of the syntax never reads the span of a form. It reads
   the first and the last span for the root of its tree. A change to what a
   span holds reaches it. (Round 1.)
7. **Two pieces that repair the same defect keep the repair of main.** The
   span of a top-level form was repaired here and in #439. The branch keeps
   the repair of `main` and its own rows that `main` has not.

### Evidence

8. **A log names the head it ran on, and a claim is read against it.** One
   log cited as evidence was on another commit than the final head; a
   playbook said "passes alone" on a head older than its last change.
   (Round 1 and the read at the end.)
9. **A failure outside the known set is run alone, on the same head and
   under another time zone, before it is called a failure.** One row failed
   under the load of another tab and passed alone. One sweep test failed
   because its two captures were one second apart. One row takes the date in
   UTC and fails every day between local midnight and 08:00.
10. **A change made after the 9 is shown red and mutated again.** After the
    minor findings of a 9 were closed, the read of the evidence found two
    rows never shown red on the code before, and mutations not run on the
    final commit. (#406.)
11. **A round without a verdict is never a pass.** Codex was at its limit
    for both pieces; `glm-5.4[1m]` graded, and each closing comment says who
    gave the 9.
12. **The grader that cannot open a socket reads recorded evidence.** The
    tab ran what needed an editor behind the guard of a private socket, a
    private temp folder and a private home, and gave the logs to the grader.
    The sandbox of the grader was not widened.

### Work on the tests

13. **Test files run one at a time.** Nineteen files in one `bun test` did
    not end in seven minutes and showed rows failing after five seconds; each
    file alone ran in seconds and passed. (#406.)
14. **The line that removes the private folders of a run is read from the
    output of that run.** It is never discarded, never typed from a cut
    line, and it runs as a command of its own. (#406.)
15. **A mutation script applies the changes of one rule one after the other,
    and puts every file back in a block that cannot crash.** A first version
    wrote its second change over the first; a second one crashed there and
    left a source file mutated. One change alone can be no mutation when two
    mechanisms keep one rule: both are turned off. (#406.)
16. **A command meant for M-x takes `&optional` on its first parameter, and
    a row drives that door by its keys.** M-x calls a command with no
    argument. (#406.)

### The reload of a module (#406)

17. **The staging of a reload begins with a copy of the bindings of the
    module.** A bare child environment writes the live one, because `set`
    walks to the parent. After the fold the staging is emptied, so that a
    closure of an earlier reload reads the new definitions.
18. **In the binary the modules of the core are read-only** (`/$bunfs`). A
    changed module is loaded again only from a file on the disk.

### Seen on the way

- `buffer-modified-p` answers one flag of the editor, not the flag of the
  current buffer (#474).
- The playbook of markdown in the sweep leaves `daily/<date>.md` and
  `test-markdown-full.tex` in the folder where it runs.
- `buffer-replace-range` refuses an empty range at the end of a buffer.
