---
scope: docs/specs/**/*
---

# Specs that are graded

A piece that goes through a grading loop has TWO committed files beside each other in
`docs/specs/`:

| File | Holds | Changes |
|---|---|---|
| `SPEC-<n>-<name>.md` | The goal, the decisions of the user, the criteria, the census, Open, what is out of the piece, and where the rest is | Only when one of those, or its Status, changes |
| `RECORD-<n>-<name>.md` | The findings, what was measured before round 1, the history of the rounds, the evidence of the end | Before round 1, after each round, at the end |

Templates: `docs/templates/graded-spec-template.md` and `docs/templates/graded-record-template.md`.

## What goes where

- A DECISION of the user stays in the spec, under "Decisions of the user", with the label quoted
  and the place where it was said. A decision is not a run event. Under Open, the point a decision
  closes keeps only its line `DECIDED <date>: "<label>"`, which sends the reader there.
- A finding, a verdict, the answer of a coach, the fix of a round and the numbers of the evidence
  go to the record. They are history: they are not reworded after they are written. The Status of
  a finding is the one thing a round brings up to date. A correction is a new line that says what
  it corrects.
- What was measured before round 1 goes to the record, under "Measured before round 1". A sentence
  that a round finds without a measure is measured in that round: its row joins the same table and
  names the round. A row is not changed.
- A finding that belongs to another issue goes under "Out of this piece" of the spec: one line by
  point, with the issue when it has one.
- A criterion that asks for the record of a run is marked `(record)` in the spec and is judged
  once, at the end, from the record.

## Rounds

- The prompt of a round carries the spec WHOLE, the section of the round before, and the table of
  findings. It does not carry the whole record.
- After a round the record is written. The spec is not rewritten by a script after a round.
- A change to the spec is a commit of its own that says what changed and why.
- A rebase renames the commits of a branch: the record names the subject of a commit beside its
  sha.
- The coach answers in ONE LINE BY FINDING and nothing else: `F-n`, the criterion, the severity,
  the file and the line, what is wrong, what to do. No introduction and no summary. The tab reads
  each line against the code before it fixes by class.
- The section of a round in the record says the tokens of its prompt, its spec, its verdict and
  the answer of its coach (bytes / 4), so that a saving is measured and not assumed.
- A round without a coach writes `none`, and `coach 0` in its tokens.
- A run the piece does not make is written `none`, with its reason, under Evidence.

## The grading loop of a documentation piece

A documentation piece (a manual, a reference) uses a lighter loop than a piece of code. The user
chose it on 2026-12-15 ("Lighter loop for docs"), after piece 1 of #469 landed in 3 hours and
piece 2 took 16 hours for 8 rounds, about half of it in the mutation runs before each round.

- The bar is 9 and the loop stops at the first 9. At most THREE rounds; at the cap of three the
  decision is the user's.
- The checked examples stay (the test runs each line against the editor), and one independent
  read of the text against the code stays.
- The mutation run is ONCE, at 9, with the full suite and the sweep. None before a round.
- The coach runs only after round 2.
- A generic checker in the test that landed at 9 is not graded again by a later piece.

## The grader and the severity

- **Severity.** A finding is MAJOR when a criterion is not met, or when a behaviour lets a person
  lose work; it is MINOR when it is about the text, a name or a built file.
- **The grader.** An order names the grader of its piece and the prompt file of its rounds.
- **A round whose grader died is VOID:** it runs again with the same grader, and a piece does
  not change grader between its rounds.

## Names

- The record file starts with `RECORD-`, never with `SPEC-`: the ADW pipeline lists every file of
  `docs/specs/` whose name starts with `SPEC-`, `BUG-` or `CHORE-` as a spec.
- The record file is `<n>-<name>.md` after `RECORD-`, the same as its spec.

## A spec written before this rule

Its history may be MOVED to the record file in one commit that changes no word and leaves the
criteria, the decisions and Open in the spec. Nothing else of it is rewritten.

## Landing and after

- Both files are committed with the piece. The comment on the issue is written from the record.
- When the ledger of RFC-056 lands, the record moves to the run workspace `agents/<adw-id>/`
  and keeps this shape; the spec then carries the id of the run.

## Why

Before its history was moved, on 2026-12-15, `SPEC-469` read 24.9K tokens, and about 11.4K of
them were the history of its rounds. What a session reads stays in its context and is paid for
again at every later call. At bytes / 4: 99,471 bytes at the commit before the move
(`ba878ede`), 53,927 at the move (`ec6d063e`). The user chose the split on 2026-12-15
("Let's implement R2").
