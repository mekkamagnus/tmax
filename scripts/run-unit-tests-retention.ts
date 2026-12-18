/**
 * @file run-unit-tests-retention.ts
 * @description The retention of a run directory of the unit suite (#506, round 4, F-75).
 *
 * `scripts/run-unit-tests.ts` owns the run directory it gives its children as `TMPDIR`, and
 * removes it on every exit and in its sweep of stale folders. A test that keeps something ALIVE
 * under that directory — a daemon that did not exit, whose folders the harness keeps on purpose —
 * would have them removed from under it.
 *
 * The protocol, between a test file and the wrapper:
 *
 *  1. Before it acquires anything that can outlive it, the test file CLAIMS retention of the run
 *     directory (`claimRetention`): a file named `DAEMON-KEPT` is made in it. The claim is durable:
 *     it is there while the test runs, so a test process that is killed leaves it behind.
 *  2. When everything it acquired is settled — gone, and seen gone — the test file RELEASES the
 *     claim (`releaseRetention`), and the wrapper removes the directory as before.
 *  3. When something survived, the test file names it in the claim (`claimRetention` again: one
 *     line by survivor) and leaves the claim standing.
 *  4. The wrapper honours the claim on EVERY recursive disposal of a directory it owns
 *     (`removeOwnedDir`): a retained directory is kept, and said. It stays until a person removes
 *     it, once the daemon named in the claim is gone.
 *
 * The wrapper names the run directory to its children in `TMAX_UNIT_RUN_DIR`. A test run without
 * the wrapper (a plain `bun test`) has no such variable: nothing is claimed, since the temp
 * folder of the account is never the wrapper's to remove.
 */

import { appendFileSync, rmSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";

/** The file whose presence in a run directory says: something that may still be running is under it. */
export const RETENTION_FILE = "DAEMON-KEPT";

/** The variable by which the wrapper names the run directory of a child. */
export const RUN_DIR_VARIABLE = "TMAX_UNIT_RUN_DIR";

/** The run directory the wrapper gave THIS process, or `undefined` when there is no wrapper. */
export const runDirOfTheWrapper = (): string | undefined => {
  const named = process.env[RUN_DIR_VARIABLE];
  return named === undefined || named === "" ? undefined : named;
};

/** The path of the claim in a run directory. */
export const retentionFileOf = (runDir: string): string => join(runDir, RETENTION_FILE);

/** Does this directory carry a claim? Only a regular file counts. */
export function isRetained(dir: string): boolean {
  try {
    return statSync(retentionFileOf(dir)).isFile();
  } catch {
    return false;
  }
}

/** Claim retention, or name one more thing that is kept: one line is appended to the claim. The
 *  directory must be there already (the wrapper made it); nothing is made here. */
export function claimRetention(runDir: string, what: string): void {
  appendFileSync(retentionFileOf(runDir), `${new Date().toISOString()} ${what}\n`);
}

/** Release the claim: everything the test acquired is settled. A claim that is not there is not an error. */
export function releaseRetention(runDir: string): void {
  try {
    unlinkSync(retentionFileOf(runDir));
  } catch {
    // no claim: nothing to release
  }
}

/** Remove a directory the wrapper owns — UNLESS it carries a claim (#506, round 4, F-75). */
export function removeOwnedDir(dir: string): "removed" | "kept" {
  if (isRetained(dir)) return "kept";
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // best-effort only
  }
  return "removed";
}
