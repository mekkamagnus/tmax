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
| F-1 | 1 | C-4 | MAJOR | An agent that started and ended between two calls of the primitive is never answered: `agentSeen` is written by a call alone, while the Goal and the reference promise every terminal that ran one | fixed after round 1, to judge round 2: the trace an agent leaves on the screen of its terminal; the texts say what holds (Q-5) |
| F-2 | 1 | C-7 | MINOR | `screenRows` made the text of every line of the view to keep the last twelve that are not blank: a cost that grows with the scrollback | fixed after round 1, to judge round 2: the last 48 rows are fetched |
| F-3 | 1 | none | MINOR | The evidence column of C-1 and the header of the rows say "a copy of `sleep`": the stand-in is a link | fixed after round 1, to judge round 2 |
| F-4 | 1 | none | MINOR | M-7 names no tree; its 136.0 ms and its 8 pass were read on `7d233f29` with the module uncommitted | corrected after round 1 by the line "M-7, a correction", to judge round 2 |
| F-5 | 1 | none | MINOR | The removal of the folder of the rows ran on an operand not compared with the folder it is expected to be under | fixed after round 1, to judge round 2 (`removeWork`) |
| F-6 | 1 | C-4 | MINOR | MEMBER-1 of the coach: the docstrings of the primitive and of `agentsOf` and the comment of `agentSeen` carry the wide promise | fixed after round 1, to judge round 2 |
| F-7 | 1 | C-6 | MINOR | MEMBER-2 of the coach: `unknown` is answered for a terminal that ended too, and no row hands a table that cannot be read | fixed after round 1, to judge round 2 |
| F-8 | 1 | C-7 | MINOR | MEMBER-3 of the coach: the family of each terminal walked the whole table again | fixed after round 1, to judge round 2: one index by call |
| F-9 | 1 | C-1 | MINOR | MEMBER-4 of the coach: the entry of the reference does not say that the script an interpreter runs is read | fixed after round 1, to judge round 2 |
| F-10 | 1 | C-1 | MINOR | MEMBER-5 of the coach: Q-1 names four interpreters (`env` is the fifth) and no extension of a script | fixed after round 1, to judge round 2 |
| F-11 | 1 | none | MINOR | MEMBER-6 of the coach: M-5, the correction of M-1 and M-6 name no tree | corrected after round 1 by the line "M-5, M-6 and the correction of M-1, their trees", to judge round 2 |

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
- **M-7, a correction** (round 1, F-4): the line names no tree. The 136.0 ms and its 8 pass were read on the tree of
  `GRADE/811/logs/round-1-piece.log`: HEAD `7d233f29` with `src/editor/api/agent-ops.ts` untracked and seven files
  modified — the code as it was committed in `6cbedea6` a minute after, no line changed between. On the tree of the
  fix of round 1 (uncommitted when it ran; `logs/round-1-fix-2.log`, 21:40): 110.1 ms, 14 pass. The measure of the
  head that lands is the one of the chain (Evidence).
- **M-5, M-6 and the correction of M-1, their trees** (round 1, F-11): each was read on the tree of its log — HEAD
  `7d233f29` with the module and the rows uncommitted (`step4-first.log`, `probe-standin-1.log`,
  `probe-rows-1.log`), before the commit `6cbedea6`. What they say is read again by the rows C-1 and C-2 on every run
  of the file on the committed head.
- **M-9 — the trace of an agent on a real screen** (`probe-rows-1.log`, the same tree): after the capture to its byte
  28672 the last rows of the view hold `⏵⏵ auto mode on (shift+tab to cycle) · esc to interrupt`. It is the footer
  of Claude Code, and it stays in the rows of a terminal after the program ended (nothing else writes there until the
  shell writes again). The fix of F-1 reads it (`TRACE`) when no program of the family is an agent and no call saw
  one. NOT measured on a real end of Claude Code: the row of the trace replays the capture and ends a stand-in; the
  trace on the screen of a real session that ended is to be seen once in piece 2, where a real client is driven.

## Round 1 — 2026-12-21

- **Head:** `6cbedea6`, `feat(editor-api): #811 piece 1 — agent-of-terminal: the agent of a terminal by the name of a
  program of its family, its state by the last rows of its screen`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1, C-2, C-3, C-5, C-6, C-7, C-8 MET (C-7 with finding 2); C-4 NOT MET (finding 1); C-9 DEFERRED;
  C-10 DEFERRED. `GRADE: 8/10`.
- **Coach:** the lines of the coach are the rows F-1 to F-11 of the table above (its six members: F-6 to F-11). Its
  whole answer is `GRADE/811/round-1/COACH.md`. Its door for F-1 was to narrow the promise; the tab took the other
  way the grader named — the code keeps more of the promise by the trace an agent leaves on its screen (M-9) — and
  the texts say what still does not hold (Q-5).
- **Classes:** (1) a promise wider than the code (F-1, F-6, F-7); (2) a cost that grows with what a terminal keeps and
  by each terminal (F-2, F-8); (3) texts not in step with the code (F-3, F-9, F-10); (4) measures on trees not named
  (F-4, F-11); (5) a removal by an operand not compared (F-5).
- **Fix:** (1) `TRACE` in `agent-ops.ts` and its reading in `agentsOf`; a terminal that ended answers `exited` even
  when the table cannot be read; the docstrings, the comment of `agentSeen`, the Goal, C-4 and the entry of the
  reference say what holds, and Q-5 is open. (2) `ROWS_FETCHED` is 48 and `screenRows` fetches the last 48 rows;
  `indexChildren` indexes the table once by call and `familyCommands` walks the index. (3) The evidence column of
  C-1, the header of the rows, the entry of the reference and Q-1 follow the code. (4) Two lines of correction under
  "Measured before round 1". (5) `removeWork` compares the operand with the temp folder and the prefix of this file;
  its proof in a disposable copy is the control of the mutation walk. The rows added: the trace before any call;
  `unknown` and the terminal that ended; the end of a view read alone (300 rows kept, 20 blank, the footer); the
  family from one index (three roots and a cycle); the footer above twenty blank rows; the reference, the `.info` and
  the frozen list. One false red of the fix itself: the row of the cycle asked that the root be in its own family (it
  is not). The commit is named in the section of round 2 (a rebase renames a sha).
- **Tokens (bytes / 4):** prompt 5386, spec 2292, verdict 794, coach 1976. The fix is the commit \`ef8a86f7\`, \`fix(editor-api):
  #811 piece 1, round 1 — an agent that ended is known by the trace it left on the screen of its terminal; …\`; and
  \`2c4995fe\`, \`test(editor-api): #811 piece 1 — the row C-3 depends on no clock\` (under the load of another tab one
  call of the primitive outlasted the window of 400 ms of that row: \`logs/round-2-piece.log\`; the row has a window of
  a minute for "working" and none for "idle": \`logs/round-2-piece-2.log\`, 14 pass at the load 85).

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-12 | 2 | C-7 | MINOR | The module asks for 48 rows, but \`getViewLines\` under it (\`allLines\` in \`src/core/terminal-screen.ts\`, the module of #681) makes the text and the spans of every line kept the first time it is asked after the terminal changed | not of this piece: under "Out of this piece" of the spec (a reader of the end of a view is a change in the module of #681) |
| F-13 | 2 | C-5 | MINOR | The trace is any text on a screen: a shell that merely shows the footer of an agent (\`cat\`, \`less\`, \`vim\` on a text that holds it) is answered that agent with \`exited\`, and no row read it | said by C-5 and by Q-6 after round 2 (built so); a row pins it |
| F-14 | 2 | C-3 | MINOR | No row reads the window of three seconds of the quiet of an agent without markers (the row C-3 puts it at 60,000 and at 0) | fixed after round 2: the constant is pinned by the row C-8 |
| F-15 | 2 | C-8 | MINOR | The entry of the reference names \`folder\` and \`alive\` and says what neither is | fixed after round 2 |
| F-16 | 2 | none | MINOR | The green of 14 pass in \`2c4995fe\` was read at \`ef8a86f7\` with that file modified; no log named the committed head | closed after round 2: \`logs/round-2-after.log\` names HEAD \`2c4995fe\`, the tree clean (14 pass) |

## Round 2 — 2026-12-21

- **Head:** \`2c4995fe\`, \`test(editor-api): #811 piece 1 — the row C-3 depends on no clock\`. **Grader:** glm-5.4[1m].
- **Verdict:** the rows carried: F-1, F-3 to F-11 closed; F-2 NOT closed (its finding 1: F-12). C-1 to C-8 MET (C-3, C-5,
  C-7 and C-8 with a MINOR finding); C-9 DEFERRED; C-10 DEFERRED. \`GRADE: 9/10\`. The bar is reached at round 2:
  no coach in a round at the bar.
- **Coach:** none.
- **Classes:** (1) a cost under a reader of another module (F-12); (2) a text on a screen read as a trace (F-13); (3) a
  number of the spec that no row read (F-14); (4) the reference short of two facts (F-15); (5) a green read on a tree
  that is not the head (F-16).
- **After the 9:** (1) nothing in the code: the point is under "Out of this piece" of the spec. (2) The criterion C-5
  says what the code answers, Q-6 asks the user (recommended: leave), the entry of the reference says it, and a row pins
  it — a shell that printed a text that holds the footer is answered \`claude\`, \`exited\`. A first shape of that row
  printed the whole capture: the capture ends with the welcome screen and nothing of the footer stays (\`logs/
  round-2-after-2.log\`, one false red). (3) The row C-8 pins the window at 3000 ms. (4) The entry says what \`folder\`
  and \`alive\` are. (5) The file ran alone on the committed head \`2c4995fe\`, the tree clean: 14 pass (\`logs/
  round-2-after.log\`); with the rows after the 9: 15 pass (\`logs/round-2-after-3.log\`, the tree of the commit that
  follows). The typechecks: exit 0. The suite and the sweep run once on the head that lands, in the chain.
- **Tokens (bytes / 4):** prompt 8528, spec 2729, verdict 1044, coach 0.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** once under the lock (the chain e1, on `4d824690`, started 22:44:36, 21m30s): 9651 pass, 10 skip,
  17 fail, across 491 files (9679 rows). Compared by name with the baseline of `88d4d03b` (the nearest ancestor of main
  that had one when the chain started): 14 AS ON MAIN, 3 NEW, 5 GONE (`landing/e1-compare-88d4d03b.log`); and with the
  baseline of `f5c1a5f5`, the true merge base, made by another tab while this chain waited (01:07, with a clone of that
  sha): 14 AS ON MAIN, the same 3 NEW, 1 GONE (`landing/e1-compare-f5c1a5f5.log`). The three NEW are rows of the
  inventories of the callables (`command-docstrings-429` S-3 and S-4; `tlisp-repl-393`, the names of the REPL): OF THE
  PIECE — the primitive is a callable of the editor (the 1685), and those two files were not among the neighbours run
  before the chain. Fixed in `50be774a`; the two files green alone after it (22 and 25 pass; `logs/after-chain-3.log`,
  `logs/after-walk-e2-inventories.log`). The suite did NOT run again after `4d824690`: the three commits after it
  change files of rows and of inventories alone, and no file of `src/` differs from the head the suite ran on.
- **Sweep:** once under the lock (e1): 62 passed, 2 failed — `eval-27` and `eval-47`, the two known — in 6m06s
  (`landing/e1-chain-sweep.log`). Not run again after `4d824690`, for the same reason.
- **Mutations:** three walks. e1 (`4d824690`): 30 of 32 killed; A11 and D2 SURVIVED — the row of the blank rows fed
  twenty, which leave the footer the last row of the view (measured: forty put fifteen blank rows under it;
  `logs/probe-blank-2.log`), and the row of the reference accepted `exited` from a sentence other than the list of the
  states. e2 (`50be774a`): 33 of 34 killed; D6 SURVIVED — the row read the word "trace" and not the sentence. e3
  (`54e48f9c`): its line is the last of this Evidence.
- **The file of the piece alone under the lock** (e1; `logs/e1-piece.log`, HEAD `4d824690`, the tree clean): 15 pass;
  one call of the primitive with two terminals 112.0 ms, one read of the table of processes.
- **The neighbours alone on `54e48f9c`** (`logs/after-walk-e2-inventories.log`): `command-docstrings-429` (22 pass),
  `tlisp-repl-393` (25), `chore44-baseline-inventory` (7), `editor-api-registry` (12), `tlisp-reference-473` (3),
  `tlisp-reference-469` (30): six files green. The same head: `agent-of-terminal-811` 15 pass
  (`logs/after-walk-e2.log`); `shell-resume-641`, `process-tree-498`, `shell-kill-498` and `architecture-boundaries`
  green on `ef8a86f7` (`logs/round-2-piece.log`), whose `src/` is that of the head that lands.
- **Typechecks:** src, test and whole: exit 0 in the chain e1; again on the head that lands.
- **Mutations, the end of their line:** e3 (`54e48f9c`): 33 of 34 killed; D3 SURVIVED — the sentence "or when the
  agent left its trace on the screen of the terminal" was read by no row. The row now reads every sentence the six
  mutants of the reference take out (`1c1d6f92`). e4 (`1c1d6f92`, the log `mutations-e4-docs`, 01:51 to 02:10): **34
  of 34 killed; the control green, each file of rows alone** (`landing/e4-docs-walk.log`). That walk was meant to hold
  the six mutants of the reference alone: the launcher passed their ids under a name the walker does not read (that of
  the piece before), so every mutant ran again — the fuller proof, on the head that lands.
- **A slip of the tab in the queue** (01:06): the launcher of the walk e3 was typed twice; the second take (pid 7923,
  its start time read first) was ended by SIGTERM and left the queue, running nothing. Its script wrote its end line
  into `e3-walk.log`; the result of the first is in `e3-walk.log.part` and `logs/mutations-e3/`.
- **The landing (2026-12-22):** two rebases, for main moved while the sweep waited in the queue.
  - The first, at 02:12, on main `b3caa41e` (one commit of docs after `f5c1a5f5`; none of the files of the piece): the
    head `adceb4e3`, then `e0a57715` (the spec with the decision on Q-5). The tree of the piece was byte for byte
    that of the walked head `1c1d6f92` (`git diff 1c1d6f92 HEAD -- src test docs/tmax .chore44-baseline` is
    empty). The three typechecks and the content check: exit 0. The eleven files that can see the piece, each alone:
    green (`logs/landing-alone.log`). The sweep once more under the lock (`l1`, in the queue from 02:13:09 to
    04:20 behind the chains of three other tabs): 62 passed, 2 failed — `eval-27` and `eval-47`, the two known — in
    6m16s (`landing/l1-sweep.log`).
  - The second, at 04:27, on main `4c37075d` (twenty-five commits: #826 landed). A conflict in the two inventories
    of the callables, where #826 added its names: settled with the files of main and the name of this piece beside
    theirs (the callables are the 1693; the subject of that commit still says 1685: it was written before). The
    reference merged clean and its merged `.info` equals the build of the merged source (no difference after
    `makeinfo`). The head `8dd5d5f2`. The three typechecks and the content check: exit 0. The lighter set again:
    twelve files alone — the eleven and the file of #826 — green (`logs/landing-alone-2.log` and
    `landing-alone-3.log`): the reader of the reference `tlisp-reference-469` was ended by its limit of ten minutes
    in the first run, under the load of a suite of another tab (47 to 59; the lock was held by a baseline), and
    passed alone in 14m12s under a limit of twenty-five minutes (30 pass). The suite and the sweep did NOT run again
    after this rebase: the delta of #826 is a module of T-Lisp with its tests, the reference and the two inventories,
    and touches no file of the primitive; what ran is written above.
- **The decision of the user on Q-5** (2026-12-22, about 02:27): "Only when seen running (Recommended)" — as built.
  **Q-6 is open**: the user did not choose; piece 2 of #811 waits for their answer.
