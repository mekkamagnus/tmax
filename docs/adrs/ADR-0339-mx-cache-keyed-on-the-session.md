# ADR-0339 — The cache of the candidates of M-x is keyed on the names of the session too

**Issue:** #872 · **Spec:**
[SPEC-872](../specs/SPEC-872-mx-session-command.md)
**Status:** accepted · **Date:** 2026-12-28

## Context

[ADR-0212](ADR-0212-mx-completion-cache.md) caches the candidates of `M-x` for the session and keys the cache on the
generation of the module registry. It wrote what that leaves open: "A new command defined via `eval-expression`
mid-session (no module load) won't appear in M-x until the next module load — acceptable".

It is not acceptable to the person at the prompt. A command typed at the prompt of the REPL, evaluated by
`eval-buffer`, or defined in the init file is among the interactive callables and is not among the candidates of
`M-x`: the prompt answers `No match` for its whole name, until a module happens to load ([#872](https://github.com/mekkamagnus/tmax/issues/872),
seen through a real client on main `dcf100e97`). The cache in the other direction too: a function of the session
defined under the name of a command of a module, without the declaration, leaves the interactive table and stays a
candidate.

The completion at point had the same fault; #839 piece 3 keyed its table on the generation of the registry AND on
the names of the session (`session-defined-names`).

## Decision

1. **The cache of `M-x` is keyed on the two facts its candidates can change by**: the generation of the module
   registry (`module-registry-generation`, as before) and the names of the session (`session-defined-names`:
   what evaluation bound at the top level, with the first line of the docstring of each and whether it is
   callable). Read warm — neither moved — the refresh answers the same list; when either moved, the table is
   built again. The module keeps the two apart in two variables, as the completion at point does.
2. **Each entry of `session-defined-names` says whether the name is a command** (`interactive`, its fourth key).
   The three keys of #839 cannot tell a function that BECOMES a command under the same name and the same
   docstring: `(defun zz () 1)` then `(defun zz () (interactive) 1)` changes none of them. One line in the
   primitive, and the key is exact for both caches. The test is the one the table of the callables makes
   (`isCommandValue` in `src/editor/editor.ts`): the flag of the function object bound in the session.
3. **No callable is added.** The two primitives give the key to the two caches.

## Consequences

* A command defined in the session is offered by the next `M-x`, whatever an evaluation bound: a new command, a
  function that becomes a command, a command that is one no longer, a function of the session on the name of a
  command of a module. The candidates of `M-x` are those of the interactive table at each refresh.
* **The key costs the answer of `session-defined-names` at each open of `M-x`** (about 0.1 ms at the three names
  of a fresh editor, 4 ms at 2,000 names: the record of #839 piece 3, M-16), where the generation alone cost
  nothing. A build costs about 8 ms. The cache stays worth reading warm; the floor of the `minibuffer`
  benchmark (100 ms for fifty refreshes read warm) holds with room.
* A name that joins the session without being a command (a variable, a macro) builds the candidates again at the
  next `M-x`: about 8 ms, once. The completion at point pays the same at its next ask, since #839.
* **A name never leaves the session**: the dialect has no form that unbinds one (`fmakunbound`, `makunbound`). The
  cache follows what can happen today; a way to unbind would move the names of the session, and so the cache.
* ADR-0212 and [ADR-0268](ADR-0268-mx-first-open-warmup-not-adopted.md) keep every other point: the cache stays,
  its build is the same, and the benchmark that guards it reads the generation the cache was built at as before.
  The sentence of ADR-0212 quoted above is no longer true; the record is not rewritten.
