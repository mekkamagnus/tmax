# RECORD-713 — the record of the run of the popup of which-key after a prefix of the major mode (#713)

The history of the rounds of `SPEC-713-which-key-major-prefix.md`. A section is added after each
round, and a line by finding in the table; nothing that is written is reworded, but for the Status
of a finding, which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the
round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| — | — | — | — | none before round 1 | — |

## Measured before round 1

What was measured to write the spec, on main `ed05e8a4` (the branch `issue-713` starts there).
The scripts are `GRADE/713/` (not committed); their output is copied in the papers of the tab.

- **M-1 — the census of the rows of the major modes.** By `rg -n --no-heading 'key-bind [^\n]*"normal" "[a-z][a-z0-9-]*"\)' src/tlisp` (106 rows, read by a script, `GRADE/713/census-major-rows-raw.txt`): 13 major modes bind their own keys (`adw` 5 rows, `go` 1, `help` 10, `help-source` 2, `helpgrep` 1, `info` 12, `lisp` 1, `man` 6, `markdown` 58, `python` 1, `terminal-view-mode` 5, `tlisp-repl-mode` 3, `typescript` 1). 61 rows have more than one key: 57 of Markdown and `g =` in each of `go`, `lisp`, `python` and `typescript`. The beginnings of the rows of Markdown are `,`, `, N`, `, c`, `, d`, `, k`, `, m`, `, p`, `, t`, `, x`, `[`, `]`, `g`, `z`. Four keys are both a command and the start of longer sequences: `, x`, `, t`, `, m`, `, N`.
- **M-2 — which beginnings come from the MAJOR mode.** `key-binding-resolve` asked, with no press, for each beginning of the 61 rows, in an editor of the process whose buffer is in that mode (`GRADE/713/measure-prefixes.test.ts` through `GRADE/713/one.ts`; the output is `GRADE/713/logs/M-2-prefixes.txt`, 17 lines, run at 04:31): `major markdown prefix` for `,`, `, k`, `, c`, `, p`, `, d` (5); `major markdown command` for `, m`, `, t`, `, x`, `, N` (4); `state normal prefix` for `g` in `lisp`, `go`, `typescript`, `python` and for `g`, `z`, `[`, `]` in Markdown (8). So in the tree ONE first key is a prefix of the major mode: the comma of Markdown. A first list of this spec, written from the names of the rows and not from the measure, said three (`,`, `[`, `]`); the measure corrected it before the commit.
- **M-3 — what the editor does today after `,` in a Markdown buffer: the red of the rows (C-12).** The final file on the source of main: the two files of the change swapped in from `git show HEAD:<file>` and put back from copies (`cmp` equal), `test/unit/which-key-major-prefix-713.test.ts` through `GRADE/713/one.ts` (log `GRADE/713/logs/red-final-rows-on-ed05e8a4.log`, run at 04:42): 13 rows, 9 fail, 3 pass. Red by name: the row of the real client by `timed out waiting for the popup after the comma` (the screen at the end of the wait holds the file, no popup, and the mode line `--NORMAL-- … [markdown]`); the row of `major-mode-prefix-bindings` by `Undefined symbol: major-mode-prefix-bindings`; the seven others by the popup not up or its rows `[]`. Green on that source: the plain text buffer through the real client, the rule of #445 (a level inner takes the comma), and the text buffer in the process — the three rows that pin what the change keeps. A first run at 04:35, on an earlier shape of the file, said the same of the code (2 pass, 10 fail; `logs/red-before-the-change.log`).
- **M-4 — a prefix of a level INNER to the major mode opens a popup with NO row.** With a keymap of the buffer that binds `, b`, `,` answers `buffer … prefix`, `whichKeyActive` is `true` and `whichKeyBindings` is `[]`, in a Markdown buffer and in a text buffer; `b` then runs its command (`GRADE/713/probe-inner.test.ts`, run at 04:35). Under "Out of this piece" of the spec.
- **M-5 — how long the function takes on a press of the comma.** In an editor of the process, the median of nine asks (`GRADE/713/measure-time.test.ts`, `GRADE/713/measure-variants-2.test.ts`; the machine was loaded: other tabs ran a suite and a mutation run under the lock, a load of 37 at the first measure and of 8 to 29 at the last). The FIRST form of the function walked `keymap-all-keys` (296 keys, every beginning of every key named): 84.5 ms at 04:59 (load 37) and 20.2 to 25.9 ms at 05:04 in one editor. The form that stands asks `keymap-bound-keys` (1.6 ms) and makes the beginnings for the keys under the prefix alone: 13.2 to 14.6 ms in the same editor at 05:04, one ask of eleven to twenty-nine ms, and 6.1 ms for `, k`. Of those, the twenty-one asks of `key-binding-resolve` are about half (0.49 ms each, measured at 05:01). The delay of the popup is 1000 ms by default. Both forms made the same thirteen rows green (`logs/green-6.log`, `logs/green-8.log`).
