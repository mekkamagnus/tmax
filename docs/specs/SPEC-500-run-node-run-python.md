# SPEC-500 — `run-node` and `run-python` take a file; `comint-run` reads the name of the buffer (#500)

Status: landed on main, grade 9 at round 4 (the sha of main after the landing is in the comment of the issue #500 and in the record, under Evidence)

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-500-run-node-run-python.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

`(run-node)` and `(run-python)` start their program in a comint buffer: the call no longer fails on the
count of the arguments of `comint-run`. `(run-node "<file>")` and `(run-python "<file>")` start
`node <file>` and `python3 <file>` in a comint buffer whose name says the file, the buffer is the one
shown, and what the program writes is in it. `comint-run` reads its third argument, the name of the
buffer, and no line of it is beyond the check of the count. The entry of the reference says what the
code does on the head.

## Decisions of the user

- 2026-12-17 at about 13:08, on Q-1: "File optional" (a dialog of the lead; written at the end of `BUG500-ORDER.md`).
- 2026-12-17 at about 13:08, on Q-2 to Q-6: "All first options" (the same dialog).

The three points of "Done when" of the issue are the start of the criteria.

## Criteria

A criterion names the point under Open it follows. The six points are decided, each one on its first
option; every criterion stands as written.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `(run-node "<file>")`, with the file on the disk, starts `node <file>` in a comint buffer (Q-2), whatever characters the name of the file holds; the buffer is the one shown; it holds the line the script writes as it was written; the program ends with code 0 | `test/unit/run-commands-500.test.ts`, the rows whose title starts with `run-node with a file`, `a path that starts with ~`, `a file whose name`, `what a program writes` |
| C-2 | `(run-python "<file>")`, the same for `python3 <file>` | the same file, the rows whose title starts with `run-python with a file` and `a file whose name holds a quote: python3` |
| C-3 | `(run-node)` and `(run-python)`, without a file, start `node` and `python3 -i` in `*node-repl*` and `*python-repl*` and show that buffer: the call gives no error (Q-1) | the same file, the rows named `without a file` |
| C-4 | `comint-run` takes 2 or 3 arguments: the command, the list of its arguments and, as the third, the name of the buffer; with two arguments the name is `*COMMAND*`; 0, 1 and 4 arguments are an error that says so; a third argument that is not a string is an error that says so (Q-3) | the same file, the rows named `comint-run` |
| C-5 | An element of the list that is not a string is an error that names the primitive and the place of the element; no program is started and no buffer is made (Q-4) | the same file, the rows named `not a string` |
| C-6 | A file that is not on the disk: the command refuses, says so on the status line, starts nothing, makes no buffer and leaves the buffer shown as it was (Q-5) | the same file, the rows named `no such file` |
| C-7 | No line of the body of `comint-run` is beyond the check of its count: the line that reads the name of the buffer is reached by the two commands, and the line that read a folder is gone (Q-3); no parameter of `ComintManager.run` is left that no caller sets | the diff of `src/editor/api/comint-ops.ts` |
| C-8 | Every new row was seen to fail on main `1c4fd690`, and every row a round added was seen to fail on the head before the fix of that round `(record)` | the record file |
| C-9 | The entry `comint-run` of `docs/tmax/tlisp.texinfo` says what the code does on the head (Q-6); `docs/tmax/tlisp.info` is built from it | `test/unit/tlisp-reference-469.test.ts`, `test/unit/command-docstrings-429.test.ts` |
| C-10 | The three typechecks pass; the unit suite and the sweep have no failure that `origin/main` has not, by name; the mutations are killed `(record)` | the record file |

## The census of each class

Searches of 2026-12-17 on main `1c4fd690`: `rg -n "comint-run\|run-node\|run-python" src test tmax-use bin
scripts docs`. The numbers are in the record, under "Measured before round 1".

| Class | Count | Where the list comes from |
|---|---|---|
| A call of `comint-run` in the code of the core | 2 | `src/tlisp/core/commands/comint.tlisp:12` (`run-node`) and `:19` (`run-python`); both pass three arguments. The primitive itself: `src/editor/api/comint-ops.ts:183` |
| A call of `run-node` or `run-python` | 0 | the three lines of `src` are the export and the two definitions (`comint.tlisp:2`, `:9`, `:16`); no key binding, no playbook, no command line of `tmax-use`, `bin` or `scripts` names them |
| A test that holds the three names, and one that holds every command | 5 files | `test/unit/comint-mode.test.ts` (7 rows on `ComintManager.run` alone; none goes through the primitive or the commands); `test/unit/debugger-sites.test.ts:225` (`comint-run "sh"` with two arguments); `test/unit/tlisp-reference-469.test.ts` (the checked lines of the entry `comint-run`, run against an editor); `test/unit/command-docstrings-429.test.ts` (the two commands are in `test/fixtures/help-429/callables-of-main.json:201`, `:1329`: names alone). A fifth holds no name and every command: `test/unit/description-rules-447.test.ts`, the row "D5 R1" (the first word of the docstring of a command is an act of a list). The search by name cannot find it; the suite of the end did (2026-12-18, the record) |
| The reference | 1 entry | `docs/tmax/tlisp.texinfo:6813-6839`, `comint-run`; the two commands are named in its prose at `:6824`. `docs/tmax/tmax.texinfo:860` names them in a list of commands of comint-mode (true after the change too) |
| How the primitive makes its buffer and fills it (round 1, F-2) | 3 forms | `src/editor/tlisp-api.ts:2454-2488`: the wiring of `comint-run` builds three T-Lisp forms as text, with the name of the buffer and the lines of the program |
| The lines beyond the check of the count | 2 | `src/editor/api/comint-ops.ts:193` (the name of the buffer) and `:194` (a folder) |

## Open (proposals, until the user decides)

A point under Open is not a finding. Every point is decided; each one keeps its line, and the option texts are in the history of the file (`git log -p`).

- Q-1 DECIDED 2026-12-17: "File optional" (it sends the reader to "Decisions of the user").
- Q-2 DECIDED 2026-12-17: "All first options" (it sends the reader to "Decisions of the user").
- Q-3 DECIDED 2026-12-17: "All first options" (it sends the reader to "Decisions of the user").
- Q-4 DECIDED 2026-12-17: "All first options" (it sends the reader to "Decisions of the user").
- Q-5 DECIDED 2026-12-17: "All first options" (it sends the reader to "Decisions of the user").
- Q-6 DECIDED 2026-12-17: "All first options" (it sends the reader to "Decisions of the user").

## Out of this piece

Found on the way; for the lead to file.

- `node` with a pipe as its input is not a REPL. It reads its whole standard input as a script and runs
  it when the input ends: `M-x run-node` will show an empty buffer after this piece. Measured outside
  tmax on 2026-12-17: `(sleep 3; echo "1+1") | node` writes nothing and exits 0; `python3 -i` under the
  same pipe answers `>>> 2`. `src/editor/api/comint-ops.ts:44` (`stdin: "pipe"`).
- A backslash in a string of T-Lisp reads back only from FOUR written in the source: one, two or three read as
  none. The escapes are read twice (`src/tlisp/tokenizer.ts`, `readString`, and `src/tlisp/parser.ts:312`);
  the reference says of two that they read as none. Measured on 2026-12-17 with `GRADE/500/probe-escape.ts` on
  a standalone interpreter: `(length "a\\b")` is 2, with four it is 3; `(hex-decode "5c")` makes one. The
  wiring of `comint-run` writes four for that reason (`src/editor/tlisp-api.ts`, `literal`).
- By the decision on Q-2, two files with one name in two folders have ONE comint buffer (`*node:one.js*`), and
  the second ends the program of the first (`src/tlisp/core/commands/comint.tlisp:9-13` says so). A folder in
  the name of the buffer would change what the user chose. **AMENDED by piece 3 of SPEC-523 (#528), on
  2026-12-28:** since that piece two files with one name in two folders get two buffers. The folder stays out of the name, as the
  user chose: the buffer of another file of that name is `*node:x.js*<2>`, for the first number from 2 that no buffer has; a
  buffer belongs to its file (the same file takes the buffer it had, as here).
- The parameter `access` of `createComintOps` is read nowhere (`src/editor/api/comint-ops.ts:172`; it is so on main
  `1c4fd690`). Named by the grader of round 2 without being counted.
- The output of a comint program is given to the buffer a line at a time (`src/editor/api/comint-ops.ts:69-70`:
  what comes after the last end of line is held back). A prompt has no end of line: the `>>> ` of `python3 -i`
  is not in `*python-repl*` until the program writes a line. Measured on 2026-12-17 by the first run of the
  rows of C-3: the buffer held the two lines of the banner of Python and no prompt after 20 s. The row of
  C-3 waits for the banner, not for the prompt.
- `comint-eof` sends the byte 0x04 as text (`src/tlisp/core/commands/comint.tlisp:60`): a pipe has no
  character for the end of a file, so the program receives a byte and not an end. By reading, not
  measured.
- `docs/adrs/ADR-0197-comint-mode.md:23` and `docs/specs/SPEC-100-comint-interactive.md:86` say that the
  two commands open a REPL and enter insert mode; `src/tlisp/core/commands/comint.tlisp:32-40` changes
  no mode. Documents of a spec that was not finished; not changed here.

## Where the rest is

- The record of the run: `RECORD-500-run-node-run-python.md`.
- The order of the tab: `BUG500-ORDER.md` (not committed); the handoff: `BUG500-HANDOFF.md` (not
  committed).
- The evidence (logs, verdicts, coaches): `GRADE/500/` (not committed).
