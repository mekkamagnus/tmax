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
| F-1 | 1 | C-7 | MINOR | The compiled branch of `tmax-agent-hook-path` was read by no row; the row written for it found that the primitive read the asset under a path that is not there in the binary (an asset is under its basename) — for the script of claude and codex as for the extension | fixed after round 1 (`3d68c4087`; the rows in `binary-info-332`) |
| F-2 | 1 | C-4 | MINOR | The reason printed by the skip named one of the two places the row looks at | fixed after round 1 (`60d7439f4`) |
| F-3 | 1 | C-2 | MINOR | The lookup of the client was not the one of the hook script (the first folder of the PATH against the first name wherever it is); a comment of the row said the contrary of its assertion | fixed after round 1 (`3d68c4087`, `60d7439f4`) |
| F-4 | 1 | none (a line of the record, M-14) | MINOR | Two sentences of M-14 were by hand: no paper says that no pi was left and that the root was removed | corrected after round 1 (M-15) |
| F-5 | 1 | none (lines of the record, M-7 and M-9) | MINOR | No paper says that the pi of M-7 ended; and the paper of M-14 shows Ctrl+D ending pi three times in a terminal of the daemon, where M-9 says the key does not end pi there | corrected after round 1 (M-15) |
| F-6 | 1 | none (the summary of the evidence) | MINOR | The summary carried the test of the binary on main as a paper of the piece, and its text named `cost-1-under-lock.log` where the paper of the round is `cost-2-under-lock.log` | said after round 1 (the prompt of the next round names `cost-2`) |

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

- **M-7 — the end of a turn on the real pi, with a LOCAL STAND-IN for the model** (`GRADE/888/probes/pi888-turn.test.ts`,
  its log `GRADE/888/logs/probe-turn-1.log`, 14:45:56 to 14:46:17; NOT under the lock, the load about 6 to 8: the
  ORDER of the events is the fact here, not a cost). No token, no credential, nothing leaves the machine: the model
  is a server of the probe on 127.0.0.1 that answers the Chat Completions of OpenAI with one word; pi reads it from
  the `models.json` of its private folder of configuration (provider `standin`, `--model standin/one`). The real pi in
  a terminal of a private daemon of the probe, the extension where the installer puts it. The prompt was typed in the
  terminal of pi: the stand-in was asked ONE time (`POST /v1/chat/completions`, `stream=true`, 5,918 bytes); the fact of
  the terminal read `working` by `working_literal` at +537 ms; the report `stop` was first read on the daemon at +730 ms,
  191 ms old against `output-ago` 184 ms: **pi drew its screen again within about 7 ms of its own report**, and the
  sample read `idle` by the fallback of the screen rules. No sample read `done` by `report:stop` — as on Codex (27 to
  37 ms, RECORD-811 M-29), where on Claude Code the report stands for 0.7 to 1.7 s. The session of the two reports
  (the start and the end) is the same: `01a2b63f-d12e-7d51-b108-fc01f12017d8`.
- **M-8 — pi is NOT on the PATH of the tab** (14:38): `command -v pi` answers nothing (exit 1); the PATH of the tab
  names `/Users/mekael/.nvm/versions/node/v18.13.0/bin`, and pi lives under v24.13.1 — which is the default of nvm
  (`~/.nvm/alias/default`): a shell that sourced nvm has pi on its PATH. So the first red of the row of the real pi was
  a SKIP, and a real `exec-lookup` in a daemon started from this PATH says that pi is not installed. The row looks on
  the PATH of the run, then among the versions of nvm under the HOME of the run (the names of its files alone); the
  installer of that row runs in the editor of the process, with the lookup doubled.
- **M-9 — Ctrl+D typed through `shell-send` did not end pi in a terminal of the daemon** (read twice: the turn of M-7
  — "pi is STILL RUNNING" ten seconds after the key; the row of the real pi, `GRADE/888/logs/build-7.log`: "it was
  ended by SIGTERM to its pid"), where in a pseudo-terminal of its own pi ends by Ctrl+D in about 550 ms (M-1, M-2).
  A probe to tell whether the key reaches a program of the daemon at all was written and gave no answer (its own
  faults). The cause is NOT found; for the lead. The row ends pi by the number the run owns (SIGTERM to its pid, its
  start time read again), as the order asks.
- **M-10 — a file named `tmax-…` is ignored by the tree** (14:43): the rule `tmax-*` of `.gitignore` (line 25, meant
  for built binaries) ignores `hooks/tmax-agent-report.ts`. `git add` left it out, staged the three other files of the
  commit and answered 1: the commit chained after it by `&&` was not made, and the next commit took the three in. Read
  in `git show --stat` a minute later. Nothing was pushed: the three commits were undone softly and made again. The
  extension in the tree is `hooks/pi-agent-report.ts`, as the script is `hooks/agent-report.sh`; installed, it is
  `tmax-agent-report.ts`, as the script is `tmax-agent-report.sh`.
- **M-11 — the neighbours, each ALONE under the lock** (`GRADE/888/kit/neighbours.sh`, the logs
  `GRADE/888/kit/logs/nb-1-a.log` to `nb-1-d.log`, the chain `nb-1-chain.log`; under the lock from 14:49:52 to
  15:15:57, the load 7.18 at the start and 11.5 at the end; the environment of the account inherited, a private HOME,
  TMPDIR and socket by `one-here.ts`): **28 of 30 files exit 0** — `agent-hooks-811d` 40 of 0, `agent-list-811c` 21 of 0,
  `agent-state-manifest-811b` 39 of 0, `command-docstrings-429` 23 of 0, `tlisp-repl-393` 25 of 0,
  `editor-api-registry` 12 of 0, `chore44-baseline-inventory` 7 of 0, `special-forms-428` 19 of 0,
  `description-rules-447` 15 of 0, `daemon-call-guard` 29 of 0, `daemon-call-guard-live` 25 of 0, `vectors-reader-440`
  25 of 0, `buffer-append` 11 of 0, `io-encode` 10 of 0, `capture-tab-bar-411` 14 of 0, `editor-api-context` 12 of 0,
  `mode-leader-canary` 13 of 0, `observability` 12 of 0, `run-commands-500` 18 of 0, `save-changed-file-624` 12 of 0,
  `server-daemon` 3 of 0, `server-sweep` 18 of 0, `ts-commands-839` 19 of 0, `wiki-link-follow-create` 27 of 0,
  `adw-flow` 122 of 0 (709 s), `daemon-call-guard-505-live` 9 of 0, `teval-error-output` 1 of 0,
  `tlisp-reference-469` 30 of 0 (446 s). Two were red:
  - **`daemon-call-guard-scripts`, 10 pass 1 fail — the piece's, and fixed**: a pin of the number of the files of the
    table with the three settings (`toBe(13)`) that the search of the counts had not found. It says 14 now; alone
    again (`GRADE/888/logs/nb-scripts-2.log`): **11 pass, 0 fail**.
  - **`binary-info-332`, 0 pass 1 fail — NOT the piece's**: the file builds the binary with the `bun` of the PATH, which
    is **1.3.9** in the shell of this tab (`/usr/local/bin/bun`), and the build fails with `ModuleNotFound resolving
    "./src/tlisp/core"`. **The same file on a DISPOSABLE COPY of main `05664b52d`, the same way, is red with the same
    error** (`GRADE/888/kit/logs/nb-main-332.log`: 0 pass, 1 fail). With the 1.4.5 of the order first on the PATH, on
    the branch: **3 pass, 0 fail** (`GRADE/888/logs/nb-332-bun145.log`) — the binary builds with the new asset.
- **M-12 — the row of the real pi under a private HOME is SKIPPED** (`nb-1-c.log`, `nb-1-d.log`): the runner gives the
  run a private HOME, so no `.nvm` is found under it and no `pi` is on the PATH: the row prints its reason
  (`C-4 the real pi: SKIPPED on this machine — no pi is on the PATH of the run`) and the file answers **20 pass, 0
  fail, 1 skip** (19.7 s; 19.9 s under a temp folder as long as the one of the wrapper of the suite). It runs where the
  HOME of the run is the HOME of the account — alone, by hand (`build-5.log` to `build-8.log`: 21, then 24 pass) — and
  is skipped in the suite. A skip is never a pass; it is said, not hidden (Q-7 of the spec).
- **M-13 — RED on main** (`GRADE/888/kit/logs/red-on-main-1.log`, by `one-on-tree.ts`): the file of the piece copied
  alone into a disposable copy of main `05664b52d` (made by `git archive`): **0 pass, 1 fail** at its first line —
  `Cannot find module '../../hooks/pi-agent-report.ts'`: the extension is not there.

- **M-14 — the cost, under the lock, the load in its log** (`GRADE/888/kit/probe-cost.test.ts` by `cost-lock.sh`, the
  log `GRADE/888/kit/logs/cost-2-under-lock.log`; taken 15:36:31, ended 15:36:46; the load 2.98 / 4.11 / 6.97 at the
  start and 3.09 / 4.09 / 6.91 at the end; tmax from its SOURCES, the client by `bin/tmaxclient` under bun 1.4.5):
  1. the chain of a report through the EXTENSION (the handler awaits its client; the report is on the daemon): thirty
     calls — **min 62 ms, median 64 ms, p95 69 ms** (three warm-ups left out);
  2. the chain of the HOOK SCRIPT for comparison (`sh hooks/agent-report.sh pi`, its JSON on stdin, to its end):
     thirty calls — min 72 ms, **median 76 ms**, p95 80 ms. The extension is not the slower way to report;
  3. the REAL pi 0.82.1: from its launch typed in the terminal of tmax to the report of the start of its session read
     on the daemon — **2,810 ms at the first launch, then 1,478 ms and 1,469 ms** (a new session each).
  The line after them was not printed: a parenthesis was left out of an eval of the probe, and its `finally` named a
  variable out of its scope. The three numbers were printed before, and the daemon was shut down; no pi was left in the
  table of processes after the run, and the root of the probe was removed by its literal name.

- **M-15 — two corrections of this record (round 1, F-4 and F-5)**. (a) **M-9 said too much.** The paper of the cost
  (`cost-2-under-lock.log`: 14.88 s for the whole probe, three launches) shows Ctrl+D typed through `shell-send`
  ENDING pi three times in a terminal of the daemon — each launch waited 400 ms and was ended by the key, or the probe
  had run a minute more. So the key does not end pi in the ROW of the real pi (after the view of the terminal was left
  by `shell-exit` and the real client had drawn the list; `build-7.log`) and after a turn (M-7); in a terminal whose
  view stays shown it ends pi. The cause of the two cases where it does not is not found; for the lead. (b) **Two
  sentences of M-14 and one silence of M-7 were by hand.** That no pi was left in the table of processes after the
  probe of the cost, and that its root was removed by its literal name, were read by `ls` and `ps` in the shell of the
  tab: no paper holds them. That the pi of M-7 (pid 24570) ended was read the same way at 14:47 — none was left —
  after the paper said `STILL RUNNING` and the terminal was killed.
- **M-16 — a defect of the compiled binary, found by the row the first round asked for** (F-1). An asset of the
  binary is embedded under its BASENAME (`src/editor/editor.ts`: `--asset ./src/tlisp/core` lands at
  `/$bunfs/root/core`), and `tmax-agent-hook-path` read `/$bunfs/root/hooks/<file>` since piece 3 of #811. Asked of
  the binary built from this tree with the 1.4.5 of the order (15:55, a private trio typed in the command):
  `/$bunfs/root/agent-report.sh` is there, `/$bunfs/root/hooks/agent-report.sh` is not. **Asked of the binary the
  USER runs** (`/usr/local/bin/tmax`, the build of `9ef7ce59f` of the main checkout; 15:56, under a private trio
  typed in the command, its daemon stopped by `--stop` on the same socket): `(tmax-agent-hook-path)` answers `ENOENT:
  no such file or directory, open '/$bunfs/root/hooks/agent-report.sh'` — **so `M-x agent-hooks-install` fails in the
  compiled editor on main.** The primitive reads `/$bunfs/root/<file>` now, for the script and for the extension
  (`3d68c4087`). The rows: in `test/integration/binary-info-332.test.ts`, two (the script and the extension), seen
  RED first on the code of the round (`GRADE/888/logs/round-1-fix-binary.log`: the binary answered an error for the
  script and nothing for the extension), then **green** (`round-1-fix-binary-2.log`). The first rows of that file (a
  cold start of a binary of 104 MB just built) were red by their bound of 5 s in these runs, under the load of the
  suite of GH909 (34 to 40); the whole file was **3 pass, 0 fail** at a load of 11 before the rows were added
  (`nb-332-bun145.log`). It is read again under the lock in the chain of the end. With the `bun` 1.3.9 of the PATH of
  the tab the file is red at its build, on main as on the branch (M-11).

- **M-17 — the HOME of the account and the runs of pi in this tab** (the lead, 2026-12-27 at about 16:55: "A rule of
  the user was broken in this tab: pi is NEVER run under the HOME of the account … M-12 says the row of the real pi
  ran there by hand"). **A correction of M-12 first**: its sentence "It runs where the HOME of the run is the HOME of
  the account" was said of the PROCESS OF THE TEST — under the private HOME of a runner the row finds no pi and is
  skipped — and it reads as if pi itself ran under that HOME. Read from the code and the papers:
  - **Every start of pi in this tab was made under a private HOME.** The row of the real pi starts pi through a
    launcher with `env -i` and a white list of variables: `HOME='<a folder made by the row>'`,
    `PI_CODING_AGENT_DIR='<the same folder>/.pi/agent'`, a private `TMPDIR`, a private `npm_config_prefix`,
    `PI_OFFLINE=1`, the two variables of its terminal (`test/unit/pi-reports-888.test.ts`, the lines of the
    launcher); the daemon of the row runs under the same private HOME; the installer is asked in the editor of the
    process after the row reads that the HOME of the process is the private one. `pi --version` runs with three
    variables: the PATH, the private HOME and the private `PI_CODING_AGENT_DIR`. The probes (M-1, M-2, M-7, M-14) start
    pi the same way. **pi was never started with the HOME of the account in its environment.**
  - **What those runs READ under the HOME of the account** (by the tab's own code, not by pi): the NAMES that match
    `versions/node/*/bin/pi` under `~/.nvm` — the lookup of the row at the load of the file, when the file runs with
    the HOME of the account (`build-5.log` to `build-8.log`, `round-1-fix-piece.log`; under a private HOME it reads
    none); the package of pi under `~/.nvm/versions/node/v24.13.1/lib/node_modules/@earendil-works/pi-coding-agent/`
    — its code is run and its documents were read by the tab (read only; searched at 17:00 to a depth of four for a folder
    `.cache` and to a depth of six for a file of jiti newer than the first probe: none); and the names of the directories of the PATH of the account
    (`command -v pi`).
  - **What pi may have read or written under the HOME of the account by its own code: nothing, by what was read.**
    pi finds its home by `os.homedir()` and by `process.env.HOME || homedir()` (read in its `dist`: `config.js`,
    `package-manager.js`, `trust-manager.js`, `utils/paths.js`, …), and by no call keyed to the uid (searched in its
    `dist`: `userInfo(`, `getuid(`, `geteuid(`, `getpwuid` — none). On node v24.13.1, under a private HOME,
    `os.homedir()` answers the private folder (measured at 17:00 on node alone: pi was not run); `os.userInfo().homedir`
    would answer the HOME of the account, and pi does not call it. M-2 measured the same end: after a start and a
    shutdown of pi under a private `PI_CODING_AGENT_DIR`, its private HOME held nothing. Its other folders follow
    `homedir()` too (`~/.bun/install/global/node_modules`, `~/.cache/huggingface/token` of its extension of llama):
    under the private HOME.
  - **UNKNOWN, because it was not read**: whether a file under `~/.pi` of the account changed today. The order of the
    tab forbids reading or writing there, and no command of this tab listed that folder or opened a file in it; so
    the folder was not read to confirm what the code says. Not read either, for a change: `~/.cache` and
    `~/.config` of the account. No command of the tab wrote there on purpose: every daemon of the tab ran under a
    private HOME, and every call of the binary of the user typed a private socket, HOME and TMPDIR in the command
    (15:55 and 15:56, M-16).
  - **What stands by the word of the lead**: pi will not be run under the HOME of the account in any step of the
    landing; it was not before. The row of the real pi is not run again by hand: in the chain it runs under the
    private HOME of the runner, where it is skipped and says so. The lookup of the row under `~/.nvm` of the HOME of
    the RUN is Q-7 of the spec, put to the user (recommended (a); (b) a variable of the environment names the pi of
    the machine, and nothing under the HOME of the account is read).
- **M-18 — the walk of the chain refused its 35 mutants: one blank was missing** (`GRADE/888/kit/landing/c1-walk.log`,
  16:51:24 to 16:51:27). The control of the walk was green under the filter (23 pass, 0 fail); then every mutant
  answered `REFUSED: the tree holds tracked changes (a walk starts on a clean tree):` with an EMPTY list, on a clean
  tree. The cause, read in the bytes of the script and measured at 17:03 on a clean tree: the test of the tree was
  written `[ -n "$(git status --short | grep -v '^?? ')"]` — no blank between the quote and the bracket — and in bash
  3.2 that test is ALWAYS true (the quotes of the empty answer are lost, and `[ -n ]` asks whether `-n` is not empty):
  the same line WITH the blank answers clean. Nothing was applied: the chain counted 0 tracked files changed after
  the walk, and the suite ran after it on the head. The script reads the dirty lines into a name and tests the name
  now, and was seen to let a clean tree through. **The walk is NOT made**: it runs again under a take of its own
  (`walk-lock.sh`) on the head that lands. **Lesson**: a refusal is tried on what it must let through before it is
  trusted — the refusal had been read, never its other side.

- **M-19 — the second take refused on a clean tree too, and a removal by a name not typed** (2026-12-27, about 17:50
  and 18:10). The take `n2` (`GRADE/888/kit/logs/n2-take.log`... its line is in the output of the take, no log of the
  chain was made) held the lock for **131 ms** and answered `REFUSED: the tree holds tracked changes; nothing runs`,
  exit 2, on a clean tree: the same test as M-18, written the same way — a quote and a bracket with no blank between
  — in `end2.sh`, written AFTER the first slip was mended in `walk-one.sh`. Measured on the line itself at 18:09:
  under `sh` and under `bash` it refuses a clean tree. Both scripts read their dirty lines into a name now, and each
  was tried BOTH ways before it was trusted again (it lets a clean tree through; it refuses a tree with ` M f`). The
  place in the queue was lost once more; the take was queued again as `n3`. **And a slip of the tab against the rule
  of the table of CLAUDE.md** (a removal by exact literal name): the disposable repository of nothing in which the
  refusal was tried was removed through the name `mktemp` had answered in the same command (`/bin/rm -rf "$T"`), not
  through a literal — a folder the same command had made under `/tmp/p888g-<six>`, and nothing else was near it. It
  is said here because the rule admits no exception, and it will not be made again.
- **M-20 — the names NEW in the suite, alone on both trees; the walk of the mutants** (the take `n3`,
  `GRADE/888/kit/landing/n3-chain.log`; under the lock from 18:09:08 to 18:31:19; the load 7.9 to 9.9).
  - **The eight new names are not the piece's**: the seven files that hold them, each ALONE under the lock on the
    BRANCH (`logs/n3-branch.log`, 18:09:08 to 18:12:44) and on the TREE OF MAIN `05664b52d` (the clone the chain
    made; `logs/n3-main.log`, 18:12:44 to 18:16:40): **7 of 7 green on both** — `process-ops` 5 of 0, `alt-chord-399`
    40 of 0, `definition-source-426-real` 2 of 0, `hscroll-497-client` 24 of 0, `at-point-popup-client-807` 9 of 0,
    `agent-list-811c` 21 of 0, `repl-completion-client-839` 10 of 0. They are rows of the real client, red by their
    own bound under the load of the suite (28 at its end).
  - **The walk** (`logs/n3-walk-under-lock.log`, 18:16:40 to 18:31:19; the control under the filter — the row of the
    real pi left out — 23 pass, 0 fail; the tree at the end: 0 tracked files changed): of the 35 mutants,
    **30 killed** as the script read them; **2 misread as faults and KILLED** — E8 (the handler does not await its
    client) 17 pass 6 fail, E14 (the last folder of the PATH wins) 14 pass 9 fail: both runs ended whole, and the
    `SyntaxError` the reader took for a module that did not load was a ROW's own `JSON.parse` on an empty stdin
    (`logs/walk-E8.log`, `walk-E14.log`); the reader counts only a module that cannot be found now. **1 stood and was
    killed after its row**: E10 (`?? ""` answered `"term-none"` for the variable of the terminal) — no row had
    `TMAX_AGENT_TERMINAL` ABSENT from the environment, only empty; the row of the guards asks a third case
    (`7e387395e`), and the mutant was walked again: **22 pass, 1 fail** (`logs/walk-E10.log`), the file at HEAD
    after. **2 STAND, equivalent by measure**: E6 (`child.once("error", end)` made mute: on a start that fails, node
    emits `close` after `error`, and the row of a client that cannot be started stays green) and I4 (the guard
    `(file-exists-p folder)` dropped: `file-mkdir` of a folder that is there answers `false` and throws nothing in
    the editor, as its rows showed under the mutant). Both lines stay: the first names what ends a delivery that
    fails to start, the second is the shape of `agent-hooks-install-for` beside it.
  - **On the head that lands** (the code of the chain and one row more): the file of the piece **23 pass, 0 fail, 1
    skip** and `daemon-call-guard-scripts` **11 pass, 0 fail**, under a private HOME (`logs/end-piece.log`, 18:36);
    the three typechecks exit 0 (18:34). The delta from the head of the chain `969a5ce92` is: two commits of the
    record, and one row in the file of the piece. No source of the editor, of the daemon, of a client or of the
    extension changed: the suite and the sweep are not run again; the typechecks and the file that sees the delta were.

## The build (2026-12-27, 14:20 to 15:25)

- **RED first, by stages** (`GRADE/888/logs/`): `red-stage1c.log` — the rows against a SKELETON of the extension (its
  three constants, a factory that does nothing, a lookup that answers nothing) and the installer, the primitive and
  the manuals of main: **0 pass, 20 fail, 1 skip** (the row of the real pi: skipped, M-8), each by its defect (no
  handler to call; nothing under `~/.pi`; `(tmax-agent-hook-path "pi")` refused by its count of arguments; the asset
  not in the build line; the sentences not in the entries). Three runs before it (`red-stage1.log`, `-1b.log`) were
  faults of the ROW: a template literal never closed on line 277, a quote and a parenthesis slipped on line 495 — the
  first symptom far from both. M-13 is the red on the tree of main.
- **Builds, each read in what it received** (`build-1.log` to `build-8.log`): 12 pass 9 fail → 14 of 7 → 16 of 5 → 20
  of 1 → **21 pass, 0 fail** (`build-5.log`, 41.5 s) → the same after the extension took its name of the tree
  (`build-6.log`, 38.6 s) → **24 pass, 0 fail** with the three rows the list of mutants asked for (`build-7.log`,
  46.5 s; `build-8.log`, 26.1 s). More rows were wrong than the code was: a stand-in that counted its last empty line;
  a lookup compared with a realpath; two readers that wrapped JSON in the converter of the values of T-Lisp; two
  `sort()` compared on a copy; an expected list typed out of its order; a file written without its executable bit;
  a wrapper's stdin that kept two payloads on one line; a `.info` quoted the way makeinfo does; the row of the real pi
  that never left the view of the terminal before it opened the file (the row of piece 2 calls `shell-exit` first) —
  its failure printed the screen of the real pi through the real client, `[Extensions] tmax-agent-report.ts` among
  its lines: **pi had loaded the extension of tmax** before the row was green.
- **Two slips of typing in the extension**, caught by the typecheck: the type of a child started with a pipe for stdin
  alone, and a session id that may be absent in a payload of strings. **Two faults of the PROBES**: a log read before
  its file was there (the pi of that run was ended by the runner); a handler called without the two variables of a
  terminal in the environment of the probe (the measure of the cost: taken again under the lock).
- **The three typechecks** (`GRADE/888/logs/typecheck-typecheck-3.log`: the three commands wrote one behind the other into the log named for the last, their exit codes read apart): `typecheck:src`, `typecheck:test` and
  `typecheck` exit 0.
- **The commits** (oldest first; the branch was pushed after them): `b3563d50a` docs(specs): SPEC-888 and its record —
  planned; `93772da4b` feat(agents): the extension, the installer, the optional argument of the hook path, the asset;
  `6f3f7a82b` test(agents): the rows and the table of the doors; `aba2bc1cf` docs(specs): the census of SPEC-502;
  `eac8a2c14` docs: the reference, the manual, their `.info` and the rule of the client; `eff6eb97d` test(agents): the
  three rows, the end by the pid, the pin. The four after the first were made TWICE (M-10): the first set was undone
  before any push.
- **The manuals** were built again from their sources (`make info` in `docs/tmax`, makeinfo 7.3): the paragraph of the
  manual moved the positions of its tag table; the two entries of the reference grew.

## Round 1 — 2026-12-27

- **Head:** `8cabfb0d9`, `docs(specs): the record — M-14, the cost under the lock; the log of the typechecks named
  rightly` (eight commits from main `05664b52d`). **Grader:** glm-5.4[1m].
- **Tokens:** the prompt 13,972 (55,889 bytes: the spec 4,078, the summary 3,641, the measures 3,366, the build
  863); the verdict 1,085 (4,338 bytes); coach 0.
- **Verdict:** C-1 to C-9 MET. Six findings, all MINOR. **`GRADE: 9/10` — THE BAR, at round 1**
  (`GRADE/888/kit/round-1/grade.md`, 15:37:56 to 15:45:56). The loop stops here.
- **Coach:** none (a 9).
- **Classes:**
  1. **"A promise of the compiled binary is read by no row"** (F-1). The row was written in the test of the built
     binary — and it found that the promise was false: the asset is under its basename in the binary (M-16), for the
     script of main as for the extension. Closed for both: the primitive, and two rows.
  2. **"The extension mirrors the script"** (F-3): the lookup of the client is the lookup of the script now, and
     the row asks what the script asks — seen red first (`GRADE/888/logs/red-r1-lookup.log`: 0 pass, 1 fail, the
     launcher of the first folder answered).
  3. **"A sentence says less or more than its paper"** (F-2, F-4, F-5, F-6): the reason of the skip names the two
     places; two lines of the record are corrected (M-15), and the prompt of a next round names the right paper.
- **Fix:** `3d68c4087` `fix(agents): the client is looked up as the hook script finds it, and the compiled binary
  reads its assets under their basename`; `60d7439f4` `test(agents): the rows of the two fixes of round 1, and the
  reason of the skip names the two places looked at`.
- **After the fix** (under the load of the suite of GH909, 34 to 40): the file of the piece **24 pass, 0 fail**
  (`GRADE/888/logs/round-1-fix-piece.log`, 104.7 s, the real pi ended by SIGTERM to its pid); the test of the built
  binary **4 pass, 1 fail, then 3 pass, 2 fail** — its rows of a cold start red by their bound of 5 s under that load,
  the two rows of the assets green both times (`round-1-fix-binary-2.log`, `-3.log`); the three typechecks exit 0
  (`round-1-fix2-typecheck-*.log`).
- **For the lead, from this round:** the binary the user runs fails `M-x agent-hooks-install` (M-16) until it is
  built again from a head that holds `3d68c4087`.

## Evidence (written once, at the end)

**Written at 2026-12-27, 18:40. The piece lands at `GRADE: 9/10` (round 1, 15:45).**

- **The heads.** Round 1 on `8cabfb0d9`; the fixes of its findings `3d68c4087`, `60d7439f4`, `f2a828ee5`,
  `969a5ce92`; the chain `c1` on `969a5ce92`; after it `c6aece542` (the record: M-17, M-18) and `7e387395e` (one
  row: the variable of the terminal absent from the environment). The head that lands is named in the Status of the
  spec.
- **Full unit suite:** once, on `969a5ce92`, under the lock (`GRADE/888/kit/landing/c1-chain-suite.log`, 16:51:28 to
  17:36:54, 45.4 minutes; the load 6.0 at its start and 28.7 at its end): **10,933 pass, 11 skip, 28 fail** of
  10,973 tests in 537 files. Compared by name with the baseline of `f87d1ea52` (`c1-compare.log`): **20 as on main,
  12 gone, 8 new**; the eight ran alone on the branch and on a tree of main and are green on both (M-20).
- **Sweep:** once (`c1-chain-sweep.log`, 17:36:54 to 17:44:32): **72 passed, 1 failed** — `eval-47-tabs-viewport-misc`
  at its step of the remote of git (`has-remote` not found): as on main and as in the landing of every piece since
  the first of #811. Its two leftovers (`daily/2026-12-27.md`, `test-markdown-full.tex`) were read and removed by
  their literal names.
- **The three typechecks:** exit 0 in the chain (17:44 to 17:45) and again on the head that lands (18:34).
- **The built binary** (`test/integration/binary-info-332.test.ts`, with the 1.4.5 of the orders first on the PATH,
  under the lock; `c1-binary.log`): **5 pass, 0 fail** — its two new rows among them: `(tmax-agent-hook-path)` and
  `(tmax-agent-hook-path "pi")` name a file beside the cache of the binary that holds the asset.
- **The file of the piece:** in the chain 23 pass, 0 fail, 1 skip; on the head that lands **23 pass, 0 fail, 1 skip**
  (`GRADE/888/kit/logs/end-piece.log`), beside `daemon-call-guard-scripts` 11 pass, 0 fail. The skip is the row of
  the real pi under the private HOME of a runner (M-12). **The row of the real pi last ran green on the code that
  lands**: `GRADE/888/logs/round-1-fix-piece.log` — 24 pass, 0 fail, the real pi 0.82.1 in a terminal of tmax through
  the real client, under a private HOME (M-17); it was not run again by hand, by the word of the lead.
- **The walk, once whole** (M-18, M-20; `logs/n3-walk-under-lock.log`): 35 mutants — **33 killed** (30 as the
  script read them, E8 and E14 read in their own logs, E10 after its row), **2 stand by measure** (E6, I4).
- **The reds before the fixes, each in its log:** `red-stage1c.log` (the rows against the skeleton and the code of
  main), `red-on-main-1.log` (the file on a tree of main), `red-r1-lookup.log` (the lookup of the script),
  `round-1-fix-binary.log` (the two assets in the built binary), `walk-E10.log` (the terminal absent).
- **The real pi** (0.82.1): M-1, M-2 (the start and the shutdown under a private root), M-7 (the end of a turn with a
  local stand-in for the model), M-14 (the cost under the lock). **The neighbours**: M-11.
- **Not measured:** a turn of pi on the model of the account; a pi whose `PI_CODING_AGENT_DIR` points to another
  folder (Q-5); why Ctrl+D typed through `shell-send` does not end pi in the row nor after a turn (M-15); the
  compiled chain of a report (the cost ran from the sources).

### The runs after the two rebases — the Evidence of the head that lands

**Written at 2026-12-27, 23:05.**

- **The heads.** The head before any rebase: `8073fbc28`, on main `05664b52d`, where the chain `c1` ran and the walk
  `n3`. **Main moved twice while the piece landed**: to `4b116f07a` (the landing of #909), then to `fe512888b` (the
  landing of #948). The branch was rebased twice: `c3ba96772` on `4b116f07a`, then **`4d0f76874` on `fe512888b`: the
  head that lands** (commits of record and of status follow it: docs alone). The fifteen commits, paired by their
  subjects across the three lines:

| Before the rebases | On `4b116f07a` | On `fe512888b` | The subject (cut) |
|---|---|---|---|
| `b3563d50a` | `60a3ead77` | `69b235a38` | docs(specs): SPEC-888 and its record — planned |
| `93772da4b` | `bf62047f5` | `098cbd0fe` | feat(agents): pi reports itself to the editor by an extension |
| `6f3f7a82b` | `f217d52b0` | `d5248425d` | test(agents): the rows of the extension of pi |
| `aba2bc1cf` | `c9949f998` | `7cf840d74` | docs(specs): SPEC-502 — its census counts the file of rows |
| `eac8a2c14` | `49ad2f790` | `d690a4755` | docs: the reference and the manual name the extension of pi |
| `eff6eb97d` | `024b73454` | `b50240b31` | test(agents): three rows the list of mutants asked for |
| `8b451883e` | `095094957` | `e97cf985f` | docs(specs): the record — seven measures and the build |
| `8cabfb0d9` | `070f1e92d` | `f408d46e6` | docs(specs): the record — M-14, the cost under the lock |
| `3d68c4087` | `4abcdd5d3` | `c9c0dbc72` | fix(agents): the lookup of the script; the assets under their basename |
| `60d7439f4` | `9ab762a5e` | `e547aa49a` | test(agents): the rows of the two fixes of round 1 |
| `f2a828ee5` | `4ffd56850` | `8d0310c44` | docs(specs): the Status of the spec — at 9 (round 1) |
| `969a5ce92` | `4046151c9` | `f834ffc86` | docs(specs): the record — round 1 at 9 |
| `c6aece542` | `4496834c3` | `1a7781d0d` | docs(specs): the record — M-17, M-18 |
| `7e387395e` | `5d16078ec` | `f66258e38` | test(agents): the variable of the terminal absent from the environment |
| `8073fbc28` | `c3ba96772` | `4d0f76874` | docs(specs): the record — M-19, M-20 and the Evidence of the end |

- **The first delta of main (`05664b52d` to `4b116f07a`) shares ONE file of code with the piece**,
  `src/editor/tlisp-api.ts`: main's hunks at lines 2591 to 2640 (the console of comint), the piece's at its import
  (line 23) and at lines 316 to 347 (the hook path); and the four files of the manuals (the two `.info` met at the
  commit of the reference and were built again from the merged sources: `make` built nothing, the files taken from
  main being the newer; built by `makeinfo --no-split` by hand, the same twice). By the block "THE LEAD ANSWERED
  (2026-12-27 at 18:55)" of PI888-ORDER.md the lighter set was not the tab's: **the whole ran again on `c3ba96772`**,
  in the order of that block:
  1. **The unit suite once** (the take `c2`, 19:44:58 to 20:29:45, 44.8 minutes; `c2-chain-suite.log`): **10,975 pass,
     11 skip, 35 fail** of 11,022 tests in 539 files. Against the baseline of `f87d1ea52` (`c2-compare.log`): **23 as on
     main, 12 new, 9 gone — and no row of the piece red.** The twelve new names are in ten files (`c2-new-names.txt`);
     alone under the lock on the branch: **10 of 10 green** (`logs/c2-branch.log`); on the clone of the new main
     `4b116f07a`: 9 of 10 (`logs/c2-main.log`), the tenth — `completion-at-point-client-807`, a row of a budget of
     20 ms — green the second time (`logs/c2-main-807-again.log`: 13 pass, 0 fail).
  2. **The sweep once**: NOT in `c2` (its guard refused: the two folders of the sweep of `c1` were still there); under
     its own take `c2b` on `c3ba96772` (22:16:13 to 22:25:15; `c2b-chain-sweep.log`): **71 passed, 2 failed** —
     `eval-47` at its step of the remote of git (as on main), and `tmax-use/tests/datatable-853.tmax-use.ts`, red on
     one row in the sweep (the lines that carry bold) and **green alone under the CONDITIONS of the sweep on the branch
     and on the clone of the new main** (`logs/sweep2-853-branch-1.log`, `logs/sweep2-853-main-1.log`: 1 passed each).
     Five runs of that test made by hand before — three with a pattern that matched nothing, two with a folder of
     output named by hand (the rows of the datatable then showed absolute paths: a condition the sweep does not have)
     — prove nothing (`logs/sweep-853-*`).
  3. **The three typechecks**: exit 0.
  4. **The built binary**: **5 pass, 0 fail** (`c2-binary.log`); the file of the piece 23 pass, 0 fail, 1 skip.
  5. The compare by name, on a clone of the new main: above.
  6. **The walk again** (two files it mutates differed between `7e387395e` and the rebased head: `tlisp-api.ts`,
     `tlisp.texinfo`; every text of the mutants still found once): **33 killed, 2 stand by measure (E6, I4), 0 fault**
     (`logs/c2-walk-under-lock.log`, 20:40:01 to 20:52:07).
- **The second delta of main (`4b116f07a` to `fe512888b`) shares NO file of code with the piece**: the four files of
  the manuals only (the two `.info` built again from the merged sources, the same twice). **So the lighter set was the
  tab's** (PI888-ORDER.md, THE LANDING AT 9). On `4d0f76874`, under one take `l1` (22:39:27 to 23:00:11; the load 3.3
  at its start, 6.9 at its end; `landing/l1-chain.log`):
  1. **Twenty-five files ALONE** (`logs/l1-a.log`, `logs/l1-b.log`) — the six test files the delta touched, the file of
     the piece and the table of the doors, the readers of what the piece changes and of the manuals — **24 green**:
     `pi-reports-888` 23 of 0 (1 skip), `daemon-call-guard-scripts` 11, `agent-hooks-811d` 40, `agent-list-811c` 21,
     `agent-state-manifest-811b` 39, `command-docstrings-429` 23, `editor-api-registry` 12, `tlisp-repl-393` 25,
     `chore44-baseline-inventory` 7, `vectors-reader-440` 25, `special-forms-428` 19, `description-rules-447` 15,
     `comint-empty-line-948` 13, `comint-prompt-908` 41, `comint-prompt-client-908` 9, `bundled-asset-roots` 3,
     `docs-dir-332` 6, `help-page-faces` 16, `definition-source-426-real` 2, `tlisp-reference-469` 30,
     `manual-keys-470` 6, `manual-mode-keys-470` 6, `info-nodes-428` 5, `help-text-424` 28; and **one red by the row
     of main**: `helpful-rich-help` 9 pass, 1 fail — `help-source-location is nil for a TS primitive (no .tlisp
     source)`: expected `nil`, received `found`. That name is in the baseline of `f87d1ea52`; it was red in the suites
     of `c1` and of `c2` alike (AS ON MAIN); it is red on main since 2026-12-23 (RECORD-811-the-agent-hooks, M-18).
  2. **The built binary**: **5 pass, 0 fail** (`l1-binary.log`). 3. **The three typechecks**: exit 0.
  4. **The sweep once**: **72 passed, 1 failed** (`l1-chain-sweep.log`) — `eval-47` at its step of the remote of git,
     as on main.
  5. **The mutants of the reference** (`tlisp.texinfo` is the one file the walk mutates that differs again): **D1 to
     D6 killed**, each on one red row (22 pass, 1 fail), the file at HEAD after each (`GRADE/888/kit/walk-l1-ref.log`);
     the tree clean at the end.
- **Not run again on the head that lands, and why: the whole unit suite, and the walk whole.** From `c3ba96772` to
  `4d0f76874` the delta is the landing of #948 (comint: `src/editor/api/comint-ops.ts`,
  `src/tlisp/core/commands/comint.tlisp`, their tests, the manuals): no file of the piece and no file the piece reads;
  the files that can see both are the twenty-five above (the lighter set of the lead, 2026-12-18). **The code of the
  piece is what it was when the real pi last ran green** (the row of the real pi, `round-1-fix-piece.log`: 24 pass, 0
  fail): after `c9c0dbc72` (`3d68c4087` before the rebases) only rows and docs changed in the piece, and main's hunks
  in `tlisp-api.ts` are two thousand lines from the hook path. The row of the real pi is skipped under a private HOME
  (M-12) and was not run by hand again (M-17).
- **The commit check in its range form**, after each rebase (a `rebase --continue` runs no hook): exit 0.
