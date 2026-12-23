/**
 * @file adw-worker-isolation.test.ts
 * @description RFC-056 §3 ("Workers receive separate scratch directories and only the tools for their roles"); step 9
 * of the order of the engine (the word of the user of 2026-12-17, "Safety ones first"): THE ISOLATION OF A WORKER. The
 * CLI of a model that a job starts (`claude`, `codex`) is given a private TMPDIR and TMAX_SOCKET by the wrapper of its
 * request (test/unit/adw-private-folders.test.ts), and — beside them — only what a CLI needs to run: the HOME of the
 * account (the key of the model is in the settings file there), a PATH, the locale, the user, a shell, a terminal, and
 * the route to the network (the variables of a proxy). Nothing else of the environment of the one who started the
 * engine reaches it.
 *
 * What was measured on the engine before this piece (2026-12-23): the CLI got the WHOLE environment of the starter. In
 * a tab of Claude Code that is the token of the account, the route and the model defaults of the tab, the session it
 * belongs to, the identity of its pane of herdr, and the unlocked session of every other CLI of the machine.
 *
 * The stand-ins stand in place of the CLIs and echo the names of the variables of their own environment (names alone;
 * of four, the value). No model is called.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FX = join(ROOT, "adws", "engine", "fixtures");
const FAKE_CLAUDE = join(FX, "glm", "fake-claude");
const FAKE_CODEX = join(FX, "quota", "fake-codex");

/** What a worker may see, by name (RFC-056: HOME for its configuration, a PATH, a private socket and temp folder, and
 *  nothing else; the locale, the user and the terminal are what a CLI needs to run; a proxy is the route of the
 *  account to the network, not the identity of a tab). The list is the one of ADW.Private; a row refuses any other name. */
const WORKER_NAMES = [
  "HOME", "PATH", "USER", "LOGNAME", "SHELL", "LANG", "LC_ALL", "LC_CTYPE", "TZ", "TERM",
  "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY", "http_proxy", "https_proxy", "all_proxy", "no_proxy",
  "TMPDIR", "TMAX_SOCKET",
];

const privateFolders: string[] = [];

afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
});

function accountTemp(): string {
  if (process.platform === "darwin") {
    const r = Bun.spawnSync(["/usr/bin/getconf", "DARWIN_USER_TEMP_DIR"]);
    if (r.exitCode === 0) return r.stdout.toString().trim().replace(/\/+$/, "");
  }
  return tmpdir().replace(/\/+$/, "");
}

type Box = { folder: string; agents: string; cwd: string; starterTmp: string; claude: string; codex: string; out: string };

function sandbox(): Box {
  const folder = mkdtempSync(join(tmpdir(), "adw-worker."));
  privateFolders.push(folder);
  mkdirSync(join(folder, "cwd"));
  const starterTmp = join(folder, "starter-tmp");
  mkdirSync(starterTmp);
  return { folder, agents: join(folder, "agents"), cwd: join(folder, "cwd"), starterTmp, claude: join(folder, "claude.jsonl"), codex: join(folder, "codex.jsonl"), out: join(folder, "out") };
}

/** What a tab of the starter carries and a worker must never see: a token, a route, a model default, a session, a pane, an unlocked session. */
const LEAKS: Record<string, string> = {
  ANTHROPIC_AUTH_TOKEN: "token-of-the-tab-5b2",
  ANTHROPIC_BASE_URL: "https://example.invalid",
  ANTHROPIC_MODEL: "model-of-the-tab",
  CLAUDECODE: "1",
  CLAUDE_CODE_SESSION_ID: "session-of-the-tab",
  HERDR_PANE_ID: "w2:t3Y",
  BW_SESSION: "unlocked-session-of-the-machine",
  ADW_WORKER_CANARY: "leak-7c1",
};

/** The trio a starter of the engine typed in front of it until this piece: the temp folder and the socket must not reach the worker. */

function task(agents: string, args: string[], env: Record<string, string>): { exit: number | null; all: string } {
  const cut = args.indexOf("--");
  const words = cut < 0 ? [...args, "--id", "t1", "--agents-dir", agents] : [...args.slice(0, cut), "--id", "t1", "--agents-dir", agents, ...args.slice(cut)];
  const r = Bun.spawnSync([process.execPath, BUNDLE, "task", ...words], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...env } });
  return { exit: r.exitCode, all: r.stdout.toString() + r.stderr.toString() };
}

const echoes = (file: string): Record<string, any>[] => (existsSync(file) ? readFileSync(file, "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)) : []);

/** What the rows say of what a worker saw (its names, and four values). PWD and SHLVL are tolerated BY NAME and
 *  only these two: the stand-ins run through a `/bin/sh` shebang, and sh exports PWD and a bumped SHLVL to the
 *  bun process it starts — the real CLI of a model is one executable and has no shell (measured 2026-12-23:
 *  the engine hands the spawn exactly the worker list; the extra two are the stand-in's own). */
const SHEBANG_NAMES = ["PWD", "SHLVL"];

function judge(starterTmp: string, seen: Record<string, any> | undefined): void {
  expect(seen !== undefined && Array.isArray(seen.envNames)).toBe(true);
  const names: string[] = seen!.envNames;
  const of = seen!.envOf as Record<string, string>;
  // nothing of the tab: no leak, and no other name than the list (and the two of the shebang, and the knobs
  // of the stand-ins, which pass by their prefix `FAKE_` — with no test hook set)
  expect(names.filter((n) => !WORKER_NAMES.includes(n) && !SHEBANG_NAMES.includes(n) && !n.startsWith("FAKE_"))).toEqual([]);
  expect(names.filter((n) => n in LEAKS)).toEqual([]);
  // what a CLI needs: the HOME of the account, a PATH, the private temp folder and the socket
  expect(of.HOME).toBe(process.env.HOME);
  expect(of.PATH).toBe(process.env.PATH);
  const tmp = of.TMPDIR ?? "";
  expect([tmp === starterTmp, tmp === process.env.TMPDIR]).toEqual([false, false]);
  expect([dirname(tmp), of.TMAX_SOCKET, Buffer.byteLength(tmp) <= 57, tmp !== ""]).toEqual([accountTemp(), `${tmp}/tmax.sock`, true, true]);
}

describe("RFC-056 step 9: the isolation of a worker of the model", () => {
  test("the CLI of GLM gets the HOME of the account, a PATH, a private TMPDIR and TMAX_SOCKET, and nothing else of the starter's environment", () => {
    const box = sandbox();
    const opened = task(box.agents, ["open", "--calls", "4", "--time-ms", "600000", "--tokens", "50000"], { ...LEAKS, TMPDIR: box.starterTmp });
    expect(opened.exit).toBe(0);
    const r = task(
      box.agents,
      [
        "ask", "--request", "j1", "--kind", "delegate",
        "--question", "what a worker sees of the environment",
        "--reason", "the fix is one file and the test runs outside the model",
        "--scope", "one file", "--expect", "the row is changed", "--stop", "when the one row is changed, or the deadline",
        "--estimate-ms", "60000", "--estimate-tokens", "5000", "--role", "build", "--provider", "glm", "--model", "glm-fake",
        "--", process.execPath, BUNDLE, "glm", "--prompt", join(FX, "glm", "prompt.txt"), "--out", box.out, "--model", "glm-fake", "--settings", join(FX, "glm", "settings.json"), "--provider", FAKE_CLAUDE, "--cwd", box.cwd, "--deadline-ms", "15000",
      ],
      { ...LEAKS, TMPDIR: box.starterTmp, FAKE_CLAUDE_ECHO: box.claude, FAKE_CLAUDE_ENV: "1" },
    );
    expect([r.exit, r.all]).toEqual([0, expect.stringContaining("settled")]);
    judge(box.starterTmp, echoes(box.claude).at(-1));
  });

  test("the CLI of Codex gets the same (one list for the two providers)", () => {
    const box = sandbox();
    const now = Date.UTC(2026, 11, 14, 5, 59); // a Monday, 13:59 in Shanghai: Codex has capacity in the stand-in
    expect(task(box.agents, ["open", "--calls", "4", "--time-ms", "600000", "--tokens", "50000"], LEAKS).exit).toBe(0);
    const r = task(
      box.agents,
      [
        "job", "--request", "j1", "--route", "codex-first", "--role", "build",
        "--question", "what a worker of Codex sees of the environment",
        "--reason", "the fix is one file and the test runs outside the model",
        "--scope", "one file", "--expect", "the row is changed", "--stop", "when the one row is changed, or the deadline",
        "--estimate-ms", "60000", "--estimate-tokens", "5000",
        "--prompt", join(FX, "glm", "prompt.txt"), "--out", box.out, "--cwd", box.cwd, "--deadline-ms", "15000", "--quota-deadline-ms", "5000",
        "--codex", FAKE_CODEX, "--glm", FAKE_CLAUDE, "--now-ms", String(now),
      ],
      { ...LEAKS, TMPDIR: box.starterTmp, FAKE_CODEX_QUOTA: "ok", FAKE_CODEX_JOB: "ok", FAKE_CODEX_NOW_MS: String(now), FAKE_CODEX_ECHO: box.codex, FAKE_CODEX_ENV: "1" },
    );
    expect(r.exit).toBe(0);
    judge(box.starterTmp, echoes(box.codex).find((e) => e.mode === "exec"));
  });

  test("the private pair of a job is gone when the request is settled: nothing of a worker's scratch stays", () => {
    const box = sandbox();
    expect(task(box.agents, ["open", "--calls", "4", "--time-ms", "600000", "--tokens", "50000"], LEAKS).exit).toBe(0);
    const r = task(
      box.agents,
      [
        "ask", "--request", "j1", "--kind", "delegate",
        "--question", "what a worker leaves behind",
        "--reason", "the fix is one file and the test runs outside the model",
        "--scope", "one file", "--expect", "the row is changed", "--stop", "when the one row is changed, or the deadline",
        "--estimate-ms", "60000", "--estimate-tokens", "5000", "--role", "build", "--provider", "glm", "--model", "glm-fake",
        "--", process.execPath, BUNDLE, "glm", "--prompt", join(FX, "glm", "prompt.txt"), "--out", box.out, "--model", "glm-fake", "--settings", join(FX, "glm", "settings.json"), "--provider", FAKE_CLAUDE, "--cwd", box.cwd, "--deadline-ms", "15000",
      ],
      { ...LEAKS, TMPDIR: box.starterTmp, FAKE_CLAUDE_ECHO: box.claude, FAKE_CLAUDE_ENV: "1" },
    );
    expect(r.exit).toBe(0);
    const tmp: string = echoes(box.claude).at(-1)!.envOf.TMPDIR;
    expect([existsSync(tmp), existsSync(join(box.agents, "t1", "p2-task", "receipts", "j1.private"))]).toEqual([false, false]);
  });
});
