You are an INDEPENDENT-CONTEXT verification gate for a change in /Users/mekael/Documents/programming/typescript/tmax.wt-fikra (branch wt/fikra). You have a fresh context and no stake in the change: your job is to try to break it, not to confirm it. Be advised what this gate is: the project's usual external gate (codex) is unavailable — its API quota is exhausted until Nov 28 — so THIS review is recorded as an independent-context review by the same model family, not as a codex verdict. Do not soften findings; an honest FAIL is worth more than a polite PASS.

This is ROUND 1 of r163. It fixes two product bugs that an earlier independent review found in the action-revert path:

(F2) A revert attempted on thread B EMPTIED the shared action stack. The revert is scoped to the focused thread by filtering the global stack — and it wrote the filtered view back over the stack; the reload then skipped every post still in the pairs map. Back on thread A, the pending action read "no action to revert in this thread" until a restart.

(F3) An edit to a path the checkpoint's view cannot hold — ignored, inside a nested repository, under a nested .tmax — got a pair and an unqualified ✓. Its captures succeed; the trees simply do not contain the edit. SPC a C-r then said "action reverted" while restoring nothing of its own — and (through r162's fallback) removing whatever ELSE changed in the window.

New since the landed base eb41c57d: the commit whose message starts "fix(fikra): r163" (d020570b, which is HEAD). `git show d020570b`; `git diff eb41c57d HEAD -- src test` is the whole delta (src/tlisp/core/fikra/backend-ollama.tlisp and test/unit/fikra-backend-ollama.test.ts).

WHAT HEAD CLAIMS:
1. (F2) The scoped view of the stack is a LOCAL one. A pop — the "changed nothing — skipped" branch and a successful revert — removes exactly that post from the shared stack (`fikra-ollama-remove-post`), wherever it sits. A revert attempted on thread B leaves thread A's pending action revertable, without a restart.
2. (F3) An edit records a pair only when the post tree HOLDS the edited file. `fikra-ollama-edit-held-name` asks git for the model's spelling of the path (a leading "./" dropped) and then for the file's REAL name (`realpath`, made relative to the working dir). If neither is in the post tree: `fikra-ollama-edit-not-held` emits a checkpoint-error carrying the action id and the qualifier "not held" — the row reads "[ckpt <post> — not held]" — sets a status line saying the edit is not revertable, and records NO pair. So SPC a C-r has nothing of this edit to "revert".
3. The pair is recorded under the name the tree holds the file by. An edit the model spelled through a symlinked directory is therefore held, and its revert is the precise one (only that file; whatever else changed in the window survives).

DECLARED limits — read these as statements, and say if any is false:
- An edit's own real name comes from `realpath`, which needs the file to exist (macOS has no `-m`). It does: the check runs after a successful write. If realpath fails anyway, only the model's spelling is tried.
- An edit whose post capture failed records nothing and shows "[no checkpoint — not revertable]" (r161; unchanged).
- The transcript row still shows the model's spelling of the path (only the pair uses the real name).
- The bash half is untouched: a shell command's revert still restores every path that differs between its trees (declared; a design decision left to the user).
- The turn-level revert (SPC a R) is untouched.
- Cost: one `git cat-file -e` per successful edit; a second one, plus two `realpath` calls, when the model's spelling is not in the tree.

YOUR JOB (try to break it):
A. (F2) Three threads: A acts, B and C each attempt a revert, A reverts — then B acts and reverts. The restart path: A acts, B attempts, the stack is wiped (`fikra-ollama-action-state-reset`), A reverts. A tombstone must land in the OWNER's actions file. Order: after a removal from the middle of the shared stack, is newest-first preserved for every thread?
B. (F3) The three classes. Then: a path ignored by a negated pattern; a path under the ROOT `.tmax`; an edit that creates a directory chain; an edit whose real path differs from the working dir only by the `/private` prefix on macOS; an edit to a tracked file through a symlinked directory (held, precise); a symlinked directory whose target is OUTSIDE the working dir (the containment check should refuse the edit before any of this runs).
C. Both directions of the error: can a HELD edit be reported "not held" (the user loses a revert they had)? Can an UNHELD edit still get a pair?
D. After an "not held" edit, SPC a C-r offers the stack's older action. Is that what a user would expect, and is anything said that is false?
E. Vacuity: run the four witnesses (titles end "(r163)") against the prior source (eb41c57d) if you can without touching tracked files in this worktree. Prefer an isolated copy (`git archive eb41c57d | tar -x -C <tmpdir>`, then copy HEAD's test file into it). To install an old source anywhere, write it with `git show <commit>:<path> > <path>` rather than `git checkout <commit> -- <path>`: the latter STAGES the old version.
F. Mutate the fix where a witness claims to pin it (e.g. make `fikra-ollama-edit-held-name` answer the lexical name unconditionally; write the scoped view back over the stack) and confirm the witnesses notice.

TEST PROTOCOL (this machine is shared: another agent runs whole-repository test sweeps that push the load average to 50-100 in bursts; do NOT start parallel suites):
- Check `uptime` before each suite; wait until the one-minute load average is below about 25. Run test files ONE AT A TIME. Pass --timeout 90000 to EVERY bun test invocation.
- test/unit/fikra-backend-ollama.test.ts takes 8-14 minutes alone on a quiet machine: budget at least 40 minutes, alone.
- If the suite reports "0 pass / 1 fail (unnamed)" with "stub ollama did not print a port within 10s", that is the suite's own start-up guard under that external load — not a product failure: wait and run it again.
- A test that only TIMED OUT under load does not count: re-run it alone and report both results. Read any failing full run to its mechanism before calling it load.
- Known pre-existing, not from these commits: (a) test/unit/chore44-baseline-inventory.test.ts; (b) two tracked files, docs/memos/index.md and docs/rfcs/index.md, are modified in the working tree by someone else — leave them exactly as they are; (c) agents/ledger/task-fikra-2026-11-21.jsonl may show modified: a telemetry scraper appends to it — leave it as it is; (d) one file per bun test invocation; (e) CI on main is red for an unrelated reason; (f) the live daemon script is environment-blocked — skip it.
- A probe command containing `$( )`, a `>` redirect, or a recursive `rm` parks at the approval gate — not a product failure; answer the gate or pick another way.
- A `git` shim placed first on PATH does NOT reach the editor's shell-command. To act inside a capture, a `reference-transaction` hook in the fixture repo can refuse one ref (exit 1) or write a file during the PRE ref's transaction (the suite's `withRefHook` does both).
- `bun run typecheck` passes.

REPORT, in this order:
1. VERDICT: PASS or FAIL for r163 at HEAD. PASS means claims 1-3 hold, no declared limit is false, and you found no new correctness or security defect a user would hit (P0/P1). P2/NIT items do not block a PASS — list them. If you could not establish something material, say INCOMPLETE and what.
2. CLAIMS 1-3: held or not, with evidence.
3. NEW FINDINGS: severity, file:line, what you did, what you observed, why it is wrong. Separate REPRODUCED from reading-only. Confirmations are not findings.
4. CLAIMS NOT EXERCISED, and why.
5. Every command you ran with their pass/fail counts.
Keep the final report under 800 words. Do not modify any tracked file in the worktree; if you write a scratch test there, delete it before finishing and say so (and remove any isolated copy you made under the temp directory). ALSO write the same report to /tmp/r163-gate1-report.md, and make the FIRST line of your final message the verdict: `VERDICT: PASS`, `VERDICT: FAIL`, or `VERDICT: INCOMPLETE`.
