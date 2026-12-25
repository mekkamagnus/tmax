# ADR-0338 — The ADW engine goes on by itself: a step that did not stand is asked again, and a run keeps the bounds of its jobs

**Issue:** #906, #910, #911 · **Spec:**
[SPEC-886](../specs/SPEC-886-adw-engine-goes-on.md) ([RFC-056](../rfcs/RFC-056-purescript-adw-efficiency.md),
section 5.4)
**Status:** accepted · **Date:** 2026-12-25

## Context

The first real issue through the door of the engine (#869, the run `ce0355f1`, the recipe `bugfix`) stopped
three times in one hour, and each stop waited for a hand:

- #910: the research had the hour of the profile; the fix that followed a `flow resume … --retry` typed on the
  engine had twenty minutes, the default, and was ended by its deadline with its work half made. The record of
  the run kept no bound, and the way out of every block named a command that reads its command line alone.
- #906: the research held `size` and `blockers` one level up from where the prompt prints them; one shape was
  read and the answer was refused whole.
- #911: the check failed on a row past thirty seconds on a loaded machine, and the red witness was killed by the
  bound of fifteen minutes of the check itself; the recipe had no baseline and no row alone, so nothing could
  tell a row of load from a row of logic.

Every second try began only when somebody typed `flow resume … --retry`. The user said, on 2026-12-25 at
19:52: "The goal of the engine is that it can run, efficiently, until it troubleshoots and completes the task",
and ordered the piece at 20:04 ("Start now").

## Decision

1. **A step that did not end well is asked again by the engine, inside the three attempts of its step.** The
   class is "the try did not stand and nothing bounds it": a job of a model whose deadline ended it, that
   failed, whose answer could not be read, that crashed; a research whose structured end does not stand; the
   jobs of the loop; a check that was killed before it ended. The next try is told what was wrong, and every
   job is told how long its try is. What a bound of the operator or its configuration ended stays a stop at
   its first try: the limit of tokens in flight (outside the loop), another model, a provider that cannot
   start, a signal, a denial, a hold.
2. **The record of an asking again is its reservation.** The ledger keeps `why`, a name that begins
   `asked-again-`; the committed record holds it too. Every end of a command names the askings again of the
   run in one line, and `flow status` the same.
3. **A stop says why and the way in its first line.** What the engine does not ask again stops the run there:
   the first line names what ended the tries and the first thing a person can do.
4. **A run keeps the flags of a job it was given.** `flow.json` (version 2) holds them; a resume gives them
   again where its command line gives none, and a flag typed wins. The reservation of a job names its deadline
   and, where no estimate is given, is that deadline.
5. **An answer is read by what it holds.** The three parts of the structured end of a research are looked for
   inside `research`, then beside it; a refusal names the keys found at each level.
6. **Every recipe that has a check is judged by name**, graded or not: the door gives it the baseline of main
   and the command of a row alone, each failure that main has not is run alone once, and a failure that stays
   red alone stops the run.

## Consequences

* **A run goes on where it can.** The run `ce0355f1` would have gone through its first two stops by itself,
  and its third would have been judged (or asked again twice) instead of waiting.
* **A try that is bound to fail again costs two tries more** where nothing can tell (a check that fails with
  no baseline: two more runs of the check). The record says so, and the third is the last.
* **A reservation in time is larger** where a job was given more than twenty minutes: a job of an hour
  reserves an hour until it settles, so the allowance of time is held earlier when the room is short. The
  estimate in tokens and the time a check reserves stay #845 and #843.
* **A verdict or a plan that does not stand stays a stop**, as the order named it; the documentation step
  (`--docs`) is not in the piece (Q-4 of the spec).
* [ADR-0337](ADR-0337-adw-engine-default.md) keeps every point; this record adds what a run does after its
  door.
