// fake-claude.ts — a stand-in for the provider's CLI, for the tests of the builder
// stage (RFC-056 phase 2, checkpoint 3). It is started the way the stage starts the
// real CLI (`-p --output-format json …`), reads the prompt on its input, and answers
// with ONE JSON object in the shape of the real CLI's print mode. Which answer it
// gives is chosen by FAKE_CLAUDE_SCENARIO; what it was asked is appended, as one
// JSON line, to the file FAKE_CLAUDE_ECHO names. It never calls a model.
//
// Scenarios: ok (the default), other-model, two-models, error, error-flagged, max-turns,
// invalid, empty, no-usage, zero-cost, partial-cost, crash, hang, slow, stream-flood,
// stream-recorded.
//
// THE STREAM (RFC-056, the limit of tokens in flight). When it is started with
// `--output-format stream-json`, the way the stage starts the real CLI to count its usage as
// it goes, the stand-in answers with a stream, as the real CLI does: one JSON object a line
// — a `system` line, the messages of the assistant (each with the usage of ITS call of the
// model; a message that comes in several content blocks is several lines with ONE id and
// ONE usage, as the real CLI emits it), the lines of the user (the results of tools: text
// that a report must never hold), and, the last line, the object `result` of the scenario,
// as in print mode — with its `type` where the real object has it, at its END (the object
// begins with `duration_api_ms`: a reader that looks for `"type":"result"` at the head of
// the line finds nothing, and lost the answer of every real streamed job on 2026-12-15).
//
// WHAT THE REAL CLI REPORTS WAS MEASURED, twice (CLI 2.1.329 on glm-5.4; the recordings are beside
// this file, their shapes only).
// - 2026-12-15, 19 s (`stream-recorded-2026-12-15.jsonl`, 129 lines): in EVERY summarized line of the
//   assistant the `usage` says 0. Asked so, the stream carries no usage while the job runs.
// - 2026-12-16, 20 s (`stream-recorded-2026-12-16.jsonl`, 1323 lines), asked WITH
//   `--include-partial-messages`: the raw events of the API come too (`stream_event` lines), and
//   the usage of a call is in ITS `message_delta`, the event that ends the call: three calls,
//   24502 + 25211 + 26058 = 75771 tokens, the total of the final `result`. The `message_start` and
//   the summarized lines of the same message say 0.
// The stand-in does the same: its summarized lines say 0; with `--include-partial-messages` it
// writes the raw events of each call, the usage in the `message_delta`.
// FAKE_CLAUDE_STREAM_STEP_MS: the wait between two lines (60 ms). FAKE_CLAUDE_STREAM_UNMETERED=1
// adds one line of the assistant whose usage cannot be read.
// The scenario `stream-recorded` answers with a recorded stream, line for line: the one
// FAKE_CLAUDE_STREAM_RECORDED names (an absolute path), else that of 2026-12-16.
// The scenario `stream-flood` never answers: it goes on reporting messages of FAKE_CLAUDE_STREAM_TOKENS
// tokens (100000) each, FAKE_CLAUDE_STREAM_STEP_MS apart, until it is told to end: the job
// of a limit that must stop.
//
// FOR THE FLOWS (2026-12-21, #738, #739, #741: a job of a loop under a limit that stops it). Two knobs
// let a flow run on this stand-in as on the provider's CLI under a limit:
//   FAKE_CLAUDE_STREAM_USAGE=<n>,<n>   the tokens of the two calls before the answer (the default: 360, 290)
//   FAKE_CLAUDE_ANSWERS=<file>         a queue of answers, one by line: a job that ANSWERS takes the first
//                                      line and removes it from the file; a job that is stopped before it
//                                      answers takes none (its answer is never asked for)
//   FAKE_CLAUDE_WRITES=1              a build (a job started without `--review`) changes ONE file of its checkout,
//                                      as the build of a flow does: without it a correction changes nothing, and
//                                      the loop ends `candidate-unchanged` before any coach is asked
import { appendFileSync, existsSync, fstatSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const scenario = process.env.FAKE_CLAUDE_SCENARIO ?? "ok";
// The model the answer names: `glm-fake`, or the one FAKE_CLAUDE_REPORTS gives (the tests of
// the route of a job reserve `glm-5.4` or `glm-5.3-flash`).
const reported = process.env.FAKE_CLAUDE_REPORTS ?? "glm-fake";
const input = await Bun.stdin.text();

// A research is asked to END its answer with one JSON object (SPEC-560): the stand-in answers with the least that stands.
const asked = input.includes("## The structured end of your answer");
const RESEARCH = '{"research":{"facts":[],"size":{"files":1,"lines":1,"pieces":[]},"blockers":[]}}';
// THE ENVIRONMENT THE STAND-IN RUNS IN (RFC-056 §3: a worker receives only what its role needs). With
// FAKE_CLAUDE_ENV=1 the line of the echo carries the NAMES of every variable of its environment (names alone:
// a key is never written) and the values of four. The tests of the isolation of a worker read them.
const environment = process.env.FAKE_CLAUDE_ENV === "1"
  ? { envNames: Object.keys(process.env).sort(), envOf: { HOME: process.env.HOME ?? "", TMPDIR: process.env.TMPDIR ?? "", TMAX_SOCKET: process.env.TMAX_SOCKET ?? "", PATH: process.env.PATH ?? "" } }
  : {};

if (process.env.FAKE_CLAUDE_ECHO) {
  const line = JSON.stringify({
    scenario, cwd: process.cwd(), argv: process.argv.slice(2), stdin: input, at: Date.now(),
    // The modes of its output and error files AS THE COMMAND SEES THEM WHILE IT RUNS.
    modes: [fstatSync(1).mode & 0o777, fstatSync(2).mode & 0o777].map((m) => m.toString(8)),
    ...environment,
  });
  appendFileSync(process.env.FAKE_CLAUDE_ECHO, `${line}\n`);
}
if (process.env.FAKE_CLAUDE_WRITES === "1" && !process.argv.includes("--review")) {
  writeFileSync(join(process.cwd(), "made-by-the-model.txt"), `changed by the build at ${Date.now()}\n`);
}

const modelUse = (model: string, costUSD?: number) => ({
  inputTokens: 100,
  outputTokens: 300,
  cacheReadInputTokens: 200,
  cacheCreationInputTokens: 50,
  ...(costUSD === undefined ? {} : { costUSD }),
  contextWindow: 200_000,
});
/** The tokens of the two calls before the answer: FAKE_CLAUDE_STREAM_USAGE (`<n>,<n>`), all of a custom count in the input. */
const usageOf = (n: number | undefined, usual: Usage): Usage => (n === undefined ? usual : { input: n, creation: 0, cacheRead: 0, output: 0 });
const customStream = process.env.FAKE_CLAUDE_STREAM_USAGE !== undefined;
// Without the knob: the usual split of the two calls (undefined says so to "usageOf").
const perCall: Array<number | undefined> = customStream ? (process.env.FAKE_CLAUDE_STREAM_USAGE ?? "").split(",").map((x) => (x.trim() === "" ? undefined : Number(x))) : [undefined, undefined];
/** The text of the answer: the first line of the queue FAKE_CLAUDE_ANSWERS names (taken when the job answers), else the usual text. */
const resultText = (): string => {
  const queue = process.env.FAKE_CLAUDE_ANSWERS;
  if (queue && existsSync(queue)) {
    const all = readFileSync(queue, "utf8").split("\n");
    writeFileSync(queue, all.slice(1).join("\n"));
    return all[0] ?? "";
  }
  return "Fixed the row. ANSWER-MARKER-9c1e";
};
const answer = (fields: Record<string, unknown>) =>
  JSON.stringify({
    type: "result",
    subtype: "success",
    is_error: false,
    duration_ms: 1234,
    duration_api_ms: 1000,
    num_turns: 3,
    result: asked ? resultText() + "\n\n" + RESEARCH : resultText(),
    session_id: "fake-session-1",
    ...fields,
  });

// With FAKE_CLAUDE_STREAM_USAGE the answer says the SAME total as the calls of its stream (as the real CLI does): a
// measure that says one and a limit that counts the other would be two usages for one job.
const streamTotal = perCall.reduce<number>((sum, n) => sum + (n ?? 0), 0);
// The usage of the answer: the total of the stream when the knob is given, else the usual one.
const usage = customStream
  ? { input_tokens: streamTotal, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 0 }
  : { input_tokens: 100, cache_creation_input_tokens: 50, cache_read_input_tokens: 200, output_tokens: 300 };
const modelUseOf = (model: string, costUSD?: number) =>
  customStream
    ? { inputTokens: streamTotal, outputTokens: 0, cacheReadInputTokens: 0, cacheCreationInputTokens: 0, ...(costUSD === undefined ? {} : { costUSD }), contextWindow: 200_000 }
    : modelUse(model, costUSD);

// ── the stream ──────────────────────────────────────────────────────────────────────────
const stream = process.argv.includes("stream-json");
const step = Number(process.env.FAKE_CLAUDE_STREAM_STEP_MS ?? 60);
/** Whether the raw events of the API are asked for, as the stage asks the real CLI. */
const partial = process.argv.includes("--include-partial-messages");
const pause = () => Bun.sleep(step);
type Usage = { input: number; creation: number; cacheRead: number; output: number };
/** What a summarized line of the assistant says of the usage of its message (measured: 0). */
const nil: Record<string, number> = { input_tokens: 0, output_tokens: 0 };
const sumOf = (u: Usage): number => u.input + u.creation + u.cacheRead + u.output;
/** A summarized line of the assistant: its `usage` says 0, as the real CLI writes it. */
const summarized = (id: string, text: string) => message(id, nil, text);
/** One raw event of the API, as the real CLI passes it with `--include-partial-messages`. */
const raw = (type: string, event: Record<string, unknown>, id: string) =>
  JSON.stringify({ type: "stream_event", event: { type, ...event }, session_id: "fake-session-1", parent_tool_use_id: null, uuid: `uuid-${id}-${Math.random()}`, api_message_id: id });
/** The end of one call: its `message_delta` carries the usage of the call; then its `message_stop`. */
async function endOfCall(id: string, u: Usage): Promise<void> {
  if (!partial) return;
  console.log(raw("message_delta", { delta: { stop_reason: "tool_use", stop_sequence: null }, usage: { input_tokens: u.input, output_tokens: u.output, cache_read_input_tokens: u.cacheRead, cache_creation_input_tokens: u.creation } }, id));
  await pause();
  console.log(raw("message_stop", {}, id));
  await pause();
}
/** The beginning of one call, when the raw events are asked for: its `message_start` says 0. */
async function startOfCall(id: string): Promise<void> {
  if (!partial) return;
  console.log(raw("message_start", { message: { id, type: "message", role: "assistant", model: reported, content: [], stop_reason: null, usage: { input_tokens: 0, output_tokens: 0 } } }, id));
  await pause();
}
const message = (id: string, u: Record<string, number>, text: string) =>
  JSON.stringify({
    type: "assistant",
    message: { id, type: "message", role: "assistant", model: reported, content: [{ type: "text", text, citations: null }], stop_reason: "tool_use", usage: u },
    parent_tool_use_id: null, session_id: "fake-session-1", uuid: `uuid-${id}-${Math.random()}`,
  });
let preambleDone = false;
/** What comes before the answer in a stream: said once. */
async function preamble(): Promise<void> {
  if (preambleDone) return;
  preambleDone = true;
  console.log(JSON.stringify({ type: "system", subtype: "init", session_id: "fake-session-1", model: reported, cwd: process.cwd(), permissionMode: "bypassPermissions" }));
  await pause();
  // the first call: one message in two content blocks (two summarized lines, ONE id, both saying 0),
  // then the raw event that ends the call with its usage: 360 tokens
  const first: Usage = usageOf(perCall[0], { input: 10, creation: 50, cacheRead: 200, output: 100 });
  await startOfCall("msg_fake_1");
  console.log(summarized("msg_fake_1", "SECRET-STREAM-MARKER-7d3b: the text of an answer is not for a report"));
  console.log(summarized("msg_fake_1", "SECRET-STREAM-MARKER-7d3b: the second block of the same message"));
  await endOfCall("msg_fake_1", first);
  console.log(JSON.stringify({ type: "user", message: { role: "user", content: [{ tool_use_id: "toolu_1", type: "tool_result", content: "SECRET-STREAM-MARKER-7d3b: the text a tool returned is not for a report" }] }, parent_tool_use_id: null, session_id: "fake-session-1", uuid: "uuid-user-1" }));
  if (process.env.FAKE_CLAUDE_STREAM_UNMETERED === "1") {
    await pause();
    // a line of the assistant whose usage cannot be read as counts
    console.log(JSON.stringify({ type: "assistant", message: { id: "msg_fake_unmetered", type: "message", role: "assistant", model: reported, content: [], usage: "SECRET-STREAM-MARKER-7d3b" }, session_id: "fake-session-1", uuid: "uuid-unmetered" }));
  }
  await pause();
  // the second call: 290 tokens
  const second: Usage = usageOf(perCall[1], { input: 90, creation: 0, cacheRead: 0, output: 200 });
  await startOfCall("msg_fake_2");
  console.log(summarized("msg_fake_2", "SECRET-STREAM-MARKER-7d3b: the last message before the answer"));
  await endOfCall("msg_fake_2", second);
}
/** The answer of a scenario: in a stream, what comes after the lines before it — its `type` at the end of the object. */
async function say(line: string): Promise<void> {
  if (!stream) {
    console.log(line);
    return;
  }
  const { type, ...rest } = JSON.parse(line);
  console.log(JSON.stringify({ ...rest, type }));
}
/** A stream that never ends: until the stand-in is told to end. */
async function flood(): Promise<never> {
  const each = Number(process.env.FAKE_CLAUDE_STREAM_TOKENS ?? 100000);
  const gap = Number(process.env.FAKE_CLAUDE_STREAM_STEP_MS ?? 300);
  console.log(JSON.stringify({ type: "system", subtype: "init", session_id: "fake-session-1", model: reported }));
  for (let n = 1; ; n++) {
    await Bun.sleep(gap);
    const id = `msg_flood_${n}`;
    console.log(summarized(id, "SECRET-STREAM-MARKER-7d3b: a message of a job that must be stopped"));
    if (partial) {
      // the raw event that ends the call: FAKE_CLAUDE_STREAM_TOKENS tokens in it
      console.log(raw("message_delta", { delta: { stop_reason: "tool_use", stop_sequence: null }, usage: { input_tokens: each, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } }, id));
      console.log(raw("message_stop", {}, id));
    }
  }
}

// In a stream the lines before the answer come at once, as a CLI reports its first turns while it
// works: a scenario that takes its time (slow) does so AFTER them, as a long turn would.
if (stream && scenario !== "stream-flood" && scenario !== "stream-recorded") await preamble();
switch (scenario) {
  case "stream-recorded": {
    // A stream the real CLI wrote (its shapes): line for line, 5 ms apart.
    const gap = Number(process.env.FAKE_CLAUDE_STREAM_STEP_MS ?? 5);
    const file = process.env.FAKE_CLAUDE_STREAM_RECORDED ?? new URL("./stream-recorded-2026-12-16.jsonl", import.meta.url).pathname;
    const recorded = readFileSync(file, "utf8").split("\n").filter((l) => l !== "");
    for (const line of recorded) {
      await Bun.sleep(gap);
      console.log(line);
    }
    break;
  }
  case "ok":
    await say(answer({ total_cost_usd: 0.0123, usage, modelUsage: { [reported]: modelUseOf(reported, 0.0123) } }));
    break;
  case "other-model":
    await say(answer({ total_cost_usd: 0.0123, usage, modelUsage: { "glm-other": modelUseOf("glm-other", 0.0123) } }));
    break;
  case "two-models":
    await say(
      answer({ total_cost_usd: 0.02, usage, modelUsage: { "glm-fake": modelUseOf("glm-fake", 0.0123), "glm-fake[1m]": modelUseOf("glm-fake[1m]", 0.0077) } }),
    );
    break;
  case "error":
    await say(answer({ subtype: "error_during_execution", is_error: true, result: "", total_cost_usd: 0.004, usage, modelUsage: { "glm-fake": modelUseOf("glm-fake", 0.004) } }));
    break;
  case "error-flagged":
    await say(answer({ is_error: true, total_cost_usd: 0.004, usage, modelUsage: { "glm-fake": modelUseOf("glm-fake", 0.004) } }));
    break;
  case "max-turns":
    await say(answer({ subtype: "error_max_turns", result: "", total_cost_usd: 0.03, usage, modelUsage: { "glm-fake": modelUseOf("glm-fake", 0.03) } }));
    break;
  case "invalid":
    console.log("not json at all");
    break;
  case "empty":
    break;
  case "no-usage":
    await say(answer({}));
    break;
  case "zero-cost":
    await say(answer({ total_cost_usd: 0, usage, modelUsage: { "glm-fake": modelUseOf("glm-fake", 0) } }));
    break;
  case "partial-cost":
    await say(answer({ usage, modelUsage: { "glm-fake": modelUseOf("glm-fake", 0.0123), "glm-fake[1m]": modelUseOf("glm-fake[1m]") } }));
    break;
  case "crash":
    console.error("boom: the CLI itself failed");
    process.exit(70);
    break;
  case "slow":
    // For the live report of a job (RFC-056): it writes to its error output at once, then
    // takes its time before its one answer. FAKE_CLAUDE_SLOW_MS is each wait (1500 ms).
    await Bun.sleep(Number(process.env.FAKE_CLAUDE_SLOW_MS ?? 1500));
    console.error("fake-claude: a warning while it works; SECRET-STDERR-MARKER-7d2b is not for a report");
    await Bun.sleep(Number(process.env.FAKE_CLAUDE_SLOW_MS ?? 1500));
    await say(answer({ total_cost_usd: 0.0123, usage, modelUsage: { [reported]: modelUseOf(reported, 0.0123) } }));
    break;
  case "stream-flood":
    await flood();
    break;
  case "hang":
    await Bun.sleep(30_000);
    await say(answer({ usage, modelUsage: { "glm-fake": modelUseOf("glm-fake", 0.0123) } }));
    break;
  default:
    console.error(`fake-claude: unknown scenario ${scenario}`);
    process.exit(65);
}
