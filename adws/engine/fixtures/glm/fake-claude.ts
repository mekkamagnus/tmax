// fake-claude.ts — a stand-in for the provider's CLI, for the tests of the builder
// stage (RFC-056 phase 2, checkpoint 3). It is started the way the stage starts the
// real CLI (`-p --output-format json …`), reads the prompt on its input, and answers
// with ONE JSON object in the shape of the real CLI's print mode. Which answer it
// gives is chosen by FAKE_CLAUDE_SCENARIO; what it was asked is appended, as one
// JSON line, to the file FAKE_CLAUDE_ECHO names. It never calls a model.
//
// Scenarios: ok (the default), other-model, two-models, error, error-flagged, max-turns,
// invalid, empty, no-usage, zero-cost, partial-cost, crash, hang, slow.
import { appendFileSync, fstatSync } from "node:fs";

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

switch (scenario) {
  case "ok":
    console.log(answer({ total_cost_usd: 0.0123, usage, modelUsage: { [reported]: modelUse(reported, 0.0123) } }));
    break;
  case "other-model":
    console.log(answer({ total_cost_usd: 0.0123, usage, modelUsage: { "glm-other": modelUse("glm-other", 0.0123) } }));
    break;
  case "two-models":
    console.log(
      answer({ total_cost_usd: 0.02, usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.0123), "glm-fake[1m]": modelUse("glm-fake[1m]", 0.0077) } }),
    );
    break;
  case "error":
    console.log(answer({ subtype: "error_during_execution", is_error: true, result: "", total_cost_usd: 0.004, usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.004) } }));
    break;
  case "error-flagged":
    console.log(answer({ is_error: true, total_cost_usd: 0.004, usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.004) } }));
    break;
  case "max-turns":
    console.log(answer({ subtype: "error_max_turns", result: "", total_cost_usd: 0.03, usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.03) } }));
    break;
  case "invalid":
    console.log("not json at all");
    break;
  case "empty":
    break;
  case "no-usage":
    console.log(answer({}));
    break;
  case "zero-cost":
    console.log(answer({ total_cost_usd: 0, usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0) } }));
    break;
  case "partial-cost":
    console.log(answer({ usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.0123), "glm-fake[1m]": modelUse("glm-fake[1m]") } }));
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
    console.log(answer({ total_cost_usd: 0.0123, usage, modelUsage: { [reported]: modelUse(reported, 0.0123) } }));
    break;
  case "hang":
    await Bun.sleep(30_000);
    console.log(answer({ usage, modelUsage: { "glm-fake": modelUse("glm-fake", 0.0123) } }));
    break;
  default:
    console.error(`fake-claude: unknown scenario ${scenario}`);
    process.exit(65);
}
