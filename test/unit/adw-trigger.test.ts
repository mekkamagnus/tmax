// adw-trigger.test.ts — the local triggers of workflows, opt-in (RFC-056, checkpoint 9),
// through the real commands:
//   bun adws/engine/bundle/adw-gate.js trigger list|check|run|tick …
// A trigger is an entry of a trusted configuration; an event is a file that holds a
// delivery of GitHub and is not trusted. A flow that starts works in a worktree of its
// own, with the stand-in of a model (adws/engine/fixtures/flow/fake-model). No model is
// called, nothing is installed, no message is sent.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FAKE = join(ROOT, "adws", "engine", "fixtures", "flow", "fake-model");
// A Monday, 13:59 in Shanghai: the automatic route of GLM takes glm-5.4 there.
const MON_1359 = 1797094740000;
const HOUR = 3600000;

// Each test here starts the bundle ten to twenty times, and Bun 1.3.9 takes about 140 ms a start on this
// machine: several of them stand within half a second of the five seconds Bun gives a test, and under a
// load (15 to 116 on 2026-12-15, the runs of other tabs) they cross it — three different ones in one night,
// with the bundle of before these changes as with the new one (its start takes the same 140 ms). The
// assertions are untouched: only the time each test may take.
const SLOW = 120_000;

const privateFolders: string[] = [];

/** Every name under a folder, as one sorted list ("" when the folder is not there). */
function namesUnder(folder: string): string {
  if (!existsSync(folder)) return "";
  return readdirSync(folder, { recursive: true }).map(String).sort().join("\n");
}

// The tripwire of these tests: every command names its own private `--agents-dir`. If one
// forgot it, the default would be `agents/` of THIS checkout. What is under that folder
// before the tests must be what is under it after.
const defaultAgentsBefore = namesUnder(join(ROOT, "agents"));

afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
  const now = namesUnder(join(ROOT, "agents"));
  if (now !== defaultAgentsBefore) throw new Error(`LEAK: something was written under ${join(ROOT, "agents")}, the DEFAULT folder of the agents of this checkout:\n${now.replace(defaultAgentsBefore, "")}`);
});

type Run = { code: number | null; out: string; err: string; all: string };
type Box = { folder: string; src: string; agents: string; config: string; echo: string; event: string };

const GIT = {
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@t",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@t",
  GIT_CONFIG_NOSYSTEM: "1",
};
const FAKE_ENV = { FAKE_MODEL_REPORTS: "glm-5.4" };

const git = (cwd: string, args: string[]): string => {
  const r = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8", env: { ...process.env, ...GIT } });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} did not work in ${cwd}: ${r.stderr}`);
  return r.stdout.trim();
};

/** A source repository with one commit, the folder of the agents beside it, a configuration of two triggers (one of GitHub, one schedule) and the file of one event. */
function box(workflow: Record<string, unknown> = {}, triggers: unknown[] = []): Box {
  const folder = mkdtempSync(join(tmpdir(), "adw-trigger-test."));
  privateFolders.push(folder);
  const src = join(folder, "src");
  mkdirSync(src);
  git(src, ["init", "-q", "-b", "main", "."]);
  writeFileSync(join(src, "count.c"), "int n = 0;\n");
  git(src, ["add", "count.c"]);
  git(src, ["commit", "-q", "-m", "first"]);
  const agents = join(folder, "agents");
  const w = { recipe: "bugfix", graded: false, docs: false, criteria: [], route: "glm-auto", checks: { verify: "true" }, calls: 12, timeMs: 3600000, tokens: 900000, glm: FAKE, quotaDeadlineMs: 5000, ...workflow };
  const config = join(folder, "triggers.json");
  writeConfig(config, src, triggers.length > 0 ? triggers : [github("bug", w), schedule("hourly", "hour", "", w)]);
  const event = join(folder, "event.json");
  writeEvent(event, "d-1", {});
  return { folder, src, agents, config, echo: join(folder, "echo.jsonl"), event };
}

const writeConfig = (file: string, repo: string, triggers: unknown[], enabled = true): void =>
  writeFileSync(file, JSON.stringify({ v: 1, enabled, repo, triggers }));

const github = (name: string, workflow: object, action = "opened", labels: string[] = ["bug"], event = "issues"): Record<string, unknown> => ({ name, on: "github", event, action, labels, workflow });
const schedule = (name: string, every: string, at: string, workflow: object): Record<string, unknown> => ({ name, on: "schedule", every, at, input: `the request of ${name}`, workflow });
/** A value of a list that must be there: the type checker cannot know it. */
function need<T>(x: T | undefined, what: string): T {
  if (x === undefined) throw new Error(`missing ${what}`);
  return x;
}


const DELIVERY = { action: "opened", issue: { number: 402, title: "the count is one short", body: "it says zero", labels: [{ name: "bug" }] } };

/** The file of an event: a delivery of GitHub. `extra` is added to the payload (what a hostile or strange sender may put there). */
function writeEvent(file: string, id: string, extra: Record<string, unknown>, payload: Record<string, unknown> = DELIVERY, event = "issues"): void {
  writeFileSync(file, JSON.stringify({ delivery: id, event, payload: { ...payload, ...extra } }));
}

/** One command of the bundle, from the root of the checkout, with private socket, temp folder and home. */
function command(args: string[], b: Box, env: Record<string, string> = {}, cwd = ROOT): Run {
  const home = mkdtempSync(join(b.folder, "home."));
  const r = Bun.spawnSync(["bun", BUNDLE, ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ...GIT, ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo, TMAX_SOCKET: join(home, "socket"), TMPDIR: home, HOME: home, ...env },
  });
  rmSync(home, { recursive: true, force: true });
  const out = r.stdout.toString();
  const err = r.stderr.toString();
  return { code: r.exitCode, out, err, all: out + err };
}

const trigger = (b: Box, args: string[], env: Record<string, string> = {}): Run => command(["trigger", ...args, "--config", b.config, "--agents-dir", b.agents], b, env);

/** The records of the starts under agents/triggers/, by the name of their file. */
const records = (b: Box): Record<string, any> => {
  const out: Record<string, any> = {};
  const folder = join(b.agents, "triggers");
  if (existsSync(folder)) for (const f of readdirSync(folder).sort()) out[f] = JSON.parse(readFileSync(join(folder, f), "utf8"));
  return out;
};

/** The file of a record, as it is written. */
const recordText = (b: Box, record: Record<string, any>): string => readFileSync(join(b.agents, "triggers", (record.key as string).replace(/%/g, "%25").replace(/:/g, "%3A") + ".json"), "utf8");

/** The ids the stand-in was asked, and the text it was given. */
const asked = (b: Box): Record<string, string>[] =>
  existsSync(b.echo) ? readFileSync(b.echo, "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)) : [];

const nothingStarted = (b: Box, what: string): void => {
  expect([what, existsSync(b.agents), existsSync(b.echo), existsSync(`${b.src}.adw-${records(b)["first"]?.run ?? "none"}`)]).toEqual([what, false, false, false]);
  expect([what, git(b.src, ["branch", "--list"])]).toEqual([what, "* main"]);
};

describe("adw trigger: the local triggers of workflows, opt-in", () => {
  test("list and check are read only: what they say is the configuration, and nothing is written", SLOW, () => {
    const b = box();
    const before = namesUnder(b.folder);
    const listed = trigger(b, ["list"]);
    expect(listed.code).toBe(0);
    expect(listed.out).toContain("the triggers are enabled; the source of the worktrees: " + b.src + "; 2 trigger(s)");
    for (const line of ["bug: on github issues opened with bug", "hourly: every hour"]) expect(listed.out).toContain(line);
    const checked = trigger(b, ["check", "--event", b.event]);
    expect([checked.code, checked.out]).toEqual([0, expect.stringContaining("the delivery d-1 of issues opened #402: 1 trigger(s) are set off by it")]);
    // What is shown can be typed: a word with a space, a quote or an end of line is between quotes of JSON.
    const shown = checked.out.split("\n").find((l) => l.includes("would start"));
    expect(shown).toBe("  the trigger `bug` would start: flow start --recipe bugfix --input \"#402: the count is one short\\n\\nit says zero\" --route glm-auto --issue 402 --check-verify true --calls 12 --time-ms 3600000 --tokens 900000 --glm " + FAKE + " --codex codex --quota-deadline-ms 5000");
    expect(checked.out.endsWith("nothing was written and nothing was started\n")).toBe(true);
    // Another action, a label the delivery has not: no trigger is set off.
    writeEvent(b.event, "d-2", {}, { action: "labeled", issue: { ...DELIVERY.issue, labels: [{ name: "docs" }] } });
    const other = trigger(b, ["check", "--event", b.event]);
    expect(other.code).toBe(0);
    expect(other.out).toContain("the delivery d-2 of issues labeled #402: no trigger is set off by it");
    expect(namesUnder(b.folder)).toBe(before);
  });

  test("a delivery starts a flow in a worktree of its own, with the data of the issue as its request; the source is as it was", SLOW, () => {
    const b = box();
    const before = { head: git(b.src, ["rev-parse", "HEAD"]), status: git(b.src, ["status", "--porcelain"]), commits: git(b.src, ["rev-list", "--all"]) };
    const r = trigger(b, ["run", "--event", b.event]);
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is DONE: 4 of 4 steps")]);
    const kept = Object.values(records(b));
    expect(kept.length).toBe(1);
    const record = kept[0] as Record<string, any>;
    expect(Object.keys(record).sort()).toEqual(["at", "exit-code", "key", "run", "state", "trigger", "v", "workspace"].sort());
    expect([record.v, record.key, record.trigger, record.state, record["exit-code"]]).toEqual([1, "github:bug:d-1", "bug", "over", 0]);
    expect(r.all).toContain("the trigger `bug` starts run " + record.run + " of the workspace " + record.workspace + " (github:bug:d-1)");
    // The run was opened for the trigger, and the flow was started in it with the words of the configuration.
    const runDir = join(b.agents, record.workspace, "runs", record.run);
    expect(JSON.parse(readFileSync(join(runDir, "flow.json"), "utf8"))).toEqual(expect.objectContaining({ recipe: "bugfix", route: "glm-auto", graded: false }));
    expect(JSON.parse(readFileSync(join(b.agents, record.workspace, "workspace.json"), "utf8"))).toEqual(expect.objectContaining({ description: "trigger bug" }));
    // What the model was asked first: the number, the title and the body of the issue; asked in the worktree, never elsewhere.
    const q = asked(b);
    const wt = `${b.src}.adw-${record.run}`;
    expect(need(q[0], "the first prompt").stdin).toContain("#402: the count is one short\n\nit says zero");
    for (const x of q) expect(x.cwd).toBe(wt.replace("/var/", "/private/var/"));
    // The worktree: a sibling of the source, on the branch of the run, registered in the source; the source is as it was.
    expect(git(wt, ["rev-parse", "--abbrev-ref", "HEAD"])).toBe(`adw/${record.workspace}-${record.run}`);
    expect(git(b.src, ["worktree", "list", "--porcelain"])).toContain(`branch refs/heads/adw/${record.workspace}-${record.run}`);
    expect(existsSync(join(b.src, "made-by-the-model.txt"))).toBe(false);
    expect({ head: git(b.src, ["rev-parse", "HEAD"]), status: git(b.src, ["status", "--porcelain"]), commits: git(b.src, ["rev-list", "--all"]) }).toEqual(before);
    expect(git(b.src, ["rev-parse", "--abbrev-ref", "HEAD"])).toBe("main");
  });

  test("a delivery delivered again starts nothing: the record of its key is taken already, and it is not rewritten", SLOW, () => {
    const b = box();
    expect(trigger(b, ["run", "--event", b.event]).code).toBe(0);
    const first = records(b);
    const askedBefore = asked(b).length;
    const again = trigger(b, ["run", "--event", b.event]);
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("the key github:bug:d-1 was taken already: nothing was started again")]);
    expect(again.all).toContain('"state": "over"');
    expect([JSON.stringify(records(b)) === JSON.stringify(first), asked(b).length, readdirSync(b.agents).sort()]).toEqual([true, askedBefore, [Object.values(first)[0].workspace, "ledger", "triggers"].sort()]);
  });

  test("two commands given one delivery at the same time start ONE run: the record of the key is taken before the workspace is", SLOW, async () => {
    const b = box();
    const home = mkdtempSync(join(b.folder, "home."));
    const both = [0, 1].map(() =>
      Bun.spawn({
        cmd: ["bun", BUNDLE, "trigger", "run", "--event", b.event, "--config", b.config, "--agents-dir", b.agents],
        cwd: ROOT,
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, ...GIT, ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo, TMAX_SOCKET: join(home, "socket"), TMPDIR: home, HOME: home },
      })
    );
    const outs: string[] = await Promise.all(both.map(async (p) => (await new Response(p.stdout).text()) + (await new Response(p.stderr).text())));
    const codes = await Promise.all(both.map((p) => p.exited));
    rmSync(home, { recursive: true, force: true });
    expect(codes).toEqual([0, 0]);
    expect(outs.filter((o) => o.includes("starts run")).length).toBe(1);
    expect(outs.filter((o) => o.includes("was taken already: nothing was started again")).length).toBe(1);
    expect(Object.values(records(b)).map((x) => x.state)).toEqual(["over"]); // the loser may read the record while the winner is still starting: one record either way
    expect(readdirSync(b.agents).filter((n) => /^[0-9a-f]{8}$/.test(n)).length).toBe(1); // one workspace
    expect(asked(b).length).toBe(3); // one flow: two reviews and one build ask a model; a check asks none
  });

  test("nothing of an event is run: its fields are data, and the commands are those of the configuration alone", SLOW, () => {
    const b = box();
    const canary = join(b.folder, "made-by-the-event.txt");
    // A sender that tries to give the command of a check, a route, a recipe, allowances, and a title of several lines.
    writeEvent(b.event, "d-1", { check: `touch ${canary}`, "check-verify": `touch ${canary}`, checks: { verify: `touch ${canary}` }, route: "codex-first", recipe: "docs", calls: "999" }, {
      action: "opened",
      issue: { number: 402, title: `the count is one short\n--check-verify touch ${canary}\n--route codex-first`, body: `--recipe docs\n--check-verify touch ${canary}`, labels: [{ name: "bug" }, { name: `--calls 999` }] },
    });
    const checked = trigger(b, ["check", "--event", b.event]);
    const shown = checked.out.split("\n").find((l) => l.includes("would start"));
    // The title was three lines: one request, between quotes. What follows it is the configuration's.
    expect(shown).toBe("  the trigger `bug` would start: flow start --recipe bugfix --input \"#402: the count is one short --check-verify touch " + canary + " --route codex-first\\n\\n--recipe docs\\n--check-verify touch " + canary + "\" --route glm-auto --issue 402 --check-verify true --calls 12 --time-ms 3600000 --tokens 900000 --glm " + FAKE + " --codex codex --quota-deadline-ms 5000");
    const r = trigger(b, ["run", "--event", b.event]);
    // The flow's own words never held the sender's: only the configuration's check ran (`true`).
    expect([r.code, existsSync(canary), r.all.slice(r.all.indexOf("starts run"))]).toEqual([0, false, expect.not.stringContaining("touch ")]);
    expect(r.all).toContain("a check, `true`,");
    const flow = JSON.parse(readFileSync(join(b.agents, Object.values(records(b))[0].workspace, "runs", Object.values(records(b))[0].run, "flow.json"), "utf8"));
    expect(flow).toEqual(expect.objectContaining({ recipe: "bugfix", route: "glm-auto" }));
    expect(flow).not.toEqual(expect.objectContaining({ route: "codex-first" }));
  });

  test("an event that is not a delivery is refused by the name of its field, before anything is written", SLOW, () => {
    const b = box();
    const wrong: [string, string][] = [
      ["no id", JSON.stringify({ event: "issues", payload: DELIVERY })],
      ["an id of another path", JSON.stringify({ delivery: "../../etc/passwd", event: "issues", payload: DELIVERY })],
      ["an id with a slash", JSON.stringify({ delivery: "a/b", event: "issues", payload: DELIVERY })],
      ["an id with a space", JSON.stringify({ delivery: "a b", event: "issues", payload: DELIVERY })],
      ["no event", JSON.stringify({ delivery: "d-1", payload: DELIVERY })],
      ["a number of another kind", JSON.stringify({ delivery: "d-1", event: "issues", payload: { ...DELIVERY, issue: { ...DELIVERY.issue, number: "402" } } })],
      ["a number that is zero", JSON.stringify({ delivery: "d-1", event: "issues", payload: { ...DELIVERY, issue: { ...DELIVERY.issue, number: 0 } } })],
      ["labels of another kind", JSON.stringify({ delivery: "d-1", event: "issues", payload: { ...DELIVERY, issue: { ...DELIVERY.issue, labels: "bug" } } })],
      ["a title of another kind", JSON.stringify({ delivery: "d-1", event: "issues", payload: { ...DELIVERY, issue: { ...DELIVERY.issue, title: ["x"] } } })],
      ["a payload of another kind", JSON.stringify({ delivery: "d-1", event: "issues", payload: "opened" })],
      ["an issue of another kind", JSON.stringify({ delivery: "d-1", event: "issues", payload: { ...DELIVERY, issue: 402 } })],
      ["not JSON", "{"],
    ];
    for (const [what, text] of wrong) {
      writeFileSync(b.event, text);
      for (const verb of ["check", "run"]) {
        const r = trigger(b, [verb, "--event", b.event]);
        expect([what, verb, r.code, r.all]).toEqual([what, verb, 2, expect.stringContaining("adw-trigger: the event " + b.event + " is refused: ")]);
        if (what !== "not JSON") expect(r.err).toContain("is refused: field ");
      }
    }
    expect(trigger(b, ["run"]).err).toContain("adw-trigger: no --event <file>");
    expect(trigger(b, ["run", "--event", join(b.folder, "not-there.json")]).code).toBe(1); // a file that is not there is not a delivery: nothing is started
    nothingStarted(b, "every refusal");
  });

  // About twenty commands of the bundle, each a start of Bun: under a load (2026-12-15, 15 to 25 on this machine) the five
  // seconds of Bun are not enough for them (5012 ms once, under Bun 1.3.9; 12 of 12 alone, twice). Each test of this file has it now.
  test("a configuration that is not enabled, or not whole, starts nothing; `list` and `check` still read it", SLOW, () => {
    const b = box();
    const w = { recipe: "bugfix", graded: false, docs: false, criteria: [], route: "glm-auto", checks: { verify: "true" }, calls: 12, timeMs: 3600000, tokens: 900000 };
    const wrong: [string, unknown][] = [
      ["no version", { enabled: true, repo: b.src, triggers: [] }],
      ["another version", { v: 2, enabled: true, repo: b.src, triggers: [] }],
      ["enabled of another kind", { v: 1, enabled: "yes", repo: b.src, triggers: [] }],
      ["no repo", { v: 1, enabled: true, repo: "", triggers: [] }],
      ["a trigger without its name", { v: 1, enabled: true, repo: b.src, triggers: [{ ...github("bug", w), name: "" }] }],
      ["a name that is not a word of a file name", { v: 1, enabled: true, repo: b.src, triggers: [github("../bug", w)] }],
      ["two triggers of one name", { v: 1, enabled: true, repo: b.src, triggers: [github("bug", w), schedule("bug", "hour", "", w)] }],
      ["a trigger of neither kind", { v: 1, enabled: true, repo: b.src, triggers: [{ ...github("bug", w), on: "email" }] }],
      ["a check of the recipe without its command", { v: 1, enabled: true, repo: b.src, triggers: [github("bug", { ...w, checks: {} })] }],
      ["a check the recipe has not", { v: 1, enabled: true, repo: b.src, triggers: [github("bug", { ...w, checks: { verify: "true", final: "true" } })] }],
      ["a check without its words", { v: 1, enabled: true, repo: b.src, triggers: [github("bug", { ...w, checks: { verify: "  " } })] }],
      ["a recipe nobody knows", { v: 1, enabled: true, repo: b.src, triggers: [github("bug", { ...w, recipe: "nope", checks: {} })] }],
      ["a route nobody knows", { v: 1, enabled: true, repo: b.src, triggers: [github("bug", { ...w, route: "gpt" })] }],
      ["no allowance of calls", { v: 1, enabled: true, repo: b.src, triggers: [github("bug", { ...w, calls: 0 })] }],
      ["a day without its hour", { v: 1, enabled: true, repo: b.src, triggers: [schedule("daily", "day", "", w)] }],
      ["a schedule without its request", { v: 1, enabled: true, repo: b.src, triggers: [{ ...schedule("hourly", "hour", "", w), input: "" }] }],
      ["a graded run without a criterion", { v: 1, enabled: true, repo: b.src, triggers: [github("bug", { ...w, graded: true })] }],
    ];
    for (const [what, cfg] of wrong) {
      writeFileSync(b.config, JSON.stringify(cfg));
      const r = trigger(b, ["run", "--event", b.event]);
      expect([what, r.code, r.err]).toEqual([what, 2, expect.stringContaining("adw-trigger: the configuration cannot be read: ")]);
      expect(trigger(b, ["list"]).code).toBe(2);
    }
    writeFileSync(b.config, "{");
    expect(trigger(b, ["tick"]).code).toBe(2);
    // Not enabled: read, and refused by the commands that start.
    writeConfig(b.config, b.src, [github("bug", w)], false);
    const off = trigger(b, ["run", "--event", b.event]);
    expect([off.code, off.err]).toEqual([2, expect.stringContaining("the triggers are not enabled in this configuration (`enabled` is false): nothing was started")]);
    expect(trigger(b, ["tick"]).code).toBe(2);
    expect([trigger(b, ["list"]).out, trigger(b, ["check", "--event", b.event]).out]).toEqual([expect.stringContaining("the triggers are NOT enabled"), expect.stringContaining("1 trigger(s) are set off by it — but the triggers are NOT enabled")]);
    nothingStarted(b, "every refusal");
  });

  test("a schedule starts once by period: the period that began, in the hour after it began; a tick in the same period starts nothing", SLOW, () => {
    const b = box();
    const hour = Math.floor(MON_1359 / HOUR) * HOUR; // Monday 13:00 in Shanghai
    const first = trigger(b, ["tick", "--now-ms", String(hour + 5 * 60000)]);
    expect([first.code, first.out]).toEqual([0, expect.stringContaining("1 schedule(s) due at " + new Date(hour + 5 * 60000).toISOString())]);
    expect(first.all).toContain("(schedule:hourly:" + hour + ")");
    const record = Object.values(records(b))[0] as Record<string, any>;
    expect([record.key, record.trigger, record.state]).toEqual([`schedule:hourly:${hour}`, "hourly", "over"]);
    expect(need(asked(b)[0], "the prompt").stdin).toContain("the request of hourly");
    const askedBefore = asked(b).length;
    const again = trigger(b, ["tick", "--now-ms", String(hour + 59 * 60000)]);
    expect([again.code, again.all, asked(b).length]).toEqual([0, "1 schedule(s) due at " + new Date(hour + 59 * 60000).toISOString() + "\nthe key schedule:hourly:" + hour + " was taken already: nothing was started again. Its record: " + recordText(b, record) + "\n", askedBefore]);
    // The next period began at its hour: one start, by the key of that period.
    const next = hour + HOUR;
    expect([trigger(b, ["tick", "--now-ms", String(next)]).all, Object.keys(records(b)).sort()]).toEqual([expect.stringContaining("starts run"), [`schedule%3Ahourly%3A${hour}.json`, `schedule%3Ahourly%3A${next}.json`]]);
    expect(trigger(b, ["tick", "--now-ms", "yesterday"]).code).toBe(2);
  });

  test("a day begins at its hour in the clock of Shanghai, whatever the clock of the machine", SLOW, () => {
    const b = box({}, [schedule("daily", "day", "09:30", { recipe: "bugfix", graded: false, docs: false, criteria: [], route: "glm-auto", checks: { verify: "true" }, calls: 12, timeMs: 3600000, tokens: 900000, glm: FAKE, quotaDeadlineMs: 5000 })]);
    // Monday 2026-12-14 09:30 in Shanghai is 01:30 UTC.
    const at = Date.UTC(2026, 11, 14, 1, 30);
    const before = trigger(b, ["tick", "--now-ms", String(at - 60000)]);
    expect([before.all, existsSync(b.agents)]).toEqual(["0 schedule(s) due at " + new Date(at - 60000).toISOString() + "\n", false]);
    const r = trigger(b, ["tick", "--now-ms", String(at + 60000)]);
    expect([r.code, Object.values(records(b))[0].key]).toEqual([0, `schedule:daily:${at}`]);
    // The same day again: taken already. Two hours after its hour: the period was missed, and is
    // not started in the dark. A period is never started more than an hour after it began.
    expect(trigger(b, ["tick", "--now-ms", String(at + 3600000 - 1)]).all).toContain("was taken already");
    expect(trigger(b, ["tick", "--now-ms", String(at + 2 * HOUR)]).all).toBe("0 schedule(s) due at " + new Date(at + 2 * HOUR).toISOString() + "\n");
    expect(Object.keys(records(b)).sort()).toEqual([`schedule%3Adaily%3A${at}.json`]);
    // The same day again: taken already. Two hours after its hour: the period was missed, and is not
    // started in the dark. The next day at its hour: one start.
    expect(trigger(b, ["tick", "--now-ms", String(at + 3600000 - 1)]).all).toContain("was taken already");
    expect(trigger(b, ["tick", "--now-ms", String(at + 2 * HOUR)]).all).toBe("0 schedule(s) due at " + new Date(at + 2 * HOUR).toISOString() + "\n");
    expect(Object.keys(records(b)).sort()).toEqual([`schedule%3Adaily%3A${at}.json`]);
  });

  test("a pull request is known by its own subject; a title is one line; a long title and a long body are cut", SLOW, () => {
    const b = box({}, [github("pr", { recipe: "bugfix", graded: false, docs: false, criteria: [], route: "glm-auto", checks: { verify: "true" }, calls: 12, timeMs: 3600000, tokens: 900000, glm: FAKE, quotaDeadlineMs: 5000 }, "opened", [], "pull_request")]);
    writeEvent(b.event, "d-9", {}, { action: "opened", pull_request: { number: 7, title: "a\r\nb\tc", body: "x".repeat(5000), labels: [] } }, "pull_request");
    const checked = trigger(b, ["check", "--event", b.event]);
    expect(checked.out).toContain("the delivery d-9 of pull_request opened #7: 1 trigger(s) are set off by it");
    const words = JSON.stringify(need(checked.out.split("would start: flow start ")[1], "the command shown").split("\n")[0]);
    expect(words).toContain("#7: a b c");
    expect(words).not.toContain("\\r");
    expect(trigger(b, ["run", "--event", b.event]).code).toBe(0);
    const stdin = need(asked(b)[0], "the prompt").stdin ?? "";
    expect([stdin.includes("x".repeat(4000) + "…"), stdin.includes("x".repeat(4001))]).toEqual([true, false]);
  });

  test("a flow that fails, or refuses to start, is said by the exit code and in the record; the key is not released", SLOW, () => {
    const failing = box({ checks: { verify: "false" } });
    const f = trigger(failing, ["run", "--event", failing.event]);
    expect([f.code, Object.values(records(failing))[0]]).toEqual([1, expect.objectContaining({ state: "over", "exit-code": 1 })]);
    const refused = box({}, [github("bug", { recipe: "bugfix", graded: false, docs: false, criteria: [], route: "glm-auto", checks: { verify: "true" }, calls: 12, timeMs: 3600000, tokens: 900000, glm: FAKE, quotaDeadlineMs: 5000 })]);
    writeConfig(refused.config, join(refused.folder, "not-there"), [github("bug", { recipe: "bugfix", graded: false, docs: false, criteria: [], route: "glm-auto", checks: { verify: "true" }, calls: 12, timeMs: 3600000, tokens: 900000, glm: FAKE, quotaDeadlineMs: 5000 })]);
    const r = trigger(refused, ["run", "--event", refused.event]);
    expect([r.code, r.err]).toEqual([2, expect.stringContaining("--repo: the folder")]);
    expect(r.out).toContain("the flow refused to start (exit 2). The key github:bug:d-1 is not released: to start this delivery again, remove its record " + realpathSync(join(refused.agents, "triggers", "github%3Abug%3Ad-1.json")));
    const kept = JSON.stringify(records(refused));
    expect(Object.values(records(refused))[0]).toEqual(expect.objectContaining({ key: "github:bug:d-1", state: "over", "exit-code": 2 }));
    const again = trigger(refused, ["run", "--event", refused.event]);
    expect([again.code, JSON.stringify(records(refused)) === kept, asked(refused).length]).toEqual([0, true, 0]);
  });

  test("two triggers set off by one delivery start two runs, one by key; the exit code is the greatest", SLOW, () => {
    const w = { recipe: "bugfix", graded: false, docs: false, criteria: [], route: "glm-auto", checks: { verify: "true" }, calls: 12, timeMs: 3600000, tokens: 900000, glm: FAKE, quotaDeadlineMs: 5000 };
    const b = box({}, [github("bug", w), github("all", { ...w, checks: { verify: "false" } }, "opened", [])]);
    const r = trigger(b, ["run", "--event", b.event]);
    expect(r.code).toBe(1);
    expect(Object.values(records(b)).map((x) => x["exit-code"]).sort()).toEqual([0, 1]);
    expect(new Set(Object.values(records(b)).map((x) => x.run)).size).toBe(2);
  });
});
