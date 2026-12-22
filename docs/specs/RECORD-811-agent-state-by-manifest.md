# RECORD-811 — the record of the run of the state of an agent by a manifest (#811, piece 1b)

The spec: [SPEC-811-agent-state-by-manifest.md](SPEC-811-agent-state-by-manifest.md). The branch `issue-811-b`,
from `origin/main` `202b0631`. The tab `work-807-completion-popup` (WHICH713). The grader: glm-5.4[1m], headless;
the bar 9; the coach before the fix of every round below the bar; the cap ten.

## Before the first row (2026-12-22, 21:15 to 21:45)

- Read: the issue with its comments, the spec of the first piece whole, `terminal-manager.ts`, `agent-ops.ts`
  whole, the signatures of `shell-ops.ts`, the head of the record of the first piece.
- **The license of herdr**: herdr.dev — "The app, herdr-core and Herdr TUI are open source under Apache 2.0".
- **The census of the manifests** (READ ONLY; `GRADE/811b/census-manifests.ts`, `census-shapes.ts`, untracked):
  22 files, 144 rules, version `2026.10.11.1` for claude and codex. Regions: `bottom_non_empty_lines(N)` ×69,
  `whole_recent` ×41, `osc_title` ×19, `osc_progress` ×6, seven others ×9. States: blocked ×62, working ×56,
  idle ×19, unknown ×7 — no `done`. Keys of a rule beyond the four of its head: `visible_blocker` ×59,
  `contains` ×56, `visible_working` ×56, `any` ×49, `line_regex` ×34, `regex` ×30, `not` ×21, `visible_idle`
  ×18, `all` ×10, `skip_state_update` ×4.
- **The regexes of T-Lisp**: `string-match-spans` alone, with `gu` or `giu`; no flags given by a caller — hence
  `regexp-test` (C-9).
- **The title**: nothing in `src/core/terminal-screen.ts` or `terminal-history.ts` reads an OSC title.

## Findings

(none yet)

## Measured before round 1

(to be written with the capture of the real agent)
