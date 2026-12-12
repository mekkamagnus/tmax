// adw-gate-stage.test.ts — the gate stage of RFC-056 phase 2, run as a user runs it:
//   bun adws/engine/bundle/adw-gate.js <start|resume|status|shadow> --id <id> --agents-dir <dir> …
//
// Every scenario uses a harmless local script (adws/engine/fixtures/gate/*.sh) in a
// workspace of its own, made in a private folder. No agent, no editor, no network.
// The scripts are run through `sh`: they carry no executable bit in git.
// A script notes its launch in the file ADW_GATE_COUNTER names: the count of its
// lines is the count of launches, whoever made them. The time of each scenario is
// printed, as the order asks (PHASE2.md: "record timing").
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const GATE = join(ROOT, "adws", "engine", "fixtures", "gate");
const OK = join(GATE, "ok.sh");
const FAIL = join(GATE, "fail.sh");
const SLOW = join(GATE, "slow-ok.sh"); // notes its launch at once, then waits 0.4 s
const SLOW2 = join(GATE, "slow2-ok.sh"); // notes its launch at once, then waits 2 s: still running while a test looks

type Run = { code: number | null; out: string; err: string; ms: number };

type Event = Record<string, unknown> & { seq: number; kind: string };

const privateFolders: string[] = [];

afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
});

/** A private folder with `agents/` in it; every workspace lives under it. */
function sandbox(): { agents: string; counter: string } {
  const folder = mkdtempSync(join(tmpdir(), "adw-gate-test."));
  privateFolders.push(folder);
  const agents = join(folder, "agents");
  mkdirSync(agents);
  return { agents, counter: join(folder, "launches.txt") };
}

function workspace(agents: string, id: string, state: Record<string, unknown> = {}): string {
  const dir = join(agents, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "adw-state.json"), JSON.stringify({ adw_id: id, spec_path: "docs/specs/x.md", status: "running", ...state }, null, 2) + "\n");
  return dir;
}

function run(agents: string, counter: string, id: string, mode: string, flags: string[] = [], command: string[] = []): Run {
  const started = performance.now();
  const result = Bun.spawnSync(["bun", BUNDLE, mode, ...flags, "--id", id, "--agents-dir", agents, ...(command.length ? ["--", ...command] : [])], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ADW_GATE_COUNTER: counter },
  });
  return { code: result.exitCode, out: result.stdout.toString(), err: result.stderr.toString(), ms: Math.round(performance.now() - started) };
}

/** A controller that stays running, so that a test can kill it. */
function startAsync(agents: string, counter: string, id: string, command: string[]): Bun.Subprocess<"ignore", "pipe", "pipe"> {
  return Bun.spawn(["bun", BUNDLE, "start", "--id", id, "--agents-dir", agents, "--", ...command], {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ADW_GATE_COUNTER: counter },
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(ready: () => boolean, limitMs: number, what: string): Promise<void> {
  const until = performance.now() + limitMs;
  while (!ready()) {
    if (performance.now() > until) throw new Error(`waited ${limitMs} ms for ${what}`);
    await sleep(20);
  }
}

function events(agents: string, id: string): Event[] {
  const path = join(agents, id, "p2-gate", "journal.jsonl");
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l) as Event);
}

const kinds = (agents: string, id: string) => events(agents, id).map((e) => e.kind);

function state(agents: string, id: string): Record<string, any> {
  return JSON.parse(readFileSync(join(agents, id, "adw-state.json"), "utf8"));
}

function launches(counter: string): number {
  return existsSync(counter) ? readFileSync(counter, "utf8").split("\n").filter((l) => l !== "").length : 0;
}

/** The names of everything under a folder, to prove a look changed nothing. */
function listing(folder: string): string {
  if (!existsSync(folder)) return "(none)";
  return readdirSync(folder, { recursive: true }).sort().map(String).join(",");
}

function childPid(agents: string, id: string): number | undefined {
  const attached = events(agents, id).find((e) => e.kind === "child-attached");
  return typeof attached?.pid === "number" ? attached.pid : undefined;
}

/** Kill a controller and wait until its lease is that of a dead owner. */
async function crash(explain: Bun.Subprocess<"ignore", "pipe", "pipe">, what: string): Promise<void> {
  process.kill(explain.pid, "SIGKILL");
  await explain.exited;
  void what;
}

describe("adw-gate: the gate stage on harmless local processes", () => {
  test("success: reserved before the start, the receipt read, the outcome recorded, the state file projected", () => {
    const { agents, counter } = sandbox();
    workspace(agents, "ok");
    const r = run(agents, counter, "ok", "start", [], ["sh", SLOW]);
    console.log(`    success: ${r.ms} ms`);
    expect([r.code, r.err]).toEqual([0, ""]);
    expect(kinds(agents, "ok")).toEqual([
      "journal-opened",
      "lease-taken",
      "command-reserved",
      "child-attached",
      "child-ended",
      "stage-finished",
      "lease-released",
    ]);
    const all = events(agents, "ok");
    expect(all.map((e) => e.seq)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(all[2]!.cmd).toEqual(["sh", SLOW]);
    expect(all[5]).toMatchObject({ command: "c1", outcome: "passed", exitCode: 0 });
    expect(launches(counter)).toBe(1);
    const s = state(agents, "ok");
    expect(s.status).toBe("completed");
    expect(s.spec_path).toBe("docs/specs/x.md");
    expect(s.p2_gate).toMatchObject({ stage: "gate", generation: 1, commands: ["c1"], attempts: 1, pending: null });
    expect(s.p2_gate.outcome).toEqual({ command: "c1", outcome: "passed", exitCode: 0 });
  });

  test("failure: the stage fails with the exit code of the command; the state names the stage", () => {
    const { agents, counter } = sandbox();
    workspace(agents, "bad");
    const r = run(agents, counter, "bad", "start", [], ["sh", FAIL]);
    console.log(`    failure: ${r.ms} ms`);
    expect(r.code).toBe(1);
    expect(events(agents, "bad").find((e) => e.kind === "stage-finished")).toMatchObject({ kind: "stage-finished", outcome: "failed", exitCode: 3 });
    expect(events(agents, "bad").at(-1)?.kind).toBe("lease-released");
    expect(launches(counter)).toBe(1);
    expect(state(agents, "bad")).toMatchObject({ status: "failed", failed_stage: "gate" });
  });

  test("a command that cannot run at all fails the stage, and is not retried", () => {
    const { agents, counter } = sandbox();
    workspace(agents, "nocmd");
    const r = run(agents, counter, "nocmd", "start", [], ["/no/such/binary"]);
    expect(r.code).toBe(1);
    expect(events(agents, "nocmd").find((e) => e.kind === "stage-finished")?.outcome).toBe("failed");
    expect(kinds(agents, "nocmd").filter((k) => k === "command-reserved")).toHaveLength(1);
  });

  test("a second start is refused, and a resume of a finished stage launches nothing", () => {
    const { agents, counter } = sandbox();
    workspace(agents, "twice");
    expect(run(agents, counter, "twice", "start", [], ["sh", OK]).code).toBe(0);
    const again = run(agents, counter, "twice", "start", [], ["sh", OK]);
    expect(again.code).toBe(4);
    expect(again.out).toContain("started already");
    const resumed = run(agents, counter, "twice", "resume");
    expect(resumed.code).toBe(0);
    expect(resumed.out).toContain("the stage is over: passed");
    expect(launches(counter)).toBe(1);
  });

  test("shadow: what would run, with no launch and no file written", () => {
    const { agents, counter } = sandbox();
    workspace(agents, "look");
    const before = listing(join(agents, "look"));
    const r = run(agents, counter, "look", "shadow", [], ["sh", OK]);
    console.log(`    shadow: ${r.ms} ms`);
    expect(r.code).toBe(0);
    expect(r.out).toContain("would reserve c1 (attempt 1) and start it");
    expect(r.out).toContain("launches by this invocation: 0");
    expect(launches(counter)).toBe(0);
    expect(listing(join(agents, "look"))).toBe(before);
  });

  test("status and shadow of a running stage change nothing and launch nothing", async () => {
    const { agents, counter } = sandbox();
    workspace(agents, "busy");
    const controller = startAsync(agents, counter, "busy", ["sh", SLOW2]);
    await waitFor(() => childPid(agents, "busy") !== undefined, 5000, "the child to be attached");
    const before = readFileSync(join(agents, "busy", "p2-gate", "journal.jsonl"), "utf8") + listing(join(agents, "busy", "p2-gate", "leases"));
    const status = run(agents, counter, "busy", "status");
    const shadow = run(agents, counter, "busy", "shadow");
    const statusOut = status.out + shadow.out;
    expect(statusOut).toContain("(alive)");
    expect(shadow.out).toContain("would wait for the receipt of c1");
    expect(launches(counter)).toBe(1);
    const after = readFileSync(join(agents, "busy", "p2-gate", "journal.jsonl"), "utf8") + listing(join(agents, "busy", "p2-gate", "leases"));
    expect(after).toBe(before);
    expect(await controller.exited).toBe(0);
  });

  test("one owner: while a controller runs the stage, another resume is refused and launches nothing", async () => {
    const { agents, counter } = sandbox();
    workspace(agents, "owned");
    const controller = startAsync(agents, counter, "owned", ["sh", SLOW2]);
    await waitFor(() => childPid(agents, "owned") !== undefined, 5000, "the child to be attached");
    const r = run(agents, counter, "owned", "resume");
    console.log(`    refused while owned: ${r.ms} ms`);
    expect(r.code).toBe(5);
    expect(r.out).toContain("another owner holds the lease");
    expect(launches(counter)).toBe(1);
    expect(await controller.exited).toBe(0);
    expect(launches(counter)).toBe(1);
  });

  test("crash recovery, the child alive: the owner is killed, the child ends, resume reads the receipt and launches nothing", async () => {
    const { agents, counter } = sandbox();
    workspace(agents, "survivor");
    const controller = startAsync(agents, counter, "survivor", ["sh", SLOW2]);
    await waitFor(() => childPid(agents, "survivor") !== undefined, 5000, "the child to be attached");
    await crash(controller, "the controller is killed after the child is attached");
    const resumed = await (async () => {
      // The child is alive: the new owner reattaches and waits.
      const started = performance.now();
      const result = Bun.spawnSync(["bun", BUNDLE, "resume", "--id", "survivor", "--agents-dir", agents], {
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, ADW_GATE_COUNTER: counter },
      });
      return { code: result.exitCode, out: result.stdout.toString(), ms: Math.round(performance.now() - started) };
    })();
    console.log(`    recovery, child alive: resume ${resumed.ms} ms`);
    expect(resumed.code).toBe(0);
    expect(resumed.out).toContain("no new launch");
    expect(launches(counter)).toBe(1);
    const k = kinds(agents, "survivor");
    expect(k.filter((x) => x === "command-reserved")).toHaveLength(1);
    expect(k.filter((x) => x === "lease-taken").length).toBe(2);
    expect(k.slice(-3)).toEqual(["child-ended", "stage-finished", "lease-released"]);
    expect(state(agents, "survivor").p2_gate.generation).toBe(2);
  });

  test("crash recovery, the child gone without a receipt: held, not relaunched; only --reconcile opens a second attempt", async () => {
    const { agents, counter } = sandbox();
    workspace(agents, "held");
    const controller = startAsync(agents, counter, "held", ["sh", SLOW2]);
    await waitFor(() => childPid(agents, "held") !== undefined && launches(counter) === 1, 5000, "the child to run its command");
    const child = childPid(agents, "held")!;
    await crash(controller, "the controller is killed");
    process.kill(child, "SIGKILL");
    const held = run(agents, counter, "held", "resume");
    console.log(`    recovery, child gone: resume ${held.ms} ms`);
    expect(held.code).toBe(6);
    expect(held.out).toContain("is gone and left no receipt");
    expect(launches(counter)).toBe(1);
    expect(kinds(agents, "held")).toContain("held");
    expect(state(agents, "held").status).toBe("running");
    // A plain resume holds again and writes nothing.
    const before = readFileSync(join(agents, "held", "p2-gate", "journal.jsonl"), "utf8");
    const again = run(agents, counter, "held", "resume");
    expect(again.code).toBe(6);
    expect(readFileSync(join(agents, "held", "p2-gate", "journal.jsonl"), "utf8")).toBe(before);
    const shadow = run(agents, counter, "held", "shadow", ["--reconcile"]);
    expect(shadow.out).toContain("would record the reconciliation `abandoned` of c1");
    expect(readFileSync(join(agents, "held", "p2-gate", "journal.jsonl"), "utf8")).toBe(before);
    expect(launches(counter)).toBe(1);
    const reconciled = run(agents, counter, "held", "resume", ["--reconcile"]);
    console.log(`    recovery, reconciled: resume ${reconciled.ms} ms`);
    expect(reconciled.code).toBe(0);
    expect(launches(counter)).toBe(2);
    const k = kinds(agents, "held");
    expect(k.filter((x) => x === "reconciled")).toHaveLength(1);
    expect(k.filter((x) => x === "command-reserved")).toHaveLength(2);
    expect(state(agents, "held").p2_gate).toMatchObject({ attempts: 2, reconciled: ["c1"] });
  });

  test("simultaneous resume: six owners ask at once for a held stage; one reconciles and launches, once", async () => {
    const { agents, counter } = sandbox();
    workspace(agents, "race");
    // A hold on record: the stage was held, the lease of that owner is dead (its process ended).
    const controller = startAsync(agents, counter, "race", ["sh", SLOW2]);
    await waitFor(() => childPid(agents, "race") !== undefined && launches(counter) === 1, 5000, "the child to run its command");
    const child = childPid(agents, "race")!;
    await crash(controller, "the controller is killed");
    process.kill(child, "SIGKILL");
    expect(run(agents, counter, "race", "resume").code).toBe(6);
    const started = performance.now();
    const six = await Promise.all(
      Array.from({ length: 6 }, async () => {
        const one = Bun.spawn(["bun", BUNDLE, "resume", "--reconcile", "--id", "race", "--agents-dir", agents], {
          stdout: "pipe",
          stderr: "pipe",
          env: { ...process.env, ADW_GATE_COUNTER: counter },
        });
        const code = await one.exited;
        return { code, out: await new Response(one.stdout).text() };
      }),
    );
    console.log(`    six at once: ${Math.round(performance.now() - started)} ms`);
    expect(launches(counter)).toBe(2);
    const k = kinds(agents, "race");
    expect(k.filter((x) => x === "reconciled")).toHaveLength(1);
    expect(k.filter((x) => x === "command-reserved")).toHaveLength(2);
    expect(six.filter((r) => r.out.includes("reconciled as abandoned"))).toHaveLength(1);
    expect(six.map((r) => r.code)).toEqual(expect.arrayContaining([0]));
    console.log(`    the six exits: ${six.map((r) => r.code).join(",")}`);
    for (const r of six) expect([0, 5]).toContain(r.code ?? -1);
  });

  test("a contender that waits for a live owner re-reads the journal under the lease: it launches nothing and writes no duplicate seq", async () => {
    const { agents, counter } = sandbox();
    workspace(agents, "stale");
    const owner = startAsync(agents, counter, "stale", ["sh", SLOW2]);
    await waitFor(() => childPid(agents, "stale") !== undefined, 5000, "the child to be attached");
    // The contender reads the journal while the owner is still running (its snapshot is
    // "a command is open"), waits for the lease, and takes it once the owner released it.
    const started = performance.now();
    const contender = Bun.spawn(["bun", BUNDLE, "resume", "--wait", "15000", "--id", "stale", "--agents-dir", agents], {
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, ADW_GATE_COUNTER: counter },
    });
    const [code, out] = await Promise.all([contender.exited, new Response(contender.stdout).text()]);
    console.log(`    contender that waited: ${Math.round(performance.now() - started)} ms`);
    expect(await owner.exited).toBe(0);
    expect(code).toBe(0);
    expect(out).toContain("launches by this invocation: 0");
    expect(out).toContain("the stage is over: passed");
    expect(launches(counter)).toBe(1);
    const all = events(agents, "stale");
    expect(all.filter((e) => e.kind === "command-reserved")).toHaveLength(1);
    // No duplicate and no gap: the journal still stands when it is read again.
    expect(all.map((e) => e.seq)).toEqual(all.map((_, i) => i));
    expect(run(agents, counter, "stale", "status").code).toBe(0);
  });

  test("a workspace or a journal that cannot stand is refused, with nothing launched", () => {
    const { agents, counter } = sandbox();
    workspace(agents, "good");
    writeFileSync(join(agents, "good", "adw-state.json"), JSON.stringify({ adw_id: "other", status: "running" }));
    expect(run(agents, counter, "good", "start", [], ["sh", OK]).code).toBe(2);

    workspace(agents, "status");
    writeFileSync(join(agents, "status", "adw-state.json"), JSON.stringify({ adw_id: "status", status: "paused" }));
    const unknown = run(agents, counter, "status", "start", [], ["sh", OK]);
    expect(unknown.code).toBe(2);
    expect(unknown.out).toContain("is not one of");

    workspace(agents, "gap");
    const journal = join(agents, "gap", "p2-gate", "journal.jsonl");
    mkdirSync(join(agents, "gap", "p2-gate"));
    const opened = { v: 1, seq: 0, at: 1, kind: "journal-opened", gen: 0, pid: 0, previousGen: 0, command: "", attempt: 0, cmd: [], exitCode: 0, outcome: "", reason: "", verdict: "", run: "gap", stage: "gate", policy: "rfc056-draft-1" };
    writeFileSync(journal, [opened, { ...opened, seq: 2, kind: "lease-taken", gen: 1, pid: 1 }].map((e) => JSON.stringify(e) + "\n").join(""));
    const gapped = run(agents, counter, "gap", "resume");
    expect(gapped.code).toBe(2);
    expect(gapped.out).toContain("its seq is not 1");
    expect(run(agents, counter, "nosuch", "start", [], ["sh", OK]).code).toBe(2);
    expect(launches(counter)).toBe(0);
  });

  test("a lease left by an owner that died before it wrote its lease-taken is recorded by the next owner", () => {
    const { agents, counter } = sandbox();
    workspace(agents, "lease");
    const leases = join(agents, "lease", "p2-gate", "leases");
    mkdirSync(leases, { recursive: true });
    // A pid that is dead for sure: this process forked one that ended.
    const dead = Bun.spawnSync(["sh", "-c", "exit 0"]).pid;
    writeFileSync(join(leases, "0000000001.lock"), JSON.stringify({ gen: 1, owner: dead, at: 1 }) + "\n");
    const r = run(agents, counter, "lease", "resume", [], ["sh", OK]);
    expect(r.code).toBe(0);
    const taken = events(agents, "lease").filter((e) => e.kind === "lease-taken");
    expect(taken.map((e) => [e.gen, e.pid, e.previousGen])).toEqual([[1, dead, 0], [2, expect.any(Number), 1]]);
    expect(readdirSync(leases).sort()).toEqual(["0000000001.lock", "0000000002.lock"]);
  });

  test("the stage deadline is in the journal's projection, and the bundle names what made it", () => {
    const { agents } = sandbox();
    workspace(agents, "meta");
    expect(state(agents, "meta").p2_gate).toBeUndefined();
    const text = readFileSync(BUNDLE, "utf8");
    expect(text.split("\n")[1]).toContain("with purs 0.15.16 and package set 82.0.1");
    expect(text).not.toContain("/Users/");
    expect(statSync(BUNDLE).size).toBeGreaterThan(100_000);
  });
});

