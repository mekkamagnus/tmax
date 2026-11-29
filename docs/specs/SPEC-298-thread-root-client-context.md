# SPEC-298 — fikra thread roots resolve from the client's working context

## Goal

A daemon whose process cwd is dir A, serving a client editing in dir B,
must put every thread artifact under B's `.tmax` — never A's. The thread
root resolves against the **client's working context**, and every
consumer reads the root persisted on the thread record (a single source).
Records from before this fix keep the daemon-cwd resolution and are
labelled legacy; old threads are never silently re-targeted.

(The issue is a bug; this spec records the normative contract and the two
round-5 residuals that closed it. The main mechanism landed earlier —
ADR-0292.)

## Normative

### Root resolution

- The client's working context is the current buffer's file directory
  when a file buffer is attached, else the connected client's launch
  directory, else the daemon cwd (embedded editors).
- `fikra-thread-init` detects the root from that context and loads (or
  creates) the main thread; mkdir and the event log follow the RECORD's
  root.

### Records and legacy

- A record's persisted `context-dir` is the authority: present → the
  root re-resolves from it on every load. If that cannot be done — the
  directory no longer exists, or the path is not a directory — the
  record keeps the root it was read from. It is never moved, and the
  load never throws.
- **The context is the authority only while it points at the project the
  record lives in** (the review before landing, 2026-11-29). When it
  resolves to ANOTHER root than the one the record was read from — a
  project folder copied with its `.tmax`, a record an earlier bug left
  behind — the record keeps the root it was read from, exactly like a
  legacy one. Before, the load took that other root, and the thread's
  next save overwrote the other project's own same-named record. The
  persisted context is left as it is: nothing is rewritten that the
  editor does not understand.
- A record **without** `context-dir` is a pre-#298 record: it is flagged
  legacy, its seeded context is cleared so a save can never re-target
  it, and it **keeps the root it was read from**. The pre-fix code filed
  these records under its daemon cwd, so a record under the daemon cwd
  root resolves there — the legacy daemon-cwd resolution. It is never
  re-resolved against the *current* daemon cwd. When that differs (a
  daemon started in A serving a client in B, where B has pre-fix
  threads), the old rule moved B's thread onto A's root, and the next
  save overwrote A's own same-named record — every project has a `main`.
- A record is **readable** only when it parsed to a JSON object.
  Anything else is unreadable and becomes a fresh default in place:
  empty, not JSON, a bare number, an array with entries, or not text at
  all (invalid UTF-8, an unreadable file, a directory in its place).
  The load never throws on a record. The thread list and the workflow
  lookup read records through a second loader (`fikra-thread-load-row`);
  it follows the same rule and answers nil for anything that is not an
  object. (json-read reads an empty array as an empty object; harmless —
  both are a record with no fields.)
- **Readable is not trustworthy field by field.** A persisted value is
  overlaid onto the fresh defaults only when it has the field's own kind
  — a string for `status`, a number for `turn-count`, a list for
  `trust`, t for `archived` — in the loader and in the row loader alike.
  One of another kind is ignored like an unknown field: the default
  stays and nothing throws. (The review before landing: a record with
  `"status": 42` made `fikra-thread-init` throw.) The row loader hands on
  only values of their field's kind, so the thread list and the workflow
  lookup cannot throw on a record either.
- **What the editor cannot use is not erased.** A value of another kind
  is not used in that session — and a save writes it back as it was
  found, for as long as the editor has not changed that field. (The
  review before landing, round 2: the kind table first called `workflow`
  a list; the editor stores a workflow LABEL there, a string, and the
  next save erased the label. A wrong entry in the table costs the use
  of a value for one session now, never the value.) The kinds are the
  editor's own; a round trip through its own save, every field, is
  tested. Two rules carry it: the editor writes a field of a thread in
  ONE way (`fikra-thread-state-set!`), and that write forgets the kept
  value — a field the editor clears is cleared; and ONE function writes
  a record (`fikra-thread-write-record`), for the save and for the
  session-id writer alike. An empty array is a value like any other
  (kept where the editor cannot use it, used where the field is a list)
  — the JSON reader gives the empty list for `[]`, and for `{}` too,
  which it cannot tell from it: an empty object is written back as an
  empty array. And the kind of a list is the kind of its entries: the
  trust list is a list of strings (its reader compares every entry with
  `string=`), the allow list a list of pair lists (its reader takes a
  hash-map or a reloaded list of pairs) — a list of another shape is
  not used, and would have thrown later, outside the load. The row
  loader and the thread list's row normalizer follow the same rules,
  `nil` told from an empty list included. A value on disk after a save
  is what the editor's own JSON writer makes of what it read — the
  reader gives one value to several shapes (an empty object and an
  empty array; an object and a list of pairs), and the writer chooses
  one of them. "The editor did not write the field" is
  judged against the value the LOAD left there, after its own
  adjustments: the clearing of a legacy record's context is the load's
  doing, so a context of the wrong kind stays on disk as it was found
  too.
- A child thread inherits its parent's project: the parent's context, or
  — for a legacy parent — the legacy flag on the parent's root.

### Residual 1 — the parent exists before its fields are read

`fikra-thread-new` must initialise the parent thread BEFORE reading the
parent's `context-dir` / `legacy` fields. A child created as the **first**
fikra operation of a session is a child of the (implicitly initialised)
main thread exactly like any other: with the client's context when the
parent has one, flagged legacy when the parent is legacy.

Backend inheritance is **unchanged**. A thread that was already focused
passes on its own `backend` field. An implicitly initialised parent never
chose a backend, so a first-operation child takes the session's ambient
selection, exactly as it did before this fix.

### Residual 2 — an unloaded thread is read from where its record lives

When a thread that is not loaded this session is focused, its record is
looked up under, in order:

1. the **current** context's root — the current project's own thread
   wins;
2. failing that, a root this session has already **established** (the
   distinct roots of the threads loaded in the registry, in registry
   order);
3. failing that, the thread is genuinely new and is born in the current
   context, exactly like init.

A thread of the session's earlier project, focused after a mid-session
context change, is therefore loaded from its real record — never minted
fresh under the new context.

**A record's context always resolves to the record's own root.** When the
record is found under another project's root, the load is seeded with a
context that resolves to that root, never the current one. A readable
record carries its own `context-dir`, which wins. An **unreadable** one
falls back to a fresh default: it recovers in place, under the root it was
found at. Seeding that default with the current context gave a record
whose root and context belonged to two different projects; one save then
stamped the new project onto the old record and the next load moved the
thread there. Under the **current** root the default is seeded with the
current context, as before.

Whatever its shape, a record reached this way is never moved and never
throws: a legacy one stays under the root it was found at, one whose
context directory is gone stays there too, and one that is not an object
recovers in place. The same holds on the current-root path — the loader
is one function, and its rules do not depend on how the record was found.

## Completion criteria

- [x] Repro: daemon cwd = A, client context = B → thread root, log and
      diff artifacts land under B; nothing is written into A
- [x] Legacy: a record without `context-dir` under the daemon cwd root
      resolves there and is labelled legacy in the thread list
- [x] Legacy, another project's root: such a record stays where it lives
      on either path — the daemon cwd's own same-named record is never
      overwritten, and a save leaves it legacy
- [x] Buffer-file context: an attached client with a file open in C
      threads against C
- [x] Residual 1: a child created as the first fikra operation carries
      the parent's client context, persists it, and reads back as the
      same non-legacy thread after a restart; with a legacy main on disk
      it inherits the legacy flag; and it still inherits the session's
      ambient backend
- [x] Residual 2: focusing an unloaded thread after a mid-session
      context change loads it from its established root (history intact,
      nothing minted under the new context); a genuinely new thread is
      still born in the current context; the current project's own
      same-named thread takes precedence
- [x] Residual 2, unreadable record: a record that cannot be read, found
      under an established root, recovers with a context that resolves to
      that root — in memory, after a save, and after a restart; nothing is
      minted under the current context. The same record under the current
      root still recovers in the current context
- [x] The loader never throws on a record and never moves one: a record
      that is not an object, and one whose context directory is gone or is
      not a directory, each recover in place on both paths
- [x] The thread list, the row loader and the workflow lookup survive
      records that are not objects and records that cannot be read as
      text (invalid UTF-8, unreadable, a directory in place of the file),
      on the current root and after a switch to another project's thread

## Boundary

IN: `src/tlisp/core/fikra/thread.tlisp` (`fikra-thread-load`,
`fikra-thread-load-row`, `fikra-thread-new`, `fikra-thread-state` + the
record-root lookup and its load context), the regressions in
`test/unit/fikra-thread-context.test.ts` (27 tests).
OUT: daemon-restart recovery of in-flight turns; moving or upgrading
legacy records to carry a context; the threads-list UI.
