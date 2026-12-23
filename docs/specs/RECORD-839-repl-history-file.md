# RECORD-839-repl-history-file — the record of the run of a history of the REPL kept across sessions (#839, piece 3, item 3)

The history of the rounds of `SPEC-839-repl-history-file.md`. A section is added after each round, and
a line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round before, and the table of
findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|

## Measured before round 1

Every line was measured on 2026-12-24 between 06:31 and 06:42 by the tab
`work-839-lisp-environment` (LISPENV839), on main `21b450f3` (the base of the branch): NO file of
`src/` was changed. The probes are under `GRADE/839/probes-p3i3/`: `probe-a.test.ts` and
`probe-b.test.ts` (the editor of the process, each editor under a private HOME of its own, run by
`GRADE/839/one.ts`) and `probe-c.ts` (a real daemon of the tree, started from its source
`src/main.ts --daemon`, a private socket, TMPDIR and HOME). A log is never written over, so each run
of a probe has its own log under `GRADE/839/logs/`: `p3i3-probe-a-1.log`; `p3i3-probe-b-1.log`,
`-2.log`; `p3i3-probe-c-1.log` to `-4.log`. What a run before the last taught is in M-16.

- **M-1 — what a session is (`p3i3-probe-c-4.log`).** A daemon started from the source (pid 78047,
  started 06:41:25): three inputs typed by keys on the socket and one by keys in the REAL
  client; the client is stopped: the daemon answers the ping, `--status` says `frames: 0`, and in that
  daemon `Up` gives the input typed in the client that left. So the daemon lives when its client goes,
  and the history crosses the client inside one daemon. The daemon ends by `--stop` (the ping answers
  false after it; its process leaves the table). The code says the same: a shutdown is scheduled at
  the request `shutdown` (`src/server/rpc/handlers/lifecycle.ts`), and at the signal of a quit
  (`handlers/editing.ts`, two places); never at the exit of a client. A session is a daemon.
- **M-2 — what the workspace brings back, and the defect on main (`p3i3-probe-c-4.log`).** After
  `(workspace-save)` the file `~/.config/tmax/workspaces/default.json` (5,554 bytes; 5,713 at the
  end of the daemon) holds an entry `{"name":"*tlisp-repl*","content":"TLISP> (+ 1 2)\n=> 3\n…",
  "majorMode":"tlisp-repl-mode","fixedLines":8,…,"faces":[…]}`: the whole transcript with its mode and
  its colours. In a NEW daemon on the same HOME: `*tlisp-repl*` is among the buffers, the current
  one, in the state `normal`, its mode `tlisp-repl-mode`, its text the whole transcript; `(tlisp-repl)`
  opens it in the insert state; `Up` gives nothing (the last line stays `TLISP> `), `Up` again nothing;
  `M-r`: the status says `The history of the REPL is empty: evaluate a form at its prompt first`. No
  file of a history is anywhere under the HOME at the end of either session.
- **M-3 — the folder of the configuration and the doors of files (`p3i3-probe-a-1.log`, A3;
  `p3i3-probe-c-4.log`, C1).** A daemon makes `~/.config/tmax/` at its start, with `messages.log`
  (732 bytes) and `workspaces/default.json` (472 bytes) before anything is typed. The editor of a test
  (a `MockFileSystem`) has no `~/.config`: `file-exists-p` answers false and an append fails with
  `append-file: ENOENT: no such file or directory, open '…/.config/tmax/tlisp-repl-history'`.
  `(mkdir "~/.config/tmax")` answers `Created directory ~/.config/tmax` and makes every folder that
  is not there (`~/.config/deep/er` is made by one call); called again it answers `mkdir:
  ~/.config/tmax already exists`, which is a string, not an error. After it an append lands on the
  disk on both paths (the file read `x\ny\n`), `read-file-content` reads it, and answers nil for a
  file that is not there and for a folder. A folder in the place of the file: `append-file: EISDIR:
  illegal operation on a directory, open '…'` on both paths, the same for `write-file-content`.
- **M-4 — the doors of JSON (`p3i3-probe-a-1.log`, A1).** `json-encode` gives the text of JSON with
  its escapes; `json-read-from-string` gives back the simple strings and answers nil for every string
  that holds an escape: a newline, a quote, a backslash, a tab (`"a\nb"` comes back as nil). `(json-
  read-from-string "[]")` gives an empty list that is `null` to `null`. JSON is no format for an input
  of several lines on this head. For its own issue.
- **M-5 — the format (`p3i3-probe-b-2.log`, B2 and B3).** Ten inputs built by the reader of T-Lisp
  (never by an escape typed in the probe): `(hex-encode …)` then `(hex-decode …)` gives the same
  string (`equal` in T-Lisp: true ten times): an input of three lines, a quote, a backslash, two
  backslashes, a backslash and `n`, a tab, `é ♥`, an input that begins and ends with a newline,
  spaces at both ends. `hex-decode` refuses `"6"`, `"zz"`, `"6G"` (`hex-decode: invalid hex
  string`) and an upper-case line; `regexp-test "^([0-9a-f]{2})+$"` takes `6162` and `61a`, refuses
  `""`, `6G`, `616` and `061`. The reader of the prototype (split on the newline; a text that does
  not end with a newline loses its last line; a line is decoded only when the test takes it; what is
  not a string is dropped) answers: a file that is not there `()`, an empty file `()`, two inputs
  `("(+ 1 2)" "(car 1)")` (the oldest first), an input of three lines whole, a last line cut
  `("(+ 1 2)")`, a last line of one digit the same, a line a person wrote between two good ones
  dropped alone, an odd line, an empty line and an upper-case line each dropped alone, and an empty
  line written where nobody writes one dropped. In the run 1 (`-1.log`) the test of a line took
  `616`, which `hex-decode` then refused: the whole read answered the error. The count of digits is
  asked even since.
- **M-6 — the time (`p3i3-probe-b-2.log`, B3; `p3i3-probe-a-1.log`, A5).** Read, decode, reverse and
  keep the newest 1,000, five runs: 1,000 inputs (54,560 bytes on the disk) 11, 8, 7, 7, 7 ms;
  10,000 inputs (585,560 bytes) 136, 54, 73, 52, 74 ms; 100,000 inputs (6,255,560 bytes) 779, 790,
  643, 632, 717 ms. One append: 0 ms at each of 20 runs on the path of sync; 2, 0, 1, 0, 3, … ms on
  the path of async (at most 3). The table of the search (`tlisp-repl-history-table`), three runs by
  ask: over 1,000 inputs 13, 7, 6 ms and 4, 3, 4 ms; over 10,000 inputs 201, 210, 116 ms and 226, 97,
  175 ms. The row of the time is red in its log by the limit of 5 s of a row alone; every line of it
  is printed before. Another tab held the lock of the machine in these minutes (the engine tab, its
  unit suite, then its sweep): the numbers are read as orders of size.
- **M-7 — a door of file that fails inside a `condition-case` (`p3i3-probe-b-2.log`, B1).** With the
  clause `(error (the-message) …)`: the append onto a folder that is not there and onto a file that is
  a folder are caught on the path of sync and on the path of async, the handler receives the message
  (`append-file: ENOENT: …`, `append-file: EISDIR: …`), and `editor-set-status` inside the handler
  stands after it. Without the guard the evaluation answers the error (`LEFT: append-file: EISDIR…`).
  In the run 1 the clause was written `(error (concat "CAUGHT: " err))`, the shape of Emacs: here the
  second element of a clause is the list of the variables that receive the message, so the symbols of
  that list were bound and the body was empty: it answered nil (`evaluator.ts`, `evalConditionCase`).
  The tree writes `(condition-case nil (read-file-content path) (error () nil))`
  (`adw/run.tlisp:271`).
- **M-8 — the names of the functions (`p3i3-probe-a-1.log`, A2; `p3i3-probe-b-2.log`, B2).**
  `split-string`, `nthcdr`, `butlast`, `seq-take`, `take`, `subseq` and `file-name-directory` answer
  `Undefined symbol` in the editor. `string-join` takes the separator and THEN the list
  (`string-join requires separator string and list` in the other order), and puts no separator after
  the last (`(length (string-join "\n" (list "a" "b")))` is 3). `string-split "a\nb\n" "\n"` gives
  `("a" "b" "")`; of `""` gives `("")`. `(list-slice l 0 n)` gives the first n, fewer when the list is
  shorter, and `()` for n = 0. `(reverse (list))` is `()`. `(last l)` gives its last element.
- **M-9 — on main, in the editor of the process (`p3i3-probe-a-1.log`, A4).** Two inputs at the
  prompt, `Up` gives the newest; under the private HOME no file was made. A second editor (a new
  session) with the same HOME: before the REPL is opened the buffers are those of the start; after
  `(tlisp-repl)` the buffer is `TLISP> ` alone; `Up` gives nothing; the history of the module is `()`.
- **M-10 — the keys.** `git diff 21b450f3..HEAD -- src` adds no line of `key-bind`: the piece binds
  no key. `Up`, `Down`, `M-p`, `M-n` and `M-r` are those of items 1 and 2, landed, each measured in a
  real client there; the rows of the real client of this piece press `Up` and `M-r` in the new
  session (C-9).
- **M-11 — the idiom of a setting (`src/tlisp/core/commands/shell.tlisp`, lines 34 to 50).** "a
  variable of a module is read from outside it by its qualified name and is not set from outside it,
  so each has a function to set it (from an init file: `(editor/commands/shell/terminal-view-set-
  scroll-keys "...")`)": `terminal-view-history-limit` is a `defvar` with a docstring, and
  `terminal-view-set-history-limit` is an exported function that assigns it. Both setters are in the
  list of the callables of `command-docstrings-429.test.ts` (its line 90) and are in no key table.
- **M-12 — the files around (`rg -l 'tlisp-repl' test/unit`: 19 lines).** 19 files under `test/unit`
  name the module (the census of the spec first said 17, the count of item 2: corrected). Eight call
  `(tlisp-repl)`. Four evaluate at the prompt, or recall, in the editor of the process without a HOME
  of their own: `tlisp-repl-393.test.ts` (`keys("\r")` at the prompt: 25 rows), `repl-colour-490.test.ts`
  (`keys(form + "\r")`: 33 rows), `repl-completion-839.test.ts` (18 rows: characters and Tab at the
  prompt), `repl-history-839.test.ts` (25 rows). The others use `SPC l l`, the mode, the page of a
  mode or a buffer by name. The three files of the real client (`repl-completion-client-839`,
  `repl-history-client-839`, and `scratch-buffer-805` for its own reasons) make a HOME of their own.
  After the piece every input at the prompt is a line under HOME: a file without a HOME of its own
  would read in a new editor what the files before it wrote. Two playbooks name the REPL
  (`tmax-use/playbooks/tlisp-repl.yaml`: `SPC l l` and an evaluation by eval; `reload-module.yaml`).
- **M-13 — what the handoff named and this tab did not measure.** "is a session a daemon or a
  workspace": a daemon (M-1); a workspace named by a person is another question (the rows switch no
  workspace). The time to read 10,000 inputs is measured in the editor of the process, not through
  the socket of a daemon.
- **M-14 — the choices the measures made, and why.** (1) The file, not the workspace (Q-L): the
  transcript comes back by the workspace and the history does not (M-2); the history would be read
  again out of the text of the buffer. (2) Hexadecimal (Q-M): JSON cannot be read back (M-4); a rule
  of escape would be written for one file. (3) 1,000 inputs (Q-P): 7 ms and 4 to 13 ms an ask against
  52 to 136 ms and 97 to 226 ms for 10,000 (M-6). (4) The append at each input (Q-N): no door tells a
  module that the daemon ends, and one append costs at most 3 ms. (5) The cut reads the FILE again:
  a cut written from the memory of one editor would drop the lines another editor appended (Q-R).
  (6) The folder is asked for before each append (`mkdir`): an editor without a daemon has none (M-3).
  (7) Two setters exported (Q-S): the idiom of the tree for a setting (M-11).
- **M-15 — the settings and the rows.** A row sets the length through the exported setter of the
  module, never through the registry of the modules (the rule of items 1 and 2 for the history
  itself): the setter is the door a person has.
- **M-16 — slips of the tab, named so that none is read as a defect of the editor.** (1) The tests of
  the probes wrote the names of their twelve private folders into a file ONE folder above the
  worktree (`…/typescript/.private-folders-of-839.txt`: the path to the root went one folder too far):
  the lines were copied into the file of the tab and the stray file was removed by its exact literal
  name, in a command of its own, after it was read. (2) A patch typed on one line with nested quotes
  was refused by the check of the harness (it removed nothing): the file was rewritten whole. (3) The
  clause of a `condition-case` in the shape of Emacs (M-7). (4) The test of a line of hex without its
  even count (M-5). (5) The defuns of a row used in the editor of another row (each row has its own
  editor): `Undefined symbol: zz-read` in the run 1 of B3. (6) `takeKeys()` of the helper of the real
  client asks for the cursor at line 1, column 1: at the prompt of the REPL (line 7) it threw (`the
  client of the test never took a key`, `p3i3-probe-c-2.log`); the probe waits instead. (7)
  `(buffer-text "*tlisp-repl*")` and a listing whose names ended with their size: the run 3 of the
  probe C stopped at the first and printed no file at the second. (8) A daemon not waited for stays
  in the table as `<defunct>`: the last run reaps it. (9) "17 files" (M-12).
