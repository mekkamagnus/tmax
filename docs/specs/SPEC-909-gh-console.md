# SPEC-909 — A GitHub console over `gh` on comint: `M-x gh`, a line, `Enter`, the output under the line (#909)

Status: **landed on main `51ac18da3` on 2026-12-27 at 16:55**, grade 9 at round 2 (glm-5.4[1m], 2026-12-27 at 07:00:39; round 1:
grade 8 at 05:33, its findings fixed); the branch `issue-909`, from main `f3f3c5e84`, rebased twice (on `9ef7ce59f`, then
on `05664b52d`). **#909 CLOSED** at 16:56:03 by one comment (https://github.com/mekkamagnus/tmax/issues/909#issuecomment-8116359472) and the close command. The four findings MINOR of
round 2 are fixed after the 9. The walks of the mutants (51 of 52 killed by rows), the three chains of the end and the
Evidence are in the record, under "The chains of the end" and "Evidence". The twelve points under Open that carry no
decision stay proposals; Q-9 and Q-10 are DECIDED (2026-12-27).

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-909-gh-console.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

`M-x gh` opens a console: the buffer `*gh*`, on comint, in the major mode `comint-mode` that #908 built. The user
types the rest of a command of `gh` (`issue list --assignee @me`, `pr view 904`) and presses `Enter`: `gh` runs once
with the words of the line as its arguments, nothing added, in the folder of the file of the buffer that was current
when the console opened, so `gh` knows the repository. What `gh` writes lands under the line, its two streams in the
order it wrote them; a command that ends with a code that is not 0 leaves a line `[exit N]`. The lines are recalled
with `M-p` and `M-n` for the session alone. No key is bound. The program never reads what the editor typed, and a
command that runs is ended with its console. In a buffer of another mode no key changes.

This is phase 1 of a GitHub mode and the first test of comint in line mode (issue #909): one line in, text out, a
history, an end by the user. RFC-059 is not accepted: nothing of it beyond this is built here.

## Decisions of the user

- 2026-12-25: "I'm feeling that a first, light phase of github mode for tmax built over cli 'gh' would be a good test
  run for comint" (the user, quoted in the issue #909).
- 2026-12-25: "All five as proposed (Recommended)" (the dialog of the lead, at about 19:52; the comment on #909):
  - **A.** `Enter` runs `gh` with the line as its arguments, nothing added.
  - **B.** It runs in the folder of the file of the buffer that was current when the console was opened; a buffer
    with no file gives the folder of the daemon, and the message of `gh` says so.
  - **C.** The history is kept for the session only, not saved.
  - **D.** `M-x gh` only in phase 1; no key is bound.
  - **E.** Plain output, no colour.
- 2026-12-17: "Recommended options at once": a question no longer stops a piece (RFC-059, word 26 of the lead).
- 2026-12-27: "Not read, as built (Recommended)" (Q-9: a line is cut on blanks and no quote is read; a reader of quotes is for phase 2), and "It waits in order (Recommended)" (Q-10: a line given while a command runs waits for it) (the dialog of the lead at 16:43, brought to the tab in the order of the tab, "THE USER DECIDED").
- 2026-12-27: in the console an empty line sends nothing, as built (the issue #948, "Where it holds", on the answer "Send the empty line (Recommended)" of the user to Q-4 of #908: a REPL sends the empty line, a console sends nothing).

## What is built

**A console is a program of comint run by line.** The primitive `comint-console` (`src/editor/api/comint-ops.ts`)
makes a buffer of a program through the module (`comint-buffer-open`: empty, in `comint-mode`, with the keymap of the
mode) and opens in it a console of PROGRAM: each input line runs PROGRAM once, with the arguments the console was
given and then the words of the line. Nothing waits on the input: no program is started until a line comes.

- **The words of a line** are split on blanks. No shell stands between the line and the program: no quote is read (a
  quoted word is two words, their quotes kept), no operator and no glob acts (Q-9).
- **The command** is started in the folder the caller gave, with the environment of the editor as it stands, its
  input closed (a command that asks a question reads nothing of the editor), its error output on the stream of its
  output (so the two land in the order they were written), and as the leader of a process group of its own (the
  programs it starts are reached with it).
- **One command at a time.** A line given while a command runs is a line of the transcript at once and runs when
  that command has ended (Q-10).
- **The line of exit.** When a command ends with a code that is not 0, the line `[exit N]` follows its output; a
  command ended by a signal gives `128 + the number of the signal`. The text of the line is written in one place,
  where the editor wires the doors (`src/editor/tlisp-api.ts`); the manager only says the code. When the program cannot
  be started (`gh` is not on the PATH), what the system said lands in the buffer and the code is 127 (Q-7). A command
  that cannot be started because the folder of the console is gone while it is open puts a line that says so and the
  line `[exit 127]`; the console goes on and takes the next line (the fix after round 2: before it, the throw of Bun
  refused the queue of the console, which then took no line).
- **The end of a command.** `C-c C-c` gives the signal of the interrupt to the group of the command: it ends with
  `[exit 130]`, and the console stays. The console closed — its buffer killed by `buffer-kill` (the door of `:bd` and
  of `M-x kill-buffer`), removed by a state set from outside (the door of the command `kill-buffer` of the protocol),
  or left out by a workspace that is applied — or ended by `comint-kill`: the command that runs and the processes it
  started are ended (`endProcessTree`, #498: the polite signal, then `SIGKILL`), the lines that waited are not run,
  and the console is forgotten (`comint-list` no longer names it). The rule is the editor's, in one place: those
  told of a buffer that is gone are told by the three doors (`Editor.onBufferKilled`). A program that waits on the
  input of its buffer (`run-python`, `run-node`) is as on main when its buffer is killed (#623, #651).

**The command `gh`** (`src/tlisp/core/commands/gh.tlisp`, the module `editor/commands/gh`, loaded with the bindings):

- From the buffer that is current it opens the console `*gh*` in the folder of that buffer
  (`buffer-default-directory`: the folder of its file; the folder of the editor when it has none), shows it, and puts
  the editor in the `insert` state with the cursor on the input line (`comint-at-input`, exported by the module of
  comint since this piece). The status line says where its commands run.
- A second `M-x gh` shows the console that is open: the same buffer, its transcript and its history, one console by
  editor. The folder stays the one of the first opening (Q-5).
- A console whose buffer is gone and whose door was none of the three above (a buffer renamed) is dropped before a
  new one opens: its command is ended and it is forgotten.
- Measured (Bun 1.4.5, `/bin/sh` of macOS): a command that a shell starts with an ampersand ignores `SIGINT` and
  `SIGQUIT` (POSIX, a shell without job control), and the shell that waits on it waits on: on such a command
  `C-c C-c` ends nothing and no line of exit follows (measured: fifteen seconds, the buffer unchanged); another signal
  (`comint-signal` with `SIGTERM`) reaches the whole group, and closing the console ends it.
- No key is bound to it. The history is that of comint: kept by the manager for the session, written nowhere (C).

**What the rows use.** No row and no measure runs the real `gh` (it reads the login of the account): the `gh` of every
row is a stand-in named `gh`, in a folder the hook puts first on the PATH of the editor. The witness of the stand-in is
the door itself: before a row runs, a console of a program that is only in that folder is asked for a line through the
primitive, and its answer must land. (Measured on Bun 1.4.5: `Bun.which` and a spawn given no environment read the
PATH of the START of the process; the PATH put on the process reaches a program through the environment the spawn is
given. The console gives it.)

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `M-x gh` opens ONE buffer `*gh*` in the major mode `comint-mode`, in the `insert` state, its cursor on the input line; it is a buffer of comint; `gh` is a command of the editor with its page, and no key is bound to it: no binding of the table of the keys, no key of the keymap of comint, no line of the modules of the core | `test/unit/gh-console-909.test.ts`, the rows `C-1 …` |
| C-2 | A line then `Enter`: `gh` runs ONCE with the words of the line as its arguments, nothing added; its output is under the line; the cursor is on the next input line. The line stays in the buffer as it was typed; its words are split on blanks. `Enter` on an empty input runs nothing | the same file, the rows `C-2 …` |
| C-3 | The command runs in the folder of the file of the buffer that was current when the console opened; from a buffer with no file, in the folder of the editor. After another buffer is shown, a second `M-x gh` shows the console that is open and a line still runs in the folder of the first buffer | the same file, the rows `C-3 …` |
| C-4 | A line `[exit N]` is under the output when N is not 0, and there is none when N is 0; it is a line of the transcript and the cursor is on the input line under it | the same file, the rows `C-4 …` |
| C-5 | What the program writes on its error output lands in the buffer too, in the order it was written; a command that fails leaves its message and then its line of exit; a last text with no end of line is a line of its own, and the line of exit follows it | the same file, the rows `C-5 …` |
| C-6 | An output of 200 lines lands in the buffer whole, and the cursor is on the input line under it | the same file, the rows `C-6 …` |
| C-7 | `M-p` and `M-n` recall the lines of the console, and a recalled line is sent again as it is; a second `M-x gh` shows the console that is open (the same buffer, its transcript, its history, one console); a console whose buffer was renamed is not the console that is open: the next `M-x gh` ends it and opens a new one; the history is kept for the session only: no file is written | the same file, the rows `C-7 …` |
| C-8 | A buffer of another mode is as before: `Enter` in the `insert` state inserts a newline; `M-p` and `M-n` are bound to nothing they were not bound to on main: in a buffer with no file and in a buffer opened from a file | the same file, the rows `C-8 …` |
| C-9 | A command that runs: one at a time (a line given while one runs waits for it); `C-c C-c` ends it with `[exit 130]` in both states and the console stays; a signal given with `comint-signal` reaches the command and the processes it started; the console closed with `buffer-kill`, removed by a state set from outside, or left out by a workspace that is applied, and a console ended by `comint-kill`: the command and the process it started are ended, the lines that waited are not run and the console is forgotten; a state set from outside that keeps the console and a workspace that holds it end nothing; a line and an exit that come after `comint-kill` land nowhere; a command that cannot be started (the folder of the console is gone) is said under the line with `[exit 127]`, and the console goes on; `gh` not on the PATH: what the system said lands with `[exit 127]` and the console stays | the same file, the rows `C-9 …`; `test/unit/gh-console-client-909.test.ts`, the row `C-9 …` |
| C-10 | The primitive `comint-console` takes a program, a list of strings, a buffer and a folder: a wrong count, a wrong type or a folder that is not there is refused, and nothing is started and no buffer is made; a console of another program runs it with the words of the line after the arguments it was given, in the folder it was given; the status of a console is `running`, with no command and with one; a console opened again under the name of one whose command runs ends that command and the process it started | the same file, the rows `C-10 …` |
| C-11 | No row and no measure runs the real `gh`: the `gh` of every row is a stand-in named `gh`, and the door of a console is proven to reach it before a row runs | the witness in the hook of the two files; `RECORD-909`, "Measured before round 1" |
| C-12 | The manual has the section of the console and its command; the reference of T-Lisp has the entry of `comint-console` and the entries of the primitives the piece changes say what the code does, with examples that give what they say; every reader of the keys and of the modes passes; the readers that count the callables count the names of the piece | `test/unit/tlisp-reference-469.test.ts`, `test/unit/manual-mode-keys-470.test.ts`, `test/unit/manual-keys-470.test.ts`, `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts` |
| C-13 | Every new row is seen red before the change with the files of code of main as the base of the branch holds them (`f3f3c5e84` for the rounds, `9ef7ce59f` after the first rebase and `05664b52d` after the second, for the rows as they land), save the rows that guard what must not change (three of C-8 and one of C-1, green there by design), and green on the head of each round `(record)` | the table of the record |
| C-14 | The three typechecks pass | `bun run typecheck:src`, `typecheck:test`, `typecheck` |
| C-15 | The landing holds the checks the order names and their evidence is read `(record)` | the Evidence of the record |
| C-16 | Through the real client in a pseudo-terminal: `M-x gh`, a line, `Enter`, and the output of `gh` is on the screen under the line, the cursor of the terminal on the next input line; a line that fails shows its message and `[exit 1]`; `M-p` puts the line before on the input line of the screen; the command runs in the folder of the file that was shown when `M-x gh` ran; the console closed by the command `kill-buffer` of the protocol while a command runs: the command and its child are ended | `test/unit/gh-console-client-909.test.ts` |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

Every member is found by a search of the code on main `f3f3c5e84`, and counted again at `05664b52d`, the base after the second rebase, where the piece lands.

| Class | Count | Where the list comes from |
|---|---|---|
| The commands of the editor named `gh` on main | 0 (three commands BEGIN with `gh`: `ghost-anchor-set`, `ghost-text-clear`, `ghost-text-set`) | `rg -n '"gh"' test/fixtures/help-429/callables-of-main.json`; `rg -n '\bgh\b' src/tlisp/core` answers nothing |
| The primitives of comint on main | 9: `comint-run`, `comint-send`, `comint-kill`, `comint-signal`, `comint-process-status`, `comint-buffer-p`, `comint-history-prev`, `comint-history-next`, `comint-list` | `api.set("comint-…")` in `src/editor/api/comint-ops.ts` |
| The primitives of comint after the piece | 10: the nine, and `comint-console` | the same |
| The calls of `Bun.spawn` under `src/editor/api/comint-ops.ts` | 1 on main (no working folder given); 2 after the piece (the program that waits on the input, as on main; the command of a console) | `rg -n 'Bun.spawn' src/editor/api/comint-ops.ts` |
| The commands of the module `editor/commands/comint` exported after the piece | 12: the eleven of #908, and `comint-at-input` | `(export …)` of `comint.tlisp` |
| The keys bound under `comint-mode` | 6 before and after the piece: the piece binds none | `rg -n 'key-bind .*comint' src`; `keymap-set-key` in `comint.tlisp` |
| The modules of commands loaded by `normal.tlisp` | one more, `editor/commands/gh` | `(require-module editor/commands/gh)` in `src/tlisp/core/bindings/normal.tlisp` |
| The doors by which a buffer leaves an editor, and those told | 3: `Editor.killBuffer` (the primitive `buffer-kill`), `Editor.setEditorState` (a state from outside), `Editor.applyWorkspace` (a workspace applied); the piece tells those subscribed in each. The search names a fourth site, `Editor.renameBuffer`: the buffer stays under another name, so it is no door (the console of a renamed buffer: under the command `gh` above) | `rg -n 'buffers\.clear\(\)|buffers\.delete\(' src/editor/editor.ts` on main `f3f3c5e84`: four sites, three doors |
| The files of code of the piece | 7: `src/editor/api/comint-ops.ts`, `src/editor/editor.ts`, `src/editor/runtime/editor-api-context.ts`, `src/editor/tlisp-api.ts`, `src/tlisp/core/bindings/normal.tlisp`, `src/tlisp/core/commands/comint.tlisp`, `src/tlisp/core/commands/gh.tlisp` | `git diff --name-only <the base>..HEAD -- src` |
| The callables of the editor, and its commands | 310 commands and 1846 callables at `05664b52d` (the base after the second rebase; 1846 at `9ef7ce59f` and 1838 at `f3f3c5e84`); with the piece 311 and 1849 (the command `gh`; the function `comint-at-input`; the primitive `comint-console`) | `test/unit/command-docstrings-429.test.ts`, `test/unit/tlisp-repl-393.test.ts` (`round-end2-readers-a.log`) |
| The names in the inventory of the API | 506 on main `05664b52d`; 507 with the piece (`comint-console`) | `.chore44-baseline/api-names-static.txt`; `test/unit/editor-api-registry.test.ts` |
| The methods of the Editor | two more after the piece: `onBufferKilled` (public) and `tellBuffersKilled` (private; the baseline lists the names of the prototype) | `.chore44-baseline/editor-methods.txt`; `test/unit/chore44-baseline-inventory.test.ts` |
| The files under `test/` that name comint | 12 on main `05664b52d` (the fixture of the callables among them); 15 with the piece: the two files of rows, and `editor-api-registry.test.ts`, which names `comint-console` in its comment | `git grep -l comint <sha> -- test`, run on `f3f3c5e84`, on `9ef7ce59f`, on `05664b52d` and on the head |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text. By the rule of the user of 2026-12-17 the piece is built on the recommended options and goes on; the
lead brings the questions to the user. Points 1 to 8 are those the order of the tab names.

- **Q-1 (asks)** How the folder is given to the program. (a) A new primitive beside `comint-run`,
  `comint-console` (program, arguments, buffer, folder): a program run by line; `run-python` and `run-node` start
  where they start today. (b) An argument of `comint-run` and a wrapper program that reads the lines. Recommended: (a):
  no shell stands between the line and `gh`, the program never reads the input of the editor, and its two streams
  land in their order. State: open; built on (a).
- **Q-2 (asks)** The line of exit. (a) `[exit N]` under the output only when N is not 0. (b) Always. Recommended: (a).
  State: open; built on (a).
- **Q-3 (asks)** The echo of the command. (a) The line stays in the buffer as the user typed it (no `gh ` added),
  and the output follows under it. Recommended: (a). State: open; built on (a).
- **Q-4 (asks)** The console is closed while a command runs. (a) The command is ended with the console, its process
  and its children. Recommended: (a). State: open; built on (a), for the three doors by which a buffer leaves an editor.
- **Q-5 (asks)** A second `M-x gh`. (a) It shows the console that is open; one console by editor. Recommended: (a).
  State: open; built on (a).
- **Q-6** Where `gh` finds its login: in the environment of the daemon of the editor; tmax does nothing.
  Recommended: leave. State: open; nothing built.
- **Q-7 (asks)** `gh` is not installed. (a) What the system said lands in the buffer with its line of exit; the console
  stays. Recommended: (a). State: open; built on (a): on Bun 1.4.5 the words are
  `Executable not found in $PATH: "gh"`, and the code is 127 (the code of a shell).
- **Q-8 (asks)** An empty line on `Enter`. DECIDED 2026-12-27: an empty line sends nothing, as built (#948).
- **Q-9 (asks)** How a line becomes arguments. DECIDED 2026-12-27: "Not read, as built (Recommended)".
- **Q-10 (asks)** A line given while a command runs. DECIDED 2026-12-27: "It waits in order (Recommended)".
- **Q-11 (asks)** `C-c C-c` in the console. (a) It ends the command that runs (`[exit 130]`) and the console stays.
  (b) It ends the console. Recommended: (a). State: open; built on (a).
- **Q-12 (asks)** What the console shows when it opens. (a) Nothing: an empty buffer and its input line; the status
  line says where the commands run. (b) A first line in the transcript with the folder. Recommended: (a).
  State: open; built on (a).
- **Q-13 (asks)** A buffer whose folder is not there when `M-x gh` runs. (a) The primitive refuses a folder that is
  not a folder; the status line says so and nothing opens. Recommended: (a). State: open; built on (a).
- **Q-14** A command of `gh` that asks a question (`gh pr create` with no `--title` opens an editor). The command reads
  nothing of the editor: it ends by its own code and its line of exit follows. Recommended: phase 2 decides.
  State: open; nothing built.

## Out of this piece

- The rest of a GitHub mode: a list of issues drawn by tmax, a key to act on an issue, the completion of the words of
  `gh`, a bound key, colour, a history saved to a file.
- The six bugs of comint that are their own rows: #523, #525, #528, #623, #651, #524. A program that waits on the
  input of its buffer (`run-python`, `run-node`) is as on main when its buffer is killed: its end by the tree is #623,
  and its name on `comint-list` after a kill is #651.
- A buffer of comint that is renamed: its program stays under the old name, as on main for `run-python`.
- The rest of RFC-059.

## Where the rest is

- The record of the run: `RECORD-909-gh-console.md`.
- The order of the tab: `GH909-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/909/` (not committed).
- The issue: #909.
