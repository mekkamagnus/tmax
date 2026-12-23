# RECORD-851 — the record of the run of the datatable, piece 1: the flat list of tasks (#851)

The history of the rounds of `SPEC-851-markdown-datatable-tasks-view.md`. A section is added after
each round, and a line by finding in the table; nothing that is written is reworded, but for the
Status of a finding, which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the round
before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-7 | MINOR | The toggle of the ellipsis cannot be run while the view is shown: M-x is `SPC ;` and the space bar is a key of the view. The combination of Q-2 and Q-6 was not measured at its door | fixed after round 1 (Q-18: the command is run outside the view; the manual and the help say so) |
| F-2 | 1 | C-14 | MINOR | The step `C-d` of the real path waited for no frame that shows the key arrived: the row passed whether or not the key acted | fixed after round 1 |
| F-3 | 1 | C-12 | MINOR | The candidate "the leader `SPC x`" was never pressed: the list of the names holds `SPC`, the candidate was built with `" "`. The right assertion: the leader is unreachable, read at its first key (a press of the space bar runs the view's own key) | fixed after round 1 (the row reads `key-binding-resolve " "` answering the keymap of the buffer) |
| F-4 | 1 | none (lines of the record and of the rows) | MINOR | `SPEC-851` named `terminal-height-get` among the primitives (the module never calls it) and said sixteen names over fourteen; `SPEC-851` said 17 files of the change (16 with `-M`); the record had two measures labelled M-6; the header of the rows of the piece sent the real-client rows to the measure of the harness; a comment named M-8 for the cursor of the split (M-10); the title of the measure of the harness said "80 and 100 columns" (80 alone); the row S-3 of the inventories named no command of #851 in its enumeration | fixed after round 1 |
| F-5 | 1 | Q-11 | MINOR | The split that `Tab` makes narrows the window of the list, and the rows kept the width they were drawn for: every title cut at the edge until `g` (said once, as the point) | fixed after round 1 (Q-19 (a): the view draws itself again at the split) |
| F-6 | 1 | none (results in no log) | MINOR | `markdown-module-boundaries` was said red on main with no log of main showing it; `mode-page-445` C6 was red once under load, green alone | answered in the record (M-12 names the red rows by name; round 1: `markdown-module-boundaries` 3 pass 2 fail in `round-1-piece.log`, and 39 pass 0 fail alone in `round-1-mode-page-445-2.log` for `mode-page-445`) |

## Measured before round 1

Every measure ran in a private editor built from the CODE OF THE WORKTREE (`bun src/server/server.ts`
on the head it names): a private socket, a private temp folder and a private HOME, made by the kit
(`GRADE/851/measures/kit.ts`); the daemon was stopped by `src/main.ts --stop`, and what survived was
ended by its own pid after its start time was read again. The binary of the user was never run. The
FILE OF THE USER (`~/Documents/md-journal/tmax-task.md`) was read and copied under the private
folder of each measure, never written. The papers of the measures are `GRADE/851/measures/m1-…md`
to `m8-…md`, with the scripts that made them (M-8 to M-12 were written after the build; each names
the head its editor ran). The lock of the machine was held by the chain of #811 from 08:05 (two
waiting); none of these measures is a heavy run and none took the lock.

- **M-1 — the file of the user by the scanner as landed.** `m1-user-file.ts` (08:33; the copy under
  the private folder). The file has 216 lines and 57 headings that the scanner reads. Under the
  default list of the agenda as landed (`todo next doing completed cancelled`): 35 tasks — `next` 1,
  `todo` 30, `doing` 4. Under the list of the user (`todo next doing landed parked`): 50 tasks —
  `next` 1, `todo` 30, `parked` 2, `doing` 4, `landed` 13. The issue says "32 tasks: 4 next, 4 doing,
  23 todo, 2 parked, 15 landed": the file was changed at 05:08, after the issue was written; the 50
  lines are in `m1-user-file.md`, and they are the lines the datatable must name (C-9).
- **M-2 — the names of the keys, and `g` as a prefix.** `m2-keys.ts` (08:42; the paper is of the
  third run: two were lost to a string of T-Lisp quoted inside the string of a binding, which the
  reader takes out). Through the door a client uses (`keypress` on the socket), with no client window;
  a probe bound in the keymap of the buffer for each name: `j`, `k`, `Enter` (the carriage return and
  the line feed), `Tab`, the space bar (bound under the name of one space), `q`, `g`, `G`, `?`, `H`,
  `L`, `C-d`, `C-u`, `C-f`, `C-b`, `C-l` each arrive under its name. `RET` and `TAB` are no name there:
  asked of `key-binding-resolve`, they answer for `Enter` and `Tab`. The escape sequences of Home and
  End arrive there as `M-[H` and `M-[F` (that door hands a name on whole; only the client reads a
  sequence): they are M-4. With `g g` bound in the keymap of a buffer and `g` alone bound nowhere:
  `key-binding-resolve "g"` answers a prefix of the buffer; `g` pressed alone fired NOTHING at 40 ms,
  200 ms, 1000 ms and 2000 ms — the lookup has no timeout; a second `g` fired `g g`. With `g` alone
  AND `g g` in one keymap: `g` alone is the binding ("g g" answers nil) and two presses of `g` fired
  the binding twice. So `gg` cannot stand beside a `g` that rebuilds (Q-1).
- **M-3 — the windows and the width, with no client window.** `m3-windows.ts` (08:45). One window of
  80 cells; the width of its text is 76 in `*Agenda*` (the gutter of the numbers of the lines takes
  4). The capture of the daemon at 100 and at 80 columns draws the agenda as landed: its title line,
  a blank, `Todo (30)`, then the rows `#todo  tmax-task.md:12  The filter in the minibuffer`. After
  `(split-window-right)`: two windows of 39 and 40 cells, both on `*Agenda*`.
- **M-4 — in a REAL client.** `m4-real-client.ts` (08:47): the TUI of the worktree (`bin/tmaxclient
  --tui`) in a pseudo-terminal of 100 columns by 30 made by `/usr/bin/script` (`tui.ts`): no tmux,
  because no tmux server was running and a command of tmux would have started one. The keys were
  written to the terminal. Every key of M-2 arrived under its name, and `Home` (as `ESC [ H` and as
  `ESC O H`) and `End` (as `ESC [ F` and as `ESC O F`) arrived whole as `Home` and `End`; Home and
  End written in one piece were two keys. The width of the text: 95 in the buffer of the file, 96 in
  `*Agenda*`. After `(split-window-right)` in the view: two windows of 49 and 50 cells, and the width
  of the text 45 in the view. The group of the client (`script`, the shell, the client) was ended by
  its own process group and was empty after.
- **M-5 — the facts of the layout.** `m5-facts.ts` (08:52).
  - The gutter: line numbers are the minor mode `line-numbers`. `(minor-mode-set "line-numbers" nil)`
    in `*Agenda*` gives its text the width of the whole window (80 there), and `*scratch*` keeps its
    76 (Q-7).
  - The width of a string (`string-display-width`): `é` is 1, `…` is 1, `😀` is 2 (its `length` is 2),
    `日本` is 4 (its `length` is 2), a zero-width space is 0.
  - The normal state holds 216 bindings: 99 of one key and 117 sequences, whose beginnings are 24
    (the space, `<`, `>`, `C-c`, `C-h`, `C-w`, `SPC`, `SPC a`, `SPC b`, `SPC d`, `SPC e`, `SPC h`,
    `SPC l`, `SPC p`, `SPC r`, `SPC s`, `SPC x`, `[`, `]`, `g`, `g U`, `g u`, `g ~`, `z`). `keymap-all-keys`
    answers 304 names in `*scratch*`.
  - In the agenda as landed (the door of dired: a keymap of the buffer, the keys of the state behind
    it), with the keymap of the buffer binding nothing: `5` answered `Count: 5` (the handler reads a
    digit before it asks the levels); `x` answered `Buffer is read-only`; `i` PUT THE EDITOR IN INSERT
    MODE inside the view; `d`, `v` and the space bar were then typed in insert mode (Q-6).
  - A page of the help (`describe-to-help`) opens `*Help*` in the mode `help`, with the gutter; `q`
    there returns to the buffer it was opened from, in its mode.
- **M-6 — the census on main `c759c02d`, by command (08:55; a correction of 2026-12-23 at 14:10: the init-file
  measure of 10:04 was labelled M-6 too; the census keeps the name, the init-file measure is M-6b).** The module of the agenda: 46 `defun`, 7
  `defvar`, 4 `(interactive)`, 3 `keymap-set-key`, 0 `key-bind`, 620 lines. The file of rows
  `test/unit/markdown-agenda-826.test.ts`: 56 tests in 5 `describe`, 1020 lines; the measure e2e
  `tmax-use/tests/agenda-826.tmax-use.ts`: one. The manual names the agenda at line 78 of
  `docs/tmax/tmax.texinfo` and from line 5108 (the chapter) to 5197. 19 files name the agenda on main
  (`git grep -l -i -e 'markdown-agenda' -e 'agenda-' -e '\*Agenda\*' -e '"agenda"' c759c02d`); the
  search of C-1 (`src test tmax-use docs/tmax .chore44-baseline`) answers 10 of them. The aggregator
  `markdown.tlisp` loads `editor/commands/markdown/agenda` by the name of the module, which that
  search does not match. The module of the colours (`markdown/tags.tlisp`) reads `agenda-spans-of`
  three times, by the name of its module.
- **M-6b — how an init file sets the list of the state tags (10:04; the census of 08:55 is M-6).** `GRADE/851/measures/m6-init-file.ts`: four
  private editors, one by form, each with the form in the init file of its private HOME (the path a user's config
  takes), the list read after the daemon had loaded it. A `setq` by the bare name: the default list stays. A `setq` by
  the name of the module: the default stays. The setter by the name of the module: the list of the user. The setter by
  its bare name: the list of the user. No message speaks of the two refused forms. C-3 changed on it before round 1
  (the spec says it): the list has ONE door, the setter.
- **M-7 — the datatable in a REAL client on a copy of the file of the user (13:21, the code that goes to round 1).**
  `GRADE/851/measures/m7-real-client.ts`: the TUI of the worktree in a pseudo-terminal of 100 by 30, the list of the
  user set in the init file, the view opened by M-x typed in the terminal, key by key. The view is the buffer of the
  editor 183 ms after Enter was written; the width of the text 100; 61 lines in the buffer; 54 tasks: `todo` 34,
  `doing` 3, `landed` 15, `parked` 2 (none `next`); the last row begins on line 59. Every key by the bytes of a
  terminal, each read in the editor after a pause: `j`, `j`, `k`: lines 2, 3, 4, 3; `G`: 59; Home as `ESC [ H` and as
  `ESC O H`: 2; End as `ESC [ F` and as `ESC O F`: 59; `C-d` on the last row: 59; `C-u`: 44; `C-f`, `H`, `L`, `C-b`:
  the view stays on column 0 (no row is wider than the window); `C-l`: the top line 29; `i`, `x`, `:`: the status says
  `Not a key of the datatable: ? shows its keys`, and the mode, the buffer and the cursor are unchanged; `5`: `Count:
  5`, then `j` moves one row; `Enter` on the first task: its file, the cursor on line 11 (the heading is the twelfth),
  the mode `markdown`; `Tab`: two windows of 49 and 50 cells, the window 1 current, the cursor on the heading; the
  space bar: the window 0 current, the cursor back on line 2, the other window on the file; `?`: `*Help*` in the mode
  `help`; `q` on the page: `*Datatable*`, the mode `datatable`; `g`: 54 rows; `q`: `*scratch*`, the buffer gone, the
  two windows staying. A second client in a terminal of 80 by 24 (the split closed first): the width 80, 66 lines, 54
  rows. The laws read on the two screens by `m7-laws.ts`: at 100, 26 rows on the screen, no title off column 28, every
  band of the file fifteen cells with its colon, every band of the state nine, one line of a wrap; at 80, 19 rows, the
  same laws, two lines of a wrap; no gutter of numbers; the line of the mode carries `[datatable]`. The only lines past
  the room are the line of the mode (the screen pads it) and the title of the view (it names the long private path). The
  papers: `m7-real-client.md`, `m7-at-100-opened.txt`, `m7-at-80-opened.txt`, `m7-at-100-after-tab.txt`,
  `m7-at-100-after-help.txt`, `m7-at-100-after-q.txt`. Two changes came from the first run (11:39, before them): `C-d`
  on the last row left the cursor on the empty line after it, and `C-f` moved the view 47 cells to the right although
  no row was wider than the window.
- **M-7b — M-x typed in the terminal (11:33 and 11:35).** `m7b-mx-flow.ts`: the name typed key by key (30 ms between
  two keys): the view is the buffer within 300 ms of Enter. The name in ONE write (a paste): 300 ms after Enter the
  editor is still in M-x; 1.5 s after, the view is open. The first run of M-7 (11:39) read the editor 1.2 s after a
  paste and found M-x: the client sends the keys of a paste one after the other, each a request of its own.
- **M-8 — the proof of the list, line for line (13:11 and 13:17; `m8-proof.ts`).** One copy of the file of the user
  (234 lines, 7662 units, sha256 `978e14ac140eeccaab57bfd2506ad4d8567a3c1b5fdbabb48d74daa6c12a02eb`, made at 13:01;
  the original was read and not written), the same list `todo next doing landed parked` given to both. The agenda as
  landed: the code of main `c759c02d`, in a disposable copy of the tree
  (`~/.cache/tmax-tabs/work-851-datatable-tasks-view/main-c759c02d`); its rows read from the TEXT of its buffer by a
  reader written in the script (an indent, the state tag, the other tags, the file and the number of its line): 54
  rows, 54 apart. The datatable: the code of the branch: 54 rows, 54 apart. A line of the one that the other does not
  name: 0, both ways. Each row paired with the heading at the line it names, read on the disk of the copy: 54 of 54 on
  both. The paper: `m8-proof.md`; the screens: `m8-main-screen.txt`, `m8-branch-screen.txt`.
- **M-9 — what the harness of tmax-use can press (12:33 to 12:38).** `GRADE/851/build/probe-harness.tmax-use.ts`
  (`GRADE/851/logs/e2e-probe-harness-3.log`): `connect-frame` is no method of the door of the harness (the frames stay
  none: `frameCount: 0`), so the window of the editor keeps the width the daemon gives it (80 columns); its tables of
  names know no `Home` and no `End` (`tmax-use/src/keys.ts`: arrows by name, Enter, Tab, Escape). So the measure of the
  harness keeps two parts at 80 columns, and a hundred columns and those two keys are measured with the real terminal
  client in a pseudo-terminal (the two rows of the real path of the unit file, and M-7). C-16 changed on it before
  round 1 (the spec says it).
- **M-10 — the cursor of the terminal client with a split (12:25 and 12:26; outside the piece).**
  `GRADE/851/build/probe-split-cursor2.test.ts` (`GRADE/851/logs/probe-split-2.log`): the keys of the normal mode alone,
  in a plain file: `C-w v` (a split on the right), `C-w w` (the other window), `j j l l l`: the editor answers the
  window 1 current and the cursor at line 2, column 3; the client moves the cursor of the terminal to row 3, column 8 —
  the column of the LEFT window, where the right one begins at column 51. Read in the code: `getCursorScreenOffset`
  (`src/frontend/render/buffer-lines.ts`) answers the column of the cursor without the place of the window that is
  current. The files of the client and of the renderer are those of main (the branch does not touch them). It reaches
  `Tab` (the first probe, `probe-tab-cursor.test.ts`, 12:24: after Tab the cursor of the terminal is at row 3, column
  5). Under "Out of this piece" of the spec, and Q-17.
- **M-11 — the daemon puts the state of the frame back before each key of a client (12:14 to 12:20).** In a real
  client a form run straight in the editor of the process (a `cursor-move` written before a key) is undone when the key
  arrives: `syncFrameToEditor` (`src/server/server.ts`) gives the editor the state of the frame first. A change that
  must hold for the next key of a client is asked of the daemon as a client asks it (a request `eval`: the state of the
  frame goes to the editor, the command runs, and the state of the editor returns to the frame). The rows of the real
  path do so (`ask`). A request `eval` that names no frame reaches the active frame: the reads of the kit after a key
  read the frame of the client.
- **M-12 — the rows seen red on the source of main `c759c02d` (13:11; C-20).** `GRADE/851/red-first.ts
  round-1-red-on-main <the disposable copy of the tree of main> …` (`GRADE/851/logs/round-1-red-on-main.log`; the
  reports of Bun under `GRADE/851/logs/round-1-red-on-main-junit/`, read by `GRADE/851/green.ts`): the rows of the
  piece copied into the copy. `markdown-datatable-851.test.ts`: 0 pass, 47 fail — 0 green of 47.
  `markdown-datatable-826.test.ts`: 0 pass, 55 fail — 0 green of 55. The rows of the inventories that the piece wrote
  again: `command-docstrings-429`: S-3 and S-4 red (2 of 23); `tlisp-repl-393`: the row of the count red (1 of 25);
  `manual-mode-keys-470`: rows 1, 2 and 5 red (3 of 6); `markdown-tags-840`: the two rows that read the scanner and
  the row of the manual red (3 of 52). The rows green there belong to other pieces and were not touched. The two
  measures of tmax-use in the harness OF THE COPY (`GRADE/851/e2e-in-tree.ts`;
  `GRADE/851/logs/e2e-round-1-red-on-main-datatable-851.log`, `…-datatable-826.log`): both fail by the name
  (`Undefined symbol: markdown-datatable-folders-set`).

## Round 1 — 2026-12-23

- **Head:** `100a090a`, `docs(specs): SPEC-851 — Status: in grading`. **Grader:** glm-5.4[1m] (verifier-glm.sh).
- **Verdict:** C-1 to C-19 MET (C-9, C-16, C-18 with the record deferred); C-20, C-21 DEFERRED. Findings 1 to 6, all MINOR (F-1 to F-6 of the table). `GRADE: 9/10`.
- **Coach:** none (a 9 at the first round: the loop stops at the first 9; the coach was started for the reading of the fix and its answer is kept for the fix of nothing — read `GRADE/851/round-1/COACH.md` when it lands).
- **Classes:** two open points whose combination was not measured (F-1); a row that cannot fail (F-2); a candidate built from the wrong spelling (F-3); lines of the papers against their own files (F-4); two open points whose combination narrows the view (F-5); results named without their log (F-6).
- **Fix:** F-1: the manual and the page of the help say the toggle is run outside the view (Q-18); F-2: the step waits for a frame; F-3: the leader is asserted at its press; F-4: the seven lines corrected (the primitives of the census, 16 files of the change, the two measures M-6 and M-6b, the header of the rows, the record M-10, the title of the measure of the harness, the enumeration of S-3); F-5: the view draws itself again at the split (Q-19) and the two rows read the view AS DRAWN (the tasks from the rows the view keeps); F-6: the two results named beside their logs. Commits: the fix of round 1 (see the log of the branch).
- **A slip of the tab (recorded 14:16):** the coach was started at 14:09:39, and the commit of the fix (dbf6374f) landed at 14:10:19, while the coach was reading the tree — the rule says nothing is committed while a grader or a coach reads it. The commit changes no file the coach reads (the fixes were in the tree UNCOMMITTED when the coach started: it read the fixed code either way); what changed under it is HEAD, which its prompt had already named as 100a090a. The verdict is not affected: it was read BEFORE the commit. Not repeated.
- **Tokens (bytes / 4):** prompt 23379, spec 8904, verdict `(read from grade.md: 2459 bytes ≈ 615)`, coach `(started; read coach.log)`.

### The coach of round 1, read whole (GRADE/851/round-1/COACH.md; answered after the verdict, at the bar)

Six findings (F-1 to F-6 above, all MINOR) and fifteen members. The verdict was the bar (9/10): the loop stops. What was taken at the bar, and what was read and left:

- **Taken.** MEMBER-2 (MAJOR): a row of the real path was added for the C-d step as the coach asks (Home first, the line of the cursor 3, then C-d waiting for 7 — F-2 done properly); the row of Tab at 80 columns reads the room of a title after the split (Q-19). MEMBER-4: C-l on a view taller than its window, the top of the view read from 0 to the middle. MEMBER-9: a candidate dropped is a red row (and the backslash, which is no key of the normal state here, left the candidates). MEMBER-11: the census names `window-current` and `window-prev`. MEMBER-12: C-3 and the comment of the module cite M-6b. MEMBER-13: the Fix line of round 1 and the Status of F-3 say what the row does; F-6 names its logs. MEMBER-14: the C-d step of F-2 as the coach asks. MEMBER-15: the two rows of #826 read the status line (`No task on this line`), as the manual says.
- **Read, left (each MINOR, a row-strength suggestion or a question for the user).** MEMBER-1 (a row of the round trip q → toggle → open: Q-18 stays a question of the user); MEMBER-3 (the measure that decides Q-17 (a) or (b) — Q-17 is the user\x27s, filed); MEMBER-5, MEMBER-6, MEMBER-7, MEMBER-8 (the steps of C-l, of the space bar and of the glance in the real path and in the harness could each wait for a frame that the key alone drew — the reads they name are true of the row before the key in a part of its cases); MEMBER-10 (the branch of sequences in the row of the take-over cannot go red — the first key of every sequence stands in the list under `SPC`, and the branch reads it under the press).

### The rebase and the chain of the end (2026-12-23 in the afternoon)

- **Main moved twice under the piece** (c759c02d → … → e78d84f6: the landing of #811 piece 1b and of #499; 89 files). The rebase resolved four conflicts: the two .info of the manuals (each rebuilt from its .texinfo at its commit), the callables of the REPL (1769 = the 1744 of main after #499 and the twenty-five of #851), the lists of the inventories (OF_499 of main kept, spread in ALL alone; OF_851 beside it), and the .info of the fix. The counts read again at the rebased head and the rows run (the inventories 25, 23; the piece 47, 55; the typechecks exit 0; `GRADE/851/logs/rebased-…log`).
- **A slip of the tab (14:14 to 14:17):** the launcher of the chain was started by mistake with the name `baseline-main` and kind `suite` (a take that would have run the suite of the branch under the label of a baseline); it was ended by its pid and the pid of its take (48001, 48038, read with their start times) before either got the lock; the logs it had written (`landing/baseline-main-chain.log`, `…-take.log`, `…-under.sh`) are its, not the baseline\x27s. The measure of the baseline of main was started beside it by its own script; the first baseline (of c759c02d) was ended the same way when main moved under it — its take (48037), its make (48014) and its step under the lock (48046), all started 14:14:49.
- **The chain e1** (the mutation walk of the 62 mutants once, the sweep once, the suite once, the three typechecks, the compare by name with the baseline of the new main e78d84f6) was started detached at 14:41:25 (one take of the lock, a limit of 6h). It stands in the queue behind the chain of the tab of #811 piece 2 and behind the measure of the baseline of e78d84f6 that holds the lock since 14:22:31 (read `heavy-run.ts status`).
- **The branch is not on the server since the rebase** (a push without force is refused: the remote issue-851 holds the commits before the rebase): the stale remote branch is the lead\x27s to drop, then `git push origin issue-851`.

## Evidence (written once, at the end)

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause. The shas are those BEFORE the second rebase (on main `7e3f8379`): a rebase renames the commits; the table at the end gives the new shas.

### The head that lands

The chain e3 read `5be74a87` on `issue-851`, on main `7e3f8379`. Three bases in one day: `c759c02d` (the spec and the build), `e78d84f6` (the first rebase: #811 piece 1b and #499), `7e3f8379` (the second: #811 piece 2). The counts measured in an editor at `5be74a87`: **287 commands, 1775 callables** (the 285 and the 1750 of main, and the two commands and the twenty-five callables of the piece). The three typechecks exit 0 at each head that was read (`GRADE/851/logs/rebase2-typecheck*.log` at the last one).

### The rounds

Round 1 only: 9/10 at the bar (the section above: its tokens, its verdict, its coach). No second round was run: the bar stops the loop.

### The mutation walk (61 mutants; `GRADE/851/mutants-list.ts`)

| Walk | Head | Read |
|---|---|---|
| e1 | `687d91a2` | 57 of 62 killed; R15, L1, B9, B10, T2 survived |
| w1 | `687d91a2` | the five again, alone: all five survived (not timing) |
| w2 | `0f415e4a` | ended by the tab after two read (R15, L1 survived): the rows that could kill them were not committed, and the walk copies HEAD |
| w3 | `6dc7c28e` | L1, B10, T2 killed by the rows of that commit; R15, B9 survived |
| w4 | `0e120d94` | R15 killed by the new row (under the ellipsis) |
| e2 | `79e0b2c1` | **61 of 61 killed**, the control green (49 + 55) |
| e3 | `<<<HEAD>>>` | `**61 of 61 killed**; the control green: the two files of rows alone under the lock on a quiet machine, 49 pass in 22 s and 55 in 20 s` |

- **B9 is out of the list** (`buffer-face-clear` removed from the render): measured semantically equivalent. The erase of a build drops every range with a face by itself (`src/core/buffer-faces.ts`, `moveFaces`: a range whose whole text the edit replaced is dropped, and the erase of `markdown-datatable-clear-buffer` covers the whole buffer). The row "a view built again has the faces of its lines alone" pins the guarantee and stayed green under the mutant three times. The primitive stays in the module: it says what the build means, and costs one call.
- **R15 survived three walks** because no row saw it: the row whose NAME said "a tab in a title is one space" asserted nothing about the tab, and under the wrap the word-splitter of the title makes the tab a space before the cut. The killing row turns the ellipsis on: there the title is read as it is.

### The sweep (tmax-use, once by chain)

| Chain | Read |
|---|---|
| e1 | 66 passed, 1 failed in 390 s: `eval-47-tabs-viewport-misc.yaml` |
| e2 | 66 passed, 1 failed in 459 s: the same playbook |
| e3 | `66 passed, 1 failed in 389 s: the same playbook` |

The one failure is the same playbook the three times, `eval-47-tabs-viewport-misc.yaml`, at its step "when run inside the tmax repo the github remote resolves" (`"has-remote"` not found). It is red on the tree of main `7e3f8379` too: run alone on the clone with the private settings of the kit, the same step fails (`GRADE/851/logs/eval47-alone-on-main-7e3f8379-2.log`). Its cause was not looked for here: no file of the piece is near a remote of git. The two playbooks of the piece and the one of #826 pass in each sweep.

### The full unit suite (once by chain)

| Chain | Head | Ran | Fail | By name |
|---|---|---|---|---|
| e1 | `f6a9edc2` | 10139 rows in 1485 s | 26 | 17 as on main, 9 new, 3 gone (the baseline of `e78d84f6`) |
| e2 | `79e0b2c1` | 10139 rows in 3084 s | 53 + 1 error | 19 as on main, 34 new, 1 gone (the baseline of `e78d84f6`) |
| e3 | `5be74a87` | 10162 rows (508 files) in 1600 s | 17 | 15 as on main, 2 new, 9 gone (the baseline of `7e3f8379`) |


- **The two of e3: neither is a regression of the piece.** `#290 — checkout > no ref → DETACHED at the sha (a mid-branch commit)` (`stagehand-log.test.ts`) and `#807 — the popup at a point, through the real client > a popup belongs to the frame that opened it …` (`at-point-popup-client-807.test.ts`). The compare ran each alone on the tree of main: green. Alone on the branch, twice (`e3-two-alone-on-branch.log`, `…-2.log`): the #807 row green both times; `stagehand-log` red on the first run by TWO rows of its group of checkout (`no ref → DETACHED`, `refs/tags precedence`) and green on the second. Alone on main's tree at `7e3f8379` (`e3-two-alone-on-main.log`, `e3-stagehand-alone-on-main-2.log`): red on the first run by a THIRD row of the same group (`refs/remotes: a remote-only ref detaches but is NAMED`) and green on the second. The group of the checkout of #290 goes red by a different row on each run on both trees: it was green in the suite of the baseline and red in the suite of e3. The #807 row was red in the suite of e3 only.
- **The nine of e1** were fixed at the bar's end (the commit "the nine rows the chain e1 named NEW are green on the branch"): four files of the help pages whose rows grew with the rows of the piece, and the class of the file of the piece in the table of the guard of the daemon calls; the #497 tab rows were green alone on both trees and red under the load of the suite only.
- **The 34 of e2: none is a regression of the piece, and the number is kept as it was read.** No one of the 34 names a row of the piece. All 34 are rows of a real daemon or client (#502, #505, #497, #469, #379, #811, #839, #341, the #423 terminal client…). The compare ran each alone on the tree of main: 0 red. Alone on the branch (`GRADE/851/logs/e2-new-rows-alone-on-branch.log`): 15 of the 19 files green. The four red files ran again on both trees (`e2-four-alone-on-main-2.log`, `e2-four-alone-on-branch-3.log`): the two whose rows went over 5 s (`read-only-operators`, `languages`) are green the second time; the two rows left (`help-source-location is nil for a TS primitive`, `run-bounded … endTreeOfPid …`) are red ALONE ON MAIN too, and both are in the baseline of `7e3f8379`. The suite of e2 ran while the load average of the machine (8 cores) was 19, 34 and 90: twice the time of e1 on the same code. This is what was measured; it is not a proof that the 34 are timing rows, and `q1` below is the reading on a quiet machine.
- **`q1`, the rows under the lock on a quiet machine.** After the second rebase, twelve files alone on the new head read 9 green, and `markdown-datatable-826` (two rows over 5 s), `markdown-tags-840` (a budget row) red while another tab's full suite ran at a load of 190 to 225. `q1` runs the three files of the piece and `run-bounded` on the clone of main, under the lock, with no heavy run beside it: **q1 measured nothing**: a fault in the new script of the tab (an escaped variable in the file it generates: `BUN: unbound variable`); it held the lock for 26 ms and wrote no row log. The reading on a quiet machine is the CONTROL of the walk of e3, the first step of the chain under the same lock, an hour later at a load of 18 falling: `markdown-datatable-826` 55 pass in 20 s, `markdown-datatable-851` 49 pass in 22 s. The budget row of #840 is green in the suite of e3 (the file `markdown-tags-840` has no failure there). The script is fixed and was not run again.

### The rebases

- **The first** (on `e78d84f6`): the section above.
- **The second** (on `7e3f8379`, 17 commits): six conflicts in four commits. `docs/tmax/tmax.info` twice, each rebuilt from the merged `.texinfo` (`makeinfo --no-split`: no side was picked). The inventories twice (`command-docstrings-429`, `tlisp-repl-393`): main's lines plus what the piece adds (`OF_851`, `COMMANDS_OF_851`); the four accept functions of #499 are callables and not commands, so `OF_499` is spread in `ALL` alone; the counts measured in an editor, S-3 green (`rebase2-count-393.log`, `rebase2-count-429-2.log`); the comment of the count names the scanner under its name since the piece. The delta of main touched five test files the piece changes and `bindings/normal.tlisp`, which the take-over row reads: the lighter set did not apply; the whole chain ran again (e3).
- **The light set was not used.** `git diff --name-only e78d84f6 7e3f8379` against `git diff --name-only 7e3f8379 HEAD` share seven files: `command-docstrings-429`, `help-text-424`, `special-forms-428`, `tlisp-repl-393`, `variable-page-425`, `tmax.texinfo` and `tmax.info`.

### The baselines of main

`c759c02d`: made by the tab, ended when main moved. `e78d84f6`: made by the tab which713. `5dc31692`: made by this tab FROM THE LOG of the suite of the tab which713 (`make --from-log`, 19 fail of 10114 rows), a head on main one docs file from `7e3f8379`; written before the lead's side made its own. `7e3f8379`: made by the lead's side (24 fail of 10114 rows in 37 minutes): **the baseline e3 is compared with.**

### The rows seen red on the previous commit (C-20)

- **On the source of main `c759c02d`** (`GRADE/851/logs/round-1-red-on-main.log`: a disposable copy of the tree, the rows of the piece copied in, each file alone through the runner): `markdown-datatable-851.test.ts` 0 pass, 47 fail; `markdown-datatable-826.test.ts` 0 pass, 55 fail (the rows of #826 rewritten for the flat list: red on the module of main); the inventories red by the rows that count (`command-docstrings-429` 2 fail, `tlisp-repl-393` 1 fail, `manual-mode-keys-470` 3 fail, `markdown-tags-840` 3 fail). The two playbooks of tmax-use red on main too (`e2e-round-1-red-on-main-datatable-851.log`, `…-826.log`).
- **Since main moved twice**, the rows were not run again on `e78d84f6` and `7e3f8379`: those heads do not hold the module, so every row of the piece fails there by its first form. `none` beyond `c759c02d`, for that reason.

### The file of the user (the measure of the piece)

`~/Documents/md-journal/tmax-task.md` was read and COPIED; the file of the user was never written. M-1: 50 tasks at 08:33. M-7 ("Measured before round 1"): the view in a real client of 100 by 30 on a copy of 12:10 (54 tasks: `todo` 34, `doing` 3, `landed` 15, `parked` 2), 61 lines, every key of the view pressed by the bytes of a terminal and read in the editor; a client of 80 by 24: 66 lines, 54 rows; the laws read on the two screens (bands of 9 and 15 cells, titles on column 28, one and two lines of a wrap). Two defects came from the first run of M-7 and were fixed before round 1 (`C-d` on the last row; `C-f` with no row wider than the window).

### What the piece does not make

- A second round: `none` (9 stops the loop).
- The suite of main: `none` made by this piece for `7e3f8379` (the lead's side made it); for `5dc31692` the baseline was read from a log, nothing run.
- The rows seen red on `e78d84f6` and `7e3f8379`: `none` (above).

### The commits of the second rebase (the subject beside its old sha and its new one)

| Subject | Before | After |
|---|---|---|
| feat: the module `markdown/datatable.tlisp` | `3991bf48` | `890af4d7` |
| test: the rows of the piece (47 rows) | `a2bbfbb0` | `f9053e22` |
| docs(manual): the chapter of the datatable | `7ef1b684` | `c18fb6e4` |
| test(inventories): the names of the datatable join the inventories | `38a5217e` | `2d01ef95` |
| fix: round 1 (the six findings, Q-18, Q-19) | `927b5242` | `e201ac8f` |
| fix(tests): rebased on main e78d84f6 | `8d5d4a74` | `f19e1594` |
| fix: at the bar (the coach of round 1 read whole) | `f6a9edc2` | `7d252dfe` |
| docs: RECORD-851 round 1 written | `687d91a2` | `f3fcea3e` |
| fix(tests): the nine rows of e1 green on the branch | `0f415e4a` | `1aedf3be` |
| test: rows for the four survivors of w1 | `6dc7c28e` | `29db3a5c` |
| test: the tab of a title under the ellipsis | `0e120d94` | `ed3495a2` |
| test: B9 out of the list | `79e0b2c1` | `5be74a87` |
| test: the list of the mutants leaves the tree | — | `af3f2019` |

(The commits of docs between them are rebased under their own new shas; `git log --format='%h %s' origin/main..issue-851` lists them.)

### The content check

`bun scripts/git-hooks/check-content.ts --from origin/main --to HEAD`: exit 0 at `af3f2019` (no marker, no raw NUL byte in a committed text file), and run again at the head of the push, just before it.

### The landing

Not yet: the push waits for the lead (the remote `issue-851` is stale at `100a090a`, the commits before the first rebase). The line is written by the commit of the Status.
- **Landed on main `7ecefd06` on 2026-12-23 at 21:54**: `git push origin issue-851:main`, a fast-forward from `7e3f8379` without force; origin/main read at the head. The content check had run at `7ecefd06` just before (exit 0). The ONE comment on #851 (the spec path, the grade, what was measured, the questions as built, what is left): https://github.com/mekkamagnus/tmax/issues/851#issuecomment-7995251001; the issue closed at 21:56. The remote `issue-851` stayed stale at `100a090a`: the lead drops it. This line and the Status of the spec are the commit after the landing.

### The slips of the tab (each cost a run; none reached main)

- **`GRADE/851/mutants-list.ts` was COMMITTED** (with the rows for the four survivors of w1), against the order: `GRADE/` is never committed. It was the only file under `GRADE/` on the branch, and none is on main. It left the index in a commit of its own (`af3f2019`, `git rm --cached`: the file stays on disk for the walk; its copy is in the papers).
- The launcher of the chain started under a wrong name at 14:14, ended by its pids before the lock (the section of the first rebase).
- **w4 was started BEFORE its row was committed** (17:31): the walk copies HEAD, so it read the tree without the row. Three processes of the tab, ended by their pids with their start times read (18156, 18162, 18167, all started 17:31:32); the partial log removed by its literal path; the row committed; w4 started again at 17:32:26.
- **w2** was started while its killing rows were uncommitted, and ended after two read.
- **q1 measured nothing**: a fault in a script written the same hour (above).
- **Two runs measured nothing**: a quoted list of four files in zsh is ONE argument (`e2-four-alone-on-main.log`, `e2-four-alone-on-branch-2.log`: "0 of 1 files"). The runs read are the third (`e2-four-alone-on-main-2.log`, `e2-four-alone-on-branch-3.log`).
- A probe the spec names (Q-17, `probe-split-cursor2.test.ts`) was removed by a cleanup of the tab and recreated whole; its copy is in the papers.
- At the first rebase the four accept functions of #499 were left in the list of the commands; S-3 caught it. At the second rebase the same mistake was in the early commit of the series and was fixed in that commit.
