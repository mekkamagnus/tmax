# SPEC-DBG-SCHEDULER-S1-OWNER: step 1, the owner of each request

**Status:** The spec of step 1 of [the design](SPEC-DBG-SCHEDULER-DESIGN.md) (part 4.2), written 2026-11-30. It says only what this step does. The design is the plan; its part 3.4 (the door of the requests, the identity of each entry, the owner of a request) is what this step builds.

**Related:** [RFC-043](../rfcs/RFC-043-tlisp-debugger.md) sections 5.5 to 5.7; decisions 3 and 17 of the design.

## Goal

One pure function says, for every entry of the daemon, who owns it, of which class it is, and what its identity is. The scheduler of step 2 reads that answer at the door; nothing reads it before step 2, and no handler changes.

## What changes

**1. The function** is in `src/editor/runtime/scheduler.ts`, a new file, as the design names it (part 4.1). It gives four things.

- **The owner**, by the one rule of part 3.4 of the design, in its order:
  1. the frame of the request: the frame it names, when the daemon knows it; else the frame that is active, when there is one;
  2. a request that names another workspace than the one of that frame: the owner is that workspace, with no frame;
  3. a request for which no frame is found: the owner is the workspace it names, or the active one;
  4. every other request: the frame of step 1, with its workspace.
- **The class**, from a table of the 25 methods of the router (`src/server/rpc/router.ts:335-341`), as the table of part 3.4 of the design gives it:

  | Class | The methods | Count |
  |---|---|---|
  | `editor`: it changes the editor for a frame | `keypress`, `eval`, `command`, `query`, `insert`, `open`, `save-file` | 7 |
  | `workspace`: an operation on a workspace | `workspace-list`, `-new`, `-switch`, `-save`, `-load`, `-kill`, `-rename`, `-move-window` | 8 |
  | `published`: it reads a state that was published, or records a fact about a frame | `render-state`, `capture`, `status`, `frames`, `clients`, `client-event` | 6 |
  | `none`: no editor | `ping`, `server-identity`, `shutdown`, `confirmation/mediate` | 4 |

- **The identity**: the origin and the name of the method. `keypress` has the origin `command`. `eval` has the origin `eval`. The other 23 have the origin `rpc` with the name of the method. For the method `command` the name is `command`: the sub-command (`kill-buffer`, `save-buffer`, a read-only one) is not a name of the method.
- **Who queued it**: a human or an agent (decisions 3 and 17). A request is queued by the one its own `clientKind` field names; else by the frame of its connection, whose mark the daemon keeps; else by an agent.

**2. The two entries that are not methods** have their entry from the same file:

- the handshake (`connect-frame`): the owner is the workspace it asks for, with no frame, because the frame is made inside the job; the class is `workspace`, as the design says (part 3.4: the part of it that changes the editor is a job of the second class); the identity is `rpc` with the name `connect-frame`;
- the cleanup of a connection that goes away: the owner is the frame that goes away, while the daemon still knows it; the class is `workspace`; the identity is `rpc` with the name `disconnect`.

Neither is a method: the router does not know it, and a test says so.

**3. The evaluation scope** (`src/tlisp/evaluation-scope.ts`) gets the origin `rpc` and a field `method`, the name of the method of a request or of an entry that is not a method.

**4. The mark of decision 17 on the frame.** Every connection says what it is when it connects.

- *The field on the wire and on the frame:* `clientKind`, with the values `human` and `agent`. This name is proposed by the tab that builds; the lead brings it to the user.
- *The flag:* `--as human` or `--as agent`, on `tmax` and on `tmaxclient`. With no flag a one-shot command says `agent`. The flag is a decision of the user of 2026-11-30, which the lead gave to the tab in the pane; the design cites it beside decision 17.
- *A connection that declares nothing counts as an agent.* A value that is neither `human` nor `agent` declares nothing. This is a decision of the user of 2026-11-30, given the same way.
- *The daemon* reads the field in `connect-frame` and stores it on the frame (`Frame.clientKind`, `src/core/contracts/workspace.ts`). The `frames` request shows it on each frame. The daemon reads the field of the other requests at the door, in step 2.
- *The TUI client* says `human` in `connect-frame` (`src/editor/remote-editor.ts`).
- *A one-shot command* says `agent` on each of its requests (`TmaxClient`, `src/client/rpc-client.ts`). A caller that gives the field itself keeps its own value.
- *The flag* is read by `runTmaxClient` (`src/client/cli.ts`) and by the launcher (`src/cli/launcher.ts`), which passes it on. The TUI child of `tmaxclient --tui` gets it too (`src/client/tui-client.ts`).
- *The manual* (`docs/tmax/tmax.texinfo`) names the flag under the commands of `tmax` and under those of `tmaxclient`. Its `.info` file is not recompiled in this step: on main it is already behind its source (it lacks the node "Characters"), and that is not this step's to recompile.

A frame made by code that declares nothing (`TmaxServer.createFrame`) has the mark `agent`.

## What keeps working

Everything a user sees. No handler changes. `tmax file` opens the same window and its keys do what they did. The wire carries one field more on `connect-frame` and on the requests of `TmaxClient`, and one field more on each row of `frames`; a field that is new does not change the version of the protocol (RFC-047, part 5).

## Completion Criteria

Each one is a test in `test/unit/scheduler-owner.test.ts` (T1 of part 7 of the design), unless it says otherwise.

- **CC1.** The table covers exactly the 25 methods of the router: no method without a class, no name that the router does not know. The counts are 7, 8, 6 and 4.
- **CC2.** Each method has one identity, as under "What changes" 1.
- **CC3.** The owner follows the rule of "What changes" 1, for a named frame, the active frame, a request that names another workspace, a request with no frame, a frame that is named and not known, and a request without parameters.
- **CC4.** The frame of the function is the frame the handlers resolve today (`resolveFrameOptional`, `src/server/server.ts:603-607`).
- **CC5.** The handshake and the cleanup have an owner, a class and an identity, and are not methods.
- **CC6.** The scope carries the origin `rpc` and the name of the method, also after an `await`.
- **CC7.** The daemon stores the mark on the frame: `human` when the connection says so, `agent` when it declares nothing and when it declares a wrong value. The `frames` request shows it.
- **CC8.** The TUI client says `human`; a `TmaxClient` says `agent`, or what it was given.
- **CC9.** `--as human` and `--as agent` reach the request, through `tmax` and through `tmaxclient`; the TUI child gets the flag; a value that is neither stops the command with the code 1 before any request.
- **CC11.** The manual names the flag for `tmax` and for `tmaxclient`, with the two words the usage texts print.
- **CC10.** The type checks of the four projects pass. The full unit suite and the sweep end with the known set of failures.

## Not in this step

The door: `processRequest` does not call the function. The queue and the slice are step 2. The daemon does not read the mark of a request yet. The reporting function (`src/editor/error-report.ts`) does not act on the origin `rpc` yet: the first handler that runs under it is in step 2.
