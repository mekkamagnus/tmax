#!/usr/bin/env bun
/**
 * @file run-unit-tests.ts
 * @description Wrapper for `bun test test/unit/` that force-exits after the
 *              summary line prints.
 *
 * Problem: some unit tests start a TmaxServer whose process-level signal
 * handlers / unreffed timers keep the bun event loop alive after every test has
 * passed. Under the cumulative load of the full suite this prevents the process
 * from exiting, so `bun run test:unit` hangs even though all tests passed
 * (BUG-16). bun has no `--forceExit` flag in this version.
 *
 * Fix: run `bun test` as a child, stream its stdout/stderr through, and watch
 * for the summary line (`Ran N tests across M files`). Once it appears, we know
 * every test ran — force-kill the child (preserving its exit code) and exit.
 * If a test genuinely hangs (no output within the inactivity timeout), the
 * wrapper reports failure instead of masking it.
 *
 * Usage: bun scripts/run-unit-tests.ts [extra bun-test args]
 *
 * #241: bun-test flags pass through verbatim (anything starting with "-"),
 * including `--shard=i/n` (run a balanced subset — for splitting across CI
 * jobs) and `--timings=<file> [--update-timings]` (per-file durations that
 * balance shards and make --parallel start the slowest files first). CI's
 * test-bun job carries `.unit-test-timings.json` across runs via
 * actions/cache so every run's workers are ordered by the previous run's
 * measurements.
 */
import { spawn } from "child_process";

// Per-test timeout: the suite is ~1900 tests and under full-suite CPU load some
// tests (server startup, socket RPC, debounced auto-save) take far longer than
// their isolated runtime. 60s gives headroom without masking genuine hangs.
const PER_TEST_TIMEOUT_MS = 60_000;
// BUG-16: inactivity timer — if the child produces NO output for this long, a
// test is blocked mid-suite (not an exit-stall, which happens after the summary).
// Server tests under load can have 30-60s gaps between output lines during slow
// socket setup; 120s catches a genuine block without false-positives.
const INACTIVITY_TIMEOUT_MS = 120_000;

// Allow the caller to pass a specific test path; default to the full unit dir
// EXCLUDING adw-* tests (they spawn real LLM subprocesses and belong in
// test:integration, not test:unit — they block the suite under concurrent
// pipeline load; see BUG-16 scope-closure docs).
import { readdirSync, readFileSync, mkdtempSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { removeOwnedDir, RETENTION_FILE, RUN_DIR_VARIABLE } from "./run-unit-tests-retention.ts";
import { canonicalSocketPath, namesCanonicalSocket } from "../src/core/socket-path.ts";
import { describeSocketFileChange, readSocketFileState, type SocketFileState } from "../test/fixtures/default-socket-guard.ts";
import { classAdwFiles, type AdwClasses } from "./adw-test-classes.ts";

/** The paths a list of the adw tests names: one by line; an empty line and a line that begins with `#` are not paths. */
function listOf(path: string): string[] {
  return readFileSync(path, "utf8").split("\n").map((l) => l.trim()).filter((l) => l !== "" && !l.startsWith("#"));
}

// Keep cross-file contention low enough that test-local 20s/60s deadlines
// remain meaningful on loaded developer machines. Five files still amortize
// startup while avoiding the starvation seen when all ~200 files shared one
// Bun process (BUG-16).
const FILES_PER_BATCH = 5;
// CHORE-082 / #122: optional cap on bun's cross-file concurrency. The BUG-72
// stall is the cumulative per-editor ensureCoreBindingsLoaded cost stacking
// under concurrency; a lower cap reduces (does not eliminate) the stacking.
// Set TMAX_UNIT_MAX_CONCURRENCY=N (e.g. 4) to opt in; unset = bun's default.
const MAX_CONCURRENCY = process.env.TMAX_UNIT_MAX_CONCURRENCY;

// ── RFC-039 §2.4 (#358): private run directory per bun-test child ──────────
// Every batch child gets TMPDIR=<run directory>, so every temp file the suite
// creates lands in ONE place that the wrapper owns. The directory is removed
// on every exit path (child exit of any kind — normal, SIGKILL-after-summary,
// inactivity kill — plus wrapper exit and catchable signals). A SIGKILLed
// wrapper leaves its directory behind; the stale sweep at the next start
// removes those (entries are addressed by the exact prefix below, and only
// when the pid embedded in the name is dead — a live run's directory is never
// touched).
//
// The prefix is deliberately SHORT: the run directory deepens every temp path
// the children create, and macOS truncates unix-socket paths past ~100 chars
// (kernel sun_path) — bind silently creates a different path and lsof can no
// longer resolve the socket's holder (measured: lsof OK at 100 chars, broken
// at 101+; it broke test/unit/stop-sequence-deps.test.ts in the first #358
// full run). `tmax-ur-<pid>-XXXXXX` keeps a tmpdir()-based socket such as
// i276d-*/a.sock at ≤91 chars even on the longest macOS TMPDIR.
const RUN_DIR_PREFIX = "tmax-ur-";

// #506, round 4 (F-75): a run directory that carries a claim is never removed. A test file that
// keeps something alive under it (a daemon that did not exit) claims retention BEFORE it acquires
// it, and releases the claim when everything is settled: the protocol is in
// `run-unit-tests-retention.ts`. Every recursive disposal of a directory this wrapper owns goes
// through `removeOwnedDir`.

/** Say that a run directory was KEPT, and why. */
function sayRetained(runDir: string, what: string): void {
  process.stdout.write(
    `run-unit-tests: ${what} is KEPT: ${runDir} carries ${RETENTION_FILE} — a test left something under it that may still be running (the file names it). ` +
    `Remove the folder by hand once that is gone.\n`,
  );
}

/** Remove run directories left by earlier KILLED wrapper runs (RFC-039 §2.4). */
function sweepStaleRunDirs(): void {
  let entries: string[];
  try {
    entries = readdirSync(tmpdir());
  } catch {
    return; // best-effort only
  }
  for (const entry of entries) {
    if (!entry.startsWith(RUN_DIR_PREFIX)) continue;
    const pid = Number(entry.slice(RUN_DIR_PREFIX.length).split("-", 1)[0]);
    if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) {
      try {
        process.kill(pid, 0); // throws ESRCH when the pid is gone
        continue; // a live wrapper run owns it — never touch
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "EPERM") continue; // alive, not ours
        // ESRCH: dead owner — stale, remove below
      }
    }
    const gone = removeOwnedDir(join(tmpdir(), entry));
    if (gone === "kept") sayRetained(join(tmpdir(), entry), "a stale run directory");
    else if (gone !== "removed") process.stdout.write(`run-unit-tests: a stale run directory could not be removed: ${gone.failed}\n`);
  }
}

/** The current batch's run directory, if one is live (for signal cleanup). */
let currentRunDir: string | undefined;

// ── #380: the default socket is the user's live editor ──────────────────────
// `/tmp/tmax-<uid>/server` belongs to the editor the user is running. A test
// run must never remove it, never bind it and never talk to it: every child
// of this wrapper therefore carries a TMAX_SOCKET that is not the default
// one (the caller's private path, or one made here when the caller set none),
// and the wrapper reads the default socket's identity before and after the
// run. A change fails the run, whatever the tests said.
const DEFAULT_SOCKET = canonicalSocketPath();
const defaultSocketBefore: SocketFileState = readSocketFileState(DEFAULT_SOCKET);

/** Fail (exit 1) when the run points its children at the default socket —
 *  under any spelling of its path. */
const refuseDefaultSocket = (): void => {
  if (process.env.TMAX_SOCKET && namesCanonicalSocket(process.env.TMAX_SOCKET)) {
    process.stderr.write(
      `run-unit-tests: TMAX_SOCKET names the default socket (${canonicalSocketPath()}) — the socket of the user's running editor. Give the run a private socket.\n`,
    );
    process.exit(1);
  }
};

/** The socket the children of a batch are given (#380; #506, round 5, F-92): the caller's when it
 *  names one, else the private one of the batch, INSIDE its run directory — the folder a claim covers.
 *  An EMPTY setting names no socket: it is as if none was set (#506, round 6, F-128). On main the
 *  empty value was falsy, and a private socket was made; the fix of round 5 handed it to every
 *  child with `??`, and each put the default socket of the account in its place
 *  (`defaultSocketPath`: `TMAX_SOCKET || canonicalSocketPath()`). */
const socketOfTheBatch = (runDir: string): string =>
  process.env.TMAX_SOCKET === undefined || process.env.TMAX_SOCKET === "" ? join(runDir, "s") : process.env.TMAX_SOCKET;

/** Exit with `code`, or 1 when the default socket changed during the run. */
const exitGuarded = (code: number): never => {
  const change = describeSocketFileChange(DEFAULT_SOCKET, defaultSocketBefore, readSocketFileState(DEFAULT_SOCKET));
  if (change) {
    process.stderr.write(
      `\nrun-unit-tests: FAILED — ${change} while this run was going: a test, a fixture or a child process touched the default socket (#380). ` +
      `The failing test file in this output names the culprit. (If you started or stopped your own tmax during the run, that is the cause instead.)\n`,
    );
  }
  process.exit(change ? 1 : code);
};

/** Create this run's private temp directory and remember it for cleanup. */
function makeRunDir(): string {
  currentRunDir = mkdtempSync(join(tmpdir(), `${RUN_DIR_PREFIX}${process.pid}-`));
  return currentRunDir;
}

/**
 * Report how many entries the child left in the run directory (RFC-039's
 * standing leak count), then remove the directory.
 */
function disposeRunDir(runDir: string, label: string): void {
  let left = -1;
  try {
    left = readdirSync(runDir).length;
  } catch {
    // already gone (child removed its own temp, or the fs dropped it)
  }
  // #506, round 4 (F-75): a claimed run directory is kept — never removed from under what a test
  // left alive there.
  const gone = removeOwnedDir(runDir);
  if (gone === "kept") {
    if (left >= 0) process.stdout.write(`run-unit-tests: ${label} left ${left} temp ${left === 1 ? "entry" : "entries"} in its run directory\n`);
    sayRetained(runDir, `the run directory of ${label}`);
  } else if (gone !== "removed") {
    process.stdout.write(`run-unit-tests: ${gone.failed}\n`);
  } else if (left >= 0) {
    process.stdout.write(`run-unit-tests: ${label} left ${left} temp ${left === 1 ? "entry" : "entries"} in its run directory (removed)\n`);
  }
  if (currentRunDir === runDir) currentRunDir = undefined;
}

// #356: refuse a Bun older than 1.4.0 — per-file module isolation
// (--isolate/--parallel) does not exist below 1.4, so suite hygiene and
// timings silently change (measured: a 6-file sample 146s on 1.3.9 vs 10s on
// 1.4.4; fixture-temp children leak in every mode). Matches the
// "packageManager" range in package.json.
{
  const [major = 0, minor = 0] = Bun.version.split(".").map(Number);
  if (major < 1 || (major === 1 && minor < 4)) {
    process.stderr.write(`run-unit-tests: Bun >= 1.4.0 is required (found ${Bun.version}); upgrade Bun or adjust PATH\n`);
    process.exit(1);
  }
}

sweepStaleRunDirs();

// Catchable wrapper terminations must not leave the live run directory.
const signalCodes = { SIGINT: 130, SIGTERM: 143 } as const;
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    if (currentRunDir) disposeRunDir(currentRunDir, `wrapper ${signal}`);
    process.exit(signalCodes[signal]);
  });
}
process.on("exit", () => {
  if (currentRunDir) disposeRunDir(currentRunDir, "wrapper exit");
});

function buildTestBatches(): string[][] {
  const explicitTarget = process.argv.slice(2).find((a) => !a.startsWith("-"));
  const flags = process.argv.slice(2).filter((a) => a.startsWith("-") && a !== "--adw" && a !== "--adw-typescript" && a !== "--tabled");
  if (explicitTarget) {
    return [["test", "--timeout", String(PER_TEST_TIMEOUT_MS), explicitTarget, ...flags]];
  }
  // Default: all test/unit/*.test.ts EXCEPT adw-* (LLM-subprocess integration tests)
  // and EXCEPT the tabled file(s) (RFC-045: the fikra ollama backend test —
  // tabled by the user 2026-11-28; run on purpose with `bun run test:tabled`).
  // --adw: ONLY the tests of the ENGINE, the files named in adws/engine/tests.txt
  // (RFC-056, the default switch; SPEC-885), through this BUG-16 force-exit harness.
  // --adw-typescript: ONLY the tests of the old runner named adw-*, the files of
  // adws/typescript-runner-tests.txt, with ADW_RUNNER=typescript in their environment (the way back).
  // A file adw-*.test.ts in neither list is refused: the two lists are the census.
  // --tabled: ONLY the tabled file(s), through the same harness (the ollama
  // suite runs long; the force-exit wrapper is exactly what it needs).
  const adwOnly = process.argv.includes("--adw");
  const adwOldOnly = process.argv.includes("--adw-typescript");
  const tabledOnly = process.argv.includes("--tabled");
  const TABLED = ["fikra-backend-ollama.test.ts"];
  const unitDir = join(import.meta.dir, "..", "test", "unit");
  const adwPaths = readdirSync(unitDir).filter((f) => f.startsWith("adw-") && f.endsWith(".test.ts")).map((f) => join("test/unit", f));
  let classed: AdwClasses = { engine: [], old: [], unclassed: [] };
  if (adwOnly || adwOldOnly) {
    const engineList = listOf(join(import.meta.dir, "..", "adws", "engine", "tests.txt"));
    const oldList = listOf(join(import.meta.dir, "..", "adws", "typescript-runner-tests.txt"));
    classed = classAdwFiles(adwPaths, engineList, oldList);
    if (classed.unclassed.length > 0) {
      process.stderr.write(
        `run-unit-tests: a file test/unit/adw-*.test.ts is in neither adws/engine/tests.txt nor adws/typescript-runner-tests.txt:\n${classed.unclassed.map((p) => `  ${p}`).join("\n")}\nClass it in one of the two lists, then run again. Nothing was run.\n`,
      );
      process.exit(2);
    }
    const gone = [...engineList, ...oldList].filter((p) => !adwPaths.includes(p));
    if (gone.length > 0) process.stderr.write(`run-unit-tests: named in a list of adw tests and not there any more:\n${gone.map((p) => `  ${p}`).join("\n")}\n`);
    // The tests of the old runner start its entry scripts: the switch lets them pass.
    if (adwOldOnly) process.env.ADW_RUNNER = "typescript";
  }
  const allFiles = readdirSync(unitDir)
    .filter((f) => f.endsWith(".test.ts"))
    .filter((f) => {
      const path = join("test/unit", f);
      if (adwOnly) return classed.engine.includes(path);
      if (adwOldOnly) return classed.old.includes(path);
      if (tabledOnly) return TABLED.includes(f);
      return !f.startsWith("adw-") && !TABLED.includes(f);
    })
    .map((f) => join("test/unit", f));
  // --dots emits one character per completed test, giving a steady output
  // stream. The default reporter is bursty (file-level results); under the
  // ~800s full suite a slow file cluster can create a >120s stdout gap even
  // while tests are passing, which would falsely trip the mid-suite-hang
  // inactivity timer below. With --dots + the per-test timeout, the longest
  // plausible output gap is ~PER_TEST_TIMEOUT_MS, comfortably under 120s, so
  // the inactivity timer still catches a genuine hang.
  const batches: string[][] = [];
  const concurrencyFlag = MAX_CONCURRENCY ? [`--max-concurrency=${MAX_CONCURRENCY}`] : [];
  // #239: --parallel runs test files concurrently in worker processes (implies
  // --isolate, Bun 1.4) — one invocation with ALL files so bun can balance
  // workers itself; the 5-file serial batches would just serialize the pool.
  // Per-worker daemon-socket namespacing (testSocketPath/testWorkerToken in
  // test/fixtures/server-test-helpers.ts) is what makes concurrent files safe.
  // TMAX_UNIT_NO_PARALLEL=1 opts out to the #237 serial-isolate mode for A/B.
  if (process.env.TMAX_UNIT_NO_PARALLEL !== "1") {
    batches.push([
      "test", "--dots", "--timeout", String(PER_TEST_TIMEOUT_MS),
      "--parallel",
      ...concurrencyFlag,
      ...allFiles,
      ...flags,
    ]);
    return batches;
  }
  // #237: --isolate gives every test file a fresh global + module registry and
  // cleans leaked handles/timers between files (Bun 1.4). It directly targets
  // our order-dependence history (BUG-16-class "passes solo, fails in suite")
  // and is the prerequisite for --parallel (#239). TMAX_UNIT_NO_ISOLATE=1 opts
  // out for A/B comparisons.
  const isolateFlag = process.env.TMAX_UNIT_NO_ISOLATE === "1" ? [] : ["--isolate"];
  for (let i = 0; i < allFiles.length; i += FILES_PER_BATCH) {
    batches.push([
      "test", "--dots", "--timeout", String(PER_TEST_TIMEOUT_MS),
      ...isolateFlag,
      ...concurrencyFlag,
      ...allFiles.slice(i, i + FILES_PER_BATCH),
      ...flags,
    ]);
  }
  return batches;
}

function runBatch(args: string[], index: number, total: number): Promise<number> {
  return new Promise((resolve) => {
    process.stdout.write(`\nrun-unit-tests: batch ${index + 1}/${total}\n`);
    // RFC-039 §2.4 (#358): the child's temp files land in this run directory.
    const runDir = makeRunDir();
    const child = spawn("bun", args, {
      stdio: ["ignore", "pipe", "pipe"],
      // #506, round 4 (F-75): the run directory is NAMED to the child, so a test that keeps
      // something alive under it can claim retention of it.
      // #380, #506 round 5 (F-92): a run without TMAX_SOCKET gets its private socket INSIDE the
      // run directory of its batch. The runner puts its run folders beside the socket of the batch
      // while that name stays under 100 bytes (`socketRoot`): then a daemon of the runner lives
      // under THIS directory — the one a claim covers. Under a longer temp folder the runner falls
      // back to `/tmp`, outside it (#506, round 7: said, and pinned by the row of the wrapper; the
      // harness keeps what a survivor owns wherever it stands, so nothing is removed from under a
      // daemon — but the claim does not cover that folder).
      env: { ...process.env, TMPDIR: runDir, [RUN_DIR_VARIABLE]: runDir, TMAX_SOCKET: socketOfTheBatch(runDir) },
    });
    let combined = "";
    let sawSummary = false;
    let forcedAfterSummary = false;
    let lastActivityMs = Date.now();
    let graceTimeout: ReturnType<typeof setTimeout> | undefined;

    const onOutput = (chunk: Buffer, stream: NodeJS.WriteStream): void => {
      const text = chunk.toString();
      combined += text;
      stream.write(text);
      lastActivityMs = Date.now();
      if (!sawSummary && /\bRan \d+ tests? across \d+ files?\b/.test(combined)) {
        sawSummary = true;
        graceTimeout = setTimeout(() => {
          if (child.exitCode === null) {
            forcedAfterSummary = true;
            process.stderr.write("\nrun-unit-tests: batch reported; force-exiting stuck event loop (BUG-16).\n");
            child.kill("SIGKILL");
          }
        }, 2000);
      }
    };

    child.stdout.on("data", (chunk: Buffer) => onOutput(chunk, process.stdout));
    child.stderr.on("data", (chunk: Buffer) => onOutput(chunk, process.stderr));

    const inactivityTimer = setInterval(() => {
      if (!sawSummary && Date.now() - lastActivityMs > INACTIVITY_TIMEOUT_MS) {
        // CHORE-082: diagnose the stall — name the last --dots output (often the
        // hung test), list the batch's files, + dump active handles/requests
        // (per BUG-16) so BUG-72 / #122 is a named culprit, not a black box.
        const lastLines = combined.split(/\r?\n/).filter(Boolean).slice(-3).join(" | ");
        const batchFiles = args.filter((a) => !a.startsWith("-") && a !== "test").join(" ");
        const handles = (process as any)._getActiveHandles?.()?.map((h: any) => h?.constructor?.name ?? typeof h) ?? [];
        const requests = (process as any)._getActiveRequests?.()?.map((r: any) => r?.constructor?.name ?? typeof r) ?? [];
        process.stderr.write(
          `\nrun-unit-tests: batch ${index + 1} produced no output for ${Math.round(INACTIVITY_TIMEOUT_MS / 1000)}s — failing.\n` +
          `  files: ${batchFiles}\n` +
          `  last output: ${lastLines || "(none)"}\n` +
          `  active handles: ${JSON.stringify(handles)}\n` +
          `  active requests: ${JSON.stringify(requests)}\n`,
        );
        child.kill("SIGKILL");
      }
    }, 500);

    child.on("error", (error) => {
      process.stderr.write(`run-unit-tests: failed to spawn batch: ${error.message}\n`);
    });
    child.on("exit", (code) => {
      clearInterval(inactivityTimer);
      if (graceTimeout) clearTimeout(graceTimeout);
      // Every child exit path lands here — normal exit, the SIGKILL-after-
      // summary force-exit, and the inactivity kill (RFC-039 §2.4).
      disposeRunDir(runDir, `batch ${index + 1}/${total}`);
      if (forcedAfterSummary) {
        resolve(/\b[1-9]\d* fail\b/.test(combined) ? 1 : 0);
      } else {
        resolve(code ?? 1);
      }
    });
  });
}

// CHORE-082: --continue / TMAX_UNIT_CONTINUE=1 — run ALL batches + report every
// failure instead of stopping at the first (so the sweep sees the whole cluster).
const CONTINUE = process.env.TMAX_UNIT_CONTINUE === "1" || process.argv.includes("--continue");

// #380: a run without TMAX_SOCKET gets a private socket in the run directory of each batch
// (`runBatch`), so no child of this wrapper can reach the default socket, whichever file it runs.
refuseDefaultSocket();

const batches = buildTestBatches();
const failedBatches: number[] = [];
for (let i = 0; i < batches.length; i++) {
  const code = await runBatch(batches[i]!, i, batches.length);
  if (code !== 0) {
    if (!CONTINUE) exitGuarded(code);
    failedBatches.push(i + 1);
    process.stderr.write(`run-unit-tests: batch ${i + 1}/${batches.length} FAILED (code ${code}); continuing (--continue).\n`);
  }
}
if (failedBatches.length === 0) {
  process.stdout.write(`\nrun-unit-tests: ${batches.length} batches passed\n`);
  exitGuarded(0);
}
process.stderr.write(`\nrun-unit-tests: ${failedBatches.length}/${batches.length} batches failed: ${failedBatches.join(", ")}\n`);
exitGuarded(1);
