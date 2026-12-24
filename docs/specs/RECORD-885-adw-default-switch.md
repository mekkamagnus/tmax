# RECORD-885 — the record of the run of the default switch (RFC-056, step 10)

The history of `SPEC-885-adw-default-switch.md`. The piece goes by the way of work of the
engine's own pieces (no grading round, no coach): so there is no table of findings and no round
here. What stands in their place is below: what was measured before the first line of code, a
line by part that was seen red on the tree before, and the evidence of the end. Rule:
`rules/specs.md`.

## Findings

None: the piece has no grading round. A defect found while it is built is written under "The
building", with the row that was red for it.

## Measured before round 1

Each line: what was measured, by what command, what was observed. The output of the commands is
`GRADE/s10/spec/census-before.txt` (not committed), taken at 01:37 on 2026-12-25 on
`origin/main` `817aa0d6`, before the first line of code.

| # | What was measured | By what command | What was observed |
|---|---|---|---|
| M-1 | The head the branch starts from | `git fetch origin; git rev-parse origin/main` | `817aa0d6` (the handoff of 00:56 names `29449c88`: main moved by the landings of #884). The branch `rfc-056-default-switch` is cut from it at about 01:18. |
| M-2 | The callers of the old runner outside `adws/`, the tests and `docs/` | `git grep -l -E 'adw-launch\|adw-plan-reviewspec\|adw-plan-review-build' -- . ':!adws' ':!test' ':!docs' ':!agents'` | 6 files: `package.json`, `.zcode/skills/adw-implement/SKILL.md`, `.zcode/skills/adw-plan/SKILL.md`, `CLAUDE.md`, `AGENTS.md`, `CONTEXT.md`. |
| M-3 | `bin/`, the Makefiles, `.github` | `git grep -n -E 'adw' -- bin Makefile makefile GNUmakefile .github` | Two comments of `.github/workflows/ci.yml` on the tests it leaves out. None names the launcher. |
| M-4 | The entry scripts of the old runner | `git ls-files adws \| grep -E '^adws/adw-[a-z-]+\.ts$'` | 11: `adw-build`, `adw-launch`, `adw-patch-review`, `adw-plan-review-build-patch`, `adw-plan-reviewspec-build`, `adw-plan-reviewspec`, `adw-plan`, `adw-spec-review`, `adw-status`, `adw-test`, `adw-watchdog`. |
| M-5 | The files of the old runner under `adws/` | `git ls-files adws \| grep -v '^adws/engine/'` | 33: 28 `.ts` (11 scripts, 16 modules under `adws-modules/`, `claude-529-retry.ts`), `README.md`, 4 playbooks. |
| M-6 | The files `test/unit/adw-*.test.ts` | `ls test/unit/adw-*.test.ts \| wc -l` | 37. |
| M-7 | Which of them are the engine's | `GRADE/s9/tools/engine-test-files.txt` (the list of step 9, not committed), each name looked up | 19 are of the engine. Of the other 18, 17 are of the old runner and 1 is `adw-view.test.ts` (the view inside tmax, RFC-056 checkpoint 10: it imports the fixture of the editor and nothing under `adws/`): it is classed with the engine. So: 20 and 17. The handoff of 00:56 says "eighteen of the old runner": it counted the view with them. |
| M-8 | A search by name is not the list | `git grep -l -E 'adws/engine\|adw-gate' -- test` | 21 files: the nineteen, `adw-patch-review-gates-phase.test.ts` (a test of the old runner) and `buffer-index-691.test.ts` (a row of #691 that names the README and `build.sh` of the engine as files); and NOT `adw-view.test.ts`. So the two lists are tracked files, not a search. |
| M-9 | The tests of the old runner that are not named `adw-*` | `git grep -l -E 'from "(\.\./)+adws/(adw-\|adws-modules/\|claude-529)' -- test \| grep -v '^test/unit/adw-'` | 10 test files (`builder`, `claude-529-retry`, `github`, `heartbeat`, `live-filter`, `remote`, `spec-frontmatter`, `tmux-launcher`, `workspace`, `worktree`), a helper (`test/helpers/adw-test-fixture.ts`) and a fixture (`test/fixtures/adw-launch-smoke.ts`). The ten are in `bun run test:unit` today, with the default suite. |
| M-10 | What `test:adw` is today | `grep -n 'test:adw\|"adw"' package.json`; `scripts/run-unit-tests.ts:237-246` | `bun scripts/run-unit-tests.ts --adw`: every file `adw-*` (the 37). The scripts `adw` and `adw:resume` name `adws/adw-launch.ts`. |
| M-11 | The tests of the old runner that start an old entry script as a child | `git grep -n -E '(spawn\|exec)\(.*adws/adw-' -- test` | One: `test/unit/adw-process-supervisor.test.ts:206` (`adw-build.ts --help`, expects 0). The others import the modules in their own process. |
| M-12 | The flags the old scripts read that are their own | `git grep -h -o -E '"--[a-z-]+"' -- adws ':!adws/engine' \| sort \| uniq -c` | Of the pipeline itself: `--id` (22), `--model` (18), `--feature`, `--chore`, `--bug` (4 each), `--from-stage` (3), `--setup-only`, `--resume`, `--remote`, `--goal` (2 each), `--full-gate` (2), `--max-retries`, `--watchdog`, `--no-watchdog`, `--script`, `--session`, `--window`, `--foreground`, `--dry-run`, `--description` (1 each). The rest of what the search gives are flags of git and of the CLIs the scripts call. |
| M-13 | The toolchain | `bun --version` (twice), `purs --version`, `spago --version`, `tmux -V` | Bun 1.4.5 (`/Users/mekael/.bun/bin/bun`) and 1.3.9 (`/usr/local/bin/bun`); purs 0.15.16; spago 1.0.4; tmux 3.5a. |
| M-14 | The baselines of main | `ls …/tmax-lead-captures/baselines` | 34 files `<sha>.json`. None for `817aa0d6`, `29449c88` or `fed3de1a`. The shape: `sha`, `at`, `ran`, `pass`, `fail`, `failures: [{ name, file }]`. |
| M-15 | What the old launcher does with tmux | `adws/adws-modules/tmux-launcher.ts` | `tmux -V`; `tmux has-session -t <s>`, else `tmux new-session -d -s <s>`; `tmux new-window -t <s>: -n <window> '<command>'`, where the command is `cd '<root>' && exec 'bun' '<script>' …`, each word quoted for the shell. Session `tmax`, window `adw-<HHMMSS>`. |
| M-16 | What the engine needs and a caller does not give | `adws/engine/src/ADW/Flow.purs` (`flowOf`, `scopeOf`), `Flow/CLI.purs` (`valueFlags`) | `--input` always; graded: `--criterion` (one or more) and `--check-final`; each check of the recipe: its command. The reader of flags keeps a word it does not know and refuses it ("unknown argument"). A resume takes the same flags as a start. |
| M-17 | What a check gets from the engine since step 9 | `adws/engine/README.md`, "The private pair of a request" | A private `TMPDIR`, `TMAX_SOCKET` and `HOME` in the temp folder of the ACCOUNT (short: `a-` and six hexadecimal characters); the rest of the environment of the starter is kept. So the check of the pilot needs no folder of its own any more. |
| M-18 | A slip of the tab, before 01:37 | — | Two scratch files were made straight in `/tmp` (`adw-all.94204`, `adw-engine.94204`: the output of two `ls` piped to `sort`), against the rule of the order. Each was removed at once by its exact literal name, in a command of its own. The rule was already written; nothing is added to the learnings for it. |

## The building

Written as the piece is built: one line by part, the row that was red on the tree before and
green after.

## Evidence (written once, at the end)

- **Full unit suite:** —
- **Sweep:** —
- **Typechecks:** —
- **PureScript tests:** —
- **The files of the engine under both Buns:** —
- **Landing:** —
