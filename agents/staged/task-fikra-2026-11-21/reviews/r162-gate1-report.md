VERDICT: PASS (independent-context review by the same model family — not a codex verdict)

r162 at HEAD (ae0e9a68, on fa8c88a1 + 78f183f4). Claims 1-5 hold. No new P0/P1. Every finding below is P2 and pre-dates these commits, except F4 (test quality).

## 1. CLAIMS 1-5

1. HELD — an edit's pair carries "<post> <pre> <own-hex>" in memory and on disk; the loader is by token; " ix" reads as no own paths; restored = own paths that are in the tree difference. A shell command's pair has no token and restores the whole difference.
2. HELD — a leading "./" is stripped; every other spelling restores the whole difference, never nothing.
3. HELD — on fa8c88a1 the same witness got "the action changed nothing — skipped"; at HEAD "action reverted".
4. HELD — a number is spelled out; lists, booleans and a missing field give "" (probed). A numeric preview, an object "text" and a list "ref" threw on rebuild at fa8c88a1 and render at HEAD. The helper is best-effort; its witness is F4.
5. HELD for runs that finish — event suite: 0 fikra-faep-*; ollama: 0 fikra-ol-*, 0 fikra-stub-*, also with timed-out tests and after a failed beforeAll. F5/F6 are what remains.

Declared limits: none is false. Bash half confirmed — a shell command's revert removed a file written during its command.

## 2. ATTACKED (HEAD, isolated copy; all observed, none broke)

- Spellings: "./x" precise. "sub//x", ".//x", "sub/./x", "BASE.TXT" (case-insensitive volume), a path through a symlink: whole difference, edit undone.
- Awkward names: quote + tab + space; a newline — precise after reload.
- Two edits in one turn; an edit then a bash: each reverts its own; the window's foreign file survives both.
- Pair lines with no token, " ix", " zz", a trailing space, "00": whole difference, reverted.
- Stash, divergence check and restore take one `paths` (backend-ollama.tlisp:2245 → 2260, 2271, 2284). A user edit on the window's other file neither refuses nor is lost; the patch holds only the own path; a later write on the own path refuses.
- Too little: unreachable (paths ⊆ difference; an edit writes one path). Too much: only the declared fallbacks.

## 3. FINDINGS

REPRODUCED, pre-existing (identical on fa8c88a1):

- F1 P2 src/tlisp/core/fikra/event.tlisp:1547, 757, 1583 — a log line that is valid JSON but not an object (`42`, `"hello"`, `true`, `[[3,"x"],…]`) throws in replay (the dedupe call is untrapped) and makes the rebuild throw after clearing the buffer: the thread is blank until the line is removed. "One bad log line degrades nothing" is true for a bad field only.
- F2 P2 src/tlisp/core/fikra/backend-ollama.tlisp:2211, 2009 — SPC a C-r on thread B empties the shared stack; the loader re-adds only unknown posts. Back on A: "no action to revert in this thread" until a restart.
- F3 P2 backend-ollama.tlisp:1794 (an edit gets no coverage note), 2245 — an edit to an ignored path shows "[ckpt … ✓]". SPC a C-r then says "action reverted" (and removes the window's foreign file) or "changed nothing — skipped" while the edit stands.

REPRODUCED, test quality:

- F4 P2 test/unit/fikra-backend-ollama.test.ts:4718 — the second r162b witness never reaches a trap: with `fikra-event-debug-line` reverted to a bare `append-file`, both witnesses pass. Call the helper directly under an unwritable path.

Hygiene, pre-existing:

- F5 test/helpers/editor-fixture.ts:187 leaks one `tmax-test-log-*` per editor (521,403 on disk, against the ~9,000 fixed here). test/unit/fikra-thread-context.test.ts:30 — afterAll sits in the first describe; the second leaks 3 `fikra-ctx-*` a run (881 on disk). fikra-skills.test.ts:129,175 leak 2; fikra-threads and fikra-worktree leave 3 and 6 sibling worktree dirs.
- F6 A run that dies leaves its repos, the stub dir and a live stub process (SIGTERM at my 300 s cap: 123 + 1 + one process, killed by me). afterAll also stops at the first failed rmSync, before the kill line.

Reading-only: `fikra-ollama-action-own` is never pruned on pop (harmless while post names stay unique per process).

## 4. NOT EXERCISED

The live daemon script (blocked). A quiet full ollama run — mine met a load spike to 82. A mediated (`>`) bash revert — it parks at the L2 gate in this harness. The turn-level revert — diff read only.

## 5. COMMANDS (all with --timeout 90000)

- Vacuity, fa8c88a1 + HEAD's tests: `bun test fikra-backend-ollama.test.ts -t r162` → 0 pass / 6 fail.
- HEAD, worktree, `-t r162` → 6 pass / 0 fail.
- HEAD, worktree, `fikra-event.test.ts` → 20 pass / 0 fail.
- HEAD, worktree, full `fikra-backend-ollama.test.ts` → 183 pass / 3 fail / 1 error in 995.7 s. All three are timeouts (90 s, 20 s, 20 s); the error is the first one's late body. Re-run alone → 7 pass / 0 fail.
- The other 23 fikra suites, one at a time, private TMPDIR → 331 pass / 0 fail.
- 32 scratch probes in isolated copies, observed. (Two first failed on my own `>` redirect.)
- Mutation (bare `append-file`), `-t r162b` → 2 pass. A beforeAll-thrown run → 0 pass / 1 fail, nothing left.
- `bun run typecheck` → exit 0.

Cleanup: isolated copies, scratch block and logs removed; no tracked file touched; no process of mine left.
