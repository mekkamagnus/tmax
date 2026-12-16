// adw-quota-before-launch.test.ts — the window of five hours of the plan is read before each launch of a job of GLM
// (RFC-056, the decision of the user of 2026-12-15: "Add it"; docs/glm-usage.md, sections 10.2 and 10.7).
//
//   bun adws/engine/bundle/adw-gate.js task job … [--quota-limit <pct>] [--quota-url <url>] [--quota-settings <file>] [--no-quota]
//   bun adws/engine/bundle/adw-gate.js flow start|resume … (the same flags)
//
// The endpoint of the quota answers ONE request that calls no model: the percentage of the window of five hours that
// is used (a whole number) and when it resets. Here it is a stand-in, a process of its own
// (adws/engine/fixtures/quota/fake-quota.ts: the shape of section 10.2; the percentage is scripted through a file
// of state); the key of the plan is a word of the test. What is checked:
//   1. the state of the window is said before the launch, and the key goes to the address alone (never in a line, a
//      record or a status);
//   2. at --quota-limit per cent (90 by default) or more the launch is HELD (`quota-window`): nothing reserved, nothing
//      launched, one record — and a launch that finds room ends the hold (`resumed`) and goes;
//   3. when the window cannot be read, that is said and the launch is not held by it;
//   4. a job of Codex reads nothing of the plan and ends a hold of the window; a shadow writes nothing;
//   5. a flow is HELD at the limit and a resume takes it to its end once the window has room.
// No model is called, and the real endpoint is not asked.
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FX = join(ROOT, "adws", "engine", "fixtures", "glm");
const FAKE = join(FX, "fake-claude");
const FAKE_CODEX = join(ROOT, "adws", "engine", "fixtures", "quota", "fake-codex");
const PROMPT = join(FX, "prompt.txt");
const MON_1359 = 1797094740000; // a Monday, 13:59 in Shanghai: glm-auto takes glm-5.4
const KEY = "fake-plan-key-5f1a-7c3e";
const GIT = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t", GIT_CONFIG_NOSYSTEM: "1" };
const privateFolders: string[] = [];
const defaultAgentsBefore = readdirSync(join(ROOT, "agents")).sort().join("\n");

// ── the stand-in of the endpoint of the quota: a process of its own ──
const FAKE_QUOTA = join(ROOT, "adws", "engine", "fixtures", "quota", "fake-quota.ts");
const plan = { percent: 9, code: 200, resetAt: Date.now() + 3 * 3600_000 + 52 * 60_000 };
const planFile = join(tmpdir(), `adw-quota-plan-${process.pid}.json`);
const planLog = `${planFile}.log`;
privateFolders.push(planFile);
const setPlan = (): void => writeFileSync(planFile, JSON.stringify(plan));
setPlan();
const requests = (): { auth: string | null; path: string }[] => (existsSync(planLog) ? readFileSync(planLog, "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)) : []);
const server = Bun.spawn([process.execPath, FAKE_QUOTA, planFile, planLog], { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
/** The first line of the output of a child: read alone (its stream stays open while it runs). */
async function firstLineOf(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    text += decoder.decode(value);
    if (text.includes("\n")) break;
  }
  reader.releaseLock();
  return text.split("\n")[0] ?? "";
}
const port = Number(await firstLineOf(server.stdout));
if (!Number.isInteger(port) || port <= 0) throw new Error(`the stand-in of the quota did not say its port: ${await new Response(server.stderr).text()}`);
afterAll(() => {
  server.kill();
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
  if (readdirSync(join(ROOT, "agents")).sort().join("\n") !== defaultAgentsBefore) throw new Error(`LEAK: something was written under ${join(ROOT, "agents")}`);
});
const URL_OF = `http://127.0.0.1:${port}/api/monitor/usage/quota/limit`;

type Run = { code: number | null; out: string; err: string; all: string };
type Box = { folder: string; agents: string; cwd: string; settings: string };

function cmd(args: string[], env: Record<string, string> = {}): Run {
  const r = Bun.spawnSync(["bun", BUNDLE, ...args], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...GIT, ...env } });
  const out = r.stdout.toString();
  const err = r.stderr.toString();
  return { code: r.exitCode, out, err, all: out + err };
}
function sandbox(): Box {
  const folder = mkdtempSync(join(tmpdir(), "adw-quota."));
  privateFolders.push(folder);
  const agents = join(folder, "agents");
  const cwd = join(folder, "cwd");
  mkdirSync(agents);
  mkdirSync(cwd);
  const settings = join(folder, "settings.json");
  writeFileSync(settings, JSON.stringify({ env: { ANTHROPIC_AUTH_TOKEN: KEY, ANTHROPIC_BASE_URL: "https://example.invalid" } }));
  return { folder, agents, cwd, settings };
}
const json = (path: string): any => JSON.parse(readFileSync(path, "utf8"));
const ledgerDir = (b: Box): string => join(b.agents, "t1", "p2-task", "ledger");
const records = (b: Box): any[] => readdirSync(ledgerDir(b)).sort().map((f) => json(join(ledgerDir(b), f)));

const ASKED = [
  "--question", "the row of #412 takes its date from UTC", "--reason", "the fix is one file; the tests run outside the model", "--scope", "test/unit/buffer-default-directory.test.ts",
  "--expect", "the row takes the date the command takes", "--stop", "when the one row is changed, or the deadline", "--estimate-ms", "60000", "--estimate-tokens", "100",
] as const;
const asked = (request: string): string[] => ASKED.map((word, i) => (i === 1 ? `${word} (${request})` : word));
const opened = (b: Box): Run => cmd(["task", "open", "--id", "t1", "--agents-dir", b.agents, "--calls", "6", "--time-ms", "600000", "--tokens", "50000", "--by", "coordinator"]);
/** The flags that say where the window is read and where the key of the plan is. */
const WHERE = (b: Box): string[] => ["--quota-url", URL_OF, "--quota-settings", b.settings];
const taskStatus = (b: Box): any => JSON.parse(cmd(["task", "status", "--id", "t1", "--agents-dir", b.agents, "--json"]).out);
/** A job of a model through the task controls, on the route of GLM (the stand-in answers as glm-fake). */
function job(b: Box, request: string, more: string[] = [], env: Record<string, string> = {}, route = "glm-auto"): Run {
  return cmd(
    ["task", "job", "--id", "t1", "--agents-dir", b.agents, "--request", request, "--route", route, "--role", "build", ...asked(request), "--prompt", PROMPT, "--out", join(b.folder, request), "--cwd", b.cwd, "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--deadline-ms", "20000", "--codex", FAKE_CODEX, "--glm", FAKE, ...more],
    // the stand-in names the model the route reserved (glm-5.4 at MON_1359): a job that ends well must
    { FAKE_CLAUDE_REPORTS: "glm-5.4", FAKE_CLAUDE_SCENARIO: "ok", ...env },
  );
}
/** `the plan's window of five hours is at N % used; it resets at HH:MM:SS UTC (in 3 h 4x or 5x min)`: the state of the window as it is said. */
const standsRe = (percent: number): RegExp => new RegExp(`the plan's window of five hours is at ${percent} % used; it resets at \\d\\d:\\d\\d:\\d\\d UTC \\(in 3 h [45]\\d min\\)`);
/** The line of a launch held for the window. */
const heldLine = (request: string, limit: number): RegExp => new RegExp(`quota-window: ${standsRe(93).source}: the launch of \`${request}\` is held \\(--quota-limit ${limit}\\) — resume the flow when the window has room`);
/** Nothing a test keeps holds the key of the plan. */
function noKey(b: Box, ...texts: string[]): void {
  const kept = [...texts, JSON.stringify(taskStatus(b)), JSON.stringify(records(b).map((r) => ({ ...r, note: r.note, reason: r.reason })))];
  for (const [i, text] of kept.entries()) expect([i, text.includes(KEY)]).toEqual([i, false]);
}

describe("RFC-056: the window of five hours of the plan is read before each launch of a job of GLM", () => {
  test("the window has room: its state is said before the launch, the job goes, and the key went to the address alone", () => {
    const b = sandbox();
    plan.percent = 9;
    plan.code = 200;
    setPlan();
    const before = requests().length;
    expect(opened(b).code).toBe(0);
    const r = job(b, "q1", WHERE(b));
    expect(r.code).toBe(0);
    const line = r.all.split("\n").find((l) => l.startsWith("the plan's window of five hours is at 9 % used"));
    expect(line).toBeDefined();
    expect(line).toMatch(standsRe(9));
    // before the lines of the launch
    expect(r.all.indexOf("the plan's window of five hours")).toBeLessThan(r.all.indexOf("q1 ended with exit code"));
    // the endpoint was asked once, with the key as a bearer, and the key is nowhere that is kept
    expect(requests().slice(before)).toEqual([{ auth: `Bearer ${KEY}`, path: "/api/monitor/usage/quota/limit" }]);
    expect(taskStatus(b).attempts.map((x: any) => [x.request, x.state])).toEqual([["q1", "settled"]]);
    noKey(b, r.all);
  }, 60_000);

  test("at 93 % the launch is HELD (quota-window): nothing reserved, nothing launched, one record; a launch that finds no room adds none; when the window has room the same request launches and the hold ends", () => {
    const b = sandbox();
    plan.percent = 93;
    setPlan();
    expect(opened(b).code).toBe(0);
    const r = job(b, "q1", WHERE(b));
    expect(r.code).toBe(6);
    expect(r.all).toMatch(heldLine("q1", 90));
    expect(r.all).toContain("the hold is a record of the ledger; nothing was launched");
    expect(r.all).not.toContain("q1 ended with exit code");
    let status = taskStatus(b);
    expect(status.attempts).toEqual([]); // nothing was reserved
    expect(status.held).toMatchObject({ request: "q1", rule: "quota-window" });
    expect(status.held.reason).toContain("is at 93 % used");
    expect(records(b).map((x) => x.kind)).toEqual(["task-opened", "held"]); // one record
    // while the window has no room, asking again holds again and writes no second hold
    const again = job(b, "q1", WHERE(b));
    expect(again.code).toBe(6);
    expect(again.all).toContain("is at 93 % used");
    expect(records(b).map((x) => x.kind)).toEqual(["task-opened", "held"]);
    // the window has room: the same request is launched, and the hold ends with a record that says so
    plan.percent = 9;
    setPlan();
    const resumed = job(b, "q1", WHERE(b));
    expect(resumed.code).toBe(0);
    expect(resumed.all).toMatch(standsRe(9));
    status = taskStatus(b);
    expect(status.held).toBeNull();
    expect(status.attempts.map((x: any) => [x.request, x.state, x.tokens])).toEqual([["q1", "settled", 650]]);
    const kinds = records(b).map((x) => x.kind);
    expect(kinds.slice(0, 2)).toEqual(["task-opened", "held"]);
    expect(kinds.indexOf("resumed")).toBeGreaterThan(1);
    expect(records(b)[kinds.indexOf("resumed")].note).toBe("the plan's window of five hours has room again: the hold `quota-window` ends");
    noKey(b, r.all, again.all, resumed.all);
  }, 60_000);

  test("--quota-limit 95 lets a launch at 93 % go; --no-quota reads nothing and says nothing", () => {
    const b = sandbox();
    plan.percent = 93;
    setPlan();
    expect(opened(b).code).toBe(0);
    const high = job(b, "h1", [...WHERE(b), "--quota-limit", "95"]);
    expect(high.code).toBe(0);
    expect(high.all).toMatch(standsRe(93));
    const before = requests().length;
    const none = job(b, "h2", [...WHERE(b), "--no-quota"]);
    expect(none.code).toBe(0);
    expect(none.all).not.toContain("window of five hours");
    expect(requests().length).toBe(before);
  }, 60_000);

  test("where the plan is not set up (no file of settings in the home, none given) nothing is read and nothing is said; when a reading is asked for and cannot be made, that is said and the launch is not held by it: a file without the key, then an answer that is not the one expected", () => {
    const b = sandbox();
    plan.percent = 93;
    setPlan();
    expect(opened(b).code).toBe(0);
    // the default file: that of the home of the test, where there is none (the CLI of GLM could not run there either)
    const before = requests().length;
    const noFile = job(b, "n0", ["--quota-url", URL_OF]);
    expect(noFile.code).toBe(0);
    expect(noFile.all).not.toContain("window of five hours"); // nothing is said of what was not asked
    expect(requests().length).toBe(before); // and the endpoint is not asked
    // a file of settings without the key of the plan
    const keyless = join(b.folder, "keyless.json");
    writeFileSync(keyless, JSON.stringify({ env: { ANTHROPIC_BASE_URL: "https://example.invalid" } }));
    const noKeyFile = job(b, "n1", ["--quota-url", URL_OF, "--quota-settings", keyless]);
    expect(noKeyFile.code).toBe(0); // at 93 %: a window that is not read holds nothing
    expect(noKeyFile.all).toContain("the plan's window of five hours was NOT read (no key in the settings file): the launch is not held by it");
    // a file that cannot be read at all
    const missing = job(b, "n3", ["--quota-url", URL_OF, "--quota-settings", join(b.folder, "not-there.json")]);
    expect(missing.code).toBe(0);
    expect(missing.all).toContain("the plan's window of five hours was NOT read (the settings file cannot be read): the launch is not held by it");
    plan.code = 401;
    setPlan();
    const wrong = job(b, "n2", WHERE(b));
    expect(wrong.code).toBe(0);
    expect(wrong.all).toContain("the plan's window of five hours was NOT read (the quota did not answer as expected (code 401)): the launch is not held by it");
    plan.code = 200;
    setPlan();
    expect(taskStatus(b).held).toBeNull();
  }, 60_000);

  test("a job of Codex reads nothing of the plan and ends a hold of the window; a shadow at 93 % says that the launch would be held and writes nothing", () => {
    const b = sandbox();
    plan.percent = 93;
    setPlan();
    expect(opened(b).code).toBe(0);
    const shadow = job(b, "s1", [...WHERE(b), "--shadow"]);
    expect([shadow.code, shadow.all]).toEqual([0, expect.stringContaining(": the launch WOULD be held (quota-window: --quota-limit 90)")]);
    expect(records(b).map((x) => x.kind)).toEqual(["task-opened"]);
    expect(taskStatus(b).held).toBeNull();
    expect(job(b, "q1", WHERE(b)).code).toBe(6);
    expect(taskStatus(b).held).toMatchObject({ rule: "quota-window" });
    const before = requests().length;
    const codex = job(b, "c1", WHERE(b), { FAKE_CODEX_QUOTA: "ok", FAKE_CODEX_JOB: "ok" }, "codex-first");
    expect(codex.code).toBe(0);
    expect(codex.all).not.toContain("window of five hours");
    expect(requests().length).toBe(before);
    expect(taskStatus(b).held).toBeNull(); // the window is not that of Codex: the hold ended
    expect(records(b).map((x) => x.kind)).toContain("resumed");
  }, 60_000);

  test("a flow at 93 % is HELD with nothing reserved; after the window has room a resume takes the run to its end", () => {
    const b = sandbox();
    const src = join(b.folder, "src");
    mkdirSync(src);
    for (const args of [["init", "-q", "-b", "main", "."], ["add", "."], ["commit", "-q", "-m", "first"]]) {
      writeFileSync(join(src, "count.c"), "int n = 0;\n");
      const r = Bun.spawnSync(["git", "-C", src, ...args], { cwd: src, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...GIT } });
      if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")} did not work: ${r.stderr.toString()}`);
    }
    plan.percent = 93;
    setPlan();
    // the ids of the workspace and of the run are fixed by the hook of a test: a new run is named by the flow
    const hooks = { ADW_TEST_HOOKS: "1", ADW_TEST_IDS: "11111111,aaaaaaaa" };
    const common = ["--repo", src, "--agents-dir", b.agents, "--recipe", "research", "--input", "the count is one short", "--calls", "3", "--time-ms", "7200000", "--tokens", "100000", "--now-ms", String(MON_1359), "--route", "glm-auto", "--glm", FAKE, ...WHERE(b)];
    const start = cmd(["flow", "start", ...common, "--quota-deadline-ms", "5000", "--by", "coordinator"], { ...hooks, FAKE_CLAUDE_REPORTS: "glm-5.4", FAKE_CLAUDE_SCENARIO: "ok" });
    expect(start.code).toBe(6);
    expect(start.out).toMatch(heldLine("research.1", 90));
    expect(start.out).toContain("HELD (quota-window)");
    const held = JSON.parse(cmd(["flow", "status", "--id", "11111111", "--agents-dir", b.agents, "--json"]).out);
    // the run is held; its step was never begun: nothing is pending in the ledger, nothing used
    expect([held.state, held.steps[0].state, held.budget.tokens.used, held.budget.calls.used]).toEqual(["held", "pending", 0, 0]);
    const resumeOf = (retry: boolean): Run => cmd(["flow", "resume", "--id", "11111111", "--agents-dir", b.agents, ...WHERE(b), ...(retry ? ["--retry"] : [])], { ...hooks, FAKE_CLAUDE_REPORTS: "glm-5.4", FAKE_CLAUDE_SCENARIO: "ok" });
    // no room yet: the resume is held again, and writes no second hold
    const taskOf = (): any => JSON.parse(cmd(["task", "status", "--id", "11111111", "--agents-dir", b.agents, "--json"]).out); // the task of the workspace of the run
    expect(resumeOf(false).code).toBe(6);
    expect(taskOf().held).toMatchObject({ rule: "quota-window" });
    // room: the resume ends the hold and takes the run to its end
    plan.percent = 9;
    setPlan();
    const resumed = resumeOf(false);
    expect(resumed.code).toBe(0);
    expect(resumed.out).toContain("is DONE: 1 of 1 steps");
    expect(resumed.out).toMatch(standsRe(9));
    const done = JSON.parse(cmd(["flow", "status", "--id", "11111111", "--agents-dir", b.agents, "--json"]).out);
    expect([done.state, done.steps[0].state, done.steps[0].tokens]).toEqual(["done", "ok", 650]);
    expect(taskOf().held).toBeNull();
    // the key of the plan is in nothing the flow printed, nor in the ledger of the run
    const runLedger = join(b.agents, "11111111", "runs", "aaaaaaaa", "p2-task", "ledger"); // the ledger of a run of the new layout
    const runRecords = readdirSync(runLedger).map((f) => readFileSync(join(runLedger, f), "utf8"));
    for (const [where, text] of [["the start", start.all], ["the resume", resumed.all], ["the ledger", runRecords.join("\n")]] as [string, string][]) expect([where, text.includes(KEY)]).toEqual([where, false]);
  }, 120_000);
});
