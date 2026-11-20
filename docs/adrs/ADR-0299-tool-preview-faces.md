# ADR-0299 — #302: the preview faces were already flowing; pin the chain

- **Status**: Accepted
- **Date**: 2026-11-21
- **Issue**: #302
- **Spec**: SPEC-273

## Context

Tool-call preview lines were reported rendering as plain colored text —
but event.tlisp already emits green/red faces, so the loss had to be
downstream. The issue mandated a hop-by-hop triage before any fix.

## Decision

Run the triage: replay render → `*Fikra*` buffer → daemon frame (both
the pure `captureFrame` and a LIVE `tmax --capture` probe against a
clean-built binary) → wire round-trip → the client-side render pipeline.
Every hop carries the faces on current main — the defect is not
reproducible. No production change; the finding is pinned as a
four-hop regression suite (`tool-preview-faces.test.ts`) that also
guards the non-preview faces (tool row, turn header), so the layer that
regresses is named by the failing hop.

## Consequences

- The chain is now under test end-to-end; a future face-stripping layer
  turns CI red with the hop identified.
- The `--capture` half of the evidence is a live-daemon probe recorded
  in the issue (the unit harness mirrors it via `captureFrame`, the
  exact code the RPC runs).
