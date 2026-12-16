# SPEC-469 — The T-Lisp reference is complete (#469)

**Status:** PIECE 1 LANDED 2026-12-13 (9 of 10 at grading round 5 by glm-5.4[1m]; the criteria of the
evidence judged once in the chain of the end, on the rebased head: PASS). Pieces 2 to 4 are not
begun: the issue stays open. The piece was made on the branch `docs-469`, from `main` `b24657ee`, and
rebased on `main` `5045f684` (#406) before it landed. **Piece 2 is BUILT on the branch `docs-469-p2`**,
made from `main` `bf7fc7ba`: 52 names of the editor API in ten families, graded 6 of 10 at round 1 (the fix not begun); the pieces after
it are not begun.
Piece 1 is the whole of list B: the functions of the standalone that had no entry.
**Piece 2 LANDED on `main` (`bf7fc7ba..fbee7efa`, 9 of 10 at round 8). Piece 3 is BUILT on the branch
`docs-469-p3`**, made from `main` `fbee7efa`: 39 names of the editor API in five families (buffers, the undo, where
tmax is installed, the modes, the confirmations), not graded; the pieces after it are not begun.
**Piece 3 LANDED on `main` (`b505175b..ec0f9ec9`, 9 of 10 at round 4). Piece 4 is BUILT on the branch
`docs-469-p4`**, made from `main` `ec0f9ec9`: 50 names of the editor API in seven families (the text objects, the
words, the comments, the snippets, dired, occur, the ghost text), not graded; piece 5 is not begun.

The history of the rounds of pieces 1 and 2 (the findings, the verdicts, the coaches, the fixes by class and the
evidence of the chains of the end) is in the record file beside this spec, `RECORD-469-tlisp-reference-complete.md`:
it was moved there on 2026-12-15, in one commit that changed no word. The rounds of piece 3 are written there.

**Piece 5 is BUILT on the branch
`docs-469-p5`**, made from `main` `9a2ec15e`: the last 48 names of the editor API in twelve families, and the three rows that close the
lists; graded 8 of 10 at three rounds and LANDED at 8 by the word of the user (2026-12-16, at the cap: "Land it at 8"). Piece 4 is
BUILT on `docs-469-p4` and NOT landed (it stopped at 8 of 10). **Piece 4 LANDED on `main` on 2026-12-17, at 8 by the word of the user (at the cap of five rounds: "Land at 8"): the five pieces of the issue are on `main`, and the list NOT_LANDED of the test is empty.**
- **The questions (2026-12-13, about 02:15):** the six points under Open were put to the user before
  round 1 (`GRADE/469/QUESTIONS.md`). Twelve hours passed with no answer: no answer is no decision,
  each point stays as its first option and under Open. The lead said (14:25) that it files an issue
  for the twelve special forms of Open 4 as a row of the queue, after #469; nothing changes here.

## Piece 2 — 52 names of the editor API: values, files, processes, folds, the log

**State (2026-12-14):** BUILT on the branch `docs-469-p2`, made from `main` `bf7fc7ba`; graded at round
1, 6 of 10; FIXED after the coach of round 1 (commits `9a553356` and `3d2195b2`); graded at round 2,
7 of 10; FIXED after the coach of round 2; graded at round 3, 8 of 10; FIXED after the coach of round 3,
which was read whole against the code; graded at round 4, 8 of 10; FIXED after the coach of round 4, which was
read whole against the code; graded at round 5, 8 of 10, the third 8 in a row; the user chose that the rounds go
on (2026-12-14, for this piece); FIXED after the coach of round 5, which was read whole against the code; graded at round 6, 8 of 10 by glm-5.4[1m] (codex answered its probe with its limit:
the round ran from its start with the separate headless session, as the rule of 2026-12-10 says; two graders are
not one scale); FIXED after the coach of round 6 (glm, by the same rule), which was read whole against the code; graded at round 7, 8 of 10 (codex, its probe answered); FIXED after the coach of
round 7, which was read whole against the code; graded at round 8, 9 of 10 by glm-5.4[1m] (codex was at its limit): the bar.  The
chain of the end follows.  The issue stays open: 135 names of list A remain, in three pieces.


### What it is

The reader who needs this family most, after the functions of the standalone, is the one who writes
a command of their own: a pattern to read, a file to write, a program to run, a message to log.  On
`main` `bf7fc7ba` the editor API has 467 names (`api-names-static.txt`; #406 added `module-reload`)
and 187 have no entry.  The piece takes 52 of them, in ten families:

| Family | Names | Where |
|---|---|---|
| Strings and arrays | `make-string`, `downcase`, `make-vector`, `aref`, `aset` | a new chapter |
| Regular expressions | `string-match`, `match-string`, `match-beginning`, `match-end`, `replace-regexp-in-string` | a new chapter |
| JSON | `json-encode`, `json-read-from-string` | a new chapter |
| Files | `append-file`, `file-canonical-path`, `file-entry-id`, `file-glob`, `file-realpath`, `file-rename`, `file-rmdir`, `file-symlink-p` | the chapter Files |
| Processes | `shell-exec`, `shell-exec-argv`, `make-process`, `process-write`, `process-close-stdin`, `signal`, `process-cwd` | a new chapter |
| Requests over HTTP | `http-request`, `http-cancel` | a section of that chapter |
| Folds | `find-heading-ranges`, `fold-toggle`, `fold-open`, `fold-close`, `fold-close-all`, `fold-open-all`, `fold-by-level`, `fold-is-collapsed`, `fold-get-ranges` | a new chapter |
| Time and timers | `editor-time-now`, `editor-transient-timer-start`, `editor-transient-timer-stop` | a new section of Miscellaneous |
| Messages | `echo`, `log-message`, `message-log-level`, `set-message-log-level`, `message-log-max`, `set-message-log-max`, `clear-messages`, `observability-buffer`, `daemon-buffer` | the section Messages |
| The log of programs | `log-program-run`, `log-query` | a new section of Miscellaneous |

The 135 names that stay are those of the buffers, the modes, the undo, the confirmations, the
minibuffer, the text objects, the words, the comments, the snippets, dired, the faces, comint, the
shell, the cache, and the rest.  The family cut of each of the pieces to come is read from the code
at its start: three pieces at about fifty names, not the two the table of "The pieces" first counted.

### The census

One line by member is in `GRADE/469/census.md` (made by `GRADE/469/census.test.ts`, which reads the
code, and `GRADE/469/census-2.py`): the name, the file and the line that define it, the calls
written in the core (518) and in the tests (117).  The list is the code's own.  The behaviour of
each name was measured before a word was written, in a fresh editor under `executeAsync` (the path
a key binding takes): `GRADE/469/probe-piece-2.log` and `probe-piece-2b.log` to `probe-piece-2i.log`.

### What the piece changes beside the entries

- The reference has 537 entries: the 485 of `main` and the 52 of the piece.  Five chapters are new
  (Strings and Arrays, Regular Expressions, JSON, Processes, Folds), each with its line in the menu
  of the top; two sections are new in Miscellaneous (The Log of Programs; Time and Timers).
- The reader of a line of an example accepts a form that is a symbol alone (`my-out  ; => "a"`).
  Rows 1 to 6 are as they were: no line of piece 1 is a symbol alone.
- No line of the new text holds the word that four rows of earlier pieces count in the manual (nine
  lines on `main`, nine here): the callbacks of the examples are bound by a lambda that `defvar`
  holds (Open 11).

### What the shape of piece 1 becomes here

- **The examples run in the editor**, under the evaluator of a key binding, which waits for what a
  function gives back as a promise (the names of the files answer a promise there).  That evaluator does not
  by itself put a call in the asynchronous mode: `async-let` does.
- **The line names the arguments as the code reads them**: required words; then `&optional` words;
  then `&key` words, each written `:name name` in a call; a required word may carry its keyword in
  the line (`make-process :command command`); a last word `name...` takes what is left.
- **A checked line may read what the lines before it changed** (a variable, the ranges of the folds,
  the text of a buffer): it comes after a successful checked line of its block that calls the name,
  is asked for a value, and reads a symbol the example assigned or a reader the entry names (Open 9).
- **The setups an entry states are made by the row and said in the examples**: an empty folder (eight
  names of Files: a comment of the examples says so, and the working folder of the row is a fresh
  one); the lines of a buffer (nine names of Folds: the first comment of the examples names them); a
  server on this machine (`http-request`, `http-cancel`: the text `127.0.0.1:PORT` stands inside a
  call of `http-request` in each line that holds it, and is replaced by the port of a server the row
  starts).
- **What a line starts is waited for by its number**: a process until it has exited and its sentinel
  has been called; a request until its completion has been called.  A start that a later line
  controls (a signal, the end of an input, a cancellation) waits at that line.  A due wait is at most
  3 seconds, and a wait that reaches its limit fails the row.
- **Errors whose text is the engine's or the system's** are spelled as measured on this head (Bun
  1.4.5, macOS), and the entry says whose text it is (Open 10).  A string that holds quotes prints
  them as they are (`valueToString`): `json-encode` gives `"{"a":1}"`.

### Facts measured for the text (the logs under `GRADE/469/`)

- The callbacks of `make-process` and the completion of `http-request` are evaluated by the editor
  at once, synchronously (`ctx.evalTlisp` is `executeCommand`).
- `shell-exec` reads one argument: a second is not read, where `shell-command` and `shell-exec-argv`
  take a folder.  A program stopped at 30 seconds gives the exit code 1.
- `signal` takes the name with `SIG` (`"SIGTERM"`); `"TERM"` is the error of the engine.  A process
  ended by `SIGTERM` gives its sentinel 143.
- `http-request` calls the function named `fikra-http-complete` with the id, the status and a text
  in hexadecimal; a request that fails gives the status 0.  The number of a request is held through the
  call of its completion: `http-cancel` gives `t` again until that call has returned, and `nil` after
  (also from inside that call: `probe-round-p2-3.log`).
- The position of a group: `match-beginning` and `match-end` calculate it by a search in the text of
  the whole match; when the search finds the text of the group before the group that captured it, the
  position is too small (`(aa)xa(a)` on `aaxaa`: 3 and 4 for a group that runs from 4 to 5).  Text
  written in the pattern between two groups does not always do so (`(a)x(b)` on `axb` gives 2 and 3;
  `probe-round-p2-2.log`).
- `file-glob` lists files only, without the names that begin with a dot, in the order of the folder.
- In an ordinary call `file-realpath` reads `..` before a link is followed; `file-canonical-path` follows
  the link first, as the system does (`realpathSync.native`).  Under `async-let` both names call
  `fs.promises.realpath`, which reads the link first (`probe-round-p2-3.log`).
- `json-read-from-string` gives `nil` for text that is not JSON, as for `null`.
- The log of the editor is one: `set-message-log-level`, `set-message-log-max` and `clear-messages`
  act on every category.  With a maximum of 0 no entry is retained; the call that sets it leaves the
  buffers as they were; the next message logged renders `*Messages*` again, empty, and a program renders
  `*Messages*` and the buffer of its category (`probe-round-p2-3.log`, `probe-round-p2-4.log`).
- The ticks of `editor-transient-timer-start`: in a fresh editor the first reaches
  `editor-time-now` once and those after do not reach it in 1.1 seconds (`probe-piece-2e.log`).

### Criteria of piece 2

| Id | Criterion | Where it is checked |
|---|---|---|
| M-12 | Every name of the piece is a name of the editor API on this head and has exactly one entry of the kind Function. | `test/unit/tlisp-reference-469.test.ts`, row 7 |
| M-13 | The piece is those 52 names and no others, and none of piece 1. | row 7 |
| M-14 | The line of each entry agrees with the code: its words are the arguments as the code reads them (required, `&optional`, `&key`, a keyword on a required word, `...` for what is left). The entry holds the one form of its line; the setups of that form and its call, in a fresh editor, give what the entry says with the function reached; without what can be left out the call is an error with the function reached; with one argument more it is an error or gives the same answer. A successful checked call stands at each boundary of the line (each number of optional words), and each keyword the line names is in a checked call. The bindings of the one form are no part of the evidence for the call: they run apart from it. The roles of the arguments are read against the code by the grader. | row 8; the grader reads the code |
| M-15 | Each entry says what the name gives, for every kind of argument it accepts. | row 9 (the value of each example); the grader reads the code |
| M-16 | Each entry says its errors, when it has some, by their message: those of its own checks, those of a function it calls, and those of the engine or the system, named as such; and it says when an argument is not read or not checked. A name that cannot fail says nothing of errors. | row 9; the grader reads the code |
| M-17 | Each entry has at least one example a reader can type, in every block of its examples, and every example gives what the entry says in a fresh editor, under the evaluator of a key binding. Every checked line calls the name of the entry, except a line that reads what the lines before it changed: that one comes after a successful checked line of its block that calls the name, gives a value, and reads a symbol the example assigned or a reader the entry names. A value is never accepted where an error is asked for, nor the reverse; the call is observed, not read from the text. The setups the entry states are made by the row, and the entry states them in its examples. What a line starts has ended when the entry is done: a wait that reaches its limit fails the row. | row 9 |
| M-18 | Each entry stands under a node of the Editor API; the editor binds the name to a function, and the standalone binds it not. | row 10 |
| M-19 | No sentence of an entry is wider than the code on this head: each is read from the code and, where it can be, measured. Row 9 checks the examples; the grader reads every other sentence of each entry against the code on this head, and measures each claim that can be measured with the examples or the probes under `GRADE/469/`. | the grader reads the code beside each entry |
| M-20 | `tlisp.info` is the build of `tlisp.texinfo` by `makeinfo`, committed in the same commit as its source. | row 11; the chain of the end compares the committed file with a build (`GRADE/469/info-build-130.log`, `info-build-132.log`, by `GRADE/469/info-build.sh`: `cmp` exits 0) |
| M-21 | The test is red on `main` for what is missing, and fails again when an entry of the piece is removed or changed to say what the code does not give. | `GRADE/469/red-30.log` (red on `bf7fc7ba`: 6 pass, 5 fail); the mutations of the fence on the head (`GRADE/469/mutations-p2-66.log`: 79 of 79; `mutations-66.log`: 32 of 32) |
| M-22 | The four typechecks pass; the rows of the piece pass; the tests that read the manual before this piece pass. | `GRADE/469/typecheck-*-66.log` (four, zero errors); `GRADE/469/per-file/66/tlisp-reference-469.test.ts.log` (11 pass); `GRADE/469/tests-66.log` (14 files, 14 pass); the chain of the end: `GRADE/469/full-unit-130.log`, `sweep-131.log`; the one read of the three: `GRADE/469/end/piece-2-33250e7e.md` (`EVIDENCE: PASS`) |
| M-23 | Every point under Open is written as its first option, and stays named under Open. | the grader reads that section |

M-20, M-21 and M-22 ask for the record of a run: they are named in the prompt of every round and
judged once, in the chain of the end.

## Piece 3 — 39 names of the editor API: buffers, the undo, where tmax is installed, the modes, the confirmations

**State (2026-12-14):** BUILT on the branch `docs-469-p3`, made from `main` `fbee7efa`; NOT graded. The red rows were
committed first (`6c59417f`: on the manual of `main`, 5 of 16 rows fail), then the text with its `.info` (`c00b2875`).
On `c00b2875`: the whole file 16 of 16 and the 14 files that read a manual, 14 of 14
(`GRADE/469/per-file/p3-13/`, `p3-14-special-forms-428.log`: S-2 of #428 counts 51 nodes); the four typechecks,
zero errors (`GRADE/469/typecheck-*-p3-15.log`). The questions for the user were posted before round 1
(`GRADE/469/piece-3/QUESTIONS-piece-3.md`, one point, Open 12); the user decided it at about 01:55 on
2026-12-15 ("A: comment stands") and round 1 began at once. The rounds of the piece are written in the record
file beside this spec (`RECORD-469-tlisp-reference-complete.md`). The issue stays open: 96 names of list A
remain, in two pieces.

### What it is

The reader who needs this family most, after the names that change a value, a file or a process, is the one who
writes a command that works on buffers: one that reads or appends to a buffer, gives it a name or an identity,
records its changes as one edit of the undo, asks a decision before it acts. On `main` `fbee7efa` the editor API has
467 names and 135 have no entry. The piece takes 39 of them, the five families that the table of "The pieces"
names, whole:

| Family | Names | Where |
|---|---|---|
| Buffers | `buffer-get-line`, `buffer-count`, `buffer-read-only-p`, `buffer-fixed-lines`, `buffer-id`, `buffer-id-name`, `buffer-append`, `buffer-append-to`, `buffer-set-fixed-lines`, `buffer-rename`, `buffer-kill`, `buffer-bury`, `buffer-switch-silent` | the chapter Buffer, at its end |
| The undo | `undo-begin`, `undo-commit`, `undo-visit-end`, `undo-history-forget` | the chapter Undo/Redo, after `undo-get-status` |
| Where tmax is installed | `client-launch-dir`, `tmax-root`, `tmax-mcp-bridge-path` | the chapter Files, at its end |
| Major modes | `major-mode-description`, `major-mode-doc`, `default-major-mode-get`, `set-default-major-mode`, `enable-local-variables-p`, `set-enable-local-variables`, `major-mode-magic`, `magic-mode-add`, `magic-mode-rules` | the chapter Major Modes, between `auto-mode-detect` and `major-mode-hook-add` |
| Minor modes | `minor-mode-keymap`, `minor-mode-set-lighter` | the chapter Minor Modes, between `minor-mode-set-keymap` and `minor-mode-toggle` |
| Confirmations | `confirmation-token-mint`, `confirmation-handler-register`, `confirmation-pending`, `confirmation-resolve`, `confirmation-cancel`, `confirmation-token-revoke`, `confirmation-resolver-kind`, `confirmation-set-resolve-policy` | a new chapter, Confirmations |

The cut was read from the code, not from the count: the five families hold 39 names, not fifty. The 96 that stay
are two pieces of whole families (`GRADE/469/population-140.log`): text objects, words, comments, snippets, dired,
occur and ghost text (50 names), and the rest (46 names), which closes list A and corrects the three old entries.

### The census

One line by member is in `GRADE/469/census.md`, made by `GRADE/469/piece-3/census-3.py` from
`GRADE/469/census.json` (`GRADE/469/census.test.ts` on `fbee7efa`: `GRADE/469/census-run-p3-0.log`): the name, the
file and the line that define it, the calls written in the core (313) and in the tests (275). The list is the code's
own. No function value of the piece carries a docstring or its parameters. The behaviour of each name was measured
before a word was written, in a fresh editor under `executeAsync` (the path a key binding takes):
`GRADE/469/piece-3/probe-buffers-1` to `-4`, `probe-undo-1` to `-3`, `probe-install-1` and `-2`, `probe-modes-1`
to `-5`, `probe-confirmations-1` to `-5` (files `.test.ts` and `.log`). The text was written by four forks, one by
family, each beside its probes; the last probe of each reads its block from the file and runs every line in a fresh
editor (`ALL LINES GIVE WHAT THEY SAY`); the parent read each block and ran the rows on it.

### What the piece changes beside the entries

- The reference has 576 entries: the 537 of `main` and the 39 of the piece. One chapter is new (Confirmations),
  with its line in the menu of the top; the manual has 51 nodes.
- The five rows of the editor API (rows 7 to 11 of piece 2) are ONE implementation, `rowsOfAPiece`, that runs once by
  piece: rows 7 to 11 for piece 2 and rows 12 to 16 for piece 3. A copy would have put the anchors of the mutations
  of piece 2 in the file twice (`GRADE/469/check-anchors.py`). The titles of the rows of piece 2 and its lists are
  the same strings; nothing of what they assert changes (`GRADE/469/piece-3/green-refactor-1.log`: 11 of 11 on the
  manual of `main`).
- No line of the new text holds the word `defun` (nine lines on `main`, nine here): a handler of the confirmations is
  bound by a lambda that `defvar` holds (Open 11).

### What the shape of piece 2 becomes here

- **The same rules** for the line of an entry, its one named form, the calls at the boundaries of the optional words,
  the checked lines and the observations (M-14 to M-17 of piece 2, as M-26 to M-29 here).
- **The buffer an entry names**: nine names read the lines of a buffer their first comment names (`withABuffer` of
  piece 3): five of the buffers (`one`, `two`) and the four of the undo.
- **A value that is not the same from one editor to the next** (`notAFixedValue` of piece 3): `buffer-count`,
  `buffer-id`, `tmax-root`, `tmax-mcp-bridge-path`. Their bare call sits inside a checked form.
- **The service of the confirmations is one for the process.** The rows put it back to its start
  (`confirmationService.reset()`) before each editor they make for one of its eight names and after the entry; no
  isolation of the tests does it. The examples say that a handler an example registers is never removed and that an
  example which changes the policy puts it back.
- **A comment that stands for what a reader has** (Open 12). A request of confirmation comes from a program outside
  the editor, with a token that the name `confirmation-token-mint` makes only for a scope of fikra that is live: a
  reader types these examples with a request of their own before them. The comment
  `;; a request of the source "S" waits, scope "SC", kind "K", detail "D":` stands for it, and the row makes it, at
  its line, by the service itself: a token is made, and the request is given; the row FAILS when the request is
  refused (no handler for its source, or a token taken). The comment
  `;; a token of the source "S", scope "SC", is bound to NAME:` stands for a token the reader holds, and the row
  makes one and binds it to NAME.

### Facts measured for the text (the logs under `GRADE/469/piece-3/`)

- `buffer-get-line` is the function of `buffer-line`: without an argument it gives line 0, whatever the line of the
  cursor; its errors name `buffer-line`; a fractional line inside the bounds gives the text `undefined`.
- `buffer-kill` and `buffer-bury` read exactly ONE argument, and `nil` names the buffer shown. The table of
  `src/editor/api/documentation.ts` writes `&optional buffer-name` for both.
- `buffer-append-to` gives the text and does not change the buffer named on this head: the text goes into a new
  buffer that nobody keeps (`probe-buffers-2`).
- `buffer-kill` asks no question, not for a buffer with changes that were not saved. Its identity and its undo
  history die with it. The buffer shown killed, the survivor is the other buffer without stars used most recently,
  else `*scratch*`, made anew.
- `buffer-id`: a number is given at the first ask, one by live buffer; it follows the buffer through an edit, a
  switch and a rename, and dies with a kill or with a buffer made under the same name.
- `buffer-switch-silent` does not move the cursor, where `buffer-switch` puts it at the first line and the first
  column; it does not raise the recency.
- `undo-begin` and `undo-commit`: one edit is begun at a time in an editor; an edit is recorded only when the
  buffer is not the object it was at the begin and the begin was in this buffer; a rename keeps the edit begun;
  an edit, or a visit of the insert mode, that ends in another buffer is never recorded. `nil` is an error for
  `undo-begin`. `undo-visit-end` gives `insert` or the description of the change, and changes no mode.
- `major-mode-magic` reads `mode regexp`, and `magic-mode-add` reads `regexp mode`. A fresh editor holds three magic
  rules, those of `html` and `xml`; the first 512 code units of the text are read; the user rules are tried before
  the fallback rules. The default major mode is `fundamental`; `set-default-major-mode` checks nothing.
- The confirmations: a token is a string of 48 hexadecimal characters; the mint gives `nil` when the scope is not
  live, as in a fresh editor, and when the pair has a token already. `confirmation-resolve` gives the Boolean false
  (which prints as `nil`) when no request has that number, when it ended already, and when the resolver is headless
  under the policy `interactive-only`. The policy is `interactive-only` as when the editor starts;
  `confirmation-set-resolve-policy` gives `nil` and changes nothing when the resolver is headless. The kind of the
  resolver is `unknown` in an editor that is not a daemon. The handler of a source is looked up when a request
  waits, and is called by the evaluator that does not wait. A request waits 60 seconds unless it gives a number of
  milliseconds.

### Criteria of piece 3

| Id | Criterion | Where it is checked |
|---|---|---|
| M-24 | Every name of the piece is a name of the editor API on this head and has exactly one entry of the kind Function. | `test/unit/tlisp-reference-469.test.ts`, row 12 |
| M-25 | The piece is those 39 names and no others, and none of piece 1 or of piece 2. | row 12 |
| M-26 | The line of each entry agrees with the code: its words are the arguments as the code reads them (required, `&optional`, `...` for what is left). The entry holds the one form of its line; the setups of that form and its call, in a fresh editor, give what the entry says with the function reached; without what can be left out the call is an error with the function reached; with one argument more it is an error or gives the same answer. A successful checked call stands at each boundary of the line, and gives in a fresh editor what it says. The roles of the arguments are read against the code by the grader. | row 13; the grader reads the code |
| M-27 | Each entry says what the name gives, for every kind of argument it accepts. | row 14 (the value of each example); the grader reads the code |
| M-28 | Each entry says its errors, when it has some, by their message: those of its own checks, those of a function it calls, and those of the engine or the system, named as such; and it says when an argument is not read or not checked. A name that cannot fail says nothing of errors. | row 14; the grader reads the code |
| M-29 | Each entry has at least one example a reader can type, in every block of its examples, and every example gives what the entry says in a fresh editor, under the evaluator of a key binding. Every checked line calls the name of the entry, except a line that reads what the lines before it changed: that one comes after a successful checked line of its block that calls the name, gives a value, and reads a symbol the example assigned or a reader the entry names. A value is never accepted where an error is asked for, nor the reverse; the call is observed, not read from the text. The setups the entry states are made by the row, and the entry states them in its examples: the lines of a buffer; for the confirmations, the service at its start, a request that waits and a token bound to a name. | row 14 |
| M-30 | Each entry stands under a node of the Editor API; the editor binds the name to a function, and the standalone binds it not. | row 15 |
| M-31 | No sentence of an entry is wider than the code on this head: each is read from the code and, where it can be, measured. Row 14 checks the examples; the grader reads every other sentence of each entry against the code on this head, and measures each claim that can be measured with the examples or the probes under `GRADE/469/piece-3/`. | the grader reads the code beside each entry |
| M-32 | `tlisp.info` is the build of `tlisp.texinfo` by `makeinfo`, committed in the same commit as its source. `(record)` | row 16; the chain of the end compares the committed file with a build (`GRADE/469/info-build.sh`) |
| M-33 | The test is red on `main` for what is missing, and fails again when an entry of the piece is removed or changed to say what the code does not give. `(record)` | `GRADE/469/piece-3/red-3.log` (red on `fbee7efa`: 5 of 16 fail, the eleven of pieces 1 and 2 pass); the mutations of the fence on the head, and the rest of the evidence: the section "Evidence — piece 3" of the record file |
| M-34 | The four typechecks pass; the rows of the piece pass; the tests that read the manual before this piece pass. `(record)` | the section "Evidence — piece 3" of the record file |
| M-35 | Every point under Open is written as its first option, and stays named under Open. | the grader reads that section |

M-32, M-33 and M-34 are marked `(record)`: they ask for the record of a run, are named in the prompt of every
round, and are judged once, at the end, from the record file.

## Piece 4 — 50 names of the editor API: the text objects, the words, the comments, the snippets, dired, occur, the ghost text

**State (2026-12-15):** BUILT on the branch `docs-469-p4`, made from `main` `ec0f9ec9`; NOT graded. The Makefile of the manuals
was changed first, in a commit of its own (`1d361884`: the note of the lead of 08:57, below). The red rows were committed next
(`80704665`: on the manual of `main`, 5 of 22 rows fail), then the text with its `.info` (`e8059b05`). The points under Open 13 and 14 were
put to the user before round 1 and decided by them (each its first option). Three rounds gave 7, 8 and 8
(rounds 1 to 3 by glm-5.4[1m]): the cap of the lighter loop. The user chose then, in the dialog of the tab (2026-12-15, about
14:20), "One round more": a fourth round, an exception for this piece alone, on the fix of round 3 that stands on the head. The fourth round gave 8 of 10 (four LOW findings; three held and are fixed). The user chose then, in the
same dialog (about 14:40), "One round more" again: a fifth round, a second exception for this piece alone, on the fix of round 4
that stands on the head; if it does not give 9, the piece stops and the tab does not ask again. The rounds of the piece are written in the record file beside this spec
(`RECORD-469-tlisp-reference-complete.md`). The issue stays open: 48 names of list A remain, in piece 5.

### What it is

The reader who needs these families most, after the buffers, the modes and the confirmations, is the one who changes text by
what it is — a word, a quoted string, what a pair of delimiters or a tag encloses — or who asks the editor for the pieces of
its own commands: the comment of a line, an expansion of a snippet, a listing of dired or of occur, the ghost text. On `main`
`ec0f9ec9` the editor API has 469 names and 98 have no entry. The piece takes 50 of them, the seven families that the table of
"The pieces" names, whole:

| Family | Names | Where |
|---|---|---|
| Comments | `comment-region-active-p`, `comment-toggle-line`, `comment-region-lines`, `uncomment-region-lines` | a new section of the chapter Text Editing |
| Ghost text | `ghost-text-set`, `ghost-anchor-set`, `ghost-text-clear` | a new section of the chapter Text Editing |
| Occur | `occur-buffer-name`, `occur-set-source`, `occur-source-get` | a new section of the chapter Search |
| Text objects | `text-object-region`; `change-inner-angle`, `change-inner-bracket`, `change-inner-tag`, `change-inner-word`; `change-around-angle`, `change-around-brace`, `change-around-bracket`, `change-around-paren`, `change-around-tag`, `change-around-word`; `delete-inner-double-quote`, `delete-inner-single-quote`; `delete-around-angle`, `delete-around-brace`, `delete-around-bracket`, `delete-around-double-quote`, `delete-around-paren`, `delete-around-single-quote`, `delete-around-tag` | the chapter Text Objects |
| Words | `word-end-WORD`, `word-next-WORD`, `word-previous-WORD`, `word-previous-end`, `word-previous-end-WORD` | the section Word Navigation of the chapter Navigation |
| Dired | `dired-decode-name`, `dired-encode-name`, `dired-insert-lines`, `dired-mark-rows` | the chapter Dired |
| Snippets | `snippet-current-field`, `snippet-exit-internal`, `snippet-field-active-p`, `snippet-list`, `snippet-load-dir`, `snippet-lookup`, `snippet-next-field-internal`, `snippet-parse-body`, `snippet-prev-field-internal`, `snippet-reload`, `snippet-start-expansion` | a new section of the chapter Miscellaneous |

The cut was read from the code, not from the count: the seven files of the API hold these 50 names (`GRADE/469/census.md`).
The 48 that stay are piece 5. No new chapter: the new families get a section of a chapter that exists (Open 3), so the manual
keeps its 51 nodes.

### The census

One line by member is in `GRADE/469/census.md`, made by `GRADE/469/piece-4/census-4.py` from `GRADE/469/census.json`
(`GRADE/469/census.test.ts` on `ec0f9ec9`: `GRADE/469/census-run-p4-0.log`): the name, the file and the line that define it,
the calls written in the core (64) and in the tests (15). The list is the code's own. No function value of the piece carries a
docstring or its parameters. The behaviour of each name was measured before a word was written, in a fresh editor under
`executeAsync`: the probes `GRADE/469/piece-4/probe-textobjects-1` to `-5`, `probe-words-1` and `-2`, `probe-comments-1` and
`-2`, `probe-ghost-1`, `probe-snippets-1` and `-2`, `probe-dired-1` to `-3`, `probe-occur-1` (files `.test.ts` and `.log`).
The text was written by four forks, one by family, under `GRADE/469/piece-4/RULES.md`, each beside its probes; the last probe of
each reads its block from the file and runs every line in a fresh editor (`ALL LINES GIVE WHAT THEY SAY`). The parent read each
block and ran the rows on it.

### What the piece changes beside the entries

- **The Makefile of the manuals** (`docs/tmax/Makefile`), in a commit of its own (`1d361884`): the two recipes of the `.info`
  say `makeinfo --no-split`. The note of the lead (2026-12-15, 08:57, in `MANUALS-ORDER.md`): a plain `makeinfo` begins to split
  the reference; the build of the binary embeds ONE `.info` by manual. Measured on texinfo 7.3
  (`share/texi2any/Texinfo/Convert/Info.pm:219-226`): a new file `NAME.info-N` starts at the first node after the output passes
  the split size (300000 bytes by default), and `NAME.info` is then an index. On `ec0f9ec9` the reference built to one file of
  316,253 bytes whose last node began at byte 299,787; built with `--split-size=100000` it made `tlisp.info` (2,452 bytes) and
  `tlisp.info-1` to `-4`. With the text of the piece the reference builds to one file of 417,919 bytes: a plain `makeinfo` would
  split it. One row of the test pins the two recipes (`the Makefile builds each manual into one .info file, with makeinfo
  --no-split`; red on the Makefile before the commit: `GRADE/469/piece-4/red-makefile-1.log`). Each committed `.info` is byte for
  byte the build of its source by that recipe, and each build makes one file
  (`GRADE/469/piece-4/info-build-makefile-1.log`, on both manuals).
- The reference has 626 entries: the 576 of `main` and the 50 of the piece. Four sections are new (Comments, Ghost Text, Occur,
  Snippets); the chapter Text Objects has an introduction now; the manual has 51 nodes.
- **Two setups of the rows** (`rowsOfAPiece` of the test), each for what the examples of the piece need; they change the rows the
  pieces before share; the user decided Open 13 and 14 before round 1 (each the first option, which needs them), and said that the two answers
  cover the change in the rows ("Go: my answers cover the rows", the same dialog), so round 1 began without the word of the lead:
  - `withTheMode` (Open 13): a comment of the examples, `;; the major mode of the editor is MODE:`, stands for the major mode
    the reader's editor is in; the row sets that mode at its line and in each fresh editor it makes for the name.
  - `inAPrivateHome` (Open 14): the examples of four names of the snippets write files under `~/.config/tmax/snippets/`; the row
    gives each editor it makes for one of them a private HOME (an empty folder) and puts the HOME back after. A fence: the row
    refuses to run an entry whose forms name a file under the HOME when the piece does not declare the name.
  The rows of the pieces before give them the empty lists: what they assert for pieces 2 and 3 does not change.
- No line of the new text holds the word `defun` (nine lines on `main`, nine here).

### What the shape of piece 3 becomes here

- **The same rules** for the line of an entry, its one named form, the calls at the boundaries of the optional words, the
  checked lines and the observations (M-26 to M-29 of piece 3, as M-38 to M-41 here).
- **The buffer an entry names**: 31 names read the lines of a buffer their first comment names (`withABuffer` of piece 4): the
  20 of the text objects, the five of the words, the three of the comments that change a line, `occur-source-get`,
  `dired-insert-lines` and `dired-mark-rows`.
- **A line that reads what changed** reads a line of the buffer by its number (`(buffer-line 1)`), the cursor by
  `cursor-position` or `cursor-column`, the mode by `editor-mode`: each reader is named in the entry or in the introduction
  of its section.
- **A value the printer writes as itself** (a tab, a newline, a backslash at the end of a string) is asked of `equal` or
  `length`, never written as text: the row reads `\n` and `\"` in an expectation.
- **No name of the piece has a value that is not fixed**, reads keywords, or has a second form. `text-object-region`,
  `change-inner-word`, `change-around-word` and the five names of the words have `&optional` words; `ghost-text-set` has one
  (`text`: without a string the name clears the ghost text and gives `nil`, so the word cannot be required);
  `occur-source-get` has one; `snippet-list` has one.

### Facts measured for the text (the logs under `GRADE/469/piece-4/`)

- A `change` of the text objects gives the symbol `INSERT` and puts the editor in the insert mode; a `delete` gives `nil`.
  Neither moves the cursor; the text removed is in the delete register. The only error of the 19 names is `Buffer is
  read-only`. When nothing is found, both give `nil`, change nothing and leave the mode as it was. A line with no word
  character: a delete removes nothing, a change enters the insert mode all the same.
- A word is a run of ASCII letters, digits and underscores; a WORD is a run that is not white, on one line. The count of the
  text objects: below 1, or not a number, is 1; 1.9 is 1. The count of the five names of the words: 0 or less moves not; 1.5
  moves twice, 0.5 once.
- `text-object-region` gives `(line column line-after column-after "char")` and reads no argument as required: without
  `class` it gives `nil`.
- The quotes of a line are paired in order; an apostrophe pairs with the next quote (`it's one 'two'`). For a tag the opening
  tag is the nearest one at or before the cursor.
- `comment-region-active-p` never gives `t`: it reads a field of the model that nothing writes. `comment-toggle-line` takes no
  argument and refuses in a mode without a comment syntax (`No comment syntax for major mode 'fundamental'` in a fresh editor).
  `comment-region-lines` and `uncomment-region-lines` read their two numbers in either order, floored, a negative one as 0; a
  line past the end is an error and nothing changes; a type error of `comment-region-lines` names `comment-region`.
- `dired-insert-lines` reads no folder: it takes a list of strings and replaces the text of the buffer shown. `dired-mark-rows`
  puts `D` on and takes none off. `dired-encode-name` escapes a backslash, a newline, a tab and a carriage return only. The
  reader of T-Lisp unescapes a string twice (`tokenizer.ts:166`, `parser.ts:312`), so a backslash is written four times before
  a letter in the examples.
- `occur-set-source` checks no buffer; `occur` records the source itself; `occur-buffer-name` gives `*Occur*`.
- The ghost text: only the first line of the text is kept; without an argument, or with one that is not a string,
  `ghost-text-set` clears the text and gives `nil`; no name reads the ghost text back; `ghost-anchor-set` records a negative or
  fractional number as it is given.
- The snippets: a fresh editor reads `~/.config/tmax/snippets/<mode>/` (the HOME at the first call), and the core ships no
  snippet. `snippet-load-dir` takes a MODE, not a folder. A folder is read once for an editor; `snippet-reload` makes the editor
  read again. `snippet-start-expansion` checks the count of its arguments alone.

### Criteria of piece 4

| Id | Criterion | Where it is checked |
|---|---|---|
| M-36 | Every name of the piece is a name of the editor API on this head and has exactly one entry of the kind Function. | `test/unit/tlisp-reference-469.test.ts`, row 17 |
| M-37 | The piece is those 50 names and no others, and none of pieces 1, 2 or 3. | row 17 |
| M-38 | The line of each entry agrees with the code: its words are the arguments as the code reads them (required, `&optional`, `...` for what is left). The entry holds the one form of its line; the setups of that form and its call, in a fresh editor, give what the entry says with the function reached; without what can be left out the call is an error with the function reached; with one argument more it is an error or gives the same answer. A successful checked call stands at each boundary of the line, and gives in a fresh editor what it says. The roles of the arguments are read against the code by the grader. | row 18; the grader reads the code |
| M-39 | Each entry says what the name gives, for every kind of argument it accepts. | row 19 (the value of each example); the grader reads the code |
| M-40 | Each entry says its errors, when it has some, by their message: those of its own checks, those of a function it calls, and those of the engine or the system, named as such; and it says when an argument is not read or not checked. A name that cannot fail says nothing of errors. | row 19; the grader reads the code |
| M-41 | Each entry has at least one example a reader can type, in every block of its examples, and every example gives what the entry says in a fresh editor, under the evaluator of a key binding. Every checked line calls the name of the entry, except a line that reads what the lines before it changed: that one comes after a successful checked line of its block that calls the name, gives a value, and reads a symbol the example assigned or a reader the entry or its introduction names. A value is never accepted where an error is asked for, nor the reverse; the call is observed, not read from the text. The setups the entry states are made by the row, and the entry states them in its examples: the lines of a buffer; the major mode of the three names of the comments; a private HOME for the four names of the snippets. | row 19 |
| M-42 | Each entry stands under a node of the Editor API; the editor binds the name to a function, and the standalone binds it not. | row 20 |
| M-43 | No sentence of an entry is wider than the code on this head: each is read from the code and, where it can be, measured. Row 19 checks the examples; the grader reads every other sentence of each entry against the code on this head, and measures each claim that can be measured with the examples or the probes under `GRADE/469/piece-4/`. | the grader reads the code beside each entry |
| M-44 | `tlisp.info` is the build of `tlisp.texinfo` by the recipe of `docs/tmax/Makefile` (`makeinfo --no-split`), committed in the same commit as its source; the build makes one file. `(record)` | row 21; the chain of the end compares the committed file with a build, and counts the files the build makes (at the landing: `GRADE/469/piece-4/chain-of-piece-4.sh`, in the worktree `tmax.wt-manuals-p4`; at the rounds: `GRADE/469/piece-4/info-build.sh`, in the worktree `tmax.wt-manuals`) |
| M-45 | The test is red on `main` for what is missing, and fails again when an entry of the piece is removed or changed to say what the code does not give. `(record)` | `GRADE/469/piece-4/red-1.log` (red on `1d361884`, the first commit of the branch, whose manual is that of `ec0f9ec9`: 5 of 22 fail); the mutations of the fence on the head, and the rest of the evidence: the section "Evidence — piece 4" of the record file |
| M-46 | The four typechecks pass; the rows of the piece pass; the tests that read the manual before this piece pass. `(record)` | the section "Evidence — piece 4" of the record file |
| M-47 | Every point under Open is written as its first option, and stays named under Open. | the grader reads that section |
| M-48 | The two recipes of `docs/tmax/Makefile` build each manual with `makeinfo --no-split`; each committed `.info` is byte for byte the build of its source by its recipe. | the row "the Makefile builds each manual into one .info file, with makeinfo --no-split"; `GRADE/469/piece-4/info-build.sh` on both manuals |

M-44, M-45 and M-46 are marked `(record)`: they ask for the record of a run, are named in the prompt of every round, and are
judged once, at the end, from the record file.

## Piece 5 — the last 48 names of the editor API: the faces, comint, the shells, the cache, evaluation, grep, the projects, flash, the search, the cursor, the vault of markdown, and the rest; the lists are closed

**LANDED at 8 by the word of the user (2026-12-16, 12:55, at the cap: "Land it at 8").** Three rounds by glm-5.4[1m] gave 8, 8 and 8:
round 1 with nine findings and round 2 with ten, each closed and seen closed by the grader after it; round 3 with ten (one MEDIUM, nine
LOW), fixed on the head after it and not graded. The lighter loop allows three rounds: the decision was the user's. The note of the landing
says what the last round named. The rounds, the findings, the tokens and the evidence of the end are in the record file.

**State (2026-12-16):** BUILT in the working tree on the branch `docs-469-p5`, made from `main` `9a2ec15e`; NOT graded. The Makefile of the manuals
was changed first, in a commit of its own (`a42de2c9`: the patch `1d361884` of piece 4 brought over unchanged, because piece 4 is not landed). The red
rows were committed next (`6c9363d0`: on the manual of `main`, 7 of the 8 new rows fail), then the three old entries `=`, `<` and `>` and the item
Booleans of Data Types (`69e44714`), then the text with its `.info`, its rows and a private HOME for the whole file (the decision of the user on point 18 came before round 2). Piece 4 is BUILT on `docs-469-p4` and NOT landed: it
stopped at 8 of 10. On `main` `9a2ec15e` the editor API has 469 names and 98 have no entry: the 50 of piece 4 and the 48 of piece 5
(`GRADE/469/population-5.log`).

### What it is

The reader who needs these families most, after the text objects, the words, the comments, the snippets, dired, occur and the ghost text, is the one who
gives a buffer its colours (a face, a declared language), runs a program that stays (a comint buffer, a terminal), evaluates T-Lisp from T-Lisp, greps a
project, or asks the editor what it just did. The piece takes the 48 names that stay of list A, in twelve families:

| Family | Names | Where |
|---|---|---|
| The cursor | `scan-visible-column` | the chapter Cursor, at its end |
| The case of words | `ts-capitalize-word`, `ts-downcase-word`, `ts-upcase-word`, `ts-transpose-chars` | a new section of the chapter Text Editing, Changing Case |
| The search | `search-incremental-active-p` | the chapter Search, after `search-incremental-start` |
| Flash | `flash-region` | a new section of the chapter Visual, Flashing a Region |
| Comint | `comint-buffer-p`, `comint-list`, `comint-process-status`, `comint-history-prev`, `comint-history-next`, `comint-send`, `comint-signal`, `comint-kill`, `comint-run` | a new section of the chapter Processes, Comint Buffers |
| The shells | `shell`, `shell-list`, `shell-alive-p`, `shell-get-lines`, `shell-send`, `shell-resize`, `shell-kill` | a new section of the chapter Processes, Shells |
| The modules | `module-reload` | the chapter Modules, at its end |
| The faces | `buffer-faces`, `buffer-set-face`, `buffer-face-clear`, `face-style`, `face-set-style`, `buffer-languages`, `buffer-set-languages` | a new section of the chapter Syntax Highlighting, Faces |
| A URL in the browser | `ts-open-external` | a new section of the chapter Browse URL, Opening a URL in the Browser |
| Evaluation | `editor-eval-tlisp`, `buffer-sexp-before-point`, `buffer-top-level-form-at-point`, `tlisp-form-complete-p` | a new section of the chapter Miscellaneous, Evaluating T-Lisp |
| The cache, grep, the projects | `cache-get`, `cache-set`, `cache-save`, `cache-load`; `exec-lookup`, `rg-event->hit`; `project-detect-root`, `project-files-walk`, `project-search` | two new sections of the chapter Miscellaneous, The Cache and Grep and Projects |
| The rest | `last-command`, `read-string`, `markdown-vault-notes` | a new section of the chapter Miscellaneous |

The cut was read from the code, not from the count: the twelve families hold 48 names (`GRADE/469/census.md`). Ten sections are new; no chapter is; the
manual keeps its 51 nodes. No section of the piece stands where piece 4 appends one (the ends of the chapters Text Editing and Search, and the end of
Miscellaneous after Time and Timers), so that the rebase of the second of the two pieces to land meets as little as may be.

### The census

One line by member is in `GRADE/469/census.md`, made by `GRADE/469/piece-5/census-5.ts` from `GRADE/469/census.json`
(`GRADE/469/census.test.ts` on `9a2ec15e`: `GRADE/469/census-run-p5-0.log`): the name, the file and the line that define it, the calls written in the
core (94) and in the tests (208). The list is the code's own. No function value of the piece carries a docstring or its parameters. The behaviour of each
name was measured before a word was written, in a fresh editor under `executeAsync`, by four forks, one by group of families, under
`GRADE/469/piece-5/RULES.md`; the probes are `GRADE/469/piece-5/probe-<family>-<n>` (files `.test.ts` and `.log`), and the last of each family reads its
block and runs every line in a fresh editor (`ALL LINES GIVE WHAT THEY SAY`). The tab read each block and ran the rows on it.

### What the piece changes beside the entries

- **The Makefile of the manuals** (`docs/tmax/Makefile`): the two recipes of the `.info` say `makeinfo --no-split`, as the patch of piece 4 does; one row
  pins them. On `main` `9a2ec15e` the committed `tlisp.info` is NOT the build of its source by that recipe: it was built into a file named `built.info`
  by `932552fa` (#490), and its 104 node headers say `File: built.info`. The build of the reference that this piece commits names `tlisp.info` again.
- The reference has 624 entries: the 576 of `main` and the 48 of the piece. Ten sections are new; the manual has 51 nodes.
- **The three old entries `=`, `<` and `>` and the item Booleans of Data Types** are corrected (point 5 of Open, DECIDED): they wrote `#t` and `#f`,
  which the reader does not read, and said of `=` that it is "numeric equality".
- **A private HOME for the whole file** (point 18 of Open, DECIDED by the user on 2026-12-16: "Whole file private (Recommended)"): the reference
  test file runs from its first row to its last under a private HOME, an empty folder that stands for the HOME of the user and is removed after.
  `cache-save` writes `~/.config/tmax/backlink-cache.json` and replaces the file that is there, and the wrapper of the unit suite makes no private
  HOME of its own: without it a run of the test would empty the cache of whoever runs it. No list of names is needed, and an example does not have
  to name a file to be covered (the list of a piece and the fence on the forms of the examples, ported from piece 4, were taken out again).
- **One change in the two generic rows remains under Open** (point 17, NOT decided, written as its first option): the row of the line for a name
  whose value is not the same from one editor to the next AND whose line has words (`shell`, whose answer is the name of a terminal): its one form
  and its boundaries are looked for inside the checked lines, which hold the call and give a fixed answer (`(shell-kill (shell))`), and each of
  those lines runs whole, alone, and gives what it says. For such a name the row makes no call apart and none with one argument more.
- **Three rows close the lists** (the last piece; the decisions of the user of 2026-12-14 on points 5 and 6 of Open):
  - every name of the editor API has its entry, save `NOT_LANDED`: the 50 names of piece 4. They alone may miss an entry, and each of them still misses
    one, so the list is EMPTIED where the second of the two pieces is rebased on the first (then each half of the row fails until it is);
  - each entry is the entry of a name that exists: the editor API has it, the standalone names it, the table of the special forms has it, or an editor
    binds it (asked of the editor as its `fboundp` asks, for a function or a macro, with the testing framework loaded as the daemon loads it);
    `NAMES_NOTHING_DEFINES` holds the six entries of the chapter Testing Framework whose name nothing defines on this head (point 15 of Open);
  - no example writes `#t` or `#f`; `=`, `<` and `>` give `t` and `nil`; the chapter Data Types names `t` and `nil`.
- No line of the new text holds the word `defun` (nine lines on `main`, nine here).

### What the shape of piece 4 becomes here

- **The same rules** for the line of an entry, its one named form, the calls at the boundaries of the optional words, the checked lines and the
  observations (M-38 to M-41 of piece 4, as M-51 to M-54 here).
- **The buffer an entry names**: 12 names read the lines of a buffer their first comment names (`withABuffer`): `scan-visible-column`, the four of
  the case, `buffer-sexp-before-point`, `buffer-top-level-form-at-point`, and the five of the faces that read a buffer.
- **An empty folder**: five names write or read files of the working folder (`inAnEmptyFolder`): `module-reload`, `project-detect-root`,
  `project-files-walk`, `project-search`, `markdown-vault-notes`.
- **A value that is not fixed**: `shell` alone (`term-` and eight letters or digits).
- **`&optional`**: `shell` (`cwd`), `module-reload` (`path`), `editor-eval-tlisp` (`filename`), `project-detect-root` (`start`), `flash-region`
  (`ttl-ms`). No name reads keywords or has a second form.
- **A reader that depends on the machine** is compared, never written as text: the path of `project-detect-root` by `string-suffix-p`.

### Facts measured for the text (the logs under `GRADE/469/piece-5/`)

- The faces are nine and their styles one table for the process: a style set by `face-set-style` holds in every editor made after. A range follows the
  text of the buffer through an edit. `buffer-set-languages` takes whole lines only, and the last of a range must have a cell. A buffer that visits a
  file declares no language, whatever the name of the file.
- `comint-run` reads exactly 2 arguments and gives the name of the buffer, `*COMMAND*`; the buffer is made before the program is started and stays when
  the program is not found. The names of comint stay in `comint-list` after their program has ended and after `comint-kill`. Right after a start the
  answer of `comint-process-status` is not stable, so no example writes `exited:N`.
- `shell` starts the program that `$SHELL` names, in a terminal; with no argument it is the working folder. `shell-kill` sends `SIGTERM`, which an
  interactive `zsh` ignores: the terminal is ended, its program is not (point 16 of Open). A killed terminal stays in `shell-list`.
- `scan-visible-column` gives `col` back unless the major mode is `markdown`, the minor mode `wiki-link-display` is on and the file of the buffer has
  an extension `.md`, `.markdown` or `.mdx`.
- The four names of the case take no argument; their errors name the command without `ts-` (`upcase-word requires exactly 0 arguments`). The
  transposition across two lines never happens on this head.
- `flash-region` takes four or five numbers and gives `nil`; the flash lasts 300 ms by default. No name reads the flash back.
- `ts-open-external` reads `BROWSER` alone and opens a URL in a browser: its examples are the calls that start nothing (three refusals).
- `module-reload` refuses a module that is not loaded; a form that fails leaves the module as it was; `defvar` of a bound variable keeps its value.
- `last-command` is changed only by a command run by name or by a key; in a fresh editor it is the form that turned the mode of the line numbers on.
  `read-string` asks nothing: it writes the prompt to the status line and gives the empty string.
- The cache is one file under the HOME; each editor has its own entries; `cache-load` adds to them without clearing.

### Criteria of piece 5

The rows of a piece keep the numbers piece 4 leaves: its five rows are rows 17 to 21 where it lands, so the five of piece 5 are rows 22 to 26 here,
after the row of the Makefile.

| Id | Criterion | Where it is checked |
|---|---|---|
| M-49 | Every name of the piece is a name of the editor API on this head and has exactly one entry of the kind Function. | `test/unit/tlisp-reference-469.test.ts`, row 22 |
| M-50 | The piece is those 48 names and no others, and none of pieces 1, 2 or 3. | row 22 |
| M-51 | The line of each entry agrees with the code: its words are the arguments as the code reads them (required, `&optional`, `...` for what is left). The entry holds the one form of its line; the setups of that form and its call, in a fresh editor, give what the entry says with the function reached; without what can be left out the call is an error with the function reached; with one argument more it is an error or gives the same answer. A successful checked call stands at each boundary of the line, and gives in a fresh editor what it says. For a name whose value is not fixed and whose line has words, its one form and its boundaries stand inside checked lines that give a fixed answer, and each of those lines gives in a fresh editor what it says. The roles of the arguments are read against the code by the grader. | row 23; the grader reads the code |
| M-52 | Each entry says what the name gives, for every kind of argument it accepts. | row 24 (the value of each example); the grader reads the code |
| M-53 | Each entry says its errors, when it has some, by their message: those of its own checks, those of a function it calls, and those of the engine or the system, named as such; and it says when an argument is not read or not checked. A name that cannot fail says nothing of errors. | row 24; the grader reads the code |
| M-54 | Each entry has at least one example a reader can type, in every block of its examples, and every example gives what the entry says in a fresh editor, under the evaluator of a key binding. Every checked line calls the name of the entry, except a line that reads what the lines before it changed: that one comes after a successful checked line of its block that calls the name, gives a value, and reads a symbol the example assigned or a reader the entry or its introduction names. A value is never accepted where an error is asked for, nor the reverse; the call is observed, not read from the text. The setups the entry states are made by the row, and the entry states them in its examples: the lines of a buffer; an empty folder.  The whole file runs under a private HOME (point 18, DECIDED). | row 24; `GRADE/469/piece-5/home-fence-<n>.log` |
| M-55 | Each entry stands under a node of the Editor API; the editor binds the name to a function, and the standalone binds it not. | row 25 |
| M-56 | No sentence of an entry is wider than the code on this head: each is read from the code and, where it can be, measured. Row 24 checks the examples; the grader reads every other sentence of each entry against the code on this head, and measures each claim that can be measured with the examples or the probes under `GRADE/469/piece-5/`. | the grader reads the code beside each entry |
| M-57 | `tlisp.info` is the build of `tlisp.texinfo` by the recipe of `docs/tmax/Makefile` (`makeinfo --no-split`), committed in the same commit as its source; the build makes one file. `(record)` | row 26; the chain of the end compares the committed file with a build, and counts the files the build makes (`GRADE/469/piece-5/info-build.sh`) |
| M-58 | The test is red on `main` for what is missing, and fails again when an entry of the piece is removed or changed to say what the code does not give. `(record)` | `GRADE/469/piece-5/red-3.log` (red on `9a2ec15e`: 7 of the 8 new rows fail); the mutations of the fence on the head, and the rest of the evidence: the section "Evidence — piece 5" of the record file |
| M-59 | The four typechecks pass; the rows of the piece pass; the tests that read the manual before this piece pass. `(record)` | the section "Evidence — piece 5" of the record file |
| M-60 | Every point under Open is written as its first option, and stays named under Open. | the grader reads that section |
| M-61 | Every name of the editor API has its entry, save the names of the piece that is not landed (`NOT_LANDED`): they alone may miss one, and each of them still misses one. | the row "every function of the editor's API has its entry, save the names of the piece that is not landed" |
| M-62 | Each entry of the reference is the entry of a name that exists on this head; the names nothing defines are the six of `NAMES_NOTHING_DEFINES`, and they alone. | the row "each entry of the reference is the entry of a name that exists on this head" |
| M-63 | No example of the reference writes `#t` or `#f`; `=`, `<` and `>` give `t` and `nil`, and each gives `t` in one example and `nil` in another; the chapter Data Types names `t` and `nil` and writes neither `#t` nor `#f`. | the row "no example writes a boolean the reader cannot read …" |
| M-64 | The two recipes of `docs/tmax/Makefile` build each manual with `makeinfo --no-split`; each committed `.info` is byte for byte the build of its source by its recipe. | the row "the Makefile builds each manual into one .info file, with makeinfo --no-split"; `GRADE/469/piece-5/info-build.sh` on both manuals |

M-57, M-58 and M-59 are marked `(record)`: they ask for the record of a run, are named in the prompt of every round, and are
## Goal

`docs/tmax/tlisp.texinfo` (the T-Lisp Language and API Reference) says in its introduction that it
documents "the complete editor API". On `main` `b24657ee` it has an entry for 280 of the 466 names
of the editor API and for 126 of the 164 names the standalone binds. After this issue:

1. every name of the editor API (`.chore44-baseline/api-names-static.txt`, the list of the code) has
   an entry `@deffn Function NAME` with its arguments, its value and its errors;
2. every function that `(apropos "")` names in the standalone `tlisp` has an entry, or is named in
   this spec as internal with the reason;
3. a unit test reads `tlisp.texinfo` and fails when a name has no entry, and when an entry names
   nothing that exists;
4. `tlisp.info` is rebuilt and committed with its source, and the four typechecks pass.

## The measure on main (2026-12-13)

The census of the tab (`GRADE/469/census.test.ts`, `GRADE/469/census-run.log`) reads the code and
finds what the measure of the lead found (`tmax-lead-captures/manual-coverage.ts`):

| List | Names | Without an entry on main | Calls written in `src/tlisp/core` |
|---|---:|---:|---:|
| A. The editor API (`api-names-static.txt`) | 466 | 186 | 954 |
| B. The functions of the standalone (`(apropos "")`) | 164 | 38 | 1,777 |

Two facts of the census that decide how the entries are written:

- No function value of list A carries a docstring or its parameters. Of list B, 23 values carry a
  docstring; of its 38 without an entry, two do (`format--aesthetic`, `format--decimal`). So the
  arguments, the value and the errors of an entry are read from the code, not taken from a docstring.
- 34 names of list B are bound in the editor to the same implementation as in the standalone; `doc`,
  `format--aesthetic`, `format--decimal` and `loaded-modules` are the standalone only; the editor
  binds another `apropos` (a command of no argument). An entry says where its name works.

## The pieces

A piece is about fifty names of one family, means something on its own, is graded whole with its own
count of rounds, and lands on its own at 9. The family cut of a piece is read from the code at the
start of the piece and written under "The census" here and in `GRADE/469/census.md`.

| Piece | The family | Names | State |
|---|---|---:|---|
| 1 | List B whole: comparison and equality, errors, strings and characters, bytes, lists, the mutable keymap, promises, the help of the standalone, format, tracing, the last error, the backtrace, the completion of the minibuffer (under Open) | 38 | landed 2026-12-13 (9 of 10 at round 5) |
| 2 | Values of the editor API: text, regular expressions, JSON, vectors, files, processes, HTTP, folds, timers, messages | 52 | landed on `main` (`bf7fc7ba..fbee7efa`, 9 of 10 at round 8) |
| 3 | Buffers, the undo, where tmax is installed, the major modes, the minor modes, the confirmations | 39 | landed on `main` (`b505175b..ec0f9ec9`, 9 of 10 at round 4) |
| 4 | Text objects, words, comments, snippets, dired, occur, ghost text | 50 | landed 2026-12-17 | (at 8 by the word of the user at the cap: five rounds gave 7, 8, 8, 8 and 8; the recount on `ec0f9ec9`: `GRADE/469/population-4.ts`) |
| 5 | Faces, comint, the shell, the cache, evaluation, grep, projects, flash, search, the cursor, the vault of markdown, and the rest; the row over every name of list A closes the list | 48 | landed at 8 | (three rounds gave 8, 8 and 8; the user chose "Land it at 8" at the cap; the recount on `9a2ec15e`: `GRADE/469/population-5.log`)

135 names of list A stay after piece 2 (`GRADE/469/population-30.log`): three pieces at about fifty,
by the family cut read from the code at the start of each. The cut was read on `main` `fbee7efa`
(`GRADE/469/population-140.log`): the five families the table named for piece 3 hold 39 names whole, and the 96
that stay are two pieces of whole families, 50 and 46.  On `main` `ec0f9ec9` two names more have no entry, come with
#490 (`face-set-style`, `face-style`): piece 5 has 48 (`GRADE/469/population-160.log`).
The LAST piece also corrects the three old entries `=`, `<` and `>` and the sentence of Data Types
on `#t` and `#f`, under a row (point 5 of Open, decided by the user on 2026-12-14).

## Piece 1 — the functions of the standalone (list B whole)

### What it is

An entry for each of the 38 names of list B, in the chapters that exist today, by family:

- **Comparison and equality**: `<=`, `>=`, `equal`.
- **Errors** (a new section of the Standard Library): `error`.
- **String Operations**: `concat`, `string-repeat`, `string-char-at`, `string-display-width`,
  `string-printable-p`, `string-toggle-case`, `char-code`, `char-toggle-case`, `hex-encode`,
  `hex-decode`.
- **The List Library**: `stable-sort`.
- **Keymaps**: `keymap-mutable-set!`.
- **Promises** (a new section): `make-promise`, `promise-value`, `promise-then`, `promise-resolved-p`.
- **The Standalone Runtime**, new sections: *Finding a name: apropos, doc, loaded-modules*;
  *Tracing, the last error and the backtrace* (`trace`, `untrace`, `trace-list`, `tlisp-last-error`,
  `tlisp-last-error-json`, `tlisp-backtrace`, `debugger-frame-id`, `debugger-last-report`,
  `debugger-revision-text`); **Formatting Output**: `format--aesthetic`, `format--decimal`.
- **The completion of the minibuffer** (a new section of the Standard Library; under Open 2):
  `marginalia-annotate-builtin-candidates`, `minibuffer-exact-index-bulk`,
  `orderless-filter-candidates`, `vertico-rows-bulk`.

### The census

One line by member is in `GRADE/469/census.md`: the name, the file and the line that define it, the
calls written in the core and in the tests, whether the function value carries a docstring, and
whether the editor binds the name. The list is the code's own: `(apropos "")` in a fresh interpreter
of the standalone profile. The behaviour of each name was measured before a word was written
(`GRADE/469/probe-piece-1.log`, `probe-piece-1b.log`, `probe-trace.log`, `probe-dangling.log`,
`probe-forms.log`).

### What the piece changes beside the entries

- The reference has 485 entries (`@deffn`): the 447 of main and the 38 of the piece.
- One row of an earlier piece changes its pattern: S-18 of `test/unit/format-434.test.ts` read
  `@deffn Function format\b`, which the two new entries of the helpers of `format` also match. The
  row asks for the entry of `format` alone; its pattern now ends the name at a space or at the end
  of the line. The title and the other assertions of the row are as they were.
- Three rows of earlier pieces count the lines of the manual that hold the word `defun` (nine: S-17
  of eval-435, S-19 of list-library-438, S-22 of symbols-436), and S-8 of special-forms-428 compares
  the page of `helpgrep-run defun` with its record. The new text holds no line with that word, so
  those four rows are as they were.
- The tests written before this piece that read a manual: 13 files, each run alone
  (`GRADE/469/per-file/<tag>/`). One invocation over the fourteen files stalled on 2026-12-13 after
  the timeout of a row that is known (`GRADE/469/tests-1-INVALID-stalled-after-a-timeout-in-one-invocation.log`),
  so they are run one file by file under a hard cap (`GRADE/469/per-file.ts`).

### The shape of an entry

```
@deffn Function <= a b
<what it gives, in one or two sentences>
<its errors, when it has some>
<where the name works, when it is not everywhere>
@example
(<= 3 3)                     ; => t
(<= 1)                       ; => error "<= requires exactly 2 numeric arguments"
@end example
@end deffn
```

A line of an example is `(form)  ; => TEXT`. TEXT is what the REPL and `tlisp -e` write for the
value (`valueToString`: `t`, `nil`, a string between quotes, a list between parentheses), or
`error "MESSAGE"` for the message of the error. A form followed by nothing else on its line is
there for what it sets up.
Every other line of an example is a comment (`;;`): the test refuses any
other, and anything else after a form. The test reads where
a form ends by the rules of the reader (a string, a list), so `; =>` inside a string does not cut it;
it runs each line in the standalone, counts every call of the name of the entry, and fails when the
code does not give TEXT. A value is never written from memory: if the test cannot repeat it, the
line is not written.

An entry whose line names arguments holds ONE form that calls the name with arguments named as the
line names them, each bound by a `let` of that form:

```
(let ((str "hello") (index 1)) (string-char-at str index))  ; => "e"
```

For a line without arguments the form is the bare call, `(trace-list)`. For a line that ends with
`...` (`concat`, `error`, and no other) the entry shows a checked call with no argument and one with
two or more.

What the test reads there, and what it leaves to the grader:

- where the function value carries its parameters (`format--aesthetic`, `format--decimal`), the row
  compares them with the line, whole and in order;
- otherwise the row requires that the one form be there with the names of the line in the order of
  the line; it runs the call built from the values of the `let` and requires what the entry says (a
  value, except for the three names that need a promise: `promise-value`, `promise-then`,
  `promise-resolved-p`, whose named call can only give an error in the standalone); it runs the call
  again without its last argument (an error) and with one literal argument more (an error, or the
  same answer); and it requires that the function be reached in each of the three;
- a line whose arguments are exchanged, lost, given another name or turned into `...` fails there;
- what stands: the roles of the arguments can be exchanged in the line AND the example together, and
  a name can be invented in both places. The grader reads the roles against the code (M-2).

The prose of an entry that no example measures is read against the code by the grader (M-7), not by
a row: the rows read the examples, the line of the entry, the word "standalone only", the word
"editor" and the one pinned sentence of `apropos`, and the `.info`. An entry says nothing of the
editor: where the names work is said by the sections (both the standalone and the editor bind them),
and `apropos` is the one entry that speaks of the editor, in one sentence.

### Criteria of piece 1

| Id | Criterion | Where it is checked |
|---|---|---|
| M-1 | Every name `(apropos "")` gives has exactly one entry of its kind (Function, or Macro for a macro). | `test/unit/tlisp-reference-469.test.ts`, row 1 |
| M-2 | The line of each entry agrees with the code. Where the function value carries its parameters, the words after the name are those parameters, whole and in order. Where the line ends with `...`, it is one of the two names that take a rest argument, held by a checked call with no argument and one with two or more. Otherwise the entry holds the one form of its line, with the names of the line in its order; that call gives what the entry says, is an error without its last argument, and is an error or gives the same answer with one argument more, the function being reached each time. The roles of the arguments are read against the code by the grader. | row 4; the grader reads the code |
| M-3 | Each entry says what the name gives, for every kind of argument it accepts. | row 5 (the value of each example); the grader reads the code |
| M-4 | Each entry says its errors, when it has some, by their message: those of its own checks and those of a function it calls or whose name it resolves; and a name that cannot fail says nothing of errors. | row 5; the grader reads the code |
| M-5 | Each entry has at least one example a reader can type, in every block of its examples, and every example gives what the entry says. Every checked line calls the name of the entry. A value is never accepted where an error is asked for, nor the reverse; the call is observed, not read from the text; each layer of a line is read once. | row 5 |
| M-6 | Each entry says where the name works, and that is true of the editor. The four names "standalone only" are bound in the standalone and not in the editor. The editor binds another `apropos`: its call without argument opens the prompt of the minibuffer, where the standalone answers an error, and the entry says so in one pinned sentence. Every other entry does not speak of the editor: both bind a function, and every line of its examples gives in a fresh editor what it gives in a fresh standalone, except the first checked line of the three names that read the history of the interpreter, which is the state of the interpreter and is the editor's own in an editor. The behaviour is compared, not the text of the implementation. | row 3 |
| M-7 | No sentence of an entry is wider than the code on this head: each is read from the code and, where it can be, measured. Row 5 checks the examples; the grader reads every other sentence of each entry against the code on this head, and measures each claim that can be measured with the examples or the probes under `GRADE/469/`. | the grader reads the code beside each entry |
| M-8 | `tlisp.info` is the build of `tlisp.texinfo` by `makeinfo`, committed in the same commit as its source. | row 6; the chain of the end compares the committed file with a build |
| M-9 | The test is red on main for what is missing, and fails again when an entry of the piece is removed or changed to say what the code does not give. | `GRADE/469/red-1.log`; the mutation runs under `GRADE/469/` |
| M-10 | The four typechecks pass; the rows of the piece pass; the tests that read the manual before this piece pass. | `GRADE/469/typecheck.log`, `GRADE/469/green-*.log`; the chain of the end |
| M-11 | Every point under Open is written as its first option, and stays named under Open. | the grader reads this section |

M-8, M-9 and M-10 ask for the record of a run: they are named in the prompt of every round and
judged once, in the chain of the end.

## Open — the nineteen points, each decided by the user (2026-12-14, 2026-12-15, 2026-12-16 and 2026-12-17): no point is open (no point here is a finding)

The eleven points were proposals until the user decided them, on 2026-12-14 at about 03:45, in the
dialog of the questions (`/ask-user-question`; recorded in the same words under the words of the user
in `MANUALS-ORDER.md`).  **No point is a proposal now.**  The label the user chose stands at each
point, in a line that begins with DECIDED.  The text of the manual changes nowhere today: ten points
chose their first option, which is the text as it stands (M-11 and M-23 hold); point 5 chose its
second option, which is work of the last piece of #469.  The questions were put to the user before
round 1 of each piece (`GRADE/469/QUESTIONS.md`, `GRADE/469/QUESTIONS-piece-2.md`).
A twelfth point came with piece 3 (`GRADE/469/piece-3/QUESTIONS-piece-3.md`); the user decided it on
2026-12-15 at about 01:55, in the dialog of the lead, before round 1 of the piece: its first option, the
text as it was written (M-35 holds).
Two points came with piece 4 (13 and 14); both need a change in the rows that the pieces before share. The
user decided them on 2026-12-15 at about 10:15, in the dialog of the tab, before round 1: each its first option,
the text as it was written (M-47 holds).

1. **The line of an entry (the signature).** (A, written) By hand, read from the code: no function
   value of the editor API carries a docstring or its parameters, and of the standalone only 23 of
   164 do. (B) A script writes the first line of each entry from the docstring and the parameters of
   the function value, for the names that have them; for the others there is nothing to read.
   DECIDED 2026-12-14: the user chose "By hand from code".

2. **The names of the completion in the standalone.** Four names of list B are the bulk primitives of
   the completion of the minibuffer (`marginalia-annotate-builtin-candidates`,
   `minibuffer-exact-index-bulk`, `orderless-filter-candidates`, `vertico-rows-bulk`); the issue says
   six. (A, written) An entry each, in a section of their own, which says they are built for the
   editor and that the standalone binds them because they are in its library. (B) No entry: they are
   named here as internal, with the reason. Whether the standalone should bind them is a question
   outside this issue.
   DECIDED 2026-12-14: the user chose "Keep four entries".

3. **The order of the entries.** (A, written) By family, in the chapters that exist today; the new
   families get a section. (B) Alphabetical, with an index.
   DECIDED 2026-12-14: the user chose "By family".

4. **A third list the issue does not name: the special forms.** The table of the interpreter
   (`src/tlisp/evaluator/special-form-dispatch.ts`) holds 33 special forms; 12 have no entry in the
   reference: `and`, `or`, `when`, `unless`, `while`, `let*`, `dolist`, `condition-case`,
   `unwind-protect`, `return-from`, `async-let`, `assert-type`. They are functions of neither list,
   so the measure of the lead does not see them. They are called 1,798 times in the core (`and` 609,
   `or` 398, `let*` 272, `condition-case` 183, `while` 162, `dolist` 103). (A, as the issue is
   written) They are not of #469: a question to the user, and a new issue if the answer is yes.
   (B) A piece of #469, after list A.
   DECIDED 2026-12-14: the user chose "Own issue #473".

5. **The three old entries of Comparison.** `=`, `<` and `>` write `#t` and `#f` in their examples,
   and the chapter Data Types names `#t` and `#f` as the two booleans; the printer of T-Lisp writes
   `t` and `nil`. `=` is called "numeric equality" and accepts any two values of one type. These
   sentences are older than this issue. (A, as the order says: touch only what the issue asks) They
   are left as they are. (B) The three entries and the sentence of Data Types are corrected in the
   last piece of #469, under a row. (C) A new issue.
   DECIDED 2026-12-14: the user chose "Correct in last piece".

6. **The seven entries of the Testing chapter.** `deftest`, `test-run`, `test-run-all`,
   `assert-true`, `assert-false`, `assert-equal`, `assert-not-equal` name nothing that exists until
   the modules of trt are loaded. The last piece writes the row "an entry names nothing that
   exists"; it needs the list of what exists. (A) A name exists when the editor API, the standalone,
   the table of the special forms or the global environment of the editor with its core loaded has
   it; the seven are named in this spec as the names of a module. (B) The seven entries are removed.
   DECIDED 2026-12-14: the user chose "Exist when loaded".

7. **The examples of the names that leave the editor.** Eleven names of piece 2 run a program, reach
    the network or change what is on the disk: `make-process`, `process-write`,
    `process-close-stdin`, `signal`, `shell-exec`, `shell-exec-argv`, `http-request`, `http-cancel`,
    `append-file`, `file-rename` and `file-rmdir`. (A, written) Each has an example a reader can type
    that needs nothing but an empty folder and programs every POSIX system has (`echo`, `printf`,
    `cat`, `sh`, `sleep`, `ln`, `mkdir`); the row runs the eight names of Files in a private empty
    folder. (B) No example for those names: the prose alone, with what was measured under
    `GRADE/469/`.
   DECIDED 2026-12-14: the user chose "Keep typed examples".

8. **The port of a request in an example.** `http-request` and `http-cancel`. (A, written) Their
    examples hold the text `127.0.0.1:PORT`, which the reader replaces by the port of a server of
    their own; the row starts one on this machine. (B) No example of a request that is answered: only
    the request that fails and the errors of the call.
   DECIDED 2026-12-14: the user chose "Keep PORT placeholder".

9. **A line that reads what an earlier line changed.** The rule of piece 1 is that every checked line
    calls the name of its entry. (A, written) For piece 2 a checked line may read a variable, the
    ranges of the folds or the text of a buffer, when it comes after a checked line of its block that
    calls the name: piece 1 keeps its rule. (B) No such line in any piece: an effect is said in prose
    alone.
   DECIDED 2026-12-14: the user chose "Allow after a call".

10. **An error whose text is the engine's or the system's.** (A, written) The entry spells the text
    measured on this head (`Invalid regex: Invalid regular expression: missing )`,
    `Executable not found in $PATH: "exit"`, `ENOENT: no such file or directory, rename 'a' -> 'b'`)
    and says whose text it is. (B) The entry names it as MESSAGE only and never spells it.
   DECIDED 2026-12-14: the user chose "Spell it, say whose".

11. **How the examples bind a callback.** Four rows of earlier pieces count the lines of the manual
    that hold the word that defines a function the common way (nine). (A, written) The examples of
    `make-process`, `http-request` and `http-cancel` bind their callbacks with a lambda that `defvar`
    holds. (B) Those four rows are rewritten under a new issue, and the examples bind a callback the
    common way.
   DECIDED 2026-12-14: the user chose "Keep defvar lambda".

12. **A request of confirmation in an example** (piece 3). `confirmation-resolve`, `confirmation-cancel`,
    `confirmation-pending`, `confirmation-handler-register` and `confirmation-token-revoke` act on a request
    that waits or on a token, and neither can be made from T-Lisp in an editor where no turn of fikra runs:
    `confirmation-token-mint` gives `nil` there, and a request comes over the socket of the daemon. (A,
    written) A comment of the examples stands for what the reader has (`;; a request of the source "my-source"
    waits, scope "main/1", kind "write-file", detail "write to x.txt":`), and the row makes it, at its line, by
    the service itself; the entry says that the comment stands for a request the reader has. (B) No typed
    example for what needs a request or a token: the prose alone, with what was measured under
    `GRADE/469/piece-3/`. (C) The service makes a token for a scope that is not live when a variable of the
    test says so: a change of the code, outside this issue.
    DECIDED 2026-12-15: the user chose "A: comment stands".

13. **A major mode in an example** (piece 4). `comment-toggle-line` takes no argument and needs a major mode with a comment
    syntax; a fresh editor is in `fundamental`, and the bare call alone there is the error `No comment syntax for major mode
    'fundamental'`, where the row of the line needs a bare call that succeeds. The same stands for the examples of
    `comment-region-lines` and `uncomment-region-lines`. (A, written) A comment of the examples,
    `;; the major mode of the editor is lisp:`, stands for the mode the reader's editor is in, as the comment of a request
    stands for a request (point 12); the row sets that mode at its line and in each fresh editor it makes for the name (one
    list of a piece in the test, `withTheMode`). (B) No typed example for `comment-toggle-line`: the prose alone; the other
    two keep examples whose one form sets the mode in a binding. No change in the rows under B.
    DECIDED 2026-12-15 (about 10:15, in the dialog `/ask-user-question` of the tab, before round 1): the user chose "A: comment
    stands".

14. **Examples that write under the HOME** (piece 4). A fresh editor reads the snippets from
    `~/.config/tmax/snippets/<mode>/`, and the core ships none; the examples of `snippet-list`, `snippet-load-dir`,
    `snippet-lookup` and `snippet-reload` make their snippets there by forms of the example (`file-mkdir`,
    `write-file-content`). The wrapper of the unit suite makes no private HOME: committed as they stand, the rows write into
    the snippets folder of whoever runs the test. (A, written) The examples keep their forms; the row gives each editor it
    makes for one of the four names a private HOME, an empty folder (one list of a piece in the test, `inAPrivateHome`), and
    refuses to run an entry whose forms name a file under the HOME when the piece does not declare the name. (B) No typed
    example that writes: for the four names, examples that read only (in an editor that has no snippet), and the prose says
    what the names give once files exist. No change in the rows under B.
    DECIDED 2026-12-15 (about 10:15, the same dialog): the user chose "A: private HOME in the row".


15. **Six entries of the chapter Testing Framework name nothing that exists** (piece 5). Point 6 says that `deftest`, `test-run`, `test-run-all`,
   `assert-true`, `assert-false`, `assert-equal` and `assert-not-equal` "name nothing that exists until the modules of trt are loaded", and the user
   chose "Exist when loaded" on that. Measured on `9a2ec15e` (`GRADE/469/piece-5/probe-closing-1.log`, `probe-closing-2.log`): only `deftest` is
   defined, and it is a macro (`src/tlisp/core/trt/trt.tlisp:83`), which the daemon loads at its start. The other six are defined NOWHERE, loaded or
   not: not under `src`, `bin`, `scripts` or `examples`. The real names are `trt-run`, `trt-run-all`, `trt-results`, and `should-equal` and its kind,
   which the module `editor/trt/assertions` exports. (A, written) The row pins the six by name (`NAMES_NOTHING_DEFINES`): they alone may stand, the
   chapter is left as it is, and its correction is a new issue (the names of the modules of the core are the row 5, #472). (B) Piece 5 rewrites the
   chapter to the names of trt. (C) The six entries are removed in piece 5.
   DECIDED 2026-12-16 (about 02:48, in the dialog `/ask-user-question` of the lead; the label the user chose, quoted): "Leave for later
   (Recommended)" = option A.  Piece 5 keeps the six entries as they are, with their names pinned by the test; the chapter is rewritten in its
   own piece of work, issue #501.  The introduction of the chapter says now which of its entries nothing defines.

16. **A terminal that cannot be ended** (piece 5). The examples of the six names of the shells each start a terminal with `(shell)`. `shell-kill`
   sends `SIGTERM`, and an interactive `zsh` (the `$SHELL` of this machine) ignores it: `shell-alive-p` gives `nil` while the `zsh` lives, and it ends
   when the process of the editor ends (`src/core/pty.ts:102-108`; `GRADE/469/piece-5/probe-shells-2.log`, `-3.log`). So what the last line of those
   examples starts has not ended when the entry is done, and one pass of the rows leaves about six idle shells until the test process ends. (A,
   written) Each entry ends its terminal with `shell-kill`, whose call succeeds, and the entry of `shell-kill` and that of `shell` say that on this
   head the `zsh` is not ended. (B) No typed example that starts a terminal for the six names: the refusals and the names that answer without a
   terminal alone, and the prose says the rest. Under B the row of the line needs an exemption for `shell`.
   DECIDED 2026-12-16 (about 02:48, the same dialog; the label the user chose, quoted): "Keep and say so (Recommended)" = option A.  The
   examples stay and the entries say that the shell is not ended on this head; the defect is issue #498 (the dispose of an editor leaves
   terminals running too), named in the entries of `shell` and `shell-kill`.

17. **A name whose value is not fixed and whose line has words** (piece 5: `shell`). `shell` gives the name of the terminal it starts, `term-` and
   eight letters or digits, never the same; its line is `shell &optional cwd`. The row of the line asks for a checked line that IS the one form
   with a fixed answer, and for the bare call alone with a fixed answer: neither can exist. No name of the pieces before was of this kind (the
   names whose value was not fixed had no words). (A, written) The one form and each boundary are looked for INSIDE the checked lines, which hold
   the call and give a fixed answer (`(shell-kill (shell))`, `(shell-kill (let ((cwd ".")) (shell cwd)))`); each of those lines runs whole, alone,
   and gives what it says; for such a name the row makes no call apart and none with one argument more. This is a change in the two generic rows.
   (B) `shell` is declared in a list of names the row of the line does not read at all; the grader reads its line and its form.
   NOT PUT TO THE USER (word 19 of MANUALS-ORDER.md): it stands as its first option, and it is not a decision.
   DECIDED 2026-12-17 (about 02:35, in a dialog `/ask-user-question` of the lead; the label the user chose, quoted): "Keep as built" = option A, the text and the rows as they stand. (Word 24 of MANUALS-ORDER.md.)

18. **A private HOME for the names of the cache, and what the fence does not see** (piece 5). `cache-save` writes
   `~/.config/tmax/backlink-cache.json` and replaces the file that is there; `cache-load` reads it. A line without words must have a successful
   bare call, so `cache-save` cannot be shown without writing. The wrapper of the unit suite makes no private HOME: committed without a setup, the
   row would empty the cache of whoever runs the test. (A, written) As point 14, which stands on the branch of piece 4 (`docs-469-p4`) with its DECIDED line: the two names are declared in the list of their piece
   (`inAPrivateHome`), with the lines piece 4 wrote. The fence of point 14 refuses an entry whose FORMS name a file under the HOME; `cache-save`
   names none, so the fence does not see it: only its declaration in the list protects against it. (B) The whole file of the test runs under a
   private HOME (one door for every piece), and the list of a piece is not needed.
   DECIDED 2026-12-16 (brought by the lead at 02:46; the label the user chose, quoted): "Whole file private (Recommended)" = option B.  The
   per-name list and its fence were taken out; the file runs under a private HOME whole.

19. **A flash that outlives the editor of the row** (piece 5: `flash-region`). The row requires a successful checked line with its four required
   words, and that line draws the flash of 300 ms; the editor of the row is disposed before it ends (no error follows: `probe-flash-2.log`). (A,
   written) That line stands last in the block, with flashes of 60 ms before it. (B) Declare the default flash in the rows, which changes the two
   generic rows.
   NOT PUT TO THE USER (word 19 of MANUALS-ORDER.md): it stands as its first option, and it is not a decision.
   DECIDED 2026-12-17 (about 02:35, in a dialog `/ask-user-question` of the lead; the label the user chose, quoted): "Keep as built" = option A, the text and the rows as they stand. (Word 24 of MANUALS-ORDER.md.)

## Out of this issue

Found while the text of piece 2 was measured; the entries say what the code does on this head, and
these are for the lead:

- `http-request` gives its completion to a function of a fixed name, `fikra-http-complete`, which is
  a function of a module of the core: an editor that has not loaded it puts `Undefined symbol` in
  `*Messages*` for each request that ends, and a config cannot choose its completion.
- `match-beginning` and `match-end` give a position that is too small for a group when the pattern has
  text between two groups: `(aa)xa(a)` on `aaxaa` gives 3 and 4 for a group that runs from 4 to 5.
- The timer of `editor-transient-timer-start`: in a fresh editor its first tick reaches
  `editor-time-now` once and the ticks after do not reach it (`GRADE/469/probe-piece-2e.log`).  Why
  was not read: the tick runs under `condition-case`, which says nothing.
- `shell-exec` does not read a second argument, where `shell-command` and `shell-exec-argv` take the
  folder of the program.
- `file-glob` gives the empty list for a pattern its glob cannot read (`[`), where its code prepares
  the error `file-glob failed: MESSAGE`.
- No name of the folds checks the type of its argument: `(fold-close "a" "b")` adds a range of two
  not-a-numbers to the folds of the editor.
- `set-message-log-level`, `set-message-log-max` and `clear-messages` act on every category of the
  log of the editor, under names that speak of messages.
- `file-rename` replaces a file that is already at the new name, and nothing asks: the primitive,
  where the command `rename-file` of the core refuses a destination that is taken (#387, ADR-0332).
- The 1,316 names the modules of the core export: #472, a decision of the user.
- The manual of the editor (`tmax.texinfo`): #470 and #471.

Found while the text of piece 3 was measured (`GRADE/469/piece-3/`; the entries say what the code does on this
head):

- `buffer-append-to` gives the text and does not change the buffer named: the text goes into a new buffer that
  nobody keeps (`src/editor/api/buffer-ops.ts:469-475`; no test covers the name, and nothing in `src` calls it).
- `buffer-kill` removes a buffer with changes that were not saved, and a read-only buffer, without a question;
  the command `kill-buffer` of the core opens a prompt to save first when the buffer is modified
  (`src/tlisp/core/commands/buffers.tlisp`).
- `(buffer-create NAME)` under the name of the buffer shown leaves `(buffer-current)` at `nil`.
- An edit begun by `undo-begin`, or a visit of the insert mode, that ends in another buffer than it began is never
  recorded, and its text cannot be undone. `undo-history-push` asks for a TextBuffer that nothing in T-Lisp can
  make.
- `major-mode-magic` reads `mode regexp` and `magic-mode-add` reads `regexp mode`; neither checks that the mode
  is registered or that the regular expression is valid.
- The name of a handler of a confirmation is written into the form the service evaluates as it was given
  (`src/editor/api/confirmation-ops.ts:43`): a name with a space or a parenthesis is code. A scope whose token
  was removed never gets one again in the process. `sweepAll` of the service is called by no code of `src` or
  `bin`. `test/unit/confirmation-mediate.test.ts` mints through the name for a scope that is not live (three of
  the rows that fail on `main`).
- `tmax-mcp-bridge-path` writes into the HOME of the user, and reports a failure of the disk as a `FormatError`.
- The table of `src/editor/api/documentation.ts` disagrees with the code on `buffer-kill` and `buffer-bury`
  (`&optional buffer-name`; the code reads exactly one argument). Five old entries of the reference are
  contradicted by the code and were not touched, being older than this issue: `buffer-line` ("If omitted, returns
  current line": the code gives line 0); `minor-mode-set-keymap` (a keymap value: the code reads the string name
  of a keymap); `major-mode-auto-detect` (six signals are read, not the rules of the file name alone);
  `minor-mode-lighter` (the empty string for a mode that is not registered).
- Found by the grader of round 3, outside the piece: a comment of `src/editor/editor.ts` (4080-4083) says that a
  kill uses the most recent special buffer when only those remain; `pickKillSurvivor` returns, or makes, `*scratch*`.
- After `buffer-create` under the name of the buffer shown the names that read the buffer shown (`buffer-get-line`,
  `buffer-append`, `buffer-fixed-lines`, `buffer-set-fixed-lines`) still act on the buffer that was shown, which is
  no longer in the table of the editor; `buffer-kill`, `buffer-bury` and `buffer-rename` give an error there
  (`GRADE/469/piece-3/probe-round-p3-3.log`, section 3).

Found while the text of piece 5 was measured (`GRADE/469/piece-5/`; the entries say what the code does on this head).  The lead filed four issues by the word of the user (word 19 of `MANUALS-ORDER.md`): #498, #499, #500 and #501 (the chapter Testing Framework: point 15 of Open):

- #500: `run-node` and `run-python` of the core cannot work: they call `comint-run` with three arguments (`src/tlisp/core/commands/comint.tlisp:12`,
  `:19`), and the name reads exactly two.
- #498: `shell-kill` ends the terminal and not its program: it sends `SIGTERM`, which an interactive `zsh` ignores (`src/core/pty.ts:102-108`).
  `dispose()` of an editor leaves its terminals running; `TerminalManager.destroyAll` (`src/core/terminal-manager.ts:172`) is called by
  nothing under `src`.
- `project-files-walk` and `project-search` refuse a second and a third argument, and the core passes them an ignores list
  (`src/tlisp/core/commands/project.tlisp:41`, `:68`): `project-find-file` and `project-search-cmd` fail at that call.
- #499: `read-string` asks nothing: it writes the prompt to the status line and gives the empty string. Six commands of the core call it (the search
  of a project, the links and the names of markdown) and get the empty string.
- The four names of the cache have no caller under `src`. `buffer-sexp-before-point` and `last-command` accept any number of arguments;
  `cache-get` and `cache-set` accept one more.
- The transposition across two lines never happens on this head (`src/editor/api/case-ops.ts:101-127`, `:141-143`), where the comment of the
  code and the docstring of the command say it does. A word is ASCII alone for the four names of the case.
- `comint-run` passes an element of `args` that is not a string as the empty string (`src/editor/api/comint-ops.ts:192`). `comint-ops.ts:193-194`
  reads a name of a buffer and a folder that are never reached.
- `buffer-set-languages` says "the first line is after the last" for a first line that is not a whole number
  (`src/editor/api/face-ops.ts:153-155`). `buffer-set-face` adds a range to a buffer marked read-only without a refusal (`:86-108`).
- Sixteen old entries name things that an editor binds and that neither list A nor list B has: the nine of the windows (`split-window`,
  `window-next`, `window-prev`, `window-close`, `window-list`, `window-current`, `window-count`, `window-resize-height`,
  `window-resize-width`), the four of the count (`count-get`, `count-set`, `count-reset`, `count-active`), `keymap-set`, `keymap-keys` and
  `keymap-active`. `count-get` is bound by `defineRaw` (`src/editor/editor.ts:1483`), apart from the editor API that `createEditorAPI` gives.
- Old entries the code contradicts, older than this issue and not touched: `buffer-replace-range start end text` (the code reads five
  arguments). Eight old entries say in their prose that a name returns `#t`, a word the reader does not read; the decision on point 5 names the
  three entries of Comparison and the sentence of Data Types alone.
- `project-detect-root` never looks at the root folder itself: its loop stops when the folder is the root (`src/editor/api/project-ops.ts:49-53`),
  so a marker in `/` is not seen. The walk of a project keeps what is a folder or a file (`:78-79`, `:109-110`): a link that is neither
  is skipped.
Found while the text of piece 4 was measured (`GRADE/469/piece-4/`; the entries say what the code does on this head):

- `comment-region-active-p` never gives `t`: it reads `access.getModel().session.visual.selection`
  (`src/editor/api/comment-ops.ts:145-147`), a field nothing writes; the visual mode keeps its selection elsewhere. So
  `comment-dwim` in the visual mode always takes the line of the cursor and never the region (`src/tlisp/core/commands/comment.tlisp:105`).
- `findTagBounds` (`src/editor/api/text-objects.ts:1044-1052`): the regular expression of the opening tag is not anchored, so
  on a closing tag followed by another opening tag the region runs from that `<` to the closing tag of the other element
  (`<p>a</p> <b>c</b>` at column 4). On a self-closing tag a change enters the insert mode although nothing was removed
  (`text-objects-ops.ts:739-756`).
- The core no longer dispatches `d`/`c` on a text object through the 19 names: `operators.tlisp` takes the region from
  `text-object-region`; `repeat.tlisp` alone calls the 19.
- No key is bound to `snippet-prev-field`, `snippet-exit` or `snippet-expand` in the bindings of the core; Tab alone reaches
  `snippet-next-field` and `snippet-try-expand` (`src/editor/handlers/insert-handler.ts:138-147`).
- `word-previous` from inside a word goes to the start of the word before, not to the one it is in (`foo.bar baz` at column 5
  gives column 0). A column of a default text of a snippet counts code points and one of the rest of the body counts code units
  (`snippet-ops.ts:244-248` against `:268`).
- `dired.tlisp:133-137`: its comment says rows whose name holds a newline are dropped at `dired-insert-lines`; the encoder
  escapes the newline now and nothing is dropped. `dired-format-listing` gives the name `???` for a list entry: `plistGet`
  reads symbol keys only (`dired-ops.ts:41`).
- No test drives `dired-decode-name`, `dired-encode-name`, `occur-buffer-name`, `occur-set-source`, `occur-source-get`, the
  four names of the comments or the three of the ghost text through the interpreter.
- Old entries the code contradicts, older than this issue and not touched: `dired-format-listing entries` (the code reads
  `path entries`, `dired-ops.ts:285`); `dired-insert-listing path` (`path entries`, `:328`); `dired-toggle-mark` (one
  string, the mark, `:458`); `delete-inner-word` ("inside surrounding delimiters": the word at the cursor, with a count);
  `delete-around-word` ("and surrounding delimiters": the word and the blanks after it); `change-inner-brace` and
  `delete-inner-brace` write the key `ci}` and `di}`; the keys are `ci{` and `di{`; `word-next`, `word-previous` and
  `word-end` name no argument where the code reads an optional count.
