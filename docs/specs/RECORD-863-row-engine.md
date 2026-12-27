# RECORD-863 — the record of the run of the row engine (#863)

The history of the rounds of `SPEC-863-row-engine.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

The piece lands in pieces (the spec, "The pieces"). The rounds are numbered by piece: round 1.1 is
the first round of piece 1. A round reads the criteria of its piece alone.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| none | | | | | |

## Measured before round 1

What was measured to write the spec of a piece, before its round 1. One line by measure: what was
measured, by what command, what was observed. A sentence that a round finds without a measure is
measured in that round: its row joins this table and names the round. A row is not changed.

### Piece 1

The clock was read before each time named here.

| ID | What was measured | By what | What was observed |
|---|---|---|---|
| M-1 | The three lists on main `e936bf670`, their size and what each holds | `wc -l` on the three modules; the modules read | `occur.tlisp` 214 lines (ONE source buffer by `occur-set-source`; `occur-jump` reads the digits at the start of the line of the list); `grep.tlisp` 895 lines (`grep-hits`); `markdown/datatable.tlisp` 3,346 lines |
| M-2 | The facts of the dialect the engine stands on | `GRADE/863/probes/facts.test.ts` (an editor of the process; not committed) | `(hashmap-get h "b")` of a key that is not there answers nil; `hashmap-set` answers a NEW hashmap and changes nothing; `keymap-mutable-set!` changes the hashmap it is given and answers it; `(assoc "b" …)` compares strings; `(funcall "+" 1 2)` calls by name; `(funcall (hashmap-get h "f") 4)` calls a lambda held in a hashmap; `(buffer-id-name id)` answers nil for a buffer that was killed; the window is 76 cells wide alone and 35 after `split-window-right`; `keymap-all-keys` holds 312 names; `format` knows no directive (`%6d` is printed as it stands) |

## Round 1.1 — <date>

- **Head:** `<sha>`, `<the subject of that commit>`. **Grader:** glm-5.4[1m] (a change of grader is written here).
- **Verdict:** … `GRADE: N/10`.
- **Coach:** …
- **Classes:** …
- **Fix:** …
- **Tokens (bytes / 4):** prompt <n>, spec <n>, verdict <n>, coach <n>.

## Evidence (written once, at the end of each piece)

The criteria marked `(record)` in the spec are judged from these lines. A run a piece does not
make is written `none`, with its reason in a clause.

### Piece 1

- **Full unit suite:** … Log: `GRADE/863/…`.
- **Sweep:** … Log: `GRADE/863/…`.
- **Mutations:** … Log: `GRADE/863/…`.
- **Typechecks:** …
- **Landing:** …
