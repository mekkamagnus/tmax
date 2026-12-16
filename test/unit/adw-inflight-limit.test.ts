// adw-inflight-limit.test.ts — the limit of tokens IN FLIGHT (RFC-056, 2026-12-14).
//
//   bun adws/engine/bundle/adw-gate.js glm … [--max-tokens <n>] [--stream-usage]
//   bun adws/engine/bundle/adw-gate.js task job … [--max-tokens <n>]
//   bun adws/engine/bundle/adw-gate.js flow start … [--max-tokens <n>]
//
// A job of a model could use many times its reservation before anybody knew (the run
// ebd9055c/229880c5 reserved 100,000 tokens for a build that reported 27,588,752). Now the CLI
// of the provider is asked for its stream of events: of each message of the assistant the counts
// of its usage are kept while the job runs, and the job is ended when they reach a limit. What
// the provider reports WHILE it runs is its own saying — a lower bound: the turn in flight, and
// a message whose usage cannot be read, are not in it — so the limit is not a hard cap; the
// answer at the end stays the authority on the usage of a whole job, and a job that is stopped
// settles with what was reported, said as a lower bound.
//
// The providers are stand-ins (adws/engine/fixtures): the one of GLM answers with a stream when
// it is started with `--output-format stream-json`, as the real CLI does; its scenario
// `stream-flood` reports messages for ever. No model is called. The real CLI was not run with a
// model here either: its format was read in the binary of the installed version (2.1.329) — the
// object `result`, the message `assistant` with its `usage`, and the refusal of `stream-json`
// without `--verbose`.
//
// WHAT THE REAL CLI REPORTS, MEASURED TWICE (CLI 2.1.329 on glm-5.4; the recordings are kept as
// fixtures of shapes and replayed in `adw-stream-recorded.test.ts`):
//   2026-12-15 — asked for `stream-json` alone: the usage of EVERY summarized message says 0, and
//                `"type":"result"` comes thousands of characters into the last line.
//   2026-12-16 — asked WITH `--include-partial-messages`: the raw events of the API come too, and
//                the usage of a call is in its `message_delta`, the event that ENDS the call.
// The stand-in does the same, and the stage asks the real CLI as it was asked on 2026-12-16. So
// a limit is held on what the provider itself reports, call by call; the call in flight is not
// in it: a bound, not a hard cap.
// The limit was OPT-IN from 2026-12-15; it is ON BY DEFAULT since 2026-12-17 (the decision of the user,
// "On after the live stop": the stop was seen on the real CLI that day): a job of GLM asks for the stream,
// and a task with an allowance of tokens holds what remains of it. `--max-tokens` says another limit;
// `--no-token-limit` says that none is asked and no stream either. The flood (`stream-flood`) reports a
// call at a time.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FX = join(ROOT, "adws", "engine", "fixtures", "glm");
const FAKE = join(FX, "fake-claude");
const FAKE_CODEX = join(ROOT, "adws", "engine", "fixtures", "quota", "fake-codex");
const PROMPT = join(FX, "prompt.txt");
const MON_1359 = 1797094740000; // a Monday, 13:59 in Shanghai: glm-auto takes glm-5.4
const SECRET = "SECRET-STREAM-MARKER-7d3b";
const ANSWER = "ANSWER-MARKER-9c1e";
const GIT = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t", GIT_CONFIG_NOSYSTEM: "1" };
const privateFolders: string[] = [];
const defaultAgentsBefore = readdirSync(join(ROOT, "agents")).sort().join("\n");
afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
  if (readdirSync(join(ROOT, "agents")).sort().join("\n") !== defaultAgentsBefore) throw new Error(`LEAK: something was written under ${join(ROOT, "agents")}`);
});

type Run = { code: number | null; out: string; err: string; all: string; ms: number };
type Box = { folder: string; agents: string; cwd: string; out: string; launches: string };

function cmd(args: string[], env: Record<string, string> = {}, cwd = ROOT): Run {
  const started = performance.now();
  const r = Bun.spawnSync(["bun", BUNDLE, ...args], { cwd, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...GIT, ...env } });
  const out = r.stdout.toString();
  const err = r.stderr.toString();
  return { code: r.exitCode, out, err, all: out + err, ms: Math.round(performance.now() - started) };
}
function sandbox(): Box {
  const folder = mkdtempSync(join(tmpdir(), "adw-inflight."));
  privateFolders.push(folder);
  const agents = join(folder, "agents");
  mkdirSync(agents);
  mkdirSync(join(folder, "cwd"));
  return { folder, agents, cwd: join(folder, "cwd"), out: join(folder, "job"), launches: join(folder, "launches.txt") };
}
/** The stage of GLM by itself, with the stand-in. LIMIT below 0: no flag. */
function stage(b: Box, limit: number, env: Record<string, string> = {}, name = "job", extra: string[] = []): Run & { out: string; usage: string } {
  const out = join(b.folder, name);
  const usage = join(b.folder, `${name}.usage.json`);
  const run = cmd(
    ["glm", "--prompt", PROMPT, "--out", out, "--settings", join(FX, "settings.json"), "--provider", FAKE, "--cwd", b.cwd, "--deadline-ms", "20000", ...(limit >= 0 ? ["--max-tokens", String(limit)] : []), ...extra],
    { FAKE_CLAUDE_REPORTS: "glm-fake", ADW_TASK_USAGE: usage, ...env },
  );
  return { ...run, out, usage };
}
const json = (path: string): any => JSON.parse(readFileSync(path, "utf8"));
const linesOf = (path: string): string[] => readFileSync(path, "utf8").split("\n").filter((l) => l !== "");

const ASKED = [
  "--question", "the row of #412 takes its date from UTC", "--reason", "the fix is one file; the tests run outside the model", "--scope", "test/unit/buffer-default-directory.test.ts",
  "--expect", "the row takes the date the command takes", "--stop", "when the one row is changed, or the deadline", "--estimate-ms", "60000", "--estimate-tokens", "100",
] as const;
const opened = (b: Box, tokens: number): Run => cmd(["task", "open", "--id", "t1", "--agents-dir", b.agents, "--calls", "6", "--time-ms", "600000", "--tokens", String(tokens), "--by", "coordinator"]);
/** A job of a model through the task controls, on the route of GLM (the stand-in answers as glm-fake). */
function job(b: Box, request: string, more: string[] = [], env: Record<string, string> = {}, route = "glm-auto"): Run {
  return cmd(
    ["task", "job", "--id", "t1", "--agents-dir", b.agents, "--request", request, "--route", route, "--role", "build", ...ASKEDED(request), "--prompt", PROMPT, "--out", join(b.folder, request), "--cwd", b.cwd, "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--deadline-ms", "20000", "--codex", FAKE_CODEX, "--glm", FAKE, ...more],
    { ADW_GATE_COUNTER: b.launches, FAKE_CLAUDE_REPORTS: "glm-fake", FAKE_CLAUDE_SCENARIO: "ok", ...env },
  );
}
/** The five things a delegation names; the question names the request (a second request with the same question is refused). */
function ASKEDED(request: string): string[] {
  return ASKED.map((word, i) => (i === 1 ? `${word} (${request})` : word));
}
const taskStatus = (b: Box): any => JSON.parse(cmd(["task", "status", "--id", "t1", "--agents-dir", b.agents, "--json"]).out);
/** The flood: messages of TOKENS tokens each, STEP ms apart, for ever. */
const FLOOD = (tokens: number, step: number): Record<string, string> => ({ FAKE_CLAUDE_SCENARIO: "stream-flood", FAKE_CLAUDE_STREAM_TOKENS: String(tokens), FAKE_CLAUDE_STREAM_STEP_MS: String(step) });

describe("RFC-056: the limit of tokens in flight — the stage of GLM", () => {
  test("in the stream the answer is kept: with a limit above its usage the job succeeds, and its usage is the one of its answer; a message in two lines is counted once", () => {
    const b = sandbox();
    const r = stage(b, 7000, { FAKE_CLAUDE_STREAM_STEP_MS: "120" });
    expect(r.code).toBe(0);
    const j = json(join(r.out, "job.json"));
    expect({ status: j.status, exit: j.exit, identity: j.identity, turns: j.turns, tokens: j.tokens, maxTokens: j.maxTokens, stream: j.stream }).toEqual({ status: "success", exit: 0, identity: "confirmed: the CLI names the model `glm-fake` and no other", turns: 3, tokens: { inputTokens: 350, outputTokens: 300, cachedTokens: 200 }, maxTokens: 7000, stream: true });
    expect(json(r.usage)).toEqual({ inputTokens: 350, outputTokens: 300, cachedTokens: 200, model: "glm-fake", turns: 3 });
    const stream = linesOf(join(r.out, "stdout.json"));
    // system; a call: its message_start, two summarized lines of one message, the message_delta that carries its usage, its message_stop;
    // the result of a tool; a second call: message_start, one summarized line, message_delta, message_stop; the answer
    expect(stream.length).toBe(12);
    expect(stream.filter((l) => JSON.parse(l).event?.type === "message_delta").map((l) => JSON.parse(l).event.usage)).toEqual([
      { input_tokens: 10, output_tokens: 100, cache_read_input_tokens: 200, cache_creation_input_tokens: 50 },
      { input_tokens: 90, output_tokens: 200, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    ]); // the usage of a call is in the event that ends it, as the real CLI passes it
    expect(stream.filter((l) => JSON.parse(l).type === "assistant").every((l) => JSON.stringify(JSON.parse(l).message.usage) === JSON.stringify({ input_tokens: 0, output_tokens: 0 }))).toBe(true); // …and the summarized lines say 0
    expect(JSON.parse(stream.at(-1)!).type).toBe("result");
    expect(stream.at(-1)).toContain(ANSWER); // the answer is where it always was, private: the last line
    const report = json(join(r.out, "report.json"));
    expect(report.usage).toEqual({ tokens: 650, messages: 2, unmetered: 0, limit: 7000 }); // 360 + 290: the message in two lines once
    // the kinds named as they come: a raw event with the kind of that event
    expect({ stoppedBy: report.stoppedBy, kinds: report.events.byKind }).toEqual({
      stoppedBy: "",
      kinds: [
        { kind: "system", n: 1 }, { kind: "stream_event/message_start", n: 2 }, { kind: "assistant", n: 3 }, { kind: "stream_event/message_delta", n: 2 }, { kind: "stream_event/message_stop", n: 2 }, { kind: "user/tool_result", n: 1 }, { kind: "result", n: 1 },
      ],
    });
  }, 60_000);

  test("the limit ends the job: it is told to end, its exit is 125, its usage is what was reported (said as a lower bound), and it has no answer", () => {
    const b = sandbox();
    // 360 tokens are reported by the first message, 650 by the second: the limit is passed there.
    const r = stage(b, 400, { FAKE_CLAUDE_STREAM_STEP_MS: "300" });
    expect(r.code).toBe(125);
    const j = json(join(r.out, "job.json"));
    expect({ status: j.status, exit: j.exit, why: j.why, identity: j.identity, turns: j.turns, tokens: j.tokens }).toEqual({ status: "limit-tokens", exit: 125, why: "the job passed its limit of tokens in flight: it was told to end", identity: "not confirmed: the job was stopped before its answer", turns: 2, tokens: { inputTokens: 350, outputTokens: 300, cachedTokens: 200 } });
    expect(j.estimateNote).toBe("AT LEAST 650 tokens (2 message(s) the CLI reported): the job was stopped at its limit, and the turn in flight is not counted");
    expect(j.answerCharacters).toBe(0);
    expect(json(r.usage)).toEqual({ inputTokens: 350, outputTokens: 300, cachedTokens: 200, model: "glm-fake", turns: 2, partial: true, stopped: "token-limit" });
    const stream = linesOf(join(r.out, "stdout.json"));
    expect(stream.length).toBe(10); // the answer never came: system, the first call whole (5 lines), the result of a tool, the second call up to its message_stop
    // it was told to end as the event that carries the usage that passed the limit came: that event, or its message_stop
    expect(["message_delta", "message_stop"]).toContain(JSON.parse(stream.at(-1)!).event?.type);
    expect(JSON.parse(stream.at(-1)!).type).toBe("stream_event");
    expect(stream.find((l) => JSON.parse(l).event?.type === "message_delta" && JSON.parse(l).api_message_id === "msg_fake_2")).toBeDefined();
    expect(stream.some((l) => JSON.parse(l).type === "result")).toBe(false);
    const report = json(join(r.out, "report.json"));
    expect({ usage: report.usage, stoppedBy: report.stoppedBy, exit: report.provider.exitCode, state: report.state }).toEqual({ usage: { tokens: 650, messages: 2, unmetered: 0, limit: 400 }, stoppedBy: "token-limit", exit: 125, state: "over" });
  }, 60_000);

  test("the job ends at the limit when the provider would go on for ever: a flood of messages is stopped at the first that passes it", () => {
    const b = sandbox();
    const r = stage(b, 250, FLOOD(100, 150));
    expect(r.code).toBe(125);
    const j = json(join(r.out, "job.json"));
    expect({ status: j.status, tokens: j.tokens }).toEqual({ status: "limit-tokens", tokens: { inputTokens: 300, outputTokens: 0, cachedTokens: 0 } }); // 100, 200, 300: passed at the third
    expect(r.ms).toBeLessThan(8000); // long before its deadline of 20 s
    expect(existsSync(join(r.out, "answer.md"))).toBe(false);
  }, 60_000);

  test("a message whose usage cannot be read is counted as unmetered: the tokens said stay a lower bound", () => {
    const b = sandbox();
    const r = stage(b, 7000, { FAKE_CLAUDE_STREAM_STEP_MS: "120", FAKE_CLAUDE_STREAM_UNMETERED: "1" });
    expect(r.code).toBe(0);
    expect(json(join(r.out, "report.json")).usage).toEqual({ tokens: 650, messages: 2, unmetered: 1, limit: 7000 });
  }, 60_000);

  test("privacy: the text of the stream — an answer, what a tool returned — is in none of the records, only in the private raw output", () => {
    const b = sandbox();
    const r = stage(b, 400, { FAKE_CLAUDE_STREAM_STEP_MS: "300" });
    expect(readFileSync(join(r.out, "stdout.json"), "utf8")).toContain(SECRET); // the raw output, private (0600)
    const mode = (path: string): number => statSync(path).mode;
    for (const name of ["stdout.json", "job.json"]) expect({ name, mode: mode(join(r.out, name)) & 0o777 }).toEqual({ name, mode: 0o600 });
    const kept: [string, string][] = [["job.json", readFileSync(join(r.out, "job.json"), "utf8")], ["the usage file", readFileSync(r.usage, "utf8")], ["report.json", readFileSync(join(r.out, "report.json"), "utf8")], ["the error output", r.err]];
    for (const [where, text] of kept) {
      expect([where, text.includes(SECRET), text.includes(ANSWER)]).toEqual([where, false, false]);
    }
  }, 60_000);

  test("without a limit and without --stream-usage the CLI is asked for its one answer, as before: its usage is known at its end only", () => {
    const b = sandbox();
    const r = stage(b, -1);
    expect(r.code).toBe(0);
    const j = json(join(r.out, "job.json"));
    expect({ status: j.status, stream: j.stream, maxTokens: j.maxTokens }).toEqual({ status: "success", stream: false, maxTokens: 0 });
    expect(linesOf(join(r.out, "stdout.json")).length).toBe(1);
    expect(json(join(r.out, "report.json")).usage).toBe(null);
    expect(json(join(r.out, "report.json")).events).toBe(null);
  }, 60_000);

  test("--stream-usage on the stage alone: the stream is asked and its events named as they come, nothing is counted in flight, and no limit ends the job (a job of a task without an allowance of tokens is started so, since 2026-12-17)", () => {
    const b = sandbox();
    const r = stage(b, -1, {}, "job", ["--stream-usage"]);
    expect([r.code, r.err]).toEqual([0, ""]);
    const j = json(join(r.out, "job.json"));
    expect({ status: j.status, stream: j.stream, maxTokens: j.maxTokens, tokens: j.tokens }).toEqual({ status: "success", stream: true, maxTokens: 0, tokens: { inputTokens: 350, outputTokens: 300, cachedTokens: 200 } });
    expect(json(r.usage)).toEqual({ inputTokens: 350, outputTokens: 300, cachedTokens: 200, model: "glm-fake", turns: 3 }); // the usage is the one of its answer
    // the host meters under a limit only: with none, the events are named and nothing is counted while the job runs
    const report = json(join(r.out, "report.json"));
    expect(report.usage).toEqual({ tokens: 0, messages: 0, unmetered: 0, limit: 0 });
    expect(report.events.byKind.map((k: { kind: string }) => k.kind)).toContain("stream_event/message_delta");
    expect(JSON.parse(linesOf(join(r.out, "stdout.json")).at(-1)!).type).toBe("result");
  }, 60_000);
});

describe("RFC-056: the limit of tokens in flight — through the task controls", () => {
  test("--max-tokens is the limit held (capped at what remains of the allowance): a job stopped at it settles with the usage it reported, which passes the allowance by the tokens of one call (not a hard cap); the next request is held", () => {
    const b = sandbox();
    expect(opened(b, 550).code).toBe(0);
    // calls of 100 tokens: 600 are reported when the limit of 550 is seen to be passed
    const r = job(b, "b1", ["--max-tokens", "550"], FLOOD(100, 150));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("the job is bounded in flight: it ends when its provider reports 550 tokens (--max-tokens) — the usage of a call is known when the call ends (the raw events of its API), and the call in flight is not in it: a bound, not a hard cap; the job is bounded by its deadline too")]);
    expect(r.all).toContain("b1 ended with exit code 125");
    expect(r.all).toContain("; it reported at least 600 tokens (it was stopped at its limit of tokens in flight: a lower bound)");
    expect(r.all).toContain("; it passed its reservation of 100 tokens by 500 (6 times it)");
    expect(r.all).toContain("; the allowance of tokens of the task is passed by 50 (1.1 times it): nothing more is launched in it until the allowance is extended (task extend)");
    const s = taskStatus(b);
    expect(s.held).toBeNull(); // the settlement is not a hold: the next request is
    expect(s.attempts[0]).toMatchObject({ request: "b1", state: "settled", tokens: 600, reservedTokens: 100, exitCode: 125, reported: true }); // the reservation is the estimate; the usage is what was reported
    expect(s.usage[0]).toMatchObject({ tokensCharged: 600, tokensReported: 600, creditsKnown: null, creditsUnknown: 1 });
    // Nothing more is launched: the next request is held by the gate, as it always was.
    const next = job(b, "b2");
    expect([next.code, next.all]).toEqual([6, expect.stringContaining("limit-tokens")]);
    expect(taskStatus(b).attempts.map((x: { request: string }) => x.request)).toEqual(["b1"]); // one reservation only: the second request never reached a launch
  }, 60_000);

  test("--max-tokens smaller than the allowance is the limit held; --no-token-limit asks for no limit and no stream", () => {
    const b = sandbox();
    expect(opened(b, 50000).code).toBe(0);
    const r = job(b, "c1", ["--max-tokens", "250"], FLOOD(100, 150));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("the job is bounded in flight: it ends when its provider reports 250 tokens (--max-tokens) — the usage of a call is known when the call ends")]);
    expect(r.all).toContain("; it reported at least 300 tokens (it was stopped at its limit of tokens in flight: a lower bound)"); // a lower bound is not said as a count
    expect(r.all).not.toContain("; it reported 300 tokens");
    // the rest of the allowance is not touched by a limit nobody asked for
    // (in print mode the stand-in must name the model the route reserved, glm-5.4, as its receipt is checked against it)
    const off = job(b, "c2", ["--no-token-limit"], { FAKE_CLAUDE_REPORTS: "glm-5.4" });
    expect(off.all).toContain("; it reported 650 tokens;"); // a whole job: its count, as before
    expect([off.code, off.all]).toEqual([0, expect.stringContaining("no limit of tokens in flight: none was asked (--no-token-limit); the provider answers once, at its end, and what it reports then is charged")]);
    // the stand-in was asked without `stream-json` (its arguments are in the private record of its job): the one answer, as before
    expect(off.all).toContain("c2 ended with exit code 0");
    expect(taskStatus(b).attempts.at(-1)).toMatchObject({ request: "c2", state: "settled", tokens: 650 });
    const record = JSON.parse(readFileSync(join(b.folder, "c2", "job.json"), "utf8"));
    expect({ stream: record.stream, maxTokens: record.maxTokens, status: record.status }).toEqual({ stream: false, maxTokens: 0, status: "success" });
  }, 60_000);

  test("the DEFAULT holds what remains of the allowance (the decision of the user of 2026-12-17, after the stop was seen live): without --max-tokens the job ends at it, settles with what it reported, and the next request is held", () => {
    const b = sandbox();
    expect(opened(b, 50000).code).toBe(0);
    // calls of 30000 tokens: 60000 are reported when the limit of 50000 (all that remains) is seen to be passed
    const r = job(b, "e1", [], FLOOD(30000, 150));
    expect([r.code, r.all]).toEqual([
      1,
      expect.stringContaining(
        "the job is bounded in flight: it ends when its provider reports 50000 tokens (what remains of the allowance of tokens of the task, at least 1 — the default; --max-tokens says another limit, --no-token-limit says none)" +
          " — the usage of a call is known when the call ends (the raw events of its API), and the call in flight is not in it: a bound, not a hard cap; the job is bounded by its deadline too",
      ),
    ]);
    expect(r.all).toContain("e1 ended with exit code 125");
    expect(r.all).toContain("; it reported at least 60000 tokens (it was stopped at its limit of tokens in flight: a lower bound)");
    expect(taskStatus(b).attempts[0]).toMatchObject({ request: "e1", state: "settled", tokens: 60000, exitCode: 125, reported: true });
    expect(json(join(b.folder, "e1", "job.json"))).toMatchObject({ stream: true, maxTokens: 50000, status: "limit-tokens" });
    const next = job(b, "e2");
    expect([next.code, next.all]).toEqual([6, expect.stringContaining("limit-tokens")]);
  }, 60_000);

  test("the DEFAULT for a task WITHOUT an allowance of tokens: the stream is asked, nothing is counted in flight, and no limit ends the job; --max-tokens is then the limit, uncapped", () => {
    const b = sandbox();
    const other = (request: string, more: string[] = [], env: Record<string, string> = {}): Run =>
      cmd(
        ["task", "job", "--id", "t2", "--agents-dir", b.agents, "--request", request, "--route", "glm-auto", "--role", "build", ...ASKEDED(request), "--prompt", PROMPT, "--out", join(b.folder, request), "--cwd", b.cwd, "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--deadline-ms", "20000", "--codex", FAKE_CODEX, "--glm", FAKE, ...more],
        { ADW_GATE_COUNTER: b.launches, FAKE_CLAUDE_REPORTS: "glm-5.4", FAKE_CLAUDE_SCENARIO: "ok", ...env },
      );
    expect(cmd(["task", "open", "--id", "t2", "--agents-dir", b.agents, "--calls", "6", "--time-ms", "600000", "--by", "coordinator"]).code).toBe(0);
    const r = other("f1");
    expect([r.code, r.all]).toEqual([
      0,
      expect.stringContaining(
        "no limit of tokens in flight: the task has no allowance of tokens, and none was asked (--max-tokens not given); the stream is asked and its events are named as they come, but no usage is counted in flight — the job is bounded by its deadline, and what the provider reports at its end is charged",
      ),
    ]);
    expect(r.all).toContain("; it reported 650 tokens;"); // a whole job: its count
    expect({ ...json(join(b.folder, "f1", "job.json")), status: json(join(b.folder, "f1", "job.json")).status }).toMatchObject({ stream: true, maxTokens: 0, status: "success" });
    // the stream was asked for: its events are named (the report of the job holds their kinds); nothing is counted in flight
    const report = json(join(b.folder, "f1", "report.json"));
    expect(report.usage).toEqual({ tokens: 0, messages: 0, unmetered: 0, limit: 0 });
    expect(report.events.byKind.map((k: { kind: string }) => k.kind)).toContain("stream_event/message_delta");
    // a limit asked is the limit held, as no allowance caps it
    const asked = other("f2", ["--max-tokens", "250"], FLOOD(100, 150));
    expect([asked.code, asked.all]).toEqual([1, expect.stringContaining("the job is bounded in flight: it ends when its provider reports 250 tokens (--max-tokens) — the usage of a call is known when the call ends")]);
  }, 60_000);

  test("codex is NOT held in flight: its CLI is asked for nothing new, and the saying of the job states the limit of that — its usage is known at its end, and what it reports then is charged", () => {
    const b = sandbox();
    expect(opened(b, 50000).code).toBe(0);
    const r = job(b, "d1", [], { FAKE_CODEX_QUOTA: "ok", FAKE_CODEX_JOB: "ok" }, "codex-first");
    // What is said of the limit: the truth of what can be held, never the promise of a cap
    expect(r.all).toContain("no limit of tokens in flight for codex: its usage is known at its end only (the job is bounded by its deadline), and what it reports then is charged");
    expect(r.all).not.toContain("the job is bounded in flight");
    expect({ code: r.code, settled: taskStatus(b).attempts.at(-1) }).toMatchObject({ code: 0, settled: { request: "d1", state: "settled", provider: "codex" } });
    // and a limit asked for does nothing here: it is not a limit of codex, and the saying says so, not the limit
    const asked = job(b, "d2", ["--max-tokens", "100"], { FAKE_CODEX_QUOTA: "ok", FAKE_CODEX_JOB: "ok" }, "codex-first");
    expect(asked.all).toContain("no limit of tokens in flight for codex");
    expect(asked.all).not.toContain("ends when its provider reports 100 tokens");
  }, 60_000);
describe("RFC-056: the limit of tokens in flight — a flow", () => {
  /** A source repository with one commit. */
  function source(): { src: string } {
    const folder = mkdtempSync(join(tmpdir(), "adw-inflight-src."));
    privateFolders.push(folder);
    const src = join(folder, "src");
    mkdirSync(src);
    for (const args of [["init", "-q", "-b", "main", "."], ["add", "."], ["commit", "-q", "-m", "first"]]) {
      writeFileSync(join(src, "count.c"), "int n = 0;\n");
      const r = spawnSync("git", ["-C", src, ...args], { encoding: "utf8", env: { ...process.env, ...GIT } });
      if (r.status !== 0) throw new Error(`git ${args.join(" ")} did not work: ${r.stderr}`);
    }
    return { src };
  }
  const flowOf = (b: Box, src: string, env: Record<string, string>, more: string[] = []): Run & { folder: string } => {
    const started = performance.now();
    const r = Bun.spawnSync(["bun", BUNDLE, "flow", "start", "--repo", src, "--agents-dir", b.agents, "--recipe", "research", "--input", "the count is one short", "--calls", "3", "--time-ms", "7200000", "--tokens", "550", "--estimate-tokens", "100", "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", "--route", "glm-auto", "--glm", FAKE, ...more], {
      cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...GIT, ADW_TEST_HOOKS: "1", ADW_TEST_IDS: "11111111,aaaaaaaa", FAKE_CLAUDE_REPORTS: "glm-5.4", ...env },
    });
    const out = r.stdout.toString();
    const err = r.stderr.toString();
    return { code: r.exitCode, out, err, all: out + err, ms: Math.round(performance.now() - started), folder: b.folder };
  };

  test("a job that floods past the allowance is stopped: the controller says its usage as it grows and the stop; the flow ends with the step failed and its status says the budget; nothing of the stream is kept", () => {
    const b = sandbox();
    const { src } = source();
    const r = flowOf(b, src, FLOOD(100, 400), ["--max-tokens", "550"]);
    const runDir = join(b.agents, "11111111", "runs", "aaaaaaaa");
    // the standard output: the job is bounded, it is stopped, it settles with what was reported, and the step fails
    expect(r.out).toContain("the job is bounded in flight: it ends when its provider reports 550 tokens (--max-tokens)");
    expect(r.out).toContain("research.1 ended with exit code 125");
    expect(r.out).toContain("; the allowance of tokens of the task is passed by 50 (1.1 times it)");
    expect(r.code).toBe(1);
    expect(r.out).toContain("research");
    // the live lines on the error output: the usage at each tenth of the limit, the stop, the end by the limit
    const live = r.err.split("\n").filter((l) => l.startsWith("live: `research.1` "));
    expect(live[0]).toMatch(/^live: `research\.1` \d\d:\d\d:\d\d: the provider is pid \d+ \(glm, glm-5\.4; role review\), started \d\d:\d\d:\d\d in .*; its deadline is \d\d:\d\d:\d\d \((20|19) min( \d+ s)? after the stage began it\) — a living pid says nothing of its progress; its usage is counted as the provider reports it \(a lower bound\), and the job ends at 550 tokens when it reports that many$/);
    expect(live.find((l) => l.includes("the provider reports at least 300 tokens so far (54 % of its limit of 550)"))).toBeDefined();
    expect(live.find((l) => l.includes("the provider passed its limit of tokens (at least 600 reported): it was told to end"))).toBeDefined();
    expect(live.at(-1) ?? "").toMatch(/: the provider (passed its limit of tokens \(at least 600 reported\): it was told to end|ended with exit code 125 after .+ — its limit of tokens ended it \(SIGTERM\))$/); // it died of the signal it was sent (the stand-in has no handler of its own)
    // the journal of the run: the same, one record each; and the report of the job
    const journal = linesOf(join(runDir, "live.jsonl")).map((l) => JSON.parse(l)).filter((e) => e.request === "research.1");
    expect(journal[0]).toMatchObject({ event: "started", model: "glm-5.4", role: "review" });
    expect(journal.find((e) => e.event === "usage" && e.tokensSoFar === 300)).toMatchObject({ limit: 550 });
    expect(journal.find((e) => e.event === "stopped-at-limit")).toMatchObject({ tokensSoFar: 600 });
    const over = journal.find((e) => e.event === "over");
    expect(journal.find((e) => e.event === "over")).toMatchObject({ exitCode: 125, byDeadline: false, stoppedBy: "token-limit" });
    expect(json(join(runDir, "stages", "research", "attempt-001", "private", "report.json"))).toMatchObject({ stoppedBy: "token-limit", usage: { tokens: 600, messages: 6, limit: 550 } });
    // the status after: the step failed with the exit of the limit, its usage, the ratio to its reservation, and the budget OVER
    const status = cmd(["flow", "status", "--id", "11111111", "--run", "aaaaaaaa", "--agents-dir", b.agents]);
    expect(status.code).toBe(0);
    expect(status.out).toMatch(/^1\. research  failed  research\.1  exit 125  600 tokens, cost unknown \(6 times its reservation of 100\)/m);
    expect(status.out).toContain("  used (settled and reserved): 1 calls, ");
    expect(status.out).toContain("600 tokens; OVER the token allowance by 50 (1.1 times it)");
    expect(JSON.parse(cmd(["flow", "status", "--id", "11111111", "--run", "aaaaaaaa", "--agents-dir", b.agents, "--json"]).out).budget.tokens).toEqual({ allowance: 550, used: 600, reported: 600, estimated: 0, overBy: 50 });
    // nothing of the stream's text is in anything kept but the private raw output of the job
    for (const [where, text] of [["the standard output", r.out], ["the error output", r.err], ["the journal", readFileSync(join(runDir, "live.jsonl"), "utf8")], ["the status", status.out]] as [string, string][]) expect([where, text.includes(SECRET), text.includes(ANSWER)]).toEqual([where, false, false]);
    expect(readFileSync(join(runDir, "stages", "research", "attempt-001", "private", "stdout.json"), "utf8")).toContain(SECRET);
  }, 120_000);
});
});

