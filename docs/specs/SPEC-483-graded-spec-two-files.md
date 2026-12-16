# SPEC-483 — A graded spec has two files: the spec and its record (#483)

Status: in grading, branch `docs-483`

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-483-graded-spec-two-files.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

A piece that goes through a grading loop has two committed files, and the rule that says so is on
`main` with its two templates: `rules/specs.md`, `docs/templates/graded-spec-template.md`,
`docs/templates/graded-record-template.md`, and one row in the table of the path-scoped rules of
`CLAUDE.md`. The lead wrote the four files on 2026-12-15; they stood uncommitted in the main
checkout, and the tab lands them (it reads that checkout and never writes there). This spec is
written from the spec template and its record from the record template. No test is added: every
criterion is read from the files and from git.

The order of the tab allows the tab to correct a sentence of the four files that is wrong, and asks
that each correction is said. The four files as the lead wrote them are the oldest commit of the
branch. Four sentences are wrong, or narrower than what the rule, its templates and the tabs write,
and are corrected, each by a measure that is a row of the table `## Measured before round 1` in the
record:

1. `rules/specs.md`, "Why": the history that left `SPEC-469` was about 11.4K tokens, not "about
   15K". The spec was 99,471 bytes at `ba878ede`, the commit before the move, and 53,927 at
   `ec6d063e`, the move: 45,544 bytes left it, 11,386 tokens at bytes / 4. The body of the issue
   says 15K too; the tab does not edit the body of an issue. (B-7, B-8)
2. `docs/templates/graded-record-template.md`, first paragraph: a section is added after each
   round and a line by finding in the table, not "one line". The template gives `## Round <k>` six
   bullets, and a table of findings. (B-17)
3. `rules/specs.md`, the lighter loop: about half of piece 2 went into the mutation runs, not "two
   thirds of it". The measure rests on logs that are not committed (`GRADE/469/`): by every log of
   those runs that the tab kept, 7.77 of its 15.89 hours (49 percent), a lower bound, since a run of
   which no log is left is not seen. The same numbers are in the body of the commit of this
   correction, which its subject names. (B-20)
4. `rules/specs.md`, the table of the two files: it was narrower than what the rule, its templates
   and the tabs write. A spec holds also what is out of the piece, where the rest is, and its
   Status; a record is written before round 1 and at the end as well as after each round. (B-22)

The rule, its two templates and this spec say the same thing. Ten lines were added to the files of
the lead for that; each is said here:

- (a) `graded-spec-template.md`: what lets a spec change is what the table of the rule names, the
  Status included.
- (b) `rules/specs.md` and `graded-record-template.md`: the Status of a finding is the one thing a
  round brings up to date in a record.
- (c) `graded-record-template.md` and the table of the rule: a section "Measured before round 1"
  in the record, where the records of the lead already have one (`RECORD-490-repl-syntax`,
  `RECORD-495-ranges-travel`).
- (d) `rules/specs.md`: a finding that belongs to another issue goes under "Out of this piece".
- (e) `rules/specs.md`: under Open, a decided point keeps only its `DECIDED` line, which sends the
  reader to the decision.
- (f) `graded-record-template.md`: the form of a round without a coach (`none`, `coach 0`).
- (g) `rules/specs.md` and `graded-record-template.md`: the subject of a commit beside its sha,
  because a rebase renames a sha.
- (h) `rules/specs.md` and `graded-record-template.md`: a sentence that a round finds without a
  measure is measured in that round; its row joins the table of the record and names the round.
- (i) `graded-record-template.md`: the Status of a finding names rounds and never a sha; the
  commits of a fix are named, by sha and subject, in the section of their round.
- (j) `graded-record-template.md`: a run the piece does not make is written `none`, with its
  reason, under Evidence.

Every sentence of the four files that states a fact about this repository has its row in that
table, with its measure: nineteen rows were measured before the first round and three after one
(each row names its round).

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

A commit of a branch is renamed by a rebase, so no criterion names one by its sha. The commands
below name `06e79fa4`, a `main` the row was rebased on before its first round: it keeps its name
where `origin/main` moves to hold the row after the landing. `git log --name-only
--format='COMMIT %h %s' --grep=483 06e79fa4..HEAD` gives the commits of the row, the oldest last.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `rules/specs.md` is on the branch, and was on no `main` before it; its scope, on its second line, is `docs/specs/**/*` | `git show 06e79fa4:rules/specs.md` answers that the path is not in `06e79fa4`; `sed -n '1,3p' rules/specs.md` |
| C-2 | The two templates are on the branch, at the two paths the rule names | `sed -n '15p' rules/specs.md`; `ls docs/templates` |
| C-3 | The table of the path-scoped rules of `CLAUDE.md` has exactly one row that names `rules/specs.md`, and the row holds the scope of the rule | `grep -n 'rules/specs.md' CLAUDE.md` gives one line, and it holds `` `docs/specs/**/*` `` |
| C-4 | No record file is a name the ADW pipeline lists as a spec, and every record file has its spec beside it under the same `<n>-<name>.md` | `sed -n '142p' adws/adws-modules/agent.ts`; `ls docs/specs \| grep '^RECORD-'` against `ls docs/specs \| grep '^SPEC-'` |
| C-5 | Each sentence of the four files that states a fact about this repository as it is on this head is true, by a measure; a sentence that was wrong is corrected and its correction is said under Goal; a sentence about what is not yet on `main` is under Open | the table of `## Measured before round 1` in the record: eighteen sentences of the four files (B-1, B-4 to B-17, B-20 to B-22), twelve true, four corrected, two open |
| C-6 | The four files are on the branch in one commit by explicit path, as the lead wrote them; every change to them after that is in a commit whose message says what it changed and why; the branch touches no file but these four, the spec and the record | the command above: the oldest commit names the four files; every commit says its change in its message; no file but the six |
| C-7 | This spec has the headings of the spec template, in the order of the template, and no other heading | `grep -n '^#' docs/specs/SPEC-483-graded-spec-two-files.md` against `grep -n '^#' docs/templates/graded-spec-template.md` |
| C-8 | The record has the headings of the record template, in that order: `Findings`, `Measured before round 1`, one `Round <k>` by round, `Evidence` at the end where a run this piece does not make is written `none` with its reason, and no other heading `(record)` | `grep -n '^#' docs/specs/RECORD-483-graded-spec-two-files.md` against `grep -n '^#' docs/templates/graded-record-template.md`, judged once at the end |
| C-9 | No test is added, and no file under `src/`, `test/`, `tmax-use/`, `bench/`, `bin/`, `adws/` or `scripts/` changes | the files the command above names: none under those folders |
| C-10 | The rule, its two templates and this spec say the same thing: what a spec holds and when it changes, its Status included; what a record holds and when it is written; what a round may bring up to date in it, and the form of the Status of a finding and of the Head; what a round reads; the name of a record file; where a decision stays and where a decided point is marked; the form of a round without a coach; where what was measured goes, before a round and in the round that finds a sentence without a measure; where a finding of another issue goes; the form of a run the piece does not make | `rules/specs.md`, the two templates and this file, read side by side |
| C-11 | The record says for each round its verdict, its findings, its fix and its tokens (bytes / 4): prompt, spec, verdict, coach; and the Head and the Fix of each round name a commit by its sha with its subject `(record)` | the record file, judged once at the end |
| C-12 | The order of the tab says that a round reads the spec whole, the section of the round before and the table of findings, as the issue asks ("Done when") | `grep -n 'carries the spec WHOLE' MANUALS-ORDER.md` (not committed) |
| C-13 | The comment that closes the issue says the size in tokens (bytes / 4) of this spec and of its record, and of `SPEC-469` and `RECORD-469` on the head that lands: the saving is measured and not assumed, as the issue asks ("Done when") `(record)` | the comment on #483, judged once at the end |
| C-14 | The evidence of each criterion can be followed after the landing: it is a file of the branch, a command that holds after the landing, or (for C-12 alone) the order of the tab; none depends on `GRADE/` | the Evidence column of this table |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The files of the row | 4 | The issue #483, "What is written, not yet on main": `rules/specs.md`, the two templates, `CLAUDE.md`; the oldest commit of the branch, by the command above the table of criteria |
| The rows of the table `## Measured before round 1` in the record | 22 | The record; made by a script from the files and from git (`GRADE/483/facts.ts`, not committed) |
| Of them, sentences of the four files that state a fact about this repository | 18 | B-1, B-4 to B-17, B-20 to B-22 |
| Of them, true by a measure | 16 | The sentences B-1, B-4 to B-7, B-9 to B-14, B-21; the rows that are not sentences: B-2, B-3, B-18, B-19 |
| Of them, wrong and corrected | 4 | B-8, B-17, B-20, B-22: the corrections 1 to 4 under Goal |
| Of them, about what is not on `main`: open | 2 | B-15, B-16 (`rules/specs.md`, "Landing and after") |
| Of them, rows that are not a sentence of the four files | 4 | B-2 and B-3 (the row of `CLAUDE.md` against the rule); B-18 (a sentence of the issue); B-19 (the spec template against the rule) |
| Of them, measured after a round | 3 | B-20 and B-21 after round 1; B-22 after round 2; each row says its round |
| The corrections of the sentences of the lead | 4 | 1 to 4 under Goal |
| The additions to the four files | 10 | (a) to (j) under Goal |
| The rows of `CLAUDE.md` that name `rules/specs.md` | 1 | `grep -c 'rules/specs.md' CLAUDE.md` |
| The rows of the table of the path-scoped rules of `CLAUDE.md` | 7 | The lines that start with `` | `rules/ `` between `## Path-Scoped Rules` and the next `## `: 6 on `main` and 1 added |
| The files of `docs/specs/` whose name ends in `.md`, on `main` `06e79fa4` | 432 | `git ls-tree --name-only 06e79fa4 docs/specs/`: `SPEC-` 265, `BUG-` 82, `CHORE-` 77, `RECORD-` 4, `FEAT-` 1, no prefix 3 |
| The files of `docs/specs/` the ADW pipeline lists as specs, on `main` `06e79fa4` | 424 | The filter of `adws/adws-modules/agent.ts` line 142 over the 432: 265 + 82 + 77 |
| The record files, on this branch | 5 | The four of `main` and `RECORD-483-graded-spec-two-files.md`: `ls docs/specs \| grep '^RECORD-'` |
| The headings of the spec template and of the record template | 8 and 5 | `grep -c '^#' docs/templates/graded-spec-template.md docs/templates/graded-record-template.md` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** `rules/specs.md`, "Landing and after": "the spec then carries the id of the run"
  when the ledger of RFC-056 lands. The issue and the order do not say it: it is the sentence of
  the lead. The ledger is on no branch this tab read: no file of it is in `docs/rfcs/` on this
  head, and two branches carry its name (`rfc056-p2-opt-in`, `rfc056-purescript-adw`), which this
  tab does not read. (a) leave the sentence; (b) strike it until the ledger lands. Recommended:
  (a): the lead gave the file to land as written. State: open. It is posted to the user as
  `MANUALS: QUESTIONS FOR THE USER 483` (2026-12-16); the text stands as (a) until the user
  answers.
- **Q-2** The same section: the ledger of RFC-056 is not on `main`, so "when the ledger of RFC-056
  lands, the record moves to the run workspace `agents/<adw-id>/`" cannot be measured on this head.
  Recommended: leave (the issue says the same). State: open.

## Out of this piece

- One file of `docs/specs/` has a prefix the ADW pipeline does not list (`FEAT-`), and three have
  no prefix. No issue.
- The two older templates, `docs/templates/spec-template.md` and `spec-template-generic.md`, are
  named by no tracked file outside their folder. The issue says they are not changed here.
- The four record files of `main` other than this one (`RECORD-469`, `RECORD-490`, `RECORD-495`,
  `RECORD-RFC054`) carry at their third line the sentence the template no longer has ("One line is
  added after each round"). The rule leaves a spec written before it, and its record, as they are.
- The order of the tab says "two thirds" where the logs give 49 percent, and says that the spec
  changes when the goal, a criterion, a decision or a point under Open changes, where the rule
  also lets the census change it. The order is the lead's; the tab does not edit it.
- `SPEC-469` reads 81,936 bytes (20.5K tokens at bytes / 4) on this head and its record 92,083
  (23.0K); the spec was 53,927 bytes (13.5K) right after the move of 2026-12-15. The sections of
  the criteria, the census and the points of Open of pieces 3, 4 and 5 grew the fixed part again.
  A point for the lead. No issue.

## Where the rest is

- The record of the run: `RECORD-483-graded-spec-two-files.md`.
- The order of the tab: `MANUALS-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches): `GRADE/483/` (not committed).
