// adw-slow-start.test.ts — a child that takes more than two seconds to start is not a child lost (RFC-056, 2026-12-14).
//
//   bun adws/engine/bundle/adw-gate.js task open|ask|status …
//
// The controller that launched a request waits for the pid file of its child wrapper: the wrapper writes it before
// it runs its command. A child that wrote none in two seconds was held as `unknown-outcome` ("its child left no
// receipt"), although the wrapper was alive and starting: the two seconds were a latency taken for a fact — on a
// machine that carries many sessions, with a runtime slower to start. Now, while the wrapper lives, the controller
// waits (thirty seconds at the most); and a hold says what was seen.
//
// The hook of the test (ADW_TEST_HOOKS=1 and ADW_TEST_CHILD_DELAY_MS) makes the wrapper wait before it writes its pid.
import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const privateFolders: string[] = [];
afterAll(() => { for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true }); });

type Run = { code: number | null; out: string; all: string; ms: number };
function box(): { agents: string; launches: string } {
  const folder = mkdtempSync(join(tmpdir(), "adw-slow-start."));
  privateFolders.push(folder);
  return { agents: join(folder, "agents"), launches: join(folder, "launches.txt") };
}
/** One command of the task controls; the flags of the task go before the `--` that starts the command. */
function task(b: { agents: string; launches: string }, id: string, args: string[], env: Record<string, string> = {}): Run {
  const cut = args.indexOf("--");
  const words = cut < 0 ? [...args, "--id", id, "--agents-dir", b.agents] : [...args.slice(0, cut), "--id", id, "--agents-dir", b.agents, ...args.slice(cut)];
  const started = performance.now();
  const r = Bun.spawnSync(["bun", BUNDLE, "task", ...words], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ADW_GATE_COUNTER: b.launches, ...env } });
  const out = r.stdout.toString();
  return { code: r.exitCode, out, all: out + r.stderr.toString(), ms: Math.round(performance.now() - started) };
}
const USAGE = '[ -n "${ADW_TASK_USAGE:-}" ] && printf \'{"inputTokens":120,"outputTokens":30,"cachedTokens":10}\' > "$ADW_TASK_USAGE"';
const ask = (b: ReturnType<typeof box>, request: string, env: Record<string, string> = {}): Run =>
  task(b, "t1", ["ask", "--kind", "check", "--request", request, "--estimate-ms", "60000", "--estimate-tokens", "5000", "--", "sh", "-c", USAGE], env);

describe("RFC-056: a child that starts slowly is not a child lost", () => {
  test("the wrapper writes its pid 2.5 s after its launch: the request is settled with what the command reported, never held", () => {
    const b = box();
    expect(task(b, "t1", ["open", "--calls", "4", "--time-ms", "600000", "--tokens", "50000"]).code).toBe(0);
    const r = ask(b, "c1", { ADW_TEST_HOOKS: "1", ADW_TEST_CHILD_DELAY_MS: "2500" });
    expect([r.code, r.all, r.ms > 2000]).toEqual([0, expect.stringContaining("c1 ended with exit code 0 after "), true]); // it waited for the slow start
    expect(r.all).toContain("; it reported 150 tokens");
    expect(r.all).not.toContain("held");
    const status = JSON.parse(task(b, "t1", ["status", "--json"]).out);
    expect(status.openReservations).toEqual([]);
    expect(status.usage[0]).toMatchObject({ attempts: 1, tokensCharged: 150, tokensReported: 150 });
  }, 60_000);

  test("without the hook the wrapper writes its pid at once: the same request is settled in under two seconds", () => {
    const b = box();
    expect(task(b, "t1", ["open", "--calls", "4", "--time-ms", "600000", "--tokens", "50000"]).code).toBe(0);
    const r = ask(b, "c1", { ADW_TEST_HOOKS: "1" });
    expect([r.code, r.all, r.ms < 2000]).toEqual([0, expect.stringContaining("it reported 150 tokens"), true]);
  }, 60_000);
});
