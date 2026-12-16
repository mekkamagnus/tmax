# RECORD-469 — the record of the run of the T-Lisp reference complete (#469)

The history of the rounds of `SPEC-469-tlisp-reference-complete.md`. One line is added after each round; nothing
that is written is reworded. A correction is a new line that says what it corrects. This file is never read whole
in a round: a round reads the spec, the section of the round before, and the table of findings. Rule:
`rules/specs.md`.

The rounds of pieces 1 and 2 and the evidence of their chains of the end were MOVED here from the spec on
2026-12-15, in one commit that changed no word. They stand as they stood there: the findings of a round are in
the bullet of the round, by class; the whole answers of the graders and of the coaches, and the logs, are under
`GRADE/469/` (not committed). From round 1 of piece 3 on, each round is written here alone.

## Piece 1 — the history of the rounds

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

## Piece 2 — the history of the rounds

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

## Findings — piece 3

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| 3-1 | 1 | M-31 | HIGH | `buffer-bury`: the entry said that `previous-buffer` reaches a buried buffer last; it reaches it at once from the buffer used most recently (`src/tlisp/core/commands/buffers.tlisp:147-164`) | fixed `b98efa10`, closed round 2 |
| 3-2 | 1 | M-29 | MEDIUM | `set-enable-local-variables` and `magic-mode-add`: their examples insert at the cursor and are true only with the cursor at the origin of the buffer, which the entries did not say | fixed `b98efa10`, closed round 2 |
| 3-3 | 1 | M-29 | LOW | `buffer-kill`, `buffer-bury`, `buffer-switch-silent`: their examples hold only where `a.txt` is the only buffer without stars, which the entries did not say | fixed `b98efa10`, closed round 2 |
| 3-4 | 1 | M-29 | LOW | `major-mode-magic`: its counts and its list hold only in an editor that has just started, which the entry did not say | fixed `b98efa10`, closed round 2 |
| 3-5 | 1 | M-28 | LOW | `set-default-major-mode`: its errors were named in its example alone, and its example left another default | fixed `b98efa10`, closed round 2 |
| 3-6 | 1 | M-31 | LOW | `undo-begin`: an edit begun without a description and taken by the visit of the insert mode is recorded under `insert`, which the entry did not say | fixed `b98efa10`, closed round 2 |
| 3-7 | 1 | M-28 | LOW | `buffer-kill`, `buffer-bury`, `buffer-rename`: the error they give when no buffer is shown was not named | fixed `b98efa10`, closed round 2 (the grader wrote PARTLY and named nothing that stays) |
| 3-8 | 2 | M-31 | HIGH | `buffer-kill`: the entry said that the buffer shown does not change when another buffer is removed; it changes when it is not the buffer used most recently among those left (`src/editor/editor.ts:4065-4110`) | fixed `2c9ed26c`, closed round 3 |
| 3-9 | 2 | M-28 | LOW | `buffer-set-fixed-lines`: the grader said nil as the third argument is read as none; measured: it is the error the entry names | no change: the claim does not hold (round 2; the grader agreed in round 3) |
| 3-10 | 2 | M-31 | LOW | `buffer-bury`: the two sentences on `previous-buffer` and `next-buffer` held for a buffer without stars only (`src/tlisp/core/commands/buffers.tlisp:35-41`) | fixed `2c9ed26c`, closed round 3 |
| 3-11 | 3 | M-31 | HIGH | `buffer-bury`: the entry said that `previous-buffer` goes to the buffer used less recently and `next-buffer` to the one used more recently: the code does the opposite at each step (`src/tlisp/core/commands/buffers.tlisp:147-163`); written so by the fix of round 1, contrary to its own measure | fixed `86b75878`, closed round 4 |
| 3-12 | 3 | M-28 | LOW | `buffer-bury`: "an argument that is not a string" was narrower than the code: nil names the buffer shown | fixed `86b75878`, closed round 4 |
| 3-13 | 3 | M-28 | LOW | `buffer-get-line`, `buffer-fixed-lines`, `buffer-append`, `buffer-set-fixed-lines`: said to give `No current buffer` when no buffer is shown | no change: the claim does not hold (measured: they still act on the buffer the editor held; the grader agreed in round 4) |
| 3-14 | 3 | M-29 | LOW | `magic-mode-add`: its counts hold only in an editor that has just started, which the entry did not say (the class of 3-4 in its other member) | fixed `86b75878`, closed round 4 |
| 3-15 | 3 | M-29 | LOW | `minor-mode-set-lighter`, `major-mode-doc`: their examples changed a mode of the core and did not put it back | fixed `86b75878`, closed round 4 |
| 3-17 | 4 | M-31 | LOW | `undo-begin`: a sentence could be read as folding an edit begun in another buffer into the visit (`src/editor/api/undo-redo-ops.ts:151-153`) | fixed `7f5d38a0`, closed after the 9 |
| 3-18 | 4 | M-29 | LOW | `buffer-bury`, `buffer-switch-silent`: the first comment of their examples was true only from its third line on | fixed `7f5d38a0`, closed after the 9 |
| 3-19 | 4 | M-28 | LOW | `buffer-append`, `buffer-append-to`, `buffer-set-fixed-lines`: "MESSAGE is the text of the buffer": it is the message of the buffer (`src/core/buffer.ts:319-325`, `370-372`) | fixed `7f5d38a0`, closed after the 9 |
| 3-20 | 4 | M-31 | LOW | `major-mode-magic`, `magic-mode-add`: no sentence said that no name removes a rule | fixed `7f5d38a0`, closed after the 9 |
| 3-16 | 3 | M-29 | LOW | `buffer-kill`: a comment of its example printed twice | fixed `86b75878`, closed round 4 |

## Piece 3 — the rounds

### Round 1 — 2026-12-15 (02:16 to 02:23)

- **Head:** `04beb7a3`. **Grader:** glm-5.4[1m] (codex answered its probe with its limit: the round ran from its start with the separate headless session). The lighter loop of a documentation piece holds from this round (the word of the user of 2026-12-15, "Lighter loop for docs"): at most three rounds, no coach after round 1, no mutation run before a round, the two generic rows not graded again. A first attempt of this round, begun at 02:11 with the prompt of the full loop, was stopped before its verdict when that word came: its files are `GRADE/469/round-p3-1/stopped-1-*`.
- **Verdict:** M-24 MET; M-25 MET; M-26 MET; M-27 MET; M-28 MET; M-29 NOT MET; M-30 MET; M-31 NOT MET; M-32 MET (record); M-33 MET (record); M-34 MET (record); M-35 MET. `GRADE: 8/10`. The whole answer: `GRADE/469/round-p3-1/grade.md` (73 lines). No defect seen in the generic rows (`OUT OF THIS PIECE`: none).
- **Coach:** none (round 1 of the lighter loop).
- **Classes:** (A) a sentence wider than the code, or false: 3-1, 3-6. (B) an example whose setup the entry does not state: 3-2, 3-3, 3-4, 3-5. (C) an error that can be reached and is not named: 3-7.
- **Fix:** measured first in a fresh editor (`GRADE/469/piece-3/probe-round-p3-1.log`, `probe-round-p3-1b.log`), then by class, in `b98efa10` (`GRADE/469/piece-3/fix-round-p3-1.py`).
  - A: `buffer-bury` says what `previous-buffer` and `next-buffer` do (the list of recency is most-recent-first; `previous-buffer` wraps from the first to the last); `undo-begin` says that the edit is recorded under `insert` when the call had no argument.
  - B: the two examples that insert move the cursor to the origin and say why (measured: a declaration on the first line is read before the rules of the file name; a magic rule is tried only when no rule of the file name matches); the three examples of the cycle of buffers name the buffers they assume (`a.txt` is the only buffer without stars in a fresh editor of the fixture: 7 buffers); `major-mode-magic` says that an editor that has just started holds three rules; `set-default-major-mode` names its errors in its prose and puts the default back.
  - C: the three names give `NAME: current buffer not in buffer map` when no buffer is shown, as after `buffer-create` under the name of the buffer shown; `buffer-kill` shows it in a checked line.
- **What the measuring corrected in the verdict:** finding 3-7 named the messages `buffer-kill: no current buffer to kill` and `buffer-rename: no current buffer to rename`: the code gives those only when the editor holds no buffer at all, which was not reached; what it gives on this head, and what the entries name now, is `NAME: current buffer not in buffer map`. Finding 3-2 said that under a file name the rule of the file name wins over the declaration: the declaration is read first (`major-mode-ops.ts`, `resolveFileLocal` before the rules of the file name; measured in `probe-round-p3-1.log`, section 2c).
- **After the fix:** the whole test file 16 of 16 (`GRADE/469/piece-3/green-22-p3.log`); the four typechecks, zero errors (`GRADE/469/typecheck-*-p3-21.log`); `tlisp.info` rebuilt by makeinfo 7.3 in the commit.
- **Tokens (bytes / 4):** prompt 4,419; spec 13,546; verdict 1,833; coach 0.
- **A slip of the prompt, corrected for the rounds after:** its line of the digest of the names named another line of the log (`none`); the digest is `0cee3fed08db364ed5d80e7cc9e3240801263b98752da8d9325a406a5575b3a0` (`GRADE/469/population-140.log`, third line without a `#`).

### Round 2 — 2026-12-15 (02:42 to 02:47); the coach at 02:50

- **Head:** `015b2881`. **Grader:** glm-5.4[1m] (codex answered its probe with its limit). The second round of three at most.
- **Verdict:** M-24 MET; M-25 MET; M-26 MET; M-27 MET; M-28 MET; M-29 MET; M-30 MET; M-31 NOT MET; M-32 MET (record); M-33 MET (record); M-34 MET (record); M-35 MET. `GRADE: 8/10`. The whole answer: `GRADE/469/round-p3-2/grade.md` (127 lines). Of the seven findings of round 1: six CLOSED and 3-7 PARTLY, with nothing named that stays. Three findings: one HIGH (3-8), two LOW (3-9, 3-10). No defect seen in the generic rows (`OUT OF THIS PIECE`: none).
- **Coach:** glm-5.4[1m], in one line by finding (`GRADE/469/round-p3-2/COACH.md`, three lines). F-1: the survivor is set on every kill and the view goes to its origin; the coach corrected the reading of the tab on the cursor (`SetCurrentBuffer` keeps the line and the column: they are those of the buffer shown before, `src/editor/functional/update.ts:83-90`; measured in `probe-round-p3-2c.log`, section 5). F-2: the claim does not hold (`buffer-ops.ts:1021-1025`). F-3: both commands cycle in the buffers without stars. Other members of the class: none other found, in the three lines. One reading of the coach was not held by the measure: the way out of a buffer with stars (`probe-round-p3-2c.log`, section 6: `next-buffer` gives the buffer used least recently); nothing of it is written, it is the behaviour of two commands of the core.
- **Classes:** one: a sentence wider than the code on what a hook of the Editor or a command of the core does with what the name changed (3-8, 3-10). 3-9 is none.
- **Fix:** measured first (`GRADE/469/piece-3/probe-round-p3-2.log`, `probe-round-p3-2b.log`, `probe-round-p3-2c.log`), then by class, in `2c9ed26c` (`GRADE/469/piece-3/fix-round-p3-2.py`). `buffer-kill`: on every call the buffer shown becomes the buffer used most recently among those left whose name has no star; the example shows the case where it changes and the case where it does not. `buffer-bury`: both commands go through the buffers without stars only; three lines of example. `buffer-set-fixed-lines`: no change.
- **After the fix:** the whole test file 16 of 16 (`GRADE/469/piece-3/green-30-p3.log`); the four typechecks, zero errors (`GRADE/469/typecheck-*-p3-31.log`); `tlisp.info` rebuilt in the commit.
- **Tokens (bytes / 4):** prompt 5,037; spec 13,546; verdict 2,644; coach 1,542.
- **The table above:** the status of the seven findings of round 1 is brought to what round 2 judged.

### Round 3 — 2026-12-15 (03:03 to 03:09): the cap

- **Head:** `e8c477f3`. **Grader:** glm-5.4[1m] (codex answered its probe with its limit). The third round of three at most.
- **Verdict:** M-24 MET; M-25 MET; M-26 MET; M-27 MET; M-28 MET; M-29 MET; M-30 MET; M-31 NOT MET; M-32 MET (record); M-33 MET (record); M-34 MET (record); M-35 MET. `GRADE: 8/10`. The whole answer: `GRADE/469/round-p3-3/grade.md` (78 lines). 3-8 CLOSED, 3-10 CLOSED, 3-9: the grader agrees that the claim does not hold. Six findings: one HIGH (3-11), five LOW (3-12 to 3-16). No defect in the generic rows. `OUT OF THIS PIECE`, for the spec: a comment of `src/editor/editor.ts` (4080-4083) is stale.
- **Coach:** none was run: the cap is reached.
- **THE CAP.** Three rounds gave 8, 8 and 8. By the word of the user ("Lighter loop for docs") the decision at the cap is the user's: `MANUALS: 469 AT THE CAP 8` was posted in the pane, and the loop stopped. No comment was written on the issue.
- **Classes:** (A) a sentence false against the code, written by a fix: 3-11. (B) a sentence narrower than the code: 3-12. (C) the class of 3-4 not closed in its other members: 3-14, 3-15. (D) a slip of a fix: 3-16.
- **Fix:** measured first (`GRADE/469/piece-3/probe-round-p3-3.log`), then by class, in `86b75878` (`GRADE/469/piece-3/fix-round-p3-3.py`), so that the branch is true to the code as far as is known while the user decides. NOT GRADED: no round was run on it. 3-13 was not held by the measure and is not written.
- **A correction of round 1:** its fix (`b98efa10`) wrote in `buffer-bury` that `previous-buffer` goes to the buffer used less recently and `next-buffer` to the one used more recently, the contrary of what its own measure showed (`probe-round-p3-1.log`, section 1) and of the code. Round 2 judged that sentence closed; round 3 found it. The lesson: a direction, an order or a sign read from a list is written beside the step-by-step measure, not from the name of the command.
- **A correction of the prompt of round 2:** it named the probes of round 2 where it meant those of round 1 (a replace-all of the tab); the grader did not rely on it. The prompt of round 3 numbers the points under Open 8 to 12 where the spec numbers them 7, 9, 10, 11 and 12: the grader read them by content.
- **After the fix:** the whole test file 16 of 16 (`GRADE/469/piece-3/green-40-p3.log`); the four typechecks, zero errors (`GRADE/469/typecheck-*-p3-41.log`); `tlisp.info` rebuilt in the commit.
- **Tokens (bytes / 4):** prompt 5,225; spec 13,546; verdict 2,276; coach 0.

### Round 4 — 2026-12-15 (03:26 to 03:30): the bar

- **Head:** `c3a1ef9f`. **Grader:** glm-5.4[1m] (codex answered its probe with its limit). A FOURTH round, an exception for this piece alone: the word of the user of 2026-12-15 at about 03:23 after the cap ("08: go with your recommendation", MANUALS-ORDER.md, word 14).
- **Verdict:** M-24 MET; M-25 MET; M-26 MET; M-27 MET; M-28 MET; M-29 MET; M-30 MET; M-31 MET; M-32 MET (record); M-33 MET (record); M-34 MET (record); M-35 MET. `GRADE: 9/10`. The whole answer: `GRADE/469/round-p3-4/grade.md` (85 lines). No HIGH and no MEDIUM. Of the six findings of round 3: five CLOSED, 3-13 does not hold (the grader agrees). No finding of rounds 1 and 2 reopened. Four findings, all LOW (3-17 to 3-20). `OUT OF THIS PIECE`: none.
- **Coach:** none: the loop stops at the first 9.
- **The four LOW, closed after the 9** (as the LOW of the 9 of piece 1 was), measured first (`GRADE/469/piece-3/probe-after-9.log`), in `7f5d38a0` (`GRADE/469/piece-3/fix-after-9.py`): an edit begun in another buffer is dropped (`undo-begin`); the first comment of two examples; MESSAGE is the message of the buffer, not its text (three entries); no name removes a magic rule (two entries).
- **After the fix:** the whole test file 16 of 16 (`GRADE/469/piece-3/green-50-p3.log`); the four typechecks, zero errors (`GRADE/469/typecheck-*-p3-51.log`); `tlisp.info` rebuilt in the commit. These four lines were not graded again.
- **Tokens (bytes / 4):** prompt 5,461; spec 13,703; verdict 2,144; coach 0.

## Evidence — piece 3 (written once, at the end)

The criteria marked `(record)` in the spec (M-32, M-33, M-34) are judged from these lines. The one read: `GRADE/469/end/piece-3-2708a7cb.md` (glm-5.4[1m], 43 lines): **M-32 PASS, M-33 PASS, M-34 PASS; `EVIDENCE: PASS`**, on `2708a7cb`, the head of the manual, of its `.info` and of the test in every log below.

- **Mutations:** piece 3: 22 of 22 killed (`GRADE/469/mutations-p3-60.log`); piece 1: 32 of 32 (`GRADE/469/mutations-60.log`); piece 2: 76 of 79 at tag 60 (`GRADE/469/mutations-p2-60.log`) and the other three at tag 61 (`GRADE/469/mutations-p2-61.log`: 3 of 3): so 79 of 79 on this head. The three had been read `SURVIVED` at tag 60 where their run gave no result (`GRADE/469/mutation-p2/P2[013]-60.log`: `spawnSync … ETIMEDOUT` at the limit of 300 s under the load of the machine, no line `Ran`): the two runners say `NOT RUN` of such a run now and refuse a row that failed by its own limit of time. The run of piece 2 is the first since the rows of the editor API were made one implementation (6c59417f). The sources are back to their bytes after each run.
- **Tests that read a manual:** 14 files, 14 pass (`GRADE/469/tests-60.log`); the whole reference file 16 of 16 (`GRADE/469/per-file/60/tlisp-reference-469.test.ts.log`).
- **Typechecks:** src, test, tmax-use, bench: 0 lines with an error, exit 0 in the four (`GRADE/469/typecheck-*-60.log`).
- **The build compared:** `tlisp.info` is the build of `tlisp.texinfo`, byte for byte (`GRADE/469/info-build-61.log`: `cmp` exits 0, on the committed head).
- **Full unit suite:** 8197 pass, 1 todo, 17 fail; 8215 tests across 434 files (`GRADE/469/full-unit-61.log`), behind an open gate. By name, without the timings and the order, the sixteen of `33250e7e` are there (`GRADE/469/piece-3/fails-33250e7e.sorted.txt` against `fails-on-2708a7cb.txt`), and one more: a row of #374, which the record of piece 1 names as a row that takes the date in UTC (the suite ran from 23:14 to 23:30 UTC: another date than the local one). No row of this piece fails.
- **Sweep:** 62 passed, 2 failed (`GRADE/469/sweep-61.log`): eval-27 and eval-47, the two known on `main`. The chain stopped before it, the gate being closed at a load of 18.9; the sweep ran alone when the gate opened.
- **Limits the reader named, which stand:** the red on `main` was recorded with the test about two and a half minutes before its commit (6c59417f): that the two are the same file cannot be shown from the logs. The byte-for-byte build is proven on the head alone. The "sixteen of `main`" are the names of a run on `33250e7e`, not on `fbee7efa`: they match by name.
- **`main` moved while the piece was graded:** 32 commits since `fbee7efa` (102 files; none of the manual, of its `.info`, of the test of the reference or of the spec; `test/unit/special-forms-428.test.ts` was rewritten, where this piece changed one row). The branch is rebased on it, and the lines below say what ran again on the rebased head.
- **On the rebased head `d2aa3c0f`** (`docs-469-p3` on `main` `b505175b`, 15 commits; the manual, its `.info` and `test/unit/tlisp-reference-469.test.ts` are the same bytes as on `2708a7cb`, so the mutations were not run again): the files that read a manual, 14 of 14 (`GRADE/469/tests-62.log`); the four typechecks, 0 errors (`GRADE/469/typecheck-*-62.log`); `tlisp.info` byte for byte the build of its source (`GRADE/469/info-build-62.log`); the full unit suite, once behind the gate, 8310 pass, 1 todo, 17 fail, 8328 tests across 444 files (`GRADE/469/full-unit-62.log`): the sixteen of `33250e7e` by name, and one more, a row of #399 that drives a real terminal (K6), whose file passes alone 40 of 40 (`GRADE/469/piece-3/alone-399.log`): it failed under the load of the suite; the row of #374 that takes the date in UTC passes at this hour; the sweep, once behind the gate, 62 passed, 2 failed, the two known (`GRADE/469/sweep-62.log`). These lines were not read again by a reader: the one read was on `2708a7cb`.
- **Landing:** `docs-469-p3` pushed to `main` without force, from the head that holds this line; grade 9 at round 4. The comment on the issue is written from this record: its text is `GRADE/469/piece-3/closing-comment-piece-3.md` (not committed), its link is in the pane of the tab.

## Piece 4 — built (2026-12-15), before round 1

- **The branch** `docs-469-p4`, from `main` `ec0f9ec9`. Three commits before the text: the Makefile (`1d361884`: the two
  recipes of the `.info` say `makeinfo --no-split`; its row red on the Makefile before it) and the red rows (`80704665`: on the
  manual of `main` the five rows of the piece fail, the seventeen before pass), then the text with its `.info`.
- **The population, read from the code:** 469 names of the editor API, 98 without an entry; the piece takes the 50 of seven
  families; 48 stay (two came to `main` with #490) (`GRADE/469/census-run-p4-0.log`, `population-160.log`).
- **The text** was written by four forks, one by family, under `GRADE/469/piece-4/RULES.md`, each beside its probes; each
  proof reads its block and runs every line in a fresh editor. The parent read the seven blocks, ran the rows and changed:
  - the order of four names in `PIECE_4` (the forks ordered them otherwise than the brief; the manual is the reference);
  - one block of `dired-mark-rows`, which called its name in a setup line only: the call is a checked line now;
  - 86 lines of the block of the text objects, which read a line of the buffer with `(buffer-line (cursor-line))`: the row
    asks that a reader be given a value, and they read `(buffer-line N)` now (`patch-textobjects-1.py`);
  - the three entries of the comments: the form `(major-mode-set "lisp")` of their examples is a comment that stands for the
    mode (Open 13), so that the one form of the two names with arguments is the plain form of their line.
- **Two setups of the rows** (`rowsOfAPiece`), for what the examples of the piece need; the rows of pieces 2 and 3 give them
  the empty lists:
  - `withTheMode` (Open 13): the comment `;; the major mode of the editor is MODE:` stands for the major mode; the row sets it
    at its line and in each fresh editor it makes for the name. `bufferOf` does not take that comment for a line of the buffer
    (the first run of the rows did: the error of `comment-region-lines 0 9` named line 6 where the entry said 5).
  - `inAPrivateHome` (Open 14): the examples of four names of the snippets write files under `~/.config/tmax/snippets/`; the
    row gives each editor it makes for one of them a private HOME, and refuses to run an entry whose forms name a file under
    the HOME when the piece does not declare the name. The wrapper of the unit suite makes no private HOME.
- **The `.info`:** built by `make info` in `docs/tmax`, with the recipe of the Makefile: one file, 417,919 bytes, no warning.
  On `ec0f9ec9` the reference built to one file of 316,253 bytes whose last node began at byte 299,787; a plain `makeinfo`
  starts a new `NAME.info-N` at the first node after the output passes 300,000 bytes (`Info.pm:219-226` of texinfo 7.3).
  Measured on the committed source of `e8059b05`: a plain `makeinfo` makes `tlisp.info` (2,410 bytes), `tlisp.info-1`
  (305,288) and `tlisp.info-2` (111,277); each committed `.info` is byte for byte the build of its source by the recipe of the
  Makefile, and each build makes one file (`GRADE/469/piece-4/info-build-text-3.log`, on both manuals).
- **On the working tree, before the commit:** the whole file 22 of 22 (`GRADE/469/piece-4/green-5.log`, 308 s; a run under the
  load of the forks took 792 s: `green-4.log`); the four proofs on the blocks as they stand; the fourteen files that read a
  manual (`GRADE/469/tests-p4-10.log`); the four typechecks (`GRADE/469/typecheck-*-p4-11.log`).
- **Slips of the forks, for the record:** the fork of the words sent the last lines of the wrapper to `/dev/null` three times,
  so six private folders of two of its runs (about 01:20 to 01:21 UTC) stay in the temp folder of the user, their names never
  read; they were not searched for (the order forbids a scan of the temp folder). The fork of the snippets wrote six lines of
  positions from arithmetic in its head: its proof gave the values.
- **The two points put to the user** (2026-12-15, about 10:15, in the dialog `/ask-user-question` of the tab): Open 13 "A:
  comment stands" and Open 14 "A: private HOME in the row". The text stays as it was written.

## Findings — piece 4

One line by finding, with its status. A finding is closed when the TEXT says what the code does on this head and its example
gives what the code gives. The fix of the tab is read against the measure before it is committed.

| Id | Round | Severity | Where | What is wrong | Status |
|---|---|---|---|---|---|
| 4-1 | 1 | HIGH | the introduction of Text Objects | "on the blanks that end the line, the last word with its blanks": nothing is taken there (the region is empty) | CLOSED in the fix of round 1 |
| 4-2 | 1 | HIGH | `change-inner-word`, `change-around-word` | a change on a line of blanks was said to give `nil` always | CLOSED: the rule is written (it holds for the last line of the buffer alone) |
| 4-3 | 1 | MEDIUM | `comment-region-lines`, `uncomment-region-lines` | a sentence said a form of the examples sets the mode; the comment stands for it | CLOSED |
| 4-4 | 1 | MEDIUM | the introduction of Comments | only `fundamental` and `markdown` were named as modes without a syntax | CLOSED: the table, by name |
| 4-5 | 1 | MEDIUM | `word-previous-end-WORD` | from inside a WORD the cursor goes two characters back; no sentence said it | CLOSED, with `word-previous-end` (the same class) |
| 4-6 | 1 | LOW | the introduction of Text Objects, `change-inner-tag` | on a closing tag, the region was said to begin there for inner too | CLOSED: inner begins at its last character |
| 4-7 | 1 | LOW | `word-end-WORD` | an expectation holds through an empty last line the entry did not name | CLOSED |
| 4-8 | 1 | LOW | `comment-region-lines`, `uncomment-region-lines` | an error names line 5 where a buffer of the four lines gives line 4 | CLOSED: the entry says both |
| 4-9 | 1 | LOW | `snippet-start-expansion` | an error of the engine named without its text | CLOSED: spelled, with an example |
| 4-10 | 1 | LOW | the introduction of Snippets | "a file without `# --` is a body whole": the body begins at the first line that does not start with `#` | CLOSED |
| 4-11 | 1 | LOW | `word-next-WORD`, `word-end-WORD` | at the end, on a last line that is not empty, the cursor lands on its last character, white or not | CLOSED |
| 4-12 | 2 | HIGH | `word-previous-end`, `word-previous-end-WORD` | three clauses written in the fix of round 1 (4-5) said where the cursor lands, and were false | CLOSED in the fix of round 2: where it lands, column by column |
| 4-13 | 2 | LOW | `change-inner-word`, `change-around-word` | the cases that give `nil` had no example; the empty last line of a buffer was not named | CLOSED |
| 4-14 | 2 | LOW | `text-object-region`, the introduction of Text Objects | silent on a self-closing tag, where this name gives `nil` and the four names of the tag find an empty region | CLOSED |
| 4-15 | 2 | LOW | `word-previous-WORD`, `word-previous-end`, `word-previous-end-WORD` | "At the start of the buffer the cursor stays": the cursor goes to the first column of the first line | CLOSED |
| 4-16 | 2 | LOW | `snippet-list` | `(snippet-list 5)` gives `()` in `fundamental` alone, and the entry did not say so | CLOSED |
| 4-17 | 3 | MEDIUM | `snippet-list` | "A mode without a folder gives the empty list": it gives the snippets of `text-mode`; `fundamental` alone gives the empty list | CLOSED in the fix of round 3 (not graded) |
| 4-18 | 3 | MEDIUM | the introduction of Snippets | `text-mode` and `emacs-lisp-mode` were named as modes: neither is a mode of this editor | CLOSED in the fix of round 3 (not graded) |
| 4-19 | 3 | LOW | `change-inner-word`, `change-around-word` | the second case that gives `nil` was written wider than the code | CLOSED in the fix of round 3 (not graded) |
| 4-20 | 3 | LOW | `occur-source-get` | the first lines of its example hold only where `occur` has not listed yet, and did not say so | CLOSED in the fix of round 3 (not graded) |
| 4-21 | 4 | LOW | the introduction of Snippets | "the folder `text-mode` is read for every mode": not for `fundamental` (a sentence of the fix of round 3) | CLOSED in the fix of round 4 (not graded) |
| 4-22 | 4 | LOW | `change-inner-word`, `change-around-word` | "when nothing but white characters follows them": a newline is white for the editor (a sentence of the fix of round 3) | CLOSED in the fix of round 4 (not graded) |
| 4-23 | 4 | LOW | the introduction of Text Objects | it said the examples read the line with `cursor-line`; none does | CLOSED in the fix of round 4 (not graded) |
| 4-24 | 4 | LOW | `occur-buffer-name` | its example was said to need a buffer with a line holding an `o` | DOES NOT HOLD (`probe-round-p4-4.log`: `occur` shows its listing in any buffer, an empty one included) |
| 4-25 | 5 | LOW | `change-inner-word`, `change-around-word` | the list of the cases that give `nil` still held "the blanks that end such a buffer" (a newline follows them, so something follows): a case of the fix of round 4 | CLOSED in the fix of round 5 (not graded) |

## Piece 4 — the rounds

### Round 1 — 2026-12-15 (12:38 to 12:47)

- **The prompt:** `GRADE/469/round-p4-1/prompt.txt` (59 slices: the spec whole in six, the build of the piece in the record,
  the 50 entries in 19, the code in 31, the test in 2; `check-slices.py`: all in bounds on `3922622a`). The head graded:
  `3922622a`.
- **The verifier:** glm-5.4[1m] (codex answered its probe with its limit). **GRADE: 7 of 10.** Eleven findings: 2 HIGH, 3 MEDIUM,
  6 LOW. M-40 and M-43 NOT MET; the other criteria MET (M-44, M-45 and M-46 `MET (record)`).
- **Tokens (bytes / 4):** the prompt 5,152 (20,606 bytes); the spec 19,001 (76,005 bytes); the verdict 2,077 (8,306 bytes);
  the coach: none after round 1.
- **Read whole, then measured** (`GRADE/469/piece-4/probe-round-p4-1.log`, `-1b.log`, `-1c.log`), in a fresh editor for each
  call:
  - 4-1 holds: on the blanks that end a line the region is empty and a delete removes nothing.
  - 4-2 does NOT hold as written. On a line of blanks a change gives `INSERT` and enters the insert mode when a line of the
    buffer follows; it gives `nil` and leaves the mode when the line of the cursor is the last line of the buffer. The log the
    grader cited had the line as the last one. An empty buffer gives `nil`. On a line of punctuation the change gives `INSERT`
    there too.
  - An empty region is not "nothing found" for any object: two quotes, two delimiters, an element with nothing in it give
    `INSERT` and the insert mode (`-1c.log`). The first text of the fix called the word the one object that can give an empty
    region; the measure undid it before the commit.
  - 4-5 holds, and the class is both names: in `foo.bar baz` each motion back lands two characters back, then over what is not
    of the word (`-1b.log`, column by column). `word-previous-end` was of the class though the grader named the other alone.
  - 4-6, 4-7, 4-10 and 4-11 hold as written. 4-8 holds: the buffer the row makes always ends with a newline.
  - 4-9 holds with another list: `(list 1)` gives the error `undefined is not an object (evaluating 'items[0].value')`.
- **The fix, by class** (`fix-round-p4-1.py`, `fix-round-p4-1b.py`, `fix-round-p4-1c.py`: in the block of each family and in the
  manual alike; commit `ae5bc716`):
  - the word where no word follows: the introduction, and the two entries of the change of the word with the rule;
  - a sentence left behind by an edit (4-3): the two entries of the comments;
  - the motions back and the end of a buffer (4-5, 4-7, 4-11): the four entries of the words and the example of `word-end-WORD`;
  - a buffer that ends with a newline (4-8): the two entries say what the buffer of the row holds and what four lines give;
  - the rest by entry: the table of the comment syntax (4-4), the closing tag (4-6), the error of the engine spelled with an
    example (4-9), the file without `# --` (4-10).
- **Two faults of the fix itself, read in its diff before the commit:** a sentence appended three times by a rerun of the
  script; the empty line named in the marker of the buffer, which made a sixth line (the row saw it). Both undone.
- **After the fix:** the whole file 22 of 22 (`GRADE/469/piece-4/green-round1-2.log`, 250 s); the four proofs on the blocks as
  they stand (`probe-textobjects-proof-r1.log`, `probe-words-comments-ghost-proof-r1.log`, `probe-snippets-proof-r1.log` and
  `probe-snippets-proof.out`, `probe-dired-occur-proof-r1.log`): `ALL LINES GIVE WHAT THEY SAY`; `tlisp.info` rebuilt by
  `make info`: one file, 420,366 bytes. The test did not change: the typechecks and the 14 files were not run again.
- **Out of this piece** (the grader): `bufferOf` of the test ends every buffer with a newline, so each has an empty last line
  its first comment does not name.
- **A slip of the tab:** the four proofs were run with the last lines of the wrapper sent to `/dev/null`; the twelve private
  folders were read from the second line of each log and removed by their literal names.

### Round 2 — 2026-12-15 (13:22 to 13:34); the coach at 13:42

- **The prompt:** `GRADE/469/round-p4-2/prompt.txt` (59 slices; `make-from-round-1.py` makes the script of the round from the
  intact script of round 1 by twenty asserted replacements; `check-slices.py`: all in bounds on `f984bb98`). The head graded:
  `f984bb98`.
- **A run stopped:** the first beginning of the round (13:09) was killed by the harness for low memory of the machine before it
  ended; its `grade.md` held no verdict. By the word of the lead (13:22) it was begun once more, at 13:22:20.
- **The verifier:** glm-5.4[1m] (codex answered its probe with its limit). **GRADE: 8 of 10.** Five findings: 1 HIGH, 4 LOW.
  M-39 and M-43 NOT MET; the other criteria MET. Of the eleven findings of round 1: ten CLOSED, 4-5 PARTLY (its sentences
  held three false clauses).
- **Tokens (bytes / 4):** the prompt 5,777 (23,108 bytes); the spec 19,001 (76,005 bytes); the verdict 1,989 (7,954 bytes);
  the coach 2,450 (9,801 bytes).
- **Read whole, then measured** (`GRADE/469/piece-4/probe-round-p4-2.log`): the five findings hold.
  - 4-12: the clauses were the tab's own, written in the fix of round 1 from a table that said otherwise: from the `a` of
    `bar` the cursor lands three columns back, for the dot is passed after the two steps. In `foo.bar baz`, from each column
    from 0 to 11: `word-previous-end` lands on 0, 0, 0, 1, 2, 2, 4, 5, 6, 6, 8, 9; `word-previous-end-WORD` on 0, 0, 0, 1,
    2, 3, 4, 5, 6, 6, 8, 9.
  - 4-13: on the empty last line of a buffer that ends with a newline, the change of the word gives `nil` and the mode stays.
  - 4-14: under `<e/>` the two deletes give `nil` and remove nothing, the two changes give `INSERT`; `text-object-region`
    gives `nil`. Under `<br>` (no slash, no closing tag) the five names give `nil`.
  - 4-15: on the first line of the buffer the three names put the cursor at (0 0) from every column before the end of its
    first WORD, and it stays there.
  - 4-16: with a snippet in the folder `text-mode`, `(snippet-list 5)` gives `(("sign" "the signature"))` in `lisp` and in
    `markdown`, and `()` in `fundamental`.
  - Two measures of the tab were wrong before they were right: the cursor was not on the line it meant (the index of the
    last line), and a call was written with one parenthesis too many.
- **The coach** (`GRADE/469/round-p4-2/COACH.md`, five lines, glm-5.4[1m]): each read against the code. Its rule for 4-12
  ("the cursor lands on the last character of a word at or before the second character before it") holds for every column of
  the table. Its examples for 4-13 and 4-15 needed a second buffer, which the row cannot make (one buffer by entry): they
  were given in the buffer of each entry instead.
- **The fix, by class** (`fix-round-p4-2.py`, in the block and in the manual alike; commit `19eda02b`):
  - where a motion back lands (4-12), both names; the first line of the buffer (4-15), three names, each with an example
    from the second character of the first line of its buffer;
  - the two changes of the word (4-13): the second case that gives `nil` is the line of the cursor when it is the last of
    the buffer, with an example on the empty line that ends the buffer;
  - a self-closing tag (4-14): the introduction and the entry, with an example (the buffer of `text-object-region` has a
    fifth line, `<p>a</p> <e/> x`);
  - `snippet-list` without a string (4-16): the sentence, and the example in a block of its own under the comment of the
    mode; the piece declares `snippet-list` in `withTheMode`.
- **After the fix:** the whole file 22 of 22 (`GRADE/469/piece-4/green-round2-1.log`); the three proofs on the changed blocks
  (`probe-textobjects-proof-r2.log`, `probe-words-comments-ghost-proof-r2.log`, `probe-snippets-proof-r2.log` and
  `probe-snippets-proof.out`): `ALL LINES GIVE WHAT THEY SAY` (the proof of the snippets learned the comment of the mode); the
  four typechecks, 0 errors (`GRADE/469/typecheck-*-p4-r2-1.log`); `tlisp.info` rebuilt: one file, 423,282 bytes.
- **Slips of the tab:** three copies of the script of the prompt were scrambled by patches cut at positions, and it was made
  again from the intact script of round 1; the typechecks were run twice by a command that threw the names of the folders
  away, and the twelve folders were read from the files the script writes and removed by their literal names.
- **The cap:** round 3 is the last of the piece under the lighter loop. If it does not give 9, nothing is graded and nothing
  lands before the word of the user.

### Round 3 — 2026-12-15 (13:59 to 14:10): the cap

- **The prompt:** `GRADE/469/round-p4-3/prompt.txt` (60 slices; `make-from-round-1.py` makes the script of the round from the
  intact script of round 1 by twenty-two asserted replacements, written as one file; `check-slices.py`: all in bounds on
  `517881a7`). The head graded: `517881a7`.
- **The verifier:** glm-5.4[1m] (codex answered its probe with its limit). **GRADE: 8 of 10.** Four findings: 2 MEDIUM, 2 LOW,
  no HIGH. M-39 and M-43 NOT MET; the other criteria MET. Of the sixteen findings of rounds 1 and 2: fifteen CLOSED, 4-5
  PARTLY (through 4-19, which concerns the word the two names change).
- **Tokens (bytes / 4):** the prompt 6,102 (24,406 bytes); the spec 19,001 (76,005 bytes); the verdict 2,321 (9,285 bytes);
  the coach: none after round 3.
- **Read whole, then measured** (`GRADE/469/piece-4/probe-round-p4-3.log`, `probe-round-p4-3b.log`): the four findings hold.
  - 4-17: with a snippet in `text-mode`, `(snippet-list "no-such-mode")` gives `(("sign" "the signature"))`;
    `(snippet-list "fundamental")` gives `()`; `(snippet-list "lisp")` gives the snippets of `lisp` then those of `text-mode`.
  - 4-18: `(major-mode-set "text-mode")` and `(major-mode-set "emacs-lisp-mode")` are the error `major-mode-set: unknown
    mode`; neither is in the list of the major modes.
  - 4-19: the change of the word gives `nil` when the cursor is on white characters and nothing but white characters follows
    them in the buffer: `x   ` at its fourth column gives `nil`, `one two ` at its third gives `INSERT` (a word follows),
    `   ; note` gives `INSERT`, `one\n   ` at the second line gives `nil`, and `x   \n` at its fourth column gives `INSERT`
    (an empty line follows). The grader had read this from `src/core/buffer.ts` and had not run it.
  - 4-20: a sentence on the condition of the example.
- **The fix** (`fix-round-p4-3.py`, in the block and in the manual alike; commit `51fc4931`): the four sentences.
- **After the fix:** the whole file 22 of 22 (`GRADE/469/piece-4/green-round3-1.log`); the three proofs on the changed blocks
  (`probe-textobjects-proof-r3.log`, `probe-snippets-proof-r3.log` and `probe-snippets-proof.out`,
  `probe-dired-occur-proof-r3.log`): `ALL LINES GIVE WHAT THEY SAY`; `tlisp.info` rebuilt: one file, 423,585 bytes. The test
  did not change.
- **THE CAP.** Three rounds gave 7, 8 and 8. Under the lighter loop nothing more is graded and nothing lands before the word
  of the user: the tab posts `MANUALS: 469 AT THE CAP 8`, asks with options, and stops. The fix of round 3 stands on the head
  and is not graded.
- **The word of the user at the cap** (2026-12-15, about 14:20, in the dialog of the tab): "One round more". A FOURTH round, an exception for this piece alone, as for piece 3: if it gives 9, the chain of the end and the landing follow; if it does not, the piece stops again and no fifth round begins.

### Round 4 — 2026-12-15 (14:23 to 14:33): the stop

- **The word of the user at the cap:** "One round more" (about 14:20, in the dialog of the tab). A fourth round, an exception
  for this piece alone.
- **The prompt:** `GRADE/469/round-p4-4/prompt.txt` (60 slices; `make-from-round-1.py`, written as one file, makes the script
  of the round from the intact script of round 1 by twenty-four asserted replacements; `check-slices.py`: all in bounds on
  `882de49b`). The head graded: `882de49b`.
- **The verifier:** glm-5.4[1m] (codex answered its probe with its limit). **GRADE: 8 of 10.** Four findings, all LOW; no
  MEDIUM, no HIGH. M-43 NOT MET; the other criteria MET. Of the twenty findings of rounds 1 to 3: nineteen CLOSED, 4-19
  closed in its listed cases (its clause was finding 2 of this round). The grader: "The distance from 9 is two sentences in
  introductions; every entry and every example I read is exact."
- **Tokens (bytes / 4):** the prompt 6,061 (24,245 bytes); the spec 19,071 (76,284 bytes); the verdict 1,465 (5,859 bytes);
  the coach: none.
- **Read whole, then measured** (`GRADE/469/piece-4/probe-round-p4-3.log`, `probe-round-p4-3b.log`, `probe-round-p4-4.log`):
  - 4-21, 4-22 and 4-23 hold; the three are sentences the fix of round 3 wrote.
  - 4-22: `x   ` with a newline after it, the cursor at its last blank, gives `INSERT`; `   ` with a newline gives `INSERT`;
    `one\n   ` with a newline gives `INSERT`; the three cases the sentence listed are exact.
  - 4-24 DOES NOT HOLD: `occur` shows its listing in any buffer, an empty one included, and with a pattern nothing matches
    (`0 matches`).
- **The fix** (`fix-round-p4-4.py`, in the block and in the manual alike; commit `fd6d21c4`): the three sentences. No
  example changed.
- **After the fix:** the whole file 22 of 22 (`GRADE/469/piece-4/green-round4-1.log`); `tlisp.info` rebuilt: one file,
  423,717 bytes. The examples did not change: the proofs of the blocks were not run again.
- **THE STOP.** By the word of the user at the cap, a fourth round below 9 ends the loop of this piece: no fifth round begins
  on the tab's own; nothing is graded and nothing lands. The tab posts `MANUALS: 469 AT THE CAP 8` and the decision is the
  user's again.
- **The word of the user after the fourth round** (2026-12-15, about 14:40, in the dialog of the tab): "One round more" again. A FIFTH round, a second exception for this piece alone, on the fix of round 4 that stands on the head: if it gives 9, the chain of the end and the landing follow; if it does not, the piece stops and the tab does not ask again.

### Round 5 — 2026-12-15 (17:11 to 17:15): THE STOP of the piece

- **The word of the user after the fourth round:** "One round more" again (about 14:40, word 17 of `MANUALS-ORDER.md`), with
  "if it does not give 9, the piece stops and the tab does not ask again".
- **The first beginning of the round (14:43) had no verdict:** the verifier was refused by the limit of five hours of GLM
  (reset 16:43); a rerun begun at 16:51 was stopped when the tab was put back on GLM (16:54). By the word of the lead (17:09)
  the round ran again, from its start, on the head `6bbbdbef` with the same prompt (sha `9d952bd75260`).
- **The verifier:** glm-5.4[1m] (codex answered its probe with its limit). **GRADE: 8 of 10.** ONE finding, LOW; no MEDIUM, no
  HIGH. M-43 NOT MET; the other criteria MET. Nineteen of the twenty-four findings judged CLOSED per the record, 4-22 PARTLY
  (through this finding), 4-24 agreed not to hold. The grader: "Nothing else that I read is wrong." It read the six
  introductions and about a third of the 50 entries, and said so.
- **Tokens (bytes / 4):** the prompt 5,940 (23,760 bytes); the spec 19,153 (76,614 bytes); the verdict 1,953 (7,814 bytes);
  the coach: none.
- **The finding, measured:** it is the tab's own log (`probe-round-p4-3.log`): `x   ` with a newline after it, the cursor at
  its last blank, gives `INSERT` — the newline follows the blanks, so something follows them. The governing clause of the
  sentence ("when nothing follows them in the buffer, a newline included") is exact; the third case of the list that the fix of
  round 4 wrote was false.
- **The fix** (`fix-round-p4-5.py` was not needed: two lines, made in one command; in the block and in the manual alike): the
  third case of the list is dropped. Commit after the whole file passes.
- **THE STOP.** Five rounds gave 7, 8, 8, 8, 8. By the word of the user, the loop of this piece ends here and the tab does not
  ask again: no sixth round begins on the tab's own, and the piece is NOT landed. The branch `docs-469-p4` stays with the text
  of the piece, every finding but none open in the text (the last one closed by this fix, ungraded). The comment on the issue
  carries the last verdict. The next row of the queue is piece 5 of #469 (48 names), on a fresh branch from the `origin/main`
  of its moment.


## Piece 5 — the build, before round 1

Piece 4 was built on `docs-469-p4` and stopped at 8 of 10 after five rounds; its section and its rounds are on that branch. Piece 5 was
begun on 2026-12-15 at about 18:00 on `docs-469-p5`, made from `main` `9a2ec15e`.

- **The commits, in order:** `a42de2c9` the Makefile `--no-split` (the patch `1d361884` of piece 4 brought over unchanged: the reference
  on `main` builds past the split size, and the committed `tlisp.info` of `main` was built into a file named `built.info` by `932552fa`,
  #490); `6c9363d0` the red rows (on the manual of `main`, 7 of the 8 new rows fail: `GRADE/469/piece-5/red-3.log`); `69e44714` the old
  entries `=`, `<` and `>` and the item Booleans of Data Types; `befca4fb` the text of the 48 entries with its `.info`, the rows and the two
  setups; `aee428eb` the section of the spec; then this section of the record.
- **The recount on `main` `9a2ec15e`:** the editor API has 469 names and 98 have no entry; piece 5 takes 48 and the 50 that stay are
  exactly the names of piece 4 (`GRADE/469/population-5.log`; the digest of the sorted names `1e266bf2…ffb9e`). The census:
  `GRADE/469/census.md`, 94 calls of the 48 names in the core and 208 in the tests.
- **The text was written by four forks**, one by group of families, under `GRADE/469/piece-5/RULES.md`, each beside its probes; the last
  probe of each family reads its block and runs every line in a fresh editor. The tab read every block: one sentence of a block was false
  (it said that `buffer-face-clear` empties the buffer) and four named a reader in words the row does not read; both were corrected
  before the splice. One probe of a fork opened `https://EXAMPLE.COM` in the browser of the machine, through `ts-open-external`: a
  guard that read the scheme in lower-case letters only. The committed examples of that name are three refusals, which start nothing.
- **Two changes in the two generic rows**, written as the first option of points 17 and 18 under Open: a private HOME for `cache-save`
  and `cache-load` (the lines piece 4 wrote), and the row of the line for a name whose value is not fixed and whose line has words
  (`shell`). The tab posted `MANUALS: WAITING FOR THE LEAD` at 02:10 on 2026-12-16; the lead answered at 01:55 by its clock: go on,
  push the two commits, round 1 by the lighter loop. The user has not been asked: the two points stay under Open.
- **The word of the lead (2026-12-16 01:55), quoted:** "Go on: round 1 of piece 5 now, by the lighter loop (bar 9, at most three rounds,
  no coach after round 1, the verifier and any coach on glm-5.4[1m]); push the two local commits under the branch name first, as the
  handoff says."
- **Notes for the chain of the end:** the reference file needs 327 seconds whole and times out under the cap of `GRADE/469/per-file.ts`
  (the cap is to be raised); one pass of the rows leaves idle shells (`zsh` ignores the `SIGTERM` of `shell-kill`: point 16 of Open)
  until the test process ends; no `zsh` was left after the runs of the tab.

## Findings — piece 5

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| 5-1 | 1 | M-54 | MEDIUM | `shell`: an example wrote the error of Bun with the program of `$SHELL` as text; the row compares that text, so it fails on a machine whose `$SHELL` is not `/bin/zsh` | fixed `ba30d2d3` |
| 5-2 | 1 | M-54 | MEDIUM | `editor-eval-tlisp`: `(buffer-text)` gave `"xone\n"`, which holds only in the buffer of the row (`one`), and the entry named no lines | fixed `ba30d2d3` |
| 5-3 | 1 | M-54 | LOW | `module-reload`: `42` in the third block holds only because the block before ran in the same editor; said in a parenthesis alone | fixed `ba30d2d3` |
| 5-4 | 1 | M-56 | LOW | `search-incremental-active-p`: 'Arguments are not read' contradicted its own error `requires 0 arguments` | fixed `ba30d2d3` |
| 5-5 | 1 | M-53 | LOW | `project-detect-root`: a second argument is not read, and the entry did not say so | fixed `ba30d2d3` |
| 5-6 | 1 | M-52 | LOW | `rg-event->hit`: `degraded-text` is given also for an offset past the end of the line, which the prose did not name (`grep-ops.ts:57-59`) | fixed `ba30d2d3` |
| 5-7 | 1 | M-54 | LOW | `cache-save`: its first example, typed in a fresh editor, empties the cache file of the reader; the examples carried no comment | fixed `ba30d2d3` |
| 5-8 | 1 | M-56 | LOW | `face-set-style`: 'a configuration that changes one leaves it changed' did not say plainly what a typed example changes | fixed `ba30d2d3` |
| 5-9 | 1 | M-53 | LOW | `buffer-set-face`: the error `the current buffer cannot hold a face` (`face-ops.ts:65`) was not named; it stood nowhere in the manual | fixed `ba30d2d3` |
| 5-10 | 2 | M-52 | LOW | `buffer-sexp-before-point`: it said "the balanced form that closes at or before the cursor"; the code gives the form whose `(` is the last at or before the cursor, read forward whole, closed or not; and it did not say that no argument is read | fixed `b908da5d` |
| 5-11 | 2 | M-53 | LOW | `comint-send`: an input is kept in the history even when nothing is written, for a program that has ended | fixed `b908da5d` |
| 5-12 | 2 | M-53 | LOW | `buffer-set-languages`: the message of a range whose elements are not a number, a number and a string was not named | fixed `b908da5d` |
| 5-13 | 2 | M-52 | LOW | `rg-event->hit`: a first match without `start`, or with one that is not a number, gives column 1 and `degraded-text`; not named | fixed `b908da5d` |
| 5-14 | 2 | M-56 | LOW | `tlisp-form-complete-p`: "nil when no form is finished" was contradicted by its own `"(+ 1 2) (+ "` => nil | fixed `b908da5d` |
| 5-15 | 2 | M-56 | LOW | `editor-eval-tlisp`: `file`, `line` and `column` are always in the diagnostic (`nil` without a file); the sentence read as if they were absent | fixed `b908da5d` |
| 5-16 | 2 | M-56 | LOW | `buffer-set-face`: the order of the checks skipped that the fifth is a string, and the buffer | fixed `b908da5d` |
| 5-17 | 2 | M-56 | LOW | `buffer-face-clear`: a double negative, written in the fix of round 1 | fixed `b908da5d` |
| 5-18 | 2 | M-54 | LOW | the four names of the case: the last block marks the buffer read-only and nothing said that the buffer of the reader stays so | fixed `b908da5d` |
| 5-19 | 2 | M-54 | LOW | `comint-history-prev` and `comint-history-next`: "it does not change the editor" stood beside a block that shows `*cat*` | fixed `b908da5d` |
| 5-20 | 3 | M-52 | MEDIUM | `comint-history-prev`: its first sentence said "the input before the last one"; the first call gives the last input, as its own example does | fixed `4191240b`, NOT graded |
| 5-21 | 3 | M-56 | LOW | five passages stood twice or three times in the manual (the script of the fix of round 2 was run again): the sentence of `module-reload` on the folder `p5` and the last sentence of the introduction of Evaluating T-Lisp three times; the clause of `rg-event->hit` on a first match without `start`, the sentence of `project-search` on the folder, and the example `(buffer-set-languages (list (list 0 0 1)))` twice | fixed `4191240b`, NOT graded |
| 5-22 | 3 | M-56 | LOW | `comint-send`: "kept whether or not it was written" is wider than the code: for a buffer that never was a comint buffer nothing is kept | fixed `4191240b`, NOT graded |
| 5-23 | 3 | M-53 | LOW | `buffer-sexp-before-point`: the error `no-current-buffer` was not named | fixed `4191240b`, NOT graded |
| 5-24 | 3 | M-53 | LOW | `module-reload` and `project-detect-root`: `nil` is accepted for `path` and for `start`; neither entry said so | fixed `4191240b`, NOT graded |
| 5-25 | 3 | M-53 | LOW | `project-search` and `project-files-walk`: the commands of the core pass them an ignores list that they refuse; the entries were silent, where `comint-run` names #500 | fixed `4191240b`, NOT graded |
| 5-26 | 3 | M-52 | LOW | `scan-visible-column`: the `](target)` of a link of markdown has no cell either; the entry named the hidden cells of `[[target|alias]]` alone | fixed `4191240b`, NOT graded |
| 5-27 | 3 | M-54 | LOW | `scan-visible-column`: its second block sets the major mode to `markdown` and did not set it back | fixed `4191240b`, NOT graded |
| 5-28 | 3 | M-54 | LOW | `comint-run`, `comint-buffer-p`, `comint-list`, `comint-process-status`, `comint-signal`: their examples leave the buffers `*sh*` and `*cat*`; the introduction did not say so | fixed `4191240b`, NOT graded |
| 5-29 | 3 | M-51 | LOW | `shell`: its one example with `cwd` passed `"."`, the working folder itself, which shows nothing of what the word does | fixed `4191240b`, NOT graded |

Under "out of this piece", not counted: the comment of the test called the private HOME a decision of the user for this piece (it is the first option of point 18); corrected in `ba30d2d3`.

## Piece 5 — the rounds

### Round 1 — 2026-12-16 (02:18 to 02:24)

- **Head:** `fe8fcfcc`. **Grader:** glm-5.4[1m] (codex answered its probe with its limit). The lighter loop holds. The prompt and its checker were made by `GRADE/469/round-p5-1/make-prompt.ts` (64 slices; `check-slices.log`: all in bounds).
- **Verdict:** M-49 MET; M-50 MET; M-51 MET; M-52 MET; M-53 MET; M-54 MET; M-55 MET; M-56 MET on the sentences the grader read; M-57 MET (record); M-58 MET (record); M-59 MET (record); M-60 MET; M-61 MET; M-62 MET; M-63 MET; M-64 MET. `GRADE: 8/10`. The whole answer: `GRADE/469/round-p5-1/grade.md`. The grader read the code of 1c only in part (the faces, comint, the case, grep and the projects by search), which it says.
- **Coach:** none (round 1 of the lighter loop).
- **Tokens (bytes / 4):** the prompt 5520 (22,080 bytes); the spec 19,912; the verdict 2,103; the coach none.
- **Classes:** (A) an example whose text depends on the machine: 5-1. (B) an example whose setup the entry does not state: 5-2, 5-3, 5-7. (C) a sentence false or not whole: 5-4, 5-6, 5-8. (D) an argument not read and not said, an error not named: 5-5, 5-9.
- **Fix:** measured first in a fresh editor (`GRADE/469/piece-5/probe-round-p5-1.log`; the error of 5-9 in `probe-faces-3.log`, the fact of 5-6 in `src/editor/api/grep-ops.ts:57-62`), then by class, in `ba30d2d3` (`GRADE/469/piece-5/fix-round-p5-1.ts`).
  - A: the line of `shell` that held the text of Bun is taken out of the examples; the prose spells the text as measured, says that it names the program of `$SHELL`, and that it is not the same on another machine.
  - B: `editor-eval-tlisp` names its lines (the marker, `one`) and the row makes them; the third block of `module-reload` says in a comment that it runs after the second in the same editor; the examples of `cache-save` say that the call replaces the file of the cache of the reader.
  - C: `search-incremental-active-p` takes no argument (one is the error `requires 0 arguments`); the offset of a match of `rg-event->hit` is refused when it is not a whole number of bytes, is negative, is past the end of the line, or falls inside a character; `face-set-style` says what an example typed in a running editor changes, and until when.
  - D: `project-detect-root` says that an argument after `start` is not read; the three names that write a face name the error of a buffer that cannot hold one, and the two that read say they give `()` there.
- **The splice after the commit:** the manual was spliced again from the blocks, into the manual of `69e44714`, the commit before the text (`splice.ts --base`). A first attempt spliced into the manual of the head, which holds the piece: 672 entries. Nothing of it was committed; the script refuses that now.
- **After the fix:** the rows of piece 5 and the three closing rows 8 of 8 (`GRADE/469/piece-5/green-round1-1.log`), before the commit of the same text.

### The decisions of the user between round 1 and round 2 — 2026-12-16 (02:41 and 02:48)

This corrects the section "Piece 5 — the build, before round 1" above, which says that the user has not been asked on the five points: three of
them are decided now, by the word of the lead (`MANUALS-ORDER.md`, words 18 and 19).

- **Point 18, the private HOME:** "Whole file private (Recommended)" (about 02:41). The reference test file runs under a private HOME for the
  WHOLE file; the list of the two names of the cache and the fence on the forms of the examples were taken out.
- **What that made necessary:** with one HOME for the file, the example of `cache-save` leaves a file of the cache there, and the "fresh" editor
  of `cache-load` finds it: the rows failed on `cache-load` (`GRADE/469/piece-5/green-whole-home-1.log`). An editor the rows make has a HOME
  of ITS OWN now, an empty folder under the private HOME of the file (`editorUnderAFreshHome`: the one door through which the rows make an
  editor). No list of names; every editor covered; each editor fresh. The rows pass again (`green-whole-home-2.log`: 8 of 8).
- **Point 15, the Testing chapter:** "Leave for later (Recommended)" (about 02:48). The six entries stay, pinned by the test; the chapter is
  rewritten in its own piece of work, issue #501. The introduction of the chapter says now which of its entries nothing defines.
- **Point 16, the shell that is not ended:** "Keep and say so (Recommended)" (about 02:48). The examples stay; the entries say so; the defect is
  issue #498, named in the entries of `shell` and `shell-kill`.
- **Points 17 and 19 were not put to the user:** they stand as their first option and are not a decision.
- **The issues the lead filed by the word of the user:** #498 (`shell-kill` ends the terminal and not its program), #499 (`read-string` asks
  nothing; named in its entry), #500 (`run-node` and `run-python` call `comint-run` with three arguments; named in the entry of
  `comint-run`), #501 (the chapter Testing Framework).

### Round 2 — 2026-12-16 (04:02 to 04:08)

- **Head:** `1f18022d` (the decisions of the user in: the whole file under a private HOME, each editor with a HOME of its own; #498, #499, #500 and #501 named in the entries). **Grader:** glm-5.4[1m] (codex at its limit).
- **Verdict:** M-49 MET; M-50 MET; M-51 MET; M-52 NOT MET (findings 1 and 2); M-53 NOT MET (findings 2, 3 and 4); M-54 MET; M-55 MET; M-56 MET on the sentences read; M-57 MET (record); M-58 MET (record); M-59 MET (record); M-60 MET; M-61 MET; M-62 MET; M-63 MET; M-64 MET. `GRADE: 8/10`. No HIGH or MEDIUM stands; the nine of round 1 are CLOSED by the grader's reading; ten LOW findings remain. The whole answer: `GRADE/469/round-p5-2/grade.md`.
- **An evidence gap the grader named, and a false sentence of the tab:** the byte-for-byte build of the `.info` was shown on `befca4fb` only, and the prompt said it was shown for `1f18022d`. Closed by a build on the head (`GRADE/469/piece-5/info-build-text-2.log`: each committed `.info` is the build of its source, one file by build); the prompt of round 3 cites that log. A number in a prompt is read from the log, never written from the round before.
- **Coach:** glm-5.4[1m], one line by finding (`GRADE/469/round-p5-2/COACH.md`), its prompt checked slice by slice (`check-coach.ts`). Its other members of the classes: `module-reload` has the same diagnostic as `editor-eval-tlisp`; the examples that change the editor of the reader and leave the change are ten entries (`buffer-faces`, `buffer-set-face`, `buffer-face-clear`, `buffer-languages`, `editor-eval-tlisp`, `buffer-top-level-form-at-point`, `markdown-vault-notes`, `module-reload`, `project-search`, and the four of the case).
- **Tokens (bytes / 4):** the prompt 5845; the spec 20245; the verdict 3148; the coach 2644.
- **Classes:** (A) a sentence narrower than the code: 5-10, 5-11, 5-13, 5-15, 5-16. (B) a sentence narrower than its own example: 5-10, 5-14. (C) a message not named: 5-12. (D) an example that changes the editor of the reader and does not say what stays: 5-18, 5-19. (E) a sentence badly written: 5-17.
- **Fix:** measured first in a fresh editor (`probe-round-p5-2c.log`, `probe-round-p5-2d.log`), then by class, in `b908da5d` (`GRADE/469/piece-5/fix-round-p5-2.ts` for six blocks, `fix-round-p5-2-comint.ts` for comint, `fix-round-p5-2h.ts` for the reader of the inputs kept).
  - A: the diagnostic of `editor-eval-tlisp` and of `module-reload` has five keys always (`file`, `line` and `column` `nil` without a file); the order of the checks of `buffer-set-face` is whole; `rg-event->hit` names a first match without `start` or with one that is not a number, and the line 1 when `line_number` is absent; `comint-send` says that what is given is kept, written or not, also after the program has ended, and a block shows it.
  - B: `tlisp-form-complete-p` gives `nil` when the text ends in a form not closed, whatever whole forms stand before; `buffer-sexp-before-point` gives the form whose parenthesis is the last at or before the cursor, read forward whole, closed or not, and reads no argument.
  - C: `buffer-set-languages` has the example of a range whose elements are not a number, a number and a string.
  - D: the last line of the block of each name of the case is `(buffer-set-read-only nil)`; the introductions of Faces and of Evaluating T-Lisp and the entries of `module-reload`, `project-search` and `markdown-vault-notes` say what their examples leave.
  - E: the parenthesis of `buffer-face-clear` is as the four others; the blocks of comint that show a comint buffer end with `(buffer-switch "a.txt")`, and the introduction says what that line does.
- **After the fix:** the rows of piece 5 and the three closing rows 8 of 8 (`GRADE/469/piece-5/green-round2-2.log`).
- **Under "out of this piece", not counted:** `project-detect-root` never looks at the root folder itself (`project-ops.ts:51`); the walk of a project skips a link that is neither a folder nor a file.

### Round 3 — 2026-12-16 (04:45 to 04:50)

- **Head:** `f3bd30d9` (the fix of round 2 in `b908da5d`; the evidence made on `b908da5d`). **Grader:** glm-5.4[1m] (codex at its limit).
- **Verdict:** M-49 MET; M-50 MET; M-51 MET (finding 10 LOW); M-52 NOT MET (finding 1); M-53 NOT MET (findings 4, 5, 6; all LOW); M-54 MET (findings 8, 9 LOW); M-55 MET; M-56 MET (findings 3 and 7 LOW); M-57 MET (record); M-58 MET (record); M-59 MET (record); M-60 MET; M-61 MET; M-62 MET; M-63 MET; M-64 MET. `GRADE: 8/10`. No HIGH; one MEDIUM; nine LOW. The nineteen findings of rounds 1 and 2 are CLOSED by the grader's reading. The whole answer: `GRADE/469/round-p5-3/grade.md`.
- **Coach:** none (the lighter loop has a coach after round 2 alone).
- **Tokens (bytes / 4):** the prompt 5907; the spec 20319; the verdict 3585.
- **Classes:** (A) a sentence false or wider than the code: 5-20, 5-22, 5-26. (B) a passage written more than once by the script of a fix: 5-21. (C) an error not named, an argument accepted and not said, a refusal the core runs into and the entry is silent on: 5-23, 5-24, 5-25. (D) an example that changes the editor of the reader and does not say what stays: 5-27, 5-28. (E) an example that shows nothing of its word: 5-29.
- **Fix (NOT graded: the piece is at its cap):** measured first in a fresh editor (`GRADE/469/piece-5/probe-round-p5-3.log`; the repeats by `duplicates.ts`), then by class, in `4191240b` (`fix-round-p5-3.ts`).
  - A: `comint-history-prev` gives the last input at its first call, and with each call the one before it; `comint-send` keeps nothing for a buffer that never was a comint buffer; `scan-visible-column` says that in a link of markdown the part `](target)` has no cell, with an example line (columns 2 to 8 of `](b.md)` are given as 9).
  - B: the five passages stand once; `duplicates.ts` finds none left but the second calls of the fork's own examples.
  - C: `buffer-sexp-before-point` names `no-current-buffer`; `module-reload` and `project-detect-root` say that `nil` stands for no path and for no start; the introduction of Grep and Projects says that two commands of the core pass an ignores list the two names refuse.
  - D: the second block of `scan-visible-column` puts the mode back in `fundamental` on its last line; the introduction of Comint Buffers says that its examples leave `*sh*` and `*cat*`.
  - E: the example of `shell` names the folder `/`, and the entry says that the examples do not show the folder.
- **After the fix:** the rows of piece 5 and the three closing rows 8 of 8 (`GRADE/469/piece-5/green-round3-1.log`).

### THE CAP — 2026-12-16 (about 04:50): three rounds gave 8, 8 and 8

The lighter loop of a documentation piece is at most three rounds. Piece 5 gave 8 of 10 at rounds 1, 2 and 3, by glm-5.4[1m]. No HIGH finding stands since round 1; the MEDIUM of round 3 (5-20) is fixed on the head, not graded. By the order the decision is the user's: the tab asks in its pane and stops (`MANUALS: 469 piece 5 AT THE CAP 8`). What stands on the head `4191240b`: the fix of the ten findings of round 3, the evidence on that head under `GRADE/469/piece-5/` (`green-p5-5.log`, `typecheck-*-p5-5.log`, `tests-p5-5.log`, `info-build-text-4.log`). The piece is NOT landed.

### THE WORD OF THE USER at the cap — 2026-12-16 (12:55): "Land it at 8"

The tab asked in its pane (the dialog `/ask-user-question`), at the cap, with three choices (one round more, stop here, land it at 8); the label the user chose, quoted: **"Land it at 8"**. So piece 5 is landed at 8, by the word of the user, with a note that says that three rounds gave 8 and what the last round named. The chain of the end follows as for every landing (the word of the user recorded in `MANUALS-ORDER.md`, word 20): the mutation run once, the full unit suite once and the sweep once behind the gate, the three criteria marked `(record)` read once, the push to `main` without force, one comment on the issue.

## Evidence — piece 5 (written once, at the end)

The landing is at 8 by the word of the user ("Land it at 8"); the chain of the end ran as for every landing. The head of the evidence is `7cfa1e91`
(the branch rebased on `main` `82a6f857`: no file of the branch was touched by main; the blobs of the manual, of its `.info`, of the Makefile and of
the test are the same before and after the rebase: `GRADE/469/piece-5/blobs-before-rebase.txt`, `blobs-after-rebase.txt`). The head that lands adds
this section alone. Each run through `GRADE/common/private-run.sh`.

- **M-57, the build of the `.info`:** `GRADE/469/piece-5/info-build-text-4.log`, on `7cfa1e91`: each committed `.info` is byte for byte the build of its
  committed source by `makeinfo --no-split` (`cmp` exits 0 for each), and each build makes one file. Of the commits of the branch that touch the manual or
  its build, none touches one and not the other (the prompt of the read: `GRADE/469/end/prompt-piece-5.txt`, made by `make-end-prompt.ts`, which checks it).
- **M-58, the fence:** red on `main` (`GRADE/469/piece-5/red-3.log`: on `9a2ec15e` with the manual of `main`, 7 of the 8 new rows fail). The mutation run,
  once, on the content of the head (`GRADE/469/mutations-p5-end-2.log`, made on `2cf900ec` before the rebase; the verdicts read from the output of each
  run by `read-mutations-end.ts`: `mutations-p5-end-2.read.log`): **19 of 19 KILLED**. The summary of the run itself calls N5 and N7 SURVIVED: the
  script expected the row of the `.info` for an entry removed while the `.info` is not rebuilt, and that row reads the `.info` alone (N8, with the rebuild, is
  killed by it). A first attempt (`mutations-p5-end-1.log`) stopped at its ninth mutation on an anchor that stood twice: no result. The proof of the private
  HOME (`home-fence-2.log`, on `1f18022d`; the test is the same since): with the test as committed the cache that stands for the user's is not touched;
  with both doors taken out, it is written under it.
- **M-59, the typechecks, the rows, the tests that read a manual:** the four typechecks, 0 lines with an error and exit 0 (`typecheck-*-p5-6.log`); the tests
  that read a manual, each file alone: 15 files; 15 pass; 0 fail or error; 0 time out (`tests-p5-5.log`; the reference file itself: 25 pass, 0 fail). The full unit suite, once, behind an open gate
  (`full-unit-p5-1.log`): 8397 pass, 1 todo, 16 fail; 8414 tests across 446 files. The failures by name
  (`GRADE/469/piece-5/fails-on-7cfa1e91.txt`): every one of the 16 is in the list of the failures `main` had before this piece
  (`GRADE/469/piece-3/fails-on-d2aa3c0f.txt`, 17); 0 is new; 1 of that list no longer fails
  (#399 door 1 — the real TUI client, the bytes of a terminal > K6: Escape and `:` sent apart are t). The gate closed after the suite (a load of 11) and the chain stopped
  before the sweep, as the rule wants; the sweep ran alone later behind an open gate (`sweep-once-p5-1.launcher.log`): 62 passed, 2 failed
  (`sweep-p5-1.log`): eval-27-eval-last-sexp-buffer.yaml, eval-47-tabs-viewport-misc.yaml, the two known on `main` at the landings before.
- **The read of the three, once** (`GRADE/469/end/piece-5.md`, by the verifier its `.verifier` names): M-57 PASS; M-58 PASS; M-59 PASS.  **EVIDENCE: PASS**.
- **What the read says beside its verdicts (its caveats, as it wrote them; they do not change it):** the red on `main` is shown with the test of `6c9363d0`, not with the test at the head (that the test at the head is red on the manual of `main` is an inference, backed by N5, N7 and N8); of the 19 mutations, three remove an entry and two change what an entry says: the 48 entries are not each mutated; the list of the failures of `main` was taken on `d2aa3c0f`, the head of piece 3, not on `82a6f857`; and the log of the build of the `.info` has no header of the wrapper (it opens no socket).
- **A slip of the tab in the chain, told as it happened:** the mutation script was started once outside the wrapper, to see whether it ran (it has no dry
  mode). It was stopped at once: two runs went without private folders, the manual stood in the state of a mutation for a moment and was put back from the
  commit, compared byte for byte; one folder of that run in the temp folder of the system was removed by its literal name. The cache of the user was not
  touched (its time of change is 28 November). The complete run was made after, through the wrapper.

## Evidence — piece 4 (written once, at the end)

The landing is at 8 by the word of the user (word 22 of `MANUALS-ORDER.md`, 2026-12-17: "Land it at 8"; five rounds gave 7, 8, 8, 8 and 8). It is a LANDING, not a round: no sixth round and no fresh read of the text; the fix of round 5, ungraded, is the text that lands. The head of the evidence is `76ac575e`: it holds the branch rebased on `main`, the test of piece 4 merged once with the test of main, the spec at its landing and the record in the order of its pieces; between that head and this section there are 2 commits, in `docs/specs/SPEC-469-tlisp-reference-complete.md` only (`44114eaa`: docs(specs): SPEC-469 — the evidence of M-44 names the script of the landing and that of the rounds; `af795775`: docs(specs): SPEC-469 — the evidence of M-45 names the commit the red run was made on), and then the commit that writes this section. No file outside `docs/specs/` differs between `76ac575e` and the head that lands. Each run through `GRADE/common/private-run.sh`, in the worktree of its own (`tmax.wt-manuals-p4`).

- **The rebase (told as it went).** The branch `docs-469-p4` (`90adf8d9`, nineteen commits on `ec0f9ec9`) was rebased on `main` `445cf170` (a hundred commits further). The manual merged by itself; `tlisp.info` was built again after each commit that touches the manual, never merged by hand. The spec and the record take both sides where they differ (the driver `union` of git), and the passages of piece 4 were set before those of piece 5. A FIRST rebase lost every passage of piece 4 in the spec and the record: an option of the command that continued it turned that driver into "keep the side of main", eleven commits were replayed empty, and no stop said so. It was read before anything was pushed; the branch was put back to its commit on GitHub (`90adf8d9`) and rebased again with a witness after each commit (every line the commit of the branch adds to the spec or to the record must be a line of the file after the commit replayed). The witness held at 16 commits and STOPPED at one, the replay of `a316635f`, now `29b48004` (`rebase.log`, line 39: the commit of the branch adds 194 lines to the spec, the commit replayed 191). Measured at the landing (`GRADE/469/piece-4/witness-a316635f.ts`, its output `witness-a316635f.log`): of the lines of that commit which are not empty — 173 in the spec and 37 in the record — the files AT the replay hold every one (0 and 0 missing); the difference of the witness is one line not empty and two empty ones in the diff of the spec (173 against 172; empty lines counted, 194 against 191), and none in the record. No passage was lost. The script of the witness itself FAILED at its first run (the replay of `80704665`, now `60046a28`; `rebase.log`, line 16: it read no name of a commit on the last line of the file of the state of the rebase); that commit touches one file, `test/unit/tlisp-reference-469.test.ts`, so the witness by lines has nothing to compare there; the rebase went on. At three stops of both rebases the test file conflicted: it was merged once, by `GRADE/469/piece-4/merge-the-test.ts` (the setups of piece 5 kept: the whole file under a private HOME, each editor with a HOME of its own; the setup of the major mode of piece 4 kept; the list `NOT_LANDED` emptied). The commits of the branch were renamed by the rebase: 80704665 is now 60046a28; e8059b05 is now da68ac44; a316635f is now 29b48004; 1778016b is now 37e952ad; 3922622a is now a4eb06a0; ae5bc716 is now 8fd60983; f984bb98 is now 93f8ded4; 19eda02b is now 8675b68f; 517881a7 is now 36befbde; 51fc4931 is now bcef5ff8; 478d364b is now 33deba6e; 713724db is now b08582e4; 882de49b is now 50240bd1; fd6d21c4 is now d2f1b7cc; 55c35efc is now 724ef938; 6bbbdbef is now 29eb944c; 6bafaa0b is now 66101835; 90adf8d9 is now 1a3f2a37. The commit of the Makefile (`1d361884`) was skipped: its patch was already on main.
- **M-44, the build of the `.info` (read PASS):** on `76ac575e`, each committed `.info` is byte for byte the build of its committed source by `makeinfo --no-split`, and each build makes one file (`GRADE/469/piece-4/info-end1.log`: tlisp.info: byte for byte the build of tlisp.texinfo (516374 bytes); tmax.info: byte for byte the build of tmax.texinfo (82037 bytes); split files made by the build: 0). At each commit of the rebase that touches the manual, the `.info` of the commit is the build of the manual of that commit (`GRADE/469/piece-4/rebase.log`, the lines of `after-each-commit`).
- **M-45, the fence (read PASS):** red before the entries (`GRADE/469/piece-4/red-1.log`, in the worktree `tmax.wt-manuals`: on `1d361884`, with the manual without them, 5 of 22 rows fail, the 5 rows of piece 4). The mutation run, ONCE at the landing, on the content of the head (`GRADE/469/piece-4/mutations-end-1.log`; the verdicts read from the output of each run, under `mutations-end/<id>.log`): **EVERY MUTATION WAS KILLED, 6 of 6**; the witness with no change: 8 pass, 0 fail — five rows of piece 4 and three that close the lists (the describe of line 1808 of the test holds three rows; the description of the witness AS THE LOG PRINTS IT says "the two rows that close the lists", a wrong word of the script, corrected in the script after the read of 05:51 and left in the log, which is as it was run). 6 mutations over 5 rows (17 carries two), one at least by row: M1: the entry of text-object-region is removed — 5 rows fail [row 17 (one entry by name)]; M2: the entry of word-end-WORD stands twice — 1 row fails [row 17 (exactly one entry)]; M3: the line of dired-mark-rows names an argument the code does not read — 1 row fails [row 18 (the line of an entry)]; M4: the first expectation of the entry of text-object-region says another value — 2 rows fail [row 19 (an example gives what the code does not give)]; M5: the entry of occur-set-source is set under the node Macro System, which is not a node of the Editor API — 1 row fails [row 20 (where the entry stands)]; M6: the entry of change-inner-word is removed and tlisp.info is built again — 6 rows fail [row 21 (the .info names each function once)]. The four files are back to their bytes after each run (the script compares them).
- **M-46, the typechecks, the rows, the tests that read the manual (read PASS):** the four typechecks: no line of error in their logs and exit 0 each (`GRADE/469/piece-4/typecheck-*-end1.log`). The test of the reference ALONE on `76ac575e`, with the merge of the test: 30 pass, 0 fail, 204.93 s (`GRADE/469/piece-4/alone-tlisp-reference-469-end1.log`). The 20 files of `test/` that read a manual or its `.info`, EACH ALONE, one after the other (`alone-end1.table`; the log of each `alone-<file>-end1.log`): 20 files, 403 tests, 403 pass, 0 fail; every file exits 0. (A first attempt ran the 20 files TOGETHER, one run (`readers-end1.log`, on `76ac575e`, begun 2026-12-16T19:29:05Z as the first line of its log says): the tab stopped it, and its last line is `# exit 137`; its summary was never written. 5 rows say `(fail)` in that log, all of pieces 1, 2, 3 and none of piece 4: 3 with a line that says a limit of time (240 s, 300 s, 300 s); 1 with an error of a folder gone (an `ENOENT … chdir` on a private folder of a row); and 1 (the checked lines of piece 3) with 4 lines that say a request "does not wait" and 6 lines whose value is another than the entry says (6 lines on 4 forms: `confirmation-pending`: the entry says `(1 2)`, the code gave `()` (line 72); `length (confirmation-pending)`: the entry says `2`, the code gave `0` (line 73); `confirmation-pending`: the entry says `(1 2)`, the code gave `()` (line 76); `confirmation-cancel 1`: the entry says `t`, the code gave `nil` (line 77); `confirmation-pending`: the entry says `(2)`, the code gave `()` (line 78); `confirmation-cancel 2`: the entry says `t`, the code gave `nil` (line 79); lines 72 to 79 of the log) — on the names confirmation-handler-register, confirmation-pending, confirmation-cancel. So that log DOES speak of examples of the manual. What M-46 names is measured elsewhere: the run of each file alone and the suite, where no row of the reference fails. **So the cause of those lines is NOT ESTABLISHED**: not by that log, and not by the probe below. The code of the test shows a way it can happen, A READING AND NOT A MEASURE: the service of the confirmations is one for the process, and each probe of one of its eight names puts it back to its start when the probe ends (`resetTheService` in `test/unit/tlisp-reference-469.test.ts`); and, BY SUPPOSITION AND NOT BY MEASURE, a row that went past its limit of time is not stopped by the runner and ends later, beside the row that runs then; if both hold, the end of a late probe of the service can take away the request of the row in front. Whether rows did overlap in that run is not measured. A PROBE tried to measure it (a first probe, with `-t "piece 3, buffers" --timeout 3000`, chose five rows: 5 pass, 0 fail, 0 row past its limit, in 35.99 s; its log gives no time by row, so it says nothing of how long a row took, and as no row went past a limit it measures nothing; `probe-timeout-3s.log`. An attempt on the whole file began at 05:14:25 beside a run of tests of another tab — the gate said CLOSED, and the tab had cut the output of the gate to two lines and did not read it — and the tab stopped it: `probe-timeout-3s-all.log`, 3 lines, no result. Then `GRADE/469/piece-4/probe-3s-end1.log`, the script `probe-3s.sh`: the file of the reference ALONE, with a limit of 3 s by row, so that rows go past their limit and keep running beside the next; begun at 2026-12-16T21:32:26Z as the first line of its log says, after the gate opened at 05:32:26, at a load of 9.28, 67 looks; on `af795775`, which differs from `76ac575e` in the spec alone): **the probe measured nothing**: 30 pass, 0 fail, 0 row past a limit, no line of that kind. The option of the command line cuts no limit that a row declares itself (4 places in the test declare one, the last argument: 120 s, 240 s, 300 s, 300 s; 2 of them, at lines 1498 and 1766, stand in the row-maker `rowsOfAPiece`, which is called once by piece (4 calls), so 10 rows carry a declared limit), and no row went past a limit in that run. It does not say whether rows ran beside one another: it was to make rows go past a limit, and it made none. It ran beside a run of tests of another tab that began in the same second (pid 1836, at 05:32:26, as the gate of the end of the script lists it). What is recorded is that much: the starts in one second, and that the gate of the probe at its last look before the run said "load 9.28, open" and named no run (`probe-3s-end1.gate`); what the gate of the other tab saw is not recorded. It took 833.86 s, where the run of the same file in the chain above took 204.93 s. A probe that would make rows overlap needs a copy of the test with its limits cut, in the tree: it was not made — the landing changes no file for it — and the point goes to the lead, in the note of the landing.) The full unit suite, once, behind the gate (the gate opened at 03:54:58 after 0 looks, at a load of 5.03; `full-unit-end1.log`): 8,485 pass, 17 fail, 1 todo; 8,503 tests across 450 files, 991.45 s. **The failures by name** (`GRADE/469/piece-4/fails-on-76ac575e.txt`, 17 rows) **against those of the tree of main** (`fails-on-main.txt`, 20 rows: the suite of the tree of `main` with docs only, begun 2026-12-16T17:49:25Z as the first line of its log says: 8,477 pass, 8,498 tests): **0 is new; 3 of that list no longer fail (the rows of #426 and #428 that drive a real terminal, which went past their limit of time in the run of main).** No row of the test of the reference fails. The sweep behind the gate: the FIRST run (the gate opened at 04:12:11 after 8 looks, at a load of 9.70; `sweep-end1.log`) gave 61 passed, 3 failed (452.32 s): eval-27-eval-last-sexp-buffer.yaml, eval-47-tabs-viewport-misc.yaml, embedded-save.tmax-use.ts. The third, `embedded-save.tmax-use.ts`, failed so: "✗ embedded editor :w writes a NEW file to disk (BUG-58): did not reach normal mode within 3000ms". The cause is not established by that log (the tab had read a load of 140 with `uptime` at 04:13, a reading and not a log). So the sweep ran AGAIN, once, behind the gate (the gate opened at 04:35:19 after 154 looks, at a load of 9.92; `GRADE/469/piece-4/rest.launcher.log`; `sweep-end2.log`): **62 passed, 2 failed (370.73 s): eval-27-eval-last-sexp-buffer.yaml, eval-47-tabs-viewport-misc.yaml** — the two known on main at the landings before; `embedded-save.tmax-use.ts` passed there, in 4.31 s (its line PASS in `sweep-end2.log`).
- **The read of the three, once** (`GRADE/469/piece-4/read-round-end1g/grade.md`, by codex): M-44 PASS; M-45 PASS; M-46 PASS. **EVIDENCE: PASS**. The criteria were judged from these lines, as word 22 says: no fresh read of the text was made.
- **The note of the landing:** the fix of round 5 of piece 4 (one finding, in the entry of a name of the ghost text and in the block alike) was not graded; the text lands as it stood on `90adf8d9`. Points 17 and 19 of Open are decided by word 24 ("Keep as built"): the spec carries their lines. The comment on the issue is written from this section after the push; #469 closes: its five pieces are on `main`, and the list `NOT_LANDED` of the test is empty. One point goes to the lead, out of this piece: a run of the twenty files that read the manual TOGETHER, under a heavy load, gave lines of another value in the examples of piece 3 beside three rows past their limit of time (M-46 above); the cause is not established. By supposition and not by measure, a row of the test of the reference that goes past its limit of time is not stopped and ends beside the next row; the service of the confirmations is one for the process (a reading of the test): whether a run together can give a wrong verdict on the manual that way is for the lead to decide (a proposal, not a change of this landing).
