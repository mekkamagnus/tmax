# RECORD-811 — the record of the run of the list of the agents on `SPC x a` (#811, piece 2)

The history of the rounds of `SPEC-811-the-list-of-the-agents.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, for the Status of a finding, which each round
brings up to date. A correction is a new line that says what it corrects. This file is never read whole in a
round: a round reads the spec, the section of the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status names rounds,
never a sha: the commits of a fix are named, by sha and subject, in the section of their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| — | — | — | — | No round yet. | — |

## Measured before round 1

Every measure was made on main `a08440b0` (the branch `issue-811-c` at its start), by a probe of the kit
(`GRADE/811c/probe-census.test.ts`, `probe-prompt.test.ts`), through `one-here.ts` and `one.ts`; a number below is
read from the log named beside it. The clock is local.

- **M-1 — the census of the key, in the editor of the process** (2026-12-23 at 12:34; `logs/census-4.log`):
  `(key-binding-resolve "SPC x a")` → `nil`. The keys bound under `SPC x` (`(key-bindings)`): nine — `n`
  (next-buffer), `p` (previous-buffer), `z` (bury-buffer), `r` (rename-buffer-interactive), `f` (find-file),
  `s` (quick-save), `b` (switch-buffer), `u` (undo), `C-c` (editor-quit). The popup of which-key after `SPC`
  ("SPC — leader") holds 14 rows; after `SPC x` ("SPC x — leader") the nine keys above and no `a`.
- **M-2 — the same through the REAL client** (the same run; the daemon of the process on a private socket, the
  client in a pseudo-terminal of 120 × 30): after the space bar the popup is on the screen; after `x` it lists
  the nine commands; the rows whose key is `a`: none. The three keys with no binding, at three cuts — `SPC`, `x`,
  `a` (40 ms between two), `SPC x` then `a`, and `SPC x a` in one write — open no list, and the mode line then
  reads `--INSERT--` at `L1 C2`: the third key ran as `a` alone (append). The first draft of the probe wrote the
  four letters `SPC` to the client: they were typed as text (`logs/census-3.log`).
- **M-3 — the stack under a prompt** (2026-12-23 at 12:38; `logs/probe-prompt-4.log`): with the prompt of
  `SPC x b` open, `(buffer-switch-silent "*Messages*")` leaves the prompt open (the mode `mx`); the key `e` goes
  to the prompt (its input `e`); after `C-g` the buffer shown is `*Messages*`: the stack returns to no buffer, and
  the place of return of a list with a preview is the line, the column and the top alone
  (`src/tlisp/core/completion/minibuffer.tlisp:154`). After `shell-start` the view is `*terminal*`; a terminal
  of the primitive `shell` alone has no view (`(terminal-view-name id)` → `nil`).
- **M-4 — the cost of one call** (the same run; the lock of the machine held by "ADW: the unit suite of e78d84f6",
  the load about 29): `(agent-of-terminal)` 183 ms with no terminal, 197, 252 and 220 ms with one, two and three;
  `(terminal-facts)` 183, 163 and 355 ms. The read is `Bun.spawnSync` (`src/editor/api/agent-ops.ts:36`): the
  editor WAITS for it. Alone, the record of piece 1b holds 115.4 ms and 140 to 170 ms.
- **M-5 — the contract of piece 1b**: an agent is a hashmap with the keys `id`, `agent`, `status`, `label`,
  `folder`, `alive`, `title`; the facts hold `output-ago`, the engine drops it.
- **M-6 — the tables that name a preview** (`rg -n '"preview" "' src/tlisp`): two on main — the pick-list of #690
  (`buffers.tlisp:404`) and the `g O` of a Markdown buffer (`markdown/navigation.tlisp:264`), the same preview.
- **Correction of M-4** (2026-12-23, 13:20): its numbers are those of `logs/probe-prompt-3.log`, not of the run M-3
  names (`probe-prompt-4.log`). The second run gives `(agent-of-terminal)` 377, 481, 274 and 240 ms with zero, one,
  two and three terminals, and `(terminal-facts)` 384, 275 and 268 ms. So, in two runs under the suite of another
  tab: `(agent-of-terminal)` 183 to 481 ms, `(terminal-facts)` 163 to 384 ms. The spec (Q-2) said "240 to 481 ms":
  the range is wider.
- **M-7 — three keys in ONE write through the real client** (2026-12-23 at 13:03, on the branch with the binding;
  `logs/cuts-2.log`): ` x b` (a binding of main) and ` x a` written as three bytes in one write to the terminal of
  the client run as three keys of their own — no prompt after ` x b`, the mode line `--INSERT--` at `L1 C2` after
  ` x a` (the key `a` alone: append). The same two keys with a pause between two writes open their prompt. Before
  each key of a request the server puts the frame back (`src/server/rpc/handlers/editing.ts:364`): the prefix of
  the key before is lost when the next request is already there.
- **M-8 — a prompt opened over another** (`logs/over-5.log` on the branch; `logs/over-on-main-1.log` on a
  disposable copy of main `a08440b0`): a prompt opened over another one, by any path, leaves the editor in the mode
  `mx` with no prompt when it is closed by `C-g` or by `(minibuffer-cancel)`: its mode of return is the mode at its
  opening, which was `mx` (`"return-mode" (editor-mode)`, `minibuffer.tlisp`). The same on main and on the branch.
- **M-9 — a title set by a feed is an output** (`logs/step1b.log`, the row of the narrowing; `logs/sort-4.log`):
  `feed` on a terminal sets the time of its last output; two feeds in one millisecond leave two terminals with the
  same time, and the order of the list is then the order of the terminals.
- **M-10 — what raises the recency of a view** (2026-12-23 at 13:41, the branch; `logs/recency-1.log`):
  `buffer-switch-silent` to the view raises nothing (its recency stays 0); `terminal-view-sync` raises it to 10
  (`host.showBuffer` when the view is the buffer shown: `src/editor/api/terminal-view-ops.ts:131`);
  `major-mode-set`, the cursor and the top raise nothing. The buffer of the opening (`test`, 8) is then no more the
  most recent. So the first text of the piece ("the order of the buffers is not changed") did not hold: the helper of
  the shell has no argument `silent` any more, and C-5 says what the row reads.
- **M-11 — the references of a page** (`logs/nb-1.log`, 424 and 425; `logs/nb-2.log`): the page of `key-bind`
  gains `editor/agents/list` (the module binds a key), and gained `editor/commands/shell` while the module of the
  list required the module of the shell at its load. The references of a page are the LOADED modules whose source
  names the function (`help-symbol-references`, `src/editor/editor.ts:1876`); the editor loads the module of the
  shell on demand. It is required when the list asks it now, and the two readers cut `editor/agents/list` as they
  cut the four modules read apart.
- **M-12 — a preview that shows nothing** (2026-12-23 at 13:53, the branch; `logs/edges-1.log`): the probe asked the
  edges of the list. The first read: from the row WITH a view to the row without, the view STAYED behind the prompt —
  the stack read no answer of a preview. Fixed: a preview answers whether it showed the row, and the stack gives the
  place of the opening back on nil (the two lists of #690 answer that they showed the row).
- **M-13 — a view whose buffer is gone** (the same probe): a terminal keeps the name of a view whose buffer was
  killed (`terminal-view-name` answers the name; the buffer is not in `(buffer-list)`). `terminal-view-preview` and
  the annotator ask for the buffer now. The annotations of the rows were built at the opening: after a kill they are
  re-read when the input changes (a key of the prompt).

## The build (2026-12-23, 12:50 to 13:16)

- **Red first, on main `a08440b0`** (`logs/red-2.log`): 14 rows red by name. Twelve by `Module 'editor/agents/list'
  not found`. The row C-1 of the real client at the popup after `SPC x`: no row `a : agent-list`. The row of C-4,
  C-5 and C-6 through the real client: `timed out waiting for the list`. (`logs/red-1.log` is the first run: its two
  rows of the real client were red by the module too — the `require-module` stood at the top level of the file.)
- **In two steps, to see the red of the stack alone.** The module, the engine (`output-ago`) and the shell
  (`terminal-view-preview`) changed, the stack not yet (`logs/step1b.log`): the two rows of C-5 red by their own
  reason — after `C-g` the buffer shown stayed the view (`*terminal*<7>`) or `*Messages*`. With the stack changed:
  14 rows green (`logs/step4.log`, 24.3 s under the lock of another tab).
- **One fault of the piece, seen by a row.** The sort was asked on the ROWS, which hold no time: every comparison
  said no, and the list kept the order of the terminals (`logs/step1b.log`, the row of the narrowing: the order
  received was the order of the opening; `logs/sort-4.log`: every sort outside the module gave b, a, c; the table
  of the module answered a, b, c). The sort is asked on the agents now. The row of the order as first written saw
  nothing: its terminals wrote in the order in which they were opened, and the list was right by chance. It makes
  the terminal opened SECOND write last now, and reads the facts before the list.
- **Faults of the rows, each read in its log:** a folder the rows name was never made (`one`: `logs/step1.log`);
  an agent no manifest knew (`tm-agent` before the manifest of the test was set); a history `nil`, which
  `completing-read` refuses (the hash of the histories is read by name); the row of the narrowing guessed an order
  (M-9); the line of the command in the view is longer than the 120 cells of the screen and wraps on two rows
  (`logs/step3.log`); and two rows pressed `C-g` after a prompt opened over another (M-8): they read the buffer
  and stop there now.
- **The cost of an opening, with the table of processes given by the test** (so the read of `ps` is not in it):
  48 and 40 ms with two agents (`logs/step4.log`), under the lock of another tab. The eight keys typed in the
  prompt and 1.5 s open: one read of the table, the one of the opening.

## The neighbours (2026-12-23, 13:14 to 13:44)

- **The twenty files that read the whole tree** (`logs/nb-1.log`): seven red — 429, 393, 428, 447, 424, 425 and the
  file of piece 1b; `tlisp-reference-469` green in 232 s under the suite of another tab; 445, 448, 470, the
  info-nodes and the files of #681 and #690 green.
- **What each asked for:** the six names in 429 and 393 (the callables are the 1746) and the command among the
  commands; the five rows of the page of apropos for `terminal` in 428; two docstrings (447: R2 — an issue named in
  the docstring of the engine; R5 — the word "gives" in the docstring of the command); the cut of the page of
  `key-bind` (424, 425: M-11); and two rows of piece 1b that read what changed — the folder of the agents holds two
  files of code among its files of data, and `output-ago` is a clock, not compared between two calls.
- **After the fixes** (`logs/nb-3.log`): the piece (18 rows) and the seven green, each alone. **Forty other
  neighbours** (`logs/nb-4.log`, `logs/nb-5.log`: the pages of help, apropos and describe; the keys; the terminals;
  the completion; the workspace): green, each alone.
- **Two rows strengthened for the walk:** Enter on a word no row holds picks nothing (a match is required); the
  recency of every buffer but the view (`logs/step8.log` is the red that showed M-10; `logs/step9.log` green).
- **Faults of the tab while fixing, each by its own tool:** a list of the piece defined after the line that spreads
  it (429: 0 pass in `logs/nb-2.log`); a patch refused by its count (a text held twice, not three times; the
  parentheses of an argument counted wrong three times in a probe).

## Round 1 — 2026-12-23

- **Head:** `2bf45969` (the branch rebased on main `e78d84f6`; the piece in five commits, the manuals rebuilt from
  the merged sources in a sixth). **Grader:** glm-5.4[1m].
- **Verdict:** C-1 to C-9 MET; C-10 DEFERRED (the suite under the lock). `GRADE: 9/10` — THE BAR, at round 1. Six
  findings, all MINOR, all in the text or the record lines (`GRADE/811c/round-1/grade.md`).
- **Coach:** none (a 9: no round below the bar).
- **The findings and their fix (a commit at the bar, by class "the text says what the code does"):**
  1. The docstring and the reference entry of `agent-list-table` said "the empty list when the list is not open";
     the code keeps the rows of the last opening. Both say it now.
  2. The entry of `terminal-view-preview` gave its nil case twice; one stands; both `.info` rebuilt.
  3. The census said "the 1740 of main `a08440b0` and these six": the callables are the **1750** on main `e78d84f6`
     (the 1744 after the landing of #499, and these six; the 1746 of `a08440b0` and these six at the build). The
     census, the title of S-3 of 429 and the mutant I1 say so now.
  4. M-11 stood between M-13 and "The build"; it stands after M-10 now, and the Status says M-1 to M-13.
  5. Three rows were never seen red: the C-6 sub-case (a word no row holds) and the C-7 row pin what the code has
     done since the FIRST commit of the piece (a match required; one read) — they are rows of the walk, added at
     the bar, not fixes. The two C-4 rows of the preview-nil fix are SEEN red on the sources before their fix
     (`logs/round-1-red-preview-nil.log`: the sources of `2fd85288`, the rows of the head; 2 fail by their own
     reason, 1 pass — the row of the stack pins the contract, and its discriminating halves are those two).
  6. `logs/red-2.log` stands on the tree of the branch at `8030bbe5` (the spec commit) with the files of the piece
     UNCOMMITTED in it — the first line of the log names the head and the worktree; the record names both now.
- **After the fix** (`logs/round-1-after-fix.log`): the piece (21 rows), 429, 393, 428, 447 and the preview of #690
  green, each alone; the three typechecks exit 0; 43 mutants, every text found once in its file.
- **Tokens (bytes / 4):** prompt 40737 (10184), spec 3734 (934), summary 7202 (1801), measured 1732 (433),
  build 609 (152), verdict 32 lines of `grade.md`; coach 0.

## Evidence (written once, at the end)

The chain of the end ran UNDER THE LOCK as ONE take (rules/machine.md), on the head `5dc31692`, from 14:52 to
15:52 on 2026-12-23 — after the baseline of main `e78d84f6`, which held the lock first (its take 14:22 to 14:52).
Every log below is `GRADE/811c/landing/e1-*.log`, unless another folder is named.

- **Full unit suite:** 10,114 rows across 507 files, 19 fail (exit 1; 1583 s). Log: `e1-chain-suite.log`.
  Compared by name with the baseline of main `e78d84f6` (made 14:22–14:52; `e1-baseline.log`):
  **16 as on main, 3 new, 4 gone** (`e1-compare-e78d84f6.log`). The 3 new are red ONLY under the full suite —
  the compare ran each alone on the clone of main: 0 red; this session ran their two files alone on the head:
  `hscroll-497-client` 24 pass, `server-save-file` 3 pass (`logs/new-1.log`, 16:56). The 4 gone are failures of
  the baseline of main that pass now (two of #426 real path, one of #497, one of run-bounded): rows of timing on
  main's side, not of this piece. Nothing of the piece is named.
- **Sweep:** 65 passed, 1 failed — `eval-47-tabs-viewport-misc`, red on main too (at its step of the remote of
  git; named in the handoff of the tab). Log: `e1-chain-sweep.log`.
- **Mutations:** **43 of 43 killed**; the control green, each file of rows alone (`agent-list-811c`, the preview
  of #690, 429, 393). Log: `e1-chain-mutations.log`.
- **Typechecks:** `typecheck:src`, `typecheck:test`, `typecheck` — exit 0, all three
  (`e1-chain-typecheck-*.log`).
- **The cost under the lock** (C-7; the table of processes given by the test, so the read of `ps` is not in it):
  the opening of the list with two agents **69 ms**, and **49 ms** at its second opening; eight keys typed in the
  prompt and 1.5 s open: one read of the table, the one of the opening. Log: `logs/e1-measure.log` (the console
  of the take is `e1-chain-measure.log`).
- **Landing:** main `c11a2d12` (the push `e78d84f6..c11a2d12`, a fast-forward, without force, at 16:59), grade 9
  at round 1. The comment on the issue:
  https://github.com/mekkamagnus/tmax/issues/811#issuecomment-7986393469 (read whole before it went).

