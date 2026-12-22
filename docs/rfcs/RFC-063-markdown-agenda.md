# RFC-063: the Markdown Datatable — a database of the headings of the Markdown files, its query and its views (the todo list and the agenda are its first two views)

**Status:** PROPOSED on 2026-12-21 at 18:04; MERGED by PR #817 at b3caa41e; section 13 (the views) added on 2026-12-22 at 19:27, proposed by a second PR. Proposed by the lead, at the word of the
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

## 13. The views: one flat default, every other view built from the tags (the word of the user, 2026-12-22 at about 19:10 to 19:24)

> "This looks good for a default. Keep this as the default global todo."
> "In the case of showing the state of issues we would need a block view that could filter and show headings by tags right?"
> "3 but let each piece land separately so that I can use it as things land. The minibuffer and global todo view is most
> valuable right now. Really any view can be built just from the tags. Also proper presentation of spacing is important.
> Put the current layout that is in tmax-main in the rfc as a mockup. Check emacs .el files for insight on how to implement
> the filtering but if you have a better way I'm also open to that."

### 13.1 The principle: the tags are the query language

**Every view is a filter over the headings by their tags.** The scanner of piece 1 (#826) already returns, for each
heading, `{ file, line, state, tags, text, level }`. A view is:

```
rows   = every task heading in the folder set
filtered by   a match string over tags, states and files (§13.4)
sorted by     a sort strategy (§13.3)
laid out by   ONE line format (§13.5)
grouped into  blocks, or not: the default view has NO blocks (§13.2)
```

So the flat default, a tag filter and a block view are the same function with three different arguments. No view
has code of its own.

### 13.2 The default view: the flat global TODO list

`M-x markdown-agenda` opens **one list of every task heading, with no headers and no rules between the states** —
org's global TODO list (`org-agenda t`): the state rides on each line, and the sort puts the states together in
the order of the flow, so the grouping is seen through colour and adjacency, not through a header line.

**The mockup** (the screen the user approved in the editor on 2026-12-22, 100 columns; the colours of the
state words are noted under it):

```
*Agenda* - all open tasks (12)          sorted: state, then file
One list, every open task in the journal folder - org's global TODO list (t).
The state rides on each line, in a 9-column band; tags flush right.
────────────────────────────────────────────────────────────────────────────────────────────────────
  TODO      Task_Diary:     look at the broken restore on the test box                      :tmax:
  TODO      Task_Diary:     answer Pierre about the talk
  TODO      Task_Diary:     call the bank                                                 :errand:
  TODO      agenda-demo:    file the agenda notes
  NEXT      tmax:           Write the renderer spike                                        :tmax:
  NEXT      tmax:           measure the gathering cost first                                :tmax:
  NEXT      capoeira:       practise the ged before Tuesday                             :capoeira:
  NEXT      JavaScript:     read the chapter on closures                                :learning:
  DOING     tmax:           fix the parser crash on lambdas                                 :tmax:
  WAIT      mk_studio:      the API keys of the platform                                 :waiting:
  WAIT      Task_Diary:     the lease papers from the landlord                           :waiting:
  DONE      tmax:           write the agenda RFC                                            :tmax:
────────────────────────────────────────────────────────────────────────────────────────────────────
  RET jump    g rebuild    t change state    v views    q close
```

- The colours of the state word: TODO bold magenta, NEXT blue, DOING bold green, WAIT red, DONE grey (the nine
  faces of the editor today); the file name grey; the key line green. The palette becomes a settable list of
  tag → colour (#840 decides the same list for the tags in the buffer: ONE list for both).
- **What changes from piece 1 as landed (#826):** piece 1 groups the rows under state headers (`Todo (1)`, `Next
  (2)`…) and shows the state as `#todo`. The default view has **no state headers**: the rows stand in one list, the
  state is a word in its own column (`TODO`, not `#todo`), and the rows are **sorted** (state, then file), not
  merely grouped. This is the first piece of §13.6.

### 13.3 Sorting

A sort strategy is a list of keys, each ascending or descending. The keys: `state` (the order of the list of the
state tags: todo, next, doing, completed, cancelled), `file`, `tag`, `level`, `text`, and later `due`/`sch`.
The default: `(state-up file-up)`. org's model is the reference (`org-agenda-sorting-strategy`); a view names its
strategy.

### 13.4 The filter: how a heading is selected

**What org does** (read in `org.el` and `org-agenda.el` of Emacs 30.1): ONE match string, parsed by
`org-make-tags-matcher` into a predicate called on every heading with its TODO keyword, its tags and its level.
The syntax:

| In the match string | Means |
|---|---|
| `tmax` | the tag `tmax` |
| `+tmax` | the same (the `+` is optional) |
| `-tmax` | every tag BUT `tmax` |
| `tmax|work` | `tmax` OR `work` (`|` splits into OR terms) |
| `tmax-work` | `tmax` AND NOT `work` (terms of one OR group are AND-ed) |
| `next/!` | the state `next` (after the `/`), `!` = not-done entries only |
| `next|todo/tmax` | … |
| `{regexp}` | a tag matching a regexp |
| `LEVEL=2`, `PRIORITY="A"` | properties (later for tmax: `FILE="tmax"` for the category/file) |

The agenda buffer has also a **live filter** (`\` = `org-agenda-filter`, `org-agenda-filter-by-tag`): a string of
filter elements concatenated without spaces — `+work-John<0:10-/plot/` keeps category `work`, drops tag `John`,
effort below 10 minutes, drops rows matching `plot`; `+tag`, `-tag`, `+category`, `/regexp/`. Completion for tags
and categories is offered while typing. The active filter is shown in the mode line and is part of the buffer's
redo command, so `g` re-applies it.

**What tmax does — the same match string, two ways to give it (the user chose "both")**:

1. **The filter asked in the minibuffer** (the most valuable now, by the user): in the agenda, `/` opens the
   minibuffer with **completion against every tag and every state of the scanned folder set** (the table the
   scanner builds in one pass; fuzzy and case-insensitive as #823 asks for find-file). Enter applies the filter to
   the rows ALREADY in memory — no second scan: the filter is a predicate over the rows, as org's matcher is a
   predicate over the headings. `g` re-scans and re-applies. `\` (or `/` with an empty string) clears the filter.
2. **Saved views** in the init file, each a named list of blocks:

   ```lisp
   (agenda-define-view "gtd" "GTD"
     '(("To Refile"   . "todo/FILE=Task_Diary")
       ("Next"        . "next")
       ("Waiting For" . "waiting")))
   ```

   `M-x agenda-view gtd` (a key later, measured in a real client) opens the block view. A block is a header and
   a match string; a block whose filter selects nothing is not drawn (org-super-agenda's rule).

**Why the match string and not a menu of toggles:** it is one small parser (a few terms: tag, `-tag`, `|`, `/`
state, `{}`), it composes (`next|todo-tmax`), it is saved in the init as text, and it is what org users already
know. **What tmax does better than org:** the filter runs on rows held in memory, so it is instant (org re-scans
the files for each tags view); and the completion table is the scanner's own tag list, so it never offers a tag
that does not exist.

**Technical detail:** the matcher is `(agenda-make-matcher "<string>")` → a predicate `(row) → nil | t`; the
grammar is a PEG in T-Lisp over the same tokenizer rules the reader uses for symbols. A row's "tags" for the
matcher are its tags with the state tag FIRST (so `todo` matches by tag and `todo/!` by state).

### 13.5 The line format (the spacing is a requirement)

ONE format for every view, org's discipline (read in `org-agenda-prefix-format` and `org-agenda-align-tags`):

```
  │ 2  │ state    │ 1 │ file         : │ title …                    │ tags flush right │
  │ indent 2 │ state 9 │ file 15 + colon │ title takes the rest │ tags at the window's right edge │
```

- **Fixed-width bands.** The state word in 9 columns, the file in 15 columns with its colon appended (`%-12:c`
  in org): every title starts on the same column whatever its state or file. A band that is empty vanishes (a row
  with no file, later a row with no date: org's `%?-12t`), so no row carries an empty gap.
- **Tags flush right, in a second pass.** The rows are built first, then the tags are pushed to the right edge of
  the window (`org-agenda-align-tags`): a long title never moves the tags of the other rows.
- **The title WRAPS by default** (the word of the user, 2026-12-22 at about 19:40): "wrap by default. the point is
  to see the headline fully so that next actions can be decided." A title longer than the room between the file
  band and the tags continues on the next screen line, **indented under the title column** (the state and the file
  bands stand on the first line only); the tags sit flush right on the first line. The wrap is on a character
  boundary: a wide character or an emoji takes two columns and is never cut in two.
- **A task that wraps is still ONE row to the keys.** The view keeps a line → task map made when it is drawn; `RET`
  and `t` read the map, so the cursor on any line of a wrapped task acts on that task (org keeps a text property
  on every line of an entry for the same reason).
- **The ellipsis is the toggle, OFF by default**: a key (in the `v` menu) cuts every title at the room it has and
  ends it with `…`, so the view shows more tasks on one screen; the same key brings the wrap back. (Org does the
  opposite: it cuts by default and a command turns the wrap on. The user chose to see the headline first.)
- **The tags wrap only by a setting, off by default**: a tag list longer than its room folds onto a second line
  under the first when the setting is on.
- **The date band** comes with the dates piece (`Due:`, `Sch:`, `Closed:`): a 10-column band between the file and
  the title, the same discipline (`2 d. late`, `Due 12-24`, `In 3 d.`).
- **Measured in a real client** at 100 columns and at 80: every title on one column, every tag group ending on the
  last column, a wrapped task's continuation lines under its title column. A row pins it (the capture of the screen
  compared by columns).

**Aside of the user, NOT in this RFC:** the same word wrap is wanted in tables and spreadsheets (markdown tables),
which org-table and org-spreadsheet cannot do today. It is filed as its own issue, with this section as the model.

### 13.6 The pieces — EACH LANDS ON ITS OWN (the word of the user: "let each piece land separately so that I can use it as things land")

In the order of value to the user ("the minibuffer and global todo view is most valuable right now"):

1. **The default view is the flat list, in the line format** (§13.2, §13.5): no state headers; the state as a word
   in its band; sorted by state then file; the tags flush right; the title **wraps by default**, with the line →
   task map for the keys; the ellipsis toggle and the colours of the state words. Usable alone.
2. **The filter in the minibuffer** (§13.4, part 1): `/` in the agenda, completion over the tags and the states,
   the match string, the active filter named in the first line, `g` re-applies, `\` clears. Usable alone on top
   of 1.
3. **Saved views with blocks** (§13.4, part 2): `agenda-define-view`, blocks with headers and counts, a block
   that selects nothing not drawn, `M-x agenda-view`.
4. **The dates** (`Due:`, `Sch:`, `Closed:` under the headline, RFC 11.2) and the date band of the line format;
   the sort keys `due`, `sch`; day filters in the match string (`DUE<="<today>"`). The open point of the date
   words stands (`Due:`/`Sch:`/`Closed:` recommended).
5. **Live refresh** (the view rebuilds when a scanned file changes) and **the changes from the view** (`t` changes
   the state tag in the file): the keys the mockup already shows.
6. **A key** for the agenda and for the views (measured in a real client against the which-key census).

### 13.7 Out of this section

The notes as one task (#note, undecided); a whole file as a task; properties other than `FILE` and `LEVEL` in
the match string (a later reader); the habits of org; the time grid.

## 14. The name of the feature: the Markdown Datatable (the word of the user, 2026-12-22 at about 20:00)

> "What would be a better name for this view. This is actually more like a view of a database of markdown files
> rather than just Agenda or Todo right?"
> "let's go with datatable: later this view should be able to tie into the markdown tables/spreadsheet as well as
> possible dataviews inside of the markdown files"

### 14.1 What is built

**A database whose records are the headings of the Markdown files** (their tags, their state, their file, their line,
their level; later their dates), **one query language** (the match string over the tags, §13.4), and **views** over
the result. "Agenda" and "Todo" are two views, not the feature.

```
  the Markdown files  ->  the records (the scanner)  ->  the query (tags)  ->  a view
                                                             |                    |
  later: the tables of the files as records <-------------+                    +-> a table in a file
  (a Markdown table becomes a datatable and a datatable renders as a table)  shows a datatable
```

### 14.2 The names

| Thing | Name |
|---|---|
| The feature, the title of this RFC | **the Markdown Datatable** |
| The command | `M-x markdown-datatable`: no argument opens the default view; a match string opens a filtered view; a view name opens a saved view |
| The buffer | `*Datatable*` for the default view; a saved view names its buffer (`*Datatable: gtd*`) |
| The T-Lisp prefix | `markdown-datatable-` (`markdown-datatable-scan`, `markdown-datatable-query`, `markdown-datatable-define-view`) |
| The two first views | `todo` (the flat list, the default view) and `agenda` (the dated view, with the dates piece) |
| The record | a **row**: one heading with its fields |

### 14.3 The rename of piece 1

Piece 1 landed under the name of the agenda (#826): `markdown-agenda`, the buffer `*Agenda*`, the defuns
`markdown-agenda-*`, `agenda-*`. **Piece 1 of §13.6 renames them**: `markdown-agenda` → `markdown-datatable`, the
buffer, and the defuns; `markdown-agenda` stays as an alias of the view `agenda` when the dates piece lands (a dated
view of the datatable). The tests and the manual are renamed with the code; a row pins that the old command name
still opens the default view (one release of grace, then it is removed).

### 14.4 The two ties the user named (later pieces, designed here so nothing built now blocks them)

1. **The tables of the files as records.** A Markdown table in a file is a table of records already: its header row
   names the fields, each row is a record. The scanner learns a second kind of record: a row of a table with a
   name (a caption `Table: myname`, or an attribute). The query and the views then work on those rows unchanged —
   a table of issues in a file becomes a datatable one can filter by a column. The inverse also holds: **a view can
   render as a Markdown table** in a buffer (the columns are the fields), so a datatable can be copied into a file
   as a table and keep its life there.
2. **Dataviews inside the Markdown files.** A block in a file that holds a saved query: when the file is opened, the
   block shows the rows the query selects today (as org's `#+BEGIN: columnview` and Obsidian's dataview blocks do):

   ```markdown
   <!-- datatable: next | tmax -->
   | state | file        | title                     |
   |-------|-------------|---------------------------|
   | NEXT  | tmax.md     | Write the renderer spike  |
   <!-- /datatable -->
   ```

   The block is **written into the file** (plain Markdown: every tool that reads the file sees the table) and
   refreshed by a command or on save. It is the tie between the two: a view of the database, living in the file,
   as a table.

   These are pieces 7 and 8 of §13.6. Word wrap inside tables is #842 (a view over the one-line row).

## 15. Every view is a block view; the default is the one-block view `tasks` (the word of the user, 2026-12-22 at about 20:05 and 2026-12-23 at about 00:10)

> "It seems like it should be a block view right?"
> "tasks, show done" (a dialog of the lead)

Section 13 called the flat list "the default view" as a special case with no blocks. That contradicted §13.1
(every view is the same function). **Corrected here: there is no special case.**

- **A view is a list of blocks; a block is a header and a filter** (§13.4). The flat list is a view with ONE
  block.
- **One block → no header is drawn**: the rows stand alone, sorted by state then file — exactly the screen the
  user approved (§13.2). **Two or more blocks → every block draws its header and its count**, as org does.
- **The default view is the saved view `tasks`**: its one block selects every heading that carries a state tag
  (`todo|next|doing|completed|cancelled`). It is what `M-x markdown-datatable` opens when no view is named, and its
  buffer is `*Datatable: tasks*`.

| View | Blocks | Each block's filter |
|---|---|---|
| `tasks` (the default) | one, "Tasks" | every heading with a state tag |
| a filtered list | one | the match string typed in the minibuffer |
| `gtd` (a saved view of the user) | several | To Refile, Next, Waiting For… |

- **The name**: `tasks`. "Todo" is one state among five, so "global todo" is not the name of the list. (The
  user chose `tasks` over `todo`.)
- **Completed tasks are shown**, at the bottom in the order of the states, as on the approved screen; one filter
  (`-completed`) removes them. Org's own todo list hides them; the user chose to see them.
- **The view `agenda`** (the dated one) arrives with the dates piece, as a saved view whose blocks are days.

## 16. The view is a mode: its keys take over the buffer (the word of the user, 2026-12-23 at about 03:02)

> "Let's have the datatable view take over so that there are no collisions. Sort of like a modal. This vital key
> list is great"

**The datatable buffer has a major mode of its own and a keymap of its own.** While the cursor is in the view, every
key is the view's — `j`, `k`, `x`, `d`… are not the keys of the normal mode there. There is no collision to measure,
by construction. The model is the one `*Dired*` uses today (`dired-ensure-keymap`: a keymap built for the buffer,
`(major-mode-register "datatable" …)`, `(major-mode-set "datatable")` on open).

### 16.1 The keys of the mode (one press each)

| Key | Does | Piece |
|---|---|---|
| `j` / `k` | the row after / the row before (a whole task, not a screen line) | 1 |
| `RET` | jump to the headline in its file, in the same window | 1 |
| `TAB` | visit the headline in the OTHER window; the list stays open | 1 |
| `SPC` | show the headline in the other window WITHOUT moving there | 1 |
| `C-d` / `C-u` | half a page down / up | 1 |
| `C-f` / `C-b` | a page right / left when a row is wider than the window | 1 |
| `H` / `L` | the left / the right column when a row is wider than the window | 1 |
| `gg` / `G` | first row / last row (`gg`: `g` waits a short time for a second `g`; §16.3) | 1 |
| `C-l` | recentre the view on the row under the cursor | 1 |
| `?` | the help of the view: every key, one line each | 1 |
| `q` | close the view; the buffer gives its file's mode back | 1 |
| `g` | rebuild | 1 |
| `v` | the menu of the views and the toggles | 1 |
| `/` , `\` | the filter in the minibuffer / clear it | 2 |
| `n` / `N` | the next / the previous row of the last filter | 2 |
| `1`–`9` | narrow by a level | 2 |
| `t` | edit the tags of the row in the minibuffer | 2b |
| `x` / `X` | mark / unmark the row (the shifted pair of the same letter; then `t` acts on every marked row) | 2b |
| `y` | copy the heading's text, or its file and line | 2b |
| `R` | refile: move the heading and its whole subtree to a file of the folder set, chosen in the minibuffer; marked rows together | 2c |
| `s` | the sort | 3 |
| `r` | re-read the row under the cursor from its file | 5 |

**Not bound, on purpose:** anything that deletes from the file (`d`, `D`, `x` as a delete), anything that saves
the file from the view. The view edits tags only; the file is the truth. A wrong key in a list must not lose a note.

### 16.2 What is measured, since no collision is

In a real client: that each key arrives under its name (the terminal sends it whole), and that NO key of the normal
mode fires inside the view. The which-key census is not needed for these keys; it still guards the ONE key that
opens the view from outside (piece 6).

### 16.3 One open point (the tab measures it and goes on)

`gg` needs `g` to be a prefix with a short wait. If the measure says the wait is felt on every rebuild (above about
40 ms in a real client), then the first row gets `Home` and the last `End` (one press each, no wait), and `gg` is
not bound. Recommended: keep `gg` / `G` if the wait is not felt.

### 16.4 Refile (the word of the user, 2026-12-23 at about 03:10: "also what about 'refile'" → "file it")

`R` in the view is **refile**, the model being org's `org-refile`: the minibuffer asks for a destination — a file of
the folder set, or `file :: heading` — with completion; `RET` moves the heading **with its whole subtree** (its notes
and its subtasks). The task keeps its tags, so in the `tasks` view it changes file and moves in the sort. Rows marked
with `x` refile together. The "To Refile" block of a saved view (the inbox file's unfiled tasks) is the pair: `R`
empties it.

- **Refile moves the text and nothing else.** A file is not a tag: the state is changed by `t`, not by `R`.
- **Out of a later piece**: the destination chosen from a list of all the headings of the folder set.
