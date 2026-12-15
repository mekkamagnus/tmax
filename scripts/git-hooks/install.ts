#!/usr/bin/env bun
/**
 * install.ts — switch the commit check on in this clone, and prove it is on.
 *
 * Usage: bun scripts/git-hooks/install.ts
 *
 * Git does not version hook settings, so every new clone runs this once. It sets
 * `core.hooksPath` to `scripts/git-hooks`. The setting is written in the shared
 * `.git/config`, so every worktree of the clone has it at once (measured
 * 2026-12-16); the hook file itself is read from the tree that is checked out, so
 * a branch that predates the hook simply has none.
 *
 * Exit 0 when the check is on and runs; exit 2 when git refused or the check does not run.
 */
import { spawnSync } from "node:child_process";

/** Success (Right) or failure (Left). */
type Either<L, R> = { readonly _tag: "Left"; readonly left: L } | { readonly _tag: "Right"; readonly right: R };

/** Run git and take its standard output; any failure is a Left with git's own message. */
const git = (args: readonly string[]): Either<string, string> => {
  const run = spawnSync("git", args, { encoding: "utf8" });
  if (run.status !== 0) return { _tag: "Left", left: (run.stderr ?? run.stdout ?? "").trim() };
  return { _tag: "Right", right: (run.stdout ?? "").trim() };
};

/** Where git looks for its hooks in this clone, as git itself resolves it. */
const HOOKS_PATH = "scripts/git-hooks";

/** Set the path, read it back as git resolves it, and run the check once on nothing. */
const main = async (): Promise<number> => {
  const set = git(["config", "core.hooksPath", HOOKS_PATH]);
  if (set._tag === "Left") { console.error(`The check was NOT switched on: git config refused: ${set.left}`); return 2; }
  const resolved = git(["config", "--get", "core.hooksPath"]);
  const on = resolved._tag === "Right" && resolved.right === HOOKS_PATH;
  if (!on) { console.error("The check was NOT switched on: git does not read the setting back."); return 2; }
  const { main: check } = await import("./check-content.ts");
  const runs = await check([]);
  if (runs !== 0) { console.error("The setting is on, but the check does not run: read the lines above."); return 2; }
  console.log(`The commit check is ON in this clone (hooks path: ${HOOKS_PATH}, shared by every worktree of this clone).`);
  return 0;
};

process.exit(await main());
