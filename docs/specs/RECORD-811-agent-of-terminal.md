# RECORD-811 — the record of the run of the facts primitive `agent-of-terminal` (#811)

The history of the rounds of `SPEC-811-agent-of-terminal.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| (none before round 1) | | | | | |

## Measured before round 1

Each line names the tree it was read on. The logs are under `GRADE/811/logs/` (not committed).

- **M-1 — the markers of Claude Code on a REAL capture** (main `f5c1a5f5`; `test/fixtures/terminal-681/
  agent-claude-code.raw`, 33,475 bytes, a session made in a private home by the tab of #681; replayed into a
  `TerminalScreen` of 30 rows by 100 columns; `GRADE/811/probe-capture-1.test.ts`; log `probe-capture-1.log`,
  21:05). At the byte 8192 the last rows hold a rule, `❯ Reply with exactly the word h`, a rule and
  `⏵⏵ auto mode on (shift+tab to cycle)`: the state is WAITING FOR YOU. At 16384 they hold
  `✻ Brewed for 5s · done 3:06 PM`, a rule, `❯ Now list three f`, a rule and the same footer: DONE. At 24576 they hold
  `⎿  Tip: …`, a rule, `❯ ` (empty), a rule and
  `⏵⏵ auto mode on (shift+tab to cycle) · esc to interrupt`: WORKING. The end of the capture is the welcome screen
  and its animation (`Welcome to Claude Code v2.1.329`): no footer, no box: IDLE. Three markers in plain text; no
  spinner glyph is needed. The probe's count of glyphs was wrong by its own pattern (it matched the letters `e` and
  `o` of a character class): it says nothing and is not used.
- **M-2 — how the agents stand in the table of processes** (a read of `ps -axo pid=,ppid=,command=` on this
  machine at 21:07): `claude --dangerously-skip-permissions`, `claude --continue …`, `claude --resume <id> …`: the
  program is `claude`. 29 rows hold the word "claude"; one of them is an EDITOR, `tmax …/mock-ui/claude-instances.md`.
  So the agent is read from the name of the program, never from a search of the line.
- **M-3 — the map** (a read-only agent, 20:59 to 21:03; `GRADE/811/DESIGN.md`): what a terminal keeps and what
  T-Lisp can ask of it (no pid, no folder, no rows by id except through the view); the reader of the table of
  processes reads no command line; `SPC x a` is not bound; no code of agents exists.
- **M-4 — RED FIRST** (main `f5c1a5f5`, the branch at its first commit: no file of `src/` differs from main;
  `test/unit/agent-of-terminal-811.test.ts` alone through `GRADE/811/one.ts`; log `red-first.log`, 21:03): the file
  does not load — `Cannot find module '../../src/editor/api/agent-ops.ts'`: 0 pass, 1 fail. The primitive does not
  exist on main, so the red is the absence of its module and not a row by row.
- **M-5 — the stand-in of the rows** (the branch with the module, `step4-first.log`, 21:07; `probe-standin-1.log`): a
  COPY of the platform binary `sleep` named `claude` is ended at once by macOS (`Killed: 9` on the screen of the
  shell), so the first run of the rows timed out on every stand-in. The stand-in is a LINK named `claude` to
  `sleep`: the program runs from its place and its name in the table of processes is the name of the link. With it
  C-1 is green against the REAL table (`step4-second.log`).
- **M-1, a correction of its byte numbers** (21:10, `probe-rows-1.log`): the first probe printed the screen AFTER
  the chunk that followed the byte it named (chunks of 4096 bytes), so its numbers were one chunk short. The states
  hold at the END of the byte 12288 (waiting: the box `❯ Reply with exactly the word hello…` and the footer without
  `esc to interrupt`), 20480 (done: `✻ Brewed for 5s · done 3:06 PM` above the box) and 28672 (working: `✢ Gusting…`
  and the footer with `esc to interrupt`). The spec says these numbers since the commit that follows this line.
- **M-6 — blank rows above nothing** (`probe-rows-1.log`): at the byte 8192 the fourteen last rows of the view are
  blank (the welcome screen ends with blank rows). The rows read are the last twelve that are NOT blank.
- **M-7 — what one call costs** (the row C-7, two terminals, one read of the table of processes by call, counted
  through the runner): 136.0 ms with the lock of the machine free (`logs/round-1-piece.log`, 21:21, the file alone);
  132.9, 216.8 and 257.4 ms in the runs before, under the load of other tabs. Almost all of it is `ps` (729 lines of
  the table on this machine): the primitive is asked when a list opens, never at a key or by a fast timer.
- **M-8 — three false reds of the rows themselves**, each corrected in the file of rows: an expectation asked that
  the script `…/@anthropic-ai/claude-code/cli.js` be an agent (the name of a script is its own name: it is not; under
  "Out of this piece"); `condition-case` was written without its variable; the error of a wrong argument is read as
  the helper of the tests reads a Left (the call throws), not through `condition-case`.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
