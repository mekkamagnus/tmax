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

- **The questions (2026-12-13, about 02:15):** the six points under Open were put to the user before
  round 1 (`GRADE/469/QUESTIONS.md`). Twelve hours passed with no answer: no answer is no decision,
  each point stays as its first option and under Open. The lead said (14:25) that it files an issue
  for the twelve special forms of Open 4 as a row of the queue, after #469; nothing changes here.
- **Round 1 (2026-12-13, 14:27 to 14:29): 6 of 10 by codex** (its CLI 0.177.4 answered its probe).
  M-1 and M-11 met; M-8, M-9 and M-10 deferred to the chain of the end; M-2 to M-7 not met.
  Seventeen findings (eight HIGH, nine MEDIUM), `GRADE/469/round-1/grade.md`; the coach of the
  round, read whole against the code before any fix: `GRADE/469/round-1/COACH.md`. The classes:
  - **A sentence of an entry wider than the code** (findings 2, 3, 8, 9, 10, 13, 14): `char-toggle-case`
    reads one UTF-16 code unit, not a character; `trace` writes no entry at the leaving of a call that
    ends by an error; `hex-decode` consumes a byte-order mark and replaces bytes that are not UTF-8;
    `equal` compares texts, so two functions can be equal; `string-printable-p` lets the C1 controls
    through; `tlisp-backtrace` can write `<unknown>` and `(no source)`; the `%s` of `error` takes a
    value of any type. Each sentence now says what the code does.
  - **An error an entry is silent about, or names for one instance only** (findings 1, 11, 12): the
    count of arguments (`make-promise`, `format--decimal`, `format--aesthetic`, `char-code`,
    `promise-resolved-p`, `string-repeat`, the two promises and the four names of the completion), the
    first error of the predicate of `stable-sort`, the error of the callback of `promise-then`. Each
    is named by its message.
  - **A row that a wrong manual satisfied** (findings 4, 5, 6, 7, 16, 17): the error branch of an
    example accepted a value that printed like the message; the line of an entry was read for two
    names only; a checked example had to contain the name, not to call it; the entry of `apropos` was
    not read for what it said of the editor, and "the same implementation" was the text of the
    function; an indented checked line was read as a setup line; a name dropped from the list of the
    piece was no longer checked. The rows were written again (M-2, M-5, M-6 above).
  - **The prose that no example measures** (finding 15): the two claims the grader named are examples
    now (`(concat '(1 2))`, `(string-char-at "abc" 1.5)`); who reads the rest is written under M-7.
- **Round 2 (2026-12-13, 15:07 to 15:11): 7 of 10 by codex.** M-1 and M-11 met; M-8, M-9 and M-10
  deferred to the chain of the end; M-2 to M-7 not met. Of the seventeen findings of round 1 the
  grader closes twelve and names the member left in five. Fourteen findings (six HIGH, seven MEDIUM,
  one LOW), `GRADE/469/round-2/grade.md`; the coach, read whole against the code before any fix:
  `GRADE/469/round-2/COACH.md`. The classes:
  - **An argument that the library resolves before it checks its type** (findings 1, 2, 4 of M-4): a
    thunk, a callback or a predicate can be a function or the name of one; a name bound to no function
    gives `Undefined function: NAME`. The entries of `make-promise`, `promise-then` and `stable-sort`
    say so, with their examples.
  - **A record drawn full in one example and described as if every record were so** (finding 5, with
    6, 7, 8): the text of a diagnostic and its pairs hold three fields always and the others when the
    diagnostic holds them; the four names of the completion read a missing field as the empty string,
    fall back to a literal text on a regular expression that is not valid, and annotate from the
    `metadata` of the candidate (the three annotators are described, with a deterministic example).
  - **A promise that is rejected** (finding 9): `promise-value` gives its error; `promise-then` gives
    a promise rejected with it and does not call the callback.
  - **Rows that a wrong manual still satisfied** (findings 3, 4, 10, 11, 12, 13, 14): the extra
    argument of the probe of arity was a symbol not bound, so the probe could fail before the
    function was called; a line could become `...`; the row read two words of an entry and let any
    other sentence about the editor stand; only the last example of an entry was compared in the
    editor; the expectation of an example was read twice; one checked line that called the name was
    enough for an entry; the count of the piece could be kept with another name in the place of one.
    The rows were written again (M-2, M-5, M-6 below): the probe uses a literal and requires that the
    function be reached; the two rest headings are named; the sentence of `apropos` on the editor is
    pinned and no other entry speaks of the editor; every line of the examples is compared in the
    editor; a line is read once at each layer; every checked line that gives a value calls the name;
    the digest of the names of the piece is pinned.
- **Round 3 (2026-12-13, 15:47 to 15:50): 8 of 10 by glm-5.4[1m]** (the probe of codex answered
  with its limit: "try again at 6:08 PM"). Every criterion met: M-1 to M-7 and M-11; M-8, M-9 and
  M-10 deferred to the chain of the end. The fourteen findings of round 2 are closed. Five findings
  (one MEDIUM, four LOW), `GRADE/469/round-3/grade.md`; the coach: `GRADE/469/round-3/COACH.md`.
  - **A line that holds an expectation and is read as a line without one** (finding 1): a comment
    between the form and `; =>`, or `; =>` with no space after it. The reader now takes nothing else
    after a form: a line is a form alone, or a form, `; => ` and its expectation; anything else is
    malformed.
  - **An error named in prose without its message** (finding 2): `keymap-mutable-set!` names its two
    errors by their message in its prose.
  - **A promise waited for, told by one of its two ends** (finding 3): `make-promise` says that an
    error of a promise the thunk returns is the error of the call, with two examples.
  - **A row that asks less of a line that asks for an error** (finding 4): every checked line must
    call the name of the entry, for a function of TypeScript and for one written in T-Lisp alike.
  - **A header and a title wider than the row** (finding 5): the header of the test and the title of
    row 3 say what the rows assert. And one sentence the grader met in its attack: `apropos` sorts
    by code unit, not alphabetically.
- **Round 4 (2026-12-13, 16:05 to 16:11): 8 of 10 by glm-5.4[1m]** (codex at its limit again). The
  five findings of round 3 are closed. M-3 not met for one sentence; the other criteria met or
  deferred. Five findings (one MEDIUM, four LOW), `GRADE/469/round-4/grade.md`; the coach:
  `GRADE/469/round-4/COACH.md`. The classes:
  - **A state of a value named by a word that two branches of the code set** (finding 1):
    `promise-resolved-p` gives `t` for a promise that has settled, resolved or rejected (the flag is
    set at the rejection as at the resolution: `GRADE/469/probe-round-4.log`, read from TypeScript,
    since no form of T-Lisp hands it a promise).
  - **What may come back from a function the name calls, and where else a promise is awaited**
    (findings 2 and 3): a promise that the callback of `promise-then` returns is waited for; a
    promise given to `list`, to `cons` or to a hashmap is awaited as any argument is.
  - **A number described by named cases** (finding 4): the levels of `command`, every number.
  - **The limit of a number on the side the engine guards** (finding 5): `string-repeat` with a
    count too large gives an error whose message is the engine's (`Out of memory` on this head,
    measured).
- **Round 5 (2026-12-13, 16:31 to 16:35): 9 of 10 by glm-5.4[1m]** (codex at its limit again).
  Every criterion met: M-1 to M-7 and M-11; M-8, M-9 and M-10 deferred to the chain of the end. The
  five findings of round 4 are closed. One LOW finding, `GRADE/469/round-5/grade.md`: a
  `metadata` that is there and is not a hashmap gives an error of the engine that the entry of
  `marginalia-annotate-builtin-candidates` did not name. The loop stops at the first 9; the finding
  was closed after it and is recorded here: the entry names the error and shows it
  (`GRADE/469/probe-round-5.log`: the same message in the standalone and in the editor). The grader
  named also `truncate-display` (an entry outside this piece) as a member of "a number described by
  named cases", for the list of the next piece.

**The chain of the end (2026-12-13).** Twice, because `main` moved while the piece was graded:
- On `3494041f` (on `main` `b24657ee`), 16:38 to 16:55, behind the gate: the full unit suite once
  (8171 pass, 1 todo, 17 fail; 8189 tests in 433 files; 687 s) and the sweep once (61 passed, 2
  failed). The criteria of the evidence were read once by glm-5.4[1m] (`GRADE/469/end/piece-1.md`,
  of the tab): PASS.
- `main` had moved (#406 landed): the piece was rebased on `5045f684` without conflict. On
  `ca84ee5c`, 17:07 to 17:30, behind the gate: the mutations (32 of 32 killed), the tests that read a
  manual (14 files, 14 pass), the four typechecks (0 errors), the full unit suite once more (8188
  pass, 1 todo, 16 fail; 8205 tests in 434 files; 679 s) and the sweep once more (62 passed, 2
  failed). The criteria of the evidence were read once more by glm-5.4[1m]
  (`GRADE/469/end/piece-1-ca84ee5c.md`): PASS.
- The 16 failures of the unit suite on `ca84ee5c` are, by name, failures of `main` `b24657ee` (the
  record of the landing of #393 names eighteen: the sixteen known, a row of #374 that takes the date
  in UTC, and a row of #290 that passes alone); the rows of #374 and #290 pass here. On `3494041f`
  one row more failed: "THE PROOF (M10)" of #426, a real terminal of 80 by 24, which waited 70 s for
  a frame; its file passes alone (2 of 2, 7.7 s) and after the test of the piece in one process
  (8 of 8), and it passes in the run on `ca84ee5c`.
- The 2 failures of the sweep are eval-27 and eval-47, the two known on `main`.
- Two files that name `tlisp.info` are not among the tests run file by file: `info-round2` and
  `info-keyboard` (they run in the full suite and are not among its failures), and
  `test/integration/binary-info-332.test.ts`, which asks only that the file exists in a built binary
  and was not run.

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

- **Round 1 (2026-12-14, 03:50 to 03:55): 6 of 10 by codex.**  M-12, M-13, M-18 and M-23 met; M-20, M-21
  and M-22 deferred to the chain of the end; M-14 to M-17 and M-19 not met.  Twenty findings (eleven
  HIGH, eight MEDIUM, one LOW), `GRADE/469/round-p2-1/grade.md`.  The coach of the round, by codex, read
  whole against the code before any fix: `GRADE/469/round-p2-1/COACH.md`.  The claims of the grader were
  measured in a fresh editor: `GRADE/469/probe-round-p2-1.log`.  The classes:
  - **An event described as the end of an operation whose parts end separately** (findings 1, 2, 7, 19):
    the sentinel of a process is called after the filters queued and a wait of at most 150 ms for the
    pipes, not after every filter; `signal` reaches the process group, not every process started; the
    text of `append-file` is not written as it is (a lone half of a surrogate pair becomes U+FFFD); a
    line of the log is an entry retained, which obeys the least level and the greatest size.
  - **Two readers described as one, or a value described before its conversion** (findings 4, 5, 6, 12,
    13, 14): the positional and the keyword form of `log-program-run`; the options of `log-query`; the
    boolean false and nil, which print alike; the text of `log-message`, always a string; the pairs of
    an object; what is stringified without a check.
  - **A failure of the operation after its checks is not named** (finding 8): five names; and three
    sentences to narrow (`signal failed`, the message of `file-rename failed`, `Invalid regex`).
  - **A derived position given for the true one** (finding 3): the position of a group in
    `match-beginning` and `match-end`.
  - **Arguments after the last one named** (finding 15): said in some entries, not in others.
  - **A row that a wrong manual satisfies** (findings 9, 10, 11, 16, 17, 18): a required word becomes
    optional; a keyword is invented; a setup supplies the call; a checked line that is no observation
    passes; a wait that ran out is counted as met; an error is accepted for a symbol alone.
  - **The folds** (finding 20): whitespace after the hashes; `fold-close-all` replaces every fold.
- **The fix of round 1 (2026-12-14): the whole class, in one change.**
  - **The text of the entries.**
    - One account of the lifetime of a process, in the chapter and in the three entries that act on a
      number: the sentinel is called after the filters queued before it, once the editor has waited at
      most 150 ms for the pipes; a filter can still be called after the sentinel; the number is kept
      through the call of the sentinel.  `signal` reaches the process group, then the process alone.
    - The position of a group in `match-beginning` and `match-end` is calculated, with the calculation
      once and its two counterexamples (`"()"` on `""`; `"((a))"` on `"a"`).
    - The positional form and the keyword form of `log-program-run` are read apart, and neither checks
      the level; `log-query` narrows in the order of its code, and a value is converted, not ignored;
      the Boolean false and nil are named apart; the text of `log-message` is always a string; the pairs
      of an object: a repeated key keeps its last value, and the keys that are array indexes come first.
    - What is converted without a check is said beside its argument (`make-process`, `http-request`,
      `http-cancel`, the folds, `:cwd`, `:env`); the text of a file and of a program at its boundaries
      (a lone surrogate half, a byte sequence that is not UTF-8).
    - The failures after the checks are named: `file-glob failed`, `shell-exec failed`, `process-write
      failed`, `process-close-stdin failed`, `json-encode failed`, `signal failed`; three sentences are
      narrowed (`file-rename`, `Invalid regex`, the name of `cat` ending).
    - The arguments after the last one named are said entry by entry, and the keywords read in pairs in
      the four entries that read them.  The log is told once in Messages; the folds say whitespace after
      the hashes, that `fold-close-all` replaces every fold, and the Boolean false of `fold-is-collapsed`.
  - **The examples.**  Each result the text names now and that can be measured is a checked line (the
    two counterexamples of a group; JSON `false` against `null` through `json-encode` and `echo`; the
    order of the keys of an object; a lone surrogate in `append-file`; the calls of `log-program-run`
    with one and three optional words; a symbol level; `:headers`; the conversions of `http-cancel` and
    of the folder of `shell-exec-argv`; a fold that is not a heading fold under `fold-close-all`).  The
    seven checked lines that were actions are lines of setup or of cleanup.  Two forms bind a rest word
    by name (`echo`, `log-message`).
  - **Row 8.**  The line is read strictly: each name once, a section a marker opens is not empty, a
    required keyword and its word agree, a rest word is last and has a name.  A required keyword is
    spelled `:word word` in the one form; a bare word stands for a bare required word alone.  The
    bindings of that form establish their values apart from the call, each a success and none a call of
    the name; the call is observed alone with those values.  A successful checked line is a call at
    each boundary of the optional words (`r`, `r+1`, ... `r+k`).  Each keyword the line names is in a
    checked call, and each keyword a checked call uses is named by the line or by the second form of
    the entry (`SECOND_FORM`).  Every probe runs in a fresh editor and, where the entry needs it, a
    fresh empty folder.
  - **Row 9.**  A checked line that does not call the name is an observation: it comes after a
    SUCCESSFUL checked line of its block that calls the name, is asked for a value, and reads a symbol
    that a line before it assigned, or a reader the entry names in a sentence that reads (or `length`
    of one).  A symbol alone asked for an error is refused by the reader of a line.  The three setups
    are read in the examples: the marker of the buffer is the FIRST comment, the empty folder is a
    comment, the placeholder of the port stands inside a call of `http-request`.  A wait is asked by
    the work a line starts, known by the number its successful start returns: the exit of a process is
    an entry the log keeps and its number gone from the table of the editor (after the sentinel); the
    end of a request is the call of its completion with its number.  A start that a later line of its
    block controls, by the same number written as a literal, waits at that line; any other waits at
    once.  A due wait that reaches its limit fails the row, and so does work outstanding at the end.
    A rejected start waits for nothing.  The stop of the timer must succeed.
  - **Measured for it, in a fresh editor:** `GRADE/469/probe-fix-p2-1.log` (the counterexamples, the
    log, the conversions, the folds, the exit of a process and its number), `probe-fix-p2-1b.log` (how
    a value reaches the call of a probe), `probe-fix-p2-1d.log` (bytes that are not UTF-8).
  - **The fence:** 17 mutations for the gaps the round showed, P23 to P39 of
    `GRADE/469/mutations-2.ts`, each killed (`mutations-p2-fix50.log`, `mutations-p2-fix51.log`,
    `mutations-p2-fix53.log`): a due wait taken as ended, a required word turned optional, an optional
    word invented, a keyword missing and a keyword invented, a rest word bound under another name, a
    call of the name in a binding, an unrelated observation, an observation asked for as an error, a
    symbol alone asked for an error, a last start that never ends, a due wait that reaches its limit,
    the marker of the buffer not first, a reader the entry does not name, a keyword of the second form
    unused, a boundary call taken out, the bare call of the clock never run.
- **Round 2 (2026-12-14, 06:59 to 07:03): 7 of 10 by codex, on `3d2195b2`.**  M-12, M-13, M-18 and M-23 met;
  M-20, M-21 and M-22 deferred to the chain of the end; M-14 to M-17 and M-19 not met.  Nineteen findings
  (seven HIGH, ten MEDIUM, two LOW), `GRADE/469/round-p2-2/grade.md`; of the twenty of round 1, ten CLOSED
  and ten PARTLY.  The coach of the round (codex) was read whole against the code
  (`GRADE/469/round-p2-2/COACH.md`, 773 lines); the claims of the grader were measured in a fresh editor
  (`GRADE/469/probe-round-p2-2.log`): they hold.  The class the fix of round 1 left open: evidence that is
  NECESSARY for a claim was taken as SUFFICIENT for it (a call exists; a count of arguments succeeds; a
  reader is named; an assignment is written; a completion was called with a number; a condition holds in
  the end).  The findings:
  - **Row 8** (1, 2, 8, 9): the bare call of a line is an error example, so all its arguments can be taken
    away; a fixed form can be turned into `...`; the optional words can be exchanged or renamed; a keyword
    without its value counts as a use.
  - **Row 9** (3, 4, 10, 11, 19): a reader named by an EARLIER entry of the node is inherited; a
    completion can be called in advance; the limit of a wait is looked at after the condition; a process
    and a request have two number spaces and a control is read by number alone; an expected error opens
    the permission of an observation, and an assignment is counted without having run; the placeholder of
    the port is not tied to the address the request is given.
  - **The text** (5, 6, 7, 12 to 18): `file-rmdir` and `file-symlink-p` give the Boolean false, not nil;
    the filter of `http-request` gets text decoded as UTF-8 and written in hexadecimal, not the bytes (and
    a last incomplete sequence is lost); `json-encode` loses the key `"__proto__"` (so do `:env` and
    `:headers`); a fractional greatest size of the log keeps more entries than its whole part; the buffers
    of the log are a last rendering and can show an entry that was dropped (`clear-messages` replaces
    `*Messages*` alone); the last output is on the entry of the exit alone, and not when it is whitespace;
    `make-string` and `make-vector` can fail after their checks; text between two groups does not always
    make a position too small; an empty name of a callback disables it; the error of the text of
    `log-program-run` is of the positional form alone.
- **The plan of the fix of round 2 (the coach, read against the code).**
  - Row 8: the bare call must SUCCEED; the one named form of a line with optional words binds ALL of them,
    in order, and the probe without its last required word drops the optional words too; a line that ends
    with `...` must take one literal more as one more value (its answer changes); a keyword counts only as
    a complete pair, at its offset; the header says what the row cannot see (the roles of words changed
    together in the line and the form).
  - Row 9: a reader is named by the entry itself or by the introduction of its chapter (no earlier entry);
    a path a reader reads is a path of an earlier line of the block; the permission of an observation is
    opened by a checked call that gives its VALUE, and a symbol read is one an executed line wrote after
    that; a request has ended when its completion was called after its start AND it is gone from the
    requests in flight; the exit of a process is read in the entry of the log by its structure, and its
    number is gone by the error that says so; a work is known by its KIND and its number, a control is of
    its kind (a cancellation that gives `t` alone controls a request), and a continuation planned must
    have run; a due wait has a deadline, looked at after the condition; the placeholder of the port is
    counted in the address a request is given, and the address that reaches the function holds none.
  - The text: nine sentences narrowed or completed, and one error added by name (`make-string`,
    `make-vector`), each with a checked line where one can be measured.
- **The fix of round 2 (2026-12-14): the plan above, carried out.**
  - **The text:** `file-rmdir` and `file-symlink-p` give the Boolean false, and `json-encode` of it is a
    checked line in each, and in `fold-is-collapsed` (measured: of every nil of the examples, these three
    alone are the Boolean, `probe-round-p2-2b.log`); the filters of `make-process` decode UTF-8 apart and
    flush at the end, the filter of `http-request` does not flush (measured: `61ff62` gives
    `61efbfbd62`, `61c3` gives `61`); the key `"__proto__"` in `json-encode`, `:env` and `:headers`; the
    log told once in Messages (a fractional limit kept as it is; a buffer is its last rendering;
    `clear-messages` replaces `*Messages*` alone) and ten sentences that leaned on the old account; the
    last output on the entry of the exit alone, and not when it is whitespace, nor when a filter took
    the text; the errors of the engine for a count `make-string` and `make-vector` cannot make; the
    position of a group (the search can find the same text before the group that captured it); an empty
    name of a callback disables it; `command` and `frameId` of `log-query` when present and not empty;
    the error of the text of `log-program-run` in its two forms; the one form of `log-program-run` with
    its six words.
  - **Row 8** and **row 9**, as the plan says.
  - **The fence:** 12 mutations for the classes of round 2, P40 to P51, each killed
    (`GRADE/469/mutations-p2-fix60.log`); the whole file 11 of 11 (`green-74.log`).
- **Round 3 (2026-12-14, 08:42 to 08:46): 8 of 10 by codex, on `044a16f2`.**  M-12, M-13, M-18 and M-23 met;
  M-20, M-21 and M-22 deferred to the chain of the end; M-14 to M-17 and M-19 not met.  Fourteen findings
  (four HIGH, eight MEDIUM, two LOW), `GRADE/469/round-p2-3/grade.md`; of the nineteen of round 2, fourteen
  CLOSED and five PARTLY (9, 11, 15, 16, 19); the ten of round 1 closed in round 2 are still closed.  The
  coach of the round (codex) was read whole against the code (`GRADE/469/round-p2-3/COACH.md`, 823 lines);
  the claims of the grader were measured in a fresh editor (`GRADE/469/probe-round-p2-3.log`,
  `probe-round-p2-3b.log`; and two sentences of the fix before its commit, `probe-round-p2-3c.log`,
  `probe-round-p2-3d.log`): they hold, and the coach found none wrong.  The class the fix of round 2 left
  open: the evidence belonged to the wrong EVENT, the wrong ARGUMENT or the wrong OBJECT (a keyword had a
  partner at the right offset, and the partner was another expression; an assignment ran, and it ran before
  the call; a call was counted, and the call reached the function without the context of the evaluation; a
  path was written in an earlier line, and no operation had made it).  And two sentences a fix ADDED were
  false.  The findings:
  - **The text** (1, 3, 9, 10, 11, 12, 14): the entry of the exit of `make-process` carries the output a
    filter took (added by the fix of round 2); `file-realpath` reads `..` first in an ordinary call alone;
    `http-cancel` gives `t` from inside the completion of a request whose status was given already; a write
    the log does not keep is followed by a rendering of its buffers that is empty; a number that is not
    finite gives `null`; a category that is a property of every object of JavaScript is no error; "the last
    two examples" named one.
  - **Row 8** (2, 5, 6): a required keyword became optional (`make-process &key command ...`); the named
    form handed another value than its namesake (`(log-query :category "shell")`); a keyword was credited
    to a call in a branch that is never taken.
  - **Row 9** (3, 4, 7, 8, 13): the observer of a name called the function without the context of the
    evaluation; an observation read a path that a failed call or a comment named; a write on the same line
    BEFORE the call that opens the permission counted; a text of an exit could be written by an example, and
    the question of the row (`process-close-stdin` of the number) gave nil and ENDED a process waiting for
    its input; the placeholder of the port was counted as at least one address.
- **The fix of round 3 (2026-12-14): by class.**
  - **The text:** the entry of the exit carries the output, whether a filter took it or not; `file-realpath`
    and `file-canonical-path` differ in an ordinary call alone, and are one under `async-let` (checked:
    `(async-let () (file-realpath "no-such/../x.txt"))` gives the empty string where the ordinary call gives
    the path, and through the link both names give `there/a.txt`); the number of a request is held through the call of its completion, and a cancellation made
    from there gives `t` (checked in a third block of `http-cancel`: the status 200 and `t`); a message or a
    program the log does not keep renders its buffers again, with nothing to show, and setting the greatest
    number does not (`log-message`: not retained, not "not written"); a number that is not finite gives
    `null` (checked: `"1e400"` read gives `Infinity`, and written gives `null`); the lookup of the five
    categories finds a property of every object as well (checked: `"__proto__"` gives `"[object Object]"`);
    the reference of `match-beginning` names its pattern.
  - **Row 8:** its title says what it establishes (its named form and the calls the row makes); a keyword of
    an `&key` section is bound in the named form as `:name name`, and its value there is the word it names;
    a line with `&key` succeeds with its required words ALONE, so a required keyword cannot become optional.
    The keywords are no longer read from the text of the checked lines.
  - **Row 9:** the observer hands on the context of the evaluation as it came; the keyword pairs that REACHED
    the function in the checked lines are compared with the line, in both directions; the order of a call,
    a write and a path made is one order of events, and a symbol counts when it was written AFTER the call
    that opened the permission; a path read is one a call that succeeded made with it for its argument
    (`PATHS_OF`); a process whose exit is in the log and whose number the question of the row still finds
    fails the work at once; each occurrence of the placeholder of the port is the address of a request, by
    the nearest binding of the enclosing `let`.  The header says what the row still leaves to the grader.
  - **The fence:** ten mutations for the classes of round 3, P52 to P61, each killed; the five mutations of
    keywords (P26, P27, P37, P44, P45) and P60 name the row that has the reason to fail now
    (`GRADE/469/mutations-p2-fix80.log`, `mutations-p2-fix81.log`); the whole file 11 of 11 (`green-83.log`);
    `tlisp.info` is the build of its source (`makeinfo-83.log`).
- **Round 4 (2026-12-14, 10:47 to 10:51): 8 of 10 by codex, on `2b26f1ae`.**  M-12, M-13, M-16, M-18 and M-23
  met; M-20 to M-22 deferred to the chain of the end; M-14, M-15, M-17 and M-19 not met.  Eleven findings (three
  HIGH, five MEDIUM, three LOW), `GRADE/469/round-p2-4/grade.md`; of the fourteen of round 3, ten CLOSED and four
  PARTLY (4, 10, 12, 13).  The coach of the round (codex) was read whole against the code
  (`GRADE/469/round-p2-4/COACH.md`, 647 lines); the claims of the grader were measured in a fresh editor
  (`GRADE/469/probe-round-p2-4.log`, `-4b.log`, `-4c.log`): they hold, and the coach found none wrong.  The
  class the fix of round 3 left open: the evidence was credited to a claim without establishing that it belonged
  to the particular form, operation, binding or result the claim named.  And TWO sentences that fix ADDED were
  wider than what had been measured (its findings 1 and 6; the coach: write each new sentence beside the code
  and the measurement, and find the words that widen it).  The findings:
  - **The text** (1, 6, 7, 8, 10): a message the log does not keep renders `*Messages*` alone, and a program
    `*Messages*` and the buffer of its category (the sentence of round 3 said "the buffers of the log"); the
    value of `observability-buffer "__proto__"` prints as `[object Object]` and is not that text (a sentence and
    a checked line of round 3); in `replace-regexp-in-string` a group that is not in the pattern leaves `$1` as
    written, and a group that took no part gives the empty text; the match kept by `string-match` stays after a
    call that is an error; "the two names disagree" had no condition.
  - **Row 8** (2, 11): `&key pid frame` could be appended to the positional line of `log-program-run`; the header
    promised all the keywords of the named form.
  - **Row 9** (3, 4, 5, 9): an operation that fails with the Boolean false was recorded as a path made; the pairs
    of keywords were read from the first keyword on; a nearer binding that held no placeholder did not hide the
    outer one; a placeholder in the prose of an HTTP entry passed.
- **The fix of round 4 (2026-12-14): by class.**
  - **The text:** which buffers a message and a program render again, said once in Messages; the value of
    `observability-buffer "__proto__"`, and a checked line by `string=` (nil); the two results of a numbered
    reference of the replacement, with two checked lines; the match kept after an error, with a block of four
    checked observations in `string-match`; "the two names can disagree".
  - **Row 8:** the call with its required words alone is asked of every line with `&key`; the header says that
    the named form may supply a prefix of the keywords.
  - **Row 9:** a path is made by an operation that COMPLETED with success (an error, the Boolean false and a
    promise make none); the permission to observe is opened by the first call of the name that GAVE a value;
    the path rule stands for a reader of files (`READS_A_PATH`); the keywords are read two arguments by two
    from the offset of the code, and compared FORM BY FORM (the line's form, and the second form that the code
    selects when the first argument is not a string); each binding of an address is its own (a nearer binding
    hides an outer one); every placeholder of an entry is an address of a request, in its prose too, and at
    least one request reaches the function with the address of the server.
  - **The fence:** five mutations for the classes of round 4, P62 to P66, and the fifteen that depended on the
    logic changed, each killed (`GRADE/469/mutations-p2-fix91.log`: 21 of 21); the whole file 11 of 11
    (`green-92.log`); `tlisp.info` is the build of its source (`makeinfo-92.log`).
- **Round 5 (2026-12-14, 12:45 to 12:49): 8 of 10 by codex, on `79ac0fed`: the third 8 in a row.**  M-12, M-13,
  M-16, M-18 and M-23 met; M-20 to M-22 deferred to the chain of the end; M-14, M-15, M-17 and M-19 not met.
  Twelve findings (three HIGH, six MEDIUM, three LOW), `GRADE/469/round-p2-5/grade.md`; of the eleven of round 4,
  nine CLOSED and two PARTLY (2, 5).  By the rule of the order a grade that comes three rounds in a row is stuck;
  by the rule of the user of 2026-11-30 a stuck grade is asked: **the user chose, for this piece, that the rounds
  go on** (no comment on the issue, the next row waits).  The claims of the grader were measured in a fresh editor
  for the three about the text (`GRADE/469/probe-round-p2-5.log`): they hold.  The coach of the round (codex,
  `GRADE/469/round-p2-5/COACH.md`, 706 lines) was read whole against the code and found none wrong.  The class:
  evidence of one of four stages taken for another (what the example says, what the function received, what it
  completed, what the example then read).  The findings:
  - **The text** (7, 8, 9): `file-entry-id` of a link to a folder with a slash at its end, and nil for every
    failure of `lstat`; `log-query :level "constructor"` keeps entries (a property that every object has); the
    replacement is translated and the engine reads the result in its turn (a backslash before another character is
    dropped; a dollar a backslash preceded; a reference of two digits).
  - **Row 8** (2): a quoted keyword counted as a positional word made a boundary of `log-program-run`.
  - **Row 9** (1, 3, 4, 5, 6, 10, 11): keywords written after the positional words of a call; a line whose only
    call of the name fails inside `condition-case` opened the permission (a defect the fix of round 4 added); the
    success of an operation that makes a path discarded the Boolean true too (another); a path through a
    variable; a keyword credited by a call rejected before its reader of pairs; `t` and `nil` alone as
    observations; a parameter of a function hiding a binding.
  - **The title of row 9** (12) promised a call of the name on every example.
- **The fix of round 5 (2026-12-14): by class.**
  - **The text:** `file-entry-id` (four checked lines: a link to a folder, with and without a slash, and a path
    that is not there); `log-query` (a block of five checked lines), and the level of `log-program-run`; the two
    stages of the replacement (five checked lines, the spelling of the probe).
  - **Row 8:** for a name with a second form, a boundary is a call whose first argument is a string literal.
  - **Row 9:** a positional call of a name with a second form reads no pair, however many arguments stand after
    its words; the pair reader of `http-request` is reached only after a first argument that is a string
    (`PAIRS_AFTER_A_STRING`); the permission is opened only by a call that gave a value (`openedOk`), and a line
    whose call of the name gives none is said; the path is the string the reader is given or the value of the name
    it is given, read when the line runs; the Boolean true makes a path; a constant alone is no observation; a
    parameter of a function hides a binding.  The title of row 9 says that a checked line calls its name or
    observes an earlier result (`EX` of `mutations-2.ts` changed with it); the header says what each row leaves to
    the grader.
  - **The fence:** seven mutations for the classes of round 5, P67 to P73 (the counterexamples of the grader),
    and twenty-one that depended on the logic changed, each killed (`GRADE/469/mutations-p2-fix101.log`: 28 of 28);
    the whole file 11 of 11 (`green-102.log`); the four typechecks clean (`typecheck-*-102.log`); `tlisp.info` is
    the build of its source (`makeinfo-102.log`).
- **Round 6 (2026-12-14, 15:10 to 15:16): 8 of 10 by glm-5.4[1m], on `38d6083b`: NO finding HIGH.**  M-12, M-13,
  M-15, M-16, M-17, M-18 and M-23 met (M-15 and M-19 on what it read: it names the slices of the code it left);
  M-20 to M-22 deferred to the chain of the end; M-14 not met for one reason alone.  Three findings (one MEDIUM,
  two LOW), `GRADE/469/round-p2-6/grade.md`; of the twelve of round 5, nine CLOSED and three PARTLY (1, 2, 11).
  The grader ends: "I see nothing that would keep the next head from 9."  The claims were measured in a fresh
  editor (`GRADE/469/probe-round-p2-6.log`, `-6b.log`): the two about the rows hold; of the one about the text, a
  grave accent and a quote hold and an AMPERSAND does not (`\$&` gives `$&` as written).  The coach of the round
  (`GRADE/469/round-p2-6/COACH.md`, 134 lines) was read whole against the code and corrects the grader on that
  third; it judges that none of the three would be read as HIGH by a grader who reads every slice.  The findings:
  - **Row 9** (1, MEDIUM): a positional call of `log-program-run` was still read for pairs after its six words, so
    a false `&key` on its line passed with the pairs there (and the same offset failed a TRUE line whose example
    gave a pair there: the mirror the coach names).
  - **Row 9** (2, LOW): a parameter of `lambda` hid a binding; one of `defun`, `defmacro`, `dolist` or
    `condition-case` did not.
  - **The text** (3, LOW): `replace-regexp-in-string` said nothing of a backslash that ends the replacement, nor
    of an escaped dollar before a grave accent, a quote or an ampersand.
- **The fix of round 6 (2026-12-14): by class.**
  - **Row 9:** in the positional form of a name with a second form the code reads no pair at all (`from` is the
    length of the call); `BINDS_AT` names every form of the language that binds a name in a body (`lambda`,
    `defun`, `defmacro`, `dolist`, `condition-case`) and `async-let` stands beside `let`; the header says that a
    binding made by the expansion of a macro is not seen.
  - **The text:** the sentence of the escaped dollar completed (a grave accent: the text before the match; a
    quote: the text after it; an ampersand: as written) and a backslash that ends the replacement stays; four
    checked lines in the spelling of the probes.
  - **The fence:** two mutations, the counterexamples of the grader (P74: the pairs after the six words; P75: a
    `defun` that hides the address), and sixteen that depended on the logic changed
    (`GRADE/469/mutations-p2-fix110.log`).  `check-anchors.py` verifies now the outer anchor of two nested
    changes too (it did not, and let P74 stand on a line that is not in the manual until the run was due).
- **Round 7 (2026-12-14, 17:10 to 17:14): 8 of 10 by codex (its probe answered), on `6716d950`.**  M-12, M-13,
  M-16, M-18, M-19 and M-23 met; M-20 to M-22 deferred to the chain of the end; M-14, M-15 and M-17 not met.
  Six findings (four MEDIUM, two LOW), `GRADE/469/round-p2-7/grade.md`; of the three of round 6, two CLOSED and
  one PARTLY (2: the fix of round 6 regressed multi-parameter functions, and took the scopes of
  `condition-case` wrongly).  The claims were measured in a fresh editor for the three that can be measured
  (`GRADE/469/probe-round-p2-7.log`): a path that cannot be resolved (a link that leads to itself) gives the
  empty string for both names, ordinary and under `async-let`; an entry of the category `autosave` belongs to
  the view `messages` (and to no view `autosave`) and is rendered in `*Messages*`; the two spellings of a tab
  reach the runtime as two different strings.  Findings 1 to 3 verified in the code of the row.  The coach of
  the round (codex, `GRADE/469/round-p2-7/COACH.md`, 385 lines) was read whole against the code and found none
  wrong; it names one more member the grader did not: the initializers of a `let` were never walked.  The
  findings:
  - **Row 9** (1): a function with no reader of pairs is credited a pair (`downcase &key locale` passes with a
    call that carries it).
  - **Row 9** (2): a later parameter of a function does not hide an outer binding of its name.
  - **Row 9** (3): `condition-case` takes its scopes wrongly: the variable is deleted from the protected form
    (which the code runs in the original environment), the NAME of a handler is deleted, and the bodies of the
    clauses are skipped.
  - **Row 9** (4): a path literal is decoded by the decoder of expected output, which decodes neither `\t` nor
    what the reader of T-Lisp decodes, so two runtime filenames can be credited as one.
  - **The text** (5): `file-realpath` and `file-canonical-path` said the empty string was for absence alone.
  - **The text** (6): no entry said that an entry of the category `autosave` belongs to the view `messages`.
- **The fix of round 7 (2026-12-14): by class.**
  - **Row 9:** the pair reader is the code's (`PAIR_READERS`: make-process from 0, log-query from 0,
    http-request from 1 when the first argument is a string, and the second form of `log-program-run` from 0
    when it is not; every other name reads no pair, however its line is written); every binding form is walked
    by the environments the code gives its parts (`parameterNamesOf` for the parameter lists of a function,
    with `&optional` and `&rest`; the variable of a `dolist` hides in the body alone and its list expression is
    walked where the form stands; the protected form of a `condition-case` in the original environment, and the
    variable and the parameters of a clause hide in the clause; the initializers of a `let` and an `async-let`
    are walked in the enclosing bindings and those of a `let*` in the bindings before them); a path literal is
    read as the reader of T-Lisp reads it (`valueInEditor` on the literal, no `manualEscapes`).
  - **The text:** the empty string when the path cannot be resolved, in both entries (a checked line each: a
    link that leads to itself); the entries of `autosave` belong to the view `messages`, said in
    `log-program-run` (a checked block: cleared, run, and the three counts of the probe) and named under
    `:view` of `log-query`.
  - **The fence:** four mutations for the classes of round 7 (P76: `downcase &key locale` with a call; P77: a
    lambda of two parameters; P78: a nearer binding of a `let*`; P79: the two spellings of a tab), and
    twenty-eight that depended on the logic changed (`GRADE/469/mutations-p2-fix120.log`, `mutations-p2-fix121.log`
    for P79 again, whose spelling was corrected: four backslashes in the manual reach the runtime as a backslash
    and a `t`, one as a tab).
- **Round 8 (2026-12-14, 19:35 to 19:45): 9 of 10 by glm-5.4[1m], on `33250e7e`: the bar.**  Codex answered its
  probe with its limit, and the round ran from its start with the separate headless session, as the rule says.
  **No finding to uphold: no HIGH, no MEDIUM, no LOW.**  M-12 to M-19 and M-23 met (M-15, M-16 and M-19 on what
  it read: it names the slices it left, whose text is byte-identical to the head round 7 read whole); M-20 to
  M-22 deferred to the chain of the end.  The six findings of round 7 CLOSED; the twelve of round 5 CLOSED; the
  six of rounds 2 to 4 CLOSED; the ten of round 1 STILL CLOSED.  `GRADE/469/round-p2-8/grade.md` (132 lines).
  One observation of the grader, not a finding, answered here: the three lines of the escaped dollar in
  `replace-regexp-in-string` carry six backslashes in the manual where the probes carry five; the reader decodes
  twice (`tokenizer.ts`, then `parser.ts`), so the two spellings give one string, and row 9 is green on the
  manual's.
- **The chain of the end (2026-12-14):** the evidence of `33250e7e` is under tag 66
  (`GRADE/469/evidence-p2-66.launcher.log`: 79 of 79 and 32 of 32 mutations; 11 rows; 14 files; four
  typechecks).  The committed `.info` of `33250e7e` is the build of its committed source, byte for byte
  (`GRADE/469/info-build-130.log`, measured on the head itself).  The full unit suite once and the sweep once,
  behind the gate: the full unit suite under tag 130 (`GRADE/469/chain-end-130.launcher.log`,
  `full-unit-130.log`: 8193 pass, 1 todo, 16 fail, 8210 tests across 434 files; the sixteen are those of the landing
  of piece 1, by name, and no other: `GRADE/469/fails-on-33250e7e.txt` against `fails-on-ca84ee5c.txt`); the chain
  stopped before its sweep because the gate was closed (another tab's test, a load above 10), and the sweep ran
  alone behind the gate under tag 131 (`GRADE/469/sweep-once-131.launcher.log`, `sweep-131.log`: 62 passed,
  2 failed; the two are `eval-27` and `eval-47`, the two known on main, and the same two as at the landing of
  piece 1).
  The one read of M-20, M-21 and M-22: `GRADE/469/end/prompt-piece-2-33250e7e.txt`, its answer
  `GRADE/469/end/piece-2-33250e7e.md` (glm-5.4[1m]): **M-20 PASS, M-21 PASS, M-22 PASS; `EVIDENCE: PASS`.**  Its
  reader named three limits, kept here as it wrote them: the byte comparison of M-20 rested on one sentence of a
  script that was not in the tree (the script is now `GRADE/469/info-build.sh`, and `info-build-132.log` on
  `2c9cdad4` prints the exit code of `cmp`: 0); the red on main was made with the test at its first commit
  (`51878a02`), and no log runs the test of the head against the manual of main (rows 7 and 11, which are
  structural, fail there: mutation P1 and P2); the removal and the wrong saying are shown on some entries, not on
  each of the 52.  Main did not move: no rebase.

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
(`GRADE/469/piece-3/QUESTIONS-piece-3.md`, one point, Open 12); round 1 begins when the lead has answered or
12 hours after. The issue stays open: 96 names of list A remain, in two pieces.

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
| M-32 | `tlisp.info` is the build of `tlisp.texinfo` by `makeinfo`, committed in the same commit as its source. | row 16; the chain of the end compares the committed file with a build (`GRADE/469/info-build.sh`) |
| M-33 | The test is red on `main` for what is missing, and fails again when an entry of the piece is removed or changed to say what the code does not give. | `GRADE/469/piece-3/red-3.log` (red on `fbee7efa`: 5 of 16 fail, the eleven of pieces 1 and 2 pass); the mutations of the fence on the head (not yet run) |
| M-34 | The four typechecks pass; the rows of the piece pass; the tests that read the manual before this piece pass. | the chain of the end (not yet run) |
| M-35 | Every point under Open is written as its first option, and stays named under Open. | the grader reads that section |

M-32, M-33 and M-34 ask for the record of a run: they are named in the prompt of every round and judged once, in
the chain of the end.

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
| 1 | List B whole: comparison and equality, errors, strings and characters, bytes, lists, the mutable keymap, promises, the help of the standalone, format, tracing, the last error, the backtrace, the completion of the minibuffer (under Open) | 38 | in work |
| 2 | Values of the editor API: text, regular expressions, JSON, vectors, files, processes, HTTP, folds, timers, messages | 52 | in work |
| 3 | Buffers, the undo, where tmax is installed, the major modes, the minor modes, the confirmations | 39 | in work |
| 4 | Text objects, words, comments, snippets, dired, occur, ghost text | 50 | not begun |
| 5 | Faces, comint, the shell, the cache, evaluation, grep, projects, flash, search, the cursor, the vault of markdown, and the rest; the row over every name of list A closes the list | 46 | not begun |

135 names of list A stay after piece 2 (`GRADE/469/population-30.log`): three pieces at about fifty,
by the family cut read from the code at the start of each. The cut was read on `main` `fbee7efa`
(`GRADE/469/population-140.log`): the five families the table named for piece 3 hold 39 names whole, and the 96
that stay are two pieces of whole families, 50 and 46.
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

## Open — twelve points: eleven decided by the user on 2026-12-14, one a proposal (no point here is a finding)

The eleven points were proposals until the user decided them, on 2026-12-14 at about 03:45, in the
dialog of the questions (`/ask-user-question`; recorded in the same words under the words of the user
in `MANUALS-ORDER.md`).  **The eleven are no proposal now.**  The label the user chose stands at each
point, in a line that begins with DECIDED.  The text of the manual changes nowhere today: ten points
chose their first option, which is the text as it stands (M-11 and M-23 hold); point 5 chose its
second option, which is work of the last piece of #469.  The questions were put to the user before
round 1 of each piece (`GRADE/469/QUESTIONS.md`, `GRADE/469/QUESTIONS-piece-2.md`).
**A twelfth point came with piece 3 and is a proposal** until the user decides it
(`GRADE/469/piece-3/QUESTIONS-piece-3.md`): it is written as its first option, and M-35 holds.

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
    Open (2026-12-14): put to the user before round 1; written as its first option.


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
