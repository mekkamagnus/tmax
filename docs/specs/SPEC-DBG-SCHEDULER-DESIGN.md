# SPEC-DBG-SCHEDULER-DESIGN: the scheduler and the cooperative wait (RFC-043, phase 1, item 2)

**Status:** A design, written 2026-11-29 and 2026-11-30 for the user to read. Nothing of it is built. Every file and line was checked against the code of main at `2667461b` (the landing of phase 1), except where the text says otherwise.

**Why this document exists.** The user decided on 2026-11-29, through a question with options: "The scheduler (phase 1, item 2) is designed first: the design is written and reviewed, the user reads it, and only then the code is built." This is that design.

**Related.** [RFC-043](../../rfcs/RFC-043-tlisp-debugger.md) (the debugger: sections 5.4, 5.5, 5.6, 5.7, 5.12, 5.14 and 6.4 item 2 are what this design makes exact), [RFC-042](../../rfcs/RFC-042-agent-aware-workspaces.md) (layout tabs: decided, not built), [RFC-047](../../rfcs/RFC-047-daemon-as-agent-control-surface.md) §4.9 (the window policy: decided), issue #367.

**How to read it.** Part 1 is the audit of the blocking native calls. It is a requirement of phase 1 on its own, and it is placed here. Parts 2 and 3 are the design. Part 4 says what changes and in which order. Parts 5 to 8 say how it meets two other RFCs, what fails, how it is tested and what it costs. **Part 9 holds the questions for the user. None of them is answered here.**

A statement with a file and a line was read in the code on 2026-11-29. A statement that says "measured" was run. Everything else is a proposal of this design and is marked as one.

---

## 0. The design in twelve statements

1. Today the daemon has one editor state, and every request copies the view of its own frame into it, works, and copies the result back. A request that waits lets the next request in, and the two overwrite each other's state (part 2).
2. The scheduler makes that copy-in and copy-back one operation with a rule: **one slice at a time**. A slice is the time during which one piece of work holds the editor (part 3).
3. Every request and every callback enters through one of **two doors** (one for the requests, one for the callbacks) and runs as a slice for its **owner**: a frame, its workspace and its layout tab (part 3).
4. A slice **loads** the view of its owner when it begins and **publishes** it when it ends. Today's two copies are those two steps. The scheduler adds no promise and no turn of the event loop to a key that does not wait (part 3, part 8).
5. A key that arrives for another window while a slice runs **waits in a queue** and runs when the slice ends or releases the editor (part 3).
6. A piece of work that waits for something outside (a file, a process, a promise) **releases the editor before it waits and takes a new slice after**. That is the cooperative wait (part 3).
7. The key whose command began to wait is **answered at that moment**, once, as RFC-043 says. Today its request stays pending, up to the 30 seconds after which the client drops it. Whether the RFC or today's way holds is a question for the user (Question 2, part 3).
8. A paused program (phase 2) is a program that waits. It holds no slice, so the other windows keep working (part 3).
9. Each frame gets **its own windows**. Today the workspace owns them, so two frames cannot have two layouts (part 4, step 3).
10. A callback runs in **the view of the moment its process started**, not in whatever window was loaded last (part 4, step 6).
11. A piece of work that never waits and never returns **blocks everything**, here as today. The scheduler cannot stop it. Only the yield point of phase 2 can (part 1, part 6).
12. The audit finds three subprocess builtins that stop the whole daemon for up to 30 seconds, a project search that reads every file of a project in one go, and twenty-six places where a file is read or written synchronously (part 1).

---

## 1. What blocks today: the audit of the blocking native calls

### 1.1 How the audit was made, and what it does not cover

I searched `src/` for every call of a function of Node or Bun that returns only when the system has answered: `spawnSync`, `execSync`, `execFileSync`, `readFileSync`, `writeFileSync`, `appendFileSync`, `statSync`, `lstatSync`, `existsSync`, `readdirSync`, `mkdirSync`, `unlinkSync`, `renameSync`, `copyFileSync`, `rmSync`, `realpathSync`. I read each hit with the builtin or the function around it. I also looked for `Atomics.wait` and for a synchronous sleep: there is none.

**What it does not cover.** `src/cli/` (the launcher, the stop sequence, the sweep): these run before or after an editor answers, not on a path a command takes. The client. The adw pipeline. The trt framework. And I measured no duration: the durations below are what the code allows, not what a stopwatch showed. Part 10 says what a measurement should establish first.

**What "blocks" means here.** The daemon is one thread. While a synchronous call runs, nothing else runs: no key of any window, no request of any client, no timer, no output of a process. The call returns, and only then does the next thing start.

### 1.2 Subprocesses that run to their end

These stop everything for the whole time of the subprocess.

| Builtin | Where | What blocks | How an evaluation reaches it | The limit of today |
|---|---|---|---|---|
| `shell-command` | `src/editor/tlisp-api.ts:1502` | `Bun.spawnSync(['sh', '-c', …])` | any command, `eval` request or callback: it is a synchronous builtin | 30 s (its own timeout) |
| `shell-exec-argv` | `src/editor/tlisp-api.ts:1541` | `Bun.spawnSync(argv)` | the same | 30 s |
| `shell-exec` | `src/editor/tlisp-api.ts:1568` | `Bun.spawnSync(['sh', '-c', …])` | the same | 30 s |
| `clipboard-set` | `src/editor/api/clipboard-ops.ts:100` | `Bun.spawnSync` of the copy tool of the platform (`pbcopy` on a Mac) | a yank or a copy command, `eval` | none |
| `clipboard-get` | `src/editor/api/clipboard-ops.ts:116` | `Bun.spawnSync` of the paste tool (`pbpaste`) | a paste command, `eval` | none |
| the manual | `src/editor/man/man-backend.ts:48` | `Bun.spawnSync` of `man` for one page | the command that opens a manual | none |
| `shell-command` of the standalone interpreter | `src/tlisp/sys-ops.ts:82` | `execSync` | the standalone profile only (`bun run src/tlisp/cli.ts`): not the editor | none |

Two more run once and are cached or run at startup: `command -v man` (`man-backend.ts:18`, the result is kept) and `which` for the clipboard tool (`clipboard-ops.ts:86`, at the load of the module).

### 1.3 Files, read and written synchronously

**Small calls.** Each stops everything for the time of one file-system operation: a fraction of a millisecond on a local disk; longer on a disk that is not local.

| Builtin or path | Where |
|---|---|
| `write-file-content`, `append-file`, `read-file-content` in synchronous mode | `src/editor/api/file-ops.ts:112`, `:153`, `:193` |
| `file-exists-p`, `file-modtime`, `file-stat` | `file-ops.ts:227`, `:250`, `:288` |
| `file-copy`, `make-backup-file`, `file-remove` | `file-ops.ts:322`, `:353`, `:399-401` |
| `file-symlink-p`, `file-entry-id` | `file-ops.ts:436`, `:466` |
| `file-realpath`, `file-canonical-path`, `file-mkdir` | `file-ops.ts:539`, `:570`, `:601` |
| `file-rename` | `src/editor/tlisp-api.ts:1615` |
| `cache-save`, `cache-load` | `tlisp-api.ts:1659-1660`, `:1669-1670` |
| `tmax-mcp-bridge-path` | `tlisp-api.ts:219-223` |
| `require-module` (a check and a read for each place it looks) | `src/tlisp/module-loader.ts:148-183` |
| `load-file` | `src/editor/api/load-ops.ts:32-59` |
| the loading of a mode | `src/editor/mode-loader.ts:13-38` |
| `snippet-lookup` and the loading of snippets | `src/editor/api/snippet-ops.ts:126-149`, `:289-290` |
| the lock file of the daemon, the folder of the socket | `src/server/server.ts:101-124`, `:1139` |
| each line of the log, when a log file is set | `src/editor/log-persist.ts:40-53`, queued at `src/editor/runtime/logging-runtime.ts:48`, `:57`, `:65` |

**Walks over a folder.** These stop everything for the time of the walk, which grows with the folder.

| Builtin | Where | What it does |
|---|---|---|
| `read-dir` | `src/editor/api/file-ops.ts:649-655` | reads the folder, then one `statSync` for each entry |
| `markdown-vault-notes` | `file-ops.ts:693` | reads a folder tree |
| `dired-refresh` | `src/editor/api/dired-ops.ts:596-607` | reads the folder, then one `statSync` for each entry |
| `project-detect-root` | `src/editor/api/project-ops.ts:45-51` | one `statSync`, then one check for each parent folder |
| `project-files-walk` | `project-ops.ts:74` | reads the tree of a project, up to 20 levels |
| `project-search` | `project-ops.ts:105-118` | walks the project, then **reads every file** and scans it: a search over a whole project is one synchronous call |
| `browse-url`, `browse-doc-reference`, `browse-git-github-remote` | `src/editor/api/browse-url-ops.ts:220-235`, `:281`, `:352-363`, `:672-730`, `:770-829` | resolve the path, read a folder, read `.git` files and a config file |

**The standalone interpreter.** `read-line`, `read-file`, `write-file`, `file-exists?` and `directory-files` are synchronous there (`src/tlisp/io-ops.ts:67`, `:81`, `:96`, `:109`, `:119-122`). They are not in the editor.

### 1.4 The evaluation itself, and the synchronous work of the editor

A T-Lisp loop with no wait in it never gives the event loop a turn. So do the builtins that work on a large value in one call: a `sort` of a long list, `mapcar` over one, the reading of a large JSON string. Nothing can stop them from inside, because they run on the one thread.

The editor has synchronous work of its own on the path of a key:

| Work | Where |
|---|---|
| the highlights of the visible lines: one evaluation of T-Lisp for each line | `src/editor/editor.ts:4251-4290`, the evaluation at `:4276` |
| the tree of a file that opens | `src/editor/editor.ts:3207` |
| the state that a `keypress` answers with | `src/server/server.ts:962-1008` and the serialization |

These grow with what is visible, not with what the user typed. They are the cost of a key, not a wait.

### 1.5 What does not block: the waits that exist today

An evaluation that waits for a promise gives the event loop a turn. These are the places where an evaluation waits today:

- the async builtins of the workspaces: `workspace-list`, `-new`, `-switch`, `-save`, `-load`, `-kill`, `-rename`, `-move-window` (`src/server/server.ts:1100-1125`). Each awaits the reading or the writing of the workspace file, and then changes the workspaces.
- the file builtins in asynchronous mode: `file-ops.ts:94`, `:144`, `:178`, `:221`, `:243`.
- the `open` request: it awaits the reading of the file (`src/server/rpc/handlers/editing.ts:96`), then it makes the buffer and activates the mode (`:106-127`).
- `http-request` (`src/editor/tlisp-api.ts:2056`), `make-process`: they return at once and call back later.
- the saving and the loading of macros: they await the file system (`src/editor/api/macro-persistence.ts:56`, `:99`).
- a promise of T-Lisp.

These do not block. They are the places where **the state gets mixed** (part 2): the evaluation gives the editor up without telling anyone.

### 1.6 What the audit decides for each one

The rule of RFC-043 section 5.6: for an evaluation that the scheduler manages, the operations on subprocesses and on files are made suspendable. Each one keeps its return, its error, its timeout and its meaning for a promise of the language. One that stays a boundary is listed with its limit of responsiveness.

**Proposed, for this phase** (the user decides how far it goes: Question 5 in part 9):

| Class | The proposal | The limit while it is a boundary |
|---|---|---|
| the three subprocess builtins of the editor | made suspendable: they start the process, release the editor, wait, take a slice again, and return what they return today | 30 s each |
| the clipboard and the manual | made suspendable in the same way | the time of the tool; a fraction of a second for the clipboard, up to a few seconds for a manual page |
| the walks and the project search | made suspendable: they read in pieces and release the editor between two pieces | the time of the walk: seconds for a large project |
| the small file calls | they stay boundaries: to make each one suspendable costs more than the fraction of a millisecond it blocks | a fraction of a millisecond on a local disk |
| the evaluation without a wait | it stays a boundary until the yield point of phase 2 | none: it blocks until it returns |
| the synchronous work of the editor on a key | it is measured with the keys (part 8) | the time of a key |

A test pins each row to the code: for each builtin of the first three rows, a test that another owner's key is answered while it waits; for each boundary, a test that it is still a boundary (so that a change cannot make it block without the table changing). This is check 50 of section 6.4.

---

## 2. The state of the daemon today

### 2.1 Who owns what

| State | Who holds it | Where |
|---|---|---|
| the editor: one model with the current buffer, the cursor, the mode, the command line, the minibuffer | one per daemon | `src/server/server.ts:155` |
| the interpreter, with every global variable, every key binding and `*Messages*` | one per editor | `src/editor/editor.ts:358` |
| the workspaces: their buffers by name, the metadata of each buffer, **the windows and the split tree**, the cursor and the viewport of the workspace | one map per daemon; one is active | `server.ts:168`, `src/core/contracts/workspace.ts:84-94` |
| a frame: its cursor, its viewport, its mode, its command line, its minibuffer, the name of its current buffer, its workspace | one per client that has a window; a connection has at most one | `src/core/contracts/workspace.ts:178-200`, `server.ts:1186`, `:1273` |
| which frame is active, which workspace is active | one of each per daemon | `server.ts:169-174` |
| the visual selection | one for the whole editor | `src/editor/api/visual-ops.ts:60`, `:102` |
| the history of undo | one for the whole editor | `src/editor/api/undo-redo-ops.ts:43-44` |
| an evaluation: its context, with its stack (since phase 1) | one per `executeAsync` | `src/tlisp/evaluator.ts:293` |

**What is shared by every frame:** the editor, the interpreter, the buffers of the workspace, the selection, the history of undo, the processes. **What is for each frame:** the cursor, the viewport, the mode, the command line, the minibuffer and the name of the current buffer.

**What a frame does not have:** windows. The workspace owns the window list and the split tree (`src/core/contracts/workspace.ts:87`, `:90`), and `frameToEditorState` gives every frame the windows of the workspace and one index of the current window for all (`server.ts:1007-1008`). The tabs of a workspace are "reserved for future use" (`src/core/contracts/workspace.ts:91`). RFC-042 decided layout tabs on 2026-11-27; none is built.

### 2.2 What happens today when two requests overlap

The daemon has no request loop of its own. Each connection has its handler (`server.ts:1184`), and each piece of data that arrives starts a new pass of it (`:1204`). Inside one pass the requests are awaited one after the other (`:1299`). Two passes can overlap at their waits.

A key press does this (`src/server/rpc/handlers/editing.ts:239-270`):

1. it makes its frame the active one and activates the workspace of the frame (`:245-248`);
2. it copies the view of the frame into the editor (`:248`, `server.ts:612-650`);
3. it awaits `handleKey` (`editing.ts:251`);
4. it copies the state of the editor into the workspace and into the frame (`editing.ts:256-262`, `server.ts:655-677`).

Step 3 can wait. While it waits, the editor holds the view of that frame, with the work half done. The next request of any client loads its own view into the same editor and works. When the first one goes on, **the editor holds the state of the second**: the first command writes into the buffer that is current now, moves the cursor of the other window, and at its step 4 copies that state into its own frame. I read this in the code. I did not open two windows to see it.

Four more facts of today:

- A request that names no frame goes to the frame that was active (`server.ts:603-607`). Its state is copied into that window.
- `syncEditorToAllFrames` (`server.ts:682-701`) copies the state of the editor into every frame of the active workspace. Four handlers call it (`editing.ts:57`, `:132`, `:182`, `:219`).
- The client drops a request after 30 s (`src/editor/remote-editor.ts:7`) and shows an error line. The client repaints from a poll every 200 ms (`src/client/tui-client.ts:403`).
- A callback (the filter of a process, the answer of an HTTP request, the tick of a timer) runs in whatever view was loaded last. A filter that inserts into "the current buffer" inserts into the buffer of the window that typed last.

### 2.3 What an evaluation owns today

An evaluation owns its context: its stack and its ID (phase 1), and since phase 1 its scope, which says where it started (a command, an `eval` request, a callback) and which frame made it (`src/tlisp/evaluation-scope.ts`). It owns no view (the word is defined in part 3.1). After a wait it goes on with the state that is in the editor at that moment.

---

## 3. The scheduler

### 3.1 The words

- **Owner.** A frame, the workspace of that frame and its layout tab. In the daemon a frame is made when a client connects (`server.ts:1273`). The single-process editor has one owner of its own, the local one.
- **Job.** One piece of work that must hold the editor: a request that changes the editor (a key press, an `eval`, an `open`, an `insert`, a save, an operation on a workspace), a callback that starts on its own, or the continuation of an evaluation after a wait.
- **Slice.** The time during which one job holds the editor. It begins when the job loads the view of its owner and it ends when the job publishes it.
- **View.** What a slice loads and publishes: the cursor, the viewport, the mode, the command line, the minibuffer, the current buffer (by name), the windows and the split tree (step 3 of part 4).
- **Park.** To hold the jobs of one owner back while that owner is paused (phase 2).

### 3.2 The rule

1. **One slice runs at a time.** A job that arrives while a slice runs waits in one queue, in the order in which it arrived.
2. **A slice loads the view of its owner when it begins.** If the workspace of the owner is not the active one, the slice makes it active first, as the key press of today does.
3. **A slice publishes the view of its owner when it ends.** It publishes to that owner only.
4. **A slice never holds the editor while it waits.** Before a wait it publishes and releases. After the wait it takes a new slice and loads the current view of its owner: what another slice published in between, if that was the same frame, and never a copy from before the wait.
5. **A request is answered exactly once.** The answer carries the state that was published last.

Rules 1 to 3 are what the key press of today already does. Rule 4 is new, and it is what stops the mixing of part 2. Rule 5 follows from rule 4.

### 3.3 What a slice loads and publishes

| Step | What it does | Today's name |
|---|---|---|
| load | makes the workspace of the owner active; copies the view of the frame into the editor: the current buffer by name, the cursor, the viewport, the mode, the command line, the minibuffer, the focus; the windows and the split tree of the frame (step 3) | `activateFrameWorkspace`, `syncFrameToEditor` (`server.ts:558`, `:612-650`) |
| publish | copies the state of the editor into the workspace (the buffers by name) and into the frame; makes the answer for the frame from the frame and the workspace | `captureActiveWorkspace`, `syncEditorToFrame`, `frameToEditorState` (`server.ts:402`, `:655-677`, `:962`) |

**What the load of today copies that it need not.** `syncFrameToEditor` and `syncEditorToFrame` copy the minibuffer with `cloneJsonValue` and `structuredClone` each time (`server.ts:645-646`, `:672-673`). A callback needs none of that (part 3.8). Part 8 says what must be measured.

**A draw reads the published state.** `frameToEditorState` reads the buffers and the windows from the editor as it is now (`server.ts:963`). After step 3 of part 4 it reads them from the workspace and from the frame, so that a `render-state` request needs no slice and never shows the state of another frame.

### 3.4 Where the switches are

There are two doors. Everything passes through one of them.

**The door of the requests.** Every request of a client goes through `processRequest` (`server.ts:1496`) to the router (`:1505`, `src/server/rpc/router.ts:354`). The scheduler wraps the router there. It sorts the methods into four classes, with the inventory of the router (`server.ts:1388-1414`, 25 methods):

| Class | The methods | What the scheduler does |
|---|---|---|
| changes the editor for a frame | `keypress`, `eval`, `command`, `query`, `insert`, `open`, `save-file` | a slice for the owner of the request |
| an operation on a workspace | `workspace-list`, `-new`, `-switch`, `-save`, `-load`, `-kill`, `-rename`, `-move-window` | a slice for the owner of the request; the job awaits the workspace file inside it (part 3.6) |
| reads a state that was published, or records a fact about a frame | `render-state`, `capture`, `status`, `frames`, `clients`, `client-event` (the client tells the size of its terminal) | no slice |
| no editor | `ping`, `server-identity`, `shutdown`, `confirmation/mediate` | no slice |

`connect-frame` (`server.ts:1234`) makes a frame; it takes no slice. A `render-state` that names no frame answers with the state of the editor itself (`src/server/rpc/handlers/frames.ts:89-91`): the state of the owner that has no frame.

**The owner of a request.** The frame the request names, or the frame of its connection (the server injects it for `keypress`, `render-state` and `client-event`, `server.ts:1291-1297`). A request that names no frame and whose connection has none has the owner of the active workspace and no frame: it is how `tmax -e` and a script work today. What such a request does to the window that is active is the question of RFC-047 step 12, not of this design; the scheduler records which owner each request had, so that step can use it.

**The door of the callbacks.** A callback that starts on its own makes a job and enters the queue with the view of its process (part 3.8). The places are the eight of phase 1 (`src/editor/tlisp-api.ts:184`, `:1826`, `:1829`, `:1916`, `:2073`, `:2081`, `:2090`, `:2391`; `src/editor/api/confirmation-ops.ts:43`), through `reportCallbackResult`'s neighbour: one function `enterCallback(view, run)` next to it.

### 3.5 A key that arrives for another window while a slice runs

It waits in the queue. It runs when the running slice ends, or when that slice releases the editor at a wait.

For the user of the second window:

- while the first command runs without waiting, the second key waits as long as the first command lasts. That is so today too: the daemon is one thread.
- when the first command begins to wait (a file, a process, a promise), the second key runs at once. Today it runs too, but the first command then goes on in the state of the second window (part 2).
- if the first command runs for more than 30 s without any wait, the client of the second window drops its request and shows its error line, as today (`src/editor/remote-editor.ts:7`).

**What the client of the first window sees when its command begins to wait.** Its key is answered at that moment, with the state as it is (statement 7 of part 0). The command goes on under the daemon. What it changes later appears through the poll of the client (every 200 ms, `src/client/tui-client.ts:403`). The client needs no change for that: it already draws what the poll brings. **This changes what the client sees today**, and it is Question 2 in part 9.

**The order of the queue.** One queue, in the order of arrival, is the proposal. Keys of a human before the queued work of agents is an option: Question 1.

### 3.6 How a wait yields: the cooperative wait

A job that is about to wait for something outside does three things:

1. it publishes the view of its owner and releases the editor;
2. it waits;
3. it takes a new slice and loads the current view of its owner.

Only after the third step does it go on and change the interpreter, the editor, the frame or the workspace.

**Where the evaluator waits.** The async evaluator awaits in seven places: the seven openings of a promise (`src/tlisp/evaluator.ts:549`, `:1210`, `:2077`, `:2128`, `:2135`, `:2699`, through `awaitIfPromise`, `src/tlisp/async.ts:40`) and the call of an async builtin (`evaluator.ts:2111`). These seven are the places of the cooperative wait.

**No promise more on the path of a key.** `awaitIfPromise` returns at once when the value is not a promise. The cooperative wait does the same: it releases and takes a slice again only when there is a real wait. When no other job waits, releasing and taking again is a change of two fields, with no promise and no turn of the event loop. The conversion of the runtime (design A: a promise from every form) is not part of this design and is not started by it.

**Where a builtin waits.** An async builtin can await inside itself. The workspace builtins do (`server.ts:1100-1125`): each awaits the workspace file and then changes the workspaces. The rule of RFC-043 section 5.6 is that the state changes after the wait, in a slice. So an async builtin that awaits outside work does it through the evaluation context: `await context.wait(() => the external part)`, and what changes the state comes after. A builtin that awaits directly, without the door, keeps its slice across its wait. That blocks the other windows for that time: it is today's behavior, and it is safe. A table test makes it visible: for each async builtin, another owner's key is answered while it waits.

**A report is written in a slice. An error is reported in the slice of the evaluation that failed: at the end of a command, in the slice of its request; after a wait, in the slice that the continuation took. A request that has ended never copies a state again.

**A continuation enters through a scheduled call.**** The code that runs after a wait is a new job: it takes its number in the queue. A promise that rejects gives the error of today, in the slice that the continuation took.

### 3.7 How a paused program waits without stopping the other windows

This is the use that phase 2 makes of the scheduler. The design is here so that phase 2 has nothing to add to the scheduler.

- The pause is a wait (RFC-043 section 5.3). The pause function awaits the choice of the user through the cooperative wait: the slice is released at step 1 of part 3.6 and taken again only when the choice is made.
- While the pause lasts, the jobs of that owner are **parked**: they wait in the queue and are not run, except the keys of the debugger. The scheduler knows that an owner is paused and which of its jobs are the commands of the debugger.
- The work of another owner runs as usual: its keys take their slice, load their own view and publish it. The paused program holds no slice and no view.
- Two owners can be paused at once. Each has its parked jobs. `Continue` in one releases that one only.
- The report buffer of an owner is part of its view (the windows of step 3). So the debugger of one window is not in the window of another.

### 3.8 The single-process editor

`tmax` without a daemon runs the same `handleKey`, and its window is the state of the editor (`src/steep/assam.ts:124`, `src/main.ts:240`).

- It has one owner, the local one. Each key takes a slice for it, through the same scheduler.
- A callback takes a slice with the view of its process. When the callback ends, the scheduler loads the view of the local owner again, so that the window shows the buffer and the cursor of the human and not those of the callback. In the daemon this is not needed: a window reads a state that was published (part 3.3).
- The scheduler lives in the editor, not in the server, so that both use the same one. RFC-047 §4.9 decided that the window of the human is the local frame in this mode (its Question 21). The scheduler is where that frame gets its view.

### 3.9 What TypeScript provides and what T-Lisp owns

The rule of the project (RFC-043 section 5.9): TypeScript provides facts and primitives; T-Lisp owns the logic.

| TypeScript provides | T-Lisp owns |
|---|---|
| the queue, the slices, the load and the publish, the cooperative wait, the parking of an owner | nothing of the scheduler: it has no decision that a user sees, except the answers to the questions of part 9, which are written in the manual |
| the facts for the debugger: which evaluations of an owner are parked, which is paused | what the status line says about a paused owner, which jobs are the commands of the debugger (phase 2) |

---

## 4. What changes, where, and in which order

### 4.1 The files

| File | What changes |
|---|---|
| `src/editor/runtime/scheduler.ts` (new) | the scheduler: the owner, the job, the queue, the slice, the cooperative wait, the parking |
| `src/core/contracts/workspace.ts` | a frame gets its windows, its split tree and the index of its current window; a workspace keeps them as the layout that is saved |
| `src/server/server.ts` | `processRequest` is the door of the requests; `syncFrameToEditor`, `syncEditorToFrame` and `activateFrameWorkspace` become the load and the publish of a slice; `frameToEditorState` reads the frame and the workspace; `deleteFrame` drops the owner |
| `src/server/rpc/handlers/editing.ts` | the handlers stop copying the state themselves; `open` is split in the read of the file and the making of the buffer |
| `src/tlisp/types.ts`, `src/tlisp/async.ts` | the evaluation context gets the slice it runs in and `wait`, the cooperative wait for a builtin |
| `src/tlisp/evaluator.ts` | the seven places where it awaits go through the slice |
| `src/editor/tlisp-api.ts`, `src/editor/api/confirmation-ops.ts` | a callback enters as a job with the view of its process |
| `src/editor/editor.ts`, `src/steep/assam.ts`, `src/main.ts` | the local owner; a key takes a slice |
| the client | **no change** in this design |

### 4.2 The steps

Each step lands on its own. Each one keeps `tmax file` working for a user who types it: the client sends the same requests and gets the same answers.

| Step | What it builds | What keeps working | What proves the change |
|---|---|---|---|
| 1. The owner of each request | a pure function that gives the owner and the class of a request, for the 25 methods | everything: no handler changes | T1: a table test of the 25 methods |
| 2. The scheduler at the door | the queue and the slice; `processRequest` runs each job of the first two classes in a slice; the handlers of the first class stop copying by themselves | a key does what it did: load, work, publish | T2, T4, T5, T7, T15, T19: two owners that overlap (check 51); an error during the publication releases the slice (check 53); the queue keeps its order; a key that does not wait answers in the same turn as before; a slice that never ends is a boundary that the test shows and does not hide |
| 3. The windows of a frame | the window list, the split tree and the index of the current window move from the workspace to the frame; `frameToEditorState` reads the frame and the workspace | a window shows the buffers it showed | T8, T9: two frames in one workspace with two splits: each has its own, in the stored state and in the rendered state (check 38); the report of an error opens in the window of its frame and `q` puts back the split of that frame (checks 12 and 38) |
| 4. The cooperative wait | the seven places of the evaluator release and take a slice; the key whose command begins to wait is answered then, once (Question 2) | a key that does not wait answers as today | T3, T6, T11, T14, T16: a delayed file operation: owner A waits, owner B edits and publishes, A goes on with the state of A (check 25); one answer for each request and no late overwrite (checks 42 and 54); an owner that goes away during a wait; a wait that never ends |
| 5. The async builtins | each builtin that awaits outside work does it through `context.wait`; its change of state comes after | the workspaces work as today | T10, with T6: a table test: for each async builtin, a key of another owner is answered while it waits (check 24); the `open` request of one owner waits for a large file while another edits, and each request that is still connected gets exactly one answer (check 42) |
| 6. The callbacks | each callback that starts on its own is a job with the view of its process: the workspace and the current buffer at the moment of the `make-process`, of the HTTP request, of the timer (Question 7) | the output of a process reaches its buffer as today | T12: the filter of a process runs in its view: it does not read the buffer of the debugger and it does not change the current buffer of a window (checks 27, 28 and 29) |
| 7. The hooks | a hook that fails is reported once, at the end of the command, in a slice of its owner | a command that activates a mode works as today | T13: checks 22 and 40 of section 6.4, which phase 1 left unbuilt |
| 8. The single-process editor | the local owner; a key and a callback take a slice (Question 9) | the window of `tmax file` without a daemon | T17, with the tests of RFC-047 §4.9 for the local frame |
| 9. The audit | the calls that Question 5 makes suspendable | each builtin keeps its return, its error and its timeout | T18, T19: check 50 |

Steps 1 and 2 change no behavior that a user sees. Step 4 changes one: a key is answered when its command begins to wait. Steps 3 to 9 each change what the code does inside, and what the user sees is the same window with the right state in it.

**What each step does not do.** It does not convert the runtime: no form returns a promise that did not return one. It does not add a pause: that is phase 2. It does not build the tabs of RFC-042.

**The order can change in one place.** If RFC-042 lands its layout tabs before step 3, the windows go under the tab of the frame at once (part 5). If it lands after, step 3 moves them from the frame to its tab: one structure, in one file.

---

## 5. How it meets RFC-042 and the window policy of RFC-047

### 5.1 RFC-042: layout tabs

RFC-042 §3 was decided on 2026-11-27: layout tabs as vim tab pages inside a named workspace; a tab owns a window tree and its terminals, over the shared buffers; a buffer tab bar is removed; each tab has its own working folder.

- **The owner has a tab from the first line of the scheduler.** An owner is a frame, a workspace and a tab (RFC-043 section 5.5). Until a tab exists, the tab of an owner is the one layout of its frame. So the scheduler does not change when the tabs land: a frame has one tab, then several.
- **The windows are where the tab is.** Step 3 puts the window list and the split tree on the frame, as the one layout of its one tab. RFC-042 says that a tab owns a window tree. When a tab exists, the layout is its layout: the same two fields, held by the tab instead of the frame.
- **A pause in one tab does not stop the other tabs.** The parking of part 3.7 is by owner, and the tab is part of the owner.
- **Closing a tab with a working agent confirms first.** The scheduler gives the fact: whether an evaluation of that owner is running or parked. The confirmation is T-Lisp, in RFC-042.
- **Terminals belong to a tab.** The scheduler does not move them. A terminal is a process today, with a buffer; its output is a callback, which gets the view of its process (step 6).

### 5.2 RFC-047 §4.9: the window policy

The user decided the eight rules of §4.9 on 2026-11-29. The goal, in the words of the user: agents and humans work simultaneously in the same buffer.

| The rule | How the scheduler meets it |
|---|---|
| a frame belongs to its client; a `keypress` on the frame of another connection is refused | the scheduler does not decide that. It gives the fact that RFC-047 step 13 needs: the owner of a request is the frame of its connection or a frame it names (part 3.4) |
| sharing a buffer is the goal: the agent has a frame of its own on that buffer, with its own cursor | the cursor, the viewport and the mode are in the view of a frame. Two frames on one buffer each load their own view and publish their own. **This holds across a wait with the scheduler; today it holds only until one of them waits** (part 2) |
| an edit made through one frame appears in the other | the buffers are in the workspace, by name. A slice publishes the buffer objects of the editor into the workspace at its end. After step 3, `frameToEditorState` looks a buffer up by name in the workspace each time it builds the state of a frame: that is step 14 of RFC-047, and the scheduler is where it goes |
| undo is one history for the buffer | the history stays in the editor and is shared by every frame, as the decision says. Nothing moves |
| one visual selection for each frame | the selection is in the editor today (`src/editor/api/visual-ops.ts:60`). It becomes a field of the view, loaded and published with the cursor. Step 15 of RFC-047 owns the rule; the load and the publish of a slice each have one place where it goes |
| any key of the human takes the permission back | when the permission is taken back, the scheduler drops the jobs that the agent queued for that frame: one function, `dropQueued(owner, client)`. A slice of the agent that runs at that moment ends first: the daemon is one thread |
| a save tells every other window on the buffer | at the end of the slice of a save, the scheduler publishes the view of the owner as always, and the note of RFC-047 step 15 rides in the state of each frame on that buffer at its next `render-state` |
| the window of the human is the local frame in the one-process mode | part 3.8 |
| `request-frame` waits under an id | a request that waits for a key of another frame takes no slice while it waits. It is in the fourth class of part 3.4 |

**One fact that the scheduler adds to §4.9 (5).** RFC-047 says: a key and a call never run at the same moment, and a call that waits lets the next one start. With the scheduler the second half changes: a call that waits releases the editor **and takes it back with its own view**. So "what can go wrong when two write at once" loses the case of the state that is mixed at a wait.

---

## 6. The failure cases, and what the user sees

| The case | What happens | What the user sees |
|---|---|---|
| **A slice that never ends: a loop with no wait.** `(while t nil)`, a `sort` of a huge list | the daemon is one thread. Nothing else runs until the loop returns. The scheduler cannot see it: it runs on the same thread | every window stops answering. After 30 s each client shows its error line (`src/editor/remote-editor.ts:7`). The exits are the key that interrupts the process, and `tmax --stop`. **This is so today, and the scheduler does not change it.** The yield point of phase 2 (every 1,000 expressions, RFC-043 section 5.6) is what turns the loop into a series of slices that the stop key can reach |
| **A wait that never ends: a command that waits for a promise that nobody resolves** | the slice was released at the wait. The job stays in the list of the waiting jobs of its owner. The other windows work | the window of that owner shows no error: its key was answered at the wait. The command never ends. The waiting job goes when its owner goes away. A limit of time is Question 3 |
| **A pause in one window while another closes** | each owner has its pause and its parked jobs. The closing of window B drops the owner B: its pause, its parked jobs, its report and its buffer. The pause of A is not touched | the window of A still shows its debugger; `Continue` works there |
| **A client that goes away during a pause, or during a wait** | `deleteFrame` (`server.ts:820`) drops the owner. A continuation that was waiting for that owner is not run: when its wait ends, the scheduler finds no owner and drops it, and writes a line to `*daemon*`. In phase 2 the paused program is left with the error "left: the client disconnected" (RFC-043 section 5.3) | nothing: the client is gone. Another client keeps working |
| **Two pauses at once** | two owners are parked. The work of each is held for its owner. The work of a third owner runs | `Continue` in A goes on in A only |
| **A daemon restart** | everything in memory is lost: the paused programs, the waiting jobs, the reports and the buffers `*Backtrace:*`. The workspaces are saved as they are today, so the buffers and the windows of each workspace come back. The window of a frame comes back only if the workspace was saved with it | the client reconnects as it does today (#301) and gets a new frame. `--backtrace` shows nothing of before the restart. A paused program does not come back: its error is in `*Messages*` only if it was written before the restart |
| **An error while a slice publishes its view** | the slice is released in a `finally`. The state that was restored, which is consistent, is published (RFC-043 section 5.6). No job stays with the editor | the error on the status line of that window. The other windows answer |
| **A key queued behind a slice, and its client goes away** | the job is dropped with the owner. Nothing is sent to a connection that is gone | nothing |

---

## 7. The tests

Each test is named with what it proves. The ones that need a real client under a pseudo-terminal say so. The technique is the one of `test/unit/reconnect-tui.test.ts` and `src/core/pty.ts`: the real TUI client, an in-process daemon on a private socket.

| # | The test | What it proves | A real client |
|---|---|---|---|
| T1 | The table of the 25 methods | each method has one owner and one class (step 1) | no |
| T2 | Two owners that overlap (check 51) | A's `eval` waits; B's key is answered meanwhile; when A goes on, the editor holds the view of A; neither overwrites the state of the other | no |
| T3 | A wait and then a new entry (check 52) | after the wait the continuation loads the latest state of its owner: what B published in between, and not a copy from before the wait | no |
| T4 | An error during the publication (check 53) | the error is reported, the slice is released, and no job stays with the editor | no |
| T5 | The queue | three keys of two owners that arrive while a slice runs run in their order; a job waits no longer than the slice before it | no |
| T6 | One answer for each key (check 54) | a key whose command begins to wait is answered once, at the wait; nothing is written to that request later; the state that follows comes by the poll | **yes**: the client shows no error line, and the later state appears |
| T7 | A key that does not wait | it is answered in the same turn of the event loop as before the scheduler: no promise and no turn was added on its path | no |
| T8 | The windows of a frame (checks 12 and 38) | two frames of one workspace, each with another split; both reports are open; `q` in A puts back the split of A and leaves B as it was; in the stored state and in the rendered state | **yes**: for the rendered state |
| T9 | `render-state` needs no slice | it answers while a slice runs, from the published state | no |
| T10 | The table of the async builtins (check 24) | for each async builtin, a key of another owner is answered while it waits; each keeps its return, its error and its timeout | no |
| T11 | The seven places of the evaluator (check 25) | at each opening of a promise the slice is released and taken again; a promise that is not there releases nothing | no |
| T12 | The callbacks (checks 27, 28 and 29) | a filter runs in the view of its process: it does not see the buffer of the debugger, it does not change the current buffer of a window; two filters in a row run one after the other; the sentinel runs after the last filter | no |
| T13 | The hooks (checks 22 and 40) | a hook that fails makes one report, at the end of the command; the next hook runs; `run-hooks` keeps its result | no |
| T14 | An owner that goes away | during a wait, during a pause (phase 2): its continuation is not run, nothing of it is left, another owner is not touched | no |
| T15 | A slice that never ends | with a loop that is bounded (300 ms): the key of another owner waits for it, and is answered after it. The test says that the boundary is real; it does not hide it | no |
| T16 | A wait that never ends | the other owner keeps working; the waiting job is dropped when its owner goes away | no |
| T17 | The single-process editor | a key takes a slice for the local owner; a callback takes a slice with its view and the window shows the view of the human afterwards | **yes** |
| T18 | The boundaries of the audit (check 50) | each builtin that stays a boundary is still one: the table of part 1.6 is read by the test, and a builtin that becomes suspendable must leave the table | no |
| T19 | The cost | part 8 | no |

The tests that exist and change: `test/unit/server-frame-sync.test.ts` pins which calls copy what. It changes with steps 2 and 3.

---

## 8. The cost

### 8.1 The measurements that gate the change of the runtime

The user decided on 2026-11-29: "The performance limits must hold before the runtime change lands; if they do not hold, a stack-machine proof is built on the same workloads."

The measurements are those of RFC-044 (`docs/rfcs/RFC-044-debugger-and-runtime-benchmarks.md`, which is on the branch `rfc044-benchmarks` and not on main at the time of writing). Its limits are proposals that wait for the user. The baselines were taken on 2026-11-27 at commit `766cd9e8`, with the debugger off, three warm-up runs and five measured runs, **under a load of about 8**, which RFC-044 itself says marks a result.

| Measurement (RFC-044) | The baseline | What it says |
|---|---|---|
| M1, B3: the same programs on the sync evaluator and on the async one, 10,000 operations | small calls: sync 37.8 ms, async 256.1 ms (7.3 times); a tail loop: 37.8 ms and 264.1 ms (6.7 times); arithmetic: 45.5 ms and 73.7 ms (1.7 times); `mapcar` and `filter`: the same (1.05 times) | a form that returns a promise costs about seven times its sync form where there are many calls, and nearly nothing where there are few. `mapcar` and `filter` call their function on the sync evaluator today, which is why they do not move |
| M2, B1: a key in each mode, 1,000 keys | normal 0.46 ms a key, insert 0.15, replace 0.05, visual 0.08, command line 0.02 | the budget of a key in each mode |
| M3, B2: heavy commands | Enter with its hook 0.25 ms, the completion build 11.9 ms, opening a file 2.5 ms. Tab with a snippet did not run on that commit | the commands that run many forms |
| the proposed limits | at most 5 percent slower for a key in any mode, for a heavy command and for the startup; the memory of a tail loop does not grow; the full suite at most 10 percent slower | not approved |

With M1 at about seven times on call-heavy code, the rule of RFC-044 §4 says that a second proof, of the stack machine, is built on the same workloads and compared there. That is the decision of the user quoted above. It is not part of this design.

### 8.2 Where this design adds work on the path of a key

The scheduler must not cost what the conversion costs. It adds no promise and no turn of the event loop to a key that does not wait (T7). What it adds is synchronous work, and it must be measured with B1 before and after each step.

| What a key does | Today | With the scheduler | What is added |
|---|---|---|---|
| resolve the owner and the class | the handler finds the frame | the same, in one function before the router | one lookup in a table |
| take a slice | nothing | a check that no other slice runs: when none does, two fields change | a compare and two assignments |
| load the view | `activateFrameWorkspace` and `syncFrameToEditor` | the same two, in the scheduler | nothing. With step 3: the copy of the window list and of the split tree: a few small objects |
| run the command | `handleKey` | the same | nothing |
| publish the view | `captureActiveWorkspace`, `syncEditorToFrame`, `frameToEditorState` | the same three | nothing |
| release the slice | nothing | two fields change, and the next job of the queue starts if there is one | a compare |

**The proposed limit of the scheduler itself:** at most 1 percent on the median of a key in each of the five modes (B1), in two paired runs with a quiet machine. A step that costs more is looked at before the next one.

**The two places where the scheduler can cost more than that:**

1. **A callback.** Each callback takes a slice: a load and a publish. A filter runs for each piece of output of its process. The load of today copies the minibuffer with `cloneJsonValue` and `structuredClone` (`server.ts:645-646`, `:672-673`). A callback has no minibuffer to load: its view is its workspace, its current buffer and its cursor. The scheduler must have a lighter load for a callback. **Proposed limit:** at most 50 microseconds a callback, measured with a process that writes a thousand pieces of output.
2. **A wait that is not one.** The seven places of the evaluator call the cooperative wait each time a value could be a promise. When the value is not a promise, the call must return before anything is allocated. The cost is measured with B3 on the programs that have no promise.

**What the scheduler removes:** `syncEditorToAllFrames` (`server.ts:682-701`) copies the state of the editor into every frame of the workspace, with a copy of the minibuffer of each frame that has one open. The scheduler publishes to one owner. The four handlers that call it stop doing so, except for a request that names another workspace than the one of its frame, which RFC-047 keeps as it is today.

---

## 9. Questions for the user

None of these is answered in this document. Each has its options.

**Question 1. The order of the queue.** A key arrives for another window while a slice runs, and other work waits too.
- (a) One queue, in the order of arrival. Simple, and what part 3.5 describes.
- (b) The keys of a human before the work that an agent queued, in the same daemon.
- (c) One queue for each owner, and the scheduler takes one job of each in turn.

**Question 2. The answer to a key whose command begins to wait.** RFC-043 section 5.6 says: the request answers once at the first wait. Today the request stays pending until the command ends, and the client drops it after 30 seconds.
- (a) As the RFC says: the key is answered when its command begins to wait. The command goes on under the daemon, and the window shows what follows by its poll.
- (b) As today: the request waits for the command. Then a command that waits longer than 30 seconds is dropped by the client, and the scheduler releases the editor but cannot answer the key.

**Question 3. A wait that never ends.** A command waits for a promise that nobody resolves. Its slice was released, so the other windows work.
- (a) The waiting job stays until its owner goes away.
- (b) A limit of time, after which the job is dropped and `*Messages*` says so. Which time is a second question.
- (c) A limit on how many jobs one owner may have waiting.

**Question 4. A slice that never ends.** A loop with no wait blocks every window, today and with the scheduler. Phase 2's yield point is what makes it interruptible.
- (a) Accept it for this phase, and write it in the manual.
- (b) Accept it, and add a watchdog outside the daemon: the launcher warns when the daemon does not answer `ping` for a number of seconds.
- (c) Build the yield point of phase 2 before the scheduler.

**Question 5. How far the audit goes in this phase.** Part 1.6 proposes three classes made suspendable.
- (a) The three subprocess builtins only (`shell-command`, `shell-exec`, `shell-exec-argv`): up to 30 seconds each.
- (b) (a), and the walks and the project search.
- (c) (b), and the clipboard and the manual.
- (d) None in this phase: every call is listed as a boundary with its limit, and the user reads the list.

**Question 6. The windows of a frame before the tabs of RFC-042.** RFC-043 section 5.12 wants each frame to own its windows. RFC-042 wants each tab to own a window tree. No tab is built.
- (a) The windows move to the frame now, as the one layout of its one tab. When RFC-042 lands, the layout goes under the tab.
- (b) The scheduler waits for the tabs of RFC-042.
- (c) RFC-042 lands first, and the scheduler uses its tabs from the start.

**Question 7. The view of a callback.** RFC-043 section 5.14 says that a callback runs in a view of its own. Today it runs in whatever window was loaded last.
- (a) As the RFC says: the workspace, the current buffer and the cursor at the moment the process, the request or the timer started.
- (b) The workspace and the current buffer, without the cursor.
- (c) As today.

**Question 8. The two rules that the review of the code of phase 1 added.** They are the limits (e) and (f) of RFC-043 section 6.4. Each decides what the user sees.
- (e) The same message of a callback is written to `*Messages*` once in a row. (a) Keep. (b) Write each one. (c) Write each one, and keep a count.
- (f) The report buffer opens by itself only for an error in code that is not the editor's own. (a) Keep. (b) Open it for every error, as the RFC said first. (c) Open nothing by itself: the status line says that there is a report, and `M-x debugger-last-error` opens it.

**Question 9. The single-process editor.** `tmax` without a daemon.
- (a) It gets the scheduler in this phase, with its local owner (step 8).
- (b) Only the local owner in this phase: the scheduler itself waits until a callback or a pause needs it there.

---

## 10. What was not checked

- **No window was opened.** The mixing of the state at a wait (part 2.2) was read in the code, in the order of the steps of the key press and of the `eval` request. A test with two clients reproduces it before step 2 is built (T2, seen to fail first).
- **No duration was measured for the audit.** The limits of part 1.6 are what the code allows. A measurement of each class on this machine comes with step 9.
- **The load of a view was not measured.** Part 8.2 proposes limits; the numbers come with step 2.
- **RFC-047 steps 12 to 15 are proposals.** The scheduler meets them as they are written today (part 5.2). If one changes, the row that names it changes.
- **The client was read in two places only**: its timeout and its poll. Whether the terminal client draws a state that arrives after its key was answered (Question 2) is to be seen with a real client (T6).
- **The one-process mode with a socket.** `src/main.ts:235-239` says that a `tmaxclient --keys` can reach an editor that has no daemon. I did not trace what that does to the window of the human. That is RFC-047 §4.9 (the one-process mode) and its step 8.

---

## 11. Review record

The review by codex is recorded here, round by round, as it ends.
