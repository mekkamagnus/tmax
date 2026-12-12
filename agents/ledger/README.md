# agents/ledger/ — agent run ledgers

One JSONL file per autonomous agent tab-run: the durable, committed record that makes agent
runs measurable (RFC-036). This is the **only** committed part of `agents/` — the rest is
gitignored adw workspace state; this directory is explicitly re-included in `.gitignore`.

- **Normative schema + examples:** [docs/agent-ledger.md](../../docs/agent-ledger.md)
- **Canonical validator:** `scripts/ledger-schema.ts` (imported by the readers and tests)
- **Validator test:** `test/unit/agent-ledger-schema.test.ts`

## File naming

```
<tab-label>-<YYYY-MM-DD>.jsonl        e.g. agent-infra-2026-11-20.jsonl
```

The stem is the ledger id — the value carried in `Agent-Run:` commit trailers.

## The append duty (standing rules for every agent run)

1. **Append-only, one event per line.** Never edit, reorder, or delete past lines — not to
   fix a typo, not to hide a bad round.
2. **No retro-fabrication.** Append each event when it happens, with the real timestamp.
   Never backfill invented history. (Retro-fitting an *already running* tab starts at the
   protocol message that announced the duty — everything before it stays in the issue
   comments, the historical record.)
3. **Honest nulls, never estimates.** A `telemetry` or `totals` number you cannot read is
   `null`. A string guess is a protocol violation.
4. **Pasted output, not claims.** Every `landing` carries `tests-run` entries whose `output`
   is what the runner actually printed (with its pass/fail counts). "All green" is a claim;
   the ledger does not accept claims.
5. **Corrections are new events.** If a pasted verdict turns out wrong, append the follow-up
   event (a `gate` re-run, an `escalation`, a fresh `landing`) — the trail is the point.
   Extra fields beyond the minimum schema are allowed.
6. **Commit your ledger with your work.** The file only serves benchmarks if it lands in the
   repo. Stage it like any other artifact (it is never gitignored). A `landing` event names
   the shas of the commit it describes, so append it *after* that commit exists — it rides
   with the next landing, and the run's final flush rides with `run-end`.
7. **`spotcheck` events are machine-written.** `scripts/ledger-spotcheck.ts` appends them
   after re-running a sampled landing's tests in a clean checkout — never hand-write or
   edit one.

## The ledgers of the PureScript ADW runs (RFC-056)

The opt-in PureScript runner (`adws/engine`) writes here too, by the standing rules above: append-only, one event a line, honest nulls, no claim without evidence. Its files are named by the ids of the run:

```
adw-<workspace>-<run>.jsonl    one file by RUN: agents/ledger/adw-0f0e0d0c-aaaaaaaa.jsonl
adw-<workspace>.jsonl          what is the workspace's own: its links
```

One file by run, because `scripts/ledger-report.ts` takes the first `run-start` and the first `run-end` of a file as the run it reports. The other ledgers of this folder (one by tab-run) are never read or changed by the runner. The report is for the file of a run: given the file of a workspace, which has no `run-start`, it says that the window is undefined.

| Transition in the run | Event | What it holds |
|---|---|---|
| the run was opened | `run-start` | the workspace and the run, by their ids |
| a reservation | `unit-start` | the stage and the attempt; who was asked, by which route |
| a settlement, a usage given by hand | `telemetry` | what was reported. `in-tokens` and `out-tokens` are `null` (the receipt has the tokens together: the total is in `adw.tokens`); `active-minutes` and `ctx-remaining-pct` are `null` (not measured) |
| a hold, a denial | `escalation` | `blocked`, and the rule of the task controls by name |
| a commit was linked | `commit-link` | the id of the commit, and nothing of its message |
| the run was ended | `run-end` | what was accepted; what the task controls **held or denied** (`units-blocked`), and since 2026-12-13 what is neither (`units-unclassified`: a check that ended well, a job whose outcome nobody recorded); the totals. Before 2026-12-13 `units-blocked` counted every unit without an outcome recorded as used, a check that ended well included: read such a record as "without a recorded used outcome", not as blocked. The records that stand are not rewritten. |

What the ledgers of an ADW run know beyond the event is under `adw` on every record: the workspace, the run, its parent, child and related workspaces, its issue numbers, its documents (paths in the repository), and the result. The links of the workspace are written when they change, as `workspace-links` in the workspace's own file. Two kinds were added to the schema for these ledgers ([docs/agent-ledger.md](../../docs/agent-ledger.md)): `commit-link` and `workspace-links`.

- **Nothing is estimated and nothing is invented.** A number nobody reported is `null`. No `landing` is written by the runner: a landing carries pasted test output, which the runner does not have. A reservation is accepted only by an outcome recorded as used (`task outcome --used used`); an exit code of 0 claims nothing.
- **No free text is copied**: not a description, not a question, not the sentence of a route, not the reason of a hold, not the subject of a commit. No prompt, no answer, no command output, no path of a machine.
- **A record is written once**, at its transition, under the lock of the workspace. A repeated `sync`, or a resume, appends nothing.
- **`run-end` is written only by `ledger end`**, and after it the run is over: nothing more is written in its ledger and nothing is dispatched in it.

```sh
B=adws/engine/bundle/adw-gate.js
bun $B ledger sync  --id <workspace> [--run <run>]            # write what a missed transition left out
bun $B ledger link  --id <workspace> --run <run> --sha <commit> [--repo <folder>]
bun $B ledger end   --id <workspace> --run <run> --by <who>
bun $B ledger show  --adw <workspace> [--run <run>] [--json]
bun $B ledger search [--adw <id>] [--run <run>] [--issue <number>] [--doc <path>] [--commit <sha>] [--result <result>] [--json]
```

`show` and `search` read these files only: they answer after the workspace's own folder is gone, from what is committed. The commands never stage or commit anything. The commands of the task (`task open`, `task job`, …) write there by themselves at each transition; all of it is in [the README of the engine](../../adws/engine/README.md).

**Keeping the history in git.** `agents/ledger/` is the one committed part of `agents/`; the rest is ignored. Stage the files of a run with the work of that run and commit them, like any artifact (rule 6 above), and name the run in the trailer of its commits:

```
ADW-ID: <workspace>                      the workspace
Agent-Run: adw-<workspace>-<run>         the run: the stem of the file of the run
```

Link a commit to its run once the commit exists (`ledger link`), so that a search by commit finds the run: the record is written then, not before.
