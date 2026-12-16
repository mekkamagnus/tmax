# SPEC-483 — A graded spec has two files: the spec and its record (#483)

Status: landed, grade 8 at round 3 (2026-12-17, by the word of the user "Land it at 8": three rounds gave 8, 8 and 8
on 2026-12-16, each by glm-5.4[1m]; the fix of round 3 is not graded). The head that lands is the commit of this
line, pushed to main as a fast-forward from `9a564b7a`.

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-483-graded-spec-two-files.md` beside this file. This file changes only when
the goal, a criterion, a decision, the census, a point under Open, a point under "Out of this
piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

A piece that goes through a grading loop has two committed files, and the rule that says so is on
`main` with its two templates and one row in the table of the path-scoped rules of `CLAUDE.md`:
`rules/specs.md`, `docs/templates/graded-spec-template.md` and
`docs/templates/graded-record-template.md`. The lead wrote the four files on 2026-12-15; they
stood uncommitted in the main checkout (the tab reads that checkout and never writes there), and
the tab lands them, with this spec written from the spec template and its record from the record
template. No test is added: every criterion is read from the files and from git.

After the commit that holds the four files as the lead wrote them, the tab corrected the sentences
of the lead that a measure found wrong, or narrower than what the rule, its templates and the tabs
write, and added to the three files the lines that make them say the same thing. Every sentence
changed or added (twelve and nineteen) is listed under Evidence in the record, read from the diff
by a script (C-15). A sentence that was wrong has its measure in the table `## Measured before
round 1` of the record (B-8, B-17, B-20, B-22, B-23), and each correction is said, as the order of
the tab asks, in the message of the commit that made it and in that list.

## Decisions of the user

Each is quoted in `MANUALS-ORDER.md` (not committed). The rule holds the first and the fifth as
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
- 2026-12-17 at about 00:50: "Land it at 8" (dialog `/ask-user-question` of the lead, at the cap
  of three rounds): the eleven findings of round 3 are fixed with no new round, the full checks
  are run, and the piece lands on `main` with a note. Word 21.
- 2026-12-17 at about 00:50: "Leave it (Recommended)" (the same dialog): the sentence of the rule
  about the id of the run stays. Word 21.

## Criteria

A commit of a branch is renamed by a rebase, so no criterion names one by its sha. The commands
below name `06e79fa4`, a `main` the row was rebased on before its first round, and `HEAD`: `HEAD`
is the head of the branch, which is the head of `main` after the landing. `git log --name-only
--format='COMMIT %h %s' --grep=483 06e79fa4..HEAD` gives the commits of the row, the oldest last.

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `rules/specs.md` is on the branch, and was on no `main` before it; its scope, on its second line, is `docs/specs/**/*` | `git show 06e79fa4:rules/specs.md` answers that the path is not in `06e79fa4`; `sed -n '1,3p' rules/specs.md` |
| C-2 | The two templates are on the branch, at the two paths the rule names | `sed -n '15p' rules/specs.md`; `ls docs/templates` |
| C-3 | The table of the path-scoped rules of `CLAUDE.md` has exactly one row that names `rules/specs.md`, and the row holds the scope of the rule | `grep -n 'rules/specs.md' CLAUDE.md` gives one line, and it holds `` `docs/specs/**/*` `` |
| C-4 | No record file is a name the ADW pipeline lists as a spec, and every record file has its spec beside it under the same `<n>-<name>.md` | `sed -n '142p' adws/adws-modules/agent.ts`; `ls docs/specs \| grep '^RECORD-'` against `ls docs/specs \| grep '^SPEC-'` |
| C-5 | Each sentence of the four files that states a fact about this repository as it is on this head is true, by a measure; a sentence that was wrong is corrected and its correction is said; a sentence about what is not yet on `main` is under Open | the table of `## Measured before round 1` in the record: nineteen sentences of the four files (B-1, B-4 to B-17, B-20 to B-23), twelve true, five corrected, two open; the corrections under Evidence |
| C-6 | The four files are on the branch in one commit by explicit path, as the lead wrote them; every change to them after that is in a commit whose message says what it changed and why; the branch touches no file but these four, the spec and the record | the command above: the oldest commit names the four files; every commit says its change in its message; no file but the six |
| C-7 | This spec has the headings of the spec template, in the order of the template, and no other heading | `grep -n '^#' docs/specs/SPEC-483-graded-spec-two-files.md` against `grep -n '^#' docs/templates/graded-spec-template.md` |
| C-8 | The record has the headings of the record template, in that order: `Findings`, `Measured before round 1`, one `Round <k>` by round, `Evidence` at the end where a run this piece does not make is written `none` with its reason, and no other heading `(record)` | `grep -n '^#' docs/specs/RECORD-483-graded-spec-two-files.md` against `grep -n '^#' docs/templates/graded-record-template.md`, judged once at the end |
| C-9 | No test is added, and no file under `src/`, `test/`, `tmax-use/`, `bench/`, `bin/`, `adws/` or `scripts/` changes | the files the command above names: none under those folders |
| C-10 | The rule, its two templates and this spec say the same thing: what a spec holds and when it changes, its Status included; what a record holds and when it is written; what a round may bring up to date in it, and the form of the Status of a finding and of the Head; what a round reads; the name of a record file; where a decision stays and where a decided point is marked; the form of a round without a coach; where what was measured goes, before a round and in the round that finds a sentence without a measure; where a finding of another issue goes; the form of a run the piece does not make | `rules/specs.md`, the two templates and this file, read side by side |
| C-11 | The record says for each round its verdict, its findings, its fix and its tokens (bytes / 4): prompt, spec, verdict, coach; and the Head and the Fix of each round name a commit by its sha with its subject `(record)` | the record file, judged once at the end |
| C-12 | The order of the tab says that a round reads the spec whole, the section of the round before and the table of findings, as the issue asks ("Done when") | `grep -n 'carries the spec WHOLE' MANUALS-ORDER.md` (not committed) |
| C-13 | The comment that closes the issue says the size in tokens (bytes / 4) of this spec and of its record, and of `SPEC-469` and `RECORD-469` on the head that lands: the saving is measured and not assumed, as the issue asks ("Done when") `(record)` | the comment on #483, judged once at the end |
| C-14 | The evidence of each criterion can be followed after the landing: it is a file of the branch, a command that holds after the landing, or (for C-12 alone) the order of the tab; none depends on `GRADE/` | the Evidence column of this table |
| C-15 | Every sentence of the three files of the lead that was changed or added after the commit that holds them as the lead wrote them is listed under Evidence in the record, and that list is the diff of that commit and the head `(record)` | the command of C-6 gives that commit; `git diff <that commit> HEAD -- rules/specs.md docs/templates/` against the list under Evidence |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| The files of the row | 4 | The issue #483, "What is written, not yet on main": `rules/specs.md`, the two templates, `CLAUDE.md`; the oldest commit of the branch, by the command above the table of criteria |
| The rows of the table `## Measured before round 1` in the record | 23 | The record; made by a script from the files and from git (`GRADE/483/facts.ts`, not committed) |
| Of them, sentences of the four files that state a fact about this repository | 19 | B-1, B-4 to B-17, B-20 to B-23 |
| Of the sentences, true by a measure | 12 | B-1, B-4 to B-7, B-9 to B-14, B-21 |
| Of the sentences, wrong and corrected | 5 | B-8, B-17, B-20, B-22, B-23 |
| Of the sentences, about what is not on `main`: open | 2 | B-15, B-16 (`rules/specs.md`, "Landing and after") |
| Of them, rows that are not a sentence of the four files, all true | 4 | B-2 and B-3 (the row of `CLAUDE.md` against the rule); B-18 (a sentence of the issue); B-19 (the spec template against the rule) |
| Of them, measured after a round | 4 | B-20 and B-21 after round 1; B-22 after round 2; B-23 after round 3: B-22 and B-23 name their round in the row, the other two in the correction lines under the table |
| The sentences of the files of the lead changed after the commit that holds them as the lead wrote them | 12 | X-1 to X-12 under Evidence in the record, read from the diff |
| The sentences added to the files of the lead | 19 | A-1 to A-19 under Evidence in the record, read from the diff |
| The rows of `CLAUDE.md` that name `rules/specs.md` | 1 | `grep -c 'rules/specs.md' CLAUDE.md` |
| The rows of the table of the path-scoped rules of `CLAUDE.md` | 7 | The lines that start with `` | `rules/ `` between `## Path-Scoped Rules` and the next `## `: 6 on `main` and 1 added |
| The files of `docs/specs/` whose name ends in `.md`, on `main` `9a564b7a` | 434 | `git ls-tree --name-only 9a564b7a docs/specs/`: `SPEC-` 266, `BUG-` 82, `CHORE-` 77, `RECORD-` 5, `FEAT-` 1, no prefix 3 |
| The files of `docs/specs/` the ADW pipeline lists as specs, on `main` `9a564b7a` | 425 | The filter of `adws/adws-modules/agent.ts` line 142 over the 434: 266 + 82 + 77 |
| The record files, on this branch | 6 | The five of `main` and `RECORD-483-graded-spec-two-files.md`: `ls docs/specs \| grep '^RECORD-'` |
| The headings of the spec template and of the record template | 8 and 5 | `grep -c '^#' docs/templates/graded-spec-template.md docs/templates/graded-record-template.md` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1** `rules/specs.md`, "Landing and after": "the spec then carries the id of the run" when
  the ledger of RFC-056 lands. The issue and the order do not say it: it is the sentence of the
  lead. The ledger is on no branch this tab read: no file of it is in `docs/rfcs/` on this head,
  and two branches carry its name (`rfc056-p2-opt-in`, `rfc056-purescript-adw`), which this tab
  does not read. (a) leave the sentence; (b) strike it until the ledger lands. Recommended: (a).
  State: DECIDED 2026-12-17: "Leave it (Recommended)".
- **Q-2** The same section: the ledger of RFC-056 is not on `main`, so "when the ledger of RFC-056
  lands, the record moves to the run workspace `agents/<adw-id>/`" cannot be measured on this head.
  Recommended: leave (the issue says the same). State: open.
- **Q-3** At the cap of three rounds (8, 8 and 8 on 2026-12-16): what becomes of the piece. (a)
  one round more, on the fix of round 3; (b) land it at 8: the findings of round 3 fixed with no
  new round, the full checks run, a note on the landing; (c) leave it stopped. Recommended: (a).
  State: DECIDED 2026-12-17: "Land it at 8".

## Out of this piece

- One file of `docs/specs/` has a prefix the ADW pipeline does not list (`FEAT-`), and three have
  no prefix. No issue.
- The two older templates, `docs/templates/spec-template.md` and `spec-template-generic.md`, are
  named by no tracked file outside their folder. The issue says they are not changed here.
- The four record files of `main` written before this rule (`RECORD-469`, `RECORD-490`,
  `RECORD-495`, `RECORD-RFC054`) carry at their third line the sentence the template no longer
  has ("One line is added after each round"). The rule leaves a spec written before it, and its
  record, as they are.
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
