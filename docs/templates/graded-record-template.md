# RECORD-<n> — the record of the run of <title> (<issue>)

The history of the rounds of `SPEC-<n>-<name>.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded. A correction is a new line
that says what it corrects. This file is never read whole in a round: a round reads the spec,
the section of the round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | <k> | C-<n> | HIGH \| MEDIUM \| LOW | <one line> | open \| fixed `<sha>`, closed round <k> |

## Round <k> — <date>

- **Head:** `<sha>`. **Grader:** <codex \| glm-5.4[1m]> (a change of grader is written here).
- **Verdict:** C-1 MET; C-2 NOT MET; … `GRADE: N/10`.
- **Coach:** <one line by finding, in the form the coach was asked for; its lines are the rows of the table above. Its whole answer is `GRADE/<n>/round-<k>/COACH.md`>.
- **Classes:** <the classes of the findings not met>.
- **Fix:** <what changed, by class; the commit `<sha>`>.
- **Tokens (bytes / 4):** prompt <n>, spec <n>, verdict <n>, coach <n>.

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines.

- **Full unit suite:** <n pass, n fail: the failures of main by name>. Log: `GRADE/<n>/…`.
- **Sweep:** <n passed, n failed: the known failures>. Log: `GRADE/<n>/…`.
- **Mutations:** <k of k killed>. Log: `GRADE/<n>/…`.
- **Typechecks:** <src, test, whole: exit 0>.
- **Landing:** main `<sha>`, grade N at round <k>. The comment on the issue: <link>.
