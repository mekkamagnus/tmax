// adw-stream-recorded.test.ts — what the REAL CLI of GLM wrote in a stream, replayed (RFC-056, 2026-12-15).
//
//   bun adws/engine/bundle/adw-gate.js glm … --max-tokens 50000        (the stage, with the recorded stream)
//   bun adws/engine/bundle/adw-gate.js task job …                      (through the task controls)
//   bun adws/engine/bundle/adw-gate.js flow start … --tokens 50000     (a flow)
//
// THREE live runs of the limit of tokens in flight were made (CLI 2.1.329 on glm-5.4; a read-only review of a
// repository of eleven small files; 19, 20 and 15 s), and each stream is kept as a fixture of SHAPES; the first
// two are replayed line for line through the stage. No model is called here.
//
// THE FIRST, 2026-12-15 03:44 CST (`stream-recorded-2026-12-15.jsonl`, 129 lines; asked for `stream-json` alone):
//   1. The stream says 0 in the usage of EVERY summarized message of the assistant (15 lines, 5 messages). Asked so,
//      a job reports no usage while it runs; the exact counts are in the `result` object at its end. The run used
//      125655 tokens under a limit of 50000, and nothing stopped it: the line of its end says that the limit did NOT hold.
//   2. `"type":"result"` comes 3322 characters into the last line (the object begins with `duration_api_ms`): read
//      at the head of the line only, the answer was missed — exit 2, `invalid-response`, the usage unknown.
//
// THE SECOND, 2026-12-16 19:43 CST (`stream-recorded-2026-12-16.jsonl`, 1323 lines; asked WITH
// `--include-partial-messages`, as the stage asks now): the raw events of the API come too (`stream_event` lines),
//   3. and the usage of a call is in ITS `message_delta`, the event that ends the call: 24502 + 25211 + 26058 =
//      75771 tokens, the total of the final `result`. The `message_start` and the summarized lines of the same message
//      say 0. So a limit IS held on what the provider itself reports, call by call; the call in flight is not in it.
//      The run itself had a limit of 50000 and crossed it on its last call: it ended well, with its answer (a crossing
//      on the last call is a race of milliseconds between the meter and the end of the CLI: not replayed here).
//
// THE THIRD, 2026-12-17 01:45 CST (`stream-recorded-2026-12-17.jsonl`, 1041 lines; the same review, a limit of
//   30000): the job WAS stopped by the limit on the real CLI. The first call reported 24640 tokens, the second
//   25440 (50080 together): the limit was passed there, and the job was told to end — exit 125, `limit-tokens`,
//   no answer, the third call cut. Its stream ends without a `result` object: what the calls said while the job
//   ran (AT LEAST 50080) is all that is known of its use. The line that ends the second call is the 1038th of
//   1041: replayed through the stage, the stand-in reaches the end of the stream before the next look of the
//   meter, so the STOP itself (exit 125) is not replayed from this recording: it is replayed from the second, and
//   it was seen live. What the replay shows instead is an open point (RFC-056, section 7): a provider that ends
//   by itself without an answer, after the usage it reported passed the limit.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FX = join(ROOT, "adws", "engine", "fixtures", "glm");
const FAKE = join(FX, "fake-claude");
const RECORDED_15 = join(FX, "stream-recorded-2026-12-15.jsonl");
const RECORDED_16 = join(FX, "stream-recorded-2026-12-16.jsonl");
const RECORDED_17 = join(FX, "stream-recorded-2026-12-17.jsonl");
const PROMPT = join(FX, "prompt.txt");
const MON_1359 = 1797094740000; // a Monday, 13:59 in Shanghai: glm-auto takes glm-5.4
const GIT = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t", GIT_CONFIG_NOSYSTEM: "1" };
const privateFolders: string[] = [];
const defaultAgentsBefore = readdirSync(join(ROOT, "agents")).sort().join("\n");
afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
  if (readdirSync(join(ROOT, "agents")).sort().join("\n") !== defaultAgentsBefore) throw new Error(`LEAK: something was written under ${join(ROOT, "agents")}`);
});

type Run = { code: number | null; out: string; err: string; all: string };
type Box = { folder: string; agents: string; src: string; cwd: string };

function cmd(args: string[], env: Record<string, string> = {}): Run {
  const r = Bun.spawnSync(["bun", BUNDLE, ...args], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...GIT, ...env } });
  const out = r.stdout.toString();
  const err = r.stderr.toString();
  return { code: r.exitCode, out, err, all: out + err };
}
function sandbox(): Box {
  const folder = mkdtempSync(join(tmpdir(), "adw-stream-recorded."));
  privateFolders.push(folder);
  const agents = join(folder, "agents");
  const cwd = join(folder, "cwd");
  const src = join(folder, "src");
  mkdirSync(agents);
  mkdirSync(cwd);
  mkdirSync(src);
  const git = (args: string[]) => {
    const r = spawnSync("git", ["-C", src, ...args], { encoding: "utf8", env: { ...process.env, ...GIT } });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")} did not work: ${r.stderr}`);
  };
  git(["init", "-q", "-b", "main", "."]);
  writeFileSync(join(src, "part1.c"), "int n_1 = 1;\n");
  git(["add", "."]);
  git(["commit", "-q", "-m", "first"]);
  return { folder, agents, src, cwd };
}
const json = (path: string): any => JSON.parse(readFileSync(path, "utf8"));
/** The stand-in answers with a recorded stream, line for line. */
const recorded = (file: string): Record<string, string> => ({ FAKE_CLAUDE_SCENARIO: "stream-recorded", FAKE_CLAUDE_STREAM_RECORDED: file });
const RECORDED_ENV = recorded(RECORDED_15);

const ASKED = [
  "--question", "the row of #412 takes its date from UTC", "--reason", "the fix is one file; the tests run outside the model", "--scope", "test/unit/buffer-default-directory.test.ts",
  "--expect", "the row takes the date the command takes", "--stop", "when the one row is changed, or the deadline", "--estimate-ms", "60000", "--estimate-tokens", "100",
] as const;
const asked = (request: string): string[] => ASKED.map((word, i) => (i === 1 ? `${word} (${request})` : word));

describe("RFC-056: the stream the real CLI wrote, replayed against the limit of tokens in flight", () => {
  test("the fixture is the measured one: 129 lines, the usage of every message of the assistant says 0, one result object whose type comes 3322 characters in", () => {
    const lines = readFileSync(RECORDED_15, "utf8").split("\n").filter((l) => l !== "");
    expect(lines.length).toBe(129);
    const parsed = lines.map((l) => JSON.parse(l));
    const assistant = parsed.filter((o: any) => o.type === "assistant");
    expect(assistant.length).toBe(15);
    expect(new Set(assistant.map((o: any) => o.message.id)).size).toBe(5);
    expect(assistant.every((o: any) => JSON.stringify(o.message.usage) === JSON.stringify({ input_tokens: 0, output_tokens: 0 }))).toBe(true);
    const last = lines.at(-1)!;
    expect(last.indexOf('"type":"result"')).toBeGreaterThan(3000); // 3322 in the recording: the ids are replaced here, at the same length
    expect(last.startsWith('{"duration_api_ms":')).toBe(true);
    expect(Object.keys(parsed.at(-1)).slice(0, 2)).toEqual(["duration_api_ms", "stop_reason"]);
    const u = parsed.at(-1).usage;
    expect([u.input_tokens, u.cache_creation_input_tokens, u.cache_read_input_tokens, u.output_tokens, parsed.at(-1).num_turns]).toEqual([25665, 0, 98688, 1302, 13]);
    // a fixture of shapes: no path, no session, no text of the run
    expect(lines.join("\n")).not.toMatch(/\/Users\/|\/private\/|\/var\/folders\/|tmp\.|sekael|@|https?:/);
  });

  test("the stage of GLM: the answer of the recorded stream is read (its result object, wherever its type sits); the usage is the exact one of its end; under a limit of 50000 the job is NOT stopped: the stream says 0 in every message", () => {
    const b = sandbox();
    const out = join(b.folder, "recorded");
    const usage = join(b.folder, "recorded.usage.json");
    // the limit of the live run: what remained of an allowance of 50000 tokens
    const r = cmd(
      ["glm", "--prompt", PROMPT, "--out", out, "--model", "glm-5.4", "--provider", FAKE, "--cwd", b.cwd, "--deadline-ms", "20000", "--max-tokens", "50000"],
      { ...RECORDED_ENV, ADW_TASK_USAGE: usage },
    );
    expect({ code: r.code, err: r.err }).toEqual({ code: 0, err: "" });
    const job = json(join(out, "job.json"));
    // what the live run lost (exit 2, `invalid-response`, no usage) is found again
    expect([job.status, job.exit, job.identity, job.model, job.subtype, job.turns]).toEqual(["success", 0, "confirmed: the CLI names the model `glm-5.4` and no other", "glm-5.4", "success", 13]);
    // the usage as the stage keeps it: the input WITH what was read from the cache (25665 + 98688), the output, the cached
    expect([job.stream, job.maxTokens, job.tokens]).toEqual([true, 50000, { inputTokens: 124353, outputTokens: 1302, cachedTokens: 98688 }]);
    // the answer was read: its length is the one of the recording (the stage keeps a count of it, never the text)
    expect(job.answerCharacters).toBe(1794);
    expect(Object.keys(job)).not.toContain("result");
    
    // the usage file the ledger reads: the exact counts of the end, with the dollars the CLI estimates
    const u = json(usage);
    // the input as the ledger charges it: WITH what was read from the cache (25665 + 98688); 124353 + 1302 = 125655
    expect([u.inputTokens, u.outputTokens, u.cachedTokens, u.model, u.stopped, u.partial]).toEqual([124353, 1302, 98688, "glm-5.4", undefined, undefined]);
    // what the meter saw while it ran: five messages, no token, none unreadable — so nothing stopped the job
    const rep = json(join(out, "report.json"));
    expect([rep.state, rep.stoppedBy, rep.provider.exitCode, rep.usage]).toEqual(["over", "", 0, { tokens: 0, messages: 5, unmetered: 0, limit: 50000 }]);
    expect(rep.events.byKind.map((k: any) => k.kind)).toEqual(["system", "assistant", "user/tool_result"]);
  }, 60_000);

  test("through the task controls, as the live run went: the job ends well, its limit did NOT hold (said so, with the numbers), the allowance is passed by what it used, and the next request is held", () => {
    const b = sandbox();
    expect(cmd(["task", "open", "--id", "t1", "--agents-dir", b.agents, "--calls", "3", "--time-ms", "3600000", "--tokens", "50000", "--by", "coordinator"]).code).toBe(0);
    const r = cmd(
      ["task", "job", "--id", "t1", "--agents-dir", b.agents, "--request", "r1", "--route", "glm-auto", "--role", "review", ...asked("r1"), "--prompt", PROMPT, "--max-tokens", "50000", "--out", join(b.folder, "r1"), "--cwd", b.cwd, "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--deadline-ms", "20000", "--codex", "true", "--glm", FAKE],
      RECORDED_ENV,
    );
    // before the launch: the reach of the limit is said
    expect(r.all).toContain("the job is bounded in flight: it ends when its provider reports 50000 tokens (--max-tokens) — the usage of a call is known when the call ends (the raw events of its API), and the call in flight is not in it: a bound, not a hard cap; the job is bounded by its deadline too");
    // the job ends well, with the exact usage of its end — 2.5 times its limit
    expect(r.code).toBe(0);
    expect(r.all).toContain("r1 ended with exit code 0");
    expect(r.all).toContain("; it reported 125655 tokens;");
    // and the limit is said not to have held, with the numbers
    expect(r.all).toContain("the limit of tokens in flight did NOT hold: the job reported 125655 tokens at its end, 75655 more than the limit of 50000 — the provider reported no usage while it ran, so nothing stopped it; it was bounded by its deadline only");
    expect(r.all).toContain("the allowance of tokens of the task is passed by 75655 (2.5 times it)");
    // the allowance is used: the next request is held, as it always was
    const next = cmd(["task", "job", "--id", "t1", "--agents-dir", b.agents, "--request", "r2", "--route", "glm-auto", "--role", "review", ...asked("r2"), "--prompt", PROMPT, "--out", join(b.folder, "r2"), "--cwd", b.cwd, "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--deadline-ms", "20000", "--codex", "true", "--glm", FAKE], RECORDED_ENV);
    expect([next.code, next.all]).toEqual([6, expect.stringContaining("limit-tokens")]);
    const status = JSON.parse(cmd(["task", "status", "--id", "t1", "--agents-dir", b.agents, "--json"]).out);
    expect(status.attempts.map((x: any) => [x.request, x.state, x.tokens, x.reported])).toEqual([["r1", "settled", 125655, true]]);
  }, 60_000);

  test("a flow: the step succeeds with its answer; the live lines say that the provider reports no usage while it runs and that the limit holds nothing; the status says the budget, over by what the job used", async () => {
    const b = sandbox();
    const ws = "11111111";
    const run = "aaaaaaaa";
    const flow = Bun.spawn({
      cmd: ["bun", BUNDLE, "flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "research", "--input", "read every file and say what each holds", "--calls", "3", "--time-ms", "7200000", "--tokens", "50000", "--estimate-tokens", "100", "--now-ms", String(MON_1359), "--route", "glm-auto", "--glm", FAKE, "--max-tokens", "50000"],
      cwd: ROOT, stdout: "pipe", stderr: "pipe",
      env: { ...process.env, ...GIT, ADW_TEST_HOOKS: "1", ADW_TEST_IDS: [ws, run].join(","), ...RECORDED_ENV },
    });
    const out = await new Response(flow.stdout).text();
    const err = await new Response(flow.stderr).text();
    const code = await flow.exited;
    expect({ code, done: out.includes("is DONE") }).toEqual({ code: 0, done: true });
    // the start: the job is bounded in flight, and the saying states the reach of it
    const live = err.split("\n").filter((l) => l.startsWith("live: `research.1` "));
    expect(live[0]).toMatch(/: the provider is pid \d+ \(glm, glm-5\.4; role review\), started .*; its deadline is .* \(20 min after the stage began it\) — a living pid says nothing of its progress; its usage is counted as the provider reports it \(a lower bound\), and the job ends at 50000 tokens when it reports that many$/);
    // its first message came with no usage: said once, and said what that means for the limit
    expect(live.filter((l) => /the provider's first calls? ended with no usage reported \(it reports none while a job runs\): the limit of 50000 tokens holds nothing in flight — the job is bounded by the deadline$|the provider's first calls? ended with no usage reported \(it reports none while a job runs\): the limit of 50000 tokens holds nothing in flight — the job is bounded by its deadline$/.test(l)).length).toBe(1);
    expect(live.at(-1)).toMatch(/: the provider ended with exit code 0 after .+$/);
    expect(err).not.toContain("passed its limit of tokens"); // nothing stopped it: it was never said to be stopped
    const journal = readFileSync(join(b.agents, ws, "runs", run, "live.jsonl"), "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)).filter((e: any) => e.request === "research.1");
    // one record by change: the start, the first output, the three kinds of the stream (named once each), the silent usage, the end
    expect(journal.map((e: any) => e.event)).toEqual(["started", "first-output", "event", "event", "event", "usage", "over"]);
    expect(journal.filter((e: any) => e.event === "event").map((e: any) => e.kind)).toEqual(["system", "assistant", "user/tool_result"]); // the result of a tool, not the prompt
    const silent = journal.find((e: any) => e.event === "usage");
    expect([silent.tokensSoFar, silent.limit]).toEqual([0, 50000]); // said at the first look that saw a call ended
    expect(silent.callsEnded).toBe(1); // without the raw events, how many ended is not to be known: one is said
    expect(journal.at(-1)).toMatchObject({ event: "over", exitCode: 0, byDeadline: false, stoppedBy: "" });
    // the standard output: the job ended well, its limit did not hold (said so), and the step is a success
    expect(out).toContain("research.1 ended with exit code 0");
    expect(out).toContain("the limit of tokens in flight did NOT hold: the job reported 125655 tokens at its end, 75655 more than the limit of 50000");
    const shown = cmd(["flow", "status", "--id", ws, "--run", run, "--agents-dir", b.agents, "--json"]);
    const st = JSON.parse(shown.out);
    expect([st.state, st.steps[0].state, st.steps[0].tokens, st.live]).toEqual(["done", "ok", 125655, null]);
    expect(st.budget.tokens).toEqual({ allowance: 50000, used: 125655, reported: 125655, estimated: 0, overBy: 75655 });
  }, 60_000);
});

// ── the second recording: with the raw events of the API, the usage of each call comes as the call ends ──────
const ENV_16 = recorded(RECORDED_16);
const linesOf16 = (): any[] => readFileSync(RECORDED_16, "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l));
const sumOf = (u: any): number => (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0);

describe("RFC-056: the stream the real CLI wrote WITH its raw events (2026-12-16), replayed against the limit of tokens in flight", () => {
  test("the fixture is the measured one: 1323 lines, 1260 raw events; three calls, each with its usage in the event that ends it; the same message under one id on every line; the start and the summarized lines say 0", () => {
    const parsed = linesOf16();
    expect(parsed.length).toBe(1323);
    const raw = parsed.filter((o: any) => o.type === "stream_event");
    expect(raw.length).toBe(1260);
    const kinds: Record<string, number> = {};
    for (const o of raw) kinds[o.event.type] = (kinds[o.event.type] ?? 0) + 1;
    expect(kinds).toEqual({ message_start: 3, content_block_start: 16, content_block_delta: 1219, content_block_stop: 16, message_delta: 3, message_stop: 3 });
    const ends = raw.filter((o: any) => o.event.type === "message_delta");
    expect(ends.map((o: any) => sumOf(o.event.usage))).toEqual([24502, 25211, 26058]);
    const result = parsed.at(-1);
    expect([result.type, sumOf(result.usage), result.num_turns]).toEqual(["result", 75771, 14]); // what the calls said while the job ran is what the end says
    // a message is one id on three kinds of line: the raw events (api_message_id), its start (message.id) and its summarized lines (message.id)
    const idsOf = (xs: any[], get: (o: any) => string) => [...new Set(xs.map(get))].sort();
    expect(idsOf(ends, (o: any) => o.api_message_id)).toEqual(idsOf(raw.filter((o: any) => o.event.type === "message_start"), (o: any) => o.event.message.id));
    expect(idsOf(ends, (o: any) => o.api_message_id)).toEqual(idsOf(parsed.filter((o: any) => o.type === "assistant"), (o: any) => o.message.id));
    expect(idsOf(ends, (o: any) => o.api_message_id).length).toBe(3);
    expect(raw.filter((o: any) => o.event.type === "message_start").every((o: any) => sumOf(o.event.message.usage) === 0)).toBe(true);
    expect(parsed.filter((o: any) => o.type === "assistant").every((o: any) => sumOf(o.message.usage) === 0)).toBe(true);
    // the line the meter reads: short, its usage the last object named so, its id at the end
    for (const o of ends) {
      const text = JSON.stringify(o);
      expect(text.startsWith('{"type":"stream_event","event":{"type":"message_delta"')).toBe(true);
      expect(text.length).toBeLessThan(600);
      expect(text.lastIndexOf('"usage":{')).toBeLessThan(text.indexOf('"api_message_id"'));
    }
    // a fixture of shapes: no path, no session, no text of the run, no name of a plugin of the user
    const whole = readFileSync(RECORDED_16, "utf8");
    expect(whole).not.toMatch(/\/Users\/|\/private\/|\/var\/folders\/|tmp\.|sekael|@|https?:\/\/|plugins\/cache|\.claude\//);
  });

  test("the stage of GLM, with a limit above the job: the job ends well, its answer and its exact usage kept, and what the meter saw while it ran is the same number — three calls", () => {
    const b = sandbox();
    const out = join(b.folder, "recorded16");
    const usage = join(b.folder, "recorded16.usage.json");
    const r = cmd(
      ["glm", "--prompt", PROMPT, "--out", out, "--model", "glm-5.4", "--provider", FAKE, "--cwd", b.cwd, "--deadline-ms", "20000", "--max-tokens", "200000"],
      { ...ENV_16, ADW_TASK_USAGE: usage },
    );
    expect({ code: r.code, err: r.err }).toEqual({ code: 0, err: "" });
    const job = json(join(out, "job.json"));
    expect([job.status, job.exit, job.turns, job.tokens, job.answerCharacters]).toEqual(["success", 0, 14, { inputTokens: 74499, outputTokens: 1272, cachedTokens: 48960 }, 33]); // the answer is a marker of 33 characters in this fixture
    expect(json(usage)).toMatchObject({ inputTokens: 74499, outputTokens: 1272, cachedTokens: 48960, model: "glm-5.4" }); // 25539 + 48960 = 74499
    // what the provider said call by call while the job ran: the total of its end, three messages, none unreadable
    expect(json(join(out, "report.json")).usage).toEqual({ tokens: 75771, messages: 3, unmetered: 0, limit: 200000 });
    // the stand-in was asked for the raw events, as the real CLI is
    expect(readFileSync(join(out, "stdout.json"), "utf8").split("\n").filter((l) => l.startsWith('{"type":"stream_event"')).length).toBe(1260);
  }, 60_000);

  test("the stage of GLM under a limit of 30000: stopped after the second call, whose usage passed it — exit 125, no answer, its usage AT LEAST what the two calls reported", () => {
    const b = sandbox();
    const out = join(b.folder, "limited16");
    const usage = join(b.folder, "limited16.usage.json");
    // 24502 after the first call, 49713 after the second: the limit is passed there, 570 lines before the end of the stream
    const r = cmd(
      ["glm", "--prompt", PROMPT, "--out", out, "--model", "glm-5.4", "--provider", FAKE, "--cwd", b.cwd, "--deadline-ms", "20000", "--max-tokens", "30000"],
      { ...ENV_16, ADW_TASK_USAGE: usage },
    );
    expect(r.code).toBe(125);
    const job = json(join(out, "job.json"));
    expect([job.status, job.exit, job.identity, job.turns, job.tokens, job.answerCharacters]).toEqual(["limit-tokens", 125, "not confirmed: the job was stopped before its answer", 2, { inputTokens: 49007, outputTokens: 706, cachedTokens: 24448 }, 0]);
    expect(job.estimateNote).toBe("AT LEAST 49713 tokens (2 message(s) the CLI reported): the job was stopped at its limit, and the turn in flight is not counted");
    expect(json(usage)).toEqual({ inputTokens: 49007, outputTokens: 706, cachedTokens: 24448, model: "glm-5.4", turns: 2, partial: true, stopped: "token-limit" });
    const report = json(join(out, "report.json"));
    expect([report.state, report.stoppedBy, report.provider.exitCode, report.usage]).toEqual(["over", "token-limit", 125, { tokens: 49713, messages: 2, unmetered: 0, limit: 30000 }]);
    const stream = readFileSync(join(out, "stdout.json"), "utf8").split("\n").filter((l) => l !== "");
    expect(stream.length).toBeLessThan(1000); // the third call was cut short
    expect(stream.some((l) => JSON.parse(l).type === "result")).toBe(false); // no answer came
    expect(stream.find((l) => l.startsWith('{"type":"stream_event","event":{"type":"message_delta"') && JSON.parse(l).api_message_id === "msg-4" && sumOf(JSON.parse(l).event.usage) === 25211)).toBeDefined(); // the event that ended the second call and passed the limit was read
  }, 60_000);

  test("through the task controls: the job stopped at its limit settles with what its calls reported (a lower bound), the allowance is passed, and the next request is held", () => {
    const b = sandbox();
    expect(cmd(["task", "open", "--id", "t1", "--agents-dir", b.agents, "--calls", "3", "--time-ms", "3600000", "--tokens", "45000", "--by", "coordinator"]).code).toBe(0);
    const r = cmd(
      ["task", "job", "--id", "t1", "--agents-dir", b.agents, "--request", "s1", "--route", "glm-auto", "--role", "review", ...asked("s1"), "--prompt", PROMPT, "--max-tokens", "45000", "--out", join(b.folder, "s1"), "--cwd", b.cwd, "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--deadline-ms", "20000", "--codex", "true", "--glm", FAKE],
      ENV_16,
    );
    expect(r.code).toBe(1);
    expect(r.all).toContain("s1 ended with exit code 125");
    expect(r.all).toContain("; it reported at least 49713 tokens (it was stopped at its limit of tokens in flight: a lower bound)");
    expect(r.all).toContain("; it passed its reservation of 100 tokens by 49613 (497.1 times it)");
    expect(r.all).toContain("; the allowance of tokens of the task is passed by 4713 (1.1 times it): nothing more is launched in it until the allowance is extended (task extend)");
    expect(r.all).not.toContain("did NOT hold"); // this limit held
    const next = cmd(["task", "job", "--id", "t1", "--agents-dir", b.agents, "--request", "s2", "--route", "glm-auto", "--role", "review", ...asked("s2"), "--prompt", PROMPT, "--out", join(b.folder, "s2"), "--cwd", b.cwd, "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--deadline-ms", "20000", "--codex", "true", "--glm", FAKE], ENV_16);
    expect([next.code, next.all]).toEqual([6, expect.stringContaining("limit-tokens")]);
    expect(JSON.parse(cmd(["task", "status", "--id", "t1", "--agents-dir", b.agents, "--json"]).out).attempts.map((x: any) => [x.request, x.state, x.tokens, x.reported, x.exitCode])).toEqual([["s1", "settled", 49713, true, 125]]);
  }, 60_000);

  test("a flow: the controller says the usage as each call ends, then the stop; the step fails with the exit of the limit; the journal and the status hold the numbers; nothing of the stream is kept", () => {
    const b = sandbox();
    const ws = "11111111";
    const run = "aaaaaaaa";
    const r = cmd(
      ["flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "research", "--input", "read every file and say what each holds", "--calls", "3", "--time-ms", "7200000", "--tokens", "45000", "--estimate-tokens", "100", "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", "--route", "glm-auto", "--glm", FAKE, "--max-tokens", "30000"],
      { ADW_TEST_HOOKS: "1", ADW_TEST_IDS: [ws, run].join(","), ...ENV_16 },
    );
    expect([r.code, r.out.includes("BLOCKED")]).toEqual([1, true]);
    expect(r.out).toContain("research.1 ended with exit code 125");
    expect(r.out).toContain("; it reported at least 49713 tokens (it was stopped at its limit of tokens in flight: a lower bound)");
    // the lines on the error output: the usage of the first call when it ended, the usage that passed the limit, the order to end
    const live = r.err.split("\n").filter((l) => l.startsWith("live: `research.1` "));
    expect(live[0]).toMatch(/: the provider is pid \d+ \(glm, glm-5\.4; role review\), started .*; its deadline is .* — a living pid says nothing of its progress; its usage is counted as the provider reports it \(a lower bound\), and the job ends at 30000 tokens when it reports that many$/);
    expect(live.some((l) => l.endsWith(": the provider reports at least 24502 tokens so far (81 % of its limit of 30000) — what came whole is counted; the turn in flight is not"))).toBe(true);
    expect(live.some((l) => l.endsWith(": the provider passed its limit of tokens (at least 49713 reported): it was told to end — the job will have no answer, and its usage is a lower bound"))).toBe(true);
    expect(live.some((l) => /: the provider's first event of the kind `stream_event\/message_delta` \(\d+ so far\)$/.test(l))).toBe(true); // a call ended: named as it comes (the count is of every event so far)
    expect(r.err).not.toContain("ended with no usage"); // this provider reports the usage of each call as it ends
    const journal = readFileSync(join(b.agents, ws, "runs", run, "live.jsonl"), "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)).filter((e: any) => e.request === "research.1");
    expect(journal.find((e: any) => e.event === "usage")).toMatchObject({ tokensSoFar: 24502, limit: 30000 });
    expect(journal.find((e: any) => e.event === "stopped-at-limit")).toMatchObject({ tokensSoFar: 49713 });
    expect(journal.find((e: any) => e.event === "over")).toMatchObject({ exitCode: 125, byDeadline: false, stoppedBy: "token-limit" });
    const shown = cmd(["flow", "status", "--id", ws, "--run", run, "--agents-dir", b.agents]);
    expect(shown.out).toContain("1. research  failed  research.1  exit 125  49713 tokens, cost unknown (497.1 times its reservation of 100)");
    expect(JSON.parse(cmd(["flow", "status", "--id", ws, "--run", run, "--agents-dir", b.agents, "--json"]).out).budget.tokens).toEqual({ allowance: 45000, used: 49713, reported: 49713, estimated: 0, overBy: 4713 });
    // nothing of the text of the stream is in anything kept but the private raw output of the job
    const privateOut = join(b.agents, ws, "runs", run, "stages", "research", "attempt-001", "private", "stdout.json");
    for (const [where, text] of [["the standard output", r.out], ["the error output", r.err], ["the journal", readFileSync(join(b.agents, ws, "runs", run, "live.jsonl"), "utf8")], ["the status", shown.out]] as [string, string][]) {
      expect([where, text.includes("<a string of"), text.includes("xxxxx"), text.includes("THE-ANSWER")]).toEqual([where, false, false, false]);
    }
    expect(readFileSync(privateOut, "utf8")).not.toContain("THE-ANSWER-OF-THE-RECORDED-STREAM"); // it was stopped before its answer
    expect(readFileSync(privateOut, "utf8")).toContain("<a string of"); // the raw output alone holds the text of the stream
  }, 120_000);
});

const ENV_17 = recorded(RECORDED_17);
const linesOf17 = (): any[] => readFileSync(RECORDED_17, "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l));

describe("RFC-056: the stream the real CLI wrote WHILE IT WAS STOPPED at its limit (2026-12-17), replayed", () => {
  test("the fixture is the measured one: 1041 lines, two calls with their usage in the event that ends them, no answer, the third call cut; a fixture of shapes", () => {
    const parsed = linesOf17();
    expect(parsed.length).toBe(1041);
    const raw = parsed.filter((o: any) => o.type === "stream_event");
    expect(raw.length).toBe(917);
    const kinds: Record<string, number> = {};
    for (const o of raw) kinds[o.event.type] = (kinds[o.event.type] ?? 0) + 1;
    expect(kinds).toEqual({ message_start: 2, content_block_start: 16, content_block_delta: 879, content_block_stop: 16, message_delta: 2, message_stop: 2 });
    const ends = raw.filter((o: any) => o.event.type === "message_delta");
    expect(ends.map((o: any) => sumOf(o.event.usage))).toEqual([24640, 25440]); // 50080 together: the limit of 30000 was passed on the second
    // the starts and the summarized lines of the same messages say 0, as on 2026-12-16; a message is one id on every kind of line
    expect(raw.filter((o: any) => o.event.type === "message_start").map((o: any) => sumOf(o.event.message.usage))).toEqual([0, 0]);
    expect(parsed.filter((o: any) => o.type === "assistant").every((o: any) => sumOf(o.message.usage) === 0)).toBe(true);
    expect([...new Set(ends.map((o: any) => o.api_message_id))]).toEqual([...new Set(raw.filter((o: any) => o.event.type === "message_start").map((o: any) => o.event.message.id))]);
    // the job was stopped before its answer: no result object anywhere, and the line that ends the second call is not the last
    expect(parsed.some((o: any) => JSON.stringify(o).includes('"type":"result"'))).toBe(false);
    expect(parsed.indexOf(ends[1])).toBeLessThan(parsed.length - 1);
    // a fixture of shapes: no path, no session, no text of the run, no name of a plugin of the user
    const whole = readFileSync(RECORDED_17, "utf8");
    expect(whole).not.toMatch(/\/Users\/|\/private\/|\/var\/folders\/|tmp\.|mekael|@|https?:\/\/|plugins\/cache|\.claude\//);
  });

  // An OPEN POINT, pinned as the code stands (RFC-056, section 7): the stage ends the request as one whose
  // answer cannot be read and keeps NO usage, while its own report holds the 50080 tokens the meter saw. A
  // provider that ends by itself without an answer (a deadline, a crash) leaves what it reported unread. What
  // the ledger charges such a job is a decision nobody took; when it is taken, this row is rewritten with it.
  test("the stage of GLM under the limit of the live run (30000), on this recording: the provider ends by itself three lines after the call that passed the limit, with no answer — exit 2, and the 50080 tokens the meter saw are not kept", () => {
    const b = sandbox();
    const out = join(b.folder, "ended17");
    const usage = join(b.folder, "ended17.usage.json");
    const r = cmd(
      ["glm", "--prompt", PROMPT, "--out", out, "--model", "glm-5.4", "--provider", FAKE, "--cwd", b.cwd, "--deadline-ms", "60000", "--max-tokens", "30000"],
      { ...ENV_17, ADW_TASK_USAGE: usage },
    );
    expect(r.code).toBe(2);
    const job = json(join(out, "job.json"));
    expect([job.status, job.exit, job.turns, job.tokens, job.answerCharacters]).toEqual(["invalid-response", 2, null, null, 0]);
    expect(job.estimateNote).toBe("the CLI reported no usage");
    expect(existsSync(usage)).toBe(false); // no usage file: the ledger keeps the reservation charged
    const report = json(join(out, "report.json"));
    expect([report.state, report.stoppedBy, report.provider.exitCode, report.usage]).toEqual(["over", "", 0, { tokens: 50080, messages: 2, unmetered: 0, limit: 30000 }]);
    // nothing of the text of the stream is in what the stage says
    expect([r.out.includes("<a string of"), r.err.includes("xxxxx")]).toEqual([false, false]);
  }, 60_000);
});
