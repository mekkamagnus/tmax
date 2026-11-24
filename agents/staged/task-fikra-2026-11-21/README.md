# Parked work — task-fikra-2026-11-21

The lead stopped every burn-down loop on 2026-11-25 (~15:15 local). What
existed only as files in `/tmp` is parked here, on its own branch, so it is
not lost. NOTHING in this directory is applied to any source; each item says
what it is and what state it reached. The ledger
(`agents/ledger/task-fikra-2026-11-21.jsonl`, on `wt/fikra`) is the record.

| File | What it is | State at the stop |
|------|------------|-------------------|
| `r164-apply.py` | the r164 patch: two native primitives (`alist-get`, `json-read-event-lines` in `src/tlisp/stdlib.ts`) beside their T-Lisp references in `event.tlisp` | dry-run verified only: every anchor matched against `d020570b`, the result parsed under the real parser, both TypeScript files transpiled. NEVER applied, never run. |
| `r164-test-source.ts` | the parity test it installs as `test/unit/event-bulk-builtins.test.ts` | transpiles; never run. |
| `r164-measure.test.ts` | a scratch harness timing the per-batch log walk and the whole-log replay on 1,000- and 6,000-line logs | never run. |
| `hygiene-apply.py` | the hygiene patch: the shared fixture sweeps its log directories at exit; the stub exits when the runner's stdin closes; thread-context's `afterAll` to file scope | written against `d020570b`'s files; NOT dry-run. Never applied. |
| `r162-regrade.md` | the drafted 8.1 re-grade prompt (covers r158–r161d) | a draft: it needs r162 and r163 added before it is sent. Waits for codex (quota resets Nov 28 2:46 AM). |
| `r163-gate1-final.md` | the independent-review prompt for r163 at `d020570b` | the review was interrupted twice (an API error, then the stop). Re-run from this. |
| `reviews/` | the three completed independent-context reviews (r161 round 3, r162 rounds 1 and 2) | their text is in the ledger verbatim; kept as the originals. |

To apply `r164-apply.py` or `hygiene-apply.py`: copy the file out of this
branch, run it from the worktree root, and re-verify every anchor against
the tree of the moment — both were staged before `origin/main` moved on.

Not mine, deliberately not parked: the modifications to
`docs/memos/index.md` and `docs/rfcs/index.md` in the worktree belong to
someone else.
