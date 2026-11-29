# Evidence of SPEC-DBG-SCHEDULER-DESIGN, part 8.1

Three records of the benchmarks of RFC-044, copied without a change on 2026-11-30.

- Where they come from: the branch `rfc044-benchmarks` (the tab `bench`), its folder `bench/results/`, which that branch did not commit at the time of the copy.
- The commit they were recorded at: `3d8e0d72` of that branch. It contains the landing of phase 1 of RFC-043 (`2667461b`).
- When they were recorded: 2026-11-29, 17:36 UTC. The load at the start was 6 to 7. Three warm-up runs, five measured runs. Phase 1 has no switch: the field `debugger` of each record says so, and no report opened.

| File | What it holds |
|---|---|
| `sync-vs-async-baseline-3d8e0d72.json` | M1, the benchmark B3: the same programs on the sync evaluator and on the async one |
| `keys-modes-baseline-3d8e0d72.json` | M2, the benchmark B1: a key in each of the five modes |
| `heavy-commands-baseline-3d8e0d72.json` | M3, the benchmark B2: the heavy commands |

The limits that judge a later record against these are those of section 7 of RFC-044.
