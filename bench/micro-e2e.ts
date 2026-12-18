/**
 * @file micro-e2e.ts
 * @description Microbenchmark 3 — end-to-end daemon keystroke throughput.
 *
 * Spawns a fresh daemon (via `tmax-use/src/instance.ts`), opens a fixture,
 * sends N=200 keystrokes through the JSON-RPC socket, and measures wall time.
 * Each key exercises the full keystroke path: RPC serialize → buffer edit →
 * viewport re-tokenize → repaint. This is the most RFC-019-sensitive of the
 * three microbenchmarks: Tier 1 buffer fixes should move this number the most.
 *
 * Daemon lifecycle is owned by `TmaxInstance` — we never invoke
 * `bin/tmax --stop` because we use an isolated socket path.
 */

import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { TmaxInstance } from "../tmax-use/src/instance.ts";
import { finishRun } from "../tmax-use/test/runner.ts";
import { describeTmaxUseError, isDaemonStillThere, TmaxUseError } from "../tmax-use/src/errors.ts";
import { TaskEither, Either } from "../src/utils/task-either.ts";
import { fixturePath } from "./fixtures/generate.ts";
import { assertFloor, type BenchResult, type BenchSize } from "./output.ts";
import { requirePrivateSocket } from "./private-env.ts";

export const N = 200;

/**
 * Per-size regression floor in milliseconds. End-to-end throughput is
 * dominated by per-key socket round-trip latency (each keypress opens a
 * fresh socket; ~10–15ms per key on the dev machine). Floors are sized to
 * the baseline measured during this chore (small ~2400ms, medium ~5140ms,
 * large ~30800ms), rounded up ~30–40% for CI variance.
 */
const FLOORS_MS: Record<BenchSize, number> = {
  small: 3500,
  medium: 7000,
  large: 40000,
};

/** Build a representative keystroke sequence: mostly cursor moves, occasional insert+escape cycles. */
export function buildKeystrokes(n: number): readonly string[] {
  const out: string[] = new Array(n);
  const moves = ["j", "l", "h", "k"];
  let i = 0;
  while (i < n) {
    // Every 6th slot starts a 3-key insert cycle: i → char → Esc.
    if (i % 6 === 0 && i + 3 <= n) {
      out[i] = "i";
      out[i + 1] = "x";
      out[i + 2] = "\x1b";
      i += 3;
      continue;
    }
    out[i] = moves[i % moves.length]!;
    i += 1;
  }
  return out;
}

/** Estimated bytes-per-keystroke: serialized JSON-RPC request size for one `keypress`. */
function estimateBytesPerKeystroke(): number {
  const sample = JSON.stringify({
    jsonrpc: "2.0",
    id: 0,
    method: "keypress",
    params: { key: "j" },
  }) + "\n";
  return sample.length;
}

/**
 * Socket path of the daemon this benchmark spawns. RFC-044 §9: the daemon
 * must use a private socket, never the default `/tmp/tmax-<uid>/server` of
 * the developer's live editor. The private environment's `TMAX_SOCKET` is
 * used when it is set; otherwise a fresh private folder under the temp
 * folder is made (and returned, so that the teardown can remove it).
 */
function isolatedSocketPath(): { socketPath: string; ownDir: string | null } {
  if (process.env.TMAX_SOCKET) return { socketPath: requirePrivateSocket(), ownDir: null };
  const dir = mkdtempSync(join(tmpdir(), "tmax-bench-e2e-"));
  return { socketPath: join(dir, "server"), ownDir: dir };
}

async function unwrap<T>(task: TaskEither<unknown, T>, label: string): Promise<T> {
  const r = await task.run();
  if (Either.isLeft(r)) {
    throw new Error(`${label} failed: ${JSON.stringify(r.left)}`);
  }
  return r.right as T;
}

/** The benchmark on its launched daemon: open the fixture, send the keys, time them, check them. */
async function measureE2E(instance: TmaxInstance, size: BenchSize, fixture: string): Promise<BenchResult> {
  const client = instance.client;
  await unwrap(client.open(fixture), "client.open");
  const keys = buildKeystrokes(N);

  const start = Bun.nanoseconds();
  await unwrap(client.keys(keys), "client.keys");
  const end = Bun.nanoseconds();

  const wallNs = end - start;
  const wallMs = wallNs / 1e6;
  const opsPerSec = N / (wallNs / 1e9);
  const bytesPerOp = estimateBytesPerKeystroke();

  // Untimed check that the keys did what the row says: every "x" of the key sequence is in the buffer of the daemon.
  const typed = keys.filter((k) => k === "x").length;
  const before = (await Bun.file(fixture).text()).length;
  const answered = String(await unwrap(client.eval("(length (buffer-text))"), "client.eval"));
  if (Number(answered) !== before + typed) {
    throw new Error(`e2e: the buffer of the daemon has length ${answered}, expected ${before + typed} (the fixture and ${typed} typed characters)`);
  }
  // RFC-044 §6: the state of the debugger. The error report of RFC-043 phase 1 (no switch) must not have opened while the keys ran.
  const reportsOpened = Number(await unwrap(client.eval("(debugger-owner-count)"), "client.eval (debugger-owner-count)"));
  if (!Number.isInteger(reportsOpened)) throw new Error(`e2e: the daemon did not say how many error reports it opened (${reportsOpened})`);
  (globalThis as { __tmaxBenchE2eReports?: number }).__tmaxBenchE2eReports = reportsOpened;
  return assertFloor({ name: "e2e", size, opsPerSec, bytesPerOp, wallMs, floorMs: FLOORS_MS[size] });
}

/** What the benchmark says of a failure that KEEPS something of the daemon (#506, round 4, F-80):
 *  the SAME words for a launch, a close and a close that threw — the reason the harness typed,
 *  and every folder that is kept, named. */
function saidOfWhatIsKept(socketPath: string, ownDir: string | null, error: TmaxUseError): string {
  const kept = [`${socketPath}-env`, `${socketPath}-ws`, ...(ownDir === null ? [] : [ownDir])].join(", ");
  return `${error.message}; kept: ${kept}`;
}

/** The finalization of the benchmark (#506, round 4, F-62): the answers of the lifecycle are
 *  READ and none is dropped. It answers EVERY failure, in order — the ones it is handed (the
 *  launch, the body), the failure of the close, and a folder of the run that could not be removed
 *  (`finishRun`, whose answer used to be discarded here) — and the caller makes the benchmark
 *  FAIL on any of them: a successful result is never returned over a failed finalization. The
 *  folder of the run goes only when it is the benchmark's own and the daemon is gone. */
export async function finalizeE2E(socketPath: string, ownDir: string | null, earlier: readonly string[], closed: Either<TmaxUseError, void>): Promise<string[]> {
  const causes = [...earlier];
  if (Either.isLeft(closed)) {
    causes.push(isDaemonStillThere(closed.left)
      ? saidOfWhatIsKept(socketPath, ownDir, closed.left)
      : `the teardown of the daemon failed: ${describeTmaxUseError(closed.left)}`);
  }
  // #506, round 6 (the coach, MEMBER-8): the folder that goes is the one the benchmark OWNS
  // (`ownDir`). `finishRun` removes the folder OF THE SOCKET: when the two are not one folder it
  // is not called — the folder of the caller stays, and the mismatch is said.
  const leftover = ownDir === null ? undefined
    : dirname(socketPath) === ownDir ? await finishRun(socketPath, true, closed)
    : `the folder of the run was not removed: the benchmark owns ${ownDir}, and the socket names ${dirname(socketPath)}`;
  if (leftover !== undefined) causes.push(leftover);
  return causes;
}

/** The parts of a benchmark run that can fail, as the benchmark calls them. A row hands doubles;
 *  the benchmark hands the real ones. `instance` is whatever the launch answered with. */
export interface E2EBenchLifecycle<I> {
  readonly launch: () => Promise<Either<TmaxUseError, I>>;
  readonly measure: (instance: I) => Promise<BenchResult>;
  readonly close: (instance: I) => Promise<Either<TmaxUseError, void>>;
}

/** The benchmark as ONE sequence (#506, round 4, F-62): the launch, the measure, the close, the
 *  finalization — and the result only when NONE of them failed. The launch and the close are
 *  ALWAYS an Either (round 3, F-56; round 4, F-85): one that throws or rejects is a daemon whose
 *  state nobody established — the mark, which keeps the folder of the run. Every cause is kept, in
 *  order — the launch, the body, the close, the folder of the run — and the benchmark FAILS with
 *  all of them: a successful result is never returned over a failed finalization. */
export async function runE2EBenchThrough<I>(socketPath: string, ownDir: string | null, lifecycle: E2EBenchLifecycle<I>): Promise<BenchResult> {
  const settled = async (answer: () => Promise<Either<TmaxUseError, unknown>>, what: string): Promise<Either<TmaxUseError, unknown>> => {
    try {
      return await answer();
    } catch (error) {
      return Either.left<TmaxUseError, unknown>(TmaxUseError.daemonLeftBehind(socketPath, `${what} threw: ${error instanceof Error ? error.message : String(error)}`));
    }
  };
  const launched = await settled(lifecycle.launch, "the launch");
  const causes: string[] = [];
  if (Either.isLeft(launched)) {
    // #506, round 5 (F-112): a launch that failed is FINALIZED too — the folder of the run goes
    // when nothing is kept, and is said when it cannot go; it never stays unsaid.
    const stillThere = isDaemonStillThere(launched.left);
    causes.push(...(await finalizeE2E(socketPath, ownDir, stillThere ? [] : [`TmaxInstance.launch failed: ${describeTmaxUseError(launched.left)}`], stillThere ? (launched as Either<TmaxUseError, void>) : Either.right<void, TmaxUseError>(undefined))));
  }
  let result: BenchResult | undefined;
  if (Either.isRight(launched)) {
    const instance = launched.right as I;
    try {
      result = await lifecycle.measure(instance);
    } catch (error) {
      causes.push(`the benchmark failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    causes.push(...(await finalizeE2E(socketPath, ownDir, [], (await settled(() => lifecycle.close(instance), "the close")) as Either<TmaxUseError, void>)));
  }
  if (causes.length > 0) throw new Error(`bench e2e: ${causes.join("; ")}`);
  return result!;
}

export async function runE2EBench(size: BenchSize): Promise<BenchResult> {
  const fixture = await fixturePath(size);
  const { socketPath, ownDir } = isolatedSocketPath();
  // The instance owns the socket and its folders: nothing is unlinked here.
  return runE2EBenchThrough(socketPath, ownDir, {
    launch: () => TmaxInstance.launch({ socketPath }).run(),
    measure: (instance) => measureE2E(instance, size, fixture),
    close: (instance) => instance.close().run(),
  });
}
