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
// WHAT THE REAL CLI REPORTS WAS MEASURED (2026-12-15, CLI 2.1.329 on glm-5.4, one live run of
// 19 s: `stream-recorded-2026-12-15.jsonl` beside this file, its shapes only). In EVERY line
// of the assistant the `usage` says 0: the stream carries no usage while the job runs; the
// exact counts are in the `result` object at its end. The stand-in says 0 too. A provider that
// reports the usage of each message is a HYPOTHESIS here, asked for with
// FAKE_CLAUDE_STREAM_USAGE=1: the usage of the stream before the answer then sums to the
// usage of the answer (`usage` below). Nothing measured says a provider does it.
// FAKE_CLAUDE_STREAM_STEP_MS: the wait between two lines (60 ms). FAKE_CLAUDE_STREAM_UNMETERED=1
// adds one line of the assistant whose usage cannot be read.
// The scenario `stream-recorded` answers with that recorded stream, line for line.
// The scenario `stream-flood` never answers: it goes on reporting messages of FAKE_CLAUDE_STREAM_TOKENS
// tokens (100000) each, FAKE_CLAUDE_STREAM_STEP_MS apart, until it is told to end: the job
// of a limit that must stop.
import { appendFileSync, fstatSync, readFileSync } from "node:fs";

const scenario = process.env.FAKE_CLAUDE_SCENARIO ?? "ok";
// The model the answer names: `glm-fake`, or the one FAKE_CLAUDE_REPORTS gives (the tests of
// the route of a job reserve `glm-5.4` or `glm-5.3-flash`).
const reported = process.env.FAKE_CLAUDE_REPORTS ?? "glm-fake";
const input = await Bun.stdin.text();

if (process.env.FAKE_CLAUDE_ECHO) {
  const line = JSON.stringify({
    scenario, cwd: process.cwd(), argv: process.argv.slice(2), stdin: input, at: Date.now(),
    // The modes of its output and error files AS THE COMMAND SEES THEM WHILE IT RUNS.
    modes: [fstatSync(1).mode & 0o777, fstatSync(2).mode & 0o777].map((m) => m.toString(8)),
  });
  appendFileSync(process.env.FAKE_CLAUDE_ECHO, `${line}\n`);
}

const modelUse = (model: string, costUSD?: number) => ({
  inputTokens: 100,
  outputTokens: 300,
  cacheReadInputTokens: 200,
  cacheCreationInputTokens: 50,
  ...(costUSD === undefined ? {} : { costUSD }),
  contextWindow: 200_000,
});
const answer = (fields: Record<string, unknown>) =>
  JSON.stringify({
    type: "result",
    subtype: "success",
    is_error: false,
    duration_ms: 1234,
    duration_api_ms: 1000,
    num_turns: 3,
    result: "Fixed the row. ANSWER-MARKER-9c1e",
    session_id: "fake-session-1",
    ...fields,
  });
const usage = { input_tokens: 100, cache_creation_input_tokens: 50, cache_read_input_tokens: 200, output_tokens: 300 };

// ── the stream ──────────────────────────────────────────────────────────────────────────
const stream = process.argv.includes("stream-json");
const step = Number(process.env.FAKE_CLAUDE_STREAM_STEP_MS ?? 60);
/** Whether the stand-in is one that reports the usage of each message: a hypothesis (see the head of this file). */
const perMessage = process.env.FAKE_CLAUDE_STREAM_USAGE === "1";
const pause = () => Bun.sleep(step);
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
  // one message in two content blocks: two lines, one id, one usage
  const first: Record<string, number> = perMessage
    ? { input_tokens: 10, cache_creation_input_tokens: 50, cache_read_input_tokens: 200, output_tokens: 100 }
    : { input_tokens: 0, output_tokens: 0 };
  console.log(message("msg_fake_1", first, "SECRET-STREAM-MARKER-7d3b: the text of an answer is not for a report"));
  console.log(message("msg_fake_1", first, "SECRET-STREAM-MARKER-7d3b: the second block of the same message"));
  await pause();
  console.log(JSON.stringify({ type: "user", message: { role: "user", content: [{ tool_use_id: "toolu_1", type: "tool_result", content: "SECRET-STREAM-MARKER-7d3b: the text a tool returned is not for a report" }] }, parent_tool_use_id: null, session_id: "fake-session-1", uuid: "uuid-user-1" }));
  if (process.env.FAKE_CLAUDE_STREAM_UNMETERED === "1") {
    await pause();
    // a line of the assistant whose usage cannot be read as counts
    console.log(JSON.stringify({ type: "assistant", message: { id: "msg_fake_unmetered", type: "message", role: "assistant", model: reported, content: [], usage: "SECRET-STREAM-MARKER-7d3b" }, session_id: "fake-session-1", uuid: "uuid-unmetered" }));
  }
  await pause();
  const second: Record<string, number> = perMessage ? { input_tokens: 90, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 200 } : first;
  console.log(message("msg_fake_2", second, "SECRET-STREAM-MARKER-7d3b: the last message before the answer"));
  await pause();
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
    console.log(message(`msg_flood_${n}`, { input_tokens: each, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 0 }, "SECRET-STREAM-MARKER-7d3b: a message of a job that must be stopped"));
  }
}

// In a stream the lines before the answer come at once, as a CLI reports its first turns while it
// works: a scenario that takes its time (slow) does so AFTER them, as a long turn would.
if (stream && scenario !== "stream-flood" && scenario !== "stream-recorded") await preamble();
switch (scenario) {
  case "stream-recorded": {
    // The stream the real CLI wrote on 2026-12-15 (its shapes; 129 lines): line for line, 5 ms apart.
    const gap = Number(process.env.FAKE_CLAUDE_STREAM_STEP_MS ?? 5);
    const recorded = readFileSync(new URL("./stream-recorded-2026-12-15.jsonl", import.meta.url), "utf8").split("\n").filter((l) => l !== "");
    for (const line of recorded) {
      await Bun.sleep(gap);
      console.log(line);
    }
    break;
  }
  case "ok":
    await say(answer({ total_cost_usd: 0.0123, usage, modelUsage: { [reported]: modelUse(reported, 0.0123) } }));
    break;
  case "other-model":
    await say(answer({ total_cost_usd: 0.0123, usage, modelUsage: { "glm-other": modelUse("glm-other", 0.0123) } }));
    break;
  case "two-models":
    await say(
      answer({ total_cost_usd: 0.02, usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.0123), "glm-fake[1m]": modelUse("glm-fake[1m]", 0.0077) } }),
    );
    break;
  case "error":
    await say(answer({ subtype: "error_during_execution", is_error: true, result: "", total_cost_usd: 0.004, usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.004) } }));
    break;
  case "error-flagged":
    await say(answer({ is_error: true, total_cost_usd: 0.004, usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.004) } }));
    break;
  case "max-turns":
    await say(answer({ subtype: "error_max_turns", result: "", total_cost_usd: 0.03, usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.03) } }));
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
    await say(answer({ total_cost_usd: 0, usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0) } }));
    break;
  case "partial-cost":
    await say(answer({ usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.0123), "glm-fake[1m]": modelUse("glm-fake[1m]") } }));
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
    await say(answer({ total_cost_usd: 0.0123, usage, modelUsage: { [reported]: modelUse(reported, 0.0123) } }));
    break;
  case "stream-flood":
    await flood();
    break;
  case "hang":
    await Bun.sleep(30_000);
    await say(answer({ usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.0123) } }));
    break;
  default:
    console.error(`fake-claude: unknown scenario ${scenario}`);
    process.exit(65);
}
