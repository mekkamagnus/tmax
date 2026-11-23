# SPEC-279 — tlpa core: packages load from `~/.config/tmax/tlpa/`

## Goal

The tlpa runtime's load core: a package manifest format, ONE validated
load path shared by boot discovery and `require-module`, a package
registry, and the namespace guard — with the semver-range engine created
as a SHARED module (#283's catalog consumes the same one later).

## Normative

### Name mapping (the one rule)

A package's manifest declares `name` + `modules`; `(require-module
"pkg/mod")` resolves `pkg` → the installed package directory via the
registry (pre-registration required). A bare `require-module` for an
unknown pkg still works for BUILT-IN modules (embedded + core paths
resolve first, untouched); the mapping applies to installed packages
only. One name → one directory; collisions refuse at INSTALL (#280).

### Manifest format

- `~/.config/tmax/tlpa/<pkg>/tlpa.json`:
  `{"name": <string>, "version": <semver>, "tmaxVersion": <range>,
  "modules": [<string>]}`
- **Name grammar (shared with #280)**: `[a-z0-9][a-z0-9-]{0,63}` — the
  loader tolerates-but-warns on legacy directory names.
- Strict JSON parsing; a malformed manifest → THAT package's modules
  refuse to load with a named error (other packages unaffected).
- `tmaxVersion` is REQUIRED (`"*"` declares unconstrained intent);
  ranges are checked-and-rejected via the shared range engine —
  incompatible or invalid = a named rejection error (no warn-only path).

### Common load path

- Discovery PRE-REGISTERS all installed packages' manifests (the async
  startup scan only fills the registry); `require-module` consumes the
  registry SYNCHRONOUSLY.
- Scan outcomes: require for an installed-but-unscanned package →
  `package scan pending`; post-scan unknown name → `unknown package`
  (never pending); a failed scan (I/O) → `package scan failed: <err>`
  for every require of an installed package. Built-in modules are NEVER
  pending (they bypass the registry). SCAN-STATE errors (pending /
  failed) return BEFORE the generic search roots — they are global
  facts a cwd-relative file must not shadow; post-scan UNKNOWN-ness is
  name-specific and defers to the roots ("the mapping applies to
  installed packages only"), surfacing only when they also miss.
- Duplicate loads (discovery + require racing): idempotent — same
  content re-registers as a no-op.
- Two discovered DIRECTORIES claiming one name (hand-copied duplicates):
  load-time FIRST in scan order wins + a `*Messages*` warning naming the
  shadowed path.
- Nested module definitions: every `(defmodule ...)` a package file
  declares is validated against the package's declared `modules` list at
  load (via the REAL parser's forms, never a regex — strings and
  comments can neither hide nor fake a declaration) — an undeclared
  nested module is a LOAD FAILURE for the package (the manifest is the
  contract).

## Completion criteria

- [ ] Manifest grammar + strict-parse isolation (one bad package never
      blocks another); name-grammar tolerance-with-warning on legacy dirs
- [ ] Version rejection via the shared range engine (`src/utils/semver-range.ts`
      — one implementation, #283 consumes it later); no warn-only path
- [ ] Common path: pre-registration + synchronous consume; the three
      named scan errors; idempotent duplicate loads; nested-module
      contract enforced; shadow-duplicate first-wins + warning
- [ ] Editor boot wires the registry + async scan; built-ins unaffected

## Boundary

IN: the registry, the loader seam, the semver-range module, boot wiring,
tests. OUT: install/uninstall/update (#280), trust gate (#281), hot-load
(#282), catalog (#283), docs (#284).
