// adw-stream-recorded.test.ts — what the REAL CLI of GLM wrote in a stream, replayed (RFC-056, 2026-12-15).
//
//   bun adws/engine/bundle/adw-gate.js glm … --max-tokens 50000        (the stage, with the recorded stream)
//   bun adws/engine/bundle/adw-gate.js task job …                      (through the task controls)
//   bun adws/engine/bundle/adw-gate.js flow start … --tokens 50000     (a flow)
//
// The ONE live run of the limit of tokens in flight (2026-12-15 03:44 CST, off the peak; CLI 2.1.329 on glm-5.4;
// a read-only review of a repository of eleven small files; 19 s) taught three things that the stand-ins of
// 2026-12-14 had wrong. Its stream is kept as a fixture of SHAPES — `stream-recorded-2026-12-15.jsonl`: every string
// that is not a bare identifier replaced — and the stand-in answers with it, line for line. No model is called here.
//
//   1. The stream says 0 in the usage of EVERY message of the assistant (15 lines, 5 messages): a job reports no
//      usage while it runs. The exact counts are in the `result` object at its end. So a limit of tokens in flight
//      holds nothing on that provider: the run used 125655 tokens under a limit of 50000, and nothing stopped it.
//   2. `"type":"result"` comes 3322 characters into the last line (the object begins with `duration_api_ms`): read
//      at the head of the line only, the answer was missed — exit 2, `invalid-response`, the usage unknown.
//   3. What is bounded, and honestly said: the job ends well with its answer and its exact usage; the line of its
//      end says that its limit did NOT hold, with the numbers; and the next request is held by the allowance.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FX = join(ROOT, "adws", "engine", "fixtures", "glm");
const FAKE = join(FX, "fake-claude");
const RECORDED = join(FX, "stream-recorded-2026-12-15.jsonl");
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
const RECORDED_ENV = { FAKE_CLAUDE_SCENARIO: "stream-recorded" };

const ASKED = [
  "--question", "the row of #412 takes its date from UTC", "--reason", "the fix is one file; the tests run outside the model", "--scope", "test/unit/buffer-default-directory.test.ts",
  "--expect", "the row takes the date the command takes", "--stop", "when the one row is changed, or the deadline", "--estimate-ms", "60000", "--estimate-tokens", "100",
] as const;
const asked = (request: string): string[] => ASKED.map((word, i) => (i === 1 ? `${word} (${request})` : word));

describe("RFC-056: the stream the real CLI wrote, replayed against the limit of tokens in flight", () => {
  test("the fixture is the measured one: 129 lines, the usage of every message of the assistant says 0, one result object whose type comes 3322 characters in", () => {
    const lines = readFileSync(RECORDED, "utf8").split("\n").filter((l) => l !== "");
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
    expect(rep.events.byKind.map((k: any) => k.kind)).toEqual(["system", "assistant", "user"]);
  }, 60_000);

  test("through the task controls, as the live run went: the job ends well, its limit did NOT hold (said so, with the numbers), the allowance is passed by what it used, and the next request is held", () => {
    const b = sandbox();
    expect(cmd(["task", "open", "--id", "t1", "--agents-dir", b.agents, "--calls", "3", "--time-ms", "3600000", "--tokens", "50000", "--by", "coordinator"]).code).toBe(0);
    const r = cmd(
      ["task", "job", "--id", "t1", "--agents-dir", b.agents, "--request", "r1", "--route", "glm-auto", "--role", "review", ...asked("r1"), "--prompt", PROMPT, "--out", join(b.folder, "r1"), "--cwd", b.cwd, "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--deadline-ms", "20000", "--codex", "true", "--glm", FAKE],
      RECORDED_ENV,
    );
    // before the launch: the reach of the limit is said
    expect(r.all).toContain("the job is bounded in flight: it ends when its provider reports 50000 tokens (the tokens that remain of the allowance of the task)");
    expect(r.all).toContain("a provider that reports no usage while it runs is not stopped by it (measured 2026-12-15: the CLI 2.1.329 on glm-5.4 says 0 in every message), so the job is bounded by its deadline too");
    // the job ends well, with the exact usage of its end — 2.5 times its limit
    expect(r.code).toBe(0);
    expect(r.all).toContain("r1 ended with exit code 0");
    expect(r.all).toContain("; it reported 125655 tokens;");
    // and the limit is said not to have held, with the numbers
    expect(r.all).toContain("the limit of tokens in flight did NOT hold: the job reported 125655 tokens at its end, 75655 more than the limit of 50000 — the provider reported no usage while it ran, so nothing stopped it");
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
      cmd: ["bun", BUNDLE, "flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--recipe", "research", "--input", "read every file and say what each holds", "--calls", "3", "--time-ms", "7200000", "--tokens", "50000", "--estimate-tokens", "100", "--now-ms", String(MON_1359), "--route", "glm-auto", "--glm", FAKE],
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
    expect(live.filter((l) => /the provider's first messages? came with no usage \(it reports none while it runs\): the limit of 50000 tokens holds nothing in flight — the job is bounded by its deadline$/.test(l)).length).toBe(1);
    expect(live.at(-1)).toMatch(/: the provider ended with exit code 0 after .+$/);
    expect(err).not.toContain("passed its limit of tokens"); // nothing stopped it: it was never said to be stopped
    const journal = readFileSync(join(b.agents, ws, "runs", run, "live.jsonl"), "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)).filter((e: any) => e.request === "research.1");
    // one record by change: the start, the first output, the three kinds of the stream (named once each), the silent usage, the end
    expect(journal.map((e: any) => e.event)).toEqual(["started", "first-output", "event", "event", "event", "usage", "over"]);
    expect(journal.filter((e: any) => e.event === "event").map((e: any) => e.kind)).toEqual(["system", "assistant", "user"]);
    const silent = journal.find((e: any) => e.event === "usage");
    expect([silent.tokensSoFar, silent.limit]).toEqual([0, 50000]); // said at the first look that saw a message
    expect(silent.messages).toBeGreaterThanOrEqual(1);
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
