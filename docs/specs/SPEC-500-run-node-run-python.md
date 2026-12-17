# SPEC-500 — `run-node` and `run-python` take a file; `comint-run` reads the name of the buffer (#500)

Status: planned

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

None yet. The three points of "Done when" of the issue are the start of the criteria.

## Criteria

A criterion that follows the first option of a point under Open names that point: when the user decides
otherwise, the criterion changes in a commit of its own that says why.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `(run-node "<file>")`, with the file on the disk, starts `node <file>` in a comint buffer (Q-2); the buffer is the one shown; it holds the line the script writes; the program ends with code 0 | `test/unit/run-commands-500.test.ts`, the rows named `run-node with a file` |
| C-2 | `(run-python "<file>")`, the same for `python3 <file>` | the same file, the rows named `run-python with a file` |
| C-3 | `(run-node)` and `(run-python)`, without a file, start `node` and `python3 -i` in `*node-repl*` and `*python-repl*` and show that buffer: the call gives no error (Q-1) | the same file, the rows named `without a file` |
| C-4 | `comint-run` takes 2 or 3 arguments: the command, the list of its arguments and, as the third, the name of the buffer; with two arguments the name is `*COMMAND*`; 0, 1 and 4 arguments are an error that says so; a third argument that is not a string is an error that says so (Q-3) | the same file, the rows named `comint-run` |
| C-5 | An element of the list that is not a string is an error that names the primitive and the place of the element; no program is started and no buffer is made (Q-4) | the same file, the rows named `not a string` |
| C-6 | A file that is not on the disk: the command refuses, says so on the status line, starts nothing, makes no buffer and leaves the buffer shown as it was (Q-5) | the same file, the rows named `no such file` |
| C-7 | No line of the body of `comint-run` is beyond the check of its count: the line that reads the name of the buffer is reached by the two commands, and the line that read a folder is gone (Q-3) | the diff of `src/editor/api/comint-ops.ts` |
| C-8 | Every new row was seen to fail on main `1c4fd690` `(record)` | the record file |
| C-9 | The entry `comint-run` of `docs/tmax/tlisp.texinfo` says what the code does on the head (Q-6); `docs/tmax/tlisp.info` is built from it | `test/unit/tlisp-reference-469.test.ts`, `test/unit/command-docstrings-429.test.ts` |
| C-10 | The three typechecks pass; the unit suite and the sweep have no failure that `origin/main` has not, by name; the mutations are killed `(record)` | the record file |

## The census of each class

Searches of 2026-12-17 on main `1c4fd690`: `rg -n "comint-run\|run-node\|run-python" src test tmax-use bin
scripts docs`. The numbers are in the record, under "Measured before round 1".

| Class | Count | Where the list comes from |
|---|---|---|
| A call of `comint-run` in the code of the core | 2 | `src/tlisp/core/commands/comint.tlisp:12` (`run-node`) and `:19` (`run-python`); both pass three arguments. The primitive itself: `src/editor/api/comint-ops.ts:183` |
| A call of `run-node` or `run-python` | 0 | the three lines of `src` are the export and the two definitions (`comint.tlisp:2`, `:9`, `:16`); no key binding, no playbook, no command line of `tmax-use`, `bin` or `scripts` names them |
| A test that holds the three names | 4 files | `test/unit/comint-mode.test.ts` (7 rows on `ComintManager.run` alone; none goes through the primitive or the commands); `test/unit/debugger-sites.test.ts:225` (`comint-run "sh"` with two arguments); `test/unit/tlisp-reference-469.test.ts` (the checked lines of the entry `comint-run`, run against an editor); `test/unit/command-docstrings-429.test.ts` (the two commands are in `test/fixtures/help-429/callables-of-main.json:201`, `:1329`: names alone) |
| The reference | 1 entry | `docs/tmax/tlisp.texinfo:6813-6839`, `comint-run`; the two commands are named in its prose at `:6824`. `docs/tmax/tmax.texinfo:860` names them in a list of commands of comint-mode (true after the change too) |
| The lines beyond the check of the count | 2 | `src/editor/api/comint-ops.ts:193` (the name of the buffer) and `:194` (a folder) |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1. Until the lead has answered, the code stands as the first
option of each point.

- **Q-1 (asks)** What `<file>` means for the two commands. (a) The file is an optional argument:
  `(run-node "f.js")` runs `node f.js`; `(run-node)` starts the REPL, as the commands say today, and
  `M-x run-node` starts the REPL (no prompt). (b) `M-x run-node` asks for a file in the minibuffer, as
  `find-file` does; Enter on an empty answer starts the REPL. (c) The commands always take a file; the
  REPL forms are removed. Recommended: (a): the least change, and a prompt is not asked by the issue.
  State: open.
- **Q-2 (asks)** The name of the comint buffer of a file. (a) The name says the file: `*node:one.js*`
  and `*python:one.py*` (the name of the file without its folder), so that a second file does not end
  the program of the first; the REPL keeps `*node-repl*` and `*python-repl*`. (b) `*node-repl*` and
  `*python-repl*` for both. Recommended: (a). State: open.
- **Q-3 (asks)** The third and the fourth argument of `comint-run`. (a) The name of the buffer is an
  optional third argument (reached by the two commands); the line that read a folder is removed, since
  no caller gives one: a program always runs in the working folder of the editor, as the reference says
  today. (b) The name of the buffer and a folder are optional third and fourth arguments. (c) The
  primitive keeps exactly two arguments: both dead lines are removed, the buffer is always `*COMMAND*`
  and the commands no longer pass a name. Recommended: (a). State: open.
- **Q-4 (asks)** An element of the list that is not a string. (a) An error that names the primitive and
  the place of the element (`comint-run requires a string for element 2 of its list`); nothing is
  started. (b) The empty string, as the reference says today. Recommended: (a): a number given as an
  empty word makes the program fail in a way that points away from the cause. State: open.
- **Q-5 (asks)** A file that is not on the disk. (a) The command refuses before anything starts and
  says so on the status line (`run-node: no such file: f.js`). (b) The program is started all the same
  and its own complaint shows in the buffer. Recommended: (a): a mistyped path starts nothing.
  State: open.
- **Q-6 (asks)** The entry of the reference. (a) This piece changes the lines of the entry `comint-run`
  whose claim the change makes false (the line of the arguments, the count in the error, the sentence on
  the two commands, the sentence on an element that is not a string), and builds `tlisp.info`; the rest
  of the reference is the manuals tab's. (b) This piece does not touch the reference: the manuals tab
  rewrites the entry, and the test of the reference is red between the two landings. Recommended: (a):
  the test of the reference runs every checked line of the entry against the editor. State: open.

## Out of this piece

Found on the way; for the lead to file.

- `node` with a pipe as its input is not a REPL. It reads its whole standard input as a script and runs
  it when the input ends: `M-x run-node` will show an empty buffer after this piece. Measured outside
  tmax on 2026-12-17: `(sleep 3; echo "1+1") | node` writes nothing and exits 0; `python3 -i` under the
  same pipe answers `>>> 2`. `src/editor/api/comint-ops.ts:44` (`stdin: "pipe"`).
- The output of a comint program is given to the buffer a line at a time (`src/editor/api/comint-ops.ts:72-73`:
  what comes after the last end of line is held back). A prompt has no end of line: the `>>> ` of `python3 -i`
  is not in `*python-repl*` until the program writes a line. Measured on 2026-12-17 by the first run of the
  rows of C-3: the buffer held the two lines of the banner of Python and no prompt after 20 s. The row of
  C-3 waits for the banner, not for the prompt.
- `comint-eof` sends the byte 0x04 as text (`src/tlisp/core/commands/comint.tlisp:41`): a pipe has no
  character for the end of a file, so the program receives a byte and not an end. By reading, not
  measured.
- `docs/adrs/ADR-0197-comint-mode.md:23` and `docs/specs/SPEC-100-comint-interactive.md:86` say that the
  two commands open a REPL and enter insert mode; `src/tlisp/core/commands/comint.tlisp:9-21` changes
  no mode. Documents of a spec that was not finished; not changed here.

## Where the rest is

- The record of the run: `RECORD-500-run-node-run-python.md`.
- The order of the tab: `BUG500-ORDER.md` (not committed); the handoff: `BUG500-HANDOFF.md` (not
  committed).
- The evidence (logs, verdicts, coaches): `GRADE/500/` (not committed).
