# RECORD-888 — the record of the run of pi reports itself to the editor (#888)

The history of the rounds of `SPEC-888-pi-reports.md`. A section is added after each round, and a
line by finding in the table; nothing that is written is reworded, but for the Status of a finding,
which each round brings up to date. A correction is a new line that says what it corrects. This
file is never read whole in a round: a round reads the spec, the section of the round before, and
the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it. The Status
names rounds, never a sha: the commits of a fix are named, by sha and subject, in the section of
their round.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| | | | | | |

## Measured before round 1

Measured on the branch `issue-888` (from main `05664b52d`) by two probes of the tab (`GRADE/888/probe-pi-1.ts`,
`probe-pi-2.ts`, each under `scripts/run-bounded.ts`; their logs `GRADE/888/logs/probe-pi-1.log`,
`probe-pi-2.log`, `probe-pi-2b.log`). The real pi was run ONLY under a private HOME and a private folder of
configuration, in a pseudo-terminal, with an environment of its own — a white list of eleven variables: no
key, no socket and no variable of the account reached it. Nothing was read or written under `~/.pi` of the
account: the package of pi was read where it is installed (`/Users/mekael/.nvm/versions/node/v24.13.1/lib/node_modules/@earendil-works/pi-coding-agent/`,
read only). The lock of the machine was held by the tab `GH909` from 13:24:59, and the load was 128 to 140
at 14:04: every time below is a time under that load, not a measure of a cost.

- **M-1 — the real pi 0.82.1 starts and ends under a private root** (`probe-pi-1.log`, 14:04). `pi --version`
  answers `0.82.1`. pi started in a pseudo-terminal of 110 by 32 with a private `HOME`, a private
  `PI_CODING_AGENT_DIR`, a private `TMPDIR`, `PI_OFFLINE=1`, `PI_TELEMETRY=0`, `PI_SKIP_VERSION_CHECK=1`,
  `npm_config_prefix` a private folder and `NPM_CONFIG_UPDATE_NOTIFIER=false`, in an empty folder of work:
  no prompt of trust (a project without resources), and its prompt stands — the model shown is
  `claude-opus-4-8 • medium` with no key, and no prompt is sent. It wrote nothing for 4.3 s and its screen
  (12,592 bytes) stood at 12.9 s. It prints two lines before its screen (`fd not found. Offline mode enabled,
  skipping download.`, `ripgrep not found. …`). Ctrl+D ends it: exit 0, about 550 ms after the key. The
  command line of its process is `node /Users/…/bin/pi` at 4 s and `pi` at 20 s: pi sets the title of its
  process after its start. `programNameOf` (the reader of the family of a terminal) names `pi` in both.
- **M-2 — the two points through an extension, on the real pi** (`probe-pi-2b.log`, 14:06). A probe extension
  in `<PI_CODING_AGENT_DIR>/extensions/probe.ts` is loaded. Its factory runs once; `session_start` fires with
  `reason=startup`, `ctx.mode=tui`, `ctx.hasUI=true`, and `ctx.sessionManager.getSessionId()` answers a UUID
  (`01a2b61b-c5ea-751c-8ca4-db8031ad8be3`); then `resources_discover`. No `project_trust` fires in a project
  without resources. With no prompt sent there is no `agent_start` and no `agent_settled`. Ctrl+D fires
  `session_shutdown` with `reason=quit`. The title of the process becomes `pi` at 9,766 ms (668 ms the first
  look). After the run `HOME` holds NOTHING: `auth.json`, `models-store.json`, `settings.json` and `sessions/`
  are under the folder `PI_CODING_AGENT_DIR` names. The first run of this probe (`probe-pi-2.log`) crashed on
  a log it read before the file was there: its pi was ended by the runner with the group of the probe, and
  the table of processes held nothing of the two probes after it.
- **M-3 — what the documents of pi 0.82.1 say** (`docs/extensions.md`, `environment-variables.md`,
  `security.md`, `usage.md`, `session-format.md` of its package): `PI_CODING_AGENT_DIR` overrides its folder
  of configuration (by default `~/.pi/agent`); the extensions are found in `~/.pi/agent/extensions/*.ts` (and
  `*/index.ts`), project-local ones only after trust; an extension is a default export — a factory that takes
  its API, synchronous or awaited — and it subscribes with `pi.on("session_start", async (event, ctx) => …)`:
  the reasons of the start are `startup`, `reload`, `new`, `resume` and `fork`. `agent_end` fires when a run
  of the agent ends while pi may still retry, compact and go on; **`agent_settled` fires when pi will not go on
  by itself** — the point of an end of a turn. The session id is `ctx.sessionManager.getSessionId()`. The
  prompt of trust is shown only for a project that holds resources (`.pi/settings.json`, `.pi/extensions`,
  `.pi/skills`, `.pi/prompts`, `.pi/themes`, `.pi/SYSTEM.md`, `.agents/skills` in it or above it), and a
  factory is asked to start no resource of the background: the handlers do.
- **M-4 — the seams in the tree** (`rg` on main `05664b52d`): `exec-lookup` (`src/editor/api/grep-ops.ts:169`:
  `Bun.which`, no shell, `t` or `nil`) is the primitive that says whether a program is on the PATH — and Bun
  1.4.5 reads the PATH of the START of the process (the lesson of the tab of #909). `getenv` is of the
  standalone profile alone (`src/tlisp/profiles/standalone.ts:111`): the editor cannot read the environment of
  its process. `tmax-agent-hook-path` (`src/editor/tlisp-api.ts:319`) answers the script from the tree, or
  from the cache through `assetInstalled` (`src/editor/api/embedded-asset.ts`) when tmax runs compiled;
  `file-mkdir` makes the parents of a folder. The engine needs no change: `agent-report-of-agent-p` compares
  the agent of a report with the program of the manifest (`pi` for `pi.tlisp`), `stop` is in
  `agent-events-of-a-turn-end`, and `session-start` binds the session and maps no state.
- **M-5 — what pins the build** (`rg -n '\-\-asset' test scripts`): no row names the assets of `build:tmax`
  (four rows say of `build:tlisp` that it has none). The rows of piece 3 that read the entries of the reference
  pin two sentences of `tmax-agent-hook-path` and eleven of `agent-hooks-install` (`agent-hooks-811d.test.ts`).
- **M-6 — the roots of the probes**: `/var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T/p888-AUapns`,
  `p888-GNIcoo` and `p888-j4L95e`, removed each by its literal name after it was read.

## The build

To be written as the piece is built.
