# SPEC-839-repl-history-file — a history of the REPL kept across sessions (#839, piece 3, item 3)

Status: GRADE 9 at round 1 (glm-5.4[1m], 2026-12-24 at 11:13; the six MINOR of the record fixed at the bar) and
LANDING on main on 2026-12-24: the commit that carries this line, pushed without force (its head and its hour are in
the comment on the issue and in the lines of the tab: a time is read from the clock, never typed for a push to
come); piece 3, ITEM 3 of the census of the REPL (after the completion at the prompt, landed on main `1b334cfd`, and
the search of the history, landed on main `d8a86b2c`) — built on the decision of the user of 2026-12-23 (Q-C "One by
one") and on the recommended options of Q-L to Q-S; the full unit suite ran once on the head after the first rebase and
the lighter set on the head after the second rebase, which the head that lands differs from by documents
alone (a decision of the lead: the record, M-33 to M-35); the issue STAYS OPEN: the items 4
to 7 of the census follow, one by one

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-839-repl-history-file.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

Piece 3 of three of #839 (`LISPENV839-ORDER.md`), its THIRD item. The census of the REPL, posted
2026-12-22 at 23:36, recommended seven items. Item 3 is this piece: the inputs evaluated at the prompt
of `*tlisp-repl*` are kept from one session to the next. The other items (a clear, a long value over
several lines, the definition of a name and the expansion of a macro, `eval-region` and the loading
of a file, …) are not in it.

## Goal

The history of the REPL — the inputs that `Up`, `Down` and `M-r` offer — is kept when the editor
ends. Today it lives in the memory of one process alone: in a new session `Up` gives nothing,
although the workspace brings the transcript of the buffer back (the record, M-2). After the piece
every input evaluated at the prompt is written at once in a file under the folder of the
configuration of the editor, and a new session reads that file when it starts: `Up` gives the newest input of the session before as if the session had not ended, and
`M-r` lists them. The piece is T-Lisp alone, in the module of the REPL: the reader and the writer
of the file, the length, and two functions to set them. No key is bound and no handler of
TypeScript changes.

## Decisions of the user

- 2026-12-21 (about 14:00): "let's address the gaps as well. The goal is to get a proper lisp
  developing environment less the debugger" (comment 2 on #805): the three points of #839 are
  the piece of this tab, the debugger is left out.
- 2026-12-23, about 00:10 (a dialog of the lead; `LISPENV839-ORDER.md`, its last block), the census of
  the REPL: **Q-C: "One by one (Recommended)"** — the items 2 to 7 of the census are built one by
  one, each starting when the one before lands. This piece is the third.
- 2026-12-24, about 06:25 (the word of the lead to the fresh session of the tab): item 3 is "a history
  kept across sessions"; "Every key is measured in a real client before it is bound"; "ONE comment on
  #839 that does NOT close it (the user: One by one)".

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | THE FILE. Each input evaluated at the prompt of the REPL (by `Enter` there: also one that errors, also a bare symbol, also one recalled and evaluated again) adds ONE line to the file of the history, `~/.config/tmax/tlisp-repl-history`: the input in hexadecimal (`hex-encode`) and a newline. The lines stand in the order of their evaluation, the oldest first. An input of several lines is one line of the file and comes back whole. A form printed by `SPC l l` adds no line. The append is on the disk when the print of the value ends. The folder of the configuration is made when it is not there (an editor built without a daemon has none: the record, M-3), and asked for at no other time: with the folder there, the status line after an input is as it was before it | `test/unit/repl-history-file-839.test.ts`: the rows `C-1 …` |
| C-2 | A NEW SESSION READS THE FILE. A new editor with the same HOME, where nothing is set by an eval: it reads the file WHEN IT STARTS, and at no other moment (the record, M-25: a read inside the handling of a key waits for the disk in a daemon). `Up` puts the newest input of the file at the prompt, `Up` again the one before it; `Down` past the newest gives the draft back; `M-p` and `M-n` do the same as `Up` and `Down`. `M-r` opens the search and its table holds the inputs of the file, the newest first; `Enter` in the search puts the input chosen at the prompt | `test/unit/repl-history-file-839.test.ts`: the rows `C-2 …` |
| C-3 | THE SESSION GOES ON. An input evaluated in the new session stands BEFORE the inputs of the file in the history (the newest first) and AFTER them in the file. An input that both sessions evaluated is twice in the file and twice in the list | `test/unit/repl-history-file-839.test.ts`: the rows `C-3 …` |
| C-4 | WHAT IS KEPT, AND HOW MANY. The file keeps what the history in memory keeps: an input evaluated twice is two lines; an input that errored and a bare symbol are lines. The history of a session holds at most `tlisp-repl-history-size` inputs (1,000 by default), the newest: a file of 1,500 lines gives 1,000, the line before the last the first of them | `test/unit/repl-history-file-839.test.ts`: the rows `C-4 …` |
| C-5 | A DAMAGED FILE LOSES ITS DAMAGED LINES ALONE. A last line cut before its newline, a line a person wrote, an odd count of hexadecimal digits, an upper-case line and an empty line are each dropped, and every other line is kept, in its order. An empty file, a file that is not there and a file that is not text give an empty history: `Up` changes nothing and `M-r` says that the history is empty | `test/unit/repl-history-file-839.test.ts`: the rows `C-5 …` |
| C-6 | THE LENGTH OF THE FILE. After `tlisp-repl-history-size` inputs evaluated since the file was read, the file is written again with ITS OWN newest `tlisp-repl-history-size` lines (the file is read again at that moment), the oldest first, each ended by a newline; the inputs after are appended as before. With the length at 5: a file of 5 lines and 5 inputs evaluated give a file of 5 lines, the 5 of the session | `test/unit/repl-history-file-839.test.ts`: the rows `C-6 …` |
| C-7 | A FILE THAT CANNOT BE WRITTEN. With a folder in the place of the file: the input is evaluated and its value printed, the prompt is back in the insert state, `Up` recalls the input (the history in memory is whole) and the status line says that the history was not written, with the message of the error. The next input does the same | `test/unit/repl-history-file-839.test.ts`: the rows `C-7 …` |
| C-8 | THE TWO SETTINGS. `tlisp-repl-set-history-file` and `tlisp-repl-set-history-size` are functions of T-Lisp exported by the module of the REPL, callable from an init file by their qualified names; the variables `tlisp-repl-history-file` and `tlisp-repl-history-size` are read from outside the module by their qualified names (the way of `terminal-view-set-history-limit`, the record, M-11). Set in the init file, which runs after the file was read at the start: the history is READ AGAIN with the new file or the new length. A file set to nil keeps the history in the memory of the session alone (nothing is read and nothing is written); another path makes that file the one read and written; another length is the length kept | `test/unit/repl-history-file-839.test.ts`: the rows `C-8 …` |
| C-9 | THROUGH THE REAL CLIENT, TWO SESSIONS. Session 1: three inputs typed by keys at the prompt; the file has their three lines. Session 2: a new daemon (a new server and a new editor in the process of the test, the same HOME) and a new real client; the REPL is opened by its keys: `Up` puts the newest input of session 1 at the prompt and nothing is evaluated; `M-r` opens the search with the three inputs, the newest first, and its counter says `3/3`; `Escape` leaves the draft; an input typed in session 2 is the fourth line of the file | `test/unit/repl-history-file-client-839.test.ts`: the rows `C-9 …` |
| C-10 | THE INVENTORIES, THE MANUAL AND THE FILES AROUND. The two counting files are up to date (`command-docstrings-429`, `tlisp-repl-393`: two callables more, no command more); the frozen list of the API and the count of the registry do NOT change and stay green; the docstrings of the piece follow the rules of #447 and #448; the section of the REPL of the manual tells that the history is kept from one session to the next, where, how many, and the two functions that set them; the `.info` files are built from the manuals; `manual-mode-keys-470` and `description-rules-447` are green. The four files of the pieces before that evaluate at the prompt in the editor of the process (`tlisp-repl-393`, `repl-colour-490`, `repl-completion-839`, `repl-history-839`) have a HOME of their own by row and are green (the record, M-12) | those files; `docs/tmax/tmax.texinfo`, `docs/tmax/*.info`; the diff in the record |
| C-11 | The rows of the piece are SEEN red on the tree of main before the code, by name (record) | the record, "Measured before round 1" |
| C-12 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of the main the branch stands on after the rebase, `c72dab54` (it was `21b450f3`, the base before: a commit of its own says the rebase); the typechecks (record) | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

Measured on 2026-12-24 between 06:31 and 06:42 on main `21b450f3` (the base of the branch; no file
of `src/` changed), in the editor of the process and in a real daemon of the tree. The logs:
`GRADE/839/logs/p3i3-probe-a-1.log`, `p3i3-probe-b-1.log` to `-2.log`, `p3i3-probe-c-1.log` to `-4.log`
(a log is never written over: each run of a probe has its own; the record says what each run
taught). The probes: `GRADE/839/probes-p3i3/probe-a.test.ts`, `probe-b.test.ts`, `probe-c.ts`. The
lines M-1 to M-16 of the record say each measure.

| Class | Count | Where the list comes from |
|---|---|---|
| The keys BOUND by the piece | 0: no line of `key-bind` is added or changed; `Up`, `Down`, `M-p`, `M-n` and `M-r` keep the bindings they have (items 1 and 2, landed) | `git diff 21b450f3..HEAD -- src` |
| What a session is | a daemon: it ends by `--stop`, by the request of a shutdown or by the signal of a quit; it LIVES when its real client goes (`frames: 0`, the ping answers), and in that daemon the history crosses the client (the record, M-1) | `src/server/rpc/handlers/editing.ts` (`scheduleShutdown` at the signal of a quit alone), `lifecycle.ts`; the probe C |
| What the workspace brings back | the buffer `*tlisp-repl*` with its whole transcript, its mode and its colours; the history as a list is not kept: in the new daemon `Up` gives nothing and `M-r` says that the history is empty (M-2) | the probe C (`default.json`: the entry of the REPL holds `content`, `fixedLines`, `faces`, …) |
| The folder of the configuration | `~/.config/tmax/`: a daemon makes it at its start (with `messages.log` and `workspaces/default.json`); the editor of a test has none, and an append fails there with `ENOENT`; `mkdir` makes the folders that are not there and says `already exists` for one that is there, which is not an error (M-3) | the probe A (A3) and the probe C (C1) |
| The doors of files the module uses | `read-file-content` (nil for a file that is not there, for a folder and for a file that is not text), `append-file`, `write-file-content`, `mkdir`; each expands `~` by `HOME` when it is called (M-3) | `src/editor/api/file-ops.ts`; `src/core/file-text.ts` (`expandHomePath`) |
| The doors of JSON | `json-encode` escapes a newline, a quote and a backslash; `json-read-from-string` answers nil for a string that holds an escape: JSON is no format for an input of several lines on this head (M-4) | the probe A (A1) |
| The functions of strings and lists | `split-string`, `nthcdr`, `butlast`, `take` and `file-name-directory` are not bound in the editor; the names are `string-split`, `string-join` (the separator, then the list; no separator after the last), `list-slice`, `reverse`, `string-suffix-p`, `regexp-test`, `string-to-number` (M-8) | the probe A (A2) and the probe B (B2); `docs/tmax/tlisp.texinfo`, the node "Standard Library" |
| The format | one line by input in hexadecimal: the round trip is exact for a newline, a quote, a backslash, a tab, an emoji and spaces (ten inputs); `hex-decode` refuses an odd count of digits, an upper-case letter and any other character; a line is told by `^([0-9a-f]{2})+$` before it is decoded (M-5) | the probe B (B2) |
| A damaged file | a last line cut, a last line of one digit, a line a person wrote, an odd line, an empty line and an upper-case line are each dropped alone; an empty line that is the whole file gives no input; a file that is not there gives none (M-5) | the probe B (B2) |
| A text that does not end with a newline | its last line was cut, and the reader drops it: a file written without its last newline loses its last input (999 of 1,000 came back: the fault of a prototype, the build writes the newline) (M-5) | the probe B (B3) |
| The time to read the file and keep the newest 1,000 | 1,000 inputs (54,560 bytes): 11, 8, 7, 7, 7 ms; 10,000 (585,560 bytes): 136, 54, 73, 52, 74 ms; 100,000 (6,255,560 bytes): 779, 790, 643, 632, 717 ms (M-6) | the probe B (B3) |
| The time of one append | 0 ms at each of 20 runs on the path of sync, 0 to 3 ms at 20 runs on the path of async (M-6) | the probe B (B3) |
| The table of the search over a long history | 1,000 inputs: 13, 7, 6 ms and 4, 3, 4 ms; 10,000 inputs: 201, 210, 116 ms and 226, 97, 175 ms, at EACH ask of the list (M-6) | the probe A (A5) |
| A door of file that fails inside a `condition-case` | caught on both paths, and the handler receives the message: `append-file: EISDIR: illegal operation on a directory, open '…'`; without the guard the evaluation answers the error (M-7) | the probe B (B1, the run 2) |
| The idiom of a setting of a module | a variable of a module is read from outside by its qualified name and is not set from outside it: an exported function sets it (`terminal-view-set-history-limit`); the setter is a callable (M-11) | `src/tlisp/core/commands/shell.tlisp`; `test/unit/command-docstrings-429.test.ts` (its list names the two setters of the terminal) |
| The files that evaluate at the prompt in the editor of the process without a HOME of their own | 4: `tlisp-repl-393`, `repl-colour-490`, `repl-completion-839`, `repl-history-839`. 19 files under `test/unit` name the module (the census first said 17, the count of item 2 copied from memory: corrected against the list); the three files of the real client name a HOME of their own (M-12) | `rg -l 'tlisp-repl' test/unit` (19 lines); what the rows of each do after `(tlisp-repl)` |
| The names the piece adds | 2 functions of T-Lisp exported by the module (the two setters), 2 variables exported (the file and the length), the reader, the writer and the cut of the file (private); nothing of TypeScript | `git diff 21b450f3..HEAD -- src` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

The labels Q-A to Q-C are those of the CENSUS, Q-E to Q-H those of item 1 and Q-I to Q-K those of
item 2. The points of this item begin at Q-L.

- **Q-L (asks) Where the history is kept between sessions.** (a) A file under the folder of the
  configuration of the editor, `~/.config/tmax/tlisp-repl-history`, named by the variable
  `tlisp-repl-history-file`. (b) The workspace: the history is built again at the opening from the
  transcript that the workspace brings back. (c) Nothing is kept: the item closes as it is.
  Recommended: (a). Why not (b): the workspace keeps the transcript only when it saves that buffer;
  the text of the buffer would be read into inputs again, where a line of a draft of several lines
  that begins with the prompt is an entry of its own (the comment of the module); and two editors
  would keep two histories. State: built on (a).
- **Q-M (asks) The format of the file.** (a) One line by input, in hexadecimal. (b) The text of
  each input on one line: an input of several lines needs a rule of escape, and the doors of JSON
  cannot be used (M-4). (c) The text of each input with its own escapes. Recommended: (a): exact for
  every character, and a line that is damaged is told before it is decoded. A person reads the
  history with `M-r`, not with the file. State: built on (a).
- **Q-N (asks) When the file is written.** (a) At each input evaluated at the prompt: the line is
  appended at once, as the log of messages is written (SPEC-055). (b) At the end of the session: no
  door tells a module that the daemon ends (its shutdown saves the workspaces in TypeScript).
  (c) Every N inputs. Recommended: (a). State: built on (a).
- **Q-O (asks) What the history keeps** (the point that Q-K of item 2 leaves to this item). (a)
  Every input evaluated at the prompt: an input evaluated twice is two lines, an input that errored
  and a bare symbol are lines, as the history in memory keeps them (Emacs too:
  `comint-input-ring-ignoredups` is nil). (b) An input once, at its newest place. Recommended: (a).
  State: built on (a).
- **Q-P (asks) How many inputs are kept.** (a) The newest 1,000 (`tlisp-repl-history-size`); the
  file is cut to its own newest 1,000 lines by the editor after 1,000 more inputs. (b) The newest
  10,000. (c) No limit. Recommended: (a). Measured: 1,000 inputs read in about 7 ms and 10,000 in
  52 to 136 ms at the start of the editor; the table of the search costs 4 to 13 ms an ask over 1,000 and 97
  to 226 ms over 10,000. State: built on (a).
- **Q-Q (asks) What `Up` meets first in a new session.** (a) The newest input of the file, as if the
  session had not ended; `M-r` lists the file. (b) Nothing: the inputs of the file are reached by
  `M-r` alone. Recommended: (a). State: built on (a).
- **Q-R (asks) Two editors at once.** (a) Every editor with the same HOME writes the same file; each
  reads it ONCE, when it starts; what another editor wrote after that is met at the next session;
  when an editor cuts the file it cuts the newest lines OF THE FILE, read again at that moment, so
  nothing of the other editor is lost by the cut. (b) The file is read again at each `Up` and each
  search, so two editors see each other at once. Recommended: (a). State: built on (a); the rows of
  the piece prove one editor at a time and the cut of the file as it stands on the disk.
- **Q-S (asks) The two settings and their doors.** (a) Two functions exported by the module of the
  REPL set the file and the length, the way `terminal-view-set-history-limit` does (the idiom of the
  tree): a person writes them in the init file, where the history is read again with them; the file set to
  `nil` keeps the history in the memory of the session alone (a person who wants no input of the
  REPL on the disk). (b) No setting: the path and the length are fixed. Recommended: (a).
  State: built on (a).

## Out of this piece

- `json-read-from-string` answers nil for a string of JSON that holds an escape (`"a\nb"`,
  `"\""`): the door reads no escape. For its own issue.
- A history that merges at once between two editors alive on the same file (Q-R, option b).
- A reader of the file by hand (Q-M): a command that shows the history of the file in a buffer.
- The transcript of the buffer across sessions is the workspace's (SPEC-495): the REPL opened in a
  new session shows the inputs of the session before and their values, and now recalls them too;
  a clear of the buffer is item 4 of the census.
- The other items of the census of the REPL: a long value over several lines, the definition of a
  name at point and the expansion of a macro, `eval-region` and the loading of a file not open, the
  inspector, the tracer.
- The points of items 1 and 2 that are for other issues stay in their specs
  (`SPEC-839-repl-completion.md`, `SPEC-839-repl-history-search.md`): M-x does not see a command
  typed at the prompt (#872), the list draws an input of several lines on one row by its line
  (#690), a match written on the line of the REPL loses the draft on Escape, a row of #807 at the
  edge of its limit, `helpful-rich-help` red on main.
- The debugger (left out by the user); #835; the gaps #818 to #822.

## Where the rest is

- The record of the run: `RECORD-839-repl-history-file.md`.
- The order of the tab: `LISPENV839-ORDER.md` (not committed); the handoff that led this item:
  `LISPENV839-HANDOFF.md` (not committed).
- The evidence (logs, probes, verdicts, coaches): `GRADE/839/` (not committed).
