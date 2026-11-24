# SPEC-339 — the fikra chats list: names, status, kill, agent switch (#266)

## Goal

Extend the existing `*Fikra-Threads*` screen (do not replace it) so a
user working in several threads can tell them apart, see what each is
doing, get rid of one safely, and move a conversation to another backend —
with the project as the boundary. Issue: #266 (fikra M0).

## Starting point (verified on main `eb41c57d`)

The screen exists: `src/tlisp/core/fikra/threads.tlisp`. It lists the
current project's threads with their backend, turn count, security level,
location and a relative "last activity". Three things the issue assumes
are not true on main, and this spec records the difference:

- `k` is already bound to archive (the issue says it navigates upward);
  it archives immediately, with no confirm.
- `g` ("cycles running threads — unchanged from the existing screen") is
  not bound at all.
- "archive" today sets an `archived` flag on the record; the directory
  stays under `threads/`.

What already exists and is reused rather than rebuilt: the thread state
machine has `idle`, `running`, `confirming`, `interrupted` and `error`
(`fikra-thread-turn-end` maps the turn's outcome onto it); every backend
declares its capabilities, including `session-resume` (claude, codex and
replay: yes; ollama: no), read with `fikra-backend-capable-p`; the
interrupt path is `fikra-turn-interrupt`; yes/no questions are minibuffer
completion tables with an accept handler.

## Normative

### Scope
The list shows THIS project's threads only — the project is the root
persisted on the thread record (ADR-0292). A daemon serving two projects
never mixes them. Names are unique per project: the same name may exist
in two projects.

### Names
- A thread may carry a `name`, persisted on its record. A thread without
  one (every existing record, and `main` until named) is shown by its id.
- Creation (`n`): the thread is created, then a prompt offers a name whose
  default is `<backend>-<date>` (`date` = `YYYY-MM-DD`). Accepting the
  default or typing a name sets it, unless it collides.
- Uniqueness: among the project's listed threads. A collision is refused
  with a status message; nothing is renamed or created under a taken name.
- Rename (`R`): prompt prefilled with the current name; the same uniqueness
  rule; an empty answer or a cancel leaves the name as it was.

### Columns
`name | agent | status | last activity`, keeping the existing turn count,
security level and location columns.

| thread state | shown as |
|---|---|
| `running` | `◐ working` |
| `idle` | `● idle` |
| `interrupted` | `■ halted` |
| `error` | `✗ error` |
| `confirming` | `◆ confirm` |

(`confirming` exists in the state machine and the issue does not name it;
"each thread-state → exactly one glyph" gives it its own.)

Last activity is the record's `last-at`, stamped whenever events are
appended to the thread's log — not only at turn end as today — and
rendered as a clock time. The renderer reads no clock.

### Keys
- `RET` open. `j`/`Down` down; `K`/`Up` up (`K` is the old `k`).
- `g` moves the selection to the next thread whose state is `running`,
  wrapping around; with none running, a status message says so and the
  selection does not move.
- `n` new thread, named as above, then the backend picker for it.
- `k` (and `d`, which becomes the same sequence) — **kill, confirm
  first, one sequence for every state**:
  1. a y/n prompt names the thread; a declined or cancelled prompt is a
     total no-op — a running thread is never interrupted by a declined
     kill;
  2. accepted, and the thread is `running` or `confirming`: it is
     interrupted through the existing path and waited on. Still running
     afterwards → `interrupt failed — thread left running`, and NO archive;
  3. the thread is idle, terminal, or was just interrupted: its directory
     moves to `<project-root>/.tmax/fikra/archive/<thread-id>/` and it
     leaves the list (and the session's registry). Nothing is deleted; the
     archive is readable by hand. A move that fails leaves the thread
     listed with `archive failed: <err>`, and a retry is possible.
- `b` — switch the selected thread's agent:
  - `running` or `confirming`: refused — `thread active — switch after it
    ends`;
  - a thread with history (at least one turn): only backends that declare
    `session-resume` are offered; a choice that cannot resume is refused —
    `backend X cannot resume this thread`;
  - otherwise the picker opens; on accept the record is updated and saved
    and the status confirms: `backend X — the next turn uses it`. The next
    turn is dispatched to that backend carrying the thread's full history.
- `w` worktree — unchanged.

### Modeline
While the list buffer is current, the mode line shows the project's root
path — not just its basename, so two projects with the same directory
name are tellable apart.

## Completion criteria

- [ ] Names: `n` prompts with the `<backend>-<date>` default; a collision
      is refused with a status and nothing takes the name; `R` renames
      with the same rule; a name survives a restart (read from the
      record); an unnamed thread is shown by its id
- [ ] Columns: each of the five thread states renders exactly its glyph;
      last activity is a clock time taken from the record, and the
      renderer calls no clock; the stamp moves when events are appended
      mid-turn
- [ ] `g` lands on a running thread and wraps; with none running the
      selection stays
- [ ] `k`/`d`: a declined confirm is a total no-op (a running thread is
      not interrupted); an accepted kill of a running thread interrupts it
      first; a failed interrupt leaves it running and listed; the archive
      moves the directory under `archive/<id>` and the thread leaves the
      list; a failed move leaves it listed with the error
- [ ] `b`: refused on a running thread; on a thread with history only
      resuming backends are offered and a non-resuming choice is refused;
      on success the record carries the new backend and the status
      confirms
- [ ] `K` and `Up` navigate up
- [ ] Project scope: with two roots on one daemon, each project's list
      shows only its own threads, and the same name can exist in both
- [ ] The mode line shows the project root while the list is current

## Boundary

IN: `src/tlisp/core/fikra/threads.tlisp` (the screen and its keys), the
thread record's `name` and the activity stamp in
`src/tlisp/core/fikra/thread.tlisp` and the event append path, tests in
`test/unit/fikra-threads.test.ts`.
OUT: a rename of the mode line's own thread segment; the threads of other
projects becoming reachable (ADR-0329's known limit, #348); resuming a
thread's history in a backend that has no `session-resume` (that is the
refusal above, not a feature).
