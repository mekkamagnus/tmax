// adw-open-status.test.ts — the status of a flow while a job of a model is OPEN (RFC-056, 2026-12-14).
//
//   bun adws/engine/bundle/adw-gate.js flow status … [--json]
//
// An attempt that is not settled has a reservation and nothing else. Its line read `exit 0 … cost 0.0`
// for a build still running: as if the job had ended well, for nothing. Neither is known: the status says
// so in its text (`exit pending`, `cost pending`) and in its JSON (null, as an unknown count is null there,
// and `open` says why). After the end the exit code and the cost are the job's, where they always were.
// The providers are stand-ins; no model is called.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FAKE_CLAUDE = join(ROOT, "adws", "engine", "fixtures", "glm", "fake-claude");
const MON_1359 = 1797094740000; // a Monday, 13:59 in Shanghai: glm-auto takes glm-5.4
const GIT = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t", GIT_CONFIG_NOSYSTEM: "1" };
const privateFolders: string[] = [];

const namesUnder = (folder: string): string => (existsSync(folder) ? readdirSync(folder, { recursive: true }).map(String).sort().join("\n") : "");
const defaultAgentsBefore = namesUnder(join(ROOT, "agents"));
afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
  if (namesUnder(join(ROOT, "agents")) !== defaultAgentsBefore) throw new Error(`LEAK: something was written under ${join(ROOT, "agents")}`);
});

type Run = { code: number | null; out: string; err: string; all: string };
type Box = { folder: string; src: string; agents: string; ws: string; run: string; report: string };

function box(): Box {
  const folder = mkdtempSync(join(tmpdir(), "adw-open-status."));
  privateFolders.push(folder);
  const src = join(folder, "src");
  mkdirSync(src);
  const git = (args: string[]) => {
    const r = spawnSync("git", ["-C", src, ...args], { encoding: "utf8", env: { ...process.env, ...GIT } });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")} did not work: ${r.stderr}`);
  };
  git(["init", "-q", "-b", "main", "."]);
  writeFileSync(join(src, "count.c"), "int n = 0;\n");
  git(["add", "count.c"]);
  git(["commit", "-q", "-m", "first"]);
  const ws = "11111111";
  const run = "aaaaaaaa";
  return { folder, src, agents: join(folder, "agents"), ws, run, report: join(folder, "agents", ws, "runs", run, "stages", "research", "attempt-001", "private", "report.json") };
}
function cmd(args: string[], env: Record<string, string> = {}): Run {
  const r = Bun.spawnSync(["bun", BUNDLE, ...args], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...GIT, ...env } });
  return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString(), all: r.stdout.toString() + r.stderr.toString() };
}
const status = (b: Box, more: string[] = []): Run => cmd(["flow", "status", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, ...more]);

describe("RFC-056: the status of a flow while the job of its step is open", () => {
  test("an open attempt says `exit pending` and `cost pending`; its JSON has null for both and `open: true`; after the end they are the job's", async () => {
    const b = box();
    const flow = Bun.spawn({
      cmd: ["bun", BUNDLE, "flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "research", "--input", "the count is one short", "--calls", "3", "--time-ms", "7200000", "--tokens", "100000", "--now-ms", String(MON_1359), "--route", "glm-auto", "--glm", FAKE_CLAUDE],
      cwd: ROOT,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, ...GIT, ADW_TEST_HOOKS: "1", ADW_TEST_IDS: [b.ws, b.run].join(","), FAKE_CLAUDE_SCENARIO: "slow", FAKE_CLAUDE_REPORTS: "glm-5.4", FAKE_CLAUDE_SLOW_MS: "2500" },
    });
    // The report appears when the stage starts its provider: the job is open then.
    let tries = 0;
    while (!existsSync(b.report) && tries < 400 && flow.exitCode === null) { await Bun.sleep(25); tries++; }
    const seen = status(b);
    const asText = status(b, ["--json"]);
    const liveErr = await new Response(flow.stderr).text();
    await new Response(flow.stdout).text();
    const code = await flow.exited;
    expect({ code, seen: seen.code, json: asText.code }).toEqual({ code: 0, seen: 0, json: 0 });

    // The text: the step is open, its exit is pending, its cost is pending; never `exit 0` nor `cost 0.0`
    const line = seen.out.split("\n").find((l) => l.startsWith("1. research"))!;
    // (SPEC-886: the line says how long the job's deadline is, after its cost)
    expect(line).toMatch(/^1\. research  open  research\.1  exit pending  100000 tokens reserved, cost pending; its job had a deadline of 20 min  its result: not yet$/);
    expect({ exit0: line.includes("exit 0"), cost0: seen.out.includes("cost 0.0") }).toEqual({ exit0: false, cost0: false });
    // The JSON: the same fields as before; null for what is not known, and `open` says why
    const step = JSON.parse(asText.out).steps[0];
    expect(step).toMatchObject({ name: "research", kind: "model", state: "open", request: "research.1", open: true, exitCode: null, credits: null, outcome: null });
    expect(step.tokens).toBe(100000); // the reservation: the only number the ledger holds of an open attempt
    expect(JSON.parse(asText.out).live).toMatchObject({ request: "research.1", state: "running" });
    // The budget, while the job is open: the reservation is the whole of what is used; nothing is reported yet
    expect(seen.out).toContain("budget: 3 calls, 2 h and 100000 tokens allowed");
    expect(seen.out).toContain("  used (settled and reserved): 1 calls, 20 min, 100000 tokens; 100 % of the token allowance");
    expect(seen.out).not.toContain("OVER");
    expect(JSON.parse(asText.out).budget).toEqual({ calls: { allowance: 3, used: 1 }, timeMs: { allowance: 7200000, used: 1200000 }, tokens: { allowance: 100000, used: 100000, reported: 0, estimated: 100000, overBy: 0 } });

    // The startup is reported while the job runs: the first line of the controller says the provider, its pid and its start
    const firstLive = liveErr.split("\n").find((l) => l.startsWith("live: `research.1` "));
    expect(firstLive).toMatch(/^live: `research\.1` \d\d:\d\d:\d\d: the provider is pid \d+ \(glm, glm-5\.4; role review\), started \d\d:\d\d:\d\d in /);

    // After the end: the exit code is the job's, where it always was; nothing is open any more
    const done = status(b);
    const doneStep = JSON.parse(status(b, ["--json"]).out).steps[0];
    expect(done.out).toContain("1. research  ok  research.1  exit 0  ");
    expect(done.out).not.toContain("pending");
    expect(doneStep).toMatchObject({ state: "ok", open: false, exitCode: 0 });
    expect(typeof doneStep.credits === "number" || doneStep.credits === null).toBe(true);
    // The budget after the end: the stand-in reported 650 tokens (under its reservation of 100000); no line is over
    expect(done.out).toMatch(/^  used \(settled and reserved\): 1 calls, (under 1 s|[0-9]+ s), 650 tokens; 0 % of the token allowance$/m);
    expect(JSON.parse(status(b, ["--json"]).out).budget.tokens).toEqual({ allowance: 100000, used: 650, reported: 650, estimated: 0, overBy: 0 });
    expect(doneStep.reservedTokens).toBe(100000);
  }, 60_000);
  describe("the budget of the task, as the ledger stands", () => {
    const runFlow = async (b: Box, more: string[]): Promise<Run> => {
      const flow = Bun.spawn({
        cmd: ["bun", BUNDLE, "flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "research", "--input", "the count is one short", "--calls", "3", "--time-ms", "7200000", "--now-ms", String(MON_1359), "--route", "glm-auto", "--glm", FAKE_CLAUDE, ...more],
        cwd: ROOT, stdout: "pipe", stderr: "pipe",
        env: { ...process.env, ...GIT, ADW_TEST_HOOKS: "1", ADW_TEST_IDS: [b.ws, b.run].join(","), FAKE_CLAUDE_SCENARIO: "slow", FAKE_CLAUDE_REPORTS: "glm-5.4", FAKE_CLAUDE_SLOW_MS: "300" },
      });
      const out = await new Response(flow.stdout).text();
      const err = await new Response(flow.stderr).text();
      return { code: await flow.exited, out, err, all: out + err };
    };

    test("a job that reports more than it reserved is said so as it settles, with the ratio; the status says it on the line of its step", async () => {
      const b = box();
      // the step reserves 100 tokens (the estimate); the stand-in reports 650
      const r = await runFlow(b, ["--tokens", "100000", "--estimate-tokens", "100"]);
      expect(r.code).toBe(0);
      const settled = r.out.split("\n").find((l) => l.startsWith("research.1 ended with exit code"))!;
      expect(settled).toContain("; it reported 650 tokens");
      expect(settled).toContain("; settled; it passed its reservation of 100 tokens by 550 (6.5 times it)");
      expect(settled).not.toContain("the allowance of tokens of the task is passed"); // 650 of 100000: the allowance holds
      const seen = status(b);
      expect(seen.out).toContain("1. research  ok  research.1  exit 0  650 tokens, cost unknown (6.5 times its reservation of 100)");
      expect(seen.out).toMatch(/^  used \(settled and reserved\): 1 calls, (under 1 s|[0-9]+ s), 650 tokens; 0 % of the token allowance$/m);
      expect(seen.out).not.toContain("OVER");
      const step = JSON.parse(status(b, ["--json"]).out).steps[0];
      expect({ tokens: step.tokens, reserved: step.reservedTokens, open: step.open }).toEqual({ tokens: 650, reserved: 100, open: false });
    }, 60_000);

    test("the job that passes the allowance of tokens is said so as it settles — with what is over — and the status says OVER; the reservation of the attempt is kept in the JSON of the status of the task", async () => {
      const b = box();
      // An allowance of 600 tokens: the 650 the stand-in reports pass it — at its END: with `--no-token-limit` its
      // usage is known then only. (Held in flight, the job is stopped at 600: `adw-inflight-limit.test.ts`.)
      const r = await runFlow(b, ["--tokens", "600", "--estimate-tokens", "100", "--no-token-limit"]);
      expect(r.code).toBe(0); // the recipe has one step: the flow ends; the task is at its limit for what would come
      const settled = r.out.split("\n").find((l) => l.startsWith("research.1 ended with exit code"))!;
      expect(settled).toContain("; it passed its reservation of 100 tokens by 550 (6.5 times it)");
      expect(settled).toContain("; the allowance of tokens of the task is passed by 50 (1.1 times it): nothing more is launched in it until the allowance is extended (task extend)");
      const asText = status(b);
      expect(asText.out).toMatch(/^  used \(settled and reserved\): 1 calls, (under 1 s|[0-9]+ s), 650 tokens; OVER the token allowance by 50 \(1\.1 times it\)$/m);
      expect(JSON.parse(status(b, ["--json"]).out).budget.tokens).toEqual({ allowance: 600, used: 650, reported: 650, estimated: 0, overBy: 50 });
      const task = cmd(["task", "status", "--id", b.ws, "--agents-dir", b.agents, "--json"]);
      expect(JSON.parse(task.out).attempts[0]).toMatchObject({ request: "research.1", state: "settled", tokens: 650, reservedTokens: 100, reported: true });
    }, 60_000);
  });
});

