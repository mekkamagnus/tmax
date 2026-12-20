# RECORD-470 — the record of the run of the modes that bind their own keys (#470, piece 4)

The history of the rounds of `SPEC-470-modes-that-bind-their-own-keys.md`. A section is added after
each round, and a line by finding in the table; nothing that is written is reworded, but for the
Status of a finding, which each round brings up to date. A correction is a new line that says what
it corrects. This file is never read whole in a round: a round reads the spec, the section of the
round before, and the table of findings. Rule: `rules/specs.md`. The records of pieces 1 to 3 are
`RECORD-470-keys-every-buffer.md`, `RECORD-470-keys-after-a-leader.md` and
`RECORD-470-modes-of-the-tools.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| (none yet) | | | | | |

## Measured before round 1

What was measured to write the spec: the census and its numbers. One line by measure: what was
measured, by what command, what was observed.

- **The census, 2026-12-21 at 02:34, on `main` `2c65b6c5`:** by `bun GRADE/470-p4/census-1.ts` and `bun GRADE/470-p4/census-2.ts 2c65b6c5` (their searches are those of the two tests). Observed: 375 calls of `key-bind` in the core on 373 lines that are not comments; 112 name a major mode, in 13 modes; 39 major modes registered; 22 keymaps; 22 modes with a key of their own (the 21 of piece 3 and `terminal-view-mode`, which #681 added); 40 keys of this piece bound in every buffer in the same state too. Logs: `GRADE/470-p4/census-bindings.md`, `GRADE/470-p4/census-numbers.txt`.
- **The red before the text, 2026-12-21 at 02:32, on `main` `2c65b6c5` with the test changed and no text:** `zsh GRADE/common/private-run.sh GRADE/470-p4/red-0.log scripts/run-bounded.ts --limit 4m -- bun test test/unit/manual-mode-keys-470.test.ts --timeout 240000`, with `MODES_WITH_KEYS_NOT_LANDED` emptied. Observed: 1 pass, 5 fail. Row 2 names the twelve modes without a section (`adw`, `go`, `help`, `help-source`, `helpgrep`, `info`, `lisp`, `man`, `markdown`, `python`, `tlisp-repl-mode`, `typescript`); the nine modes of piece 3 and `terminal-view-mode` keep theirs under the reader that leaves the items of the tables out. Rows 3, 4 and 6 throw on the first mode without a section.
- **The red of the view of a terminal, 2026-12-21 at 02:32, the same head, the twelve modes left in the list:** the same command, log `GRADE/470-p4/red-1.log`. Observed: 4 pass, 2 fail. Row 3 names the five keys of `terminal-view-mode`: their items (`i`, `a`, `I`, `A`, `k`, written by #681) name no command in `@code{…}`. Row 1 failed on a proof of the reader written wrong (a statement before a table is read; the proof said it was not); the proof was corrected before the commit of the test.
- **The red of the commit of the test, 2026-12-21 at 02:36, the same head, the test as it is committed (the twelve modes in the list; the items read in the tables of keys alone):** the same command with the two tests that read the manual, log `GRADE/470-p4/red-3.log`. Observed: 11 pass, 1 fail — the five keys of `terminal-view-mode`, whose items name no command; `test/unit/manual-keys-470.test.ts` passes whole. A run before it (`red-2.log`, 10 pass, 2 fail) had row 1 red: the proof of the reader of the items passed its own five lines to a reader that read the lines of the MANUAL; the reader now takes the lines it is given.
