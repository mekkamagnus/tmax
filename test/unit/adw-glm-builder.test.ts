// adw-glm-builder.test.ts — the builder stage (RFC-056 phase 2, checkpoint 3) through the real
// dispatch path of the task controls:
//   bun adws/engine/bundle/adw-gate.js task ask … -- bun adws/engine/bundle/adw-gate.js glm …
// The provider is a FAKE (adws/engine/fixtures/glm/fake-claude): one executable that answers
// like the CLI's print mode. No model is called. Every scenario uses a task of its own in a
// private folder.
import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FX = join(ROOT, "adws", "engine", "fixtures", "glm");
const FAKE = join(FX, "fake-claude");
const SETTINGS = join(FX, "settings.json"); // names the model `glm-fake`
const PROMPT = readFileSync(join(FX, "prompt.txt"), "utf8");
const PROMPT_MARKER = "PROMPT-MARKER-7f3a";
const ANSWER_MARKER = "ANSWER-MARKER-9c1e";

const privateFolders: string[] = [];

afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
});

type Run = { code: number | null; out: string; err: string; all: string; ms: number };

function sandbox(): { agents: string; out: string; cwd: string; echo: string } {
  const folder = mkdtempSync(join(tmpdir(), "adw-glm-test."));
  privateFolders.push(folder);
  const agents = join(folder, "agents");
  mkdirSync(agents);
  mkdirSync(join(folder, "cwd"));
  return { agents, out: join(folder, "out"), cwd: join(folder, "cwd"), echo: join(folder, "echo.jsonl") };
}

function task(agents: string, id: string, args: string[], env: Record<string, string> = {}): Run {
  const started = performance.now();
  // The flags of the task go before the `--` that starts the command.
  const cut = args.indexOf("--");
  const words = cut < 0 ? [...args, "--id", id, "--agents-dir", agents] : [...args.slice(0, cut), "--id", id, "--agents-dir", agents, ...args.slice(cut)];
  const result = Bun.spawnSync(["bun", BUNDLE, "task", ...words], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ADW_GATE_COUNTER: join(dirname(agents), "launches.txt"), ...env },
  });
  const out = result.stdout.toString();
  const err = result.stderr.toString();
  return { code: result.exitCode, out, err, all: out + err, ms: Math.round(performance.now() - started) };
}

function dirname(path: string): string {
  return path.slice(0, path.lastIndexOf("/"));
}

const JUSTIFICATION = [
  "--kind", "delegate",
  "--question", "the row of #412 takes its date from UTC",
  "--reason", "the fix is one file and the test runs outside the model",
  "--scope", "test/unit/buffer-default-directory.test.ts",
  "--expect", "the row takes the date the command takes",
  "--stop", "when the one row is changed, or the deadline",
  "--estimate-ms", "60000",
  "--estimate-tokens", "5000",
  "--role", "build",
  "--provider", "glm",
] as const;

/** A request of the builder stage, run through `task ask` with the fake as the provider. */
function build(box: ReturnType<typeof sandbox>, request: string, scenario: string, stage: string[] = [], reserveModel = "glm-fake"): Run {
  return task(box.agents, "t1", [
    // The question names the request: a second request with the same question is a duplicate assignment.
    "ask", "--request", request, ...JUSTIFICATION, "--question", `the row of #412 takes its date from UTC (${request})`, "--model", reserveModel,
    "--", "bun", BUNDLE, "glm", "--prompt", join(FX, "prompt.txt"), "--out", box.out, "--settings", SETTINGS, "--provider", FAKE, "--cwd", box.cwd, "--deadline-ms", "5000", ...stage,
  ], { FAKE_CLAUDE_SCENARIO: scenario, FAKE_CLAUDE_ECHO: box.echo });
}

function opened(box: ReturnType<typeof sandbox>, tokens = 50000): Run {
  return task(box.agents, "t1", ["open", "--calls", "4", "--time-ms", "600000", "--tokens", String(tokens)]);
}

const job = (box: ReturnType<typeof sandbox>) => JSON.parse(readFileSync(join(box.out, "job.json"), "utf8"));
/** What the command of a request printed (its error output), where the child wrapper keeps it. */
const childLog = (box: ReturnType<typeof sandbox>, request: string) => readFileSync(join(box.agents, "t1", "p2-task", "receipts", `${request}.log`), "utf8");
const status = (box: ReturnType<typeof sandbox>) => JSON.parse(task(box.agents, "t1", ["status", "--json"]).out);
const echoes = (box: ReturnType<typeof sandbox>) =>
  existsSync(box.echo) ? readFileSync(box.echo, "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)) : [];
const ledgerText = (box: ReturnType<typeof sandbox>) =>
  readdirSync(join(box.agents, "t1", "p2-task", "ledger"))
    .sort()
    .map((name) => readFileSync(join(box.agents, "t1", "p2-task", "ledger", name), "utf8"))
    .join("");

/** The whole command line the stage builds for the CLI: nothing more, nothing less. */
const PINNED_ARGS = [
  "-p", "--output-format", "json", "--model", "glm-fake",
  "--no-session-persistence", "--disable-slash-commands", "--strict-mcp-config",
  "--tools", "Read,Edit,Grep,Glob",
  "--allowedTools", "Read", "Grep", "Glob", "Edit",
  "--disallowedTools", "Write", "Bash", "Task", "Agent", "Skill", "WebFetch", "WebSearch",
];

describe("adw glm: the builder stage through the task dispatch, with a fake provider", () => {
  test("the example of the README runs as it is written (the fake in place of the CLI: the only changes are the folder of the ledger, the model and the prompt)", () => {
    const box = sandbox();
    const readme = readFileSync(join(ROOT, "adws", "engine", "README.md"), "utf8");
    const start = readme.indexOf("## The builder stage");
    const block = readme.slice(readme.indexOf("```sh", start) + 5);
    const lines = block.slice(0, block.indexOf("```")).split("\n").filter((l) => l !== "" && !l.startsWith("#"));
    // `sh -e` without a condition: a line that fails ends the example, as it would end for a reader.
    const asRun = lines
      .join("\n")
      .replace("A=agents", `A=${box.agents}`)
      .replaceAll("job/b1", box.out)
      .replace("B=adws/engine/bundle/adw-gate.js", `B=${BUNDLE}`)
      .replaceAll("--prompt job/prompt.md", `--prompt ${join(FX, "prompt.txt")}`)
      .replaceAll("glm-5.4", "glm-fake")
      .replaceAll("-- bun $B glm ", `-- bun $B glm --provider ${FAKE} `);
    const run = Bun.spawnSync(["sh", "-e", "-c", asRun], {
      cwd: ROOT, env: { ...process.env, FAKE_CLAUDE_ECHO: box.echo }, stdout: "pipe", stderr: "pipe",
    });
    // The example's task is `t2` (the other scenarios use `t1`).
    const report = (args: string[]) => task(box.agents, "t2", args);
    const all = run.stdout.toString() + run.stderr.toString() + report(["status"]).out + readFileSync(join(box.agents, "t2", "p2-task", "receipts", "b1.log"), "utf8");
    expect([run.exitCode, all]).toEqual([0, expect.not.stringContaining("refused")]);
    // Shadow decided and started nothing; the one launch is the ask.
    expect(echoes(box)).toHaveLength(1);
    expect(JSON.parse(report(["status", "--json"]).out).usage).toEqual([
      expect.objectContaining({ role: "build", provider: "glm", model: "glm-fake", attempts: 1, calls: 1, tokensCharged: 650, tokensReported: 650, creditsKnown: null, creditsUnknown: 1 }),
    ]);
  });

  test("a job that succeeds: its usage is settled once, with its model, and the CLI was asked exactly what is pinned", () => {
    const box = sandbox();
    opened(box);
    const r = build(box, "b1", "ok");
    expect([r.code, r.all]).toEqual([0, expect.not.stringContaining("refused")]);
    console.log(`    a successful job: ${r.ms} ms`);
    // What the CLI was asked: the pinned arguments, the model, the folder, and the prompt on its input only.
    expect(echoes(box)).toHaveLength(1);
    const asked = echoes(box)[0];
    expect(asked.argv).toEqual(PINNED_ARGS);
    expect(realpathSync(asked.cwd)).toBe(realpathSync(box.cwd));
    expect(asked.stdin).toBe(PROMPT);
    expect(asked.argv.join(" ")).not.toContain(PROMPT_MARKER);
    for (const tool of ["Bash", "Task", "Agent", "Write", "Skill"]) expect(asked.argv[asked.argv.indexOf("--tools") + 1]).not.toContain(tool);
    // The job's summary: the verdict, the identity, the counts. No prompt, no answer.
    const j = job(box);
    expect(j).toMatchObject({
      status: "success", exit: 0, model: "glm-fake", reportedModels: ["glm-fake"], subtype: "success", turns: 3,
      tokens: { inputTokens: 350, outputTokens: 300, cachedTokens: 200 }, estimatedMilliUsd: 12,
    });
    expect(j.identity).toContain("confirmed");
    expect(JSON.stringify(j)).not.toContain(PROMPT_MARKER);
    expect(JSON.stringify(j)).not.toContain(ANSWER_MARKER);
    // The ledger: one attempt, charged what was reported, under the model the request reserved.
    // The 0.0123 USD the CLI says are NOT credits: the provider reported none, so they are unknown.
    const s = status(box);
    expect(s.usage).toEqual([
      { role: "build", provider: "glm", model: "glm-fake", attempts: 1, calls: 1, timeMs: expect.any(Number), tokensCharged: 650, tokensReported: 650, tokensUnknown: 0, creditsKnown: null, creditsUnknown: 1 },
    ]);
    expect(s.creditSources).toEqual([]);
    expect(s.used).toEqual({ calls: 1, timeMs: expect.any(Number), tokens: 650 });
  });

  test("the raw output and the answer are private, and are in none of the records of the ledger", () => {
    const box = sandbox();
    opened(box);
    expect(build(box, "b1", "ok").code).toBe(0);
    expect(ledgerText(box)).not.toContain(PROMPT_MARKER);
    expect(ledgerText(box)).not.toContain(ANSWER_MARKER);
    // They are there for the owner alone: the folder the caller named, each file for its owner.
    const raw = join(box.out, "stdout.json");
    expect(readFileSync(raw, "utf8")).toContain(ANSWER_MARKER);
    expect(statSync(raw).mode & 0o777).toBe(0o600);
    expect(statSync(join(box.out, "job.json")).mode & 0o777).toBe(0o600);
  });

  test("a request asked for again launches nothing: the attempt is settled once", () => {
    const box = sandbox();
    opened(box);
    expect(build(box, "b1", "ok").code).toBe(0);
    const again = build(box, "b1", "ok");
    expect(again.code).toBe(0);
    expect(again.out).toContain("settled already");
    expect(again.out).toContain("launches by this invocation: 0");
    expect(echoes(box)).toHaveLength(1);
    expect(status(box).used.calls).toBe(1);
    // … and a failed one is not retried either: it is reported as the failure it was.
    const other = sandbox();
    opened(other);
    expect(build(other, "b1", "error").code).toBe(1);
    const failedAgain = build(other, "b1", "error");
    expect(failedAgain.code).toBe(1);
    expect(failedAgain.out).toContain("settled already");
    expect(echoes(other)).toHaveLength(1);
  });

  // (eight scenarios, each a task, a job through the dispatch and a status: about 5 s on this machine, at the
  // default of 5 s of Bun; 2026-12-14)
  test("what cannot stand is never a success: an error, a job out of turns, an answer that is not a result, another model", 60_000, () => {
    const cases: Array<[string, string, number]> = [
      ["error", "failed", 1],
      ["error-flagged", "failed", 1], // the subtype says success and the flag says error: the flag wins
      ["max-turns", "failed", 1],
      ["invalid", "invalid-response", 2],
      ["empty", "invalid-response", 2],
      ["other-model", "other-model", 3],
      ["two-models", "other-model", 3],
      ["crash", "crashed", 70],
    ];
    for (const [scenario, statusName, exit] of cases) {
      const box = sandbox();
      opened(box);
      const r = build(box, "b1", scenario);
      const j = job(box);
      expect([scenario, j.status, j.exit]).toEqual([scenario, statusName, exit]);
      expect([scenario, j.identity]).toEqual([scenario, expect.stringContaining("not confirmed")]);
      const s = status(box);
      expect([scenario, s.used.calls]).toEqual([scenario, 1]); // every attempt is charged: never free
      if (scenario === "other-model") {
        // One other model answered: its tokens are not this reservation's to settle. The ledger
        // refuses the receipt, the reservation stays open, and the task is held for a reconciliation.
        expect([r.code, r.all]).toEqual([6, expect.stringContaining("names the model `glm-other`")]);
        expect(s.openReservations).toEqual([{ request: "b1", timeMs: 60000 }]);
      } else {
        expect([scenario, r.code, r.all]).toEqual([scenario, 1, expect.stringContaining("exit 1")]);
        expect(s.openReservations).toEqual([]);
      }
    }
  });

  test("usage nobody reported stays unknown, and the reservation stays charged; a cost of 0 for tokens used is no price", () => {
    const box = sandbox();
    opened(box);
    // An answer that names no model and no usage confirms nothing: it is not a success, and what
    // was reserved stays charged as unknown.
    const none = build(box, "b1", "no-usage");
    expect([none.code, job(box).status]).toEqual([1, "other-model"]);
    expect(status(box).usage[0]).toMatchObject({ tokensCharged: 5000, tokensReported: 0, tokensUnknown: 1, creditsKnown: null, creditsUnknown: 1 });
    expect(status(box).creditSources).toEqual([]);

    const free = sandbox();
    opened(free);
    expect(build(free, "b1", "zero-cost").code).toBe(0);
    expect(status(free).usage[0]).toMatchObject({ tokensCharged: 650, tokensReported: 650, tokensUnknown: 0, creditsKnown: null, creditsUnknown: 1 });
    expect(job(free).estimateNote).toContain("no price for this model");

    const partial = sandbox();
    opened(partial);
    expect([build(partial, "b1", "partial-cost").code, job(partial).status]).toEqual([1, "other-model"]); // two models named: the identity is not confirmed
    expect(status(partial).usage[0]).toMatchObject({ creditsKnown: null, creditsUnknown: 1 }); // one of the two has no price: the cost is unknown
  });

  test("a provider that cannot be found, or that runs past its deadline, is no success; its usage is unknown", () => {
    const missing = sandbox();
    opened(missing);
    const notFound = build(missing, "b1", "ok", ["--provider", "/no/such/claude"]);
    expect(notFound.code).toBe(1);
    expect(job(missing)).toMatchObject({ status: "not-found", exit: 127, tokens: null, estimatedMilliUsd: null });
    expect(status(missing).usage[0]).toMatchObject({ tokensCharged: 5000, tokensUnknown: 1 });

    const slow = sandbox();
    opened(slow);
    const started = performance.now();
    const timedOut = build(slow, "b1", "hang", ["--deadline-ms", "400"]);
    console.log(`    a job past its deadline of 400 ms: ${Math.round(performance.now() - started)} ms`);
    expect(timedOut.code).toBe(1);
    expect(job(slow)).toMatchObject({ status: "timed-out", exit: 124, tokens: null });
  });

  test("the model is the one given, or the one the settings name; none named is refused before anything starts", () => {
    const none = sandbox();
    opened(none);
    const refused = build(none, "b1", "ok", ["--settings", join(FX, "settings-no-model.json")], "glm-fake");
    expect(refused.code).toBe(1);
    expect(childLog(none, "b1")).toContain("no model");
    expect(echoes(none)).toHaveLength(0); // nothing was started
    expect(existsSync(join(none.out, "job.json"))).toBe(false); // the stage refused before any job

    const given = sandbox();
    opened(given);
    // The reservation and the stage name one model, `glm-given`, given and not read from the settings.
    const r = task(given.agents, "t1", [
      "ask", "--request", "b1", ...JUSTIFICATION, "--model", "glm-given",
      "--", "bun", BUNDLE, "glm", "--prompt", join(FX, "prompt.txt"), "--out", given.out, "--model", "glm-given", "--settings", join(FX, "settings-no-model.json"), "--provider", FAKE, "--cwd", given.cwd,
    ], { FAKE_CLAUDE_SCENARIO: "ok", FAKE_CLAUDE_ECHO: given.echo });
    // The CLI was asked for the model that was given…
    expect(echoes(given)[0].argv[4]).toBe("glm-given");
    // …and the fake reports `glm-fake`: the identity is not confirmed, the job is not a success,
    // and the usage is not attributed to a model that did not answer: nothing is settled.
    expect([r.code, job(given).status]).toEqual([6, "other-model"]);
    expect(r.all).toContain("names the model `glm-fake`, and the reservation names `glm-given`");
    expect(status(given).usage).toEqual([]);
    expect(status(given).openReservations).toEqual([{ request: "b1", timeMs: 60000 }]);
  });

  test("the model of the usage must be the model reserved: a receipt of another model settles nothing", () => {
    const box = sandbox();
    opened(box);
    // The reservation names `glm-reserved`; the stage asks for `glm-fake` (the settings) and the
    // CLI reports `glm-fake`: the ledger refuses the receipt, which names a model that was not reserved.
    const r = build(box, "b1", "ok", [], "glm-reserved");
    expect(r.code).toBe(6);
    expect(r.all).toContain("names the model `glm-fake`, and the reservation names `glm-reserved`");
    const s = status(box);
    expect(s.openReservations).toEqual([{ request: "b1", timeMs: 60000 }]);
    expect(s.usage).toEqual([]); // nothing was settled under a model that did not answer
    expect(s.held).toMatchObject({ request: "b1", rule: "unknown-outcome" });
  });

  test("the dollars the CLI estimates are never the credits of the task, in a group of mixed sources too", () => {
    const box = sandbox();
    opened(box, 20000);
    // b1: the builder stage. The CLI says the job cost 0.0123 USD (its price table).
    expect(build(box, "b1", "ok").code).toBe(0);
    expect(job(box).estimatedMilliUsd).toBe(12);
    expect(job(box).estimateNote).toContain("0.0123");
    expect(JSON.parse(readFileSync(join(box.agents, "t1", "p2-task", "receipts", "b1.json"), "utf8"))).not.toHaveProperty("credits");
    expect(ledgerText(box)).not.toContain("claude-cli");
    expect(ledgerText(box)).not.toContain("0.012");
    // b2: the same group (role, provider, model), a command that reports real credits from another source.
    const reported = task(box.agents, "t1", [
      "ask", "--request", "b2", ...JUSTIFICATION, "--question", "a usage file with credits, given by a bill (b2)", "--model", "glm-fake",
      "--", "bun", "-e",
      "require('node:fs').writeFileSync(process.env.ADW_TASK_USAGE, JSON.stringify({ inputTokens: 100, outputTokens: 0, cachedTokens: 0, credits: 0.5, costSource: 'bill' }))",
    ]);
    expect([reported.code, reported.all]).toEqual([0, expect.not.stringContaining("refused")]);
    // The group sums the credits that were reported (0.5, by the bill) and counts the other attempt
    // as unknown. The estimate of the CLI is in none of it.
    const s = status(box);
    expect(s.usage).toEqual([
      expect.objectContaining({ role: "build", provider: "glm", model: "glm-fake", attempts: 2, calls: 2, tokensCharged: 750, tokensReported: 750, tokensUnknown: 0, creditsKnown: 0.5, creditsUnknown: 1 }),
    ]);
    expect(s.creditSources).toEqual(["bill"]);
    expect(task(box.agents, "t1", ["status"]).out).toContain("credits 0.5 known, 1 unknown");
  });

  test("the output of the command is private from its creation: a fresh folder for the owner alone, while it runs, and after the deadline ends it", () => {
    const mode = (path: string) => (statSync(path).mode & 0o777).toString(8);
    const files = (box: ReturnType<typeof sandbox>) => [mode(box.out), mode(join(box.out, "stdout.json")), mode(join(box.out, "stderr.log"))];
    const box = sandbox();
    opened(box);
    // The folder of the job is not there: the stage makes it, and nothing wider.
    expect(existsSync(box.out)).toBe(false);
    expect(build(box, "b1", "ok").code).toBe(0);
    // What the command saw while it ran, and what is left.
    expect(echoes(box)[0].modes).toEqual(["600", "600"]);
    expect(files(box)).toEqual(["700", "600", "600"]);
    expect(mode(join(box.out, "job.json"))).toBe("600");

    // A command the deadline ends: the files are closed, and stay private.
    const slow = sandbox();
    opened(slow);
    expect(build(slow, "b1", "hang", ["--deadline-ms", "400"]).code).toBe(1);
    expect(echoes(slow)[0].modes).toEqual(["600", "600"]);
    expect(files(slow)).toEqual(["700", "600", "600"]);
  });

  test("a folder of the job that is there already is refused before anything starts: its data and its permissions are not touched", () => {
    const mode = (path: string) => (statSync(path).mode & 0o777).toString(8);
    // A folder the caller gave, open to everybody, holding a file of a job before.
    const box = sandbox();
    mkdirSync(box.out);
    writeFileSync(join(box.out, "stdout.json"), "the answer of a job before\n");
    mkdirSync(join(box.out, "keep"));
    chmodSync(box.out, 0o757);
    chmodSync(join(box.out, "stdout.json"), 0o644);
    chmodSync(join(box.out, "keep"), 0o777);
    opened(box);
    const r = build(box, "b1", "ok");
    expect([r.code, childLog(box, "b1")]).toEqual([1, expect.stringContaining("the folder of the job is there already")]);
    expect(echoes(box)).toHaveLength(0); // nothing was started
    expect(readdirSync(box.out).sort()).toEqual(["keep", "stdout.json"]); // no job.json, no stderr.log: no job
    expect(readFileSync(join(box.out, "stdout.json"), "utf8")).toBe("the answer of a job before\n");
    expect([mode(box.out), mode(join(box.out, "stdout.json")), mode(join(box.out, "keep"))]).toEqual(["757", "644", "777"]);
    // The failed request is charged as unknown, like any other: it is never a success.
    expect(status(box).usage[0]).toMatchObject({ attempts: 1, calls: 1, tokensReported: 0, tokensUnknown: 1 });
  });

  test("the tools and the model are pinned: no argument widens them", () => {
    const box = sandbox();
    opened(box);
    const refusedStages = [["--allow", "Bash"], ["--claude-arg", "--tools"], ["--tools", "Task,Agent"], ["--provider", "claude --tools Task"]];
    refusedStages.forEach((stage, i) => {
      const request = `b${i + 1}`;
      const r = build(box, request, "ok", stage);
      // The stage refuses the argument before any job: the request fails, and its log says why.
      expect([stage.join(" "), r.code, r.all]).toEqual([stage.join(" "), 1, expect.stringContaining("exit 1")]);
      expect(childLog(box, request)).toContain(i < 3 ? "unknown argument" : "the path of one executable file");
      expect(existsSync(join(box.out, "job.json"))).toBe(false);
    });
    expect(echoes(box)).toHaveLength(0);
    // A budget is a bound, given to the CLI as what it is.
    const bounded = sandbox();
    opened(bounded);
    expect(build(bounded, "b1", "ok", ["--max-budget-milli-usd", "250"]).code).toBe(0);
    expect(echoes(bounded)[0].argv.slice(-2)).toEqual(["--max-budget-usd", "0.25"]);
  });

  test("shadow: the decision only, with no record and no launch", () => {
    const box = sandbox();
    opened(box);
    const before = readdirSync(join(box.agents, "t1", "p2-task", "ledger")).sort().join(",");
    const r = task(box.agents, "t1", ["shadow", "--request", "b1", ...JUSTIFICATION, "--model", "glm-fake", "--", "bun", BUNDLE, "glm"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("would be ALLOWED: it would reserve 60000 ms and 5000 tokens");
    expect(r.out).toContain("nothing was written and nothing was started");
    expect(readdirSync(join(box.agents, "t1", "p2-task", "ledger")).sort().join(",")).toBe(before);
    expect(echoes(box)).toHaveLength(0);
  });
});
