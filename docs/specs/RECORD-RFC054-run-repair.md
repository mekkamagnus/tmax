# RECORD-RFC054-run-repair — the record of the run of the repair of the run of RFC-054 (#446, #447, #449, #450, #451)

The history of the rounds of `SPEC-RFC054-run-repair.md`. One line is added after each round; nothing
that is written is reworded. A correction is a new line that says what it corrects. This file is
never read whole in a round: a round reads the spec, the section of the round before, and the
table of findings. Rule: `rules/specs.md`.

## Before round 1

What the spec held of history, MOVED here on 2026-12-15 by the commit that made this file: no word
of it is changed. The decision of the user on the nine points is in the spec ("Decisions of the
user"); the runs that follow are judged from these lines at the end.

### The questions for the user 1 (as the spec said it on 2026-12-14, before the answer)

A point under Open is not a finding. "Asks" marks a point whose answer changes what the code or the text must be: it is put to the user before round 1 (`RFC054: QUESTIONS FOR THE USER 1`, 2026-12-14 21:52 CST). While the answer waits, each of them is BUILT AS ITS FIRST OPTION on this branch; if the user chooses otherwise, what was built is put back. Built so: O-1 and O-2 (`wire-window-449`: the frame of a client is the frame of the capture on every row; the filler of a short buffer), O-3 and O-4 (the rows M7 and M10 of the RFC), O-5 (nothing to change), O-6 (`help-escape`, a row in `help-search-451`), O-12 (a row in `help-faces-446`, `help-page-faces`). Not built here, by their own first option: O-16 and O-20 (a piece apart).

2026-12-15: the user answered "All nine (a)". Nothing that was built as a first option was put back.

### What the branch holds (as the spec said it on 2026-12-14)

Three commits on `main`, each verified at its own tree (its tests, `typecheck:src` and `typecheck:test`):

1. `1885b389` — the descriptions and the rules that hold them (#447): 53 files.
2. `bfe9eeb8` — the help pages, their faces, their text and the search (#446, #450, #451): 23 files.
3. `11f39dff` — the window on the wire, the order of the keys of a client, the terminal of a frame: 18 files.

`src/tlisp/core/commands/describe.tlisp` is in two steps: its descriptions in the first commit (55 hunks), the repairs of its pages in the second.

### The runs before round 1 (as the spec said of them on 2026-12-14)

What the spec said: "The criteria X-1 and X-2 ask for the record of a run: they are judged once, in the chain of the end." The bullets, as the spec held them:

- **X-3** `typecheck:src`, `typecheck:test` and `typecheck` exit 0 on the head. MET at `11f39dff`.
- **X-4** the focused files at the head, one at a time: 30 files, 491 pass, 0 fail; and the two tests `main` added that read the descriptions: `format-434` (27), `tlisp-reference-469` (11). MET at `11f39dff`.
- **X-4b** the broader check after the rebase, with the first options built: the 234 files that read a page, a description, the wire, a client or a server, one at a time (2026-12-14, the tree of `e769f61d`) — 4727 pass, 12 fail in 10 files. Two rows pinned the size of the window and are read again in `058288a5` (`reconnect-ladder`: 49 rows served; `search-face-422` S-7: the matches of 13 rows), each file green alone after. The other eight files fail on `main` `fbee7efa` itself, with the same rows (below). MET at `058288a5`.
- **X-5** no run touched the sockets of the user. MET: every run of this repair under a private socket, home and temp folder; `/tmp/tmax-501` was empty and last changed on 2026-12-10 before the runs and after them.

"(below)" in X-4b is the section "Baseline failures (not chased)" of the spec.

2026-12-15, a line added on X-5 (from the handoff of 2026-12-14 23:40): `/tmp/tmax-501`, the folder of the standard socket of the user, was an empty folder at 21:00 on 2026-12-14 and did not exist at 22:45 nor at 23:35, after the broader check of X-4b had begun. No command of this tab names it and no log of the runs of this tab mentions it; every run of this repair was under a private socket, a private temp folder and a private HOME. The cause is not established. The sentence of X-5 above was read before 21:00.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| (none before round 1) | | | | | |
