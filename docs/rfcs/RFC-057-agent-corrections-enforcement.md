# RFC-057: enforcing the corrections agents keep needing (the `correct` run, proposed after the fact)

**Status:** ACCEPTED on 2026-12-16 — written 2026-12-15 by the lead, after running the pstack `correct`
skill on the repository at the user's word. The skill was applied directly first; the user
corrected that ("first propose the changes in an rfc and not immediately execute"), so this
RFC is the proposal the run should have been, and the commits below are the part that
already existed.

**Decisions of the user (2026-12-16, in dialogs; labels quoted):**
- At about 01:00, the two commits: **"Keep, unpushed (Recommended)"** — `b35f2b38` and `40e23c1b` stay local, nothing pushed.
- At about 02:41, the four steps: **all four accepted** ("CI runs the check", "tmax refuses bare calls", "Safe-to-type check", "Check switches on alone").
- At about 02:48, step 2: its issue is filed (**#502**), and its work **starts when a working tab frees** ("When a tab frees (Recommended)").
- At about 03:45, the work of steps 1, 3 and 4 is done **in its own tab** (`work-rfc057`), by the word of the user.

**State of the steps (2026-12-16 at about 03:55):**
- Steps 1 and 4 are BUILT by the lead in `b3a7a14b` (local main of the main checkout, on an old base), not yet on a branch from `origin/main`. Two things in this RFC's first text were wrong and are corrected by that commit: the escape line in the commit message did not work (git has not written the new message when the hook runs), so an exception is now a dated line of `scripts/git-hooks/exceptions.txt`; and the "worktree bootstrap" is unnecessary, because the hook setting lives in the shared `.git/config` of a clone (measured), so one command per clone is enough (`bun scripts/git-hooks/install.ts`).
- Step 3 is a DRAFT, never run: `~/.claude/skills/tmax-safe-to-type/`.
- Step 2 is issue #502.
- Nothing is pushed. To push is the user's word.

**On the branch `rfc057-corrections` (2026-12-16, the tab `work-rfc057`; from `origin/main` `9a2ec15e`):**
- The four commits of the lead are on `origin/main` as `be9e3ed7`, `05ffa232`, `2928abdf`, `960563b1`.
- Steps 1 and 4 are corrected in `2c34aa6e`: the check reads the content from git (the index, the
  commit), a file it cannot read is an error, the installer proves the check through git, the hook
  names the fix when bun is nowhere, and its cases are rows of `test/unit/check-content.test.ts`
  (39 rows; 11 of them fail on the lead's code). The tab of the RFC-057 work has the record:
  `RFC057-HANDOFF.md`.
- Step 3 is TESTED: `~/.claude/skills/tmax-safe-to-type/`.
- Measured and not fixed: `git rebase --continue` runs no pre-commit hook; CI catches the commit.
- Two calls of tmax without their private environment were made in that tab on 2026-12-16 (one
  daemon on the default socket, stopped; one daemon with the real HOME, which rewrote the saved
  workspace of the user — restored from its `~` copy). A check that refuses such a call is proposed
  as a step 5; it is not built.

## Problem

Agents in this repository repeat the same mistake classes. The corrections live as text
(`docs/learnings.md`, agent memory, order files), and text does not stop the next agent.
The `correct` skill's answer: fix each class at the highest level that works —
architecture first, then types, then a check whose error names the fix, then a test, docs
last — and prove each check fails on a real past mistake.

## The classes found (the sweep of learnings, memory slips, tab self-reports)

| Class | Seen | Level chosen | State |
|---|---|---|---|
| Committing unverified content (conflict markers, type errors, raw NUL bytes) | two tab self-reports, 2026-12-15; learnings | hook | **exists**: local commit `b35f2b38` |
| tmax called without a private socket/env (a bare `tmax -e` reaches or spawns a daemon on the user's socket) | measured 3+ times, 2026-11-29…12-15 | architecture (one supported way) | **exists**: local commit `40e23c1b` |
| A destructive git command in a checkout that may hold uncommitted work | 2026-12-15, by the lead itself (four files restored from the session transcript, two lost) | docs row; no git hook point exists | rule-table row |
| Removals in shared temp folders through variables or wildcards | twice | docs (harness refusal is partial) | rule-table row |
| Wait loops without sleep | twice | docs | rule-table row |
| Keys sent into the user's editor without reading its pane | twice | docs; a guard script is possible | rule-table row |
| A regression test not SEEN to fail on the previous commit | learnings | docs; grading loops check by hand | rule-table row |

The rule table itself is in `CLAUDE.md` (committed with `b35f2b38`): each class paired
with what enforces it; a row is dropped when its mistake cannot happen; an unenforced row
that repeats must be enforced in the same change.

## What the two commits hold (already done, local, unpushed)

1. `b35f2b38` — `scripts/git-hooks/pre-commit` (TypeScript on Bun): rejects conflict
   markers and raw NUL bytes in staged files; the error names the fix; an intentional
   fixture passes only with a visible `conflict-markers-ok: <reason>` line in the commit
   message. Proven on a staged marker file (rejected with `file:line`) and on the waiver.
   Plus the `CLAUDE.md` rule table. Active in a clone only after
   `git config core.hooksPath scripts/git-hooks` (set in the main checkout on 2026-12-15).
2. `40e23c1b` — `scripts/run-tmax-private.ts`: runs tmax with a private
   `TMAX_SOCKET`/`TMPDIR`/`HOME` (`~/.gitconfig` copied in), stops the daemon it may have
   started, removes its folder by exact name. Proven: `-e '(buffer-name)'` answered
   `*scratch*`, zero leftover folders and processes.

## Proposed next steps (each waits for this RFC's acceptance)

1. **CI mirrors the hook**: a job step running the same checks (conflict markers, NUL
   bytes) over the changed files, so the rule holds outside machines that set
   `hooksPath`. Same command locally and in CI, as the skill requires.
2. **A daemon-side guard** (needs the normal graded loop): when `tmax -e` (or any
   client) would reach the default socket `/tmp/tmax-<uid>/server` without
   `TMAX_SOCKET` set and a live editor owns it, refuse with an error that names
   `run-tmax-private.ts` — turning the wrapper's convention into the only way.
3. **An editor-send guard** (small tool): before any hand-driven
   `herdr pane send-*` to the user's editor tab, one command reads the pane and answers
   SAFE/UNSAFE (status line, modified flag, open question). The `/tmax-open-file` skill
   already does this for its own path.
4. **`hooksPath` onboarding**: a line in `CLAUDE.md` setup and the adw worktree bootstrap
   so every clone/worktree sets it.

## Costs and risks

- The hook adds one fast scan per commit (staged files only; no typecheck — CI keeps that).
- The waiver line is a visible exception with a reason; abuse of it is reviewable in the
  message itself.
- `run-tmax-private.ts` does not make the bare path impossible (a wrapper cannot); the
  daemon-side guard in step 2 would.
- The rule table can rot: its maintenance rule (drop/enforce on repeat) is written into it.

## Decisions requested

1. Keep `b35f2b38` and `40e23c1b` as-is, or revert until acceptance? (Lead recommends
   keep: proven, small, local, unpushed.)
2. Accept steps 1–4 above, in this order, or a subset?
3. For step 2 (daemon-side guard): file it as an issue for the graded loop?
