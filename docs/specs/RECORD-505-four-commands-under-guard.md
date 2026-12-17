# RECORD-505 — the record of the run of the four commands under the guard (#505)

The history of the rounds of `SPEC-505-four-commands-under-guard.md`. A section is added after
each round, and a line by finding in the table; nothing that is written is reworded, but for the
Status of a finding, which each round brings up to date. A correction is a new line that says what
it corrects. This file is never read whole in a round: a round reads the spec, the section of the
round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|

## Measured before round 1

One line by measure: what was measured, by what, what was observed. The branch starts from main
`1c4fd690`.

- **The tree before the piece, read for the census (2026-12-17, 09:00 to 13:20):** `--stop` was in
  `FREE_FLAGS` and `--apply` in `MODIFIER_FLAGS` (`src/cli/daemon-call-guard.ts`); `--workspace-new`
  was in `GUARDED_FLAGS`, which `isGuardedCall` reads on both doors; the bridge read no guard and
  dialed `socketOverride ?? defaultSocketPath()` (`bin/tmax-mcp-confirmation.ts`), and
  `defaultSocketPath()` reads `TMAX_SOCKET` first and the canonical socket after
  (`src/core/socket-path.ts`); the config
  planted `[bridge, "fikra", token]` and no socket (`backend-claude.tlisp`); the sweep scans the
  process table and every `tmax*` folder under `/tmp` (`src/server/sweep.ts`: `findLocks`,
  `discover`); `make-process` gives a child `process.env` of the daemon and the extras
  (`src/editor/tlisp-api.ts`).
- **The questions put to the user before round 1 (09:32), with the options recommended by the tab,
  and the answers (13:10):** Q-1, is a sweep admitted by the three private settings — (a) the same
  rule as the calls that evaluate (the text of the issue); (b) only `--not-private`. Recommended
  (b). Answered **"Only --not-private"**. Q-2, which socket the bridge dials — (a) the daemon's;
  (b) the default one always. Recommended (a). Answered **"The daemon's socket"**.
- **CORRECTION (13:50), of the premise of Q-2 as the tab put it:** the tab wrote that the bridge
  "always dials the default socket unless a third argument names one". That was read from the
  NAME of `defaultSocketPath()` and not from its body: it reads `TMAX_SOCKET` first. Measured
  by hand (`GRADE/guard2/505/bridge-by-hand.log`, the bridge of `1c4fd690` and the bridge of the
  piece, each with the three private settings and no third argument): on BOTH the request
  `confirmation/mediate` reached the listener on `TMAX_SOCKET`. **The bridge already dialed the
  daemon's socket; the piece changes nothing there.** The decision of the user is what the code
  held; the two rows of the socket are rows that were missing (the row "TMAX_SOCKET of the daemon"
  is green on the bridge of `1c4fd690` too: `GRADE/guard2/505/files/red/
  test_unit_mcp-confirmation-shim.505-on-old-bridge.log`).
- **The RED run on the tree before the piece** (`GRADE/guard2/505/files/red/`, the six files one
  at a time with private settings typed; `GRADE/guard2/run-files-505.sh red no-typecheck …`):
  - `test/unit/daemon-call-guard-505.test.ts`: 0 pass, 1 fail — the file cannot load: the exports
    `FLAG_ONLY_FLAGS`, `isFlagOnlyCall`, `flagOnlyRefusalText` and `gateOfSweep` are not there.
    Its rows were not seen red one by one before the change; the mutation run at the first 9 is
    what tells whether each row can fail.
  - `test/unit/daemon-call-guard-505-doors.test.ts`: 0 pass, 1 fail — the file cannot load
    (`flagOnlyRefusalText`).
  - `test/unit/daemon-call-guard-505-live.test.ts`: 6 pass, 2 fail — a bare `--stop` through
    `bin/tmax` answered exit 0 (the stop sequence ran on the stand-in: nothing was there) where the
    row expects exit 1; `--stop` with the HOME the fixture names as the account's stopped the
    private daemon of the row (the lock and the socket were gone) where the row expects a refusal.
    The six rows that must keep working were green before (the flag, the settings, `--workspace-new`,
    a dry run).
  - `test/unit/mcp-confirmation-shim.test.ts`: 3 pass, 5 fail — the bare bridge exited 0 and
    printed nothing where the row expects a refusal; the three old rows of #220 are red because
    the helper now starts the bridge with the flag, which the old bridge takes for its source.
    **The two rows of the socket timed out for a reason of the HARNESS, not of the bridge:** the
    row asked for the answer after it could arrive (the fake daemon answers at once; the helper
    gives a message to the waiter that is there, and there was none). A slip of the tab, found
    when the same two rows timed out on the tree of the piece; repaired (the waiter is registered
    before the question is sent). **Run again on the bridge of `1c4fd690` with the harness
    repaired** (`…red/test_unit_mcp-confirmation-shim.505-on-old-bridge.log`, the three rows of
    #505: 1 pass, 2 fail): the bare bridge is red (no refusal); the row "TMAX_SOCKET of the
    daemon" is GREEN (a row that was missing); the row of the third argument is red (the flag is
    taken for the source).
  - `test/unit/fikra-approvals.test.ts`: 38 pass, 1 fail — the args of the config were
    `["fikra", token]`.
  - `test/unit/daemon-call-guard-scripts.test.ts`: 0 pass, 1 fail — the file cannot load
    (`FLAG_ONLY_FLAGS`).
- **By hand, the bridge of `1c4fd690` and the bridge of the piece, on private folders**
  (`sh GRADE/guard2/measure-bridge-505.sh`, 13:52; the log `GRADE/guard2/505/bridge-by-hand.log`):
  bare (no flag, no `TMAX_SOCKET`, a private `HOME` and `TMPDIR`, the stand-in of the default
  socket in `SUDO_UID`) — the old bridge printed nothing and exited 0; the new one prints the
  refusal of #502 (`tmax: refused … TMAX_SOCKET is not set … scripts/run-tmax-private.ts …
  --not-private`) and exits 1. With the three private settings and no third argument — on both
  the request reached the listener on `TMAX_SOCKET` and the answer came back.
- **The rows of the piece green on the tree before round 1, the files one at a time, the four
  typechecks first** (`GRADE/guard2/505/files/green4/`; the counts read from the logs by
  `GRADE/guard2/summarize-run.ts green4`; typecheck exit 0): cli-launcher 8 pass, 0 fail;
  daemon-call-guard-505-doors 6 pass, 0 fail; daemon-call-guard-505-live 8 pass, 0 fail;
  daemon-call-guard-505 10 pass, 0 fail; daemon-call-guard-live 25 pass, 0 fail;
  daemon-call-guard-scripts 11 pass, 0 fail; daemon-call-guard 29 pass, 0 fail;
  fikra-approvals 39 pass, 0 fail; mcp-confirmation-shim 8 pass, 0 fail; server-sweep 18 pass,
  0 fail; stop-sequence-deps 4 pass, 0 fail; stop-sequence 26 pass, 0 fail;
  sweep-reap-escalation 2 pass, 0 fail. **In the run green2 three rows C-21 of the live file of
  #502 were red** (no lock where a row read one; a socket left): green in green3 and green4 with
  the same code on their path. The cause was not read.
- **Not run, and why:** `test/integration/stop-embedded.test.ts` (the real default socket); a
  sweep with `--apply` through a real entry (C-3 of the spec).

## Rounds

(none yet)
