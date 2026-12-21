# RFC-063: a markdown agenda — tasks by frontmatter and tags, an aggregated live view

**Status:** PROPOSED on 2026-12-21 at 18:04 (the clock was read at 18:03). Proposed by the lead, at the word of the
user ("prototype the syntax files and open an rfc"). The syntax direction is the user's: **frontmatter and tags
(`#todo #completed #next`), not org-style keywords**. **Tracking issues:** to be filed per piece on acceptance.
Related: #691 (the buffer index), #811 (the agents list), #690 (the heading list and its preview).

## 0. Summary

An org-agenda-like view over the markdown files of the journal. **The shape that stands is the one of §11** (the last
word of the user): a task is a **heading** whose tag list holds a **state tag** (`#todo`, `#next`, `#completed`…); its
dates stand on `Due:` / `Sch:` / `Closed:` lines **right under the headline**, as org's planning line does; checkboxes
are never tasks. A scanner reads a set of files from disk and an `*Agenda*` view aggregates the entries by day —
overdue, today, this week, next — and rebuilds live as the files change (including changes made by coding agents
working in terminals).

**Read §10 and §11 first.** §1 to §9 are the first draft and keep the history of the variants: where they disagree
with §10 and §11 (checkbox tasks, the inline fields `[due:: ]`), §10 and §11 win.

## Decisions of the user (the trail)

| When | The word of the user | What it fixes |
|---|---|---|
| 2026-12-21 at about 15:45 | "What is the gap for a 'markdown agenda' in the vein of 'org-agenda' but for our markdown foundation. This way markdown files can be updated and an 'org-agenda'-like view would show current updates as these processes update the files" | The feature; the LIVE updates are named in the first ask |
| 2026-12-21 at about 18:02 | "prototype the syntax files and open an rfc. I was thinking the system can be more based on frontmatter and tags rather than keywords i.e. '#todo #completed #next etc'" | The syntax direction: tags and frontmatter, NOT heading keywords |
| 2026-12-21 at about 18:40 | "I see the headlines looking like '## Something Something #todo #other-tags #etc': if the keyword is found in the list of tags then it just applies to the agenda parsing" | §10: one rule, the tag list of the line |
| 2026-12-21 at about 18:57 | "true checkboxes shouldn't count. Also let's keep the date below the headline like in org-mode." | §11: headings only; the dates on the lines under the headline |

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

*(Rewritten after §10 and §11.)*

- **The note-as-task of Variant 2** (a whole note with `status:` in its frontmatter): kept as a second reader, or
  dropped? Recommended: later, only if a note that is not a heading task is ever wanted.
- **The spelling of the date words**: `Due:` / `Sch:` / `Closed:` (the org planning line, shortened) is recommended;
  the alternative is the full org words `Deadline:` / `Scheduled:`. To be measured in the user's own files.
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

## 10. The rule of the tags (the word of the user, 2026-12-21 at about 18:40) — THE TAGS ARE THE TASKS

> "I see the headlines looking like '## Something Something #todo #other-tags #etc': if the keyword is found in the
> list of tags then it just applies to the agenda parsing."

This is the rule the scanner keeps, and it simplifies §1: **there is ONE syntax, the tag list.**

### 10.1 The rule

A line (a heading or a checkbox line) carries any number of tags. **If one of the STATE tags is among them, the
line is a task for the agenda; if none is, the line is not a task and the agenda ignores it.** The state tag can
stand anywhere in the tag list, in any order, beside tags of scope (`#tmax`, `#work`):

```markdown
## Something Something #todo #other-tags #etc
## Write the renderer spike #tmax #next [due:: 2026-12-24]
### a heading that only organises          ← no state tag: not a task
- [ ] call the bank #next [sch:: 2026-12-22]
- [x] a checkbox with no state tag         ← a checkbox, not an agenda task (see 10.3)
```

- **The state tags** (the list is the user's, settable): `#todo`, `#next`, `#doing`, `#completed`, `#cancelled`.
- **A tag is a word after `#`** at the end of a word boundary: `#todo` is a tag; `#todolist` is not; a `#` that
  starts a heading (`## `) is the heading mark, not a tag; a `#` inside a word (`C#`, `issue#12`) is not a tag.
- **Everything else on the line is the task's text.** The scanner strips the tags and the fields; what remains is
  the name of the task.
- **Dates are the same kind of thing**: an inline field `[due:: 2026-12-24]` anywhere on the line; a note's
  frontmatter dates apply to a heading task under it (see 10.2).

### 10.2 Where the tags stand

| On a heading | the task is the heading; its sub-headings with a state tag are its subtasks (level + 1); the text
|---|---|
| On a checkbox line | the task is that line; the toggle of the checkbox does not change the tags |
| In the frontmatter | the note is one task when `status:` is a state (`status: next`); its headings with tags are tasks too |

### 10.3 One open point (the tab posts it with its recommended option)

**A checkbox line with no state tag.** By the rule it is NOT an agenda task. Recommended: keep the rule strict
(a bare `- [ ]` is a checkbox the way it is today; the agenda shows it only if a state tag is added) — so the
journal's existing checkboxes do not flood the agenda, and "add it to the agenda" is always one tag.

### 10.4 What this replaces

§1's three variants and V4 were ways of asking where the state lives. With §10 the answer is: in the tag list,
wherever the line is. The example files (`examples/agenda/`) are updated to this one syntax.

## 11. Two corrections (the word of the user, 2026-12-21 at about 19:00) — no checkboxes; the dates BELOW the headline

> "true checkboxes shouldn't count. Also let's keep the date below the headline like in org-mode."

### 11.1 Checkboxes are never agenda tasks

A checkbox line (`- [ ]`, `- [x]`) is NOT read by the agenda scanner, state tag or not. It stays what it is today: a
checkbox. **The agenda reads headings only.** §10.3 is closed by this (not "strict by default": never).

```markdown
- [ ] call the bank #next          ← a checkbox with a tag: still NOT an agenda task
## Call the bank #next             ← an agenda task
```

### 11.2 The dates stand on their own line, right under the headline

Org's **planning line** (`DEADLINE:`, `SCHEDULED:`) stands on the line immediately after the headline. The markdown
form keeps that place and that order, with the tags' spelling:

```markdown
## Write the renderer spike #next #tmax
Due: 2026-12-24
Sch: 2026-12-22

### a subtask #todo
Due: 2026-12-26

## file the issue #completed
Closed: 2026-12-21
```

- The line of the headline holds the **state tag** and the **scope tags**; the lines right under it hold the **dates**.
- A date line is `Word: YYYY-MM-DD` (or `Word: <ISO timestamp>`), capitalized, one date by line. The words:
  `Due`, `Sch` (scheduled: when the work starts), `Closed`.
- The scanner attaches a date line to the nearest heading above it, until the next heading; a date line under no
  heading is ignored.
- The inline form `[due:: 2026-12-24]` of the first examples is WITHDRAWN: one place for the dates, the org place.

### 11.3 The question of the user: is frontmatter under a heading a convention?

**No.** Read in the sources (pandoc's manual; the rules of CommonMark; Obsidian's Properties):

| Tool | Where a YAML block may stand | What a block under a heading means |
|---|---|---|
| pandoc (`yaml_metadata_block`) | anywhere in the file, if preceded by a blank line | its fields join the **document's** metadata — they are NOT the properties of the heading above; two blocks that set one field: the last wins |
| CommonMark, GFM (GitHub) | the **beginning of the file only**, one block | a block lower in the file is a thematic break and plain text, not metadata |
| Jekyll, Hugo, Obsidian "Properties" | the top of the file (Obsidian shows it as the note's properties panel) | a block under a heading is shown as text; nothing reads it |

So a `---` block under a heading **renders as an odd horizontal rule with text** in most viewers, and **no tool
attaches its fields to that heading**. That is why §11.2 uses org's plain planning line: visible everywhere,
harmless in any renderer, one heading away from its task.

The frontmatter of a NOTE (the top of the file) stays what it is: the note's own properties (`tags`, `due` for the
whole note) — read by the tools that already read it; the agenda may use a note's `tags` as inherited scope.

### 11.4 What this replaces

The variants of §1 and the "where the tags stand" table of §10.2 are reduced to ONE shape:

| Part of a task | Where it stands |
|---|---|
| That it is a task, and its state | the state tag on the heading line |
| Its scope | the other tags on the heading line |
| Its dates | the `Due:` / `Sch:` / `Closed:` lines under the heading |
| Its text | the heading, without the tags |
| Its subtasks | the headings under it that carry a state tag |

The examples in `examples/agenda/` are rewritten to this shape.

## 12. The first piece is narrowed (the word of the user, 2026-12-21 at about 19:16) — THE HEADLINES ONLY

> "For now let's focus on the tags and headline showing in agenda view. Due Date Sch we can work on later. I want
> just enough to see the current state of headlines that have the keyword tags"

**Piece 1 is now: the agenda view shows the headlines that carry a state tag. Nothing else.**

### 12.1 In the piece

- The scanner reads the files of a folder set **from disk** (default: the journal folder; set by the user). A
  **heading** is a task when one of the state tags is in its tag list (§10.1; §11.1).
- The command `markdown-agenda` opens the special buffer `*Agenda*`, in the family of `*Stagehand*` and `*Dired*`.
  **No key is bound in this piece** (the key is measured in a real client first, §12.3).
- **The rows are grouped by STATE**, since there are no dates yet: `Todo`, `Next`, `Doing`; `Completed` and
  `Cancelled` come last. A subtask (a task heading under a task heading) is shown indented under its parent. A
  heading without a state tag is not shown and does not break the tree: a task under it is shown at its own level.
- A row shows: the state, the other tags, the file and the line, and the text of the heading without its tags.
- `Enter` on a row jumps to that heading in its file. `g` rebuilds the view.
- The editor logic is T-Lisp (the rule of the architecture); a TypeScript builtin is added only where no T-Lisp
  function can read a folder's files, and it is small and tested.

### 12.2 Not in the piece (each is its own piece later)

The dates (`Due:`, `Sch:`, `Closed:`) and the grouping by day; the live refresh; writing back from the view
(toggle, state changes); the note-as-task reader; a key binding.

### 12.3 Open points of the piece (the tab posts them with its recommended option and goes on)

- **The key**: recommended, none in this piece; `SPC m a` or `SPC x a`-family candidates measured later in a real
  client against the which-key census.
- **Files that are open in the editor with unsaved changes**: the scanner reads from disk, so a heading typed and not
  saved is not in the view until it is saved. Recommended: say so in the first line of the view when a scanned file
  has an unsaved buffer.
