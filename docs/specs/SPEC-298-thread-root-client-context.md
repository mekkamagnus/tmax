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
  root re-resolves from it on every load; absent (a pre-#298 record) →
  the legacy daemon-cwd root, the record flagged legacy, and its seeded
  context cleared so a save can never re-target it.
- A child thread inherits its parent's project: the parent's context, or
  — for a legacy parent — the legacy flag on the parent's root.

### Residual 1 — the parent exists before its fields are read

`fikra-thread-new` must initialise the parent thread BEFORE reading the
parent's `context-dir` / `legacy` fields. A child created as the **first**
fikra operation of a session is a child of the (implicitly initialised)
main thread exactly like any other: with the client's context when the
parent has one, flagged legacy when the parent is legacy.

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
(empty, invalid UTF-8, a torn write) falls back to a fresh default: it
recovers in place, under the root it was found at. Seeding that default
with the current context gave a record whose root and context belonged to
two different projects; one save then stamped the new project onto the old
record and the next load moved the thread there. Under the **current** root
the behaviour is unchanged: the default is seeded with the current context.

## Completion criteria

- [x] Repro: daemon cwd = A, client context = B → thread root, log and
      diff artifacts land under B; nothing is written into A
- [x] Legacy: a record without `context-dir` resolves via the daemon cwd
      and is labelled legacy in the thread list
- [x] Buffer-file context: an attached client with a file open in C
      threads against C
- [x] Residual 1: a child created as the first fikra operation carries
      the parent's client context, persists it, and reads back as the
      same non-legacy thread after a restart; with a legacy main on disk
      it inherits the legacy flag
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

## Boundary

IN: `src/tlisp/core/fikra/thread.tlisp` (`fikra-thread-new`,
`fikra-thread-state` + the record-root lookup and its load context), the
regressions in `test/unit/fikra-thread-context.test.ts` (19 tests).
OUT: daemon-restart recovery of in-flight turns; re-targeting legacy
records; the threads-list UI.
