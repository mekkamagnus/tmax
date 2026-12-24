# ADR-0336 — The ADW engine in PureScript is on main, opt-in; the TypeScript runner stays the default

**Issue:** the pilot of [RFC-056](../rfcs/RFC-056-purescript-adw-efficiency.md) · **Spec:**
[RFC-056](../rfcs/RFC-056-purescript-adw-efficiency.md), section 6
**Status:** accepted · **Date:** 2026-12-17. Amended on 2026-12-25: point 2 (the default) is replaced by [ADR-0337](ADR-0337-adw-engine-default.md).

## Context

The pipeline of the repository has two runners.

* The **TypeScript runner**, under `adws/*.ts`, is the one every caller uses
  ([ADR-0094](ADR-0094-adw-pipeline-architecture.md)): the scripts `adw` and `adw:resume` of
  `package.json`, the two skills `/adw-plan` and `/adw-implement`, and the texts that give the
  commands (`CLAUDE.md`, `AGENTS.md`, `CONTEXT.md`).
* The **engine**, under `adws/engine/`: a Spago project in PureScript with one file of host
  primitives, compiled to two committed bundles that need only Bun. RFC-056 was written for it
  and its ten checkpoints were built on a branch (2026-12-13).

Until 2026-12-17 the engine was on that branch only. The user decided that day to bring it to
`main` before any default changes ("Short real pilot": land it opt-in, run the next real issues
on it, then switch). One live run on the real CLI showed the same day that the limit of tokens in
flight stops a job as designed (exit 125, its usage a lower bound, the next request held), which
the engine needed before the limit could be on by default ("On after the live stop").

## Decision

1. **The engine is on `main`, opt-in.** Its sources, its two committed bundles, its fixtures and
   its tests are in the repository. **Nothing under `adws/*.ts` calls it.** A person or a tab
   runs it by its own command (`adws/engine/bundle/adw-gate.js`), as the README of the engine
   says under "Run one issue on the engine".
2. **The default is the TypeScript runner** until the pilot of three real issues ends. Every
   caller of the TypeScript runner does what it did: the two scripts of `package.json`, the two
   skills, `bin/`, the Makefiles and CI are unchanged by the landing.
3. **The default switches after three real issues** run on the engine and nothing broke. The
   lead names the three issues. The switch is another piece, by another word: this record does
   not make it.
4. **Inside the engine**, a job of GLM is held by the limit of tokens in flight **on by
   default**: it asks for the stream of its provider, and a task with an allowance of tokens
   ends its job at what remains of the allowance. `--max-tokens` says another limit, and
   `--no-token-limit` keeps one answer at the end. A stream with no limit (a task without an
   allowance of tokens) names the events of the provider and counts nothing in flight
   ("Name events only"). The estimate of a step (100,000 tokens) and the allowances are not
   resized.
5. **The required tests of section 6 of RFC-056 stand before the default switches**, not before
   this landing. Their state on 2026-12-17 is written in the RFC: some are present, some are
   missing (enforced mode, the compare of the bundles, the editor built without the toolchain).

## Consequences

* A checkout of `main` carries the engine and can run it with Bun alone: no compiler is needed,
  and the TypeScript pipeline is not touched by it.
* Two runners are on `main` for the time of the pilot. A run belongs to one of them: a
  workspace of the engine has its own layout (`agents/<id>/workspace.json`, eight hex
  characters), and a workspace of the TypeScript runner keeps its ten-character id and its
  `adw-state.json`. Never let both resume one workspace (RFC-056, section 6, step 4).
* The engine's test files (`test/unit/adw-*.test.ts`, sixteen) run by `bun run test:adw`, with those
  of the TypeScript runner: `bun run test:unit` leaves out every `adw-*` file. They are slower than
  most and they start real local processes (stand-ins: no model is called). CI runs `test:unit` and
  not `test:adw`.
* CI has no job that rebuilds the bundles and compares their bytes. The bundles are committed;
  a change of the sources of the engine needs `sh adws/engine/build.sh` with `purs` 0.15.16,
  and nothing checks that it was run.
* What is not decided stays under "Decisions still open" in RFC-056, section 7: enforced mode,
  and what the ledger charges a job that ends without an answer.
