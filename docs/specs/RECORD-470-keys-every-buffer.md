# RECORD-470 — the record of the run of the keys bound in every buffer (#470, piece 1)

The history of the rounds of `SPEC-470-keys-every-buffer.md`. A section is added after each round,
and a line by finding in the table; nothing that is written is reworded, but for the Status of a
finding, which each round brings up to date. A correction is a new line that says what it
corrects. This file is never read whole in a round: a round reads the spec, the section of the
round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | before round 1 | C-1 | — | The manual of `main` `00075f52` names as an item 33 of the 214 keys bound in every buffer of the normal state, 1 of the 7 of the insert state, 22 of the 34 of the visual state and 3 of the 3 of the command state; the test of the row is red on it | the text of the piece |

## Measured before round 1

What was measured to write the spec, on the branch at its first commit (`main` `00075f52`). The
scripts are under `GRADE/470/` (not committed).

| What | By what | Observed |
|---|---|---|
| The bindings of the core, a key spelled ANYWHERE in the manual counts as named (the method of the lead, the lines of comment kept) | `bun GRADE/470/census.ts` → `census.md` | 371 calls in 166 files; the states `command` (3 keys), `insert` (13), `mx` (3), `normal` (274), `visual` (34); not spelled: 0, 9 (6 in every buffer, 3 in `tlisp-repl-mode`), 1 (`C-g`), 207 (151 in every buffer, 56 in one major mode only: `go`, `help`, `lisp`, `markdown`, `python`, `typescript`), 5 |
| The modes by the same method | the same | 38 major modes registered, 12 not named; 24 minor modes defined, 20 not named |
| The bindings of the core by the rule of the test (a key is named when it is an ITEM; the lines of comment removed) | `bun GRADE/470/piece1.ts` → `piece1.md` | 370 calls in 39 files; in every buffer: `normal` 214 keys, `insert` 7, `visual` 34, `command` 3; in one major mode only: `normal` 81, `insert` 6 (12 modes name a binding) |
| The keys in every buffer that are not an item, by the test with its three lists empty | `red-1.log` (2026-12-19) | 1 pass, 3 fail: row 2 names 184 keys (199 by state: 181, 6, 12, 0); row 3 names the 12 major modes; row 4 names the 20 minor modes |
| The same, with the lists of the test filled (`KEYS_NOT_LANDED`: the 91 keys that follow a leader; the two lists of the modes) | `red-2.log` (2026-12-19) | 3 pass, 1 fail: row 2 names the 93 keys of this piece |

A sentence that a round finds without a measure is measured in that round: its row joins this
table and names the round.
