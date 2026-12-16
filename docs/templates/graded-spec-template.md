# SPEC-<n> — <title> (<issue>)

Status: <planned | in grading, branch `<branch>` | landed `<sha>`, grade N>

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-<n>-<name>.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

<What is true when the piece is landed. Three to six sentences.>

## Decisions of the user

<One line by decision: the date, the label the user chose (quoted), where it was said. A decision
never leaves this file, and nothing is written here that the user did not decide.>

- <date>: "<label>" (<dialog | pane | message>).

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | <a criterion that can be checked> | `<test file>` row `<name>`, or `<command>` |
| C-2 | <a criterion that asks for the record of a run> `(record)` | an entry of the record file, judged once at the end |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

<Every member of each class by a search of the code: the class, the count, where the list is.>

| Class | Count | Where the list comes from |
|---|---|---|
| <class> | <n> | <file, command or pattern> |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** <the point>. (a) <option>; (b) <option>. Recommended: (a). State: open | DECIDED
  <date>: "<label>".
- **Q-2** <a point that changes nothing in the code or the text>. Recommended: leave. State: open.

## Out of this piece

<What was found and belongs to another issue: one line by point, with the issue when it has one.>

## Where the rest is

- The record of the run: `RECORD-<n>-<name>.md`.
- The order of the tab: `<order file>` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/<n>/` (not committed).
