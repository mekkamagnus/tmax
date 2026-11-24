# ADR-0329 — fikra thread records: parent-before-read, and where an unloaded thread is read from

**Issue:** #298 (round-5 residuals) · **Spec:** [SPEC-298](../specs/SPEC-298-thread-root-client-context.md)
**Status:** accepted · **Date:** 2026-11-24 · Extends ADR-0292

## Context

ADR-0292 moved the thread root from the daemon cwd to the client's
working context. Two defects survived it (the round-5 grading of the
original arc), both reproducible on main:

1. **A child created as the first fikra operation lost its project.**
   `fikra-thread-new` read the parent's `context-dir` and `legacy`
   fields in `let*` bindings that ran BEFORE the binding that
   initialises the parent. With no thread focused yet, both read as
   nil; the child was saved with a null context and, on its next load,
   met the "no `context-dir` means pre-#298" rule: flagged legacy, root
   switched to the daemon cwd — filed under the wrong project.
2. **Focusing an unloaded thread after a mid-session context change
   minted a fresh record.** `fikra-thread-state`'s lazy path resolved
   an unloaded id from the *current* context only. The session's
   earlier project's thread did not exist under the new root, so a new,
   empty thread was created there, shadowing the real one.

## Decision

- **The parent exists before any of its fields is read.** In
  `fikra-thread-new` the (conditional) parent init is the first binding
  of the `let*`; the `parent-*` reads follow.
- **An unloaded thread is read from where its record lives**, in a fixed
  order:
  1. the current context's root — the current project's own thread wins
     (thread ids are per-project short names such as `fix-2`);
  2. else a root this session has already established — the distinct
     roots of the threads in the in-memory registry, in registry order;
  3. else the thread is genuinely new and is born in the current
     context (unchanged behaviour).

  The record's own root remains the single source for mkdir and the
  event log, as before.

- **A record's context resolves to the record's own root.** The loader
  takes a root and a context separately, so the context it is seeded with
  must agree with the root it was given. When the lookup finds the record
  under a root other than the current one, the load is seeded with a
  context that resolves to the found root. A readable record carries its
  own `context-dir`, which wins; an unreadable one falls back to a fresh
  default, and that default recovers in place instead of carrying the
  current context into another project's record.

## Consequences

- A first-operation child is a normal child: it carries the client's
  context (or the legacy flag when the implicit main is a legacy record)
  and survives a restart as the same thread.
- The implicit-init path (no thread focused, id `main`) is unchanged:
  with an empty registry step 2 has nothing to consult and step 1 is
  the previous lookup.
- **Known limit:** step 2 only knows the projects whose threads are
  still loaded. Once no thread of the earlier project is in the
  registry, its unloaded threads are not reachable by id alone. With
  several established projects sharing an id, registry order decides.
  The current root is checked first even when the id is also known under
  an established root, and the list and workflow paths pass a bare id —
  they cannot name the root a thread was discovered under.
- An unreadable record under an established root recovers as an empty
  thread of that project. A user now working in another project who asks
  for that id gets the other project's thread, not a new local one — the
  same answer a readable record gives.
- Cost: one `file-exists-p` per established root, only on the lazy
  path — once per thread per session.

## Lessons

- **Red before green, per test.** Two regression tests were corrected
  after the fix went in (one asserted a legacy parent that the setup
  never produced; one expected a fresh thread's state file, which is
  only written on its first save). The re-run that matters is the
  mutation probe: each fix reverted in turn must fail exactly its own
  tests.
- **A mutation that breaks the file is not a mutation.** Replacing a
  call with `nil` dropped three closing parens; the module failed to
  load and all 16 tests went red — which proves nothing about the fix.
  A neutralising mutation must keep the structure (`(progn nil nil)`
  in place of the call) and the mutant must still parse.
- **A "control" that fails before the fix is a second facet of the
  bug.** It stays — renamed.
- T-Lisp `and` is not trusted to short-circuit here: the registry scan
  uses nested `if`s so `(length nil)` can never run.
- **A default seeded from two sources can disagree with itself.** The
  first version of this lookup passed the loader the found root together
  with the *current* context. Every readable record masked it, because a
  record's own `context-dir` overrides the seed. Only an unreadable
  record exposed it: root B, context C. The verify-gate reproduced it
  through a save and a restart. When a function takes a root and a
  context separately, pin the invariant — context resolves to root —
  with a test that reaches the fallback path, not only the happy one.
- **A fix can orphan code far from the edit.** Initialising the parent
  first made the "no thread focused" fallbacks in `fikra-thread-new`
  unreachable and their comment false. They were removed in the same
  change, with every suite that creates a thread run before and after.
