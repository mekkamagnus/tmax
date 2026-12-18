# SPEC-506 — the harness of the sweep gives its daemon a private HOME (#506)

Status: in grading, branch `issue-506`, from main `200263b4`; REBASED onto main `00075f52` on 2026-12-19 (pushed as `issue-506-rebased`: the branch is never pushed with force).

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-506-private-home-for-the-harness-daemon.md` beside this file. This file
changes only when the goal, a criterion, a decision, the census, a point under Open, a point
under "Out of this piece" or "Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

The daemon that the harness of tmax-use starts runs under a private `HOME` and a private
`TMPDIR`, whatever the environment of the harness holds. With no typed settings, that daemon
reads nothing of the configuration of the account (its init file) and writes nothing under the
home of the account (the log of its messages): today it does both in a sweep. What the sweep's
daemon loads is said in words, and the rows of the sweep that read the configuration of the
account are counted. Nothing else that the harness does changes.

## Decisions of the user

- **DECIDED 2026-12-17, about 01:45 (the label of the dialog, quoted): "Private home too"** — the
  harness gives its own daemon a private `HOME` and `TMPDIR` (point Q-12 of SPEC-502, made this
  issue). It was recommended as its own piece: it changes what the sweep's daemon loads.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | `TmaxInstance.launch` hands the daemon it spawns a private `HOME` and a private `TMPDIR`: `HOME` is `<socket>-env/home` and `TMPDIR` is `<socket>-env` (the folder its client already gets), whatever the environment of the harness process holds. The folder is made BEFORE the daemon is spawned and is removed with the instance in BOTH ways of the teardown — after a clean quit too (before this piece the folders stayed there until the folder of the run was removed), and once the daemon has exited, because it writes its workspace as it goes. An environment given to `launch` does not override the two: the user said the harness gives its daemon a private home. The daemon is started in ONE place of the harness (`spawnDaemonReal`, by the server's own entry): that is where the change stands. THE LIFECYCLE OF THE PRIVATE FOLDER (rounds 1 to 3): a launch keeps what it made only when it succeeds; nothing is removed and no quit is sent over a daemon whose exit was not established. The sweep-up of a launch and the close of a handle whose daemon is gone act only on a PROOF that nothing listens at the path — a connect that is refused, or no socket there; a connection that is accepted (even by a listener that says nothing), a connect that times out, any other error is not a proof, and the path is left whole and said (`daemonStillRunning`). A daemon that does not exit keeps its folders and the folder of a run. Every failure of a rollback or of a teardown is said beside the first error. ROUND 4 — ONE IDENTITY AND ONE TEARDOWN: a RELATIVE socket path is RESOLVED once, on the written characters, against the working directory of the harness — the one name the whole instance uses, and the one the guard is asked about (round 5, F-103: an unfolded spelling was tried and withdrawn on a measure: the launcher resolves with `path.resolve`, so one instance had two identities), and every path of the instance is absolute (an absolute path stays as it is written, and is guarded as the kernel reads it); an EMPTY path is refused before any probe, any file operation and any client. The stop of a daemon removes nothing: the harness releases the socket and both folders ONCE, after an exit that was established. Every failure of a rollback or of a teardown is kept TYPED, with its cause, beside the first error — a caller reads the kinds, never a message. Two closes that start together share one teardown. Every exception of a launch or of a close settles as an Either; none reaches a caller as a rejection | `test/unit/harness-home-506.test.ts`, rows "C-1" (the spawn is a recorder: the environment the daemon is given is read; the folder exists when the spawn is called; it is gone after the real teardown; the proof with a real stale socket of a killed process, a regular file and a silent listener; a late close against a successor; the stop that throws; a launch that fails unwinds what it made; round 4: a relative socket with another working directory for the daemon, through a recorder and through the REAL spawn; an empty socket; two closes that start together; every cause kept — a marked, a thrown and a rejecting stop, an ordinary stop and a failed release, two folders each with its cause; an ownership check that throws; ONE release after the acquisition) |
| C-2 | With NO typed settings the daemon of the harness reads nothing of the configuration of the account and writes nothing under the home of the account. The home of the harness process is a STAND-IN for the home of the account (a private folder of the row, with an init file that leaves a mark, a saved workspace and a log). After a launch with no environment given: (a) the HOME of the daemon is the private home: a marker file written under it is found by the daemon through `~`, and the marker of the stand-in is not (the daemon cannot be asked for its environment: the editor's Lisp has no `getenv`); (b) the init file of the stand-in did not run; (c) no file under the stand-in was created or changed by the launch, by a file opened and saved, and by the close — the log of messages among them (the log of the daemon is under its private home); (d) the workspace is written in the folder of the instance. The row runs with no `TMAX_LOG_PATH` in the harness process (the preload of the unit tests names one for every process; a sweep names none). The real home of the account is never named, not even as a string | the same file, row "C-2" (a REAL daemon, a REAL client; the file is at the top level of `test/unit` because the unit suite runs that level only) |
| C-3 | What the daemon of the sweep loads is said in words, and the rows of the sweep that read the configuration of the account are counted. The words: no init file of the account runs (the default bindings and modes); the log of the messages goes to the private home and is removed with the instance; the workspace goes to the folder of the instance, as since BUG-61; `~` of the daemon is the private home. The count: the sweep run on the tree of the piece, its failures read against the two known on `main` — a row that turns red READ the configuration of the account; each such row is named with what it gets instead | the census below (what was measured before the change); `docs/specs/RECORD-506-private-home-for-the-harness-daemon.md` (the sweep on the tree of the piece, `(record)`) |
| C-4 | Nothing else changes. `connect` attaches to a daemon another started: it spawns none and makes no folder for one. The embedded instance already runs under an isolated `HOME` and is not touched (its line is pinned). `TMAX_WORKSPACE_DIR` of the daemon is the folder of the instance, as before; an environment given to `launch` overrides it, as before. The rows of #502 on the client's private `HOME` and `TMPDIR` stay green. The daemon is given no other setting of the harness process than those it was given before, and the client's environment is as before. THE RUNNER AND THE BENCHMARK SAY WHAT THE HARNESS ANSWERED (rounds 1 to 3): the folder of a run is removed only when the daemon is gone and the socket was the sweep's own; a setup that fails is a failed step; a daemon still there, a teardown that failed otherwise, a folder of a run that could not be removed — each is its own failed step, named for what it is. ROUND 4: a launch that FAILS is a failed result with its steps — the failure of the launch, each typed failure of its rollback, the folder of a run that stayed — in both entry points of the runner, never a bare `Left`; a frame, a folder or a mode that fails and an exception of the run are failed steps too, and what the preliminary teardown failed to do is said; THE BENCHMARK returns no result over a failed finalization, keeps every cause in order, and names each folder it kept. ROUND 5: the runner hands the socket of the caller over AS IT WAS GIVEN — it resolves nothing, and an empty one included (the instance refuses it; no automatic socket takes its place) — and a folder of a run is removed only for a socket path that NAMES one: absolute, under a folder that is a folder. An empty path names the working directory itself (a row of round 5 removed the worktree of the tab with it: `docs/learnings.md`). A failed launch whose rollback was clean has the failure of the launch for its only step; the options of a launch that cannot be made are a failed result too, and so are a test file that cannot be imported and one that registers no test. The REAL stop keeps the causes of its own way (a quit that did not go through, a SIGKILL not delivered) and the proof says why it is no proof. The wrapper has ONE folder by a batch: its private socket is made inside the run directory of the batch, which the claim covers; a claim that cannot be inspected is no absence of a claim. The folder of a daemon that was KEPT is not removed by the owner of the temp folder either: the wrapper of the unit suite honours a claim a test file makes before it acquires anything (`scripts/run-unit-tests-retention.ts`) | `test/unit/harness-home-506.test.ts`: a row through the REAL spawn (the private home wins over the harness process and over an environment that names it; what `launch` hands the daemon reaches it: the log of the daemon goes to a `TMAX_LOG_PATH` the row names), and a row of pins (the embedded instance; the one line where the real spawn composes the environment of the daemon); the rows of `finishRun`, of the named teardown step, and of a playbook through the REAL runner whose setup write fails; round 4: a failed launch through BOTH entry points (an ordinary one and a survival) and the three reporters; the body of a playbook and of a test file on a double of a launched daemon; the preliminary teardown; the finalization of the benchmark with handed answers; the claim and the disposal of the wrapper; `test/unit/daemon-call-guard-scripts.test.ts` (the row "the harness of the sweep gives the client it spawns a private HOME and TMPDIR": unchanged and green); `test/unit/tmax-use/instance.test.ts` (the rows of BUG-61: red alone on `main` before this piece and after — Q-3) |
| C-5 | The typechecks, the full unit suite and the sweep `(record)` | the record file |
| C-6 | The mutation run once, at the first 9 `(record)` | the record file |

## The census of each class

| Class | Count | Where the list comes from |
|---|---|---|
| What the unit suite collects | 459 at `7ed92f66` | `test/unit/*.test.ts` at the top level (494), less the 34 `adw-*` and the one TABLED file (`scripts/run-unit-tests.ts`: `fikra-backend-ollama.test.ts`). The 14 files under `test/unit/tmax-use/` are not of it (Q-3) |
| The places the harness starts a daemon | 1 | `spawnDaemonReal` in `tmax-use/src/instance.ts` (`TmaxInstance.launch`: `bun src/server/server.ts`, by the server's own entry). `TmaxInstance.connect` starts none. The embedded instance (`tmax-use/src/embedded-instance.ts`) starts the embedded editor under an ISOLATED `HOME` already: it is not of this piece |
| What the daemon of the harness READS or WRITES under the `HOME` it is given, today — MEASURED on `main` `200263b4` (`GRADE/guard2/506/measure-1.log`), with a private folder standing for the home of the account | 5 | (1) `~/.config/tmax/init.tlisp`: READ and RUN at the start (a function of the sentinel file answered 42); (2) `~/.config/tmax/messages.log`: WRITTEN under the home at the start and at each message (274, then 1282, then 1511 bytes; `src/editor/log-persist.ts`, unless `TMAX_LOG_PATH` names another file); (3) `~/Library/Caches/bun/@t@/*.pile`: 153 files WRITTEN by Bun itself (its cache of transpilation) under the home, by the processes of the run — the daemon's and the clients': the measure does not tell them apart; (4) `~/.config/tmax/workspaces/`: NOT read and NOT written — the harness isolates the workspace of its daemon since BUG-61 (`TMAX_WORKSPACE_DIR` is `<socket>-ws`; the workspace written by the close was found there, and the sentinel JSON of the home stood UNCHANGED after the run: NO REWRITE). **So the sentence of the issue that says the daemon writes the workspace back is not true of the harness today.** Whether the bytes of that sentinel were READ is NOT measured: `src/core/workspace.ts` catches malformed JSON on listing and writes to a stderr the harness discards. (5) `~/.config/tmax/snippets/`: read on the USE of a snippet only — from the source (`src/editor/api/snippet-ops.ts`), not from the measure: the sentinel of the snippets stood unchanged after the run, and a snapshot cannot tell a read from no read (round 4, F-91) |
| What a private `HOME` costs the daemon — MEASURED (`GRADE/guard2/506/measure-2.ts` wrote `measure-2.log`): two rounds of four fresh daemons by each of three ways | nothing measured | the THIRD sorted observation of four per round and configuration (the upper middle of four — NOT the median of the two middle values; round 4, F-64) was 3.3 to 4.6 s for the launch and 0.12 to 0.31 s for one eval ATTEMPT right after it, in all three ways (the same private home again; a new one each time; a new one with Bun's cache sent elsewhere); under the load of the machine no difference is seen, and no conclusion beyond these rounds is drawn. The harness sends Bun's cache nowhere |
| The other places the sources read `HOME` (the daemon; WHEN each runs is said in the cell — none is changed by this piece) | 7 | `src/editor/api/snippet-ops.ts` (snippets), `src/editor/api/file-ops.ts` (`~` of a path), `src/editor/tlisp-api.ts` (three destinations: a cache under `~/.cache/tmax`, a plugin repository under `~/.config/tmax/tlpa`, `backlink-cache.json`), `src/editor/api/macro-persistence.ts` (the macros file, through the plugin runtime), `src/editor/runtime/binding-runtime.ts` (the init file: at the start), `src/editor/log-persist.ts` (the log: at the start and at each message), `src/core/workspace.ts` (the workspace: overridden by the harness). No source reads `XDG_CONFIG_HOME`: the init file is `$HOME/.config/tmax/init.tlisp` |
| Seen on the machine of the user, 2026-12-18 at 12:45 (a read of the folder, of its names and times only) | 2 | `~/.config/tmax/init.tlisp` is there (909 bytes). A daemon of the harness that runs with the `HOME` of the account runs it (the measure above, on `main`); whether any particular sweep did is not measured. `~/.config/tmax/messages.log` was last written at 12:43, which is when the sweep of the landing of #505 ended — that sweep ran with no typed settings, so its daemons had the `HOME` of the account; the time is read from the coincidence of the two clocks, not from a trace of the writers |

## Open (proposals, until the user decides)

- **Q-1** Under a private `HOME` the daemon has no `~/.gitconfig` of the account: a git command
  run from the editor of a playbook sees no config of the account (a credential helper, an
  `insteadOf`). The sweep of the piece says whether a row depended on it (C-3). Recommended:
  leave — the harness copies nothing of the home of the account (`scripts/run-tmax-private.ts`
  copies `.gitconfig`; a sweep is not a person). State: open.
- **Q-2** `scripts/run-unit-tests.ts` gives its children a private `TMPDIR` and socket, not a
  private `HOME`. The issue says it is not of this piece. Recommended: its own issue. State: open.
- **Q-3** The unit suite runs `test/unit/*.test.ts` at its top level only (`readdirSync` of the
  folder, not recursive): the 14 files of `test/unit/tmax-use/` are run by no suite. Four of their
  rows are red ALONE on `main` `200263b4` and nobody sees it (measured: `GRADE/guard2/compare/r506-1/TABLE.md`):
  three of `instance.test.ts` (a fake spawn never makes the socket, the launch polls 40 seconds,
  the row allows 15) and one of `client.test.ts` (a result not trimmed). The file of this piece is
  at the top level for that reason. Recommended: another issue (make the suite recursive and
  repair the four rows). State: open.
- **Q-4** An EXCLUSIVE CLAIM of a socket (the coach of round 3, F-39, F-40, F-41). What this
  piece built is a proof asked at each step — the sweep-up, the close of a handle whose daemon is
  gone, the rollback of a launch. A proof is asked and then acted on, and between the two a
  successor can bind the path (a small window: F-40); two launches on one fixed socket can both
  pass their sweep-up before either has started its daemon (F-39); and a launch whose own child
  died while ANOTHER daemon answers on the path gets a handle on that other daemon (the close of
  such a handle refuses and touches nothing — the guard of the late close — but the playbook would
  run against a daemon that is not the one the harness started: F-41). What closes the class is a
  claim held from before the preparation to after the confirmed exit (a file created alone beside
  the socket, removed at the release; a claim left by a daemon that died recovered only on the
  proof of absence), and a check at readiness that the daemon answering is the child that was
  started. Recommended: an issue of its own — it changes the contract of `launch` for every
  caller with a fixed socket, and the sweep uses a fresh socket for each playbook. State: open.

## Out of this piece

- The demo of the user keeps the word of the person: its calls carry the flag (SPEC-502, decided
  "Keep the word").
- Why the text that lived only in the saved workspace is lost when a daemon writes it back: #504.
- `tmax-use/test/headed.ts`: `tmuxAvailable()` starts `tmux -V` and listens for no `error`. Where
  tmux is nowhere, the child emits it and the PROCESS DIES, instead of the headed decision answering
  `fail` (MEASURED on Bun 1.4.5 during round 4, `GRADE/guard2/506/probe-missing/`). An issue of its
  own is proposed; no row of this piece forces a headed refusal.
- The cache-bust of the TypeScript runner (`?tmaxUseRun=`): a test file imported a SECOND time in
  one process registers no test (MEASURED on Bun 1.4.5 during round 4). Each file runs once in a
  sweep, so nothing is lost there. An issue of its own is proposed.
- Found by the coach of round 5 in code the piece never changed (read against the code, not fixed here;
  an issue of its own is proposed for each): `tmax-use/test/headed.ts` hands a socket with a space or
  a quote to the shell of a pane unquoted (F-105); a headed session created and a later step that
  failed loses its cleanup (F-111); the cleanup of a headed session replaces the diagnostic of tmux
  by a label (F-119); `tmax-use/src/client.ts` can miss the error of a client process that comes
  before a listener is on it (F-115); a headed refusal at the level of the suite is a message and no
  step (F-110); `isolatedSocketPath` measures, guards and allocates under names that can differ
  (F-104); `writeSetupFiles` queues the removal of a file it never wrote (F-122: a failed write of
  a file that was there already gets that file removed).

## Where the rest is

- The record of the run: `RECORD-506-private-home-for-the-harness-daemon.md`.
- The order of the tab: `GUARD2-ORDER.md` (not committed).
- The evidence (measures, logs, verdicts, coaches): `GRADE/guard2/506/` (not committed).
