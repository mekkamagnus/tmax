# SPEC-839-repl-clear — a command that clears the REPL (#839, piece 3, item 4)

Status: GRADE 9 at round 1 (glm-5.4[1m], 2026-12-25 at 01:57; the five MINOR of the record fixed at the bar and one
said) and LANDING on main on 2026-12-25: the commit that carries this line, pushed without force (its head and its hour
are in the comment on the issue and in the lines of the tab: a time is read from the clock, never typed for a push to
come); piece 3, ITEM 4 of the census of the
REPL (after the completion at the prompt, main `1b334cfd`; the search of the history, main `d8a86b2c`; the
history kept across sessions, main `1dccb184`) — built on the decision of the user of 2026-12-23 (Q-C "One by
one") and on its decisions of 2026-12-25 at 01:14 ("Clear the screen only", "Ctrl-L in the REPL"), on the recommended
option of the lead for the undo, and on the recommended options of Q-X to Q-AC below; the branch was rebased once before
the landing (on main `817aa0d6`, whose delta shares no file with the piece) and the LIGHTER SET ran on the rebased head,
which the head that lands differs from by this Status and the record alone (the record, M-27 and M-28); the issue
STAYS OPEN: the items 5 to 7 of the census follow, one by one

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-839-repl-clear.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

Piece 3 of three of #839 (`LISPENV839-ORDER.md`), its FOURTH item. The census of the REPL, posted
2026-12-22 at 23:36, recommended seven items; the user chose that they are built one by one. Item 4 is this
piece: a command that clears the buffer of the REPL. The other items (a long value over several lines, the
definition of a name and the expansion of a macro, `eval-region` and the loading of a file, the inspector, the
tracer) are not in it.

## Goal

The buffer of the REPL, `*tlisp-repl*`, keeps every input evaluated and what it printed, from the start of the
session and — by the workspace — from the sessions before. Nothing removes those lines: a session of work ends
with a buffer of hundreds of lines above the prompt. After the piece one command, `tlisp-repl-clear`, removes
the lines above the prompt and leaves the prompt line where it is, with the cursor and the draft typed there. It
is taken by `M-x` and by `C-l` at the prompt. The history of the inputs is not touched — `Up`, `Down` and `M-r`
offer the same inputs, and the file of item 3 keeps its lines — and the workspace saves what the buffer holds
after the clear. The piece is T-Lisp alone, in the module of the REPL: the command and one binding. No
primitive of TypeScript changes.

## Decisions of the user

- 2026-12-21 (about 14:00): "let's address the gaps as well. The goal is to get a proper lisp
  developing environment less the debugger" (comment 2 on #805): the three points of #839 are
  the piece of this tab, the debugger is left out.
- 2026-12-23, about 00:10 (a dialog of the lead; `LISPENV839-ORDER.md`), the census of
  the REPL: **Q-C: "One by one (Recommended)"** — the items 2 to 7 of the census are built one by
  one, each starting when the one before lands. This piece is the fourth.
- 2026-12-25, 01:14 (a dialog `/ask-user-question` of the lead; `LISPENV839-ORDER.md`, its last block), on
  item 4: **"Clear the screen only (Recommended)"** — asked "When you clear the REPL, what should be thrown
  away?"; the option said: "The clear wipes the screen and the buffer. Your typed inputs stay in the history and
  stay searchable. The values printed before the clear are gone from the saved session." And **"Ctrl-L in the
  REPL (Recommended)"** — asked "How should you call the command that clears the REPL?"; the option said:
  "Ctrl-L clears the REPL, as it does in a terminal. It is bound only if the editor really receives that key
  there and nothing else uses it."

The five points of the lead of 2026-12-25 at 00:46 (`LISPENV839-ORDER.md`) were proposals, each with its
recommended option. The decisions of 01:14 close the first four as they stood; the fifth (the undo) stands on
the recommended option of the lead, under Open (Q-Y).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | THE CLEAR, AT THE PROMPT. After inputs evaluated at the prompt, `tlisp-repl-clear` removes every line above the prompt line. The prompt line is then the first line of the buffer with the cursor on it, at the column it was; the mode is that of before the command (insert or normal); the buffer is not modified; the status line is as it was; the lines above the prompt are fixed again as they were before the first input of a fresh REPL (the prompt alone cannot be changed: an insert at its start is refused) | `test/unit/repl-clear-839.test.ts`: the rows `C-1 …` |
| C-2 | THE DRAFT STAYS. A draft typed at the prompt stays, whole, with the cursor on it; a draft of several lines keeps its lines, the cursor on its line and column, and the buffer is made again as a fresh REPL's is before its first input: the next input evaluates as before (one input over its lines, or an error), and a form of a file printed by `SPC l l` goes in as before | `test/unit/repl-clear-839.test.ts`: the rows `C-2 …` |
| C-3 | THE COLOUR, AND WHAT FOLLOWS THE CLEAR. After the clear the buffer has no range declared in a language and ONE range with a face, that of the prompt; after the next print — an input at the prompt, an error, a print from a file — the text, the fixed lines, the ranges in a language and the ranges with a face are those of a fresh REPL after the same print | `test/unit/repl-clear-839.test.ts`: the rows `C-3 …` |
| C-4 | THE HISTORY IS NOT TOUCHED. The history in memory is as it was: `Up` gives the input it would have given, `Down` past the newest gives the draft, `M-r` lists the same inputs, and an input recalled before the clear stays at the prompt with its place in the recall. The file of item 3 (`~/.config/tmax/tlisp-repl-history`) holds the same bytes before and after the clear | `test/unit/repl-clear-839.test.ts`: the rows `C-4 …` |
| C-5 | THE CURSOR ON A LINE THAT GOES. In the normal state, the cursor on a line above the prompt: after the clear it is at the start of the line of the prompt, the first line of the buffer, and the mode is still normal. On the line of the prompt or on a line of a draft it keeps its line among the lines that remain and its column (Q-AB) | `test/unit/repl-clear-839.test.ts`: the rows `C-5 …` |
| C-6 | NOTHING ABOVE THE PROMPT. With no line above the prompt — a fresh REPL, a REPL just cleared — the command changes nothing: the text, the ranges, the cursor, the mode, the flag of modification and the status line are as they were, and the history of the undo counts as many edits as before | `test/unit/repl-clear-839.test.ts`: the rows `C-6 …` |
| C-7 | THE UNDO: WHAT THE BUFFER DOES BY ITSELF. The command records no edit and forgets none. (a) A clear made in the insert state joins the visit of the typing (the rule of #452): `Escape` then `u` puts back the buffer as it was when that visit began — the lines, their colour, their fixed lines — and says `Undid: insert`; `C-r` makes the clear again. (b) A clear made in the normal state is not undone: `u` says `Already at oldest change` and the buffer stays as the clear left it. (c) After a clear in the insert state and an input evaluated, `Escape` then `u` says `Already at oldest change`: the print began the history anew | `test/unit/repl-clear-839.test.ts`: the rows `C-7 …` |
| C-8 | THE COMMAND AND ITS KEY. `tlisp-repl-clear` is a command of the module of the REPL, among the commands `M-x` lists. `C-l` is bound to it in the insert state of the mode of the REPL alone: `C-l` typed at the prompt clears; in the normal state of the REPL and in a buffer of another mode the key is bound to nothing and the buffer changes nothing; the status line says so: `Unbound key: C-l`, and in the insert state of another buffer `Unbound key in insert mode: C-l` — the note the handler of the insert state writes for a key that a major mode binds somewhere, as for `M-r` since item 2 | `test/unit/repl-clear-839.test.ts`: the rows `C-8 …` |
| C-9 | FROM ANOTHER BUFFER, NOTHING IS REMOVED. The command run by name from a buffer that is not the REPL (the way of `M-x`): that buffer keeps its text, its cursor and its mode, the buffer of the REPL is as it was, and the status line says `The clear of the REPL runs in the REPL` | `test/unit/repl-clear-839.test.ts`: the rows `C-9 …` |
| C-10 | THROUGH THE REAL CLIENT. (a) A transcript longer than the window: `C-l` typed in the terminal clears — the screen shows the prompt on its first row, the cursor of the terminal at the end of the prompt, the mode line in the insert state — and an input typed then prints as in a fresh REPL. (b) With the popup of the completion open, `C-l` closes the popup and clears; the draft is intact. (c) THE WORKSPACE: after the clear, `workspace-save` writes for the REPL an entry whose `content` is the prompt alone, `fixedLines` 0, `fixedPrefixColumns` the length of the prompt, one range with a face, no range in a language, `modified` false; in a NEW daemon and a NEW client on the same HOME the buffer comes back so, its prompt protected, an input typed by keys prints as in a fresh REPL and `Up` gives the newest input evaluated before the clear | `test/unit/repl-clear-client-839.test.ts`: the rows `C-10 …` |
| C-11 | THE INVENTORIES, THE MANUAL AND THE FILES AROUND. The two counting files are up to date (`command-docstrings-429`: one callable and one command more; `tlisp-repl-393`: one callable more); the frozen list of the API and the count of the registry do NOT change and stay green; the docstrings of the piece follow the rules of #447 and #448; the section of the REPL of the manual tells `C-l`, its command, what goes and what stays, that the history is not touched, and what `u` does after a clear; the page of the mode tells `C-l`; the `.info` file is built from the manual; `manual-mode-keys-470` and `description-rules-447` are green. The table of #502 (`daemon-call-guard-scripts`) is green as it stands: its pattern reads a `join` whose last argument is `tmax`, and no `join` of the new file of the real client ends so. The files of the pieces before that evaluate at the prompt in the editor of the process or read the real client are green | those files; `docs/tmax/tmax.texinfo`, `docs/tmax/tmax.info`; the diff in the record |
| C-12 | The rows of the piece are SEEN red on the tree of main before the code, by name (record) | the record, "Measured before round 1" |
| C-13 | At 9: the mutation run once (every mutant killed); the full unit suite once and the sweep once under the lock, compared by name with the baseline of the main the branch stands on after the rebase — or, when main moved and its delta shares no file of CODE with the piece, the lighter set the order gives this tab (the files that can see both, alone; the three typechecks; the sweep once); the typechecks (record) | the record, "Evidence" |

Every criterion has one ID that no round changes. A criterion that must change is changed in a commit
of its own that says why.

## The census of each class

Measured on 2026-12-25 between 00:50 and 00:58 on main `29449c88` (the base of the branch; no file of `src/`
changed), in the editor of the process and in a real daemon of the tree with its real client. The logs:
`GRADE/839/logs/p3i4-probe-a-1.log`, `p3i4-probe-a-2.log` (the row A7 alone), `p3i4-probe-b-1.log` to
`-3.log` (a log is never written over: the record says what each run taught). The probes:
`GRADE/839/probes-p3i4/probe-a.test.ts`, `probe-b.ts`. The lines M-1 to M-11 of the record say each measure.

| Class | Count | Where the list comes from |
|---|---|---|
| The commands of the module of the REPL, as they are named | 3 among the commands (`tlisp-repl`, `tlisp-repl-eval-at-point`, `tlisp-repl-history-search`) and 13 callables of the module: the noun of the thing, then a hyphen, then the act (`-enter`, `-quit`, `-recall`, `-resume`, `-history-search`): the piece is `tlisp-repl-clear`. No command of the editor is named for a clear of a buffer: the two with the word are `markdown-clear-results` and `markdown-datatable-filter-clear` (M-10) | `(callable-command-details)` and `(callable-command-details t)` read in the editor (the probe A, A15) |
| What a press of `C-l` does on main | nothing, nowhere: `Unbound key: C-l` in the insert state of the REPL, in its normal state, and in `*scratch*`; the buffer does not change. `key-binding-resolve` answers nil for it in the normal state of the REPL; the keymaps of the states `insert` and `normal` hold no binding of it. ONE binding of `C-l` is in the tree: the keymap of the datatable, the buffer of its own (M-2, M-3) | the probe A (A2, A3); `rg -n '"C-l"' src --glob '*.tlisp'` (2 lines, both `markdown/datatable.tlisp`) |
| The real client and the key | `Ctrl-L` (the byte `0x0c`) reaches the editor under the name `C-l`, in the insert state and in the normal state of the REPL; a binding of the mode made at run time runs on each press. With the popup of the completion open (11 rows drawn, `popup-at-point-open-p` t) the popup closes and the binding runs; the draft is intact (M-4) | the probe B, run 2 and run 3 (B3, B4) |
| What the buffer holds after two inputs | 5 lines; 4 fixed lines and the prefix of 7 columns on the prompt line; 2 ranges in a language (one by input) and 5 with a face (each prompt, the marker `=> ` of each value); the cursor at (4, 7); not modified (M-1) | the probe A (A1) |
| Why the lines cannot go as they are | the rule of the buffer: lines 0 to 3 are fixed and the prefix is fixed too — a delete of them is refused (`Failed to delete range: Cannot delete the fixed prefix`); `buffer-set-fixed-lines` with one argument lifts the two (the idiom of the print from a file: `tlisp-repl--print`). No primitive sets the whole text of a buffer; `buffer-delete-range` moves the ranges that follow the text and drops those whose text was replaced (`moveFaces`, `src/core/buffer-faces.ts`) (M-5) | `src/core/buffer.ts` (`withFixedLines`, `delete`, `endOfFixedText`); the probe A (A4, A5) |
| The clear by its primitives (the prototype) | text `TLISP> `, 0 fixed line and the prefix of 7, no language, ONE face (the prompt), the cursor where it was; the buffer marked modified (so the command ends with `set-buffer-modified-p nil`, as the print does). After an input: the same text, lines, languages and faces as a fresh REPL after that input (M-5) | the probe A (A5, A6) |
| The undo | on main, after a print `u` says `Already at oldest change` (the print forgets the history). After the prototype in the INSERT state: `Escape`, `u` puts the buffer of before back whole (`Undid: insert`), `C-r` clears again. In the NORMAL state: `u` says `Already at oldest change`. With `undo-history-forget` in the clear: a draft typed before it can no longer be undone (M-8, M-9, M-10) | the probe A (A8, A9, A10) |
| The cursor | `cursor-move` clamps line and column to the buffer (0, 99 gives (0, 7); 9, 0 gives (0, 0)). A cursor on a line of the transcript goes to (0, 0) (M-11) | the probe A (A11) |
| The screen | 41 lines in a window of 30 rows: the first row drawn is line 13; after the clear the prompt is on the first row and the cursor of the terminal at its end (column 12: 4 of the gutter, 7 of the prompt, 1) (M-12) | the probe B, run 2 and run 3 (B5, B6) |
| The workspace | after the clear the entry of the REPL holds `content` `TLISP> (zz-draft` (the buffer as it is), `fixedLines` 0, `fixedPrefixColumns` 7, one face, no language, and `modified` true with the prototype (which does not clear the flag). A NEW daemon brings the buffer back with its prefix protected: an insert at (0, 0) is refused. `(workspace-save)` answers nothing on the wire (M-13) | the probe B, run 3 (B7, B8) |
| The print from a file after a clear | `SPC l l` in a buffer of T-Lisp prints in the cleared REPL as in a fresh one (the text, the languages; the ranges with a face stand in another ORDER than after a print at the prompt: read, not judged) (M-6) | the probe A, run 2 (A7) |
| The history | the prototype leaves it: `Up`, `Up`, `Down`, `Down`, `M-r` as before; the file of item 3 is there (M-7) | the probe A (A14) |
| The model | comint: `comint-clear-buffer` on `C-c M-o` — "Clear the comint buffer": the buffer cut to its last prompt. Eshell: `clear` scrolls the text out of sight and `eshell/clear-scrollback` erases the buffer. ielm and the REPL of SLY are comint (M-14) | `/Applications/Emacs.app/Contents/Resources/lisp/comint.el.gz` (line 2691) and `eshell/em-basic.el.gz` (line 865), read on the machine of the user |
| The inventories a new command turns red | 2: `command-docstrings-429.test.ts` (the callables 1784 and the commands 289 on main) and `tlisp-repl-393.test.ts` (1791) — each by one. The frozen list of the API and the count of the registry change not: the piece adds no primitive (the record of item 3, M-19) | the two files |
| The rows that hold the texts the piece writes | `manual-mode-keys-470` (every key of a mode is an item of its section, in the table of its state); `description-rules-447` (R1 to R6 on every docstring); `special-forms-428` S-8 (the page of apropos for `form` is frozen: no docstring of the piece holds the word); the row C-6 of `repl-history-839` (the table of the insert state of the manual) | `rg -n "S-8" test/unit/special-forms-428.test.ts`; `test/unit/manual-mode-keys-470.test.ts`, `test/unit/description-rules-447.test.ts` |
| The test files the piece adds and the table of #502 | 2: `repl-clear-839.test.ts` (the editor of the process) and `repl-clear-client-839.test.ts` (the real client). The second names `.config`, `tmax` in a `join` (the file of the workspace), but never as the LAST argument: the pattern of the table (`ENTRY_IN_A_STRING`: `join(…, "tmax")`) does not read it, and the file is green with the new file present (11 pass; the record, M-21). The first draft of the census said the file had to be classed: corrected before round 1 | `test/unit/daemon-call-guard-scripts.test.ts` (its `ENTRY_IN_A_STRING`); `GRADE/839/logs/p3i4-502-before.log` |
| The test files that name the module of the REPL, and those that evaluate at its prompt | 21 files under `test/unit` name the module. 9 call `(tlisp-repl)`; of those, 5 evaluate at the prompt in the editor of the process (`tlisp-repl-393`, `repl-colour-490`, `repl-completion-839`, `repl-history-839`, `repl-history-file-839`) and each has a HOME of its own by row; 3 drive the real client with a HOME of their own (`repl-completion-client-839`, `repl-history-client-839`, `repl-history-file-client-839`), which open it by keys. The other four of the nine open the REPL and type nothing at its prompt (`ranges-travel-495`, `reload-module-406`, `scratch-buffer-805`, `workspace-major-mode-496`). The piece adds one file to each group, both with a HOME of their own (`repl-clear-839`, `repl-clear-client-839`) | `rg -l 'tlisp-repl' test/unit` (21 lines); `rg -l '\(tlisp-repl\)' test/unit` (9 lines) |
| The names the piece adds | 1 command of T-Lisp exported by the module (`tlisp-repl-clear`), 1 message of the module (private), 1 binding; nothing of TypeScript | `git diff 29449c88..HEAD -- src` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

The labels Q-A to Q-C are those of the CENSUS, Q-E to Q-H those of item 1, Q-I to Q-K those of
item 2, Q-L to Q-S those of item 3. The points of this item begin at Q-T. Q-T to Q-Y were the five points
the lead wrote at 00:46 with their recommended options; four are decided by the user on 2026-12-25 at 01:14
(under "Decisions of the user").

- Q-T: DECIDED 2026-12-25: "Clear the screen only (Recommended)" — the lines above the prompt are removed.
- Q-U: DECIDED 2026-12-25: "Clear the screen only (Recommended)" — the history of the inputs is not touched.
- Q-V: DECIDED 2026-12-25: "Clear the screen only (Recommended)" — the workspace saves what the buffer holds (C-10 c).
- Q-W: DECIDED 2026-12-25: "Ctrl-L in the REPL (Recommended)" — one command, `tlisp-repl-clear`, on `C-l` at the
  prompt, its condition measured (the census: the real client delivers the key; nothing else binds it). The state
  of the key is Q-X.
- **Q-X (asks) In which state `C-l` is bound.** (a) The insert state alone: a clear is made at the prompt,
  where a person is when the transcript is in the way; `C-l` stays bound to nothing in the normal state of
  every buffer, as it is today (one binding of it in the tree, the keymap of the datatable); and only from the
  insert state can `u` bring the lines back (Q-Y), so the key has one rule of undo. (b) Both states of the
  REPL: `C-l` clears too after `Escape`. Recommended: (a), the precedent of `M-r` (item 2). `M-x
  tlisp-repl-clear` clears from either state. State: built on (a).
- **Q-Y (asks) The undo.** (a) What the buffer does by itself: the command records no edit and forgets none.
  From the insert state `Escape` then `u` puts the lines back (with what was typed in that visit), until the
  next print; from the normal state the clear is final. (b) The clear forgets the history of the undo, as a
  print does: final from both states. Measured: with (b) a draft typed before the clear in the same visit can
  no longer be undone, and the visit of the typing being closed, what is typed after the clear is undone by no
  `u` either. (c) A clear records an edit of its own: `u` brings the lines back from both states until the next
  print. Recommended: (a) — nothing is lost that `u` could bring back today, and no undo of its own is built;
  (b) loses the undo of a draft. State: built on (a); C-7 says what `u` does in each case. A consequence,
  named by the grader of round 1 (the record, F-4) and not changed: after that `u` the text the module keeps for a
  reopening still holds the prompt alone, so a buffer killed then — and not left with `q`, which keeps the buffer as
  it is — opens again cleared.
- **Q-Z (asks) From another buffer.** (a) Nothing is removed and the status line says `The clear of the REPL
  runs in the REPL` (the way of the search of the history, item 2). (b) The command shows the REPL and clears
  it. Recommended: (a): a command run by name from the buffer of a file must never remove a line of that file.
  State: built on (a).
- **Q-AA (asks) What the status line says after a clear in the REPL.** (a) Nothing: the status line is as it
  was. (b) How many lines went. Recommended: (a), as comint says nothing, and as a print says nothing. State:
  built on (a).
- **Q-AB (asks) The cursor on a line that the clear removes** (the normal state: a person reads the
  transcript). (a) It goes to the start of the line of the prompt, the first line of the buffer; the mode is
  unchanged, `A` or `o` goes to the prompt as before. (b) The command goes to the prompt in the insert state.
  Recommended: (a): "the mode is unchanged" (the point 1 of the lead). State: built on (a).
- **Q-AC (asks) A transcript already empty.** (a) The command changes nothing and says nothing. (b) The status
  line says that nothing was above the prompt. Recommended: (a). State: built on (a).

## Out of this piece

- `Enter` with the cursor on an earlier line of a draft of several lines adds a line at the cursor instead of
  evaluating the draft (the probe A, A6: read, not judged; the empty line after a form is #835).
- After a print from a file (`SPC l l`) the ranges with a face of the REPL stand in another order than after a
  print at the prompt (the probe A, A7: read, not judged; the text and the languages are the same).
- `(workspace-save)` answers nothing on the wire (the probe B, run 3): for the tool.
- `takeKeys()` of the helper of the real client asks for the cursor at 1:1 and throws at the prompt of the
  REPL (the probe B, run 1): known since item 3 (its record, M-16).
- The transcript of the buffer across sessions is the workspace's (SPEC-495).
- The other items of the census of the REPL: a long value over several lines, the definition of a name at
  point and the expansion of a macro, `eval-region` and the loading of a file not open, the inspector, the
  tracer.
- The points of items 1 to 3 that are for other issues stay in their specs (`SPEC-839-repl-completion.md`,
  `SPEC-839-repl-history-search.md`, `SPEC-839-repl-history-file.md`): M-x does not see a command typed at
  the prompt (#872), the list draws an input of several lines on one row by its line (#690), a match written
  on the line of the REPL loses the draft on Escape, a row of #807 at the edge of its limit, `helpful-rich-help`
  red on main, `json-read-from-string` reads no escape, `mkdir` speaks on the status line.
- The debugger (left out by the user); #835; the gaps #818 to #822.

## Where the rest is

- The record of the run: `RECORD-839-repl-clear.md`.
- The order of the tab: `LISPENV839-ORDER.md` (not committed); the handoff that led the items before:
  `LISPENV839-HANDOFF.md` (not committed).
- The evidence (logs, probes, verdicts, coaches): `GRADE/839/` (not committed).
