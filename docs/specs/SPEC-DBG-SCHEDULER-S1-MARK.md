# SPEC-DBG-SCHEDULER-S1-MARK: step 1, piece B: the mark of a human or an agent

**Status:** The spec of piece B of step 1 of [the design](SPEC-DBG-SCHEDULER-DESIGN.md) (part 4.2), written 2026-11-30. It says only what this piece does. Piece A is the owner of each request ([SPEC-DBG-SCHEDULER-S1-OWNER.md](SPEC-DBG-SCHEDULER-S1-OWNER.md)), which is on main under this piece. Revised 2026-12-01: before its grading (the name of the field, the requests the launcher sends itself, the single-process editor, and how the function of piece A reads the mark) and after its first round (the two other readers of the command line of `tmax`: the diagnostic route and the single-process editor).

**Related:** decision 17 of the design; RFC-047, section 4.9, part (4), which proposed a kind of client and was not built.

## Goal

The daemon can tell a human from an agent (decision 3): every connection says what it is when it connects, and the daemon keeps the answer on the frame. And a command that has the flag says it on every request it sends. Nothing reads the mark at the door before step 2, and no handler changes.

## What changes

**1. The kind on the wire and on the frame.** The field is `clientKind`, with the values `human` and `agent`. The user decided on 2026-11-30, on #367, that the name of the field on the frame is the builder's to choose, in the spec of step 1; this piece chooses `clientKind`. The flag and the two values are the user's (decision 17).

- *The flag:* `--as human` or `--as agent`, on `tmax` and on `tmaxclient`. With no flag a one-shot command says `agent`. The flag is a decision of the user of 2026-11-30 (decision 17 of the design).
- *A connection that declares nothing counts as an agent.* A value that is neither `human` nor `agent` declares nothing. This too is a decision of the user of 2026-11-30 (decision 17 of the design).

**2. The daemon** reads the field in `connect-frame` and stores it on the frame (`Frame.clientKind`, `src/core/contracts/workspace.ts`). The `frames` request shows it on each frame. The daemon reads the field of the other requests at the door, in step 2. A frame made by code that declares nothing (`TmaxServer.createFrame`) has the mark `agent`.
- *How the function of piece A reads it.* `entryOfRequest` (`src/editor/runtime/scheduler.ts`) gives an entry its `queuedBy` by what the request itself says in `clientKind`, else by the mark of the frame of its connection, else `agent`; and the owner that is a frame carries the mark of that frame (`clientKind`). So a TUI client, which declares in `connect-frame` only, is known as a human on each of its requests by its frame. Nothing asks the function before step 2.

**3. The TUI client** says `human` in `connect-frame` (`src/editor/remote-editor.ts`), at the start and at a reconnect.

**4. A one-shot command** says `agent` on each of its requests (`TmaxClient`, `src/client/rpc-client.ts`). A caller that gives the field itself keeps its own value.

**5. The flag has one reader**, `parseAsFlag` (`src/cli/kind-flag.ts`), and the three command lines use it: `runTmaxClient` (`src/client/cli.ts`), the launcher (`src/cli/launcher.ts`) and the TUI child (`src/client/tui-client.ts`). It reads the command line by the role of each argument: an option takes the argument after it as its value, whatever that argument is, so the value of a flag is never taken for a flag, and a flag is never taken for the value of something that is itself a value (`-e -w --as dog`: `-w` is the value of `-e`, and `--as` is a flag).

- Every `--as` is read. Each must be followed by one of the two words. The last of two right ones wins. A `--` that stands as an option ends the flags.
- A wrong one stops the command with the code 1 before any request and before any daemon is started. It is read before anything else on each of the three command lines, help included. `--version` (`-v`) is answered by the entry point (`src/main.ts`) before the launcher runs: it reads the flag there first, with the list of the launcher.
- *The lists of options that take a value* are read once by eye against the parser of each command line, and a test reads them a second time from another source: the usage text each command prints for `--help`, option by option, tried against the real command.
- The value is taken by its position: a file that has the name of a kind (`tmaxclient --as human human`) stays a file.
- The launcher passes the kind on to the client CLI, and the client CLI to the TUI child.
- *The reader also tells the role of every argument* (`values`: the arguments that are the value of an option; `endOfOptions`: where the options end), so that what uses the command line after it does not read it again by a rule of its own. Two places did, and both are closed:
  - *A diagnostic route* (`--ping`, `--status`, `--capture` and the nine other words of `DIAGNOSTIC_FLAGS` in the launcher). The launcher hands the arguments to the client command line as they are, and the client reads the flag there with the options of the two command lines: an `--as` that is the value of an option of the launcher is that value there too. So `tmax --init-file --as human --ping` declares nothing and says `agent`. And the route is chosen by the role of each argument: a diagnostic word that is the value of an option (`tmax -w --status file`), or that stands after `--` (`tmax file -- --ping`), does not choose it. **This is the one reading of the flag and of the route that changes from before the piece:** the launcher chose the route on a diagnostic word anywhere, and the client read the flag with its own options alone. Not changed here, and not the mark's: how the client command line reads its own options that take no value. It takes such a word anywhere on its line, by a rule it had before the piece. So `tmax -e --ping` does not take the diagnostic route in the launcher (the word is the expression), and the client then answers a ping all the same, because it is handed `--eval --ping`.
  - *The single-process editor* (no daemon). The launcher returns with its route the files it read, and the entry point opens the first of those. It does not pick the files out of the arguments again: `tmax --as human notes.txt` opens `notes.txt`, and a file that has the name of a kind is a file by its position.
- *The requests a command sends itself say the same.* The launcher's own requests carry the kind of the flag, or `agent`: the ping that asks whether a daemon is there, the `workspace-new` of `--workspace new:NAME`, the evaluations of `--test`, and the requests of `--stop`; and `--stop` on `tmaxclient` too. So every request a command sends, on every connection it makes, says what its flag said. The TUI client is the one that declares once: it says it in `connect-frame`, and its requests after that carry no field and are known by their frame (under "What changes" 2).
- *Where the flag goes in the single-process editor.* `tmax file` with no daemon is the single-process editor: it makes no connection, so the flag is read (a wrong one still stops the command) and nothing is declared to anyone. The mark of the local owner comes with step 8 of the design.

**6. The manual** (`docs/tmax/tmax.texinfo`) names the flag under the commands of `tmax` and under those of `tmaxclient`. Its `.info` file is not recompiled in this piece: on main it is already behind its source (it lacks the node "Characters"), and that is not this piece's to recompile.

## What keeps working

Everything a user sees. No handler changes. `tmax file` opens the same window and its keys do what they did. The wire carries one field more on `connect-frame` and on the requests of `TmaxClient`, and one field more on each row of `frames`; a field that is new does not change the version of the protocol (RFC-047, part 5). A `--help` by itself still exits with the code 0. One reading changes, as "What changes" 5 says: a diagnostic word that is the value of an option, or that stands after `--`, is that value or that file, where before the launcher took it as the diagnostic.

## Completion Criteria

Each one is a test in `test/unit/scheduler-client-kind.test.ts`, unless it says otherwise.

- **CC1.** The daemon stores the mark on the frame: `human` when the connection says so, `agent` when it declares nothing and when it declares a value that is neither. The `frames` request shows it. A frame made by code that declares nothing has the mark `agent`.
- **CC2.** The TUI client says `human` in `connect-frame`, at the start and at a reconnect.
- **CC3.** A `TmaxClient` says `agent` on each request, or what it was given; a caller's own field stays.
- **CC4.** `--as human` and `--as agent` reach the request, through `tmax` and through `tmaxclient`; the TUI child gets the flag when it was given. And on every connection a command makes: through the real `tmax`, the ping that asks whether a daemon is there, the `workspace-new` of `--workspace new:NAME`, the `connect-frame` of the TUI child it spawns, the evaluations of `--test`, and the requests of `--stop`, on `tmax` and on `tmaxclient`; with no flag the command is an agent and the window it opens is a human.
- **CC5.** The one reader, for each rule under "What changes" 5: every `--as` is read (the value of a flag is not a flag; a `--` that is a value does not end the flags); the last of two right ones wins; a wrong one anywhere gives the message. On the three command lines (the client CLI by itself and the TUI child by itself included) a wrong `--as` stops the command with the code 1 before any request, help included, and the last of two right ones is what reaches the wire. The value is taken by position: a file with the name of a kind stays a file. And the two other readers of the command line of `tmax`, each against the real command: on each of the thirty-six lines made of `-e`, `-w` or `--init-file`, `--as human` and one of the twelve diagnostic words, the request says `agent`; a diagnostic word that is the value of an option, or that stands after `--`, does not choose the diagnostic route; and the single-process editor, started with no daemon, opens the file the launcher read, with either kind, with two declarations, with none, and with a file that has the name of a kind.
- **CC6.** The manual names the flag for `tmax` and for `tmaxclient`, with the two words the usage texts print.
- **CC7.** The type checks of the four projects pass. The full unit suite and the sweep end with the known set of failures: they run once, on the final code of the piece, after the grade and before the landing, and their numbers go into the comment on #367. They are not part of the grading.

## Not in this piece

The door: the daemon does not read the mark of a request yet (step 2). The TUI client is still the one it was: the kind of a client that RFC-047 part 4.9 proposes (the status line, the marked lines) is not built. The manual has no node for the mark: only the line of the flag.
