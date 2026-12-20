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
- **M-3 — what the editor does today after `,` in a Markdown buffer.** To measure by the red run of the new file (C-12): written under "Measured before round 1" once it ran.
