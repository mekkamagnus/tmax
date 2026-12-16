// adw-auto-route.test.ts — the route of a job through the real dispatch path of the task
// controls (RFC-056, checkpoint 3b):
//   bun adws/engine/bundle/adw-gate.js task job --route codex-first|glm-auto --role build|review …
// Codex is a FAKE (adws/engine/fixtures/quota/fake-codex: an app server and an `exec`) and GLM
// is a FAKE (adws/engine/fixtures/glm/fake-claude). No model is called, no quota is read from
// an account. Every case uses a task of its own in a private folder.
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FAKE_CODEX = join(ROOT, "adws", "engine", "fixtures", "quota", "fake-codex");
const FAKE_CLAUDE = join(ROOT, "adws", "engine", "fixtures", "glm", "fake-claude");
const PROMPT_FILE = join(ROOT, "adws", "engine", "fixtures", "glm", "prompt.txt");
const PROMPT = readFileSync(PROMPT_FILE, "utf8");

const privateFolders: string[] = [];
const children: number[] = [];

afterAll(() => {
  for (const pid of children) {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      /* already gone */
    }
  }
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
});

type Run = { code: number | null; out: string; err: string; all: string; ms: number };
type Box = { folder: string; agents: string; cwd: string; codex: string; claude: string; out: (request: string) => string };

function sandbox(): Box {
  const folder = mkdtempSync(join(tmpdir(), "adw-route-test."));
  privateFolders.push(folder);
  const agents = join(folder, "agents");
  mkdirSync(agents);
  mkdirSync(join(folder, "cwd"));
  return { folder, agents, cwd: join(folder, "cwd"), codex: join(folder, "codex.jsonl"), claude: join(folder, "claude.jsonl"), out: (request) => join(folder, `out-${request}`) };
}

function task(agents: string, id: string, args: string[], env: Record<string, string> = {}): Run {
  const started = performance.now();
  // The flags of the task go before the `--` that starts a command (a job has no command).
  const cut = args.indexOf("--");
  const words = cut < 0 ? [...args, "--id", id, "--agents-dir", agents] : [...args.slice(0, cut), "--id", id, "--agents-dir", agents, ...args.slice(cut)];
  const result = Bun.spawnSync(["bun", BUNDLE, "task", ...words], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...env } });
  const out = result.stdout.toString();
  const err = result.stderr.toString();
  return { code: result.exitCode, out, err, all: out + err, ms: Math.round(performance.now() - started) };
}

const openTask = (agents: string, id = "t1", calls = 8) => task(agents, id, ["open", "--calls", String(calls), "--time-ms", "600000", "--tokens", "50000"]);

/** The five flags of the delegation, and the budget asked for. */
const asked = (request: string) => [
  "--question", `the row of #412 takes its date from UTC (${request})`,
  "--reason", "the fix is one row; the tests run outside the model",
  "--scope", "test/unit/buffer-default-directory.test.ts",
  "--expect", "the row takes the local date",
  "--stop", "when the one row is changed, or the deadline",
  "--estimate-ms", "60000", "--estimate-tokens", "5000",
];

// A time of day in Shanghai (UTC+8), in milliseconds since the epoch.
const shanghai = (year: number, month: number, day: number, hour: number, minute: number) => Date.UTC(year, month - 1, day, hour - 8, minute);
const MON_1359 = shanghai(2026, 12, 14, 13, 59); // a Monday
const MON_1400 = shanghai(2026, 12, 14, 14, 0);
const MON_1759 = shanghai(2026, 12, 14, 17, 59);
const MON_1800 = shanghai(2026, 12, 14, 18, 0);
const SAT_1400 = shanghai(2026, 12, 19, 14, 0);
const SUN_1400 = shanghai(2026, 12, 20, 14, 0);

type JobOptions = {
  route?: string;
  role?: string;
  now?: number;
  quota?: string;
  work?: string;
  glmReports?: string;
  shadow?: boolean;
  extra?: string[];
  quotaDeadlineMs?: number;
};

/** A job asked of the task controls, with the two stand-ins. */
function job(box: Box, request: string, o: JobOptions = {}): Run {
  const now = o.now ?? MON_1359;
  return task(box.agents, "t1", [
    "job", "--request", request, "--route", o.route ?? "codex-first", "--role", o.role ?? "build", ...asked(request),
    "--prompt", PROMPT_FILE, "--out", box.out(request), "--cwd", box.cwd, "--now-ms", String(now),
    "--quota-deadline-ms", String(o.quotaDeadlineMs ?? 5000), "--deadline-ms", "5000",
    "--codex", FAKE_CODEX, "--glm", FAKE_CLAUDE, ...(o.shadow ? ["--shadow"] : []), ...(o.extra ?? []),
  ], {
    FAKE_CODEX_QUOTA: o.quota ?? "ok",
    FAKE_CODEX_JOB: o.work ?? "ok",
    FAKE_CODEX_NOW_MS: String(now),
    FAKE_CODEX_ECHO: box.codex,
    FAKE_CLAUDE_SCENARIO: "ok",
    FAKE_CLAUDE_ECHO: box.claude,
    FAKE_CLAUDE_REPORTS: o.glmReports ?? "glm-fake",
  });
}

type Echo = Record<string, any>;
const lines = (path: string): Echo[] => (existsSync(path) ? readFileSync(path, "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)) : []);
/** What the stand-in for Codex was asked: `servers` (the app server) and `execs` (a job). */
const codexOf = (box: Box) => {
  const all = lines(box.codex);
  return { all, servers: all.filter((e) => e.mode === "app-server"), execs: all.filter((e) => e.mode === "exec") };
};
const claudeOf = (box: Box) => lines(box.claude);
const ledgerNames = (box: Box, id = "t1") => readdirSync(join(box.agents, id, "p2-task", "ledger")).sort();
const ledgerLines = (box: Box, id = "t1"): Record<string, any>[] => ledgerNames(box, id).map((n) => JSON.parse(readFileSync(join(box.agents, id, "p2-task", "ledger", n), "utf8")));
/** The first of a list: when there is none, the case fails and says so. */
function first<T>(xs: T[] | undefined, what: string): T {
  if (!xs || xs.length === 0) throw new Error(`no ${what} to read`);
  return xs[0] as T;
}
/** The model the CLI was asked for: the word after its flag (never a position: the stream adds words before it). */
const modelAsked = (argv: string[]): string => argv[argv.indexOf("--model") + 1]!;

/** The reservation of a request: where the job went, and why (its note). */
function reservationOf(box: Box, request: string, id = "t1"): Record<string, any> {
  const line = ledgerLines(box, id).find((l) => l.kind === "reserved" && l.request === request);
  if (!line) throw new Error(`no reservation of ${request}: the ledger holds ${ledgerLines(box, id).map((l) => l.kind).join(", ") || "nothing"}`);
  return line;
}
const status = (box: Box, id = "t1") => JSON.parse(task(box.agents, id, ["status", "--json"]).out);
const jobJson = (box: Box, request: string) => JSON.parse(readFileSync(join(box.out(request), "job.json"), "utf8"));

/** The whole command line the stage builds for Codex. */
const codexArgv = (sandboxKind: string, model: string, cwd: string, out: string) => [
  "exec", "--json", "--color", "never", "--ephemeral", "--ignore-user-config",
  "-s", sandboxKind, "-C", cwd, "-m", model,
  "-c", 'approval_policy="never"',
  "-c", 'web_search="disabled"',
  "-c", "sandbox_workspace_write.network_access=false",
  "-c", "sandbox_workspace_write.writable_roots=[]",
  "--disable", "apps", "--disable", "browser_use", "--disable", "browser_use_external", "--disable", "computer_use", "--disable", "hooks", "--disable", "image_generation",
  "-o", `${out}/answer.md`,
  "-",
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(ready: () => boolean, limitMs: number, what: string): Promise<void> {
  const until = performance.now() + limitMs;
  while (!ready()) {
    if (performance.now() > until) throw new Error(`waited ${limitMs} ms for ${what}`);
    await sleep(20);
  }
}

describe("adw task job: where a job goes, through the real dispatch path, with stand-ins", () => {
  test("codex-first with capacity: the job goes to Codex under the model its configuration names, and the ledger says so", () => {
    const box = sandbox();
    openTask(box.agents);
    const r = job(box, "j1", { role: "review" });
    expect([r.code, r.all]).toEqual([0, expect.not.stringContaining("refused")]);
    // The quota and the configuration were read, with the handshake first.
    const askedServer = codexOf(box).servers;
    expect(askedServer).toHaveLength(1);
    expect(first(askedServer, "reading")).toMatchObject({ seen: ["initialize", "initialized", "2", "3"], early: false });
    // The job itself: the pinned command line, the reserved model, the sandbox of the role, the prompt on its input.
    expect(codexOf(box).execs).toHaveLength(1);
    const run = first(codexOf(box).execs, "job of Codex");
    expect(run.argv).toEqual(codexArgv("read-only", "gpt-fake", box.cwd, box.out("j1")));
    expect(realpathSync(run.cwd)).toBe(realpathSync(box.cwd));
    expect(run.stdin).toBe(PROMPT);
    expect(claudeOf(box)).toHaveLength(0); // GLM is not asked
    expect(existsSync(join(box.cwd, "made-by-codex.txt"))).toBe(false); // a review edits nothing
    // The ledger: reserved under Codex and the model its configuration names, with the reason in the note.
    const reserved = reservationOf(box, "j1");
    expect(reserved).toMatchObject({ kind: "reserved", rkind: "delegate", role: "review", provider: "codex", model: "gpt-fake" });
    expect(reserved.note).toContain("route codex-first: Codex/gpt-fake");
    expect(reserved.note).toContain("primary 89 % used");
    expect(status(box).usage).toEqual([
      expect.objectContaining({ role: "review", provider: "codex", model: "gpt-fake", attempts: 1, tokensCharged: 1200, tokensReported: 1200, tokensUnknown: 0, creditsKnown: null, creditsUnknown: 1 }),
    ]);
    expect(status(box).creditSources).toEqual([]);
    expect(jobJson(box, "j1")).toMatchObject({ tool: "adw-codex", status: "success", exit: 0, model: "gpt-fake", identity: "confirmed: the run names the model `gpt-fake`", sandbox: "read-only", tokens: { inputTokens: 1000, outputTokens: 200, cachedTokens: 400 } });
  });

  test("a build runs in the write sandbox and edits; the reason is kept for the ledger", () => {
    const box = sandbox();
    openTask(box.agents);
    expect(job(box, "j1", { role: "build" }).code).toBe(0);
    expect(first(codexOf(box).execs, "job of Codex").argv).toEqual(codexArgv("workspace-write", "gpt-fake", box.cwd, box.out("j1")));
    expect(readFileSync(join(box.cwd, "made-by-codex.txt"), "utf8")).toBe("edited inside the sandbox\n");
    expect(reservationOf(box, "j1")).toMatchObject({ role: "build", provider: "codex", model: "gpt-fake" });
    expect(jobJson(box, "j1").items).toEqual({ command_execution: 1, file_change: 1, agent_message: 1 });
  });

  test("a window at 100 per cent: the job goes to GLM, with the model by the clock, and the reason names the window and its reset", () => {
    const cases: [string, string, number, string][] = [
      ["the primary window", "primary-exhausted", MON_1359, "glm-5.4"],
      ["the secondary window", "secondary-exhausted", MON_1400, "glm-5.3-flash"],
      ["both windows", "both-exhausted", MON_1759, "glm-5.3-flash"],
      ["at 18:00", "primary-exhausted", MON_1800, "glm-5.4"],
    ];
    for (const [what, quota, now, model] of cases) {
      const box = sandbox();
      openTask(box.agents);
      const r = job(box, "j1", { quota, now, glmReports: model });
      expect([what, r.code, r.all]).toEqual([what, 0, expect.not.stringContaining("refused")]);
      // The stage of GLM ran with the model reserved, and the model by the clock; Codex ran no job.
      expect([what, codexOf(box).execs.length]).toEqual([what, 0]);
      const askedCli = claudeOf(box);
      expect([what, askedCli.length]).toEqual([what, 1]);
      // the model by its flag: where it sits among the words depends on the format asked for (the stream, by default)
      expect([what, modelAsked(first(askedCli, "job of GLM").argv)]).toEqual([what, model]);
      const reserved = reservationOf(box, "j1");
      expect([what, reserved.provider, reserved.model]).toEqual([what, "glm", model]);
      expect([what, reserved.note]).toEqual([what, expect.stringContaining("route codex-first: Codex is passed over")]);
      expect([what, reserved.note]).toEqual([what, expect.stringContaining("% used, resets at ")]);
      expect([what, reserved.note]).toEqual([what, expect.stringContaining(model === "glm-5.3-flash" ? "peak hours" : "outside the peak hours")]);
      expect([what, first(status(box).usage, "attempt")]).toEqual([what, expect.objectContaining({ provider: "glm", model, attempts: 1, tokensCharged: 650 })]);
    }
  });

  test("a purchased balance changes nothing, and a reading without a word of credits is read the same", () => {
    for (const quota of ["with-credits", "unlimited-credits", "no-credits-field"]) {
      const box = sandbox();
      openTask(box.agents);
      const r = job(box, "j1", { quota, glmReports: "glm-5.4" });
      expect([quota, r.code]).toEqual([quota, 0]);
      expect([quota, reservationOf(box, "j1").provider]).toEqual([quota, "glm"]);
      expect([quota, codexOf(box).execs.length]).toEqual([quota, 0]);
    }
  });

  test("renewal: the quota is read fresh for each new job, and a job goes back to Codex when its window reads capacity", () => {
    const box = sandbox();
    openTask(box.agents);
    expect(job(box, "j1", { quota: "primary-exhausted", glmReports: "glm-5.4" }).code).toBe(0);
    expect(reservationOf(box, "j1").provider).toBe("glm");
    expect(job(box, "j2", { quota: "ok" }).code).toBe(0);
    expect(reservationOf(box, "j2")).toMatchObject({ provider: "codex", model: "gpt-fake" });
    expect(codexOf(box).servers).toHaveLength(2); // one reading for each new job
    expect(claudeOf(box)).toHaveLength(1);
    expect(codexOf(box).execs).toHaveLength(1);
  });

  test("a quota that cannot be trusted refuses the job under NO provider", 60000, () => {
    const refused: [string, string, string][] = [
      ["stale", "stale", "the reading is stale"],
      ["no reset time", "no-reset", "no reset time"],
      ["not a number", "invalid", "not a number"],
      ["a window missing", "missing-window", "is not in the answer"],
      ["an error from the server", "error", "not logged in"],
      ["the server ended first", "closes", "ended before it answered"],
      ["no limits at all", "no-rate-limits", "no rate limits"],
      ["usage not allowed and nothing at 100", "not-allowed", "not a confirmed exhaustion"],
    ];
    for (const [what, quota, said] of refused) {
      const box = sandbox();
      openTask(box.agents);
      const before = ledgerNames(box).join(",");
      const r = job(box, "j1", { quota });
      expect([what, r.code]).toEqual([what, 2]);
      expect([what, r.all]).toEqual([what, expect.stringContaining(said)]);
      expect([what, r.all]).toEqual([what, expect.stringContaining("no job goes anywhere")]);
      expect([what, r.all]).toEqual([what, expect.stringContaining("nothing was written and nothing was launched")]);
      expect([what, ledgerNames(box).join(",")]).toEqual([what, before]);
      expect([what, codexOf(box).execs.length + claudeOf(box).length]).toEqual([what, 0]);
      expect([what, existsSync(box.out("j1"))]).toEqual([what, false]);
    }
    // The configuration of Codex: no model named, or another provider, and no job goes to Codex.
    for (const config of ["config-no-model", "config-provider", "config-error"]) {
      const box = sandbox();
      openTask(box.agents);
      const r = task(box.agents, "t1", [
        "job", "--request", "j1", "--route", "codex-first", "--role", "build", ...asked("j1"),
        "--prompt", PROMPT_FILE, "--out", box.out("j1"), "--cwd", box.cwd, "--now-ms", String(MON_1359),
        "--quota-deadline-ms", "5000", "--deadline-ms", "5000", "--codex", FAKE_CODEX, "--glm", FAKE_CLAUDE,
      ], { FAKE_CODEX_QUOTA: "ok", FAKE_CODEX_JOB: "ok", FAKE_CODEX_NOW_MS: String(MON_1359), FAKE_CODEX_CONFIG: config, FAKE_CODEX_ECHO: box.codex, FAKE_CLAUDE_ECHO: box.claude });
      expect([config, r.code]).toEqual([config, 2]);
      expect([config, r.all]).toEqual([config, expect.stringContaining("Codex is not dispatched")]);
      expect([config, codexOf(box).execs.length + claudeOf(box).length]).toEqual([config, 0]);
    }
    // A server that does not answer in time, and one that cannot be started.
    const slow = sandbox();
    openTask(slow.agents);
    const hung = job(slow, "j1", { quota: "hang", quotaDeadlineMs: 700 });
    expect([hung.code, hung.all]).toEqual([2, expect.stringContaining("did not answer in time")]);
    expect(ledgerNames(slow)).toEqual(["00000000"]);
    const missing = sandbox();
    openTask(missing.agents);
    const gone = job(missing, "j1", { extra: ["--codex", "/no/such/codex"] });
    expect([gone.code, gone.all]).toEqual([2, expect.stringContaining("could not start")]);
  });

  test("read-only parity across the switch: a review edits nothing on either provider", () => {
    const onCodex = sandbox();
    openTask(onCodex.agents);
    expect(job(onCodex, "j1", { role: "review", quota: "ok" }).code).toBe(0);
    expect(first(codexOf(onCodex).execs, "job of Codex").argv).toContain("read-only");
    expect(first(codexOf(onCodex).execs, "job of Codex").argv).not.toContain("danger-full-access");
    expect(readdirSync(onCodex.cwd)).toEqual([]);

    const onGlm = sandbox();
    openTask(onGlm.agents);
    expect(job(onGlm, "j1", { role: "review", quota: "primary-exhausted", glmReports: "glm-5.4" }).code).toBe(0);
    const argv = first(claudeOf(onGlm), "job of GLM").argv;
    expect(argv[argv.indexOf("--tools") + 1]).toBe("Read,Grep,Glob");
    const allowed = argv.slice(argv.indexOf("--allowedTools") + 1, argv.indexOf("--disallowedTools"));
    expect(allowed).toEqual(["Read", "Grep", "Glob"]);
    expect(argv.slice(argv.indexOf("--disallowedTools") + 1)).toContain("Edit"); // and refused by name
    expect(jobJson(onGlm, "j1").tools).toBe("Read,Grep,Glob");
    expect(readdirSync(onGlm.cwd)).toEqual([]);

    // A build on GLM keeps Edit; no role has a shell.
    const build = sandbox();
    openTask(build.agents);
    expect(job(build, "j1", { role: "build", quota: "primary-exhausted", glmReports: "glm-5.4" }).code).toBe(0);
    const built = first(claudeOf(build), "job of GLM").argv;
    expect(built[built.indexOf("--tools") + 1]).toBe("Read,Edit,Grep,Glob");
    expect(built.slice(built.indexOf("--allowedTools") + 1, built.indexOf("--disallowedTools"))).toEqual(["Read", "Grep", "Glob", "Edit"]);
  });

  test("a duplicate never launches again, across the switch; in the shadow an unfinished request is only reported", 60000, async () => {
    // A request that ended: asked again when the quota is used up, it is reported as it ended.
    const done = sandbox();
    openTask(done.agents);
    expect(job(done, "j1", { quota: "ok" }).code).toBe(0);
    const before = ledgerNames(done).join(",");
    const again = job(done, "j1", { quota: "primary-exhausted" });
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is in the ledger already (settled, codex/gpt-fake)")]);
    expect(again.all).toContain("nothing is selected again");
    expect(again.all).toContain("a retry launches nothing");
    expect(ledgerNames(done).join(",")).toBe(before);
    expect(codexOf(done).servers).toHaveLength(1); // no new reading for a request the ledger knows
    expect(claudeOf(done)).toHaveLength(0);
    expect(codexOf(done).execs).toHaveLength(1);

    // A request that is unfinished: its worker died, its child still runs.
    const open = sandbox();
    openTask(open.agents);
    const slow = join(open.folder, "slow.sh");
    writeFileSync(slow, "sleep 20\n");
    const worker = Bun.spawn(["bun", BUNDLE, "task", "ask", "--request", "j1", "--kind", "delegate", ...asked("j1"), "--role", "build", "--provider", "codex", "--model", "gpt-fake", "--id", "t1", "--agents-dir", open.agents, "--", "sh", slow], {
      cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env },
    });
    const pidFile = join(open.agents, "t1", "p2-task", "receipts", "j1.pid");
    await waitFor(() => existsSync(pidFile), 5000, "the child to start");
    const child = Number(readFileSync(pidFile, "utf8").trim());
    children.push(child);
    process.kill(worker.pid, "SIGKILL");
    await worker.exited;
    expect(status(open).openReservations).toEqual([{ request: "j1", timeMs: 60000 }]);
    const ledgerBefore = ledgerNames(open).join(",");
    const shadow = job(open, "j1", { quota: "primary-exhausted", shadow: true });
    expect([shadow.code, shadow.all]).toEqual([0, expect.stringContaining("is in the ledger already (open, codex/gpt-fake)")]);
    expect(shadow.all).toContain("nothing was written and nothing was started");
    expect(ledgerNames(open).join(",")).toBe(ledgerBefore); // nothing settled, nothing written
    expect(status(open).openReservations).toEqual([{ request: "j1", timeMs: 60000 }]); // still open: the shadow did not reconcile it
    expect(codexOf(open).all).toHaveLength(0);
    expect(claudeOf(open)).toHaveLength(0);
    // Out of the shadow, with the child gone: the controls hold the reservation for an explicit
    // reconciliation. Nothing is launched again, under GLM no more than under Codex.
    process.kill(child, "SIGKILL");
    await waitFor(() => {
      try {
        process.kill(child, 0);
        return false;
      } catch {
        return true;
      }
    }, 5000, "the child to be gone");
    const resumed = job(open, "j1", { quota: "primary-exhausted" });
    expect([resumed.code, resumed.all]).toEqual([6, expect.stringContaining("is in the ledger already")]);
    expect(resumed.all).toContain("the reservation of j1 stays open; reconcile it");
    expect(resumed.all).toContain("nothing is launched again");
    expect(status(open).openReservations).toEqual([{ request: "j1", timeMs: 60000 }]);
    expect(claudeOf(open)).toHaveLength(0);
    expect(codexOf(open).execs).toHaveLength(0);
    expect(task(open.agents, "t1", ["reconcile", "--request", "j1"]).code).toBe(0);
    expect(status(open).openReservations).toEqual([]);
    expect(claudeOf(open)).toHaveLength(0);
    expect(codexOf(open).execs).toHaveLength(0);
  });

  test("glm-auto: no quota is read; the model follows the clock of Shanghai at its boundaries, whatever the zone of the host", 60000, () => {
    const cases: [string, number, string][] = [
      ["Monday 13:59", MON_1359, "glm-5.4"],
      ["Monday 14:00", MON_1400, "glm-5.3-flash"],
      ["Monday 17:59", MON_1759, "glm-5.3-flash"],
      ["Monday 18:00", MON_1800, "glm-5.4"],
      ["Saturday 14:00", SAT_1400, "glm-5.4"],
      ["Sunday 14:00", SUN_1400, "glm-5.4"],
    ];
    for (const zone of ["Pacific/Honolulu", "UTC", "Asia/Shanghai"]) {
      for (const [what, now, model] of cases) {
        const box = sandbox();
        openTask(box.agents);
        const r = job(box, "j1", { route: "glm-auto", now, glmReports: model });
        expect([zone, what, r.code]).toEqual([zone, what, 0]);
        expect([zone, what, reservationOf(box, "j1").model]).toEqual([zone, what, model]);
        expect([zone, what, modelAsked(first(claudeOf(box), "job of GLM").argv)]).toEqual([zone, what, model]);
        expect([zone, what, codexOf(box).all.length]).toEqual([zone, what, 0]); // the quota is not read
        expect([zone, what, reservationOf(box, "j1").note]).toEqual([zone, what, expect.stringContaining(`glm/${model} (`)]);
      }
    }
  });

  test("new jobs are selected again across a boundary; a duplicate is not", () => {
    const box = sandbox();
    openTask(box.agents, "t1", 8);
    expect(job(box, "j1", { route: "glm-auto", now: MON_1359, glmReports: "glm-5.4" }).code).toBe(0);
    expect(job(box, "j2", { route: "glm-auto", now: MON_1400, glmReports: "glm-5.3-flash" }).code).toBe(0);
    expect(job(box, "j3", { route: "glm-auto", now: MON_1800, glmReports: "glm-5.4" }).code).toBe(0);
    expect([reservationOf(box, "j1").model, reservationOf(box, "j2").model, reservationOf(box, "j3").model]).toEqual(["glm-5.4", "glm-5.3-flash", "glm-5.4"]);
    // The first job, asked again inside the peak: it keeps its identity; nothing is launched.
    const before = ledgerNames(box).join(",");
    const duplicate = job(box, "j1", { route: "glm-auto", now: MON_1400, glmReports: "glm-5.3-flash" });
    expect([duplicate.code, duplicate.all]).toEqual([0, expect.stringContaining("is in the ledger already (settled, glm/glm-5.4)")]);
    expect(ledgerNames(box).join(",")).toBe(before);
    expect(claudeOf(box)).toHaveLength(3);
  });

  test("shadow: the route is decided and nothing is written, nothing is launched", () => {
    const codex = sandbox();
    openTask(codex.agents);
    const shadow = job(codex, "j1", { shadow: true });
    expect([shadow.code, shadow.all]).toEqual([0, expect.stringContaining("route codex-first: Codex/gpt-fake")]);
    expect(shadow.all).toContain("would be ALLOWED");
    expect(shadow.all).toContain("nothing was written and nothing was started");
    expect(ledgerNames(codex)).toEqual(["00000000"]);
    expect(codexOf(codex).servers).toHaveLength(1); // a codex-first shadow reads the quota: a read, not a launch
    expect(codexOf(codex).execs).toHaveLength(0);
    expect(claudeOf(codex)).toHaveLength(0);
    expect(existsSync(codex.out("j1"))).toBe(false);

    const glm = sandbox();
    openTask(glm.agents);
    const auto = job(glm, "j2", { route: "glm-auto", now: MON_1400, shadow: true });
    expect([auto.code, auto.all]).toEqual([0, expect.stringContaining("glm/glm-5.3-flash (peak hours")]);
    expect(ledgerNames(glm)).toEqual(["00000000"]);
    expect(codexOf(glm).all).toHaveLength(0);
    expect(claudeOf(glm)).toHaveLength(0);
  });

  test("a limit reached in the middle of a job: the job fails, the work it did stays, and nothing is retried under GLM", () => {
    const box = sandbox();
    openTask(box.agents);
    const r = job(box, "j1", { quota: "ok", work: "limit", role: "build" });
    expect(r.code).toBe(1);
    expect(r.all).toContain("exit code 1");
    // What Codex wrote before the limit is where it left it: no roll-back, no rerun.
    expect(readFileSync(join(box.cwd, "partial.txt"), "utf8")).toBe("work before the limit\n");
    expect(jobJson(box, "j1")).toMatchObject({ status: "failed", exit: 1, why: expect.stringContaining("it reached a usage limit: the work it did is left as it is; nothing was retried, and no other provider was started") });
    expect(claudeOf(box)).toHaveLength(0);
    expect(codexOf(box).execs).toHaveLength(1);
    expect(status(box).usage).toEqual([expect.objectContaining({ provider: "codex", attempts: 1, calls: 1 })]);
    // It is not a success, and the same request does not run again.
    expect(job(box, "j1", { quota: "ok", work: "ok" }).all).toContain("is in the ledger already (settled, codex/gpt-fake)");
    expect(codexOf(box).execs).toHaveLength(1);
  });

  test("no silent model substitution on either provider: the ledger refuses the usage of a model that was not reserved", () => {
    const codex = sandbox();
    openTask(codex.agents);
    const other = job(codex, "j1", { work: "other-model" });
    expect(other.code).toBe(6);
    expect(other.all).toContain("names the model `gpt-other`, and the reservation names `gpt-fake`");
    expect(status(codex).openReservations).toEqual([{ request: "j1", timeMs: 60000 }]);
    expect(status(codex).held).toMatchObject({ request: "j1", rule: "unknown-outcome" });
    expect(jobJson(codex, "j1")).toMatchObject({ status: "other-model", exit: 3 });

    const glm = sandbox();
    openTask(glm.agents);
    const swapped = job(glm, "j1", { route: "glm-auto", now: MON_1400, glmReports: "glm-other" });
    expect(swapped.code).toBe(6);
    expect(swapped.all).toContain("names the model `glm-other`, and the reservation names `glm-5.3-flash`");
    expect(status(glm).usage).toEqual([]);
    expect(status(glm).openReservations).toEqual([{ request: "j1", timeMs: 60000 }]);
  });

  test("it fails closed: a role or a route that is not supported, and a moment that cannot be read", () => {
    const box = sandbox();
    openTask(box.agents);
    const explore = job(box, "j1", { role: "explore" });
    expect([explore.code, explore.all]).toEqual([2, expect.stringContaining("--role is one of build, review")]);
    const route = job(box, "j2", { route: "codex" });
    expect([route.code, route.all]).toEqual([2, expect.stringContaining("--route is one of codex-first, glm-auto")]);
    // A moment given that is not a number of the epoch is refused: never the clock of the machine in its place.
    const moment = job(box, "j3", { route: "glm-auto", extra: ["--now-ms", "abc"] });
    expect([moment.code, moment.all]).toEqual([2, expect.stringContaining("--now-ms needs a number")]);
    const overflow = job(box, "j4", { route: "glm-auto", extra: ["--now-ms", "tomorrow"] });
    expect(overflow.code).toBe(2);
    expect(ledgerNames(box)).toEqual(["00000000"]); // nothing was reserved
    expect(claudeOf(box)).toHaveLength(0);
    expect(codexOf(box).all).toHaveLength(0);
  });

  test("the example of the README runs as it is written (the two stand-ins in place of the real CLIs, and a moment given)", () => {
    const box = sandbox();
    const readme = readFileSync(join(ROOT, "adws", "engine", "README.md"), "utf8");
    const start = readme.indexOf("## A job of a model, and where it goes");
    const block = readme.slice(readme.indexOf("```sh", start) + 5);
    const linesOfExample = block.slice(0, block.indexOf("```")).split("\n").filter((l) => l !== "" && !l.startsWith("#"));
    mkdirSync(join(box.folder, "job"));
    const asRun = linesOfExample
      .join("\n")
      .replace("B=adws/engine/bundle/adw-gate.js", `B=${BUNDLE}`)
      .replace("A=agents", `A=${box.agents}`)
      .replaceAll("job/", `${box.folder}/job/`)
      .replaceAll(`--prompt ${box.folder}/job/prompt.md`, `--prompt ${PROMPT_FILE}`) // on the shadow line and on the job line
      .replace(`--prompt ${box.folder}/job/review.md`, `--prompt ${PROMPT_FILE}`)
      .replaceAll("--cwd .", `--cwd ${box.cwd}`)
      .replaceAll("--route codex-first --role build", `--route codex-first --role build --codex ${FAKE_CODEX} --glm ${FAKE_CLAUDE} --now-ms ${MON_1359} --quota-deadline-ms 5000 --deadline-ms 5000`)
      .replaceAll("--route glm-auto --role review", `--route glm-auto --role review --codex ${FAKE_CODEX} --glm ${FAKE_CLAUDE} --now-ms ${MON_1400} --quota-deadline-ms 5000 --deadline-ms 5000`);
    // `sh -e` without a condition: a line that fails ends the example, as it would for a reader.
    const run = Bun.spawnSync(["sh", "-e", "-c", asRun], {
      cwd: ROOT, stdout: "pipe", stderr: "pipe",
      env: { ...process.env, FAKE_CODEX_QUOTA: "ok", FAKE_CODEX_JOB: "ok", FAKE_CODEX_NOW_MS: String(MON_1359), FAKE_CODEX_ECHO: box.codex, FAKE_CLAUDE_SCENARIO: "ok", FAKE_CLAUDE_ECHO: box.claude, FAKE_CLAUDE_REPORTS: "glm-5.3-flash" },
    });
    const all = run.stdout.toString() + run.stderr.toString();
    expect([run.exitCode, all]).toEqual([0, expect.not.stringContaining("refused")]);
    expect(first(codexOf(box).servers, "reading").seen).toEqual(["initialize", "initialized", "2", "3"]);
    // j1: the shadow decided, then the job went to Codex. j2: GLM from the start, flash at 14:00 on a Monday.
    // The task of the example is `t3`.
    expect(reservationOf(box, "j1", "t3")).toMatchObject({ provider: "codex", model: "gpt-fake" });
    expect(reservationOf(box, "j2", "t3")).toMatchObject({ provider: "glm", model: "glm-5.3-flash", role: "review" });
    const reviewArgv = first(claudeOf(box), "job of GLM").argv; // a review reads only
    expect(reviewArgv[reviewArgv.indexOf("--tools") + 1]).toBe("Read,Grep,Glob");
    expect(reviewArgv.slice(reviewArgv.indexOf("--disallowedTools") + 1)).toContain("Edit");
    expect(status(box, "t3").usage).toEqual([
      expect.objectContaining({ provider: "codex", model: "gpt-fake", attempts: 1 }),
      expect.objectContaining({ role: "review", provider: "glm", model: "glm-5.3-flash", attempts: 1, tokensCharged: 650 }),
    ]);
    expect(all).toContain("the cost is reported by: none");
    // The model of the review was asked of no script: the stand-in was given the moment, and the route chose.
    expect(asRun).not.toContain("glm-5.3-flash");
  });

  test("an explicitly pinned job is untouched: `task ask` with its provider and model still runs as before", () => {
    const box = sandbox();
    openTask(box.agents);
    const r = task(box.agents, "t1", [
      "ask", "--request", "b1", "--kind", "delegate", ...asked("b1"), "--role", "build", "--provider", "glm", "--model", "glm-pinned",
      "--", "bun", BUNDLE, "glm", "--prompt", PROMPT_FILE, "--out", box.out("b1"), "--model", "glm-pinned", "--provider", FAKE_CLAUDE, "--cwd", box.cwd, "--deadline-ms", "5000",
    ], { FAKE_CLAUDE_SCENARIO: "ok", FAKE_CLAUDE_ECHO: box.claude, FAKE_CLAUDE_REPORTS: "glm-pinned" });
    expect(r.code).toBe(0);
    expect(reservationOf(box, "b1")).toMatchObject({ provider: "glm", model: "glm-pinned", note: "" }); // no route, no note of a route
    expect(codexOf(box).all).toHaveLength(0);
  });
});
