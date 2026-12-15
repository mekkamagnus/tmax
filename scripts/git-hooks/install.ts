#!/usr/bin/env bun
/**
 * install.ts — switch the commit check on in this clone, and prove it is on.
 *
 * Usage: bun scripts/git-hooks/install.ts
 *
 * Git does not version hook settings, so every new clone runs this once. It sets
 * `core.hooksPath` to `scripts/git-hooks`. The setting is written in the shared
 * `.git/config`, so every worktree of a clone has it at once (measured
 * 2026-12-16); the hook file itself is read from the tree that is checked out, so
 * a branch that predates the hook simply has none.
 *
 * The proof goes THROUGH GIT: `git hook run pre-commit` runs the hook the way git
 * runs it at a commit, from the root of the working tree, and refuses a hook file
 * that is not executable (git ignores such a file at a commit and says nothing:
 * measured 2026-12-16). So what is proven is the thing that is switched on.
 *
 * Exit 0 when the check is on and runs (it may have refused what is staged: that
 * is the check working, and its lines say so); exit 2 when git refused, the hook
 * is not one git will run, or the check does not run.
 */
import { spawnSync } from "node:child_process";

/** Success (Right) or failure (Left). */
type Either<L, R> = { readonly _tag: "Left"; readonly left: L } | { readonly _tag: "Right"; readonly right: R };

/** Run a command and take its exit code and both its streams. */
const run = (command: string, args: readonly string[]): { code: number | null; out: string } => {
  const result = spawnSync(command, args, { encoding: "utf8" });
  return { code: result.status, out: ((result.stdout ?? "") + (result.stderr ?? "")).trim() };
};

/** Run git and take its standard output; any failure is a Left with git's own message. */
const git = (args: readonly string[]): Either<string, string> => {
  const result = run("git", args);
  return result.code !== 0 ? { _tag: "Left", left: result.out } : { _tag: "Right", right: result.out.trim() };
};

/** Where git looks for its hooks in this clone, as git itself resolves it. */
const HOOKS_PATH = "scripts/git-hooks";

/** Set the path, read it back, then run the hook through git once. */
const main = async (): Promise<number> => {
  const set = git(["config", "core.hooksPath", HOOKS_PATH]);
  if (set._tag === "Left") { console.error(`The check was NOT switched on: git config refused: ${set.left}`); return 2; }
  const resolved = git(["config", "--get", "core.hooksPath"]);
  const on = resolved._tag === "Right" && resolved.right === HOOKS_PATH;
  if (!on) { console.error("The check was NOT switched on: git does not read the setting back."); return 2; }
  console.log(`The commit check is set in this clone (hooks path: ${HOOKS_PATH}, shared by every worktree of the clone).`);
  console.log("Now the proof, through git (it runs the hook on what is staged now):\n");
  const proof = run("git", ["hook", "run", "pre-commit"]);
  if (proof.code === 0) { console.log("\nThe commit check is ON in this clone: git ran it, and it found nothing in what is staged."); return 0; }
  // Exit 1 with git's own refusal: no hook that git will run. The check itself, when it refuses,
  // says "CHECK FAILED" or "CHECK COULD NOT RUN" in the lines printed above.
  const notAHook = proof.code === 1 && !/CHECK (FAILED|COULD NOT RUN)/.test(proof.out);
  if (notAHook) {
    console.error(`\nThe setting is on, but git does not run the hook. Git said: ${proof.out}`);
    console.error("Fix: make the hook file executable (chmod +x scripts/git-hooks/pre-commit), or check out a branch that has it. (`git hook run` needs git 2.36 or later.)");
    return 2;
  }
  if (proof.code === 1 && proof.out.includes("CHECK FAILED")) { console.error("\nThe commit check is ON in this clone: git ran it, and it refused what is staged (its lines are above). Fix what they name, or commit from a clean index."); return 0; }
  console.error("\nThe setting is on, but the check does not run: read the lines above.");
  return 2;
};

process.exit(await main());
