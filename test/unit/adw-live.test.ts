// adw-live.test.ts — the reporting of a run while it goes (RFC-056): what is said and kept
// of a job of a model from its start to its end.
//
//   bun adws/engine/bundle/adw-gate.js flow start …   (the lines `live:` on the ERROR output)
//   bun adws/engine/bundle/adw-gate.js flow status …  (what is known NOW of the open request)
//   <run>/stages/<step>/attempt-00N/private/report.json   (the report the stage keeps of its provider)
//   <run>/live.jsonl                                 (the journal of the run: the changes, one record each)
//
// The providers are stand-ins (adws/engine/fixtures): one that takes its time and answers
// at its end (the CLI of GLM in print mode: no event while it runs), one that reports events
// while it runs (Codex). No model is called. What no report, no line and no record may hold
// is pinned: the text of a prompt, of an answer, of an event, of the error output of a provider.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FAKE_CLAUDE = join(ROOT, "adws", "engine", "fixtures", "glm", "fake-claude");
const FAKE_CODEX = join(ROOT, "adws", "engine", "fixtures", "quota", "fake-codex");
const MON_1359 = 1797094740000; // a Monday, 13:59 in Shanghai: glm-auto takes glm-5.4
// The markers the stand-ins write where a report must never read: the text of an event, of
// the error output of a provider, of an answer, of the prompt.
const SECRETS = ["SECRET-EVENT-TEXT-MARKER", "SECRET-STDERR-MARKER", "ANSWER-MARKER", "the count is one short"];
// A duration as the lines say it: `under 1 s`, `6 s`, `2 min`, `2 min 5 s`.
const DUR = "(under 1 s|[0-9 min]+ s)";
const CLOCK = /^live: `([a-z0-9.]+)` \d\d:\d\d:\d\d: /;

const privateFolders: string[] = [];
const GIT = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t", GIT_CONFIG_NOSYSTEM: "1" };

/** Every name under a folder, as one sorted list ("" when the folder is not there). */
function namesUnder(folder: string): string {
  if (!existsSync(folder)) return "";
  return readdirSync(folder, { recursive: true }).map(String).sort().join("\n");
}

// The tripwire of these tests: every command names its own private `--agents-dir`.
const defaultAgentsBefore = namesUnder(join(ROOT, "agents"));
afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
  if (namesUnder(join(ROOT, "agents")) !== defaultAgentsBefore) throw new Error(`LEAK: something was written under ${join(ROOT, "agents")}`);
});

type Run = { code: number | null; out: string; err: string; all: string };
type Box = { folder: string; src: string; real: string; agents: string; ws: string; run: string; runDir: string; research: string };

/** One command of the bundle, with the ids it hands out (the hook of a test). */
function cmd(args: string[], env: Record<string, string> = {}, ids: string[] = []): Run {
  const r = Bun.spawnSync(["bun", BUNDLE, ...args], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ...GIT, ...(ids.length > 0 ? { ADW_TEST_HOOKS: "1", ADW_TEST_IDS: ids.join(",") } : {}), ...env },
  });
  const out = r.stdout.toString();
  const err = r.stderr.toString();
  return { code: r.exitCode, out, err, all: out + err };
}

/** A source repository with one commit; the flow makes the run 11111111/aaaaaaaa of its own. */
function box(): Box {
  const folder = mkdtempSync(join(tmpdir(), "adw-live-test."));
  privateFolders.push(folder);
  const src = join(folder, "src");
  mkdirSync(src);
  const git = (args: string[]) => {
    const r = spawnSync("git", ["-C", src, ...args], { encoding: "utf8", env: { ...process.env, ...GIT } });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")} did not work: ${r.stderr}`);
    return r.stdout.trim();
  };
  git(["init", "-q", "-b", "main", "."]);
  writeFileSync(join(src, "count.c"), "int n = 0;\n");
  git(["add", "count.c"]);
  git(["commit", "-q", "-m", "first"]);
  const agents = join(folder, "agents");
  const ws = "11111111";
  const run = "aaaaaaaa";
  const runDir = join(agents, ws, "runs", run);
  // The folder of a job: private to its owner (the macOS temp folder is /private/var in its real name).
  return { folder, src, real: realpathSync(src), agents, ws, run, runDir, research: join(runDir, "stages", "research", "attempt-001", "private") };
}

const GLM = ["--route", "glm-auto", "--glm", FAKE_CLAUDE];
const CODEX = ["--route", "codex-first", "--codex", FAKE_CODEX];
/** The ONE answer at the end (print mode): with `--no-token-limit` the CLI of GLM is asked for its one object, as it
 *  was before 2026-12-17. The stream is ON BY DEFAULT since that day (the decision of the user, "On after the live
 *  stop"): a flow with an allowance of tokens asks for the stream and ends its job at what remains of it, and the usage
 *  of each call is said as the call ends (the last three tests of GLM here). The streams the real CLI wrote are
 *  replayed in `adw-stream-recorded.test.ts`; the meter and the stop in `test/unit/adw-inflight-limit.test.ts`. */
const PRINT = ["--no-token-limit"];
const ids = (b: Box): string[] => [b.ws, b.run];
const ENV = { FAKE_CLAUDE_SCENARIO: "slow", FAKE_CLAUDE_REPORTS: "glm-5.4", FAKE_CLAUDE_SLOW_MS: "600", FAKE_CODEX_QUOTA: "ok", FAKE_CODEX_SLOW_MS: "500" };
/** A run of `bugfix` in the box: three jobs of a model and one check. */
const started = (b: Box, provider: string[], more: string[] = [], env: Record<string, string> = {}): Run =>
  cmd(
    ["flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "bugfix", "--input", "the count is one short", "--issue", "7",
      "--calls", "12", "--time-ms", "7200000", "--tokens", "900000", "--check-verify", "true", "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", ...provider, ...more],
    { ...ENV, ...env },
    ids(b),
  );
const status = (b: Box, more: string[] = []): Run => cmd(["flow", "status", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, ...more]);
const reportFile = (b: Box, step = "research", attempt = 1): string => join(b.runDir, "stages", step, `attempt-${String(attempt).padStart(3, "0")}`, "private", "report.json");
const report = (b: Box, step = "research", attempt = 1): Record<string, any> => JSON.parse(readFileSync(reportFile(b, step, attempt), "utf8"));
const journal = (b: Box): Record<string, any>[] => {
  const file = join(b.runDir, "live.jsonl");
  return existsSync(file) ? readFileSync(file, "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)) : [];
};
const liveLines = (r: Run, request: string): string[] => r.err.split("\n").filter((l) => l.startsWith("live: `" + request + "` "));
const kindOf = (line: string): string => /first event of the kind `([^`]+)`/.exec(line)?.[1] ?? `(no kind: ${line})`;
const mode = (path: string): number => statSync(path).mode & 0o777;

/** Nothing private to the provider is anywhere a report, a line or a record is kept. */
function noSecret(b: Box, r: Run, what: string): void {
  const kept: [string, string][] = [
    ["the report", existsSync(reportFile(b)) ? JSON.stringify(report(b)) : "(no report)"],
    ["the journal", JSON.stringify(journal(b))],
    ["the lines", r.err],
    ["the standard output", r.out],
    ["the status", status(b).out],
  ];
  for (const [where, text] of kept) for (const secret of SECRETS) expect([what, where, secret, text.includes(secret)]).toEqual([what, where, secret, false]);
}

describe("adw live: the reporting of a job of a model while its provider runs", () => {
  test("a job of GLM: its start is said while the provider runs, then its first output and its end; the standard output is as it was; the report and the journal hold no text", () => {
    const b = box();
    const r = started(b, GLM, PRINT);
    expect([r.code, r.out]).toEqual([0, expect.stringContaining("is DONE: 4 of 4 steps")]);
    // The standard output: the protocol of before, line for line, in its order, and not one line of the report.
    expect(r.out).not.toContain("live:");
    const order = ["step 1 of 4: `research`", "route glm-auto; glm/glm-5.4", "reserved as record 1 (1 call, 1200000 ms, 100000 tokens), then started: the child is pid ", "research.1 ended with exit code 0", "step 2 of 4: `fix`", "fix.1 ended with exit code 0", "step 3 of 4: `verify`", "step 4 of 4: `review`", "review.1 ended with exit code 0", "is DONE: 4 of 4 steps"];
    const places = order.map((l) => r.out.indexOf(l));
    expect(places.every((p) => p >= 0)).toBe(true);
    expect([...places].sort((x, y) => x - y)).toEqual(places);
    // The error output: what was seen of each job, as it was seen. Three jobs, three times: the
    // start (with what was asked), the first output when a look saw it apart from the end, the end.
    for (const request of ["research.1", "fix.1", "review.1"]) {
      const lines = liveLines(r, request);
      expect([3, 4].includes(lines.length)).toBe(true); // the start, the first output when a look saw it apart, the end
      const role = request === "fix.1" ? "build" : "review";
      expect(lines[0]).toMatch(new RegExp("^live: `" + request + "` \\d\\d:\\d\\d:\\d\\d: the provider is pid \\d+ \\(glm, glm-5\\.4; role " + role + "\\), started \\d\\d:\\d\\d:\\d\\d in " + b.real + "\\.adw-aaaaaaaa; its deadline is \\d\\d:\\d\\d:\\d\\d \\(20 min after the stage began it\\) — a living pid says nothing of its progress; the provider reports no events and no usage while it runs \\(one answer at its end\\)$"));
      expect(lines[1]).toMatch(new RegExp("^live: `" + request + "` \\d\\d:\\d\\d:\\d\\d: the provider wrote its first output, " + DUR + " after its start$"));
      if (lines.length === 4) expect(lines[2]).toMatch(new RegExp("^live: `" + request + "` \\d\\d:\\d\\d:\\d\\d: the provider wrote its first output, " + DUR + " after its start$"));
      expect(lines.at(-1)).toMatch(new RegExp("^live: `" + request + "` \\d\\d:\\d\\d:\\d\\d: the provider ended with exit code 0 after " + DUR + "$"));
    }
    // The report of the first job: what was asked, the provider, its deadline, its end. Private.
    const rep = report(b);
    expect([rep.v, rep.stage, rep.role, rep.model, rep.worktree, rep.state]).toEqual([1, "glm", "review", "glm-5.4", b.real + ".adw-aaaaaaaa", "over"]);
    expect([rep.provider.state, rep.provider.exitCode, rep.provider.signal, rep.endedByDeadline, rep.events]).toEqual(["exited", 0, "", false, null]);
    expect(rep.provider.pid).toBeGreaterThan(0);
    expect(rep.stagePid).toBeGreaterThan(0);
    // The deadline as it was asked; a warning on its error output, then its one answer; then its end.
    expect([rep.deadlineAt - rep.startedAt, rep.output.firstAt > rep.startedAt, rep.output.errorBytes > 0, rep.output.bytes > 0, rep.provider.exitedAt >= rep.output.firstAt]).toEqual([1200000, true, true, true, true]);
    expect(rep.privacy).toContain("no prompt, no answer");
    expect(mode(reportFile(b))).toBe(0o600);
    expect(mode(b.research)).toBe(0o700); // the folder of the job is for its owner alone, as before
    // The journal of the run: one record by change, and nothing else.
    const j = journal(b);
    expect(j.map((e) => e.request + " " + e.event)).toEqual(["research.1 started", "research.1 first-output", "research.1 over", "fix.1 started", "fix.1 first-output", "fix.1 over", "review.1 started", "review.1 first-output", "review.1 over"]);
    expect(Object.keys(j[0]!).sort()).toEqual(["at", "deadlineAt", "event", "events", "model", "providerPid", "providerStartedAt", "request", "role", "stage", "stagePid", "worktree"]);
    expect(Object.keys(j[2]!).sort()).toEqual(["at", "byDeadline", "bytes", "event", "exitCode", "firstOutputAt", "request", "signal", "stoppedBy"]);
    expect([j[2]!.stoppedBy, j[2]!.byDeadline]).toEqual(["", false]); // it ended by itself: neither its deadline nor a limit of tokens ended it
    noSecret(b, r, "a job of GLM");
    // Over: the status says so, and knows nothing open.
    const done = JSON.parse(status(b, ["--json"]).out);
    expect([done.live, done.state, done.steps.length]).toEqual([null, "done", 4]);
    expect(status(b).out).toContain("1. research  ok  research.1  exit 0");
    expect(status(b).out).not.toContain("now ");
  }, 60_000);

  test("the status while the provider runs: the role, the model, the worktree, the pid of the provider, its age and its deadline; after the end, the exit code", async () => {
    const b = box();
    const flow = Bun.spawn({
      cmd: ["bun", BUNDLE, "flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "research", "--input", "the count is one short", "--calls", "3", "--time-ms", "7200000", "--tokens", "100000", "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", ...GLM, ...PRINT],
      cwd: ROOT,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, ...GIT, ADW_TEST_HOOKS: "1", ADW_TEST_IDS: ids(b).join(","), FAKE_CLAUDE_SCENARIO: "slow", FAKE_CLAUDE_REPORTS: "glm-5.4", FAKE_CLAUDE_SLOW_MS: "2500" },
    });
    // The report appears when the stage starts its provider.
    let tries = 0;
    while (!existsSync(reportFile(b)) && tries < 400 && flow.exitCode === null) { await Bun.sleep(25); tries++; }
    const seen = status(b);
    const asText = status(b, ["--json"]);
    const flowOut = (await new Response(flow.stderr).text()) + (await new Response(flow.stdout).text());
    const code = await flow.exited;
    expect([code, seen.code, asText.code]).toEqual([0, 0, 0]);
    const rep = report(b);
    const text = seen.out;
    expect(text).toMatch(/^now \d\d:\d\d:\d\d: `research\.1` is open \(role review; glm glm-5\.4\)$/m);
    expect(text).toMatch(/^  \d\d:\d\d:\d\d: the stage started \(pid \d+\)$/m);
    expect(text).toContain("  asked: role review; glm glm-5.4; in the worktree " + b.real + ".adw-aaaaaaaa; the deadline of the provider is ");
    expect(text).toMatch(/; the deadline of the provider is \d\d:\d\d:\d\d \(in (19|1[45]) min( \d+ s)?\)$/m); // the 20 minutes of a job by default
    expect(text).toMatch(new RegExp("^  the provider is pid " + rep.provider.pid + ", looked at " + DUR + " ago: alive " + DUR + " — a living pid says nothing of its progress$", "m"));
    expect(text).toContain("  it wrote nothing yet"); // its first output comes 2.5 s after its start
    expect(text).toContain("  the provider reports no events while it runs (one answer at its end)");
    expect(text).toContain("  the report holds pids, times, sizes and the KINDS of the events of a provider: no prompt, no answer, no text of an output: " + realpathSync(reportFile(b)) + " (private)"); // the path as the stage names it
    const asJson = JSON.parse(asText.out);
    expect(asJson.live).toMatchObject({ request: "research.1", state: "running", providerPid: rep.provider.pid, endedByDeadline: false, events: null });
    expect(asJson.live.deadlineAt - asJson.live.stageStartedAt).toBe(1200000); // the deadline of a job as the stage was given it (20 minutes by default)
    expect([asJson.steps[0].state, asJson.v, asJson.workspace, asJson.run]).toEqual(["open", 1, b.ws, b.run]); // the fields of before are as they were
    expect(flowOut).toContain("live: `research.1` "); // and the controller said it as it ran
    // The end: the exit code and the time are the step's, as before; nothing is open any more.
    expect(status(b).out).toContain("1. research  ok  research.1  exit 0");
    expect(JSON.parse(status(b, ["--json"]).out).live).toBe(null);
    expect(report(b)).toMatchObject({ state: "over", provider: { pid: rep.provider.pid, state: "exited", exitCode: 0 } });
    noSecret(b, { ...seen, err: seen.err + flowOut }, "the status while it runs");
  }, 60_000);

  test("a job of Codex reports the KINDS of the events of its provider as they come; a line that is not an event is counted and dropped; no text is kept", () => {
    const b = box();
    const r = started(b, CODEX, ["--deadline-ms", "120000"], { FAKE_CODEX_JOB: "slow" });
    expect([r.code, r.out]).toEqual([0, expect.stringContaining("is DONE: 4 of 4 steps")]);
    const lines = liveLines(r, "research.1");
    expect([7, 8].includes(lines.length)).toBe(true); // the start, five kinds, the end, and the first output when a look saw it apart
    expect(lines[0]).toMatch(/^live: `research\.1` \d\d:\d\d:\d\d: the provider is pid \d+ \(codex, gpt-fake; role review\), started \d\d:\d\d:\d\d in .*; its deadline is \d\d:\d\d:\d\d \(2 min after the stage began it\) — a living pid says nothing of its progress; its usage is known at its end only \(the provider reports none while it runs\)$/);
    // Each kind is named once, in the order it first came; the count never goes back.
    const kinds = lines.slice(1, -1).filter((l) => l.includes("first event of the kind"));
    expect(kinds.map(kindOf)).toEqual(["thread.started", "turn.started", "item.completed:command_execution", "item.completed:agent_message", "turn.completed"]);
    const soFar = kinds.map((l) => Number(/\((\d+) so far\)$/.exec(l)?.[1]));
    expect(soFar).toEqual([...soFar].sort((x, y) => x - y));
    expect(lines.slice(1, -1).filter((l) => l.includes("wrote its first output")).length).toBeLessThanOrEqual(1);
    expect(lines.at(-1)).toMatch(new RegExp("^live: `research\\.1` \\d\\d:\\d\\d:\\d\\d: the provider ended with exit code 0 after " + DUR + "$"));
    // The line that is not JSON and the event whose type is not a name: counted, dropped, never named.
    expect(r.err).not.toContain("WEIRD");
    const e = report(b).events;
    expect([e.count, e.rejected, e.byKind.map((k: any) => k.kind)]).toEqual([5, 2, ["thread.started", "turn.started", "item.completed:command_execution", "item.completed:agent_message", "turn.completed"]]);
    expect([e.lastKind, e.firstAt >= report(b).provider.startedAt, e.lastAt >= e.firstAt]).toEqual(["turn.completed", true, true]);
    expect(r.out).not.toContain("live:");
    noSecret(b, r, "a job of Codex");
    expect(status(b).out).toContain("1. research  ok  research.1  exit 0");
  }, 60_000);

  test("the bound of a report: more kinds of events than it keeps apart are `other`; each kind is named once", () => {
    const b = box();
    const r = cmd(
      ["flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "research", "--input", "x", "--calls", "3", "--time-ms", "7200000", "--tokens", "100000", "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", ...CODEX],
      { ...ENV, FAKE_CODEX_JOB: "kinds" },
      ids(b),
    );
    expect([r.code, r.out]).toEqual([0, expect.stringContaining("is DONE")]);
    const e = report(b).events;
    // 23 events: thread.started, turn.started, twenty `kind<n>` and turn.completed. Sixteen kinds
    // apart (the last is `other`: 7 events), and each event counted once.
    expect([e.count, e.rejected, e.byKind.length, e.byKind.at(-1)]).toEqual([23, 0, 17, { kind: "other", n: 7 }]);
    expect(liveLines(r, "research.1").filter((l) => l.includes("first event of the kind")).length).toBe(17); // a kind is named once: sixteen and `other`
    noSecret(b, r, "twenty kinds");
  }, 60_000);

  test("with --max-tokens a job of GLM runs in the stream: its start says how it is bounded and when; the usage of each call is said as the call ends (a lower bound: in the lines, the status and the journal); its end is as before", async () => {
    const b = box();
    // The stand-in writes what the real CLI wrote on 2026-12-16: the raw events of the API, the usage of a call in the event that ends it; then its answer after 2.5 s.
    const flow = Bun.spawn({
      cmd: ["bun", BUNDLE, "flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "research", "--input", "the count is one short", "--calls", "3", "--time-ms", "7200000", "--tokens", "100000", "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", ...GLM, "--max-tokens", "100000"],
      cwd: ROOT, stdout: "pipe", stderr: "pipe",
      env: { ...process.env, ...GIT, ADW_TEST_HOOKS: "1", ADW_TEST_IDS: ids(b).join(","), ADW_LIVE_STILL_MS: "300", FAKE_CLAUDE_SCENARIO: "slow", FAKE_CLAUDE_REPORTS: "glm-5.4", FAKE_CLAUDE_SLOW_MS: "2500" },
    });
    // The report appears when the stage starts its provider; the two calls come in the first 400 ms, the answer not before 2.5 s.
    let tries = 0;
    while (!existsSync(reportFile(b)) && tries < 400 && flow.exitCode === null) { await Bun.sleep(25); tries++; }
    await Bun.sleep(900);
    const seen = status(b);
    const asJson = JSON.parse(status(b, ["--json"]).out);
    const flowOut = (await new Response(flow.stderr).text()) + (await new Response(flow.stdout).text());
    expect(await flow.exited).toBe(0);

    // The start: what was asked of the provider — the stream, and the limit (100000 tokens, by --max-tokens: what remains of the allowance), and when
    const lines = liveLines({ ...seen, err: flowOut }, "research.1");
    expect(lines[0]).toMatch(/^live: `research\.1` \d\d:\d\d:\d\d: the provider is pid \d+ \(glm, glm-5\.4; role review\), started \d\d:\d\d:\d\d in .*\.adw-aaaaaaaa; its deadline is \d\d:\d\d:\d\d \(20 min after the stage began it\) — a living pid says nothing of its progress; its usage is counted as the provider reports it \(a lower bound\), and the job ends at 100000 tokens when it reports that many$/);
    // The usage of a call, as the call ends: said when it is first seen (a line and a record), never as more than what came whole
    const said = lines.filter((l) => l.includes(": the provider reports at least "));
    expect(said.length).toBeGreaterThanOrEqual(1);
    expect(said[0]).toMatch(/^live: `research\.1` \d\d:\d\d:\d\d: the provider reports at least (360|650) tokens so far \(0 % of its limit of 100000\) — what came whole is counted; the turn in flight is not$/);
    const j = journal(b).filter((e) => e.request === "research.1");
    const usage = j.filter((e) => e.event === "usage");
    expect(usage.length).toBe(said.length);
    expect(usage.map((e) => e.tokensSoFar).every((n) => n === 360 || n === 650)).toBe(true);
    expect(usage.every((e) => e.limit === 100000)).toBe(true);
    expect(usage.map((e) => e.tokensSoFar)).toEqual([...usage.map((e) => e.tokensSoFar)].sort((x, y) => x - y)); // never back
    expect(j[0]!.event).toBe("started");
    // A call ending is named as it comes: the raw event that ends it
    expect(lines.some((l) => /: the provider's first event of the kind `stream_event\/message_delta` \(\d+ so far\)$/.test(l))).toBe(true);
    expect(lines.some((l) => l.includes("ended with no usage"))).toBe(false); // this provider reports the usage of each call
    // The status while the provider runs: the same count, as a lower bound, and what it is of its limit
    expect(seen.out).toContain("  it reports at least 650 tokens so far (0 % of its limit of 100000) — what came whole is counted; the turn in flight is not");
    expect(asJson.live).toMatchObject({ request: "research.1", state: "running", stoppedBy: "", usage: { tokensSoFar: 650, messages: 2, unmetered: 0, limit: 100000 } });
    // While nothing changes: the state again (the hook of a test makes the minute short), with the usage said again
    for (const line of lines.filter((l) => l.includes(": the provider is still running, "))) {
      expect(line).toMatch(/^live: `research\.1` \d\d:\d\d:\d\d: the provider is still running, (under 1 s|[0-9]+ s) after its start; it has written \d+ bytes so far and \d+ event\(s\); it reports at least 650 tokens so far \(0 % of its limit\) — a living pid says nothing of its progress; its deadline is \d\d:\d\d:\d\d \(in (19|1[45]) min( \d+ s)?\)$/);
    }
    // The end: as before — the exit code in the line and in the status; the record says what ended it (neither of the two)
    expect(lines.at(-1)).toMatch(/^live: `research\.1` \d\d:\d\d:\d\d: the provider ended with exit code 0 after [0-9]+ s$/);
    expect(j.at(-1)).toMatchObject({ event: "over", exitCode: 0, byDeadline: false, stoppedBy: "" });
    expect(status(b).out).toContain("1. research  ok  research.1  exit 0");
    expect(flowOut).toContain("it reported 650 tokens"); // the usage of the answer at the end: the one of before, exact
    expect(flowOut).not.toContain("did NOT hold"); // 650 of a limit of 100000: the job stayed under it
    noSecret(b, { ...seen, err: seen.err + flowOut }, "the stream by --max-tokens");
  }, 60_000);

  test("PRINT MODE by --no-token-limit: the CLI answers once, at its end, as before; the saying of the job says that none was asked", () => {
    const b = box();
    // a recipe of one step; the stand-in answers after 300 ms
    const r = cmd(
      ["flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "research", "--input", "the count is one short", "--calls", "3", "--time-ms", "7200000", "--tokens", "100000", "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", ...GLM, ...PRINT],
      { ...ENV, FAKE_CLAUDE_SLOW_MS: "300" },
      ids(b),
    );
    expect(r.code).toBe(0);
    // before the launch
    expect(r.out).toContain("no limit of tokens in flight: none was asked (--no-token-limit); the provider answers once, at its end, and what it reports then is charged");
    expect(r.out).not.toContain("bounded in flight");
    // while it runs: one answer at its end, no event, no usage
    expect(liveLines(r, "research.1")[0]).toMatch(/ — a living pid says nothing of its progress; the provider reports no events and no usage while it runs \(one answer at its end\)$/);
    expect(journal(b).some((e) => e.event === "usage")).toBe(false);
    // after: nothing was metered, and the usage is the exact one of the answer
    expect(report(b).usage).toBe(null);
    expect(r.out).toContain("research.1 ended with exit code 0");
    expect(r.out).toContain("it reported 650 tokens");
  }, 60_000);

  test("the DEFAULT (the decision of the user of 2026-12-17, after the stop was seen live): a flow with an allowance of tokens asks for the stream and ends its job at what remains of the allowance; the usage of each call is said as it ends", () => {
    const b = box();
    // a recipe of one step and a task of 100000 tokens: no flag
    const r = cmd(
      ["flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "research", "--input", "the count is one short", "--calls", "3", "--time-ms", "7200000", "--tokens", "100000", "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", ...GLM],
      { ...ENV, FAKE_CLAUDE_SLOW_MS: "300" },
      ids(b),
    );
    expect(r.code).toBe(0);
    // before the launch: what ends the job, and where the number comes from
    expect(r.out).toContain("the job is bounded in flight: it ends when its provider reports 100000 tokens (what remains of the allowance of tokens of the task, at least 1 — the default; --max-tokens says another limit, --no-token-limit says none)");
    // while it runs: the stream, its usage counted, and the limit
    expect(liveLines(r, "research.1")[0]).toMatch(/ — a living pid says nothing of its progress; its usage is counted as the provider reports it \(a lower bound\), and the job ends at 100000 tokens when it reports that many$/);
    const j = journal(b).filter((e) => e.request === "research.1");
    expect(j.some((e) => e.event === "usage" && e.limit === 100000)).toBe(true);
    expect(j.at(-1)).toMatchObject({ event: "over", exitCode: 0, stoppedBy: "" }); // 650 of 100000: the job stayed under it
    // after: what was metered while it ran is what its answer says (650), and the usage is the exact one of the answer
    expect(report(b).usage).toEqual({ tokens: 650, messages: 2, unmetered: 0, limit: 100000 });
    expect(r.out).toContain("research.1 ended with exit code 0");
    expect(r.out).toContain("it reported 650 tokens");
    expect(r.out).not.toContain("did NOT hold");
  }, 60_000);

  test("the deadline ends a provider: said so, in the line, in the report, in the record; the exit code is the one of before", () => {
    const b = box();
    // The stand-in writes a warning after 600 ms and answers after 1200: the deadline ends it between.
    const r = started(b, GLM, [...PRINT, "--deadline-ms", "700"]);
    expect([r.code, r.out]).toEqual([1, expect.stringContaining("BLOCKED at step 1 of 4: `research` failed (exit code 124)")]);
    const lines = liveLines(r, "research.1");
    expect(lines[0]).toMatch(/^live: `research\.1` \d\d:\d\d:\d\d: the provider is pid \d+ \(glm, glm-5\.4; role review\), started \d\d:\d\d:\d\d in .*; its deadline is \d\d:\d\d:\d\d \(under 1 s after the stage began it\) — a living pid says nothing of its progress; the provider reports no events and no usage while it runs \(one answer at its end\)$/);
    expect(lines.at(-1)).toMatch(/^live: `research\.1` \d\d:\d\d:\d\d: the provider ended with exit code 124 after under 1 s — its deadline ended it \(SIGTERM\)$/);
    const rep = report(b);
    expect([rep.state, rep.endedByDeadline, rep.provider.state, rep.provider.exitCode, rep.provider.signal, rep.deadlineAt - rep.startedAt]).toEqual(["over", true, "exited", 124, "SIGTERM", 700]);
    // The engine asked the research again twice, by itself (SPEC-886): each try was ended the same way, and said the same way.
    const overs = journal(b).filter((e) => e.event === "over");
    expect(overs.map((e) => e.request)).toEqual(["research.1", "research.2", "research.3"]);
    for (const e of overs) expect(e).toMatchObject({ event: "over", exitCode: 124, byDeadline: true, signal: "SIGTERM" });
    expect(status(b).out).toContain("1. research  failed  research.3  exit 124"); // the exit, where it always was
  }, 60_000);

  test("a report that stops: the status says so after five seconds — the provider may be blocked, or its reporter gone; it does not say the job is dead", async () => {
    const b = box();
    // The hook of a test (ADW_TEST_NO_REPORT=2): the stage writes its report once, at its first look,
    // and never again, while its provider runs on (10 s).
    const flow = Bun.spawn({
      cmd: ["bun", BUNDLE, "flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "research", "--input", "the count is one short", "--calls", "3", "--time-ms", "7200000", "--tokens", "100000", "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", ...GLM],
      cwd: ROOT,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, ...GIT, ADW_TEST_HOOKS: "1", ADW_TEST_IDS: ids(b).join(","), ADW_TEST_NO_REPORT: "2", FAKE_CLAUDE_SCENARIO: "slow", FAKE_CLAUDE_REPORTS: "glm-5.4", FAKE_CLAUDE_SLOW_MS: "5000" },
    });
    let tries = 0;
    while (!existsSync(reportFile(b)) && tries < 400 && flow.exitCode === null) { await Bun.sleep(25); tries++; }
    await Bun.sleep(5600);
    const seen = status(b);
    const asJson = JSON.parse(status(b, ["--json"]).out);
    const code = await flow.exited;
    expect([code, seen.code]).toEqual([0, 0]); // the job itself ended well: the report said nothing of it for a while
    const rep = report(b);
    expect(seen.out).toMatch(new RegExp("^  NO LOOK FOR [56] s: the stage that reports the provider \\(pid " + rep.stagePid + "\\) wrote nothing since \\d\\d:\\d\\d:\\d\\d — the provider \\(pid " + rep.provider.pid + "\\) may be blocked, or its reporter gone$", "m"));
    expect(seen.out).not.toContain("says nothing of its progress"); // that line is for a report that is looked at
    expect(asJson.live).toMatchObject({ request: "research.1", state: "running", providerPid: rep.provider.pid, endedByDeadline: false });
    expect(asJson.live.lookAgeMs).toBeGreaterThanOrEqual(5000);
  }, 60_000);

  test("a provider that cannot be found: said as never started; the exit code is the one of before", () => {
    const b = box();
    const r = started(b, ["--route", "glm-auto", "--glm", join(b.folder, "not-there", "claude")]);
    expect([r.code, r.out]).toEqual([1, expect.stringContaining("failed (exit code 127)")]);
    expect(liveLines(r, "research.1")).toEqual([expect.stringMatching(/^live: `research\.1` \d\d:\d\d:\d\d: the provider never started: the stage answers with exit code 127$/)]);
    expect(report(b)).toMatchObject({ state: "over", provider: { pid: 0, state: "never started", exitCode: 127 } });
    expect(journal(b).map((e) => e.event)).toEqual(["never-started"]);
  }, 60_000);

  test("a stage that reports nothing: said once, after a wait — the wrapper is alive, and that says nothing of the provider; the run goes on as before", () => {
    const b = box();
    // The hook of a test: the stages keep no report (ADW_TEST_HOOKS=1 and ADW_TEST_NO_REPORT=1), and
    // the controller waits 400 ms before it says so (ADW_LIVE_CONFIRM_MS).
    const r = started(b, GLM, [], { ADW_LIVE_CONFIRM_MS: "400", ADW_TEST_NO_REPORT: "1" });
    expect([r.code, r.out]).toEqual([0, expect.stringContaining("is DONE: 4 of 4 steps")]); // the job itself is as it was
    expect(existsSync(reportFile(b))).toBe(false);
    for (const request of ["research.1", "fix.1", "review.1"]) {
      const lines = liveLines(r, request);
      expect(lines.length).toBe(1);
      expect(lines[0]).toMatch(new RegExp("^live: `" + request + "` \\d\\d:\\d\\d:\\d\\d: " + DUR + " after the start the stage has reported nothing: the wrapper \\(pid \\d+\\) is alive, and that says nothing of the provider$"));
    }
    expect(journal(b).map((e) => e.request + " " + e.event)).toEqual(["research.1 unconfirmed", "fix.1 unconfirmed", "review.1 unconfirmed"]);
    noSecret(b, r, "no report");
  }, 60_000);

  test("a check reports nothing: no line, no record; and the JSON of the status keeps every field it had, and gains `live`", () => {
    const b = box();
    const r = started(b, GLM);
    expect(r.code).toBe(0);
    expect(liveLines(r, "verify.1")).toEqual([]); // the check of the recipe: only its receipt says how it ended
    expect(journal(b).some((e) => e.request === "verify.1")).toBe(false);
    expect(existsSync(reportFile(b, "verify"))).toBe(false);
    const asJson = JSON.parse(status(b, ["--json"]).out);
    // (RFC-056, 2026-12-14: the status gains `budget`: what the task allowed, what is used, whether an allowance is passed)
    // (SPEC-560, 2026-12-20: the status gains `proof`, where the proof of the step that writes stands, and `research`, what the research holds)
    // (SPEC-560, round 5: `rule` and `way` of the block of the run, null when nothing blocks it)
    // (SPEC-886, 2026-12-25: `again`, every asking again of the engine, and `jobDeadline`, the deadline of the jobs of the run)
    expect(Object.keys(asJson).sort()).toEqual(["again", "base", "budget", "current", "docs", "jobDeadline", "live", "loop", "proof", "recipe", "research", "rule", "run", "state", "steps", "v", "way", "workspace", "worktree"]);
  }, 60_000);
  test("a job that runs long and writes nothing is not left in silence: each minute its state is said again — still running, how long, how much written; a state, never a proof of progress", () => {
    const b = box();
    // The hook of a test makes the minute short (ADW_LIVE_STILL_MS); the stand-in takes 1.5 s and writes at its end.
    const r = started(b, GLM, PRINT, { ADW_LIVE_STILL_MS: "300", FAKE_CLAUDE_SLOW_MS: "1500" });
    expect(r.code).toBe(0);
    const still = liveLines(r, "research.1").filter((l) => l.includes(": the provider is still running, "));
    expect(still.length).toBeGreaterThanOrEqual(2); // said again while nothing changes
    // and bounded: never two nearer than the interval, and none after the end
    const stillAt = journal(b).filter((e) => e.request === "research.1" && e.event === "still").map((e) => e.at);
    expect(stillAt.length).toBe(still.length);
    for (let i = 1; i < stillAt.length; i++) expect(stillAt[i]! - stillAt[i - 1]!).toBeGreaterThanOrEqual(290);
    for (const line of still) {
      expect(line).toMatch(new RegExp("^live: `research\.1` \\d\\d:\\d\\d:\\d\\d: the provider is still running, " + DUR + " after its start; it has written 0 bytes so far and no event \\(the provider reports none while it runs\\) — a living pid says nothing of its progress; its deadline is \\d\\d:\\d\\d:\\d\\d \\(in " + DUR + "\\)$"));
    }
    // the order of what is said: the start, the states again, the first output, the end
    expect(journal(b).filter((e) => e.request === "research.1").map((e) => e.event).slice(0, 2)).toEqual(["started", "still"]);
    expect(journal(b).filter((e) => e.request === "research.1" && e.event === "still").at(-1)).toMatchObject({ providerPid: expect.any(Number), bytes: 0, runningMs: expect.any(Number) });
    expect(journal(b).filter((e) => e.request === "research.1").map((e) => e.event).at(-1)).toBe("over");
    noSecret(b, r, "a long job");
  }, 60_000);

  test("by default nothing is said again inside a minute: a short job says its start and its end only", () => {
    const b = box();
    const r = started(b, GLM, PRINT, { FAKE_CLAUDE_SLOW_MS: "2500" }); // ADW_TEST_HOOKS is set by the ids of the run, ADW_LIVE_STILL_MS is not
    expect(r.code).toBe(0);
    expect(liveLines(r, "research.1").some((l) => l.includes("is still running"))).toBe(false);
    expect(journal(b).some((e) => e.event === "still")).toBe(false);
  }, 60_000);
});

