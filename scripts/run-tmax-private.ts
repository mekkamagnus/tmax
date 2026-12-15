#!/usr/bin/env bun
/**
 * Run tmax against a PRIVATE socket with a private TMPDIR and HOME, so the user's
 * live editor (/tmp/tmax-501/server) is never touched — the mistake class behind the
 * rules "every tmax call carries its socket in the same command line" and "never poll
 * a user's socket with `tmax -e` (it spawns a daemon)".
 *
 * Usage: bun scripts/run-tmax-private.ts <tmax args...>
 *   TMAX_PRIV_KEEP=1  keep the private folders and print them (for debugging a run)
 *
 * What it does: creates one temp dir per run; TMAX_SOCKET=<dir>/s, TMPDIR=<dir>,
 * HOME=<dir> (with ~/.gitconfig copied in, so git still works); spawns `tmax` with
 * those env vars; after tmax exits, removes the dir by its exact literal path in the
 * code (no variables in a shell line, no wildcards). One run, one dir, no reuse.
 */
import { copyFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "tmax-priv-"));
const home = join(dir, "home");
const { mkdirSync } = await import("node:fs");
mkdirSync(home, { recursive: true });
const gitconfig = join(homedir(), ".gitconfig");
if (existsSync(gitconfig)) { try { copyFileSync(gitconfig, join(home, ".gitconfig")); } catch { /* a missing gitconfig is fine */ } }

const env: Record<string, string> = { ...process.env as Record<string, string> };
env.TMAX_SOCKET = join(dir, "s");
env.TMPDIR = dir;
env.HOME = home;

const proc = Bun.spawn(["tmax", ...process.argv.slice(2)], { env, stdin: "inherit", stdout: "inherit", stderr: "inherit" });
const code = await proc.exited;

// Stop the daemon this run may have started on the private socket, so nothing is left
// holding a socket in a folder that is about to be removed. Harmless when none runs.
Bun.spawnSync(["tmax", "--stop"], { env, stdout: "ignore", stderr: "ignore" });

if (process.env.TMAX_PRIV_KEEP === "1") {
  console.log(`TMAX_PRIV_KEEP=1: kept ${dir} (socket ${env.TMAX_SOCKET}); remove it by its exact name when done.`);
} else {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(code ?? 1);
