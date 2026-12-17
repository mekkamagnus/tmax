# RFC-060: one owner of the machine — a queue for the heavy runs, a runner that ends a hung test, one measure of main

**Status:** ACCEPTED on 2026-12-18 at 04:10 (the clock was read at 04:10). Proposed on 2026-12-18 at 01:20 by the lead, at the
word of the user. **Tracking issue: #533** (filed at 01:21 on 2026-12-18, at the word of the user "log an issue for rfc-060").

The user decided in a dialog `/ask-user-question` of the lead at 04:10 (the label chosen, quoted): **"Build all of it
(Recommended)"** — the five steps S1 to S5. The six decisions requested are answered: (1) accept S1, S2, S3 and the end of
the five gates: **yes**; (2) where the lock lives: **one by machine, in a fixed folder of the home**; (3) the order of the
queue: **by arrival**; (4) S4: **a script under launchd** on this machine; (5) S5: **one grader by piece, `glm-5.4[1m]` while
codex is at its limit, and a written rule of severity**; (6) who builds it: **a tab started by the queue rule** (the tab
`work-533-machine-owner`). By the word of the user of 2026-12-15, a change to the process or the tooling of the repository is
proposed in `docs/rfcs/` first: this one is accepted, and is built in two pieces (S1 and S2 first, then S3 to S5).

## Problem (measured on 2026-12-17 and 18)

**1. The landings wait for the machine, not for the work.** Issue #484 landed at 20:34 on 2026-12-17. Between
that and 01:16 on 2026-12-18 no other piece landed, although four more had reached the bar of 9:

| Piece | At 9 since | What it did until 01:16 |
|---|---|---|
| #500 (`run-node`, `run-python`) | about 14:40 | its whole unit suite has waited at a gate since 14:47 (10 h 30) |
| #503 (the width of a tab) | about 21:00 | its chain began at 22:11; two whole suites and a sweep, most of it in the queue or under load |
| #505 (four commands under the guard) | about 21:45 | its mutation run has waited since 23:02 (2 h 14) |
| #473 (the twelve special forms) | about 23:00 | its two whole suites ran 23:42 to 00:40; its evidence at 00:54 |
| the build step of the engine | built about 23:00 | has waited since 22:59 (2 h 17) |

**2. Five gates, five definitions.** Each tab polls the machine by itself; whoever looks at the right second runs.

| The gate of | What it waits for | How often it looks |
|---|---|---|
| #500 (`GRADE/500/end/suite-when-quiet.sh`) | load under 10 AND no `bun test` of another tab | every 60 s |
| #503 (`GRADE/503/end.sh`) | load under 10 AND no heavy run of others | every 20 s |
| #504 (`GRADE/504/gate.sh`) | the load AND a list of patterns (`bun test`, `test:tmax-use`, the sweep's entry, `dist/tmax-use`) | each command |
| #502 (`GRADE/guard2/quiet-then.ts`) | no other `bun test` AND load under 10 AND no sweep | every 20 s |
| the engine (`run-suite.ts`, and its lock `agents/heavy-run.lock`) | the load; its lock knows its own checkout and nothing of the machine (#513) | each run |

Seen: two sweeps ran at once (05:57); a gate said "load 9.28, open" while two runs started in the same second
(the manuals tab); the load read 42, then 130 to 150, while one suite ran. The rule "one heavy run at a time"
is in no file of the repository: it lives only in the orders of the tabs.

**3. A hung test holds every gate.** A test of the mutation walk of #505 (its mutation M06) ran from 21:48 for
more than 66 minutes at a full core. The walk's own bound (`spawnSync`, 240 s) did not end it; Bun's
`--timeout 120000` did not end it. Every gate that counts a `bun test` stayed closed. The lead asked the user
twice whether to stop it; the test vanished before the answer. Since 01:00 on 2026-12-18 the lead stops such a
test after 15 minutes past its limit (the word of the user: "Stop it after 15 min"), by hand.

**4. Every landing measures main again.** Each chain runs the whole unit suite on its branch and AGAIN on plain
main (in `tmax.wt-503-main`, `tmax.wt-manuals-main`, `GRADE/500/main-tree`). Main was `baf2591e` from 20:34 on:
the same measure was made four times in one night. One suite takes about 20 minutes here (1,221 s; 1,071 s) and
461 s on the Linux runner of CI (8,498 tests): the machine is slower than CI by three.

**5. The load makes red.** Tests near their limit fail under the load and pass alone: `embedded-save` (10.53 s),
a row of the terminal client (5.13 s at a load of 9; 37 pass alone), `fixed-lines-393`,
`major-mode-key-precedence`, `tlisp-reference-469`; the rehearsal of the engine was BLOCKED by five names that
fail in a whole run and pass alone (#532). Each red costs a look, a run alone, sometimes a round.

**6. The machine itself (01:11 on 2026-12-18).** 8 cores and 16 GB. Load 145, 153, 108. Swap: 5,591 MB used of
6,144. Free pages: 10,095 (40 MB). Alive: 34 Claude sessions in 28 folders (by resident size about 5 to 6 GB,
and resident sizes overlap: 20 of the sessions, about 3.1 GB, are in other projects); 8 workers of one unit suite (3.0 GB,
219 % of a core); `herdr` (24 % of a core for 1 day 22 h); a codex and a node of other projects. The disk holds
893 GB of 932 (20 GB free). Every timed test is slower and redder for a cause that is not the code.

**7. The one who watches is a turn of a model.** The watch runs only when the session of the lead is idle: it
slipped from 13:27 to 13:59 on 2026-12-17. A tab whose turn died on a rate-limit refusal stood 8 h 30 (#473,
14:01 to 22:30); the wait of another (#500) was read as "idle, landing next" for 7 h 30.

**8. The grader is not one.** In the engine the same finding ("the built manual was not rebuilt") was a minor
(9: the run passed) and a major (8: the run stopped). Codex left in the middle of a coach (87,576 tokens in, no
answer). A piece changed grader between its rounds (#473: codex, codex, glm-5.4).

## Cause

Nobody owns the machine. Five tabs, five gates, each polls; no run has an end that holds; each landing
measures main again; the one who watches runs when it can.

## Proposed steps (each says what proves it; all wait for acceptance)

**S1 — A runner that ends the run: `scripts/run-bounded.ts`.** Every test command, sweep and mutation walk of
a tab runs through it. It starts the command in a process group of its own; at the limit it sends SIGTERM to
the group and SIGKILL five seconds later; it exits 124 and writes the tree of pids it ended. The limit of a
single file is 4 minutes; of a whole suite, 40 (twice its slowest honest run here).
*Proves it:* a test file that loops forever ends at its limit (red first: today nothing ends it); the mutation
M06 of #505, replayed, ends in four minutes.

**S2 — One lock and one queue: `scripts/heavy-run.ts`.** `take --label "…" --timeout 6h -- <command>`: a lock
made atomically (a directory) that holds the pid, the start time, the label and the worktree of its holder; a
holder that died (pid gone, or the same pid with another start time) is taken over, with a warning; the waiters
register in order of arrival; `status` prints the holder and the queue; `release` frees it. Who runs is decided
by the lock ALONE: the load is no longer the signal. The five gates of the tabs are deleted; the orders say: a
heavy run goes through `heavy-run.ts take`. Heavy: the unit suite, the sweep, a mutation walk, a list of more
than twenty files, the final checks of the engine. Not heavy: one file alone, the typechecks, a grader, a coach.
The lock of the engine (`heavyLockOf`, `Flow/CLI.purs`) takes the same lock: that closes #513.
*Proves it:* two chains started together run one after the other, in order of arrival; the lock of a killed
holder is taken over; at no moment do two heavy runs overlap (a stand-in under the lock writes its start and its
end; the test reads them).

**S3 — Main measured once by head.** The first chain that needs the baseline of a head of main makes it under
the lock: the failures by name, their count, the duration. The file is outside the repository
(`tmax-lead-captures/baselines/<sha>.json`: it is the measure of THIS machine). The other chains read it. A
failure of a branch that is not in the baseline is run ALONE once on the tree of main before it is called new.
*Proves it:* two landings on the same head run one suite of main, not two; the comparison says NEW, GONE or AS
ON MAIN; a name that fails on main alone is "as on main".

**S4 — The watch as a script (outside the repository).** `~/.claude/lead-tools/watch.ts`, started every minute
by launchd, makes the checks that need no judgment: a hung test (the rule of 01:00), a wait at the gate and its
age, a refusal whose reset time has passed, a tab idle with nothing running. It prints one line by finding; the
lead acts on the lines. launchd runs it whether the session of the lead is busy or not.
*Proves it:* with the session of the lead busy for thirty minutes, the script still reports each minute.

**S5 — One grader by piece.** The order names the grader and its prompt file. A round whose grader dies (a
limit, a lost connection) is void and runs again with the same grader; a piece does not change grader between
its rounds. The severity of a finding follows a rule written in `rules/specs.md`: major is a criterion not met,
or a behaviour by which a person loses work; minor is the text, a name, a built file.
*Proves it:* one measure, on one piece: the same prompt and the same model on the same head, twice, differ by
at most one point.

## Costs and risks

- **S1:** half a day. Risk: a test that is only slow is killed: its limit is said in the receipt.
- **S2:** one day. Risks: a lock left by a dead holder (the start time is compared too); a tab that bypasses the
  queue (the order forbids it; `status` shows every holder); **the machine is shared by other projects**
  (mkonline, mkstudio-platform, toque ran here tonight) whose leads do not take this lock: the lock is one by
  MACHINE, and the other leads can take the same script; until then their runs stay outside the queue, and the
  lead says so.
- **S3:** half a day. Risk: a wrong baseline: it is made under the lock, never under load, and it is tied to
  the sha of main.
- **S4:** one day, and a launchd agent on the machine of the user.
- **S5:** nothing to build. Cost: a void round runs again (tokens).
- **What it saves by landing:** about 20 minutes (the suite of main) and the hours of polling. With five
  landings in one line, as on the night of 2026-12-17: about 80 minutes of suites of main.
- **What this RFC does not solve:** the memory of the machine (34 Claude sessions, the swap full) and its disk
  (20 GB free). S2 puts the heavy runs in a line; it closes no session and frees no byte.

## Decisions requested

1. Accept S1, S2, S3 and the end of the five gates (tooling of the repository).
2. Where the lock lives: one by machine, in a fixed folder of the home (recommended: the machine is shared);
   or one by clone, in the common folder of git.
3. The order of the queue: by arrival (recommended); or by a priority the lead sets.
4. S4: a script under launchd on this machine.
5. S5: one grader by piece — which one while codex is at its limit (glm-5.4[1m], recommended); and the rule
   of severity.
6. Who builds it: a tab by the queue rule ("Three, lead starts next"); or the ADW tab first for S2, since the
   lock of the engine should take it.

## Where the evidence is

The logs in the `GRADE/` folders of the tabs (`end.launcher.log`, `gate-*.log`, the gate scripts named above);
the notes of the lead (`watch-pass-2026-12-15-2338.md`); the measure of the machine of 01:11 (the lead's note
`rfc060-one-owner-of-machine`). Related issues: #513 (the lock of the engine does not look at the machine), #521
(a check of a round has no deadline), #532 (the baseline is one sample), #519 (a blocked run is never opened
again).
