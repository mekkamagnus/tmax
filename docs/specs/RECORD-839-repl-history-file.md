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
| F-1 | 1 | none (C-8, beside its words) | MINOR | The folder of the file by default is named by a literal and made whatever file is set; the row of another path reads only that the file by default is absent | fixed at the bar (round 1): the folder is made for the file by default alone, inside the guard; the row reads that the folder by default is not made |
| F-2 | 1 | C-7 (a case the criterion does not name) | MINOR | `mkdir` stands outside the guard: a folder that cannot be made is caught by nothing and said by no status line; no row reads that path | fixed at the bar (round 1): asked for inside the guard; a row replaces the door `mkdir` by one that answers an error |
| F-3 | 1 | C-8 | MINOR | The reading at the end of the module runs at every load: a module loaded again sets the history from the file, and with a file that is nil or cannot be read the inputs of the session are lost from the memory | fixed at the bar (round 1): it runs only when the history is empty; a row loads the module again |
| F-4 | 1 | C-1, C-5 (the rows) | MINOR | No row makes a new editor recall an input of several lines from the file; `Up` on an empty file and on a file that is not text is not read | fixed at the bar (round 1): both are read |
| F-5 | 1 | C-10 (text) | MINOR | Five comments added by the piece say the rule of the first build ("a new editor reads it at its first need") | fixed at the bar (round 1): they say the rule since `43b0d63d` |
| F-6 | 1 | none (a line of the record, M-28 (4)) | MINOR | M-28 says nothing of the rest of the receipt of `scratch-buffer-805`: the runner ended six processes and warned that three were not signalled by pid | fixed at the bar (round 1): the nine numbers of the three logs were read in the table (none there) |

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
- **M-17 — the rows and their red (06:50 to 07:11).** The files are `test/unit/repl-history-file-839.test.ts`
  (the editor of the process) and `test/unit/repl-history-file-client-839.test.ts` (the real client); every row
  of the process has a HOME of its own (a new helper, `test/helpers/private-home.ts`), and a limit of 60 s of its
  own. `p3i3-red-first-1.log` (06:50, the worktree on the tree of main: the head `c2a2818d` is main and the spec
  alone, no file of `src` changed): 24 rows, 23 red and one PASS — the row of the file set to nil, which read
  nothing that told the setting had taken effect (no witness); three rows were red by the limit of 5 s of a row
  alone, with the sweep of the engine tab on the machine (`C-2 M-p and M-n`, `C-3 the session goes on`,
  `C-5 a line a person wrote`): not the red of the defect. `p3i3-red-first-2.log` (06:54: each row with its limit
  and the row without witness with one): 24 rows, 24 red, none by time. By the reason of each, read from the log by
  `GRADE/839/count-red-i3.ts` and by hand for the nine that compare a list: 7 rows meet NO FILE where the row
  expects its lines (`lines()` answers null: four of C-1, the witness of the first row of C-2, the two of C-3);
  2 read the file as it was (an empty file, a file that is not text: no line was appended); 1 finds the two
  setters among no callables; 3 read an empty prompt where an input of the file should stand (M-p and M-n; the row
  of the file read once; the row of another path); 5 find no search open, the history empty; 4 find a name that
  does not exist (`tlisp-repl-set-history-size` twice, `tlisp-repl-history-size`, `tlisp-repl-history-file`); 1
  reads the mode `insert` where the search should be open; 1 reads `Welcome to tmax` where the status should say
  that the history was not written.
  `p3i3-red-first-client-1.log` (06:56) and `-2.log` (06:57): 2 rows, then 3, all red — one by `Up` that leaves
  `TLISP> ` for 15 s in a new daemon and a new client (the row of a file written by hand, as a session before
  leaves it), two by a file that is not there (the second at the witness of its own setup).
  Two rows were added or strengthened after that red, and each ran on the CLONE of main `/tmp/l839m/m` at
  `21b450f3` with the helper and the file of rows copied in: `p3i3-red-first-3.log` (07:08: the whole file, 25
  rows, 25 red, none by time; the row of the manual is red by its text: the five sentences it asks for are
  absent), `p3i3-red-first-4.log` (07:11: the row of a file set to nil where no file is there, red
  `Undefined symbol: editor/commands/tlisp-repl/tlisp-repl-history-file`). The copies were removed from the clone
  by their literal names after each run; `git -C /tmp/l839m/m status --short` is empty. The rows are 29: 26 in
  the editor of the process and 3 through the real client.
- **M-18 — what the rows taught the build, in their order (06:59 to 07:12).** (1) `p3i3-rows-1.log` (06:59): 20
  pass, 4 fail. The three rows of the init file were red because the ROWS wrote the init file on the disk: the
  editor reads it through the file system it is GIVEN (`binding-runtime.ts`, `loadInitFile`;
  `init-file.test.ts` seeds a `MockFileSystem`), and the core bindings are loaded before the init file
  (`editor.ts`, `start`). The fourth was the row of the cut, which asked the list for the six inputs of the
  session where the criterion says that the history holds at most the length: the editor was right.
  (2) `p3i3-rows-2.log` (07:01): 24 pass. `p3i3-rows-client-1.log` (07:01): 3 pass, at the first run of the real
  client. (3) The list of mutants, written next, showed two calls no key could tell apart: the recall asked the
  reader of the history twice (it binds it once since), and the accept of the search needed no call (it reads
  the variable as item 2 wrote it). A row of the manual and of the page of the mode was added (C-10 had none),
  and two rows read what the code does (the list after a cut; no folder made when the file is nil).
  (4) `p3i3-rows-3.log` (07:10): 23 pass, 2 fail, both faults of the ROWS: the built `tmax.info` breaks its
  lines and closes a path with an apostrophe (the row folds both sides before it compares), and the row of the
  file set to nil asked that no folder of the configuration was made after making it itself (it writes the file
  by hand first): that reading went to a row of its own, where nothing is there before.
  (5) `p3i3-rows-4.log` (07:12): 26 pass. No fault of the CODE was found by a row.
- **M-19 — the inventories, the files around, and the typechecks on the built tree (07:02 to 07:45).** (1)
  `p3i3-inventories-1.log`: `command-docstrings-429` 21 pass, 2 fail (S-4: 1780 received for 1778 expected; S-3: the list
  of the callables); `tlisp-repl-393` 24 pass, 1 fail (1780 for 1778). The probe D reads the order from the editor
  (`p3i3-probe-d-2.log`; its run 1 is red by the reader of the probe itself): the callables are 1780 and the commands
  288, and the two setters stand after `tlisp-repl-resume`. The two files are updated (1780; `OF_839_P3I3`).
  (2) `p3i3-neighbours-a-1.log` (10 files): 8 green — `manual-mode-keys-470` 6, `description-rules-447` 15,
  `apropos` 6, `special-forms-428` 19, `eval-435` 20, `symbols-436` 26, `list-library-438` 34, `idioms-437` 34.
  `tlisp-reference-469` was ended BY THE LIMIT of 10 minutes of the runner (6 pass and 0 fail before it; its rows took
  282 s and 117 s): a slow file under a load, which names neither the module nor the manual of the editor (`rg -c`
  answers nothing): it is no neighbour of this piece and was put in the list by hand. `help-pages-445.test.ts` does not
  exist: a name guessed; the file is `mode-page-445`.
  (3) `p3i3-neighbours-b-1.log` (17 files): 14 green — `ranges-travel-495` 18, `reload-module-406` 16,
  `repl-completion-839` 18, `repl-completion-client-839` 10, `scratch-buffer-805` 8 (the runner ended the processes
  its leader left behind, as on main: for #805), `workspace-major-mode-496` 8, `workspace-major-mode-live-496` 8,
  `editor-api-registry` 12, `chore44-baseline-inventory` 7, `interactive-spec-839` 17, `minibuffer-input` 7,
  `completion-at-point-807` 46, `keymap-ops` 8, `tlisp-completion-framework` 2. Three red: `fixed-lines-393` ended
  BY THE LIMIT of 10 minutes (2 pass before it, of 229 s and 230 s each); `repl-colour-490` 37 pass, 1 fail (C-2 the
  capture, at 5,120 ms); `mode-page-445` 28 pass, 11 fail (each at 5.5 to 14 s). The status of the lock was read at
  06:44 (the sweep of the engine tab, taken at 06:39:09) and at 07:46 (its unit suite, taken at 07:37:23); the load
  of the machine read 80 at 07:46: a red by time under a load is read again, alone on both trees, before it is called anything (M-21).
  (4) The typechecks (`typecheck-*-p3i3-rows.log`, 07:15 to 07:20): `src` exit 0; `test` exit 2; the whole exit 2 —
  every error in the file of rows of this piece and of one kind (`path()` of the helper typed `string | undefined`).
  The helper corrected: `typecheck-*-p3i3-rows-2.log` (07:28): `src`, `test` and the whole exit 0, 0 errors each. The
  tree they read is the tree of the two commits that follow (`116732ca`, `321d4d4c`: no tracked file changed between).
- **M-20 — slips of the tab after M-16, named so that none is read as a defect of the editor.** (1) A scratch file
  straight under `/tmp` once more (the script of a patch): moved into the folder of the tab, then into the kit. (2)
  The name of a file guessed in a list (`help-pages-445`: M-19). (3) The list of mutants: `"\n"` typed in a template
  literal is a newline when the list is read, where the module holds a backslash and an n (the check of the list
  refused it and nothing ran); the count of those places typed as 10 where the list holds 8 (the guard refused); a
  message with backticks written inside a template literal (it did not parse). (4) A line of the record written with a
  placeholder where the number of a process belongs (M-1): read from the log and corrected before the commit. (5)
  Three lines of the first draft of the rows (a `path()` the helper did not have, a line that meant nothing, a hook
  that read a folder as a file): corrected before the first run. (6) The reader of the log of the red looked for
  `Expected` and `Received` after the line of the stack: they stand before it (the reader corrected; a count comes
  from a script that reads its own log).
- **M-22 — MY SLIP: the chain of the evidence began at 09:42, not at 08:11.** The first start (08:11:04) never ran:
  the script of the chain refused an EMPTY suffix (`${1:?…}`), which is what its launcher gives the first run, and left
  with no log; the waiter of the tab slept its 90 minutes on an end line that nothing would write (the lesson of the
  order: a launcher writes its end file on EVERY exit, and a run is SEEN to begin). Nothing of the machine was touched;
  an hour and a half was lost. The guard takes an empty suffix since (`GRADE/839/patch-evidence-i3-1.ts`), and the
  start is read in the first line of the log.
- **M-23 — the evidence of round 1 on the head committed `321d4d4c` (09:42 to 10:22; `GRADE/839/logs/p3i3-evidence.log`
  and the logs `p3i3-round-1-*`; through it all the lock was held by the chain of the end of another tab, with one
  waiting).** (1) `p3i3-round-1-rows.log`: `repl-history-file-839` 26 pass (57 s) and `repl-history-file-client-839`
  3 pass (16 s): the 29 rows of the piece. (2) `p3i3-round-1-inventories.log`: `command-docstrings-429` 23 pass,
  `tlisp-repl-393` 25 pass, `definition-source-426` 41 pass and 1 fail — its row D-8 at 5,586 ms for a limit of 5 s,
  the row that went red by time in the round of item 2 too (the record of item 2, M-17).
  (3) `p3i3-round-1-neighbours-a.log`: 8 files, 8 green (6, 15, 6, 19, 20, 26, 34, 34 pass).
  (4) `p3i3-round-1-neighbours-b.log`: 15 of 17 green — `ranges-travel-495` 18, `reload-module-406` 16,
  `repl-colour-490` 38 (green with its HOME by row), `repl-completion-839` 18, `repl-completion-client-839` 10,
  `scratch-buffer-805` 8, `workspace-major-mode-496` 8, `workspace-major-mode-live-496` 8, `editor-api-registry` 12,
  `chore44-baseline-inventory` 7, `interactive-spec-839` 17, `minibuffer-input` 7, `completion-at-point-807` 46,
  `keymap-ops` 8, `tlisp-completion-framework` 2. Red: `fixed-lines-393` ended BY THE LIMIT of 10 minutes, no row
  counted (39 pass in 238 s on a quiet machine, in the round of item 2); `mode-page-445` 28 pass and 11 fail, each at
  5.0 to 17.2 s. (5) `p3i3-round-1-neighbours-c.log`: `repl-history-839` 25 pass, `help-text-424` 28,
  `variable-page-425` 32, and `repl-history-client-839` 8 pass and 1 fail: its row of the popup open read, a moment
  after the counter of the search was seen, a screen with neither the row of the prompt nor its counter — a screen
  not drawn whole, under the load (the same row as in the round of item 2, its record M-19).
  (6) `p3i3-round-1-time-main.log` (10:17 to 10:22, the tree of main `/tmp/l839m/m`): `fixed-lines-393` 39 pass in
  212 s, `repl-colour-490` 38 pass in 20 s, `mode-page-445` 39 pass in 48 s. So 32 files around the piece: 28 green,
  and 4 with a red by time under the load (`definition-source-426`, `fixed-lines-393`, `mode-page-445`,
  `repl-history-client-839`). They run again alone, back to back on both trees (M-24).
- **M-24 — the second run of the four, alone and back to back (10:23 to 10:30; `GRADE/839/logs/p3i3-evidence-again.log`,
  `p3i3-round-1-again-branch.log`, `p3i3-round-1-again-main.log`; the lock held through it by the chain of the lead's
  engine).** On the branch: `definition-source-426` 42 pass (37 s) and `fixed-lines-393` 39 pass (230 s): their red of
  M-23 was by time. `mode-page-445` 38 pass and 1 fail (C6, another row than in M-23). `repl-history-client-839` 8 pass
  and 1 fail: the SAME row as in M-23, the one with the popup of the completion open. On the tree of main:
  `repl-history-client-839` 9 pass (21 s), `definition-source-426` 42 pass. So that row was red twice in two runs of its
  whole file on the branch and green twice on main: no longer read as a flake. The row presses `M-r` in the REPL.
- **M-25 — the red that was not a flake: a read of the file inside the handling of a key (10:31 to 10:43).** (1) The row
  alone, back to back three times on each tree (`p3i3-row807-branch-1..3.log`, `p3i3-row807-main-1..3.log`): 1 pass each.
  (2) A COPY of the file under the kit, with a print of the editor at its two reads (`GRADE/839/probes-p3i3/probe-e.test.ts`;
  the committed file untouched): its first run (`p3i3-probe-e-1.log`) stopped on its own print — the value of
  `(minibuffer-state-get)` was nothing on the wire: a moment after the search had been seen open (its counter on the
  screen, then 200 ms), NO prompt was open. So the search opened and closed again: not a screen drawn by halves. The
  next seven runs of the copy were green (`p3i3-probe-e-3.log` to `-9.log`: 9 pass each; its run 2 stopped on a name the
  probe guessed): the print itself moved the instant of the reading. (3) The cause, read in the code: on the first build
  the command of the search read the file before it opened the prompt, and in a daemon `read-file-content` waits for the
  disk (a promise the evaluator awaits): a pause inside the handling of `M-r` that main has not, between the moment the
  popup of the completion closes and the moment the search opens. In the editor of the process the same rows were green
  at every run. (4) The design was wrong there, not the row: the file is read when the module is LOADED — at the start of
  every editor, where the bindings are loaded before the init file, on the synchronous path — and again when an init file
  sets the file or the length (`tlisp-repl--history-read-again`). No door of a key reads the file; the recall, the table,
  the accept and the command of the search are the text of main again; the flag of "already read" and the reader of the
  history are gone. `git diff 21b450f3 -- src` changes four places: the export list, the section of the history kept,
  one line of the print and the page of the mode. (5) The same copy showed a fault of the first build that no row had
  read: after an input at the prompt the status line said `mkdir: ~/.config/tmax already exists` — `mkdir` speaks on the
  status line even when the folder is there, and the build asked for the folder before every append. The folder is made
  only when it is not there since; a row reads the status line (C-1) in the editor of the process and in the real client.
  (6) After the change: `p3i3-client839-again-1.log` to `-4.log`: `repl-history-client-839` 9 pass at each of four runs of
  its whole file. The criterion C-2, C-1 and C-8, the goal, Q-P, Q-R and Q-S of the spec say the rule since, in a commit
  of their own; the manual too.
- **M-26 — the rows on the module as it is now (10:40 to 10:45).** `p3i3-rows-5.log`: 26 pass (14 s). `p3i3-rows-client-2.log`:
  2 pass, 1 fail — the row of a file left by a session before wrote its file by hand AFTER the daemon had started, and
  the editor reads the file when it starts: the row was written for the old rule; it writes the file before its daemon
  starts since. `p3i3-rows-client-3.log`: 3 pass. `p3i3-rows-6.log` (the row of the status line added): 27 pass.
  `p3i3-red-first-5.log` (10:45, the clone of main at `21b450f3`, the copies in): that new row alone, red (no second line
  in a file that is not there). The rows are 30: 27 in the editor of the process and 3 through the real client.
- **M-27 — slips of the tab after M-22, named so that none is read as a defect of the editor.** (1) The print of the
  probe called `.slice` on a value that was undefined (it was the fact sought), and asked for a name that does not exist
  (`editor-focus`): two runs of the copy lost. (2) A parenthesis one too many put back in the table of the search (read
  in the diff against main before the rows ran). (3) Two counts by hand in the guards of the list of mutants (10 for 8;
  4 for 3): each refused, each corrected against the list. (4) The generator of the probe E was written and removed in
  the same ten minutes (its one text differed from the copy): the copy is the evidence, the generator is gone.
- **M-28 — the evidence of round 1 on the head that goes to the grader, `631e92d3` (10:50 to 11:07;
  `GRADE/839/logs/p3i3-evidence-2.log` and the logs `p3i3-round-1-*-2.log`).** (1) `p3i3-round-1-rows-2.log`:
  `repl-history-file-839` 27 pass (11 s), `repl-history-file-client-839` 3 pass (8 s): the 30 rows of the piece.
  (2) `p3i3-round-1-inventories-2.log`: `command-docstrings-429` 23, `tlisp-repl-393` 25, `definition-source-426` 42.
  (3) `p3i3-round-1-neighbours-a-2.log`: 8 files, 8 green (6, 15, 6, 19, 20, 26, 34, 34).
  (4) `p3i3-round-1-neighbours-b-2.log`: 16 of 17 green — `fixed-lines-393` 39 (235 s), `ranges-travel-495` 18,
  `reload-module-406` 16, `repl-colour-490` 38, `repl-completion-839` 18, `repl-completion-client-839` 10,
  `workspace-major-mode-496` 8, `workspace-major-mode-live-496` 8, `editor-api-registry` 12,
  `chore44-baseline-inventory` 7, `mode-page-445` 39 (51 s), `interactive-spec-839` 17, `minibuffer-input` 7,
  `completion-at-point-807` 46, `keymap-ops` 8, `tlisp-completion-framework` 2. `scratch-buffer-805`: 8 pass, and its
  row after the last is red by the GUARD of the isolation of the suite, not by a row of #805: "the default socket
  changed while this test file ran: a socket file was created at /tmp/tmax-501/server" — the socket of the editor of the
  USER appeared while the file ran (the lead restarts that editor after a rebuild). No test of this tab made it or
  touched it, and this tab does not read that folder. The file alone, back to back: 8 pass on the branch
  (`p3i3-805-again-branch-1.log`) and 8 pass on the tree of main (`p3i3-805-again-main-1.log`).
  (5) `p3i3-round-1-neighbours-c-2.log`: `repl-history-839` 25, `repl-history-client-839` 9 (the row of the popup open
  with them), `help-text-424` 28, `variable-page-425` 32. (6) `p3i3-round-1-time-main-2.log` (the tree of main):
  `fixed-lines-393` 39, `repl-colour-490` 38, `mode-page-445` 39. So 32 files around the piece: 31 green, and one
  green by its rows whose guard saw the socket of the user appear. The logs of the first evidence (`p3i3-round-1-*`
  without suffix) are those of the head before the change of the rule, `321d4d4c` (M-23). The three typechecks on
  `631e92d3` before its commits: `src`, `test` and the whole exit 0 (`typecheck-*-p3i3-rows-3.log`, 10:49 to 10:50).

## Round 1 — 2026-12-24

- **Head:** `171b0f39`, the eighth commit from main (the spec and its record; the code; the rows; the change of the rule
  of the reading; the evidence of round 1). **Grader:** glm-5.4[1m].
- **Verdict:** C-1 MET — findings 4 and 5; C-2 MET; C-3 MET; C-4 MET; C-5 MET — finding 4; C-6 MET; C-7 MET — finding 2
  (a case the criterion does not name); C-8 MET — findings 1 and 3; C-9 MET; C-10 MET — finding 5; C-11 DEFERRED;
  C-12 DEFERRED. `GRADE: 9/10` (11:13; `GRADE/839/round-1/grade.md`).
- **Coach:** none (the bar at the first round: the loop stops there).
- **Classes:** three in the module (a folder asked for by a literal, outside the guard; a reading that runs at every
  load of the module), two in the rows (what they do not read), one in the text of five comments, one in a line of the
  record.
- **Fix at the bar (the loop asked for nothing):** (1) The rows of the findings were written FIRST and run on the head
  of the round, before any fix: `p3i3-round-1-rows-before-fix.log` (11:16: 25 pass, 4 fail — two by the hand of the
  tab, an Escape typed where no prompt had opened; the row of the folder that cannot be made GREEN there: `mkdir`
  answers a string in that case, not an error). The door `mkdir` is replaced in the editor of that row by one that
  answers an error (the way the rows of #387 prove a call): `p3i3-round-1-rows-before-fix-2.log` (11:17: 26 pass,
  3 fail): the evaluation at the prompt ends in an error and the prompt is not back (F-2); `Up` gives nothing after
  the module was loaded again (F-3); the folder by default is made with another file set (F-1).
  (2) The module (`GRADE/839/patch-build-i3-4.ts`): the folder of the file by default is made when it is not there, for
  that file alone, inside the guard; the reading at the end of the module runs only when the history is empty (the
  value of a `defvar` stays when a module is loaded again: `reload.tlisp`). `p3i3-round-1-rows-fixed-1.log`
  (11:19): 29 pass. The rows are 32: 29 in the editor of the process and 3 through the real client.
  (3) The five comments (`GRADE/839/patch-comments-i3-1.ts`). (4) `p3i3-round-1-after-bar-1.log` (11:26 to 11:27, the
  tree as it is committed by the fixes): 9 files, 9 green — `repl-history-file-839` 29, `repl-history-file-client-839`
  3, `repl-history-client-839` 9, `repl-history-839` 25, `tlisp-repl-393` 25, `repl-colour-490` 38,
  `repl-completion-839` 18, `command-docstrings-429` 23, `description-rules-447` 15.
  (5) F-6: the three logs name nine processes the runner could not verify (60244, 60359, 60922 at 10:57; 5464, 5556,
  5991 at 11:07 and 11:08; 6465, 6528, 6927 at 11:08): the table was read by those numbers at 11:24 — none is there,
  and no process names the client of this worktree or of its clone of main. The file is not this piece's.
  (6) The three typechecks on the fixed tree: `src`, `test` and the whole exit 0 (`typecheck-*-p3i3-bar.log`, 11:25
  to 11:26). (7) The list of mutants follows the module: 36, every text found once. Two patches cut that list
  badly (an entry that spans lines replaced by its first line; a parenthesis of the append that closes the `progn`
  too since): the section of the writers was written again whole from a file of its own, and a probe compared the
  text of the guard with the module byte by byte (`GRADE/839/probe-guard.ts`). Three counts by hand were refused by
  their guards on the way (10, 4, 4 where the list held 8, 3, 3).
- **Tokens (bytes / 4):** prompt 24909, spec 5171, verdict 1068, coach 0.
- **Rebased at 11:30 on main `c72dab54`.** Main moved by one commit under the piece (the landing of step 9 of the
  engine of the lead: 20 files under `adws/`, `docs/rfcs/` and three tests under `test/unit`; none of the files of the
  piece, and none that it reads). Eleven commits rebased without a conflict; `git diff <the head before> HEAD` is the
  delta of main alone. Every sha in this record before this line is the sha BEFORE the rebase; the Evidence names each
  commit by its subject and its two shas. The piece changes code, so the whole rule stands on the head that lands (the
  lighter set of the lead is not for a piece of code: the suite, the sweep, the walk, the typechecks).
- **M-29 — the chain of the end on `dbf06113`, the head after the rebase (under the lock from 12:09:34 to 12:44:31;
  `GRADE/839/landing/i3e1-*`).** (1) THE SWEEP ONCE (`i3e1-sweep.log`): 65 passed, 2 failed, in 391 s.
  `eval-47-tabs-viewport-misc.yaml`, the name the sweep of main fails. And `tmax-use/tests/baseline.tmax-use.ts`: its two
  captures of one file differ in the SECOND of the clock of their header alone — `time: 04:15:43Z` and
  `time: 04:15:44Z` in a diff of 326 lines (`GRADE/839/read-sweep-diff.ts`): two captures made across the turn of a
  second, in a test that is not of this piece (it passed in the sweep of item 2). Alone, back to back: 1 passed on the
  tree of main (`p3i3-sweep-baseline-main-2.log`) and 1 passed on the branch (`p3i3-sweep-baseline-branch-2.log`). For
  the tool.
  (2) THE FULL UNIT SUITE ONCE (`i3e1-suite.log`): 10,197 pass, 10 skip, 1 todo, 20 fail; 10,228 rows across 512 files,
  in 1,648 s (12:16:06 to 12:43:35).
  (3) THE TYPECHECKS: `src`, `test` and the whole exit 0 (12:43:35 to 12:44:27; `i3e1-typecheck-*.log`).
  (4) THE COMPARE BY NAME (`i3e1-compare.log`) with the baseline of main `c72dab54` (its file written at 12:01 by
  another tab's run of that head): 17 AS ON MAIN, 3 NEW, 5 GONE. Each of the three NEW ran ALONE on the tree of main
  (green each) and then ALONE on the branch: `#497 … tab-ts4-gM` green (`p3i3-landing-new-branch-1.log` in
  `hscroll-497-table.test.ts`, the first file the search named, and `-5.log` in `hscroll-497-client.test.ts`, where its
  row of the real client is); `SPEC-411 … --size 1000x500 gives 500 lines` green (`-3.log`); and `#502 … C-14: every
  test file outside the piece that names an entry of a door in a string is in the table` RED ALONE on the branch
  (`-2.log`): the piece's own. The new file of the real client builds the path of the history by a `join` that names the
  folder of a configuration `tmax`, and every test file that does so is in the table of that test (as the files of #851
  and #506 are). It is classed since, a mention; the file is 11 pass alone on the branch
  (`p3i3-landing-new-branch-4.log`). The census of the spec had not listed that table among those a new test file
  turns red. The compare exits 1 as its last line says ("3 named with the separator of the log made wide"): for the
  tool (#850).
- **M-30 — the walk ONCE, and then a second time (12:01 to 12:09, `GRADE/839/landing/i3w1-walk.log`,
  `GRADE/839/logs/mutations-i3w1/`), on `dbf06113`.** The control green (29, 3, 25 and 25 pass, each file of rows
  alone); 34 of 36 killed; R13 and S5 SURVIVED. R13 was ill-written: its text kept the guard of the file, which makes it
  equal to the code for the one row that reads a module loaded again with the file nil; the mutant of that fault is the
  reading with NO guard (the code before the fix at the bar, which that row was seen red on). S5 survived for real: with
  the file set to nil the rows read that nothing is written and that no folder is made, not that nothing is ASKED FOR;
  the row reads the status line since (`eb5349e5`). A walk copies HEAD, and the row that kills a mutant is in the copy:
  the walk ran a second time on the head that lands (M-32).
- **M-31 — the two mutants the walk left, tried alone (12:56 to 12:57; `GRADE/839/logs/mutations-i3t1/`).** A second
  whole walk was queued at 12:49:46 (`i3w2`) and was third in the queue of the lock; the lead answered the point of 12:51
  at 12:54 (the lighter set) and the tab stopped that take by its own two numbers (66426 and 66435, both started
  12:49:46: read before they were ended), so that no run of the tab waited unwatched. In its place: the control and the
  two mutants, on the committed head `344c9a3f` (the code of `dbf06113`, the rows with one assertion more), OUTSIDE the
  lock with a folder of the lock of their own, each a trial of one. The control green (29, 3, 25 and 25 pass); R13 KILLED
  (28 pass, 1 fail); S5 KILLED (28 pass, 1 fail). So every mutant of the list is killed: 34 on `dbf06113` in the walk,
  2 on `344c9a3f` in the trial; no file of `src` differs between the two heads.
- **M-32 — MAIN MOVED A SECOND TIME, and the second rebase (about 12:55 to 12:59).** #811 piece 3 landed on main
  `5b93fc59`: 44 files, and FIVE of them files of this piece — the manual `tmax.texinfo` and its built `tmax.info`, the
  two counting files (the callables 1,782 and the commands 289 after #811) and the table of #502. The tab posted the
  point to the lead at 13:01 with two options and went on at once with what both need. The branch was rebased on
  `5b93fc59` at 12:59: fifteen commits; the rebase stopped twice (at the commit of the code, on `tmax.info` and the two
  counting files; at the commit of the rule of the reading, on `tmax.info`). In each hunk the side of MAIN was taken and
  the piece set on top (`GRADE/839/resolve-rebase-2.ts`): the callables 1,784 (the 1,782 of main and the two setters), the
  commands 289 (the piece adds none), `OF_839_P3I3` in the list, one entry in the table of #502; the built info is that
  of main built AGAIN from the manual merged (the lesson of #691). `git diff 344c9a3f <the head after>` names nothing
  under the module, the rows, the helper and the two specs of the piece: their content is identical before and after.
  The head after the rebase is `aca9b3d4`.
- **M-33 — THE DECISION OF THE LEAD for the landing after the second rebase (the order, its end: 12:54 and 13:24).**
  (1) At 12:54, on the point of 12:51: "the lighter set applies" — the suite and the sweep had run on `dbf06113`; the
  head that would land differed from it by two TEST files (the entry of the table of #502 and one assertion of a row),
  each green alone on the final tree, and by the record; no file of `src` differed. "WITHOUT the suite and the sweep a
  second time." (2) At 13:24, on the point of 13:01: "THE LIGHTER SET" — what runs on the rebased head (the files that
  can see both, alone in their three lists; the three typechecks) PLUS the sweep once under the lock, in order of
  arrival; each failure NEW by name alone on the branch and on a tree of main; "the full unit suite of the branch and
  the baseline of `5b93fc59` are NOT run." The reason, as the lead wrote it: a decision of the lead under its own decision
  of 2026-12-18 at 23:25 (the lighter set when the delta does not touch the piece), reported to the user, not a word of
  the user. So the full unit suite of this piece ran ONCE, on `dbf06113` (M-29); the sweep ran on `dbf06113` and runs
  once more on `aca9b3d4` (M-34); the comparison by name is that of `dbf06113` with the baseline of `c72dab54`.
- **M-34 — the lighter set on the rebased head `aca9b3d4` (13:00 to 13:48).** (1) The files that can see both, ALONE, one
  list at a time, outside the lock (`GRADE/839/logs/p3i3-evidence-3.log`, `p3i3-after-rebase-2-a.log`, `-b.log`, `-c.log`).
  The list b (the eight tests of the delta of main and twelve files around the piece): 20 of 20 green. The list c: 6 of 6
  green. The list a (20 files): 16 green — `repl-history-file-839` 29, `repl-history-file-client-839` 3,
  `repl-history-839` 25, `repl-history-client-839` 9, `tlisp-repl-393` 25, `repl-colour-490` 38, `repl-completion-839` 18,
  `repl-completion-client-839` 10, `command-docstrings-429` 23, `manual-mode-keys-470` 6, `description-rules-447` 15,
  `special-forms-428` 19, `editor-api-registry` 12, `chore44-baseline-inventory` 7, `help-text-424` 28,
  `variable-page-425` 32. Four red: three by TIME under the load of the lock — `definition-source-426` 41 pass and its
  row D-8, `mode-page-445` 30 pass and 9 rows, `fixed-lines-393` ended by the limit of 10 minutes; and one the piece's
  own, in one second: `daemon-call-guard-scripts` 10 pass and its row "C-14: the census of the spec counts what the
  lists here hold" — to class a file in the table of that test is also to count it in the sentence of the census of
  `SPEC-502-private-daemon-calls.md` (eighteen files and three mentions on main): green on the tree of main
  (`p3i3-502-on-main-1.log`), red on the rebased head by the piece. The sentence says nineteen and four since (its commit
  of its own); the file is 11 pass alone on the branch (`p3i3-502-classed-1.log`).
  (2) The three red by time, ALONE and back to back (`GRADE/839/logs/p3i3-evidence-4.log`,
  `p3i3-after-rebase-2-time-branch.log`, `-main.log`): on the branch `definition-source-426` 42 pass (40 s),
  `mode-page-445` 39 pass (59 s), `fixed-lines-393` 39 pass (257 s); on the tree of main `5b93fc59` 42 pass (26 s),
  39 pass (50 s), 39 pass (216 s).
  (3) THE SWEEP ONCE MORE, under the lock (`GRADE/839/landing/i3l1-*`, 13:27:48 to 13:34:57): 66 passed, 1 failed in
  428 s — `eval-47-tabs-viewport-misc.yaml`, the name the sweep of main fails. (4) The three typechecks on
  `aca9b3d4`: exit 0, 0, 0 outside the lock (`typecheck-*-p3i3-after-rebase-2.log`, 13:38) and under the lock in the
  take of the sweep (`i3l1-typecheck-*.log`, 13:35).

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec (C-11 and C-12) are judged from these lines. The branch was rebased TWICE
before the landing: on `c72dab54` at 11:30 and on `5b93fc59` at 12:59 (M-32). The full unit suite ran ONCE, on `dbf06113`
(the head after the first rebase); on the head after the second the LIGHTER SET ran, by the decision of the lead (M-33).

- **Rows seen red on the tree of main (C-11):** M-17, M-26 and the section of round 1 — 32 rows (29 in the editor of the
  process and 3 through the real client); each red on the tree of main `21b450f3` before the code, by its defect.
- **Mutations (C-12):** the walk once, `i3w1`, on `dbf06113` (12:01:10 to 12:09:34 under the lock, a disposable copy of
  its commits): the control green (29, 3, 25 and 25 pass, each file of rows alone); 34 of 36 killed (M-30). The two left
  were killed in a trial on `344c9a3f`, each a trial of one (M-31): R13 28 pass and 1 fail, S5 28 pass and 1 fail, the
  control green. So every mutant of the list is killed. The module is the same file on `dbf06113`, on `344c9a3f` and on
  the head that lands (`git diff dbf06113 HEAD -- src/tlisp/core/commands/tlisp-repl.tlisp` is empty); the two files of
  rows differ by one assertion, the one that kills S5.
- **Full unit suite, ONCE:** 10,197 pass, 10 skip, 1 todo, 20 fail; 10,228 rows across 512 files, in 1,648 s, on
  `dbf06113` (12:16:06 to 12:43:35, under the lock; `GRADE/839/landing/i3e1-suite.log`). By name against the baseline
  of main `c72dab54` (written at 12:01 by another tab's run of that head; `i3e1-compare.log`): **17 AS ON MAIN, 3 NEW,
  5 GONE.** The three NEW each ran ALONE on the tree of main (green each) and ALONE on the branch: two are rows of a
  budget of time (`#497 … tab-ts4-gM`, `SPEC-411 … --size 1000x500`), green on the branch; the third was the piece's own
  — `#502 … C-14: every test file outside the piece that names an entry of a door in a string is in the table` — and is
  closed: the file classed (M-29) and, after the second rebase, the sentence of its census set (M-34). The compare exits
  1 as its line says: for the tool (#850).
- **Sweep:** on `dbf06113`, 65 passed and 2 failed in 391 s (`eval-47`, the name the sweep of main fails; and
  `baseline.tmax-use.ts`, red by the second of the clock between its two captures, green alone on both trees: M-29).
  On the head after the second rebase, `aca9b3d4`, under the lock: **66 passed, 1 failed in 428 s** — `eval-47` alone
  (`i3l1-sweep.log`; M-34).
- **On the rebased head (the lighter set, M-34):** 43 files that can see both, alone: 42 green in their lists and one
  closed (the census of #502); three files red by time green alone on both trees; the typechecks exit 0, 0, 0.
- **What the landing head differs by:** from `dbf06113`, the head of the full unit suite and of the first sweep — by the
  delta of main `c72dab54..5b93fc59` (44 files of #811 piece 3; five shared with the piece: the manual and its built
  info, the two counting files and the table of #502, where the side of main was taken and the piece set on top), by two
  TEST files of the piece (the entry of the table of #502, one assertion of a row), by the sentence of the census of
  #502, and by this record. No line of the module, of the helper or of the two files of rows of the piece differs from
  `dbf06113` but that one assertion. From `aca9b3d4`, the head of the lists, of the second sweep and of the typechecks
  of the lighter set — by the sentence of the census of `SPEC-502`, by the Status of the spec and by this record alone.
  The full unit suite and a baseline of `5b93fc59` were NOT run: the decision of the lead (M-33).
- **Typechecks:** `src`, `test` and the whole at exit 0 on `631e92d3` (`typecheck-*-p3i3-rows-3.log`), at the bar
  (`typecheck-*-p3i3-bar.log`), on `dbf06113` under the lock (`i3e1-typecheck-*.log`) and on `aca9b3d4` (M-34).
- **The check of the content:** `bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD` exit 0 before each
  push (`GRADE/839/logs/p3i3-content-check-1.log` to `-5.log`).
- **The commits of the branch, by subject and by their shas:** before the first rebase, after it (on `c72dab54`), and
  after the second (on `5b93fc59`; the last two are later than the second rebase).

| Subject | Before | After the first | After the second |
|---|---|---|---|
| the spec and its record, before round 1 | `c2a2818d` | `fc25c8d1` | `019a4b03` |
| feat: a history of the REPL kept across sessions | `116732ca` | `ac52d722` | `1731a988` |
| test: the rows (26 and 3) | `321d4d4c` | `70e21621` | `bde5ab58` |
| fix: the file is read when the module is loaded | `43b0d63d` | `efb29fdb` | `3461a314` |
| docs(specs): the rule of the reading changed | `0273dd0b` | `95443239` | `05c5da20` |
| test: the rows follow the rule of the reading | `3dd228e8` | `19e4e14e` | `b0137d4c` |
| RECORD: M-17 to M-27 | `631e92d3` | `000890d4` | `d807d87c` |
| RECORD: M-28 | `171b0f39` | `100f98a1` | `9b719d96` |
| fix: at the bar of round 1 | `4ada9841` | `18f721ec` | `58bc6c3b` |
| test: at the bar of round 1 | `2f66af4c` | `cbad301c` | `0d6531f0` |
| RECORD: round 1 | `f7946c48` | `1105cc19` | `971108e3` |
| SPEC: C-12, the base after the rebase | — | `9ec42d67` | `05622a1c` |
| RECORD: the rebase of 11:30 | — | `dbf06113` | `ca78c872` |
| test: at the landing (the table of #502) | — | `eb5349e5` | `8cd25c33` |
| RECORD: M-29 and M-30 | — | `344c9a3f` | `aca9b3d4` |
| SPEC-502: the sentence of the census | — | — | `c562a77e` |

- **Landing:** main: the head that carries the Status of the spec, after this Evidence. Grade 9 at round 1. The comment
  on the issue is written from this record and leaves the issue open.

- **M-35 — MAIN MOVED A THIRD TIME, a correction to the table of the Evidence (13:49 to 13:51).** While the lists of
  M-34 ran, #811 landed one commit more on main: `a4b7a988`, `docs/specs/RECORD-811-the-agent-hooks.md` alone. The
  branch was rebased on it at 13:50 (seventeen commits, no conflict), after the commit of the Evidence. The third
  column of the table above is no longer the sha of any commit of the branch: a rebase renames every sha. The subjects
  are the same, in the same order; the shas after the THIRD rebase, in the order of the table, are `c1b889f0`,
  `b59229c4`, `03e3bd7b`, `9f25bbe3`, `ea8d68f4`, `d143e330`, `56d91004`, `5b781038`, `ff23cd31`, `c18ab6d0`,
  `b39d4b94`, `92e5f8ba`, `18b9491c`, `8c1ff188`, `d90c75e6`, `4285d751`, and `4cc2c81e` (the Evidence itself); the
  commit that carries the Status of the spec and this line follows it. The delta of that landing touches no file of the
  piece: the lighter set of M-34 stands as it ran. `git diff --stat aca9b3d4 HEAD -- src test docs/tmax` is empty:
  the head that lands differs from the head of the lists, of the second sweep and of the typechecks by the record of
  #811 (main's), the sentence of the census of #502, the Status of the spec and this record alone.
- **M-36 — MY SLIP AT THE LANDING: the push closed the issue; reopened at 13:53:49.** The push of `issue-839-p3i3:main`
  was made at 13:52:02 (`a4b7a988..1dccb184`, without force; origin/main held `1dccb184` at 13:52:07). The comment on
  #839 was posted at 13:52:52 (`https://github.com/mekkamagnus/tmax/issues/839#issuecomment-8022628591`). In the same
  command the state of the issue read `CLOSED`: GitHub had closed it at 13:52:08, six seconds after the push, because two
  commits of the piece carry the subject `fix: #839 p3 item 3 — …` (`9f25bbe3`, the rule of the reading; `ff23cd31`, at
  the bar of round 1): a closing keyword followed by the number of the issue, in a commit that reaches the default
  branch. The order and the user's decision asked that the issue stay open ("One by one"). The timeline was read (one
  event `closed`, by the push; no other) and the issue was reopened at 13:53:49: `OPEN`. The comment itself closed
  nothing. The rule is in `docs/learnings.md` since ("A commit subject that carries a closing keyword closes the issue
  at the push"): the items 4 to 7 of this issue name it in no subject that begins with a closing keyword.
