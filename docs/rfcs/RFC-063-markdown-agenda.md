# RFC-063: a markdown agenda — tasks by frontmatter and tags, an aggregated live view

**Status:** PROPOSED on 2026-12-21 at 18:04 (the clock was read at 18:03). Proposed by the lead, at the word of the
user ("prototype the syntax files and open an rfc"). The syntax direction is the user's: **frontmatter and tags
(`#todo #completed #next`), not org-style keywords**. **Tracking issues:** to be filed per piece on acceptance.
Related: #691 (the buffer index), #811 (the agents list), #690 (the heading list and its preview).

## 0. Summary

An org-agenda-like view over the markdown files of the journal: tasks carry their state in **tags** (`#todo`, `#next`,
`#completed`) on checkbox lines, and their dates in **inline fields** (`[due:: 2026-12-24]`) or **frontmatter**; a
scanner reads a set of files from disk and an `*Agenda*` view aggregates the entries by day — overdue, today, this
week, next — and rebuilds live as the files change (including changes made by coding agents working in terminals).

## Decisions of the user (the trail)

| When | The word of the user | What it fixes |
|---|---|---|
| 2026-12-21 at about 15:45 | "What is the gap for a 'markdown agenda' in the vein of 'org-agenda' but for our markdown foundation. This way markdown files can be updated and an 'org-agenda'-like view would show current updates as these processes update the files" | The feature; the LIVE updates are named in the first ask |
| 2026-12-21 at about 18:02 | "prototype the syntax files and open an rfc. I was thinking the system can be more based on frontmatter and tags rather than keywords i.e. '#todo #completed #next etc'" | The syntax direction: tags and frontmatter, NOT heading keywords |

## 1. The syntax, prototyped

Three variants, each in a file under `examples/agenda/` beside this RFC. The user picks one (or a mix); the scanner
implements the picked one.

### Variant 1 — tags on checkbox lines (RECOMMENDED; the daily-note shape)

File: `examples/agenda/daily-2026-12-21.md` — the shape of a daily note as they exist today.

```markdown
## Tasks

- [ ] fix the parser crash on lambdas #todo #tmax [due:: 2026-12-24]
- [ ] call the bank #next [sch:: 2026-12-22]
- [x] write the agenda RFC #completed [closed:: 2026-12-21]
- [ ] read the paper #todo
```

- The **state** is a tag on the line: `#todo`, `#next`, `#doing`, `#completed`, `#cancelled`. A bare `- [ ]` with no
  state tag counts as `#todo` (the common markdown shape must keep working).
- The **dates** are inline fields in the Obsidian-dataview shape: `[due:: YYYY-MM-DD]`, `[sch:: YYYY-MM-DD]`,
  `[closed:: YYYY-MM-DD]`. ISO dates compare correctly as strings.
- Tags after `#` can carry a scope: `#tmax`, `#work` — the agenda can filter by them.
- Toggling the checkbox (`markdown-toggle-checkbox`) works unchanged; the state tag is not touched by the toggle
  (a toggle to `[x]` without `#completed` is flagged by the scanner as INCONSISTENT — see §3).

### Variant 2 — frontmatter (the note-as-task shape)

File: `examples/agenda/project-note.md` — a whole note that is one task.

```markdown
---
status: next
due: 2026-12-28
tags: [tmax, writing]
---
# Write the completion prototype
```

- Note-level state and dates in YAML frontmatter. Good for project notes; heavy for daily tasks.

### Variant 3 — the hybrid (both read by one scanner)

The scanner reads V1 rows everywhere and V2 notes everywhere; the agenda shows both, distinguished by an icon. The
recommendation: **implement V1 first, V2 second** — the daily notes hold most tasks, and V2 is one more reader over
the same aggregator.

## 2. The state flow

`#todo` → `#next` → `#doing` → `#completed`; `#cancelled` beside. No keyword in the heading, no state machine enforced
by the editor — the tags are plain text the person (or an agent) edits. The agenda view offers the transitions as
keys on a row (`t` cycle, or a small menu): each transition edits the line's tag in the source file.

## 3. The scanner (the new primitive, in the #811 class)

`markdown-scan-tasks <files-or-folders>` → entries of `{ file, line, state, due, sch, closed, tags, text, level }`:

- reads FILES FROM DISK (no buffers opened), a set the user configures (default: the journal folder, recursive, `.md`);
- one entry per checkbox line (V1) and per frontmatter note (V2);
- flags INCONSISTENT rows (`[x]` with `#todo`, a `#completed` with no `[closed::]`) — shown in the agenda, never
  silently fixed;
- **cost measured before it is kept**: the full journal of the user is 21+ files; the scan should be a few
  milliseconds (a line regex per file). The M-7 trap of #690 (per-row work on every key) applies to the agenda view's
  rendering too: the rows are built once per rebuild, never per key.

## 4. The `*Agenda*` view

A `special` buffer in the `*Dired*`/`*Stagehand*` family, rebuilt on `g` and on a timer (piece 4):

```
Overdue
  [ ] fix the parser crash on lambdas        due 12-24   daily-2026-12-21.md:14  #todo #tmax
Today (2026-12-21)
  [ ] call the bank                          sch 12-22   daily-2026-12-21.md:15  #next
Next
  [ ] read the paper                                     daily-2026-12-21.md:17  #todo
Note tasks
  □ Write the completion prototype           due 12-28   project-note.md         #next
```

- Enter jumps to the source line (the preview pattern of #690 applies); `t` on a row toggles the checkbox IN THE FILE;
  the state keys edit the state tag in the file.
- **Live** (the word of the user in the first ask): a file-watch primitive (or mtime polling first) rebuilds the view
  when a scanned file changes — including when a coding agent edits the journal from a terminal. This connects to
  #811: the agents' work lands in the journal and the agenda is its readable trace.

## 5. The pieces (each graded, in the order of build)

1. The scanner primitive + its tests (the syntax of the picked variant frozen first).
2. The `*Agenda*` view, static rebuild on `g`.
3. Live refresh (mtime polling; a file-watch primitive as its own piece if wanted).
4. Writing back from the view (toggle, state transitions).

## 6. Alternatives considered

| Alternative | Why not the recommendation |
|---|---|
| org-style heading keywords (`# TODO fix the parser`) | refused by the user: tags and frontmatter, not keywords |
| Emoji markers (Obsidian Tasks' 📅) | not greppable by word, harder to type and to read in a plain diff |
| A database of tasks outside the files | the files are the truth; the agenda is a view (the user's foundation is markdown) |
| A sidebar pane | the user refused a sidebar for the agents list (#811); the same holds here |

## 7. Open questions

- **The variant** (V1 recommended; V2 as the second reader or dropped).
- **The date fields' exact spelling** (`[due:: ]` dataview-style is recommended; alternatives `@due(...)`, `due:2026-12-24`).
- **The command and the key** (`markdown-agenda`; the key proposed by the tab against the which-key census).
- **The folder set** the scanner reads by default (the journal folder recommended).

## 8. Out of scope

Recurring tasks (org's repeaters); a sync with external calendars; the agents dashboard (#811's list covers the
agents themselves); acting on a row beyond jump/toggle/state (#702).

## 9. Related

#691, #690, #811, #813, #702; RFC-059 (the terminals the agents run in).
### Variant 4 — headline tasks (the org shape, in markdown) — ADDED 18:09

File: `examples/agenda/headline-tasks.md` — a heading IS the task; its state tag sits on the heading line:

```markdown
## #next Write the renderer spike #tmax [due:: 2026-12-24]
Notes on the spike.

### #todo measure the gathering cost first
```

- The state tag on the heading line (`#next`, `#todo`, `#completed`) makes the heading a task; sub-headings are its
  SUBTASKS — the hierarchy is the project tree, for free.
- Dates as the same inline fields (`[due:: ]`), scopes as tags.
- What it gives: the org-agenda grouping BY HIERARCHY (a parent task holds its children); folding; and the #691 index
  already reads headings (name, line, level, children) — the scanner reuses that shape for the buffer case and scans
  files from disk for the file case.
- What it costs: tasks spread across project notes instead of concentrating in dailies; a heading that only ORGANISES
  (no state tag) is not a task — the state tag is the discriminator.

**The scanner reads ALL of V1, V2 and V4** — the recommendation of this RFC after the user's question. org itself
treats any heading as a potential task; the markdown mapping keeps that: a heading with a state tag is a task; a
checkbox line with a state tag is a task; a note with frontmatter state is a task. The agenda aggregates all three.
