# SPEC-DBG-SCHEDULER-S1-MARK: step 1, piece B: the mark of a human or an agent

**Status:** The spec of piece B of step 1 of [the design](SPEC-DBG-SCHEDULER-DESIGN.md) (part 4.2), written 2026-11-30. It says only what this piece does. Piece A is the owner of each request ([SPEC-DBG-SCHEDULER-S1-OWNER.md](SPEC-DBG-SCHEDULER-S1-OWNER.md)), which is on main under this piece.

**Related:** decision 17 of the design; RFC-047, section 4.9, part (4), which proposed a kind of client and was not built.

## Goal

The daemon can tell a human from an agent (decision 3): every connection says what it is when it connects, and the daemon keeps the answer on the frame. Nothing reads the mark before step 2, and no handler changes.

## What changes

**1. The kind on the wire and on the frame.** The field is `clientKind`, with the values `human` and `agent`. This name is proposed by the tab that builds; the lead brings it to the user.

- *The flag:* `--as human` or `--as agent`, on `tmax` and on `tmaxclient`. With no flag a one-shot command says `agent`. The flag is a decision of the user of 2026-11-30 (decision 17 of the design).
- *A connection that declares nothing counts as an agent.* A value that is neither `human` nor `agent` declares nothing. This too is a decision of the user of 2026-11-30 (decision 17 of the design).

**2. The daemon** reads the field in `connect-frame` and stores it on the frame (`Frame.clientKind`, `src/core/contracts/workspace.ts`). The `frames` request shows it on each frame. The daemon reads the field of the other requests at the door, in step 2. A frame made by code that declares nothing (`TmaxServer.createFrame`) has the mark `agent`.

**3. The TUI client** says `human` in `connect-frame` (`src/editor/remote-editor.ts`), at the start and at a reconnect.

**4. A one-shot command** says `agent` on each of its requests (`TmaxClient`, `src/client/rpc-client.ts`). A caller that gives the field itself keeps its own value.

**5. The flag has one reader**, `parseAsFlag` (`src/cli/kind-flag.ts`), and the three command lines use it: `runTmaxClient` (`src/client/cli.ts`), the launcher (`src/cli/launcher.ts`) and the TUI child (`src/client/tui-client.ts`). It reads the command line by the role of each argument: an option takes the argument after it as its value, whatever that argument is, so the value of a flag is never taken for a flag, and a flag is never taken for the value of something that is itself a value (`-e -w --as dog`: `-w` is the value of `-e`, and `--as` is a flag).

- Every `--as` is read. Each must be followed by one of the two words. The last of two right ones wins. A `--` that stands as an option ends the flags.
- A wrong one stops the command with the code 1 before any request and before any daemon is started. It is read before anything else on each of the three command lines, help included.
- The value is taken by its position: a file that has the name of a kind (`tmaxclient --as human human`) stays a file.
- The launcher passes the kind on to the client CLI, and the client CLI to the TUI child.

**6. The manual** (`docs/tmax/tmax.texinfo`) names the flag under the commands of `tmax` and under those of `tmaxclient`. Its `.info` file is not recompiled in this piece: on main it is already behind its source (it lacks the node "Characters"), and that is not this piece's to recompile.

## What keeps working

Everything a user sees. No handler changes. `tmax file` opens the same window and its keys do what they did. The wire carries one field more on `connect-frame` and on the requests of `TmaxClient`, and one field more on each row of `frames`; a field that is new does not change the version of the protocol (RFC-047, part 5). A `--help` by itself still exits with the code 0.

## Completion Criteria

Each one is a test in `test/unit/scheduler-client-kind.test.ts`, unless it says otherwise.

- **CC1.** The daemon stores the mark on the frame: `human` when the connection says so, `agent` when it declares nothing and when it declares a value that is neither. The `frames` request shows it. A frame made by code that declares nothing has the mark `agent`.
- **CC2.** The TUI client says `human` in `connect-frame`, at the start and at a reconnect.
- **CC3.** A `TmaxClient` says `agent` on each request, or what it was given; a caller's own field stays.
- **CC4.** `--as human` and `--as agent` reach the request, through `tmax` and through `tmaxclient`; the TUI child gets the flag when it was given.
- **CC5.** The one reader, for each rule under "What changes" 5: every `--as` is read (the value of a flag is not a flag; a `--` that is a value does not end the flags); the last of two right ones wins; a wrong one anywhere gives the message. On the three command lines (the client CLI by itself and the TUI child by itself included) a wrong `--as` stops the command with the code 1 before any request, help included, and the last of two right ones is what reaches the wire. The value is taken by position: a file with the name of a kind stays a file.
- **CC6.** The manual names the flag for `tmax` and for `tmaxclient`, with the two words the usage texts print.
- **CC7.** The type checks of the four projects pass. The full unit suite and the sweep end with the known set of failures: they run once, on the final code of the piece, after the grade and before the landing, and their numbers go into the comment on #367. They are not part of the grading.

## Not in this piece

The door: the daemon does not read the mark of a request yet (step 2). The TUI client is still the one it was: the kind of a client that RFC-047 part 4.9 proposes (the status line, the marked lines) is not built. The manual has no node for the mark: only the line of the flag.
