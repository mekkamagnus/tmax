# RECORD-839 — the record of the run of a command of TypeScript declares `(interactive)` where it is written (#839, piece 1)

The history of the rounds of `SPEC-839-ts-commands-declared-once.md`. A section is added after each
round, and a line by finding in the table; nothing that is written is reworded, but for the Status
of a finding, which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the round
before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-1 | MINOR | The stdlib is registered through a third door that does not end in the two methods of the interpreter: `interpreterMock` (`src/tlisp/evaluator.ts:4576`), given to `registerStdlibFunctions`, defines into `builtinsEnv` by `createFunction` without `carryDeclaration`. None of the fifteen goes through it; the census of the spec says every door ends in the two methods, which is wrong for `stdlib` | fixed at the bar (round 1) |
| F-2 | 1 | C-2 | MINOR | The hand-over at the two doors of the editor that wrap (`defineRaw`, the keymap ops: `src/editor/editor.ts:754`, `:1061`) has no row: its code is a closure of the editor, and the one row of `carryDeclaration` reads the helper alone | fixed at the bar (round 1) |
| F-3 | 1 | C-2 | MINOR | C-2 says `TS_COMMAND_NAMES` is gone from `src/` and `test/`; the search answers three lines of `test/`: two comments that name the old list and the string of the row that pins its absence | fixed at the bar (round 1): C-2 says what the search answers (M-13) |
| F-4 | 1 | record | MINOR | The evidence of C-2 names `rg -n TS_COMMAND_NAMES src test` (the record); the record held no line with what that search answers | fixed at the bar (round 1): M-13 |
| F-5 | 1 | C-7 | MINOR | C-7 says the prompt never says `No match`; the row reads it on one frame (the first whose prompt row holds the whole name), not on the frames drawn while the name was typed | fixed at the bar (round 1): the row reads the prompt after EVERY key of the name |
| F-6 | 1 | none | MINOR | The comment on `interactive` (`src/tlisp/types.ts:140`) sends the reader to `src/editor/api/command.ts` (the file is `src/tlisp/command.ts`) and says the editor sets the flag (the interpreter does) | fixed at the bar (round 1) |
| F-7 | 1 | none | MINOR | `ELEVEN` (`test/unit/command-docstrings-429.test.ts:200`) holds twelve commands since the piece; its name and its comment keep `eleven` | fixed at the bar (round 1): the list is named `TS_COMMANDS` |

## Measured before round 1

Every line was measured on 2026-12-22, by the tab `work-839-lisp-environment` (LISPENV839), on main
`10db9d80` unless another tree is named. The logs are under `GRADE/839/logs/`; a test ran through
`GRADE/839/one.ts` (each file alone, through `scripts/run-bounded.ts`, with a private HOME, TMPDIR
and TMAX_SOCKET).

- **M-1 — the census of the callables (11:28, `census-1.txt`, the probe `GRADE/839/census/census-1.test.ts`).**
  A started editor holds 1,697 callables in the full table: 724 builtins of TypeScript and 973 defuns.
  281 are M-x commands; 14 of them are builtins (the fourteen of `TS_COMMAND_NAMES`) and 267 defuns.
  210 names are bound to a key by a bare `(name)`. 9 builtins are bound so and are not commands:
  `delete-other-windows` and 8 of the internal plumbing of #249 (`editor-enter-command-mode`,
  `editor-execute-command-line`, `editor-exit-command-mode`, `editor-handle-space`,
  `visual-enter-block-mode`, `visual-enter-char-mode`, `visual-enter-line-mode`, `visual-exit`).
  22 defuns are bound so and are not commands (the plumbing of #249). CORRECTED at 11:35: the first
  run of the probe printed `0` for the last two counts — its filter held four blanks and the lines
  hold five — while its own list under the counts named the nine and the twenty-two; the probe was
  corrected and run again. Nothing here is read from the first run.
- **M-2 — `delete-other-windows` on main is not a command.** It is bound to `C-w o` by its bare name
  (`src/tlisp/core/commands/windows.tlisp:87`) and the comment at line 56 of that file says that the
  primitive is the live implementation (#261). In the terminal client of the tests, after `C-w s`
  and `SPC ;`, typing the name draws `M-x delete-other-windows   No match` and Enter leaves the
  prompt open (`probe-real-6.log`, 11:46; `red-first-2.log`, 12:05).
- **M-3 — the doors through which a builtin is defined.** In `src/editor/editor.ts` of main there
  are seven: the loop of the API with the awaited half (769), `defineRaw` (779: 75 primitives), the
  keymap ops (1084), the window ops (2371), the describe ops (2411), the tab ops (2441) and
  `eval-init-file` (2445). Outside the editor: the server (2), `documented-builtin.ts`, and the
  modules of the interpreter (`stdlib` 57, `trt/bootstrap` 26, `io-ops` 7, `standalone` 6,
  `sys-ops` 4). All end in `defineBuiltin` or `defineAsyncBuiltin` of the interpreter
  (`GRADE/839/census/on-main-10db9d80.txt`, 12:07). CORRECTED after round 1 (F-1): on main the evaluator ALSO made 52 values of builtins beside any door — the 50 base builtins by `env.define` and the standard library through a mock; the row of the census of the spec says so since.
- **M-4 — the red of the rows on the tree of main (12:05, `red-first-2.log`).** The file of the rows
  as it stands (`test/unit/ts-commands-839.test.ts`, 13 rows) ran in the clone of main
  `/tmp/l839m/m`: 1 pass, 12 fail. The row that passes is the one that pins what a defun already
  did (`C-3 a defun is a command by its (interactive) …`); the twelve are red by what the table
  holds (five names missing among the commands of TypeScript), by the flag that no builtin carries,
  by `No match` on the prompt of the real client, and by the module of the piece that main does not
  have. An earlier state of the rows ran on the head of the branch before any code (`red-first-1.log`,
  11:41: 1 pass, 9 fail).
- **M-5 — the first design, refused by the rows (11:50, `rows-1.log`).** The first code taught ONE
  door: the loop of the API in the editor read the mark and set the flag. The rows answered 5 pass,
  5 fail: `delete-other-windows`, `split-window-below`, `split-window-right`, `tab-next` and
  `tab-prev` were still not commands — they are declared in the maps the editor builds itself
  (`window-ops.ts`, `tab-ops.ts`), registered by two other loops. A door taught one by one is the
  list of names by another name: the declaration is read by the interpreter, where every door ends.
- **M-6 — the rows after the second design (12:04, `rows-3.log`).** 13 pass, 0 fail. The three
  typechecks: `typecheck-src-3.log`, `typecheck-test-3.log`, `typecheck-3.log` exit 0, 0, 0 (12:02
  to 12:03), and again as `-4` (12:03 to 12:04) after the last row was written.
- **M-7 — the real client around a split (11:44 to 11:46, `probe-real-3.log`, `probe-real-5.log`,
  `probe-real-6.log`).** The daemon holds the file (7 lines) in every case. With one window the client
  draws its lines. With two windows — a split made in the daemon before the client connects, or
  `C-w s` typed in the client — the client draws two panes and a divider row and the text of the
  buffer in NEITHER pane; `j` after the split does not bring it back. After `SPC ;` the prompt reads
  `M-x` with a count (`282/282`) and the mode line `--M-X--`. Not explained; under "Out of this
  piece" of the spec. So the row of the real path makes its second window BY A KEY and reads the
  divider row as its witness of two windows.
- **M-8 — two slips of the probes, no fact.** `probe-real-1.log` (11:43): the probe opened a file it
  had not written, and the helper that takes a key (`l`) could not move the cursor. `probe-real-5.log`
  (11:45): a patch left the split by eval in the probe. Both probes were written again.
- **M-9 — the first list of neighbours, twenty files by a search (12:10, `neighbours-1.log`).** Eighteen
  exit 0. Two are red, each by a row of an inventory: `command-docstrings-429.test.ts` (3 fail: S-2 M1
  names `delete-other-windows` among the commands whose documentation is empty; S-3 counts the commands —
  the 281 and one; S-8) and `description-rules-447.test.ts` (1 fail: D5 R1, every command has a first
  sentence). S-8 is of another class: it defines a function of the user under the name of `undo`
  WITHOUT `(interactive)` and reads `undo` in the table of the commands — true while a set of names
  decided. Measured alone on the tree of main: 3 pass 0 fail (`neighbours-1-on-main.log`); on the
  branch: 2 pass 1 fail (`neighbours-1b-branch.log`). The piece changes that rule: a function under the
  name of a command is a command by its own declaration (Q-2 of the spec, C-3); a row of the piece pins
  it.
- **M-10 — the inventories updated by class (12:16, `rows-4.log`).** `delete-other-windows` has an
  entry of the documentation table (`src/editor/api/documentation.ts`; the first sentence begins with
  `Close`, an act of the list of #447) and its place in the inventory of the commands of TypeScript
  (`ELEVEN` of `command-docstrings-429.test.ts`: its entry, a row "by the keys" S-6, the titles that
  count it, the list `COMMANDS`); S-8 declares `(interactive)`. `ts-commands-839.test.ts` 14 pass,
  `command-docstrings-429` 23 pass, `description-rules-447` 15 pass, `help-text-424` 28 pass; the three
  typechecks exit 0 (`typecheck-*-5.log`, 12:14 to 12:16).
- **M-11 — the red of the final rows on the tree of main, made again after the fourteenth row (12:17,
  `red-first-3.log`).** 1 pass, 13 fail. The row that is new, `C-3 a defun defined under the name of a
  command …`, is red there because `undo` stays in the table of main after a defun without
  `(interactive)` takes its name.
- **M-12 — the baseline of main and the suite of the branch by name (12:22 to 13:17, `GRADE/839/landing/`).**
  No baseline of the unit suite existed for `10db9d80` (the log of the engine tab that begins with that head is
  its sweep: 64 passed, 1 failed). One was measured under the lock (`b1`: `make`, the clone `/tmp/l839m/m`,
  12:22 to 12:52, 30 minutes; 23 failing names;
  `tmax-lead-captures/baselines/10db9d80f6ea4d430f73e0b29dc7eaca79f601e5.json`). The suite of the branch ran
  on `d285f022` (`s1-suite.log`, 12:52 to 13:16, 24 minutes 11 seconds): 9,729 pass, 10 skip, 17 fail, 9,757
  rows in 494 files. The three typechecks under the lock: exit 0, 0, 0 (`s1-typecheck-*.log`). The compare by
  name (`s1-compare.log`): 15 AS ON MAIN, 8 GONE, 2 NEW. Of the two NEW: `run-bounded: what ends at the limit >
  endTreeOfPid signals neither a group nor a pid …` was run alone by the compare on the tree of main and was
  green; `#208 make-process serialized filter dispatch > a filter that throws does not kill the stream or the
  sentinel (attempt 2)` could not be run alone by the compare (the suffix of a retry is not in the name of the
  row on the tree: the pattern matched 0 tests), so the tab ran both names alone on the branch and on the tree
  of main (`s1-new-alone-branch.log`, `s1-new-alone-main.log`, 13:18): 1 pass, 0 fail in each file on each
  tree. Neither is of the piece: both are rows of processes and of timing, red once in a suite under a load.
  The 15 AS ON MAIN are the 8 rows of `confirmation-mediate`, one row of the real path of #428, three of
  CHORE-44, `Core Binding Files Loading`, the row BUG-77 of `Editor.saveFile` and `help-source-location`.
- **M-13 — what the search of the old name answers (13:30, on `27e0194f`).** `rg -n TS_COMMAND_NAMES src test`:
  nothing in `src/`; three lines in `test/` — the header of `ts-commands-839.test.ts` (line 7) and the header of
  `mx-interactive-only.test.ts` (line 5), two comments that say the list was there, and line 326 of
  `ts-commands-839.test.ts`, the string of the row that pins its absence. Measured for F-3 and F-4 of round 1.

## Round 1 — 2026-12-22

- **Head:** `27e0194f`, `docs(specs): RECORD-839 — M-12: the baseline of main 10db9d80 and the suite of the branch by name`. **Grader:** glm-5.4[1m].
- **Verdict:** C-1 to C-7 MET; C-8 DEFERRED. Seven MINOR (F-1 to F-7). `GRADE: 9/10` — the bar, at round 1; the loop stops at the first 9.
- **Coach:** none (a round at the bar).
- **Classes:** two, both read against the code before the fix. (1) A DOOR that is not a method of the interpreter and wraps or defines by itself: the definer of the stdlib in the evaluator (F-1) and the two closures of the editor (F-2) — each becomes a named function a row can run, and all end in the one function that makes the value the interpreter registers. (2) WORDS that the code left behind: the path and the author of the flag in a comment (F-6), the name `ELEVEN` (F-7), the sentence of C-2 (F-3), the line of the record (F-4); and one ROW that reads one frame where its criterion says never (F-5).
- **Fix:** at the bar, before the landing (the loop did not ask for it; the MINOR were fixed anyway). The class "a door that is not a method of the interpreter": `registeredBuiltin` (`src/tlisp/command.ts`) is now THE one function that makes the value a builtin is registered under — the two methods of the interpreter call it, and the evaluator does too: its fifty base builtins (made on main beside any door, by `env.define(name, createFunction(fn))`) and the definer of the standard library (`definerInto`; F-1 named the mock, the fifty are the same class). The class "a door that wraps": `defineRawPrimitive` (`src/editor/api/raw-primitive.ts`, new) and `defineKeymapOps` (`keymap-ops.ts`) are named functions the editor calls, each handing the declaration over; a row runs each through its own code (F-2). The words: the comment on the flag (F-6), `ELEVEN` renamed `TS_COMMANDS` (F-7), C-2 of the spec (F-3), M-13 (F-4). The row of the real path reads the prompt after every key of the name (F-5). Rows 19 pass (`rows-8.log`); the three typechecks exit 0 (`typecheck-*-12.log`, 14:05 to 14:06).
- **M-14 — a defect of my own rows, found by their red (14:04, `probe-raw-1.log`, `probe-raw-3.log`, `probe-raw-4.log`).** The first rows of the two new doors shared ONE function object between a declared and an undeclared name; `interactiveCommand` marks the object, so the undeclared name carried the flag too and both rows were red. The rows register one object by name now; the probe, corrected the same way, prints `plain in table: false`. The lesson: the mark is ON the function; two names never share one object when one is declared and the other is not.
- **Tokens (bytes / 4):** prompt 7813, spec 2828, verdict 896, coach 0.

## Evidence (written once, at the end)

The criterion marked `(record)` in the spec (C-8) is judged from these lines. A run this piece does not make is
written `none`, with its reason in a clause. The piece was REBASED before the landing (main moved to `23e66639`,
the L1 landing): the head that lands is `1e271fe1`, and the final chain and walk ran on it.

- **Full unit suite:** 9,804 pass, 10 skip, 17 fail, 9,832 rows across 497 files, on `1e271fe1` (16:52 to 17:15,
  under the lock; `e2-suite.log`). By name against the baseline of main `23e66639` (measured 15:41 to 16:27,
  `b2-baseline.log`): 15 AS ON MAIN, 2 NEW, 8 GONE (`e2-compare.log`). The two NEW ran ALONE on the branch and on
  a tree of main (`e2-new-alone-branch.log`, `e2-new-alone-main.log`, 17:19 to 17:22, under a load of about 70):
  `#428 … SPC h f, deftest, Enter` times out on BOTH trees (73 s on main, 71 s on the branch, the same wait for
  the page "Macro: deftest") — the row is the one SPEC-805 lists under "Out of this piece" as waiting by fixed
  sleeps; `#497 … tab-ts4-zl` passes alone on BOTH trees. AS ON MAIN, both. The 15: the 8 rows of
  `confirmation-mediate`, one row of the real path of #428, three of CHORE-44, `Core Binding Files Loading`,
  the row BUG-77 of `Editor.saveFile` and `help-source-location`.
  On the head before the rebase (`39f02763`, `e1-suite.log`, 15:14 to 15:37): 9,735 pass, 15 fail, 0 NEW; and
  before the fix of the bar (`d285f022`, `s1-suite.log`): 9,729 pass, 17 fail, 2 NEW, both green alone on both
  trees (M-12).
- **Sweep:** 64 passed, 1 failed — `eval-47-tabs-viewport-misc.yaml` (`e2-sweep.log`, 16:46 to 16:52), the SAME
  name the sweep of main `10db9d80` failed on the tree of the engine tab and the sweep on `39f02763` failed
  (`e1-sweep.log`): as on main.
- **Mutations:** 30 of 30 killed; the control green, each file of rows alone (`w2-walk.log`, 16:27 to 16:46, on
  `1e271fe1`; the log of each mutant under `GRADE/839/logs/mutations-w2/`). On the head before the rebase the
  same (`w1-walk.log`, 14:49 to 15:08, on `39f02763`).
- **Typechecks:** src, test, whole: exit 0, 0, 0 (under the lock, 17:15 to 17:16, `e2-typecheck-*.log`; after the
  fix of the bar as well, `typecheck-*-12.log`).
