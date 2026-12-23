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
| | | | | No round has run. | |

## Measured before round 1

Every measure ran in a private editor built from the CODE OF THE WORKTREE (`bun src/server/server.ts`
on main `c759c02d`): a private socket, a private temp folder and a private HOME, made by the kit
(`GRADE/851/measures/kit.ts`); the daemon was stopped by `src/main.ts --stop`, and what survived was
ended by its own pid after its start time was read again. The binary of the user was never run. The
FILE OF THE USER (`~/Documents/md-journal/tmax-task.md`) was read and copied under the private
folder of each measure, never written. The papers of the measures are `GRADE/851/measures/m1-…md`
to `m5-…md`, with the scripts that made them. The lock of the machine was held by the chain of
#811 from 08:05 (two waiting); none of these measures is a heavy run and none took the lock.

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
- **M-6 — the census on main `c759c02d`, by command.** The module of the agenda: 46 `defun`, 7
  `defvar`, 4 `(interactive)`, 3 `keymap-set-key`, 0 `key-bind`, 620 lines. The file of rows
  `test/unit/markdown-agenda-826.test.ts`: 56 tests in 5 `describe`, 1020 lines; the measure e2e
  `tmax-use/tests/agenda-826.tmax-use.ts`: one. The manual names the agenda at line 78 of
  `docs/tmax/tmax.texinfo` and from line 5108 (the chapter) to 5197. 19 files name the agenda on main
  (`git grep -l -i -e 'markdown-agenda' -e 'agenda-' -e '\*Agenda\*' -e '"agenda"' c759c02d`); the
  search of C-1 (`src test tmax-use docs/tmax .chore44-baseline`) answers 10 of them. The aggregator
  `markdown.tlisp` loads `editor/commands/markdown/agenda` by the name of the module, which that
  search does not match. The module of the colours (`markdown/tags.tlisp`) reads `agenda-spans-of`
  three times, by the name of its module.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.
