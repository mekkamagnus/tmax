# RFC057-HANDOFF — the record of the tab `work-rfc057`

Written as the work went, 2026-12-16 (about 03:55 to 04:40), in the worktree `tmax.wt-rfc057` on the
branch `rfc057-corrections` (from `origin/main` `9a2ec15e`). The order is `RFC057-ORDER.md`.

**STATUS: READY.** Steps A, B and C are done. One incident happened in step B and was repaired; it is
written whole in its own section: read it first if you read one thing here.

## The incident of step B (two calls of tmax of mine without their private environment)

The row "Never call `tmax` without a private socket and private `TMPDIR`/`HOME`" was already in the
rule table. I broke it twice in two minutes.

**First call, 04:15:45.** I ran `env -u TMAX_SOCKET HOME=<private> TMPDIR=<private> tmax -e …`: I had
removed the variable for the script (which did not need that: it sets the socket itself) and reused
the prefix for a direct call. It went to the default socket and started a daemon there
(`/tmp/tmax-501/server`, pid 40335). Nobody held that socket before (no file at that path at 04:10),
and no editor of the user was running (my process list at 04:16:02 held only my processes and the
daemon of the tab of #497). I read the daemon's start time and environment, stopped it by its pid at
04:16:18, and it removed its socket and lock itself. It lived 34 seconds. The empty folder
`/tmp/tmax-501/` I left alone.

**Second call, 04:16:34.** I wrote `E="TMAX_SOCKET=… TMPDIR=… HOME=…"` and ran `env $E tmax -e …`.
In zsh an unquoted variable is not split: `env` got ONE assignment, so tmax ran with a garbage value
of `TMAX_SOCKET`, the REAL HOME and the REAL TMPDIR. It started a daemon with the real HOME (pid
41657). That daemon loaded the init file and the saved workspace of the user, and at 04:16:40 it
wrote the workspace back:

| File under `~/.config/tmax/` | Before | After my daemon |
|---|---|---|
| `workspaces/default.json` | 124,990 bytes, dated 02:23:11 | 108,553 bytes, dated 04:16:40 |
| the buffer of `docs/poteto-skills.md` in it | 47,195 characters | 29,933 (the text of the disk) |
| the `*daemon*` buffer in it | 71,497 characters | 71,340 |
| `messages.log` | — | lines appended at 04:16 |

The other six buffers (the journal of the user among them) kept their sizes. The two files on disk
were not written (their dates are Dec 15). The version before the write was whole in
`default.json~`; what my daemon wrote I copied into my private folder, then `cp -p default.json~
default.json`, and `cmp` says the two are identical: **the file is again byte for byte the version of
02:23:11** (the buffer has its 47,195 characters). The lines appended to `messages.log` I left. My
copy of the damaged version went with my private folder when I removed it. The daemon I stopped with
`SIGKILL` at 04:18:48 (a graceful stop may have saved again), by its pid, after checking its command,
its socket and its start time.

What is not undone or not known: the directory date of `workspaces/` (04:16:40); the log lines; and
by inference only, the mechanism inside tmax (a daemon that loads a saved workspace saves it back at
once with the text of the disk — I did not read that code).

Consequences I drew: both are in `docs/learnings.md` (items 11 to 15) and in the rule table; the
skill says how to call it and how not to. See questions 3 and 4.

## A. The four commits of the lead, brought and checked — COMMITTED as `2c34aa6e`

**Brought** with `git cherry-pick b35f2b38 40e23c1b bdc53104 b3a7a14b`, in that order. No conflict:
the rule table sits at the end of `CLAUDE.md`.

| The lead's commit | On this branch |
|---|---|
| `b35f2b38` | `be9e3ed7` |
| `40e23c1b` | `05ffa232` |
| `bdc53104` | `2928abdf` |
| `b3a7a14b` | `960563b1` |

**The lead's runs repeated here, before any change of mine:** the test file 18 pass, 0 fail; the
hook proof 14 PASS. The hook is switched ON in this clone (`git rev-parse --git-path hooks` answers
`scripts/git-hooks`); I did not run `install.ts` here, because it writes the shared `.git/config`.

### What I found, each one measured

1. **The hook read the file on the disk, not what is staged.** Throwaway repository, hook on:
   a marker staged and the disk copy repaired afterwards → the commit PASSED and held the marker;
   a marker staged and the file removed → PASSED; staged clean with a marker on the disk alone →
   REFUSED.
2. **A file the check could not read was skipped in silence** (exit 0).
3. **`git rebase --continue` runs no `pre-commit` hook** (a witness hook wrote a line at each run):
   a marker left in a resolved conflict is committed, exit 0. `git merge --continue` and
   `git cherry-pick --continue` do run it. The range form (CI) catches that commit: exit 1.
4. **The hook without `bun` on the PATH**: git says only `env: bun: No such file or directory`.
5. **"The tip commit alone" read nothing on a merge commit** (`diff-tree` names no file of a merge by
   itself; on CI a pull request is checked out as a merge commit).
6. **The installer proved the check itself, not through git**, and git ignores a hook file that is not
   executable without a word (`git hook run` says it).
7. **A path with a newline in its name** would shift the answers of `git cat-file --batch`.
8. **The message for a raw NUL byte** named one fix where there are two.
9. **One stale word** in the usage line of `scripts/run-tmax-private.ts`.
10. **Nothing typechecks `scripts/`**: `bun run typecheck` reads src, test, tmax-use and bench.

### What I changed

- `scripts/git-hooks/check-content.ts`: the content is read FROM GIT in one `git cat-file --batch`
  (the index for `--staged`, the commit `--to` for a range; the disk for names); a file, the file of
  exceptions or a path with a newline that cannot be read is an error of the check (exit 2); an
  absolute path is read as given; a merge checked alone is read against its first parent; both fixes
  named for a NUL byte.
- `scripts/git-hooks/pre-commit`: a small `sh` file that finds bun where its installer puts it and,
  when bun is nowhere, refuses with the fix named.
- `scripts/git-hooks/install.ts`: proves through `git hook run pre-commit` (git 2.36 or later).
- `scripts/run-tmax-private.ts`: the word.
- `test/unit/check-content.test.ts`: 18 rows → 39 rows, through real `git commit`s in private
  repositories, with the global git config not read.
- `docs/learnings.md`: ten facts and a rule.

### The proofs, as run here

- **Red on the lead's code** (the lead's three hook files in place, `git diff 960563b1 -- scripts/git-hooks`
  empty; my test file unchanged): **26 pass, 11 fail** — the rows of findings 1, 2, 4, 5, 6, 7. My
  files put back and compared byte for byte with the copies.
- **Green**: `39 pass, 0 fail` on Bun 1.4.5 and on Bun 1.3.9.
- **No false positive on this repository**: 300 commits of range (235 files) exit 0; all 2,257
  tracked files exit 0; a witness in the same run shape names a bad file (exit 1).
- **The lead's proof script on the corrected check**: 14 PASS.
- **`bun run typecheck`**: exit 0 (four `tsc` runs, 0 errors). It needs `node_modules`: I ran
  `bun install --frozen-lockfile` in this worktree (5 packages, lockfile untouched). The three hook
  scripts under a temporary tsconfig: 0 errors.
- **The commit `2c34aa6e` went through the hook**: git's own trace (`GIT_TRACE=1`) shows
  `run_command: … scripts/git-hooks/pre-commit`.

## B. Step 3: the safe-to-type check — TESTED

The skill is `~/.claude/skills/tmax-safe-to-type/` (`SKILL.md` and `scripts/safe_to_type.ts`), with
the personal skills of the user, as `/tmax-open-file` is. It is not in the repository.

- **Typechecked strict** with a temporary tsconfig (`@types/bun` of this worktree in `typeRoots`):
  the draft had 3 errors (an arrow `const` typed `never` does not narrow after its call); now 0.
- **Changed in the script**: the three type errors; a call may take 15 seconds and a silence is NOT
  SAFE; a socket name of 104 bytes or more is NOT SAFE (lsof reads 103); `tmax --ping` beside `lsof`
  (it is the one call of tmax that starts nothing: measured exit 1, no socket file, no daemon); the
  processes on the socket are compared before and after the two reads (a daemon a read may have
  started can never be answered SAFE).

**On a private editor** (one folder of mine, its name printed first, private socket of 25 bytes,
TMPDIR and HOME on every call, `lsof` and `ps` read after each step, daemon stopped, folder removed):

| Case of the order | Answer of the script |
|---|---|
| A socket nobody holds | NOT SAFE "nobody listens on …"; `lsof` named nobody, no daemon carried the socket |
| A clean buffer | SAFE |
| `buffer-insert` | NOT SAFE "holds changes that are not saved" |
| `kill-buffer` on the modified buffer | NOT SAFE: "the status line of the frame shows --M-X--" and the change |
| Outside herdr, no `--socket` | NOT SAFE: "this is not inside herdr (HERDR_WORKSPACE_ID is not set)" |

Twenty-two runs of these five cases: 21 right; **one answered from `*scratch*`** where the test had
opened `note.md`. Its raw output was not kept and its cause is NOT KNOWN. The test now proves its own
setup first (the last 14 runs: held).

**Through herdr, on a tmax of my own in a tab of my own** (`work-rfc057-editor`, `w2:t39`, created
without the focus, its own socket, TMPDIR and HOME typed in its command, closed afterwards):

| Case | Answer |
|---|---|
| The clean buffer in the TUI | `SAFE (work-rfc057-editor): … on …/note.md …` |
| A change typed in the TUI (the key `x`) | NOT SAFE "holds changes that are not saved" |
| The command line open in the TUI (`:`) | NOT SAFE "the status line of the frame shows --COMMAND--" |
| After Escape | NOT SAFE for the change only (right) |

Limits: the herdr runs were made BEFORE `--ping` and the comparison of the holders were added; and
three paths are written but not exercised by a case (the long socket name, the call of 15 seconds,
a holder that changes). `SKILL.md` says so.

**The rule table** (`CLAUDE.md` of this branch): the row about keys to the user's editor names
`/tmax-safe-to-type`, what it reads, and what is not covered (the user at the keyboard in the second
after the read); the row about tmax without its environment says "typed in front of the call", names
the two of tonight and what #502 would not catch. The main checkout has the same seven rows as this
branch had before; I did not write there. **The two changed rows are below, for the lead to put in
the main checkout's copy** (it holds edits of the user that are not committed):

```
| Never call `tmax` without a private socket and private `TMPDIR`/`HOME`, each one typed in front of the call: never held in a shell variable (zsh does not split an unquoted one) and never removed for a script; a bare `tmax -e` reaches or spawns a daemon | measured 3+ times, 2026-11-29 to 12-15; twice more on 2026-12-16 (a daemon started on the default socket; a daemon with the real HOME that rewrote the saved workspace of the user — restored from its `~` copy) | `scripts/run-tmax-private.ts` is the supported way for one run. Issue #502 will make tmax refuse a bare call that reaches the default socket of a live editor; it would catch neither of the two of 2026-12-16. A check that refuses a call without its three variables typed is proposed to the user, not built | wrapper (the bare path still exists) |
| Never send keys or text to the user's editor without reading its pane in the same second | twice (2026-12-11, 2026-12-15) | `/tmax-safe-to-type` before any hand-driven send (tested 2026-12-16; it only reads: a listener on the socket and `tmax --ping`; `--NORMAL--` on the status line; no change that is not saved); `/tmax-open-file` for file opens. NOT covered: the user at the keyboard in the second after the read | a check run by hand before the send (not enforced) |
```

## C. Decisions of mine, inside the order

- **`scratch-rfc057/hook-proof.ts` is not kept as a script.** The order offered "keep it untracked or
  give it a home under `scripts/git-hooks/`". Its 14 checks are rows of the test file now (the
  installer and its read-back; the refusal with three lines and no commit; the exception, the expired
  one, the NUL byte, the binary file; the range under an exception and without; the clean tip under
  the zero SHA), so CI runs them at every push. It also used `git reset` and `git checkout --` inside
  a proof, which the rule table forbids by its letter. The folder `scratch-rfc057/` is left in the
  worktree, untracked, with that script and my three probes (`probe-staged.ts`, `probe-continue.ts`
  for the findings of A, `probe-safe.ts` for the five private cases of B).
- **No second hook for `git rebase --continue`** (question 1).
- **No check of Claude Code built for the two calls of tonight.** The rule table says a repeated
  unenforced row must be enforced in the same change; the user's rule of 2026-12-15 says a change of
  the repository is proposed in an RFC first. I follow the second (question 3).
- `RFC057-ORDER.md` is left untracked: the order to a tab, not a file of the repository.

## What is NOT verified

- **The CI job `content-check` cannot be run here.** The YAML was read twice (the second time with
  invisible characters shown): indentation even, no tab, no CR; the job is under `jobs`; the
  expression `github.event.pull_request.base.sha || github.event.before` is the common one for "the
  base of a pull request, else the commit before a push", and an empty answer takes the path "the tip
  alone" of the check. What GitHub really gives and fetches with `fetch-depth: 0` was not observed.
  CI on `main` is red for other reasons (the runner has no git identity): this job would be on its own.
- A push of a NEW branch checks the tip commit alone.
- `install.ts` needs git 2.36 or later; no older git was at hand.
- The herdr path of the skill with the final script (see the limits of B). The skill was never run
  against the tab `demo-editor` or the default socket.
- The 39 rows take 9 to 22 s on this machine under a load of 15 to 30 (about a second is the first
  run of a new executable file on macOS; one copy is shared to pay it once).

## Questions for the user (through the lead)

1. **A marker committed by `git rebase --continue` is not caught on the machine** (the hook does not
   run there); CI catches it at the push. A local catch needs a second hook, one git runs on every
   update of a branch and that can abort it. Is that wanted, or is CI enough?
2. **What becomes of the local main of the main checkout**, which carries the four commits of the
   lead on an old base (785 behind): the order says this is the user's decision, asked by the lead.
   This branch has the same four on `origin/main`, plus the corrections.
3. **A check that refuses a call of tmax without its three variables typed in front of it** (a hook
   of Claude Code on the tool of the shell, whose error names the fix): it would have refused both
   calls of tonight. It is a change of the repository, so it is proposed here and not built. Want it
   as a step 5 of this RFC?
4. **Issue #502 as specified would catch neither call of tonight** (one found nobody on the default
   socket; the other named another socket). And tmax itself has something to answer for: a daemon
   that loads a saved workspace wrote it back at once with the text of the disk (by inference from
   the times and the sizes). Should #502 be widened, and should an issue be filed on the workspace
   save? I filed nothing.
5. **The user should look at their saved workspace**: `~/.config/tmax/workspaces/default.json` is
   the version of 02:23:11 again, and `default.json~` is the same bytes; `~/.config/tmax/messages.log`
   has lines of 04:16 from a daemon of mine. I append nothing and remove nothing there without a word.
