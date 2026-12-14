// adw-task-controls.test.ts — the controls of exploration and the usage tracking of a
// task (RFC-056 §4.1 and §5), run through the real dispatch path:
//   bun adws/engine/bundle/adw-gate.js task <ask|status|…> --id <id> --agents-dir <dir> … -- <command…>
//
// Every scenario uses a harmless local script (adws/engine/fixtures/gate/*.sh) in a task of
// its own, under a private folder. No agent, no editor, no network. A script notes its launch
// in the file ADW_GATE_COUNTER names: the count of its lines is the count of launches.
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const GATE = join(ROOT, "adws", "engine", "fixtures", "gate");
const OK = join(GATE, "ok.sh");
const SLOW2 = join(GATE, "slow2-ok.sh"); // notes its launch at once, waits 2 s
const USAGE = join(GATE, "report-usage.sh"); // reports 150 tokens, 10 of them cached

type Run = { code: number | null; out: string; err: string; all: string; ms: number };

const privateFolders: string[] = [];

afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
});

function sandbox(): { agents: string; counter: string } {
  const folder = mkdtempSync(join(tmpdir(), "adw-task-test."));
  privateFolders.push(folder);
  const agents = join(folder, "agents");
  mkdirSync(agents);
  return { agents, counter: join(folder, "launches.txt") };
}

function task(agents: string, id: string, args: string[], command: string[] = [], extraEnv: Record<string, string> = {}): Run {
  const started = performance.now();
  const result = Bun.spawnSync(["bun", BUNDLE, "task", ...args, "--id", id, "--agents-dir", agents, ...(command.length ? ["--", ...command] : [])], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ADW_GATE_COUNTER: join(dirname(agents), "launches.txt"), ...extraEnv },
  });
  const out = result.stdout.toString();
  const err = result.stderr.toString();
  return { code: result.exitCode, out, err, all: out + err, ms: Math.round(performance.now() - started) };
}

function dirname(path: string): string {
  return path.slice(0, path.lastIndexOf("/"));
}

function openTask(agents: string, id: string, calls: number, timeMs: number, tokens?: number): Run {
  return task(agents, id, ["open", "--calls", String(calls), "--time-ms", String(timeMs), ...(tokens === undefined ? [] : ["--tokens", String(tokens)])]);
}

const ledger = (agents: string, id: string) => readdirSync(join(agents, id, "p2-task", "ledger")).sort();
const kinds = (agents: string, id: string) =>
  ledger(agents, id).map((name) => (JSON.parse(readFileSync(join(agents, id, "p2-task", "ledger", name), "utf8")) as { kind: string }).kind);

function status(agents: string, id: string): Record<string, any> {
  return JSON.parse(task(agents, id, ["status", "--json"]).out);
}

function launches(counter: string): number {
  return existsSync(counter) ? readFileSync(counter, "utf8").split("\n").filter((l) => l !== "").length : 0;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(ready: () => boolean, limitMs: number, what: string): Promise<void> {
  const until = performance.now() + limitMs;
  while (!ready()) {
    if (performance.now() > until) throw new Error(`waited ${limitMs} ms for ${what}`);
    await sleep(20);
  }
}

/** A `task ask` that stays running, so that a test can kill it or its child. */
function askAsync(agents: string, counter: string, id: string, args: string[], command: string[]) {
  return Bun.spawn(["bun", BUNDLE, "task", "ask", ...args, "--id", id, "--agents-dir", agents, "--", ...command], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ADW_GATE_COUNTER: counter },
  });
}

const SEARCH = ["--kind", "search", "--question", "where is the lease taken", "--target", "adws/engine/src/ADW/Gate/Run.purs", "--estimate-ms", "5000"];

describe("adw task: the controls of exploration on the real dispatch path", () => {
  test("denial with zero launches: a broad read as a first action, a delegation without its justification, a duplicate assignment", () => {
    const { agents, counter } = sandbox();
    openTask(agents, "deny", 6, 60000);
    const broad = task(agents, "deny", ["ask", "--request", "r1", "--kind", "read", "--question", "q", "--target", "src", "--why-broad", "because", "--estimate-ms", "1000"], ["sh", OK]);
    expect(broad.code).toBe(4);
    expect(broad.all).toContain("broad-read-follows-a-search");
    expect(broad.all).toContain("launches by this invocation: 0");

    const delegate = task(agents, "deny", ["ask", "--request", "d1", "--kind", "delegate", "--question", "who calls acquire", "--estimate-ms", "1000"], ["sh", OK]);
    expect(delegate.code).toBe(4);
    expect(delegate.all).toContain("delegation-needs-a-justification");

    const first = task(
      agents, "deny",
      ["ask", "--request", "d2", "--kind", "delegate", "--question", "who calls  acquire", "--reason", "the callers are in 40 files", "--scope", "adws/", "--expect", "a list of callers", "--stop", "after the list or 5 minutes", "--estimate-ms", "5000"],
      ["sh", OK],
    );
    expect(first.code).toBe(0);
    const again = task(
      agents, "deny",
      ["ask", "--request", "d3", "--kind", "delegate", "--question", "who calls acquire", "--reason", "again", "--scope", "adws/", "--expect", "the same", "--stop", "5 minutes", "--estimate-ms", "5000"],
      ["sh", OK],
    );
    expect(again.code).toBe(4);
    expect(again.all).toContain("duplicate-assignment");
    expect(launches(counter)).toBe(1);
    expect(kinds(agents, "deny").filter((k) => k === "denied")).toHaveLength(3);
    // Whether the parent used the result is said after, and is `unknown` until it is.
    const s = status(agents, "deny");
    expect(s.delegations).toEqual({ used: 0, unused: 0, unknown: 0, unsaid: 1 });
    expect(task(agents, "deny", ["outcome", "--request", "d2", "--used", "unknown"]).code).toBe(0);
    expect(status(agents, "deny").delegations).toEqual({ used: 0, unused: 0, unknown: 1, unsaid: 0 });
  });

  test("a broad read is allowed once it names a search of the task that ended, and not before that search ends", () => {
    const { agents, counter } = sandbox();
    openTask(agents, "read", 6, 60000);
    expect(task(agents, "read", ["ask", "--request", "s1", ...SEARCH], ["sh", OK]).code).toBe(0);
    const before = task(agents, "read", ["ask", "--request", "r9", "--kind", "read", "--question", "q", "--target", "src", "--why-broad", "because", "--after", "no-such-search", "--estimate-ms", "1000"], ["sh", OK]);
    expect(before.code).toBe(4);
    const read = task(agents, "read", ["ask", "--request", "r1", "--kind", "read", "--question", "who calls acquire", "--target", "adws/engine/src", "--why-broad", "the search found the file; the callers are spread over the folder", "--after", "s1", "--estimate-ms", "1000"], ["sh", OK]);
    expect(read.code).toBe(0);
    expect(launches(counter)).toBe(2);
    expect(status(agents, "read").widenedSearches).toBe(1);
  });

  test("tooling: an approval is bound to the gap it approves; another gap stays held", () => {
    const { agents, counter } = sandbox();
    openTask(agents, "tool", 6, 60000);
    const tool = (gap: string) => task(agents, "tool", ["ask", "--request", "x1", "--kind", "tool", "--checked", gap, "--new-tool", "--estimate-ms", "1000"], ["sh", OK]);
    const held = tool("bun build works for one entry; two entries need a wrapper");
    expect(held.code).toBe(6);
    expect(held.all).toContain("tooling-approval");
    expect(launches(counter)).toBe(0);
    // An approval of ANOTHER gap does not free this proposal.
    expect(task(agents, "tool", ["approve", "--request", "x1", "--gap", "a different gap", "--by", "coordinator"]).code).toBe(0);
    const otherGap = tool("bun build works for one entry; two entries need a wrapper");
    expect(otherGap.code).toBe(6);
    expect(otherGap.all).toContain("tooling-approval");
    expect(launches(counter)).toBe(0);
    expect(task(agents, "tool", ["approve", "--request", "x1", "--gap", "bun build works for one entry; two entries need a wrapper", "--by", "coordinator"]).code).toBe(0);
    const allowed = tool("bun build works for one entry; two entries need a wrapper");
    expect(allowed.code).toBe(0);
    expect(allowed.out).toContain("launches by this invocation: 1");
    expect(launches(counter)).toBe(1);
    // A tool that is not new needs only the check of what exists.
    const existing = task(agents, "tool", ["ask", "--request", "x2", "--kind", "tool", "--checked", "bun build --target=bun on the entry: works", "--estimate-ms", "1000"], ["sh", OK]);
    expect(existing.code).toBe(0);
    expect(task(agents, "tool", ["ask", "--request", "x3", "--kind", "tool", "--estimate-ms", "1000"], ["sh", OK]).code).toBe(4);
  });

  test("concurrency: eight workers ask at once for three calls; three launch, five are held", async () => {
    const { agents, counter } = sandbox();
    openTask(agents, "race", 3, 600000);
    const started = performance.now();
    const eight = await Promise.all(
      Array.from({ length: 8 }, async (_, i) => {
        const one = Bun.spawn(["bun", BUNDLE, "task", "ask", "--request", `c${i}`, ...SEARCH, "--estimate-ms", "5000", "--id", "race", "--agents-dir", agents, "--", "sh", OK], {
          stdout: "pipe",
          stderr: "pipe",
          env: { ...process.env, ADW_GATE_COUNTER: counter },
        });
        const code = await one.exited;
        return { code, err: await new Response(one.stdout).text() };
      }),
    );
    console.log(`    eight at once for three calls: ${Math.round(performance.now() - started)} ms`);
    expect(launches(counter)).toBe(3);
    expect(eight.filter((r) => r.code === 0)).toHaveLength(3);
    expect(eight.filter((r) => r.code === 6)).toHaveLength(5);
    for (const r of eight.filter((x) => x.code === 6)) expect(r.err).toMatch(/limit-calls|at-the-limit/);
    const k = kinds(agents, "race");
    expect(k.filter((x) => x === "reserved")).toHaveLength(3);
    expect(k.filter((x) => x === "settled")).toHaveLength(3);
    // The first worker held writes the hold; the task is held from then on, and the others say so without a second record.
    expect(k.filter((x) => x === "held").length).toBeGreaterThanOrEqual(1);
    // The numbers of the ledger have no gap and no double: every worker took its own.
    expect(ledger(agents, "race").length).toBe(k.length);
  });

  test("a retry of a settled request launches nothing", () => {
    const { agents, counter } = sandbox();
    openTask(agents, "retry", 6, 60000);
    expect(task(agents, "retry", ["ask", "--request", "a1", ...SEARCH], ["sh", OK]).code).toBe(0);
    const again = task(agents, "retry", ["ask", "--request", "a1", ...SEARCH], ["sh", OK]);
    expect(again.code).toBe(0);
    expect(again.out).toContain("settled already");
    expect(again.out).toContain("launches by this invocation: 0");
    expect(launches(counter)).toBe(1);
  });

  test("recovery: the worker is killed after its launch; the same request settles from the receipt with no new launch", async () => {
    const { agents, counter } = sandbox();
    openTask(agents, "recover", 6, 600000);
    const worker = askAsync(agents, counter, "recover", ["--request", "w1", ...SEARCH, "--estimate-ms", "9000"], ["sh", SLOW2]);
    await waitFor(() => existsSync(join(agents, "recover", "p2-task", "receipts", "w1.pid")), 5000, "the child to start");
    process.kill(worker.pid, "SIGKILL");
    await worker.exited;
    const resumed = task(agents, "recover", ["ask", "--request", "w1", ...SEARCH, "--estimate-ms", "9000"]);
    console.log(`    recovery from the receipt: ${resumed.ms} ms`);
    expect(resumed.code).toBe(0);
    expect(resumed.out).toContain("reserved already");
    expect(resumed.out).toContain("launches by this invocation: 0");
    expect(launches(counter)).toBe(1);
    const k = kinds(agents, "recover");
    expect(k.filter((x) => x === "reserved")).toHaveLength(1);
    expect(k.filter((x) => x === "settled")).toHaveLength(1);
    expect(status(agents, "recover").used.calls).toBe(1);
  });

  test("recovery: a child killed without a receipt holds the task; a reconciliation charges the reservation and frees it", async () => {
    const { agents, counter } = sandbox();
    openTask(agents, "lost", 6, 600000);
    const worker = askAsync(agents, counter, "lost", ["--request", "w1", ...SEARCH, "--estimate-ms", "9000"], ["sh", SLOW2]);
    await waitFor(() => existsSync(join(agents, "lost", "p2-task", "receipts", "w1.pid")) && launches(counter) === 1, 5000, "the child to run its command");
    const child = Number(readFileSync(join(agents, "lost", "p2-task", "receipts", "w1.pid"), "utf8").trim());
    process.kill(child, "SIGKILL");
    expect(await worker.exited).toBe(6);
    // The task is held, and a reservation of 9000 ms stays charged: not freed as if unused.
    const heldStatus = status(agents, "lost");
    // (RFC-056, 2026-12-14: the hold says what was seen — the pid of the child that is gone — where it said `left no receipt`)
    expect(heldStatus.held.reason).toBe(`w1 is reserved and its child (pid ${child}) is gone and wrote no receipt: whether it ran is not known`);
    expect(heldStatus.used).toEqual({ calls: 1, timeMs: 9000, tokens: null });
    const blocked = task(agents, "lost", ["ask", "--request", "w2", ...SEARCH, "--estimate-ms", "1000"], ["sh", OK]);
    expect(blocked.code).toBe(6);
    expect(launches(counter)).toBe(1);
    expect(task(agents, "lost", ["reconcile", "--request", "w1"]).code).toBe(0);
    expect(status(agents, "lost").held).toBeNull();
    expect(status(agents, "lost").used.calls).toBe(1);
    const next = task(agents, "lost", ["ask", "--request", "w2", ...SEARCH, "--estimate-ms", "1000"], ["sh", OK]);
    expect(next.code).toBe(0);
    expect(launches(counter)).toBe(2);
  });

  test("the limit: a hold is a checkpoint; only a bounded extension resumes, and one past twice the allowance is refused", () => {
    const { agents, counter } = sandbox();
    openTask(agents, "limit", 1, 30000);
    expect(task(agents, "limit", ["ask", "--request", "a1", ...SEARCH], ["sh", OK]).code).toBe(0);
    const held = task(agents, "limit", ["ask", "--request", "a2", ...SEARCH, "--estimate-ms", "1000", "--findings", "the lease is taken in acquire", "--remaining", "who retires it", "--proposal", "one more call"], ["sh", OK]);
    expect(held.code).toBe(6);
    expect(held.all).toContain("limit-calls");
    expect(held.all).toContain("Findings: the lease is taken in acquire");
    expect(held.all).toContain("Remaining question: who retires it");
    expect(held.all).toContain("The smallest proposed extension: one more call");
    expect(launches(counter)).toBe(1);
    const still = task(agents, "limit", ["ask", "--request", "a2", ...SEARCH, "--estimate-ms", "1000"], ["sh", OK]);
    expect(still.code).toBe(6);
    expect(still.all).toContain("at-the-limit");
    // A reservation that is larger than what remains is a hold on time, not a launch.
    openTask(agents, "time", 5, 5000);
    const tooBig = task(agents, "time", ["ask", "--request", "t1", ...SEARCH, "--estimate-ms", "6000"], ["sh", OK]);
    expect(tooBig.code).toBe(6);
    expect(tooBig.all).toContain("limit-time");
    // An extension names who gave it and why.
    const noReason = task(agents, "limit", ["extend", "--by", "user", "--calls", "1"]);
    expect(noReason.code).toBe(2);
    const extended = task(agents, "limit", ["extend", "--by", "user", "--calls", "1", "--time-ms", "10000", "--reason", "one more call for the retirement"]);
    expect(extended.code).toBe(0);
    expect(status(agents, "limit").extensions).toBe(1);
    const after = task(agents, "limit", ["ask", "--request", "a2", ...SEARCH, "--estimate-ms", "1000"], ["sh", OK]);
    expect(after.code).toBe(0);
    expect(launches(counter)).toBe(2);
    // The bound: at most twice the allowance at the opening.
    const within = task(agents, "limit", ["extend", "--by", "user", "--calls", "0", "--time-ms", "20000", "--reason", "still inside twice"]);
    expect(within.code).toBe(0);
    const past = task(agents, "limit", ["extend", "--by", "user", "--calls", "1", "--time-ms", "0", "--reason", "a third call"]);
    expect(past.code).toBe(2);
    expect(status(agents, "limit").allowance).toEqual({ calls: 2, timeMs: 60000, tokens: null });
  });

  test("80 per cent: a warning is a record, written once for each allowance", () => {
    const { agents } = sandbox();
    openTask(agents, "warn", 5, 10000);
    for (const id of ["a1", "a2", "a3"]) {
      expect(task(agents, "warn", ["ask", "--request", id, ...SEARCH, "--estimate-ms", "2000"], ["sh", OK]).code).toBe(0);
    }
    expect(status(agents, "warn").warned).toEqual([]);
    const fourth = task(agents, "warn", ["ask", "--request", "a4", ...SEARCH, "--estimate-ms", "2000"], ["sh", OK]);
    expect(fourth.out).toContain("80 per cent");
    // Four of five calls cross 80 per cent of the calls. Time is settled at what the commands took.
    expect([...status(agents, "warn").warned].sort()).toEqual(["calls"]);
    const fifth = task(agents, "warn", ["ask", "--request", "a5", ...SEARCH, "--estimate-ms", "2000"], ["sh", OK]);
    expect(fifth.out).not.toContain("80 per cent");
    expect(kinds(agents, "warn").filter((k) => k === "warned")).toHaveLength(1);
  });

  test("shadow: the decision, with no record written and no launch", () => {
    const { agents, counter } = sandbox();
    openTask(agents, "look", 2, 10000);
    const before = ledger(agents, "look").join(",");
    const allowed = task(agents, "look", ["shadow", "--request", "s1", ...SEARCH, "--estimate-ms", "2000"], ["sh", OK]);
    expect(allowed.code).toBe(0);
    expect(allowed.out).toContain("would be ALLOWED: it would reserve 2000 ms");
    const nearlyAll = task(agents, "look", ["shadow", "--request", "s9", ...SEARCH, "--estimate-ms", "9000"], ["sh", OK]);
    expect(nearlyAll.out).toContain("it would warn: 80 per cent of the time allowance");
    const broad = task(agents, "look", ["shadow", "--request", "r1", "--kind", "read", "--question", "q", "--target", "src", "--why-broad", "because", "--estimate-ms", "2000"], ["sh", OK]);
    expect(broad.out).toContain("would be DENIED (broad-read-follows-a-search)");
    const tooBig = task(agents, "look", ["shadow", "--request", "t1", ...SEARCH, "--estimate-ms", "11000"], ["sh", OK]);
    expect(tooBig.out).toContain("would be HELD (limit-time)");
    expect(ledger(agents, "look").join(",")).toBe(before);
    expect(launches(counter)).toBe(0);
    expect(existsSync(join(agents, "look", "p2-task", "receipts"))).toBe(false);
  });

  test("usage: unknown stays unknown; reported tokens are counted once; a report over a reported usage is not counted again", () => {
    const { agents } = sandbox();
    openTask(agents, "usage", 8, 60000);
    expect(task(agents, "usage", ["ask", "--request", "u1", "--kind", "check", "--estimate-ms", "5000", "--role", "build"], ["sh", OK]).code).toBe(0);
    expect(task(agents, "usage", ["ask", "--request", "u2", "--kind", "check", "--estimate-ms", "5000", "--role", "build", "--provider", "local", "--model", "none"], ["sh", USAGE]).code).toBe(0);
    let s = status(agents, "usage");
    expect(s.usage).toEqual([
      { role: "build", provider: "unknown", model: "unknown", attempts: 1, calls: 1, timeMs: expect.any(Number), tokensCharged: 0, tokensReported: 0, tokensUnknown: 1, creditsKnown: null, creditsUnknown: 1 },
      { role: "build", provider: "local", model: "none", attempts: 1, calls: 1, timeMs: expect.any(Number), tokensCharged: 150, tokensReported: 150, tokensUnknown: 0, creditsKnown: null, creditsUnknown: 1 },
    ]);
    // A usage the receipt did not carry is counted once, by a report.
    expect(task(agents, "usage", ["report", "--request", "u1", "--input", "100", "--output", "40", "--credits-milli", "2500"]).code).toBe(0);
    s = status(agents, "usage");
    expect(s.usage[0]).toMatchObject({ tokensCharged: 140, tokensReported: 140, tokensUnknown: 0, creditsKnown: 2.5, creditsUnknown: 0 });
    expect(s.reportsNotCounted).toBe(0);
    // Over a usage that was counted already (the receipt's, or a first report): not counted again.
    expect(task(agents, "usage", ["report", "--request", "u2", "--input", "999", "--output", "999"]).code).toBe(0);
    expect(task(agents, "usage", ["report", "--request", "u1", "--input", "999", "--output", "999"]).code).toBe(0);
    s = status(agents, "usage");
    expect(s.usage[0].tokensCharged).toBe(140);
    expect(s.usage[1].tokensCharged).toBe(150);
    expect(s.reportsNotCounted).toBe(2);
    expect(s.coverage).toContain("mediated requests only");
  });

  test("a token allowance: usage the provider does not report keeps its reservation charged, and is shown as unknown", () => {
    const { agents } = sandbox();
    openTask(agents, "tokens", 10, 600000, 1000);
    // u1 reports nothing: its reserved 600 tokens stay charged (not freed as zero), shown as unknown.
    expect(task(agents, "tokens", ["ask", "--request", "u1", "--kind", "check", "--estimate-ms", "5000", "--estimate-tokens", "600"], ["sh", OK]).code).toBe(0);
    let s = status(agents, "tokens");
    expect(s.used.tokens).toBe(600);
    expect(s.usage[0]).toMatchObject({ tokensCharged: 600, tokensReported: 0, tokensUnknown: 1 });
    // 600 charged of 1000: a request for 500 does not fit.
    const held = task(agents, "tokens", ["ask", "--request", "u2", "--kind", "check", "--estimate-ms", "5000", "--estimate-tokens", "500"], ["sh", USAGE]);
    expect(held.code).toBe(6);
    expect(held.all).toContain("limit-tokens");
    // A report replaces the charge kept back: 200 reported.
    expect(task(agents, "tokens", ["report", "--request", "u1", "--input", "150", "--output", "50"]).code).toBe(0);
    s = status(agents, "tokens");
    expect(s.used.tokens).toBe(200);
    expect(s.usage[0]).toMatchObject({ tokensCharged: 200, tokensReported: 200, tokensUnknown: 0 });
    expect(task(agents, "tokens", ["ask", "--request", "u2", "--kind", "check", "--estimate-ms", "5000", "--estimate-tokens", "500"], ["sh", USAGE]).code).toBe(0);
    // u2 settled at the 150 tokens it reported, not at the 500 it reserved.
    expect(status(agents, "tokens").used.tokens).toBe(350);
    // Without an estimate of the tokens a request on a task with a token allowance is denied: not
    // let through without a charge, and not a hold on the whole task.
    const noEstimate = task(agents, "tokens", ["ask", "--request", "u3", "--kind", "check", "--estimate-ms", "5000"], ["sh", USAGE]);
    expect(noEstimate.code).toBe(4);
    expect(noEstimate.all).toContain("estimate-tokens-needed");
  });

  test("an extension with --tokens resumes a hold on the tokens; an extension never frees a hold for an unknown outcome or an approval", async () => {
    // The tokens.
    const a = sandbox();
    openTask(a.agents, "tok", 8, 600000, 1000);
    const check = (id: string, tokens: string) => task(a.agents, "tok", ["ask", "--request", id, "--kind", "check", "--estimate-ms", "5000", "--estimate-tokens", tokens], ["sh", USAGE]);
    expect(check("u1", "900").code).toBe(0); // it reported 150
    expect(check("u2", "900").code).toBe(6); // 150 + 900 does not fit in 1000
    expect(task(a.agents, "tok", ["extend", "--by", "user", "--tokens", "1000", "--reason", "the readers report more than estimated"]).code).toBe(0);
    expect(status(a.agents, "tok")).toMatchObject({ allowance: { calls: 8, timeMs: 600000, tokens: 2000 }, held: null });
    expect(check("u2", "900").code).toBe(0);
    expect(task(a.agents, "tok", ["extend", "--by", "user", "--tokens", "1", "--reason", "past twice"]).code).toBe(2);

    // A hold for an outcome nobody knows: an extension does not end it; a reconciliation does.
    const b = sandbox();
    openTask(b.agents, "lost", 8, 600000);
    const worker = askAsync(b.agents, b.counter, "lost", ["--request", "w1", ...SEARCH, "--estimate-ms", "9000"], ["sh", SLOW2]);
    await waitFor(() => existsSync(join(b.agents, "lost", "p2-task", "receipts", "w1.pid")) && launches(b.counter) === 1, 5000, "the child to run its command");
    process.kill(Number(readFileSync(join(b.agents, "lost", "p2-task", "receipts", "w1.pid"), "utf8").trim()), "SIGKILL");
    expect(await worker.exited).toBe(6);
    expect(task(b.agents, "lost", ["extend", "--by", "user", "--calls", "2", "--time-ms", "10000", "--reason", "more room"]).code).toBe(0);
    expect(status(b.agents, "lost").held.rule).toBe("unknown-outcome");
    expect(task(b.agents, "lost", ["ask", "--request", "w2", ...SEARCH, "--estimate-ms", "1000"], ["sh", OK]).code).toBe(6);
    expect(task(b.agents, "lost", ["reconcile", "--request", "w1"]).code).toBe(0);
    expect(status(b.agents, "lost").held).toBeNull();

    // A hold for an approval: an extension does not end it and takes no approval away; the approval of the gap does.
    const c = sandbox();
    openTask(c.agents, "tool", 8, 600000);
    const gap = "bun build --target=bun on the entry: works for one entry only";
    const tool = () => task(c.agents, "tool", ["ask", "--request", "x1", "--kind", "tool", "--checked", gap, "--new-tool", "--estimate-ms", "1000"], ["sh", OK]);
    expect(tool().code).toBe(6);
    expect(task(c.agents, "tool", ["approve", "--request", "x1", "--gap", "another gap", "--by", "coordinator"]).code).toBe(0);
    expect(task(c.agents, "tool", ["extend", "--by", "user", "--calls", "1", "--time-ms", "0", "--reason", "more room"]).code).toBe(0);
    expect(status(c.agents, "tool").held.rule).toBe("tooling-approval");
    expect(tool().code).toBe(6);
    expect(task(c.agents, "tool", ["approve", "--request", "x1", "--gap", gap, "--by", "coordinator"]).code).toBe(0);
    expect(status(c.agents, "tool").approved).toHaveLength(2);
    expect(tool().code).toBe(0);
  });

  test("a report without its tokens is refused and changes nothing; an amount that is missing, invalid, negative or too large is refused; an explicit 0 reports zero", () => {
    const { agents, counter } = sandbox();
    openTask(agents, "amt", 8, 600000, 1000);
    expect(task(agents, "amt", ["ask", "--request", "u1", "--kind", "check", "--estimate-ms", "5000", "--estimate-tokens", "180"], ["sh", OK]).code).toBe(0);
    // u1 reported nothing: its 180 tokens are charged, and are not reported.
    const none = task(agents, "amt", ["report", "--request", "u1"]);
    expect([none.code, none.all]).toEqual([2, expect.stringContaining("--input is missing")]);
    expect(status(agents, "amt").used.tokens).toBe(180);
    expect(status(agents, "amt").usage[0]).toMatchObject({ tokensCharged: 180, tokensReported: 0, tokensUnknown: 1 });
    const bad: string[][] = [
      ["--input", "abc", "--output", "10"],
      ["--input", "10"],
      ["--output", "10"],
      ["--input", "-5", "--output", "10"],
      ["--input", "1.5", "--output", "10"],
      ["--input", "1073741824", "--output", "0"],
      ["--input", "99999999999999999999", "--output", "0"],
      ["--input", "0", "--output", "0", "--credits-milli", "-1"],
      ["--input", "0", "--output", "0", "--cached", "x"],
    ];
    for (const args of bad) {
      const refused = task(agents, "amt", ["report", "--request", "u1", ...args]);
      expect([refused.code, args.join(" ")]).toEqual([2, args.join(" ")]);
      expect(refused.all).toMatch(/is missing|needs a whole number/);
    }
    expect(status(agents, "amt").used.tokens).toBe(180);
    // An explicit zero is a report of zero.
    expect(task(agents, "amt", ["report", "--request", "u1", "--input", "0", "--output", "0"]).code).toBe(0);
    expect(status(agents, "amt").usage[0]).toMatchObject({ tokensCharged: 0, tokensReported: 0, tokensUnknown: 0 });

    // The largest amount a command takes is accepted; one more is refused.
    expect(task(agents, "edge", ["open", "--calls", "2", "--time-ms", "1000", "--tokens", "1073741823"]).code).toBe(0);
    expect(task(agents, "edge2", ["open", "--calls", "2", "--time-ms", "1000", "--tokens", "1073741824"]).code).toBe(2);
    expect(task(agents, "edge2", ["status"]).code).toBe(2);

    // An allowance that is not a whole number never becomes a silent zero or "no allowance".
    for (const args of [["--calls", "x"], ["--time-ms", "-1"], ["--tokens", "abc"], ["--tokens", "-1"], ["--tokens", "1073741824"]]) {
      expect(task(agents, "bad", ["open", "--calls", "2", "--time-ms", "1000", ...args]).code).toBe(2);
    }
    expect(task(agents, "bad", ["status"]).code).toBe(2);
    openTask(agents, "ok", 4, 60000);
    for (const args of [["--tokens", "abc"], ["--tokens", "-1"], ["--calls", "1.5"], ["--time-ms", "1073741824"]]) {
      expect(task(agents, "ok", ["extend", "--by", "user", "--reason", "why", ...args]).code).toBe(2);
    }
    expect(status(agents, "ok").extensions).toBe(0);
    expect(task(agents, "ok", ["ask", "--request", "z", ...SEARCH, "--estimate-tokens", "abc"], ["sh", OK]).code).toBe(2);
    expect(launches(counter)).toBe(1);
  });

  test("--estimate-tokens 0 on a token-limited task is denied with zero launches; an estimate over what remains holds", () => {
    const { agents, counter } = sandbox();
    openTask(agents, "zero", 8, 600000, 1000);
    const zero = task(agents, "zero", ["ask", "--request", "z1", "--kind", "check", "--estimate-ms", "5000", "--estimate-tokens", "0"], ["sh", USAGE]);
    expect(zero.code).toBe(4);
    expect(zero.all).toContain("estimate-tokens-needed");
    expect(launches(counter)).toBe(0);
    expect(status(agents, "zero").held).toBeNull();
    const over = task(agents, "zero", ["ask", "--request", "z2", "--kind", "check", "--estimate-ms", "5000", "--estimate-tokens", "1001"], ["sh", USAGE]);
    expect(over.code).toBe(6);
    expect(over.all).toContain("limit-tokens");
    expect(launches(counter)).toBe(0);
  });

  test("a malformed receipt settles nothing: the reservation stays open and the task is held", async () => {
    const { agents, counter } = sandbox();
    openTask(agents, "bad", 8, 600000, 1000);
    const again = () => task(agents, "bad", ["ask", "--request", "w1", ...SEARCH, "--estimate-ms", "9000", "--estimate-tokens", "500"]);
    const worker = askAsync(agents, counter, "bad", ["--request", "w1", ...SEARCH, "--estimate-ms", "9000", "--estimate-tokens", "500"], ["sh", SLOW2]);
    await waitFor(() => existsSync(join(agents, "bad", "p2-task", "receipts", "w1.pid")) && launches(counter) === 1, 5000, "the child to run its command");
    process.kill(Number(readFileSync(join(agents, "bad", "p2-task", "receipts", "w1.pid"), "utf8").trim()), "SIGKILL");
    process.kill(worker.pid, "SIGKILL");
    await worker.exited;
    // A receipt that ends before it starts.
    writeFileSync(join(agents, "bad", "p2-task", "receipts", "w1.json"), JSON.stringify({ pid: 5, exitCode: 0, startedAt: 10, endedAt: 5, tokens: 0, cached: 0, credits: 0 }));
    const held = again();
    expect(held.code).toBe(6);
    expect(held.all).toContain("cannot be read");
    expect(held.out).toContain("launches by this invocation: 0");
    expect(status(agents, "bad")).toMatchObject({
      openReservations: [{ request: "w1", timeMs: 9000 }],
      used: { calls: 1, timeMs: 9000, tokens: 500 },
      held: { request: "w1", rule: "unknown-outcome" },
    });
    expect(launches(counter)).toBe(1);
    // It ends by a reconciliation, never by the malformed receipt.
    expect(task(agents, "bad", ["reconcile", "--request", "w1"]).code).toBe(0);
    expect(status(agents, "bad").openReservations).toEqual([]);
    expect(status(agents, "bad").held).toBeNull();
  });

  test("the examples of the README run as they are written", () => {
    const { agents } = sandbox();
    const readme = readFileSync(join(ROOT, "adws", "engine", "README.md"), "utf8");
    const start = readme.indexOf("## The task controls");
    const open = readme.indexOf("```sh", start) + 5;
    const block = readme.slice(open, readme.indexOf("```", open));
    // A line that ends with a backslash continues on the next line; a comment says when a command is held.
    const joined: { text: string; held: boolean }[] = [];
    for (const raw of block.split("\n")) {
      const line = raw.trimEnd();
      const previous = joined.at(-1);
      if (previous && previous.text.endsWith("\\")) previous.text = `${previous.text.slice(0, -1)} ${line.trim()}`;
      else joined.push({ text: line, held: false });
      if (line.includes("# held")) joined.at(-1)!.held = true;
    }
    const commands = joined.filter((l) => l.text.startsWith("bun $B task"));
    expect(commands.length).toBe(13);
    for (const command of commands) {
      // As a shell reads it: a word in double quotes is one argument.
      const words = (command.text.replace(/#.*$/, "").trim().replace("bun $B ", "").match(/"[^"]*"|\S+/g) ?? []).map((word) =>
        word.startsWith('"') ? word.slice(1, -1) : word,
      );
      words[words.indexOf("--agents-dir") + 1] = agents; // the folder of the workspaces is the sandbox's
      const result = Bun.spawnSync(["bun", BUNDLE, ...words], { stdout: "pipe", stderr: "pipe", env: { ...process.env, ADW_GATE_COUNTER: join(dirname(agents), "launches.txt") } });
      const said = result.stdout.toString() + result.stderr.toString();
      expect([words.slice(0, 4).join(" "), result.exitCode]).toEqual([words.slice(0, 4).join(" "), command.held ? 6 : 0]);
      if (!command.held) expect(said).not.toContain("refused");
    }
    const s = status(agents, "t1");
    expect(s.allowance).toEqual({ calls: 12, timeMs: 2700000, tokens: 300000 });
    expect(s.held).toBeNull();
    type Group = { role: string; provider: string; model: string; attempts: number; creditsKnown: number | null; creditsUnknown: number };
    const group = (role: string, provider: string) => s.usage.find((g: Group) => g.role === role && g.provider === provider);
    expect(s.usage).toHaveLength(3);
    expect(group("explore", "unknown")).toMatchObject({ attempts: 2, creditsKnown: 0.015, creditsUnknown: 1 });
    expect(group("explore", "local")).toMatchObject({ model: "none", attempts: 1, creditsKnown: null, creditsUnknown: 1 });
    expect(group("build", "unknown")).toMatchObject({ attempts: 1 });
  });

  test("a task that was not opened, or a ledger that cannot stand, is refused with nothing launched", () => {
    const { agents, counter } = sandbox();
    mkdirSync(join(agents, "nope"));
    writeFileSync(join(agents, "nope", "adw-state.json"), '{ "adw_id": "nope", "status": "running" }\n');
    expect(task(agents, "nope", ["ask", "--request", "a1", ...SEARCH], ["sh", OK]).code).toBe(2);
    expect(task(agents, "nope", ["open", "--calls", "-1", "--time-ms", "1000"]).code).toBe(2);
    expect(task(agents, "nope", ["open", "--calls", "2", "--time-ms", "1000"]).code).toBe(0);
    expect(task(agents, "nope", ["open", "--calls", "2", "--time-ms", "1000"]).code).toBe(2);
    // A record that is not at its number: the ledger is refused whole.
    writeFileSync(join(agents, "nope", "p2-task", "ledger", "00000005.json"), "{}\n");
    expect(task(agents, "nope", ["status"]).code).toBe(2);
    expect(task(agents, "nope", ["ask", "--request", "a1", ...SEARCH], ["sh", OK]).code).toBe(2);
    expect(launches(counter)).toBe(0);
  });
});
