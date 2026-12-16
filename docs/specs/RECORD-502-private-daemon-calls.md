# RECORD-502 — the record of the run of tmax refuses a daemon call without private settings (#502)

The history of the rounds of `SPEC-502-private-daemon-calls.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded. A correction is a new line
that says what it corrects. This file is never read whole in a round: a round reads the spec,
the section of the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| — | — | — | — | (no round yet) | — |

## Before the rounds

- **The proof of step a** (2026-12-16 15:17, head `06e79fa4`): the two wrong calls of the night
  and the third shape (names as long as an agent's temp folder), made on private folders through
  `bin/tmax`. The first starts a daemon on the default socket (a stand-in); the second and the
  third start one with the home they inherit and write the saved workspace back about 5 s after
  the call (the text that lived only in it: 1 time before, 0 after). Log: `GRADE/502/step-a-log.md`.
- **The measure of step b:** a process cannot see whether a setting was typed or inherited; Bun
  cannot name the home of the account once `HOME` is set; `dscacheutil` (9 ms), `getconf` (5 ms)
  and `canonicalSocketPath()` can. `GUARD-HANDOFF.md`, section 2.
- **The census of the callers** (12 with a guarded call, 5 with free calls only, 1 the private
  way): the table of the spec; each line read on 2026-12-16.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines.

- **Full unit suite:** —
- **Sweep:** —
- **Mutations:** —
- **Typechecks:** —
- **Landing:** —
