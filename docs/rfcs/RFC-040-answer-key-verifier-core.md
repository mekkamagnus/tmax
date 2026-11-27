# RFC-040: Answer-key verifier core — a PureScript verdict engine, fail-closed by construction

**Status:** Proposed — approved as **pilot** (this RFC gates the identical proposals in mkonline RFC-015 and baabi docs/rfcs/RFC-001; both are blocked on the pilot results here).

**Related:** [RFC-001](RFC-001-trt-framework.md) (TRT — and its circularity, §7.3), [RFC-036](RFC-036-agent-run-benchmarking.md) (run ledger + gates — the verdict core plugs in as a gate), [RFC-031](RFC-031-browser-visual-verification-channel.md) (sensing channel precedent), `bin/tlisp`, `tmaxclient --status --json`

---

## 1. Problem

tmax already has three verification layers: the vitest suite (TS, in-repo), TRT (T-Lisp tests running inside the interpreter), and the agent-run gates of RFC-036. All three share one structural property: **the judge lives in the same language and codebase as the thing judged.**

Three concrete risks follow:

1. **Judge dependence.** A verifier that can import `src/` drifts toward testing helpers with themselves — the tautological-test failure mode. (mkonline codified the doctrine as ADR-0104 "judge independence — no implementer scope"; tmax has the same exposure without the boundary.)
2. **False green on unknown shapes.** A response-shape the verifier didn't anticipate should be a *failure*. In TS, "fell through the switch" silently passes unless someone remembered `assertNever` — and an agent editing the verifier can forget exactly that.
3. **TRT circularity.** Interpreter conformance cannot be judged by tests that run *on* the interpreter under test. Engine bugs can make their own conformance suite lie.

What's missing is the artifact the generator/verifier/coach loop needs: an **answer key** — rows of (input → expected outcome) that grows with every bug — judged by an engine the implementer cannot taint and that **cannot represent a false pass**.

## 2. Proposal

Three layers, one CLI (`tmax-verify`):

```
  evals/*.json          answer-key rows (data)
      agents and humans add rows freely; no code changes
              |
              v
  verdict core         PURESCRIPT — pure functions: Observation -> Verdict
      (small, stable, exhaustiveness-checked; fail-closed by construction)
              |
              v
  sensing shell        TYPESCRIPT — spawns scratch daemon (--init-file, throwaway
      socket), runs bin/tlisp, calls tmaxclient --status --json, captures
      *Messages*; emits raw Observations; contains no verdict logic
```

**Exit-code contract:** `0` all green · `1` row failures · `2` unknown observation shape (a verdict the core could not parse **is a failure**, never a pass). Full per-row JSON verdicts on stdout for agents to read.

The core compiles (`purs` → ES modules, run under Bun like everything else) to a self-contained bundle committed to the repo, so CI and agents never need the PureScript toolchain installed — only when the engine itself changes.

## 3. Why PureScript for the core

The verifier is the one component that must be **trusted more than the code it checks** — agents self-merge on its word. That flips the usual language trade:

- **The language boundary is the permission boundary.** A PureScript core *cannot* import `src/` — the ADR-0104 doctrine enforced by the compiler instead of by convention or lint.
- **Fail-closed is unrepresentable-false-green.** Observations parse into an ADT (`Ok Value | Err Code | UnknownShape`); exhaustiveness checking means every shape has an explicit verdict branch. There is no "unhandled = pass" path to write.
- **Totality + no null** eliminate the verifier's own crash/pass ambiguity classes.
- **The cost is bounded** because the engine is small and stable: agents and humans edit *rows* (JSON), not PureScript. The "models write PureScript poorly" tax applies only to rare engine changes.

## 4. Row types (tmax)

| Tier | Row shape | Sensing |
|---|---|---|
| Interpreter conformance | tlisp program → expected value/result | `bin/tlisp` subprocess (judges the engine from outside — no TRT circularity) |
| RPC scenario | command sequence → expected `--status --json` subset | scratch `tmax --daemon` + `tmaxclient` |
| Mode activation | buffer/file extension → `currentMajorMode` / `activeMinorModes` | daemon `--status --json` |
| Messages regression | action → expected `*Messages*` entries | daemon capture |
| Agent-run gate | RFC-036 ledger pass/fail | run-ledger integration |

## 5. Pilot plan

- **P0 — engine skeleton + conformance.** Verdict core in PureScript; `evals/` with ~20 interpreter-conformance rows + ~5 RPC scenario rows; `tmax-verify` CLI with the exit-code contract; committed build bundle.
- **P1 — modes + messages.** Mode-activation and `*Messages*` rows; RFC-036 run-ledger gate wiring.
- **P2 — coach loop.** Candidate-vs-live comparison for the generator/verifier/coach loop (one change per draft; candidate daemon under `--init-file`).

## 6. Pilot success criteria

1. A deliberately seeded interpreter bug is caught by a conformance row.
2. **Mutation test:** 20 randomized corruptions of observation JSON (dropped fields, wrong types, empty payloads) all yield fail-closed verdicts (exit 1 or 2) — zero false greens.
3. An agent adds 10 new rows (from a seeded bug report) without touching PureScript.
4. Full run over P0 rows completes in < 10s on the dev machine.

## 7. Alternatives considered

1. **TS-only verifier** with `eslint-plugin-boundaries` + `assertNever` discipline — gets ~70% of the boundary and exhaustiveness value at zero toolchain cost. **Documented as the fallback** if the pilot's maintenance cost exceeds its value.
2. **Property-based tests only** (fast-check) — sampling, not verdicts; doesn't give the agent-readable answer-key artifact.
3. **TRT expansion** — rejected for conformance rows: circular (§1.3); remains the right tool for T-Lisp-level behavior *after* the engine is trusted.

## 8. Risks & open questions

- `purs`/`spago` toolchain unfamiliarity — mitigated by the committed bundle (toolchain needed only on engine changes).
- Verdict-core schema evolution (Observation ADT changes) — version the row format; old rows must fail closed, not silently skip.
- Does the RPC tier need deterministic frame polling (200 ms state sync), or snapshot-after-quiesce? Decide in P1.

## 9. Sequencing

This RFC is the **pilot** of the shared architecture. mkonline RFC-015 (three-tier rows: API/logic/screen + doctrine rows + RUM feeder) and baabi `docs/rfcs/RFC-001` (listing-corpus and payment-record invariants) adopt the pattern **only after** §6 passes here. Failure modes that would flip us to the §7.1 fallback are explicitly: engine churn per row-type addition, or any false green in the mutation test.
