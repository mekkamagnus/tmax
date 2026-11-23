# ADR-0331: tlpa core — the package registry and the shared range engine (#279)

## Status

Accepted

## Context

tlpa (the tmax package assistant) needs its load core before the
installer (#280), trust gate (#281), runtime management (#282), and
catalog (#283) can build on it. The central design question: how
`require-module` — a synchronous evaluator operation — meets package
discovery — necessarily an I/O scan — without blocking keystrokes or
lying about failures. A second question: #279 and #283 both need a
semver range engine, and the issue explicitly forbids a duplicate
implementation.

## Decision

### The common load path: pre-register, consume synchronously

`PackageRegistry` (`src/tlisp/package-registry.ts`) owns discovery. The
editor boots an ASYNC scan that only FILLS the registry (manifests
parsed, names validated, versions checked, duplicates shadowed);
`require-module` then consumes it synchronously through the loader seam
(`ModuleLoaderOptions.packageRegistry`). The mismatch periods get NAMED
errors rather than blocking:

- scan in flight (or not started) → `package scan pending`
- scan failed (I/O) → `package scan failed: <err>`
- post-scan miss → `unknown package` (never "pending")

Built-ins are untouched: embedded + core paths resolve BEFORE the
package branch, so the editor's own modules are never pending.

### One namespace, one contract

`pkg/mod` resolution applies the manifest as a contract twice: the
required module must be in the declared `modules` list, and every
`(defmodule ...)` a package file declares must be the module itself or
another declared module (the nested-module guard — an undeclared nested
definition refuses the whole package load). Strict-parse isolation: a
malformed manifest poisons only its own package. Two directories
claiming one name: first-in-scan-order wins + a `*Messages*` warning
(install-time prevention is #280's rule; load-time is
tolerance-with-warning).

### The shared semver-range engine

`src/utils/semver-range.ts` — one implementation for manifests now and
#283's catalog later: exact, comparators, caret/tilde, wildcards, `||`
alternatives. `tmaxVersion` is checked-and-rejected via this engine (no
warn-only path — no zombie state to migrate later). Legacy directory
names violating the grammar are tolerated WITH a warning (installs
refuse — #280's shared rule).

### Registry-gated interception

The loader intercepts `pkg/mod` names ONLY when a registry is present.
The editor passes one; the standalone profile does not — its
TLISP_PATH/cwd generic resolution (and its tests) keep the old
behavior.

## Consequences

- #280–#283 build on the registry + range engine; the manifest format
  is frozen here.
- Editor-profile `require-module` of slash-names is now a PACKAGE
  require: unknown names error instead of falling through to
  cwd-relative files (that was never a documented editor capability;
  the standalone profile retains generic roots).
- Init.tlisp cannot rely on the scan having completed at eval time —
  the `package scan pending` error is the honest signal to retry.

## Lessons

- `(defun f () "string")` — the string is a DOCSTRING, body empty →
  nil. Callback/test defuns must wrap returns in a form.
- This Either's success field is `.right` — `result.value` is the
  TLispValue shape, not the Either's.
- Test-file patches must match TS-source ESCAPES (`\"` in embedded
  T-Lisp strings), not the runtime string.
