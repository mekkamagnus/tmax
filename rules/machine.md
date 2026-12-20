---
scope: scripts/**, test/**, adws/**
---

# One owner of the machine (RFC-060)

The machine is shared: working tabs, the user's editor, other projects. Before these rules
five tabs polled the load of the machine by five definitions, no run had an end that held,
and pieces that were done waited hours for a gate (RFC-060, "Problem").

1. **One heavy run at a time.** A heavy run is a whole unit suite, a sweep, a mutation walk,
   a list of more than twenty test files, the final checks of the ADW engine. One test file,
   the typechecks, a grader and a coach are not heavy.
2. **A heavy run goes through `scripts/heavy-run.ts take`.**
   `bun scripts/heavy-run.ts take --label "<what runs, which tab>" --timeout 40m -- <command>`.
   Who runs is decided by the lock ALONE, in order of arrival. The load of the machine is no
   signal: no script waits for it, and no gate reads it. `status` says who holds the lock and
   who waits; `release` frees the lock of a holder that died.
3. **A test command goes through `scripts/run-bounded.ts`.**
   `bun scripts/run-bounded.ts -- bun test test/unit/<file>.test.ts` (a limit of 4 minutes),
   `--kind suite` for a whole run (40 minutes). At the limit the whole tree of the command is
   ended, the runner exits 124, and its receipt names every process it ended.
4. **A test never takes the lock of the machine.** The lock is `~/.heavy-run`, one by machine.
   A test gives a folder of its own: `--lock-dir <folder>`, or the environment name
   `TMAX_HEAVY_LOCK_DIR`. In a test file the script is started in ONE place, and a row keeps
   it so (`test/unit/heavy-run.test.ts`). The engine, under its test hooks, refuses a run that
   names no folder. With no folder named the lock follows `HOME`: under a `HOME` that is not
   the home of the account every verb of the script REFUSES (exit 2, #627). A private `HOME`
   goes to the COMMAND of a take, after its `--`, never in front of the script.
5. **A process is ended by its pid, after its start time was read.** Never by a name, never
   by a pattern, never what another tab or the user started. A pid alone is not a process:
   the same pid with another start time is another process.
6. **A waiter sleeps in its body.** A loop that waits for a condition has a `sleep` in it,
   seconds long. `until …; do :; done` burns a core.

**Why:** a test that blocked its own loop ran 66 minutes under a bound of 240 seconds, and
every gate that counted a test stayed closed (RFC-060, 3). A bound on the leader of a command
ends the leader alone: Bun starts every worker of `bun test --parallel` in a process group of
its own. A run has an end that holds only when the whole tree of the command is ended.

**How to apply:** before a heavy run, write the command in a script file and start it through
`take`; never type a heavy run on a command line. After a run, read its receipt. When a
process of yours is still there, end it by its pid.
