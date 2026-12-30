# RFC-066: a command menu for each program of comint — the marked rows or the region are its input

**Status:** PROPOSED on 2026-12-28 at 13:14 (brought up to date the same day after its grading round). Written by the tab `work-949-command-menu` on the idea of the user
(issue #949). **Decided by the user:** the idea and the terms of the issue, and nothing more (the table below).
**Everything else is a proposal:** the design (§4), the pieces (§5) and the nine open points (§7), each with ONE
recommended option: the recommendation of the lead where the order of the tab gave one, changed where the code or
the help of `gh` measured otherwise (O-1, O-4, O-6), one the order gave none for (O-7), and two the tab found (O-8, O-9). **Nothing is built:** this RFC comes with no code and no test. It lands as a pull
request that stays open for the user, and #949 stays open until the user decides.

**Tracking issue:** #949.

Related: #908 (a buffer of comint is a prompt buffer), #909 (the console of `gh`), #948 (the empty line a REPL
sends), #523 (the end of the input), #950 (a list of GitHub issues as a face of the row engine: an idea, its RFC is
to come, nothing of it is built), #863 (the row engine and its marks), #839 (the argument string of `(interactive)`),
#702 (totem: actions on the thing under the cursor), #956 (`M-x` is unbound in the visual state), #958 (on the real
client the input line can be under the status line), RFC-059 (comint in line mode: parked), RFC-062 (`dart`, then
`act`), RFC-064 (the form of this RFC).

## 0. Summary

tmax can already talk to two programs in a buffer: Python at its prompt (`M-x run-python`, #908) and `gh` in its
console (`M-x gh`, #909). To run a command the user types its WHOLE line in that buffer and presses `Enter`. For a
command with switches, and for the same command on five issues, that is typing the same line five times.

This RFC gives **each program of comint a menu of its commands**, on the model of the menus of Magit:

1. The menu opens with **the current selection as its scope**: the marked rows of a list, the region of a file, or
   the word under the cursor. The scope is read once, when the menu opens.
2. **The switches are set inside the menu**, and seen there while they are set.
3. **A value that is missing is asked in the minibuffer**, with completion.
4. **An action runs the command once for each item of the scope**, through the same door as a line typed in the
   buffer. The line and its output land in the buffer of the program.
5. **A command that changes things shows its plan and asks `y`** first.
6. For Python, a command can also **send the region as its input**.

**DECIDED 2026-12-29 (O-2): the menu lives in the MINIBUFFER — the prompt, its completions, the plan and the `y`
on the prompt line — never in a popup of its own.** The word of the user: "In general the mini buffer should be
used for option selection". §4.2 holds it; §8's drawings show the earlier shape. The scope of O-1 waits for #950
(the marked issues), and the keys wait for the user (O-5).

It is built as **one engine in T-Lisp and one declaration by program**: the engine draws the menu, keeps the
switches, asks for a missing value, makes the plan and hands the commands over; a declaration is data that says
what the switches and the actions of one program are. TypeScript grows only what is factual (§4.10).

## Decisions of the user (the trail)

Two at the writing of this RFC, then the nine open points of §7 on 2026-12-29. Nothing else in this RFC is a
decision of the user.

| When | The word of the user (the dialog of the lead; the label chosen, quoted) | What it fixes |
|---|---|---|
| 2026-12-27 at about 16:38 | "1 but also since it is comint we can move a lot of commands to be able to be executed from the minibuffer with inputs and selections" (on #935; quoted in the issue #949) | the idea: the commands of a program run with inputs and selections |
| 2026-12-27 at 16:54 | "word" (the issue #949 was rewritten with its terms, and the user agreed to the rewrite) | the terms: a command menu, its switches set inside it, a value asked in the minibuffer, once per selected item, the same path as a line typed, a plan and `y` for what changes things, and for Python a region sent as input |
| 2026-12-29, between 17:20 and 18:40 | nine dialogs on §7; the labels are quoted in §7, each DECIDED | O-1 to O-9 of §7 |
| 2026-12-29, with O-2 | "In general the mini buffer should be used for option selection" | a GENERAL rule, beyond this RFC: a choice among options is made in the minibuffer, not in a popup of its own |

The nine decisions were put to the user by a T3 Code session (eight dialogs of `/ask-user-question` between 17:20
and 18:40; the brief of the lead: `~/.cache/tmax-lead/TRIAL-BRIEF-2026-12-29.md`, §3.3). The section §7 holds them
in place of its open points.

## 1. The problem, in plain words

A user has three issues to close. Today they do this:

1. `M-x gh`. The console `*gh*` opens.
2. Type `issue close 949 --reason completed`. Press `Enter`. Wait.
3. Type `issue close 958 --reason completed`. Press `Enter`. Wait.
4. Type the third line the same way.

Four things cost time here:

- **The line must be remembered and typed whole.** Which switch closes an issue as "not planned"? The console
  offers no completion of the words of `gh` (SPEC-909, "Out of this piece", `docs/specs/SPEC-909-gh-console.md:181`).
- **The same line again for each item.** The selection that exists somewhere else (three rows marked in a list) is
  not an input of the console.
- **A value with spaces cannot be given.** A line is cut on blanks and no quote is read
  (`src/editor/api/comint-ops.ts:207`); SPEC-909 records that rule as decided on 2026-12-27 (its Q-9), and this RFC
  does not touch it. A comment of two words does not go through a typed line.
- **Nothing says when a command is over.** The console writes `[exit N]` only when `N` is not 0
  (`src/editor/tlisp-api.ts:2653`), and its status is `running` even when no command runs
  (`src/editor/api/comint-ops.ts:280`).

And a command that changes things is not undone: an issue closed is closed. Today the only guard is that the user
typed the line.

## 2. What stands on main `e0a05217f`

Every line of this section was read in the code at `e0a05217f`.

### 2.1 The two ways a program runs

| | A REPL: `run-python` | A console: `gh` |
|---|---|---|
| Started by | `comint-run` (`src/editor/api/comint-ops.ts:344`) through `ComintManager.run` (`:86`) | `comint-console` (`:393`) through `openConsole` (`:133`) |
| The program | `python3 -i` on pipes (`src/tlisp/core/commands/comint.tlisp:60`; `stdin: "pipe"`, `comint-ops.ts:96`) | nothing runs until a line comes (`comint-ops.ts:129-131`): each line is ONE process |
| A buffer | `*python-repl*` (`comint.tlisp:60`) | `*gh*` (`src/tlisp/core/commands/gh.tlisp:14`) |
| The input | what `Enter` sends, written to the pipe (`comint-ops.ts:210-212`) | the words of the line as arguments (`comint-ops.ts:170`) |
| When it ends | when the user sends the end of the input (`comint-eof`, `comint.tlisp:257`) | when its buffer is killed (`bufferKilled`, `comint-ops.ts:272`) |
| An empty line | is sent (the property of the program, `comint-ops.ts:44`) | sends nothing (`comint-ops.ts:149`) |

### 2.2 A line typed in the console

The lines of the buffer above the input are its **transcript**: what was typed and what the program wrote (`comint.tlisp:9-11`).

- `Enter` calls `comint-send-input` (`comint.tlisp:284`, `:194`), which calls `comint-send-line` with the text of
  the input line (`:173`). That function is private: the export list of the module is `comint.tlisp:2-3`.
- The primitive `comint-send` gives the text to the manager (`comint-ops.ts:483`), which cuts it on blanks
  (`:207`) and queues it (`:208`).
- The commands run one at a time (`:161`). Each is started as `/bin/sh -c 'exec "$@" 2>&1'` (`:170`), in the folder
  of the console (`:171`), with `stdin: "ignore"` (`:173`), the environment of the editor as it stands (`:178`), at
  the head of a process group of its own (`:180`).
- Each line the command writes goes into the buffer above the input (`comint-ops.ts:191`; `src/editor/tlisp-api.ts:2623-2634`).
  When the code is not 0 the editor writes `[exit N]` (`src/editor/tlisp-api.ts:2650-2654`).
- The folder is read ONCE, when the console opens (`gh.tlisp:36-38`): one console by editor.

### 2.3 The keys and the state of a buffer of comint

The keys are bound in `comint-mode` alone (`comint.tlisp:284`, `:287`, `:291` in the table of the editor; the
keymap at `:70-73`): `Enter` in both states, `C-j`, `M-p`, `M-n`, `C-c C-c` and `C-d`. No key is bound to `gh` (`gh.tlisp:8`). The lines of the transcript are fixed: a
change is refused (`comint.tlisp:9-11`; a line sent becomes fixed, `:181-182`).

### 2.4 What a selection is on main

- **The marked rows of a list.** The row engine keeps a mark by the target and the line of its record
  (`src/tlisp/core/commands/rows.tlisp:737`): `rows-marks` answers the marks as keys (a target and a line), not records (`:741-747`). The FACE of a
  list says what the engine cannot know (`:30-43`). The marks go with the list when it closes (`:738-739`). The
  list of GitHub issues that would give the menu its issues is #950: an open idea, with no RFC and no code.
- **The region.** It is the selection of the visual state, read by `visual-get-selection`
  (`src/editor/api/visual-ops.ts:197`); `eval-region--source` reads one of the three kinds
  (`src/tlisp/core/commands/eval.tlisp:147-179`). The handler of that state reads ONE key: no sequence can be typed
  there (`eval.tlisp:141-143`), and `M-x` is unbound in it (#956). `Z` evaluates a region from one key bound in the
  visual state (`eval.tlisp:266`).
- **The word under the cursor.** `symbol-at-point` answers it (`src/editor/editor.ts:1390-1391`).

### 2.5 What a menu can lean on

- **A popup at a point of the buffer** exists since #807: `popup-at-point-show` takes rows (a text, or a text and
  an annotation), the row that is selected, and the keys of the popup with their forms
  (`src/editor/api/at-point-popup-ops.ts:45-88`). T-Lisp decides WHAT it shows; the frontends place it (`:14-17`).
  A key that is not one of its own closes it (`src/editor/editor.ts:3031`). **Not used here: O-2 was decided for
  the minibuffer (§4.2).**
- **A value asked in the minibuffer with completion** exists since #839: the argument string of `(interactive)`
  asks the codes `s`, `n`, `f`, `b` and `t` (`src/tlisp/core/commands/execute-extended-command.tlisp:152`), one
  prompt at a time (`:93-96`), through `read-from-minibuffer` and `completing-read` (`:192-198`).
- **A `y` asked and tied to its opening** exists in the task list: the edit of the tags asks it through
  `read-from-minibuffer` with an accept function (`src/tlisp/core/commands/markdown/datatable.tlisp:2137-2144`), and
  its accept reads `y` at `:2155`.
- **A plan** exists in the refile of the task list: `markdown-datatable-refile-plan` reads and checks everything and
  writes nothing (`datatable.tlisp:2737`). Its accept then carries the plan out at once, with no `y`
  (`:2977-2994`): on main, the plan is the refile's and the `y` is the tags'.

### 2.6 What was measured before, and holds here

- A block of Python runs after an empty line reaches it (`docs/specs/RECORD-908-comint-prompt-buffer.md:43`, M-8),
  and the primitive `comint-send` with `"\n"` sends that line (`docs/specs/RECORD-948-empty-line.md:34`, M-2).
- No marker was found in the output of six programs started three ways, and nothing tells that the program has
  finished with a command: RFC-059 says it in its §3.2 (`docs/rfcs/RFC-059-comint-line-mode.md:472-475`) and its §3.7 (`:711-713`).
- The prompts `>>> ` of Python are not in the buffer on main (#525 is open) (`docs/specs/SPEC-948-empty-line.md:161-163`).
- No test may run the real `gh`: it reads the login of the account (`docs/specs/SPEC-909-gh-console.md:90`, `:110`).

## 3. The model: the menus of Magit

The issue names the model: the transient menus of Magit. **The link of the issue does not open today.**
<https://magit.vc/manual/transient.html> answered 404 on 2026-12-28 at 12:59, as did `https://magit.vc/manual/transient/`
and `https://magit.vc/transient/`, and <https://transient.org/> is a parked domain. The manual was read in the
repository of the package instead: `docs/transient.texi` of `magit/transient` (the branch `main`), fetched the same
day. A copy is with the papers of the tab. Every quote below is from that file.

- What it is: "Transient is the library used to implement the keyboard-driven menus in Magit." (`transient.texi:119-120`).
  Among "Some things that Transient can do": "Display current state of arguments" and "Rendering arguments for
  controlling CLI programs" (`:132`, `:142`).
- The two kinds of keys: "There are two kinds of commands that are available after invoking a transient prefix
  command; infix and suffix commands. Infix commands set some value (which is then shown in the menu buffer), without
  leaving the transient. Suffix commands, on the other hand, usually quit the transient and they may use the values
  set by the infix commands, i.e., the infix arguments." (`:224-229`)
- The scope: "Some transients have a sort of secondary value, called a scope." (`:1908`)

**In the words of this RFC.** An **infix** is a switch or a value set inside the menu before the action runs. An
**action** is what a key of the menu runs once, with the infixes set. The **scope** is what the whole menu acts on,
fixed when the menu opens.

Four words of the house, as this RFC uses them. A **door** is the one function or primitive through which a thing
is done (`comint-send` is the door of an input). A **face** is the module that opens a list of the row engine for
one use (`rows.tlisp:30`). The **transcript** is the lines of a buffer of comint above its input. A **stand-in** is
a program written for the tests under the name of the real one.

**Where the other models the issue names were read, and what each gives:**

- Emacs passes a region to a command as its input: "M-| (shell-command-on-region) is like M-!, but passes the
  contents of the region as the standard input to the shell command, instead of no input."
  (<https://www.gnu.org/software/emacs/manual/html_node/emacs/Single-Shell.html>, opened on 2026-12-28). It is the
  second reading of "send the region" in §4.9.
- Jupyter: every request is named, and the kernel says when it starts and when it ends: "The kernel receives that
  request and immediately publishes a status: busy message on IOPub" and then "the kernel publishes a status: idle
  message" (<https://jupyter-client.readthedocs.io/en/latest/messaging.html>, opened on 2026-12-28). The words
  "busy" and "idle" of the issue come from there (§4.5). A protocol needs a kernel by language: out of this RFC.
- VS Code has three kinds of inputs for a task: "promptString: shows an input box to get a string from the user.",
  "pickString: shows a Quick Pick dropdown to let the user select from several options." and "command: runs an
  arbitrary command." (<https://code.visualstudio.com/docs/editor/variables-reference>, opened on 2026-12-28). A
  task has no scope: it is the same limit the issue names.

## 4. The design

Every rule of this section that §7 leaves open is a proposal; the ones §7 marks DECIDED are decisions of the user.
The piece that builds it measures what §5 says, and what no measurement covers says so.

### 4.1 One declaration by program

A **declaration** is data in T-Lisp: one hashmap by program, the way a face opens its list with a hashmap
(`rows.tlisp:30-43`). Its fields:

| Field | What it says |
|---|---|
| the program | `gh`, `python` |
| the buffer | where its commands run and their output lands: `*gh*`, `*python-repl*` |
| the way it runs | a console (one process by command) or a REPL (a program that waits on its input): the two doors of §2.1 |
| the scope | what an item is for this program (an issue, a word, the lines of a region), and the function that makes an item out of a marked record |
| the infixes | each: its key, its label, its kind (a switch on or off, a value, one of a fixed list), its default, its prompt and its completion table when the value is missing, and the words it gives the command |
| the actions | each: its key, its label, the words of the command with holes for the item and the infixes, whether it changes things, and whether it runs once by item or once with every item |

The shape of the declaration is measured in the piece before its names are fixed, as the names of RFC-064 were
(`docs/rfcs/RFC-064-file-changed-on-disk.md:153-154`). What the first declaration says, in words: the menu of `gh`
has the infixes `reason` (one of `completed`, `not planned`) and a closing comment (asked in the minibuffer), and
the actions close, comment and view, with one key that shows the console; the menu of Python has the action send.
The drawings of §8 show two actions more, `edit` and `run`: both belong to the fourth piece. The user can add a declaration from `init.tlisp`, because it is data; two are written.

**The engine** is one module of T-Lisp (`editor/commands/command-menu`), as `rows.tlisp` is one engine for every
face: it reads the declaration, draws the menu, keeps the infixes while the menu is open, asks for a missing value,
makes the plan and hands the commands over. T-Lisp owns every one of these decisions (`rules/editor.md:20-43`).

### 4.2 Where the menu lives and how it is drawn

**DECIDED (O-2, 2026-12-29): the menu is NOT a popup of its own. It lives in the MINIBUFFER.** The word of the
user, quoted: "In general the mini buffer should be used for option selection" — a general rule of the user, beyond
this RFC. The two drawings of §8 were made before the decision and show the earlier shape; the row of the keys and
the rows of the switches become the prompt of the minibuffer and its completions.

- **It is the minibuffer**, over the buffer that is current: the list, the file or the console. That buffer does not
  change, its cursor does not move and its marks stay while the prompt stands, as with every prompt of the
  minibuffer (`docs/specs/RECORD-908-comint-prompt-buffer.md`). The prompt names the program and the scope
  (`gh menu (3 issues marked): `), and typing narrows the actions, as `SPC x a` narrows the agents.
- **What it shows and asks.** One prompt that names the program and the scope; the infixes with a value that is not
  the default are shown on the prompt line as they are set; an infix whose value is missing asks in the minibuffer,
  with completion; the actions are completed as words. §8 has the two drawings of the earlier shape; the first piece
  draws the minibuffer's own screens and shows them to the user before anything is bound.
- **Its keys.** A switch of a fixed list turns as its word is completed or cycled; a value that is typed opens the
  usual question of the minibuffer; an action runs when its name is completed and `Enter` is pressed. `C-g` closes
  the menu and nothing runs, as it closes a list of the row engine, which leaves `C-g` and `Escape` to the handler
  (`rows.tlisp:62-63`).
- **What leans on what.** What the menu asks and completes is T-Lisp; the minibuffer and its completion are on main
  (`docs/specs/SPEC-908-*`, the prompt buffer of a program). No display primitive of TypeScript is needed: the popup
  at a point of #807 is NOT used here.

### 4.3 The input of the menu: the scope

The scope is a list of **items**. It is read ONCE, when the menu opens, and kept until the menu closes. In this order:

1. **The marked rows of the list that is current.** When the buffer is a list of the row engine and rows are marked,
   each mark is an item (`rows-marks`, `rows.tlisp:741-744`). A mark is a key, so the FACE of the list says what
   the item is (the number of an issue): by a function it names, as it names its `draw` and its `keymap`
   (`rows.tlisp:34-41`). **This source waits for #950:** no list of issues exists on main.
2. **The region of a file.** It is read as `eval-region--source` reads a selection (`eval.tlisp:147-179`). Because
   the visual state reads one key (`eval.tlisp:141-143`), the menu of a file is opened by ONE key bound in that
   state, as `Z` is. The selection ends when the menu opens; its lines are kept by the menu.
3. **The word under the cursor.** An issue by its number or by its address, read with `symbol-at-point`
   (`src/editor/editor.ts:1390`): no menu exists on main, and this is the only scope of `gh` that the first piece can read, because the list of #950
   is not built.
4. **When no row is marked**, the row under the cursor is the one item. The refile of the task list acts on the
   rows it was opened for, and its accept "moves every row with its subtree and clears the marks"
   (`datatable.tlisp:2978`). O-9 asks what happens when there is no row either.

The scope is on the first line of the menu. A list that changes after the menu opened (a row unmarked, a file
saved) changes nothing: the plan of §4.6 is built from the items the menu kept, and the piece measures what happens
when one of them is gone when the command runs.

### 4.4 The path of a run: the same door as a line typed

An action does not start a process of its own. It hands its command to the console of the program, which runs it as
it runs a line typed: one at a time, in its folder, with the environment of the editor, its lines above the input,
`[exit N]` when `N` is not 0, `C-c C-c` to end it (§2.2). Three things differ, each by a rule of main (where the output lands is O-3, and the list of words is O-8):

1. **The line is not on the input line.** `comint-send-line` sends the text of the input line (`comint.tlisp:173-192`)
   and is private (`:2-3`). The module of comint gets ONE function that submits an input; `Enter` and the menu both
   call it. Called from the menu it writes the line in the transcript, above the input line, the way a line of
   output goes in (`comint-transcript-add`, `comint.tlisp:133-146`), and a draft on the input line stays there.
2. **The menu gives a LIST of words.** A line typed is cut on blanks (`comint-ops.ts:207`), by the decision recorded
   in SPEC-909 (Q-9). A comment of two words must stay ONE argument. The manager already takes a list:
   `runLine(inst, words)` (`comint-ops.ts:156`) gets `console.args` and then the words (`:170`). The menu hands
   its list to that door, and the line written in the transcript shows a value with blanks between quotes, the way
   a person reads a command. The rule of a line typed does not change.
3. **Once by item.** The menu makes the words of each item, in the order of the scope, and hands them over together:
   the queue runs them one after the other (`comint-ops.ts:161`). A declaration may say that an action runs ONCE
   with every item: `gh issue edit 23 34 --add-label "help wanted"` takes several numbers in one call
   (`gh issue edit --help`, an example of the command).

**The folder.** The console runs in the folder read when it opened (`gh.tlisp:36-38`), whatever buffer the menu
was opened from. An item of another repository would be looked for in the folder of the console. So the plan shows,
for each command, the repository it runs in, and an item that names another repository is given `--repo` with it.

### 4.5 How the program says it is busy, and then idle

- **A console knows both.** Busy when a command starts; idle when the last one ends. On main nothing says which it
  is: the manager sets and clears the process of the command in a private field (`comint-ops.ts:190`, `:194`) and
  answers `running` for a console with no command (`:280`). The manager keeps the count of the commands that run or
  wait, and answers it by one primitive; T-Lisp says what it means. While they run, the status line says
  `gh: 2 of 3 commands run`; when the last has ended, one message says how many ended well and how many did not,
  and names the buffer to read.
- **A REPL on a pipe says nothing.** No marker was measured (§2.6). For Python the menu says that the text was
  SENT (the answer of `comint-send`, `comint-ops.ts:208`) and promises no idle. Whether a prompt in the buffer can
  be the sign is measured in the second piece, after #525.

### 4.6 The plan and the `y`

An action that changes things never runs at once.

1. The menu makes its **plan**: the exact words of every command, one line by item, each with the repository it
   runs in. Nothing runs while the plan is made, as nothing is written while the refile makes its plan
   (`datatable.tlisp:2737`).
2. The plan is **shown on the first line of the minibuffer** (O-6, DECIDED: the door the edit of the tags uses),
   one line by item when one line holds, else the first lines with the count.
3. **`y` typed there runs it.** Any other answer goes back and nothing ran. The `y` is asked EVERY time (DECIDED:
   "ALWAYS asked"), also for one item.

The `y` is asked by tmax, not by `gh`: a command of the console reads nothing of the editor (`comint-ops.ts:173`).

### 4.7 A value that is missing

Asked in the minibuffer, with completion, the way the argument string of `(interactive)` asks its arguments
(§2.5): the prompt of the minibuffer returns at once and hands the answer to an accept function tied to its opening
(`src/tlisp/core/commands/execute-extended-command.tlisp:207-217`). An infix of the kind "value" names its prompt and,
  when it has one, a completion table that a module exports (`:115-123`). The answer is kept while the menu is open
  and not after: values saved from one session to the next are out of this RFC.

### 4.8 How `gh` answers a command run from the menu

Measured on `gh` 2.69.0, the version installed on the machine of the user, by its help alone (no command ran). The rule proposed is O-4:

- **A command that reads** has `--json fields` and `--jq`: `gh issue list` and `gh issue view`. It is run with
  `--json` and the fields the declaration names (`number`, `title`, `state`, `labels`, `url`), so the shape of the
  answer does not change from one version of `gh` to the next.
- **A command that changes things has no `--json`.** `gh issue close`, `gh issue comment` and `gh issue edit`: their
  help holds no such flag. They answer by their exit code and by a sentence for a person. The sentence lands in the
  console as it is written; the code is what the menu counts: 0 ended well, 1 failed, 2 cancelled, 4 it needs a
  login (`gh help exit-codes`).
- **The switches of the first actions** are those of the help: `gh issue close` takes `-c, --comment` and
  `-r, --reason` (`completed` or `not planned`); `gh issue comment` takes `-b, --body` or `-F, --body-file`.
- **The environment is the user's.** The console gives a command the environment of the editor as it stands
  (`comint-ops.ts:178`), where `gh` finds its login (SPEC-909, Q-6). `GH_PROMPT_DISABLED`, `NO_COLOR` and
  `GH_PAGER` are named by `gh help environment`; tmax sets none of them and a user may.
- The manual of `gh` (<https://cli.github.com/manual>, opened on 2026-12-28) is the index of the help of every command.

### 4.9 Python: the region as its input

Two readings of the words of the issue, both proposed; the first is built first (O-1, O-7):

1. **The region as CODE, to the REPL.** "Send the region": the lines of the scope go to the buffer of the REPL of
   Python (`*python-repl*`) through `comint-send` (`comint-ops.ts:204-215`), then an empty line, because a block
   runs after one (§2.6). The cursor stays in the file. When no REPL runs, `run-python` starts one
   (`comint.tlisp:57-60`). RFC-059 proposes the same for a line or a block sent from a code file (its §3.4,
   `docs/rfcs/RFC-059-comint-line-mode.md:620-650`): this takes that one thing on the code of today, and RFC-059 stays parked. Whether the
   indent common to the lines is taken out is not measured (`docs/rfcs/RFC-059-comint-line-mode.md:637-640`): a switch of the menu, on by default,
   measured in the second piece.
2. **The region as STANDARD INPUT of one command.** The way of `M-|` in Emacs (§3): `python3 -` reads the region,
   runs once, and its output goes under the line. This needs a door that does not exist: the console gives a
   command no input (`stdin: "ignore"`, `comint-ops.ts:173`) and the REPL gives a pipe it keeps. It is a fourth piece.

### 4.10 The doors and the names

The names are proposals, measured in a real client before they are fixed.

| Name | Does | Piece |
|---|---|---|
| `command-menu-define` | declares the menu of a program (data) | 1 |
| `gh-menu` | opens the menu of `gh`: a command of `M-x`; a key when the user chooses one (O-5) | 1 |
| one function of the module of comint | submits an input: `Enter` and the menu both call it (§4.4) | 1 |
| one primitive | gives a console a list of words, and one answers the count of its commands that run or wait | 1 |
| `python-menu` | opens the menu of Python, on one key of the visual state and by `M-x` elsewhere | 2 |

TypeScript grows the two facts of the row of the primitive and, if §4.2 says so, one display primitive. Every decision — what
the menu shows, what the plan is, when `y` is asked — is T-Lisp (`rules/editor.md:20-43`).

## 5. The pieces (each graded, each landing on its own)

1. **The engine of the menu and the menu of `gh`.** The declaration, the prompt of the minibuffer with its
   completions (O-2, DECIDED: no popup), the infixes, a value asked in the
   minibuffer, the plan and the `y` on the prompt line (O-6, DECIDED), the two doors of §4.4 and §4.5. Its scope on
   main: the word under the cursor
   (an issue by its number or its address). Actions: close, comment, view. **Judged by:**
   tests in the editor of a process, with a stand-in named `gh` (no test runs the real `gh`: §2.6), each new test
   seen to fail on main; one measure through the real client (the client of the daemon in a pseudo-terminal): the
   prompt of the menu on a frame of 24 rows and the input line still seen.
   It needs nothing that is not on main.
2. **Python: send the region.** The scope is the region (the line under the cursor when no
   region stands); the action sends it to the REPL; the two switches of the second drawing of §8. **Judged by:**
   tests with Python, skipped where `python3` is not
   installed (as the rows of #948 are: `RECORD-948:28-29`), and one through the real client by its runner.
3. **The marks of a list as the scope.** The face says what an item is; the plan shows the repository. It waits for
   the list of #950 and belongs with its build.
4. **The region as standard input** (`python3 -`), and more actions (the labels, the assignee).

## 6. What is out of this RFC

- The list of GitHub issues (#950): its own RFC, its own pieces.
- The rest of RFC-059, parked by the user (`docs/specs/SPEC-523-comint-bugs.md:214`): the starter table, a pseudo-terminal by program, the rule of the echo.
- The keys of the menu: a choice of the user (O-5).
- A protocol with the program (a kernel of Jupyter), and any idle of a REPL that the program does not say.
- The completion of the words of `gh` on the input line of the console (phase 2 of #909).
- Values and a history of the infixes saved from one session to the next (Magit has both: `transient.texi:369-476`).
- The menu of a program that is not of comint, and a menu for a thing under the cursor in general (#702).

## 7. The nine open points, DECIDED (2026-12-29, between 17:20 and 18:40)

The nine points of the first form of this section were put to the user by a T3 Code session, with their options and
their recommended option. Every label below is the one the user chose, quoted. The section §4 holds what they fix.

**O-1. The first commands. DECIDED: "Wait for the issues list"** — (c): everything waits for #950 (the list of
GitHub issues as a face of the row engine), and the menu begins with the marked issues. The commands of (a) (close,
comment and view for `gh`; send the region for Python) stand as the first declarations when the day comes.

**O-2. The look of the menu. DECIDED: "In general the mini buffer should be used for option selection"** — the menu
is NOT a popup: the command and its switches are chosen in the MINIBUFFER, with completion. The word of the user
was given as a general rule and holds beyond this RFC (§4.2).

**O-3. Where the output goes. DECIDED: "The console, not shown (Recommended)"** — (a): the output lands in the
console of the program (`*gh*`), the screen stays where it was, and the status line says what ran and where to read
it.

**O-4. How `gh` answers. DECIDED: "JSON where gh has it (Recommended)"** — (a): a command that reads is run with
`--json` and the fields the declaration names; a command that changes things is judged by its exit code and its
sentence lands as written. Measured, `gh issue close`, `gh issue comment` and `gh issue edit` have no `--json`
(§4.8), so (a) keeps that rule where the flag exists and adds the exit code where it does not.

**O-5. The keys. DECIDED: "No key yet (Recommended)"** — (a): none is bound; `M-x` and the name, until the user
chooses a key. The key proposed for that day is the one (b) named; any key is measured in a real client before it
is bound, as `SPC x R` was (RFC-064, §6).

**O-6. A command that changes things. DECIDED: "Plan on the prompt line (Recommended)"** — (b): the plan is on the
first line of the minibuffer and `y` is typed there, the door the edit of the tags uses; the plan and the `y` are
asked ALWAYS (§4.6).

**O-7. The order of the pieces, and the first one. DECIDED: follows from O-1** — everything after #950; not asked
apart. (The answer to O-1 was the answer to this point.)

**O-8. A value with blanks in it. DECIDED: "A list of words (Recommended)"** — (a): the menu gives a list of words;
a line typed keeps its rule (cut on blanks; SPEC-909, its Q-9). A body of many lines through a file
(`--body-file`) stays a companion proposed for a later piece.

**O-9. When there is nothing to act on. DECIDED: "Cursor row, else no menu (Recommended)"** — (a): with no row
marked, the row under the cursor is the one item; with no row, no region and no word, the menu does not open and
the status line says why.

## 8. The two drawn screens

**Drawn 2026-12-28, before O-2 was decided: they show the menu as a popup of its own, which is NOT the shape
decided. The menu lives in the minibuffer (§4.2). The drawings keep their value for WHAT the menu shows — the
scope, the infixes with their values, the actions, the keys — which the prompt of the minibuffer and its
completions now hold.**

Drawn with the skill of the user (`tmax-ethereal-ui`: `frame.ts --width 93 --rows 40`, then `check-drawing.ts`:
both PASS each time). They are drawings of a proposal: nothing of the menu is built, and the list of the first screen is
itself the proposal of #950. The files are kept in
`tmax-lead-captures/grading-scripts-of-wt-949-2026-12-28/papers-of-the-tab/screens/` (`gh-menu.txt`,
`python-menu.txt`, with their outlines; the work folder the RFC first named is gone). Drawn
again after the grading round of the tab, the last time at 13:22. The blocks below leave out the blank rows at the end of
each screen (12 and 13).

How to read them. In the first: the stars are the marks, which are the scope; `-r` and `-c` are the two infixes;
`c`, `m` and `v` are the actions of the first piece; `e` (edit) is the fourth piece; `g` shows the console and `q`
leaves. In the second: the bars mark the lines of the scope, and the selection itself has ended; `-d` and `-e` are
the infixes; `▶ s` is the action chosen, of the second piece; `r` (the region as standard input) is the fourth piece.

**1. The menu of `gh` opened on a list of issues with three marked.**

```
Issues · mekkamagnus/tmax · a DRAWING of the list of #950 (not built) · 2026-12-28 13:22
MARK  ISSUE  STATE   TITLE                                                   LABELS
        956    open    SPC ; (M-x) is unbound in the visual state              enhancement
  *     958    open    comint on the real client: the input line is hidden     bug
        950    open    A list of GitHub issues as a face of the row engine     enhancement
> *     949    open    A command menu for each program of comint (Python, gh)  enhancement
        947    open    Commands of the datatable keys missing from M-x         bug
        863    open    Datatable piece 3b: one row engine, three faces         refactor
  *     702    open    totem: the thing under the cursor and its actions       enhancement
        948    closed  Enter on an empty input line sends the empty line
        935    closed  In comint, C-/ offers the words of the buffer
─────────────────────────────────────────────────────────────────────────────────────────────
gh · the command menu · 3 issues marked: #702 #949 #958
The scope is fixed now: the three marked issues (their stars). The cursor stays in the list.
SWITCHES · set here, seen here; every action that takes one gets it
  -r   reason       completed        c completed · n not planned
  -c   comment      (none)           asks a closing comment in the minibuffer
ACTIONS · a key runs its command once per marked issue · its line and output go to *gh*
  c    close        gh issue close <issue> --reason completed     plan, then y
  m    comment      gh issue comment <issue> --body <text>       asks its text · plan, y
  e    edit         the labels, the assignee or the title          asks · plan, then y
  v    view         gh issue view <issue> --json number,title,state,url
  g    go           the console *gh*: what ran and what gh answered
  q    leave        nothing runs
-r reason   -c comment   c close   m comment   v view   C-g leave
─────────────────────────────────────────────────────────────────────────────────────────────
A drawing of RFC-066 (a proposal, nothing built; drawn before O-2 was decided — the shape
decided is the minibuffer, §4.2): the menu is a popup of its own over the
lower rows of the list.
```

**2. The menu of Python opened on a region of a file, with "send the region" chosen.**

```
stats.py · Python · a region of 4 lines (4 to 7) · a DRAWING of RFC-066 · 2026-12-28 13:22
   1  import statistics
   2
   3  def summary(values):
▌  4      total = sum(values)
▌  5      mean = statistics.mean(values)
▌  6      stdev = statistics.stdev(values)
▌  7      return (total, mean, stdev)
   8
   9  def report(values):
  10      total, mean, stdev = summary(values)
  11      return "n=%d mean=%.2f sd=%.2f" % (len(values), mean, stdev)
─────────────────────────────────────────────────────────────────────────────────────────────
python · the command menu · opened on the region: lines 4 to 7 of stats.py
The scope is fixed now: the four lines with a bar. The selection itself ended.
SWITCHES · set here, seen here
  -d   dedent       on     take the indent common to the four lines out
  -e   empty line   on     send an empty line after them: Python runs the block then
ACTIONS · where each one sends the region
▶ s   send         to the REPL of Python (*python-repl*), as code
  r    run          to python3 - as its input: one process, its output under the line
  g    go           the buffer of the REPL: what was sent, and what Python wrote
  q    leave        nothing is sent
▶ s send   r run   g console   C-g leave
─────────────────────────────────────────────────────────────────────────────────────────────
The bars mark the lines of the scope. The REPL says no word when it has finished: the lines
it writes are its answer.
```

## 9. Alternatives considered

- **Every command typed, with completion on the words of `gh`.** It helps the first cost of §1 and none of the
  other three; it stays the proposal of phase 2 of #909.
- **One command by action, in `M-x`** (`gh-close-issue`, …): one command for each switch, and no switch is seen
  while it is set. Magit's manual names the same dead end for commands that "simply prompt you for the next
  argument" (`transient.texi:165-173`).
- **The minibuffer alone.** O-2 (c): a switch is not seen until it is typed, and a plan has no room.
- **A second process by action, outside the console.** Two transcripts for one program, and the queue, the folder
  and `C-c C-c` of the console written again.
- **Ask `gh` the result after each command.** A second call by item, and the answer of a command that changes
  things is not the same as its effect.
- **totem (#702) first.** A menu of actions on a thing is what totem wants too; it has no RFC and no scope by
  program. This RFC is the narrower piece and can be a source of actions for it later.
- **Wait for the list of #950.** The engine and the menu of `gh` need no list; O-7.

## 10. Related

In this repository: #949, #908, #909, #948, #523, #525, #950, #863, #839, #702, #956, #958; RFC-059, RFC-062,
RFC-064. Elsewhere: the manual of Transient (in `magit/transient`, `docs/transient.texi`); the Emacs manual,
"Single Shell Commands" (`M-|`); the messaging protocol of Jupyter; "Variables Reference" of VS Code; the manual of
`gh` and its help of the version installed on the machine of the user.
