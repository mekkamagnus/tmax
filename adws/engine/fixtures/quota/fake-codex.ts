// fake-codex.ts — a stand-in for the Codex CLI, for the tests of the route of a job (RFC-056,
// checkpoint 3b). It never calls a model. Two halves, told apart by its first argument:
//
//   app-server   speaks JSON-RPC on its input and output, as the real one does. It answers
//                the handshake first, and DROPS a request that came before it answered it
//                (the real one does the same), and says so in its echo (`early`).
//   exec …       answers with the events of `codex exec --json`, one object a line.
//
// The scenario is FAKE_CODEX_QUOTA (the app server) or FAKE_CODEX_JOB (a job). What it was
// asked is appended, as one JSON line, to the file FAKE_CODEX_ECHO names. The clock it reads
// its windows from is FAKE_CODEX_NOW_MS (milliseconds), or the clock of the machine.
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const scenario = process.env.FAKE_CODEX_QUOTA ?? "ok";
const now = Number(process.env.FAKE_CODEX_NOW_MS ?? Date.now());
const echo = (entry: Record<string, unknown>) => {
  if (process.env.FAKE_CODEX_ECHO) appendFileSync(process.env.FAKE_CODEX_ECHO, `${JSON.stringify(entry)}\n`);
};
const out = (line: unknown) => process.stdout.write(`${JSON.stringify(line)}\n`);
const argv = process.argv.slice(2);

if (argv[0] === "app-server") {
  const window = (usedPercent: unknown, resetsIn: number) => ({ usedPercent, windowDurationMins: 300, resetsAt: Math.floor(now / 1000) + resetsIn });
  const limits = (primary: object | null, secondary: object | null, extra: Record<string, unknown> = {}) => ({
    limitId: "codex", planType: "plus", ...(primary ? { primary } : {}), ...(secondary ? { secondary } : {}),
    credits: { hasCredits: false, unlimited: false, balance: "0" }, ...extra,
  });
  const day = 86400;
  const okPrimary = window(89, 3600);
  const okSecondary = window(14, 3 * day);
  const fullPrimary = window(100, 3600);
  const snapshot: Record<string, () => unknown> = {
    ok: () => limits(okPrimary, okSecondary),
    "by-limit-id": () => limits(okPrimary, okSecondary),
    "primary-exhausted": () => limits(fullPrimary, okSecondary),
    "secondary-exhausted": () => limits(okPrimary, window(100, 2 * day)),
    "both-exhausted": () => limits(window(100, 3600), window(100, 2 * day)),
    "with-credits": () => limits(fullPrimary, okSecondary, { credits: { hasCredits: true, unlimited: false, balance: "12.5" } }),
    "unlimited-credits": () => limits(fullPrimary, okSecondary, { credits: { hasCredits: true, unlimited: true, balance: null } }),
    // The key is dropped: a value of `undefined` is not written by JSON.stringify.
    "no-credits-field": () => limits(fullPrimary, okSecondary, { credits: undefined }),
    stale: () => limits(window(100, -60), okSecondary),
    "no-reset": () => limits({ usedPercent: 50, windowDurationMins: 300, resetsAt: null }, okSecondary),
    invalid: () => limits(window("89", 3600), okSecondary),
    "missing-window": () => limits(null, okSecondary),
    "not-allowed": () => limits(okPrimary, okSecondary),
  };
  const results: Record<string, () => unknown> = {
    ...Object.fromEntries(Object.entries(snapshot).map(([k, make]) => [k, () => ({ ordinaryUsageAllowed: true, rateLimits: make?.() ?? {} })])),
    "by-limit-id": () => ({ ordinaryUsageAllowed: true, rateLimitsByLimitId: { codex: snapshot["by-limit-id"]?.() ?? {}, other: limits(window(7, 600), window(3, 600)) } }),
    "not-allowed": () => ({ ordinaryUsageAllowed: false, rateLimits: snapshot["not-allowed"]?.() ?? {} }),
    "no-rate-limits": () => ({ ordinaryUsageAllowed: true }),
    error: () => undefined,
    hang: () => undefined,
    closes: () => undefined,
  };
  const config: Record<string, () => unknown> = {
    ok: () => ({ model: process.env.FAKE_CODEX_MODEL ?? "gpt-fake", model_provider: null, sandbox_mode: "danger-full-access" }),
    "config-no-model": () => ({ model: null, model_provider: null }),
    "config-provider": () => ({ model: "x", model_provider: "openrouter" }),
    "config-error": () => undefined,
  };
  const configOf = () => {
    const make = process.env.FAKE_CODEX_CONFIG ? config[process.env.FAKE_CODEX_CONFIG] : undefined;
    return (make ?? config.ok ?? (() => ({})))();
  };

  // The one who asks ends this server as soon as it has its replies: the echo is written
  // when that happens, and when the input ends.
  let echoed = false;
  const echoServer = () => {
    if (echoed) return;
    echoed = true;
    echo({ mode: "app-server", scenario, argv, seen, early, at: Date.now() });
  };
  process.on("SIGTERM", () => {
    echoServer();
    process.exit(0);
  });
  process.on("SIGHUP", () => {
    echoServer();
    process.exit(0);
  });
  process.on("SIGINT", () => {
    echoServer();
    process.exit(0);
  });
  let buffer = "";
  let greeted = false;
  const seen: string[] = [];
  let early = false;
  for await (const chunk of Bun.stdin.stream()) {
    buffer += await new Response(chunk).text();
    let cut = buffer.indexOf("\n");
    while (cut >= 0) {
      const line = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 1);
      cut = buffer.indexOf("\n");
      if (line.trim() === "") continue;
      const message = JSON.parse(line);
      if (message.id === 1) {
        greeted = true;
        seen.push("initialize");
        out({ id: 1, result: { userAgent: "fake-codex", codexHome: "/nowhere" } });
        if (scenario === "closes") {
          // It ends after the handshake, before any question is answered.
          echoServer();
          setTimeout(() => process.exit(0), 30);
        }
      } else if (message.method === "initialized") {
        seen.push("initialized");
      } else {
        if (!greeted) early = true; // sent before the handshake was answered: dropped
        seen.push(String(message.id));
        if (!greeted || scenario === "closes" || message.id === 2 && scenario === "hang") continue;
        if (message.id === 2) {
          if (scenario === "error") out({ id: 2, error: { code: -32000, message: "not logged in" } });
          else if (scenario === "garbage") process.stdout.write("not json at all\n");
          else out({ id: 2, result: results[scenario]?.() ?? {} });
        } else if (message.id === 3) {
          const key = process.env.FAKE_CODEX_CONFIG;
          if (key === "config-error") out({ id: 3, error: { code: -32000, message: "no config" } });
          else out({ id: 3, result: { config: configOf() } });
        }
      }
    }
  }
  echoServer();
} else if (argv[0] === "exec") {
  const input = await Bun.stdin.text();

// A research is asked to END its answer with one JSON object (SPEC-560): the stand-in answers with the least that stands.
const asked = input.includes("## The structured end of your answer");
const RESEARCH = '{"research":{"facts":[],"size":{"files":1,"lines":1,"pieces":[]},"blockers":[]}}';
  // What the stand-in writes as the last message of the job: with the object a research is asked for.
  const last = "The row is fixed.\n" + (asked ? "\n" + RESEARCH + "\n" : "");
  const job = process.env.FAKE_CODEX_JOB ?? "ok";
  const at = (name: string): string => argv[argv.indexOf(name) + 1] ?? "";
  const sandbox = at("-s");
  const cwd = at("-C");
  const answer = at("-o");
  // THE ENVIRONMENT THE STAND-IN RUNS IN as a job of Codex (RFC-056 §3: a worker receives only what its role
  // needs): with FAKE_CODEX_ENV=1 the line carries the NAMES of every variable of its environment (names alone: a key
  // is never written) and the values of four.
  const environment = process.env.FAKE_CODEX_ENV === "1"
    ? { envNames: Object.keys(process.env).sort(), envOf: { HOME: process.env.HOME ?? "", TMPDIR: process.env.TMPDIR ?? "", TMAX_SOCKET: process.env.TMAX_SOCKET ?? "", PATH: process.env.PATH ?? "" } }
    : {};
  echo({ mode: "exec", scenario: job, argv, stdin: input, cwd, at: Date.now(), ...environment });
  const event = (fields: Record<string, unknown>) => out({ ...fields });
  const model = job === "other-model" ? "gpt-other" : at("-m");
  const item = (type: string, more: Record<string, unknown> = {}) => event({ type: "item.completed", item: { id: `item_${type}`, type, ...more } });
  const started = () => {
    event({ type: "thread.started", thread_id: "fake-thread-1", model });
    event({ type: "turn.started" });
  };
  switch (job) {
    case "ok": {
      started();
      item("command_execution", { command: "ls", exit_code: 0 });
      // A build edits (the sandbox lets it): a file in the folder of the job says so.
      if (sandbox === "workspace-write") writeFileSync(join(cwd, "made-by-codex.txt"), "edited inside the sandbox\n");
      // The documents a job of the workflow makes (FAKE_CODEX_MAKES: paths of the folder of the
      // job, comma-separated): written as a model would write one, with no mark of any workflow.
      // Written whatever the sandbox: a review that writes is what the runner's guard is for.
      const madeList = (process.env.FAKE_CODEX_MAKES ?? "").split(",").filter((x) => x !== "");
      for (const made of madeList) {
        mkdirSync(dirname(join(cwd, made)), { recursive: true });
        writeFileSync(join(cwd, made), `# ${basename(made)}\n\nThe goal of this document.\n`);
      }
      // FAKE_CODEX_STAGES=1: the job stages what it made, as a job that commits would.
      if (process.env.FAKE_CODEX_STAGES === "1" && madeList.length > 0) spawnSync("git", ["-C", cwd, "add", "--", ...madeList]);
      if (sandbox === "workspace-write") item("file_change", { changes: [] });
      item("agent_message", { text: "The row is fixed. ANSWER-CODEX-MARKER-5b2a" });
      writeFileSync(answer, last);
      event({ type: "turn.completed", usage: { input_tokens: 1000, cached_input_tokens: 400, output_tokens: 200 } });
      break;
    }
    case "limit":
      // It worked, then the plan said no: the work it did stays where it is.
      started();
      if (sandbox === "workspace-write") writeFileSync(join(cwd, "partial.txt"), "work before the limit\n");
      item("command_execution", { command: "bun test", exit_code: 0 });
      event({ type: "turn.failed", error: { message: "You've hit your usage limit. Try again at 3:00 PM." } });
      process.exit(1);
      break;
    case "error-event":
      started();
      event({ type: "error", message: "the response of the model could not be read" });
      process.exit(1);
      break;
    case "slow": {
      // For the live report of a job (RFC-056): the events come one after another, each
      // with a text that must never reach a report; and lines that are not events of the
      // shape a report keeps come between them.
      const pause = Number(process.env.FAKE_CODEX_SLOW_MS ?? 1200);
      started();
      await Bun.sleep(pause);
      process.stdout.write("this line is not JSON at all: SECRET-EVENT-TEXT-MARKER\n");
      event({ type: "WEIRD TYPE with spaces", text: "SECRET-EVENT-TEXT-MARKER" });
      await Bun.sleep(pause);
      item("command_execution", { command: "cat a-file", aggregated_output: "SECRET-EVENT-TEXT-MARKER", exit_code: 0 });
      await Bun.sleep(pause);
      item("agent_message", { text: "SECRET-EVENT-TEXT-MARKER: the answer is ANSWER-CODEX-MARKER-5b2a" });
      writeFileSync(answer, last);
      event({ type: "turn.completed", usage: { input_tokens: 1000, cached_input_tokens: 400, output_tokens: 200 } });
      break;
    }
    case "kinds": {
      // For the bound of a report: twenty kinds of events, more than a report keeps apart.
      started();
      for (let i = 0; i < 20; i++) event({ type: `kind${i}`, text: "SECRET-EVENT-TEXT-MARKER" });
      writeFileSync(answer, last);
      event({ type: "turn.completed", usage: { input_tokens: 1000, cached_input_tokens: 400, output_tokens: 200 } });
      break;
    }
    case "invalid":
      process.stdout.write("not json at all\n");
      break;
    case "empty":
      break;
    case "no-turn":
      started();
      item("agent_message", { text: "half an answer" });
      break;
    case "no-usage":
      started();
      event({ type: "turn.completed" });
      break;
    case "other-model":
      started();
      event({ type: "turn.completed", usage: { input_tokens: 10, cached_input_tokens: 0, output_tokens: 1 } });
      break;
    case "crash":
      process.stderr.write("boom: the CLI itself failed\n");
      process.exit(70);
      break;
    case "hang":
      started();
      await Bun.sleep(30_000);
      break;
    default:
      process.stderr.write(`fake-codex: unknown job scenario ${job}\n`);
      process.exit(65);
  }
} else {
  process.stderr.write("fake-codex: app-server, or exec\n");
  process.exit(64);
}
