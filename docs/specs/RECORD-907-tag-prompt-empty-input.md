# RECORD-907 — the record of the run of the datatable: the prompt of the tags — an empty input shows the whole list again; Enter on an empty input cancels; the row `none`; Tab toggles (#907)

The history of the rounds of `SPEC-907-tag-prompt-empty-input.md`. A section is added after each round, and
a line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| (none before round 1) | | | | | |

## Measured before round 1

What was measured to write the spec, on main `ebe5516d5` (the worktree clean, 2026-12-26 from 14:00).
One line by measure: what was measured, by what command, what was observed. A sentence that a round
finds without a measure is measured in that round: its row joins this section and names the round.
A row is not changed. The probes are under `GRADE/907/probes/` and their logs under `GRADE/907/logs/`
(not committed); every run went through `scripts/run-bounded.ts` by `GRADE/907/one-here.ts`, with a
private HOME, TMPDIR and socket. The lock of the machine was held by `COMP905` (its chain of the end,
taken 13:33:47) when the first probe ran; one file is not heavy and no lock was taken.

- **M-1 — the file of the user, read and copied, never written** (2026-12-26 at 14:06:42, the clock
  read first). `~/Documents/md-journal/tmax-task.md`: 15,631 bytes, modified 14:01:05, its sha256
  beginning `3b92466e5f87dac7`; copied with `cp -p` to
  `~/.cache/tmax-tabs/work-907-tag-prompt/user-file/tmax-task-2026-12-26.md` and compared with `cmp`
  (equal). `wc -l` 330; `rg -c '^#{1,6} '` 86 headings; 76 carry one of `todo next doing parked
  landed` as a tag; `rg -o '#[A-Za-z0-9_-]+' | sort -u | wc -l` 83 distinct words after a hash, among
  them the numbers of issues (`#839`, `#911`, …) and the scope tags `tmax` and `word`; `rg -c
  '#none\b'` 0: no heading carries `none` as a tag. The file is LIVING (the lead works in it): a count
  of it names the hour of its copy. How many tags the VIEW knows on it is read at the head (C-13).
- **M-2 — what the prompt of the tags does today, in an editor of the process** (`GRADE/907/probes/
  measure-main.test.ts`; the log `GRADE/907/logs/measure-main-7.log`, its lines `M-2…`). The fixture is
  that of the rows of #900 (two files, seven tasks; the view knows `todo next doing completed
  cancelled tmax errand learning`), the first task `## fix the parser crash #todo #tmax`. Observed:
  1. (M-2a) The table for `""`: `whole-list` false, no candidate. For `" "`: `whole-list` true, the
     eight tags, each value ` todo` and the like. For `"todo ta"`: one candidate, `tmax`, its value
     `todo tmax`; for `"no"`, `"none"`, `"non"`: none.
  2. (M-2a) `markdown-datatable-parse-tags`: `""` → `("ok" ())`; `"  "` → `("ok" ())`; `"none"` →
     `("ok" ("none"))`; `"#none"` → `("ok" ("none"))`; `"todo none"` → `("ok" ("todo" "none"))`;
     `"NONE"` → `("ok" ("NONE"))`. Today `none` is a tag as any new word.
  3. (M-2b) `t`: the input `todo tmax`, the selection `-1`, eight candidates, `total-count` 0; the
     message on the line of the prompt `0/8`; no row marked in the view. One Backspace at a time:
     `todo tma` (one candidate `tmax`, the cursor on it, `1/1`), `todo tm`, `todo t` (four
     candidates, `1/4`), `todo ` (eight, `-1`, `0/8`), `todo` (eight, `-1`), `tod` (one, `0`,
     `1/1`), `to`, `t` (four), **`""`: no candidate, the selection `-1`, `No match`.** A blank typed
     over the empty input: the eight tags are back, their values ` todo` …; the blank erased: none
     again. `Tab` and `Down` with the input empty: nothing changes. **So the list closes when the
     input becomes empty and nothing is offered until a character is typed again.**
  4. (M-2c) A blank typed over the empty input (the whole list under it), `Up` to no row, Enter: the
     question of a heading with no state tag opens (`No state tag: the heading is no task any more and
     leaves the view. y writes it; anything else changes nothing: `); nothing is written before `y`;
     `y` and Enter: the line on the disk is `## fix the parser crash`, the view holds six tasks, the
     history `(" ")`. (M-2c2) `g`, `t` on the task the cursor fell to (`todo learning`), nine
     Backspace, Enter: `todo` is written to that heading and kept in the history. The steps `t`,
     Backspace … Enter on an input that is EMPTY were not driven as such in the process: Enter on
     the blank alone (step 4) is the same door, and M-3 holds the empty input in the real client.
  5. (M-2d) `t`, `Down` seven times, `Tab`: the input `todo tmax errand` (a tag not in the input is
     added). `Down`, `Tab` on `todo`, a tag already in the input: the input `todo tmax errand todo` —
     **Tab adds it again**; Enter writes `## fix the parser crash #todo #tmax #errand` (a word given
     twice is written once). `todo tmax ta`: one candidate, `tmax`, under the cursor; Enter on it
     writes the tags the heading already has. No candidate carries an annotation: the table answers
     `""` for every row, and nothing tells a tag already in the input from the others.
  6. (M-2e) `g`, `t`, nine Backspace, `none` typed: no candidate, `No match`, the selection `-1`;
     Enter: the question of no state tag opens (the answer `none` alone would make the heading no
     task). On main the word is a tag: `y` would write `## fix the parser crash #none`.
  7. (M-2f) Two rows marked (`j`, `x`, `j`, `x`: `read the chapter #todo #learning` and
     `call the bank #next #errand`, which share no tag): the first line of the view `Marked: 2
     rows`; `t`: the prompt `Tags of 2 rows (2 files not open in the editor: no undo): `, the input
     `""`, **no candidate, `No match`**; Escape: the first line of the view still `Marked: 2 rows`.
- **M-3 — the same in a REAL client** (`GRADE/907/probes/measure-main-client.test.ts`; the log
  `GRADE/907/logs/measure-main-client-1.log`; a daemon of the probe on a socket of its own under a
  private HOME, the client in a pseudo-terminal of 100 x 30; each step read once the screen stopped
  changing; the screens are in `GRADE/907/logs/measure-main-client.txt`, each row with the codes of
  its runs). Observed:
  1. At `t`, before a key: the line of the prompt on the row 20, `Tags (1 file not open in the
     editor: no undo): todo tmax` and `0/8` at its right end; the eight tags on the rows 21 to 28,
     each with no code (no face); the status line on the row 29. No row is marked.
  2. After nine Backspace: **the list is gone**; the line of the prompt has moved down to the row
     28, `Tags (1 file not open in the editor: no undo):` and `No match` at its right end. `Down`
     and `Tab`: the screen does not change.
  3. Enter: the prompt closes (the screen of the question was not read: the printer of the probe
     looks for a line that begins `Tags` or `No state tag`, and the question of the confirm is drawn
     otherwise; M-2, step 4, holds it in the process). Escape: back in the view.
  4. `t` again, `Down`: the row `todo` carries the background `48;5;21` (the blue of a selected row)
     and the message reads `1/8`. `Tab` on `todo`: the input `todo tmax todo` — the tag is added
     again; the cursor on no row.
  5. The look of an annotated row, read on the prompt of the refile (`R`): `daily.md` then two blanks
     and `not open: no undo`, on the same row, with no code on either run in this capture. So the
     mark of this piece will stand two blanks after the tag, on the row (Q-10 (a)).
- **M-4 — whether the annotation a table writes on a candidate is kept through the session**
  (`GRADE/907/probes/measure-annotator.test.ts`; the log `GRADE/907/logs/measure-annotator-3.log`).
  A table of the probe writes `MARK` as the annotation of its candidate; asked through
  `editor/completion/completion-all-completions`: under a category with no annotator (`probe-907-none`)
  the annotation is `""`; under `markdown-datatable-tags` (no annotator on main) `""`; under
  `markdown-datatable-refile` (its annotator) `not open: no undo`. So **a table's own annotation is
  overwritten by marginalia unless an annotator of its category answers it**
  (`src/tlisp/core/completion/marginalia.tlisp`, `marginalia-annotate-candidate`; the lesson of
  fikra/skills in `docs/learnings.md`). The annotator of the refile, asked by hand with a candidate
  that carries an extra key, reads its extra key (`kept`): a candidate keeps the keys a table gives it.
  The keys of a candidate of the tags today: `value display annotation spans annotation-spans`. Two
  facts of the interpreter, for the door: `hashmap-get` of a key a hashmap does not hold answers nil
  (`or` falls to the next); `hashmap-set` of nil KEEPS the key in `hashmap-keys`, and `member` over
  the keys tells it; an empty string held is TRUTHY (`(or "" "fell")` answers `""`). So the door may
  read the `insert` of a candidate with `or` alone: a candidate without the key, or with nil held,
  takes its value, and an `insert` that is the empty string (a tag toggled off an input of one word)
  stays the empty string.
- **M-5 — the census, read on main `ebe5516d5` at 14:22** (the searches of the spec, run as
  written): the functions of the module 222; its variables 26; the functions of vertico 12; the
  tables that answer `list-from-start` 3; the keys of the view 24; the `(interactive)` of the module
  12; the calls of `marginalia-register-annotator` under `src/tlisp` 6 (8 lines with the export and
  the definition); the frozen list of the markdown functions 390 lines; the callables of the editor
  1833 (`test/unit/tlisp-repl-393.test.ts`, its row of the count); the rows of #860 51, of #900 31,
  of #852 24. The files that name the functions of the prompt of the tags: `test/unit/
  markdown-datatable-860.test.ts`, `test/unit/markdown-datatable-900.test.ts`,
  `test/unit/markdown-datatable-862.test.ts`, `test/unit/tlisp-repl-393.test.ts` and
  `test/unit/command-docstrings-429.test.ts`; the playbooks `tmax-use/tests/datatable-860.tmax-use.ts`
  (192 lines; its lines 123 to 132: the empty answer that asked) and `tmax-use/tests/
  datatable-900.tmax-use.ts` (203 lines; its line 193: Tab ADDS the tag as the next word).
- **M-6 — what the first probes of this tab got wrong, that nothing they printed is used where it
  was wrong.** (1) `perl -0pi -e` with `$/` in the replacement text: under `-0` the record separator
  is the NUL byte, and `$/` in a replacement became ONE RAW NUL in the probe (`rg` then took the file
  for a binary one: "found \0 byte around offset 13224"); found with `od -c`, put back by a Bun
  script that refused any other state (`GRADE/907/fix-nul.ts`), and `GRADE/907/no-control-bytes.ts`
  reads every probe of this tab before it runs. (2) The labels of the steps of M-2b said 4 to 9 for six
  Backspace: read as three swallowed keys for a quarter of an hour; the probe
  `probe-backspace.test.ts` (`logs/probe-backspace-5.log`) measured that one Backspace deletes one
  character in five setups, and the labels were wrong, not the editor. (3) The first printer of the
  real client took the first frame where the input held no `todo`, which was a frame between two keys
  (`tod`, then `to`): a screen is read once it STOPS changing. (4) The question of the confirm is not
  found by a line that begins with its words: it was read in the process alone. The logs of the
  wrong runs are kept (`measure-main.log` to `measure-main-6.log`, `probe-backspace.log` to `-4`): a
  log is never written over.

## Round 1 — <date>

(not yet)

## Evidence (written once, at the end)

The criteria marked `(record)` in the spec are judged from these lines. A run this piece does not
make is written `none`, with its reason in a clause.

- **Full unit suite:** (not yet)
- **Sweep:** (not yet)
- **Mutations:** (not yet)
- **Typechecks:** (not yet)
- **Landing:** (not yet)
