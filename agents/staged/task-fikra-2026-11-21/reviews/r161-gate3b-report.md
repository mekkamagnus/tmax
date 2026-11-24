VERDICT: PASS

r161 at HEAD 976b75ed: the round-2 P2 is closed and I found no P0/P1. This is an independent-context review by the same model family (codex is unavailable), not a codex verdict.

## 1. Round-2 P2 — CLOSED
- Real scenario at HEAD (read-only `echo`, then a mediated `rm -rf`): no `main/1-a1` anywhere in the transcript; the mediated row reads `[ckpt main/1-a2 ✓]`; the baseline and completion `⌘ [ckpt main/1 ✓]` rows stand.
- Same scratch on 8c73f994: `⌘ [ckpt main/1-a1 ✓]` is present.
- Synthetic act-less `pre`/`future`/`post` readies: absent at HEAD; three standalone ✓ rows on 8c73f994.
- A fixed synthetic log holding every ready shape (baseline, read-only rows, edit post, mediated post, failed post, ordinary-bash pair, an older log's act-less action refs, completion) replays identically on 8c73f994 and HEAD except one line: the standalone pre.

## 2. Lost information — none found
- Mediated action, end to end at HEAD: pair `1-a2 → 1-a1` recorded; the revert restores the deleted file and reports "action reverted to refs/fikra/main/1-a1". Same after a wiped stack, and from a fresh editor that has only the log.
- Edit plus mediated command in one turn: the rows show `[ckpt main/1-a2 ✓]` and `[ckpt main/1-a4 ✓]`; both revert.
- Reading: the only act-less staged ready a real log holds is the mediated PRE; the ordinary-bash post (`pair-trees`) is unstaged and still rides its row.

## 3. Cleanup — closed
I ran the race with three verbatim helper copies: a witness whose test times out at 1 s with its body still pending, then a later witness in its own repo.
- 8c73f994 helper: the later witness's hook is unset, its own repo keeps a stale `core.hooksPath`, plus "Unhandled error between tests: git config --unset core.hooksPath".
- ec9522f3 helper: no unhandled error; the later witness's hook is still unset.
- HEAD helper: the later witness's hook is intact, its own repo is clean, no error.
Left over: a witness whose body never finishes keeps `core.hooksPath` in its own temp repo only.

## 4. Vacuity — none of the new assertions is vacuous
- "(r161c)" on 8c73f994: 0 pass / 1 fail.
- "…NEXT command's pre ref (r161b)" on 8c73f994: fails at the added line.
- "(r161d)" against the r161c helper: fails (other repo's hook unset, own still set). The r161d fix lives in the test file, so HEAD's test file on ec9522f3's source passes trivially.

## 5. New findings (none blocking)
- P3, pre-existing (a95fb51a), REPRODUCED, identical at 8c73f994 and HEAD — `src/tlisp/core/fikra/event.tlisp:1539-1554`, the declared degrade. One malformed log line (a non-string `act`, e.g. `"act":3` or `true`) degrades the WHOLE thread transcript, for good: a failed capture's pre stands as an unqualified `⌘ [ckpt main/9-a5 ✓]`, the failed row loses "[no checkpoint — not revertable]", a coverage-qualified row shows a bare ✓. `actdbg.log` gains two lines per replay. When only the refs pass throws, a successful coverage-qualified row reads "[no checkpoint — not revertable]", which is false. No product path writes such a line (every writer emits strings); r161c widens the trigger only to a non-string `stage` with no act.
- P3, pre-existing, REPRODUCED identically at both — the debug line is cwd-relative (`event.tlisp:1542`, `:1552`, `:810`). With no `.tmax/fikra/` under the process cwd, the handler's `append-file` throws and `fikra-chat-open` errors instead of degrading. Double fault only.
- NIT — stale comments in `event.tlisp`: `:1212-1218`, `:1535-1538`, `:1305-1308`; and `:1284` "its ref rides the row" is untrue for an act-less staged ready.
- NIT, suite hygiene — each run of this test file leaves a `fikra-stub-*` temp dir (1,159 on this machine; I removed my 13).

## 6. Claims not exercised
- A real timeout of a committed witness under load: simulated with deliberate 1 s timeouts, not by loading the machine.
- Older-log shapes were synthetic, not logs from an older build.
- Live daemon script (blocked), CI, `bun run build`, test:adw, the whole `test:unit` sweep, non-main threads.

## 7. Commands (one bun test per file, all `--timeout 90000`; load 5-14)
- Worktree, HEAD: `fikra-backend-ollama.test.ts` 180 pass / 0 fail, 571 s. `fikra-replay` 10/0, `fikra-event` 20/0, `fikra-checkpoint` 11/0, `fikra-revert` 7/0, `fikra-capture` 10/0, `fikra-chat-modeline` 11/0, `fikra-backend-claude` 17/0, `fikra-codex` 13/0, `fikra-chat-ui` 7/0, `fikra-approvals` 39/0, `fikra-diff-nav` 13/0, `fikra-thread` 9/0, `fikra-threads` 17/0, `fikra-worktree` 18/0, `fikra-thread-context` 12/0. `bun run typecheck` exit 0.
- Isolated copies (`git archive`, since removed), scratch tests only: end-to-end and differential scratch 5 pass / 0 fail on HEAD, 2 pass / 3 fail on 8c73f994 (the standalone pre); the three filtered tests above; hook race 3 pass / 2 deliberate-timeout fail / 0 errors on HEAD's helper, 1 pass / 4 fail (1 error on the oldest) on the two older helpers; degrade probes.

No tracked file in the worktree was touched and nothing is staged; no scratch test was written there.
