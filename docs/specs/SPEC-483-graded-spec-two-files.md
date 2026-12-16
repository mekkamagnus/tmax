# SPEC-483 — A graded spec has two files: the spec and its record (#483)

Status: in grading, branch `docs-483`

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-483-graded-spec-two-files.md` beside this file. This file changes only when
the goal, a criterion, a decision or a point under Open changes. Rule: `rules/specs.md`.

## Goal

A piece that goes through a grading loop has two committed files, and the rule that says so is on
`main` with its two templates: `rules/specs.md`, `docs/templates/graded-spec-template.md`,
`docs/templates/graded-record-template.md`, and one row in the table of the path-scoped rules of
`CLAUDE.md`. The lead wrote the four files on 2026-12-15; they stood uncommitted in the main
checkout, and the tab lands them (it reads that checkout and never writes there). This spec is
written from the spec template and its record from the record template. No test is added: every
criterion is read from the files and from git.

The order of the tab allows the tab to correct a sentence of the four files that is wrong, and asks
that each correction is said. Two sentences were wrong. The four files as the lead wrote them are
the first commit of the branch; the two corrections are its second commit:

1. `rules/specs.md`, "Why": the history that left `SPEC-469` was about 11.4K tokens, not "about
   15K". `SPEC-469` was 99,471 bytes at `ba878ede`, the commit before the move, and 53,927 at
   `ec6d063e`, the move: 45,544 bytes left it, 11,386 tokens at bytes / 4. The body of the issue
   says 15K too; the tab does not edit the body of an issue.
2. `docs/templates/graded-record-template.md`, first paragraph: a section is added after each
   round and a line by finding in the table, not "one line". The template gives `## Round <k>` six
   bullets, and a table of findings.

Every sentence of the four files that states a fact about this repository was measured before the
first round: nineteen, in `GRADE/483/facts.md` (not committed), made by `GRADE/483/facts.ts`.

## Decisions of the user

Each is quoted in `MANUALS-ORDER.md` (not committed). The rule holds the first and the last as
rules, and two of its lines come from the third and the fourth.

- 2026-12-15 at about 01:45: "Let's implement R2" (message to the lead): the history of the rounds
  leaves the spec and goes to a second committed file beside it. Word 7 of the order.
- 2026-12-15 at about 01:55: "Row 6 of manuals" (dialog `/ask-user-question` of the lead): issue
  #483 is row 6 of the tab. Word 9.
- 2026-12-15 at about 02:00: "One line by finding" (dialog of the lead): the coach answers in one
  line by finding and nothing else. Word 10.
- 2026-12-15 at about 02:00: "Measure on piece 4" (the same dialog): the tokens of a round are
  measured, so that the saving is measured and not assumed. Word 11.
- 2026-12-15 at about 02:10: "Lighter loop for docs" (dialog of the lead): a documentation piece
  uses the lighter loop. Word 13.

## Criteria

A commit of a branch is renamed by a rebase, so no criterion names one by its sha: each is found
by `git log --name-only --format='COMMIT %h' origin/main..HEAD`, the oldest first.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `rules/specs.md` is on the branch, and was on no `main` before it; its scope, on its second line, is `docs/specs/**/*` | `git show origin/main:rules/specs.md` answers that the path is not in `origin/main`; `sed -n '1,3p' rules/specs.md` |
| C-2 | The two templates are on the branch, at the two paths the rule names | `sed -n '15p' rules/specs.md`; `ls docs/templates` |
| C-3 | The table of the path-scoped rules of `CLAUDE.md` has exactly one row that names `rules/specs.md`, and the row holds the scope of the rule | `grep -n 'rules/specs.md' CLAUDE.md` gives one line, and it holds `` `docs/specs/**/*` `` |
| C-4 | No record file is a name the ADW pipeline lists as a spec, and every record file has its spec beside it under the same `<n>-<name>.md` | `sed -n '142p' adws/adws-modules/agent.ts`; `ls docs/specs \| grep '^RECORD-'` against `ls docs/specs \| grep '^SPEC-'` |
| C-5 | Each sentence of the four files that states a fact about this repository as it is on this head is true, by a measure; a sentence that was wrong is corrected and its correction is said under Goal; a sentence about what is not yet on `main` is under Open | `GRADE/483/facts.md`, B-1 to B-19: fifteen true, two corrected (B-8, B-17), two open (B-15, B-16) |
| C-6 | The four files are on the branch in one commit by explicit path, as the lead wrote them; each correction is in a commit of its own that says it | `git log --name-only --format='COMMIT %h' origin/main..HEAD`: the oldest commit names the four files, the next names the two corrected files and nothing else; the branch has no other commit |
| C-7 | This spec has the headings of the spec template, in the order of the template, and no other heading | `grep -n '^#' docs/specs/SPEC-483-graded-spec-two-files.md` against `grep -n '^#' docs/templates/graded-spec-template.md` |
| C-8 | The record has the headings of the record template, in that order: `Findings`, one `Round <k>` by round, `Evidence` at the end, and no other heading | `grep -n '^#' docs/specs/RECORD-483-graded-spec-two-files.md` against `grep -n '^#' docs/templates/graded-record-template.md` |
| C-9 | No test is added, and no file under `src/`, `test/`, `tmax-use/`, `bench/`, `bin/`, `adws/` or `scripts/` changes | `git diff --name-only origin/main...HEAD` |
| C-10 | The rule, its two templates and this spec say the same thing: what a spec holds, what a record holds, what a round reads, the name of a record file, where a decision stays | `rules/specs.md`, the two templates and this file, read side by side |
| C-11 | The record says for each round its verdict, its findings, its fix and its tokens (bytes / 4): prompt, spec, verdict, coach `(record)` | the record file, judged once at the end |
| C-12 | The order of the tab says that a round reads the spec whole, the section of the round before and the table of findings, as the issue asks ("Done when") | `grep -n 'carries the spec WHOLE' MANUALS-ORDER.md` (not committed) |
| C-13 | The comment that closes the issue says the size in tokens (bytes / 4) of this spec and of its record, and of `SPEC-469` and `RECORD-469` on the head that lands: the saving is measured and not assumed, as the issue asks ("Done when") `(record)` | the comment on #483, judged once at the end |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The files of the row | 4 | The issue #483, "What is written, not yet on main": `rules/specs.md`, the two templates, `CLAUDE.md`; the oldest commit of the branch, by the command of C-6 |
| The sentences of the four files that state a fact about this repository | 19 | `GRADE/483/facts.md`, B-1 to B-19, made by `GRADE/483/facts.ts` |
| Of them, true by a measure | 15 | B-1 to B-7, B-9 to B-14, B-18, B-19 |
| Of them, wrong and corrected | 2 | B-8 (`rules/specs.md`, "Why"); B-17 (`docs/templates/graded-record-template.md`) |
| Of them, about what is not on `main`: open | 2 | B-15, B-16 (`rules/specs.md`, "Landing and after") |
| The rows of `CLAUDE.md` that name `rules/specs.md` | 1 | `grep -c 'rules/specs.md' CLAUDE.md` |
| The rows of the table of the path-scoped rules of `CLAUDE.md` | 7 | The lines that start with `` | `rules/ `` between `## Path-Scoped Rules` and the next `## `: 6 on `main` and 1 added |
| The files of `docs/specs/` whose name ends in `.md`, on `main` `06e79fa4` | 432 | `git ls-tree --name-only 06e79fa4 docs/specs/`: `SPEC-` 265, `BUG-` 82, `CHORE-` 77, `RECORD-` 4, `FEAT-` 1, no prefix 3 |
| The files of `docs/specs/` the ADW pipeline lists as specs, on `main` `06e79fa4` | 424 | The filter of `adws/adws-modules/agent.ts` line 142 over the 432: 265 + 82 + 77 |
| The record files, on this branch | 5 | The four of `main` and `RECORD-483-graded-spec-two-files.md`: `ls docs/specs \| grep '^RECORD-'` |
| The headings of the spec template and of the record template | 8 and 4 | `grep -c '^#' docs/templates/graded-spec-template.md docs/templates/graded-record-template.md` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1** `rules/specs.md`, "Landing and after": "the spec then carries the id of the run" when the
  ledger of RFC-056 lands. The issue and the order do not say it, and RFC-056 is on no branch of
  this tree: it is the sentence of the lead, who gave the file to land as written. It is put to the
  lead in the pane of the tab, not to the user. Recommended: leave. State: open.
- **Q-2** The same section: the ledger of RFC-056 is not on `main`, so "when the ledger of RFC-056
  lands, the record moves to the run workspace `agents/<adw-id>/`" cannot be measured on this head.
  Recommended: leave (the issue says the same). State: open.

## Out of this piece

- One file of `docs/specs/` has a prefix the ADW pipeline does not list (`FEAT-`), and three have
  no prefix. No issue.
- The two older templates, `docs/templates/spec-template.md` and `spec-template-generic.md`, are
  named by no tracked file outside their folder. The issue says they are not changed here.
- `SPEC-469` reads 81,936 bytes (20.5K tokens at bytes / 4) on this head and its record 92,083
  (23.0K); right after the move of 2026-12-15 the spec was 53,927 bytes (13.5K). The sections of
  the criteria, the census and the points of Open of pieces 3, 4 and 5 grew the fixed part again.
  A point for the lead. No issue.
- "Two thirds of it in the mutation run" (`rules/specs.md`, the lighter loop) is the number of the
  order; the logs of the mutation runs of piece 2 were not read for this row.

## Where the rest is

- The record of the run: `RECORD-483-graded-spec-two-files.md`.
- The order of the tab: `MANUALS-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/483/` (not committed).
