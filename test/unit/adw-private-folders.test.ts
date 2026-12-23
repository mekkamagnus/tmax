/**
 * @file adw-private-folders.test.ts
 * @description RFC-056 §3; step 9 of the order of the engine (the word of the user of 2026-12-17, "Safety ones first"):
 * every child the engine starts through its wrapper (`adw-gate.js child … -- <command>`: a check, a build, a proof, a
 * row alone, a command asked of the task controls) gets a PRIVATE PAIR of its own — a temp folder (the socket of the
 * batch inside it) and a home folder, made in the temp folder of the account. The command sees them as TMPDIR,
 * TMAX_SOCKET and HOME; the rest of the environment of the one who started the engine is kept (a suite given a few
 * settings alone loses rows: #634). A job of a model keeps the HOME of the account (`--home account`: the key of the
 * model is in the settings file there); what its CLI otherwise sees is test/unit/adw-worker-isolation.test.ts.
 *
 * What was measured on the engine before this piece (2026-12-23): every child got the WHOLE environment of the
 * starter, and no private folder was ever made; the README asked the operator to type a private trio in front of a flow.
 *
 * Every command here is harmless (`sh -c`, `sleep`, a file that says what the command saw). No model, no editor, no
 * network.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const OK = join(ROOT, "adws", "engine", "fixtures", "gate", "ok.sh");

const privateFolders: string[] = [];
/** A pair a row leaves on purpose (a half in use is kept by design): removed at the end, by the paths the row read. */
const keptPairs: string[] = [];

afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
  for (const path of keptPairs) {
    // The operand is read before it is removed: it is under the temp folder of the account, and named as the engine names a half.
    if (dirname(path) === accountTemp() && /^[a-z]-.{6}(\.h)?$/.test(path.slice(accountTemp().length + 1))) rmSync(path, { recursive: true, force: true });
  }
});

/** The temp folder of the ACCOUNT: where the system puts it, whatever HOME and TMPDIR are (measured on macOS with
 *  `getconf DARWIN_USER_TEMP_DIR`, 2026-12-23). On another system: the temp folder of the process. */
function accountTemp(): string {
  if (process.platform === "darwin") {
    const r = Bun.spawnSync(["/usr/bin/getconf", "DARWIN_USER_TEMP_DIR"]);
    if (r.exitCode === 0) return r.stdout.toString().trim().replace(/\/+$/, "");
  }
  return tmpdir().replace(/\/+$/, "");
}

function sandbox(): string {
  const folder = mkdtempSync(join(tmpdir(), "adw-private-pair."));
  privateFolders.push(folder);
  return folder;
}

type Run = { exit: number | null; out: string; err: string };
type Wrapped = Run & { receipt: string; log: string; record: string };

/** The files of one call of the wrapper, in a folder of its own. */
function box(dir: string): { receipt: string; log: string; usage: string; pid: string; record: string } {
  const receipt = join(dir, "r.json");
  return { receipt, log: join(dir, "r.log"), usage: join(dir, "r.usage.json"), pid: join(dir, "r.pid"), record: join(dir, "r.private") };
}
const wrapperArgs = (f: ReturnType<typeof box>, more: string[], command: string[]): string[] =>
  [BUNDLE, "child", "--receipt", f.receipt, "--log", f.log, "--usage", f.usage, "--pid", f.pid, ...more, "--", ...command];

/** The wrapper as a controller starts it, run to its end. */
function child(dir: string, command: string[], env: Record<string, string> = {}, more: string[] = []): Wrapped {
  const f = box(dir);
  const r = Bun.spawnSync([process.execPath, ...wrapperArgs(f, more, command)], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...env } });
  return { exit: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString(), ...f };
}

/** The trio a starter of the engine typed in front of it until this piece (the README of 2026-12-22): none of it may reach a command. */
function starterTrio(dir: string): Record<string, string> {
  const home = join(dir, "starter-home");
  const tmp = join(dir, "starter-tmp");
  mkdirSync(home);
  mkdirSync(tmp);
  return { HOME: home, TMPDIR: tmp, TMAX_SOCKET: join(tmp, "starter.sock") };
}

/** A command that writes what it saw of its environment to a file, one value by line (the names are given as they are written after `$`). */
const saw = (out: string, names: string[]): string[] => ["sh", "-c", `printf '%s\\n' ${names.map((n) => `"$${n}"`).join(" ")} > "${out}"`];
const linesOf = (file: string): string[] => readFileSync(file, "utf8").split("\n").filter((l) => l !== "");

/** A pid that is nobody's: read as dead by the engine (above the last pid macOS gives). */
const DEAD = 999999;
const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe("RFC-056 step 9: a private pair for every child of the wrapper", () => {
  test("a command of the operator runs with a private HOME, TMPDIR and TMAX_SOCKET: none is the one of the starter; the pair is in the temp folder of the account", () => {
    const dir = sandbox();
    const trio = starterTrio(dir);
    const seen = join(dir, "seen.txt");
    const r = child(dir, saw(seen, ["HOME", "TMPDIR", "TMAX_SOCKET"]), trio);
    expect({ exit: r.exit, err: r.err }).toEqual({ exit: 0, err: "" });
    const [home, tmp, sock] = linesOf(seen);
    // The temp folder is EIGHT bytes after the temp folder of the account: the rows of #504 and #496 refuse a socket
    // path over 100 bytes, and the wrapper of the suite adds 38 to TMPDIR. The home is the temp folder's twin (`.h`).
    expect(home !== undefined && tmp !== undefined && sock !== undefined).toBe(true);
    expect([dirname(home ?? ""), dirname(tmp ?? "")]).toEqual([accountTemp(), accountTemp()]);
    expect([home, sock]).toEqual([`${tmp}.h`, `${tmp}/tmax.sock`]);
    expect([home === trio.HOME, tmp === trio.TMPDIR, sock === trio.TMAX_SOCKET]).toEqual([false, false, false]);
    expect(Buffer.byteLength(tmp ?? "") <= 57).toBe(true);
  });

  test("the rest of the environment of the starter is kept: the three are put OVER it (a suite given five settings alone loses its rows, #634)", () => {
    const dir = sandbox();
    const seen = join(dir, "seen.txt");
    const r = child(dir, saw(seen, ["ADW_PRIVATE_PAIR_KEPT", "SHELL"]), { ...starterTrio(dir), ADW_PRIVATE_PAIR_KEPT: "kept-c41", SHELL: "/bin/ksh" });
    expect(r.exit).toBe(0);
    expect(linesOf(seen)).toEqual(["kept-c41", "/bin/ksh"]);
  });

  test("the pair is private from its creation (0700), and so is the record that names it (0600): read by the command while it runs", () => {
    const dir = sandbox();
    const trio = starterTrio(dir);
    const f = box(dir);
    // The record is there before the command starts: the command reads the paths of the pair from it
    // (handed over through the environment: `bun -e` does not carry an argument the way a script does).
    const r = child(
      dir,
      [process.execPath, "-e", `const fs = require("node:fs"); const rec = JSON.parse(fs.readFileSync(process.env.ADW_ROW_RECORD, "utf8")); for (const p of [rec.tmp, rec.home, process.env.ADW_ROW_RECORD]) console.log((fs.statSync(p).mode & 0o777).toString(8));`],
      { ...trio, ADW_ROW_RECORD: f.record },
    );
    expect({ exit: r.exit, err: r.err }).toEqual({ exit: 0, err: "" });
    // what the command printed is in the log of the request (the wrapper sends a child's output there)
    expect(linesOf(r.log)).toEqual(["700", "700", "600"]);
  });

  test("when the command has ended and left nothing in the pair, the pair is gone and nothing records it", () => {
    const dir = sandbox();
    const seen = join(dir, "seen.txt");
    const r = child(dir, saw(seen, ["HOME", "TMPDIR"]), starterTrio(dir));
    const [home, tmp] = linesOf(seen);
    expect(home !== undefined && tmp !== undefined).toBe(true);
    expect({ exit: r.exit, home: existsSync(home ?? ""), tmp: existsSync(tmp ?? ""), record: existsSync(r.record), receipt: existsSync(r.receipt) }).toEqual({ exit: 0, home: false, tmp: false, record: false, receipt: true });
    expect(r.out + r.err).not.toContain("kept");
  });

  test("a half the command left something in is KEPT (something may live under it), the empty half goes, and the log names what stayed", () => {
    const dir = sandbox();
    const seen = join(dir, "seen.txt");
    // ONE script for `sh -c`: a word after `&&` outside it would be an argument of the wrapper's command, never run.
    const r = child(dir, ["sh", "-c", `printf '%s\\n' "$TMPDIR" "$HOME" > "${seen}" && touch "$TMPDIR/left-behind"`], starterTrio(dir));
    const [tmp, home] = linesOf(seen);
    expect(tmp !== undefined && home !== undefined).toBe(true);
    keptPairs.push(tmp!);
    expect({ exit: r.exit, tmpThere: existsSync(tmp!), left: existsSync(join(tmp!, "left-behind")), home: existsSync(home!), record: existsSync(r.record) }).toEqual({ exit: 0, tmpThere: true, left: true, home: false, record: true });
    expect(r.log.length).toBeGreaterThan(0);
    expect(readFileSync(r.log, "utf8")).toContain(`${tmp}: kept`);
  });

  test("--home account (a job of a model): the HOME of the account stays (the key of the model is in its settings file); the temp folder and the socket are private, and no home is made", () => {
    const dir = sandbox();
    const trio = starterTrio(dir);
    const seen = join(dir, "seen.txt");
    const r = child(dir, saw(seen, ["HOME", "TMPDIR", "TMAX_SOCKET"]), trio, ["--home", "account"]);
    const [home, tmp, sock] = linesOf(seen);
    expect({ exit: r.exit, home, homeMade: existsSync(`${tmp}.h`), sock, tmpOfStarter: tmp === trio.TMPDIR }).toEqual({ exit: 0, home: trio.HOME, homeMade: false, sock: `${tmp}/tmax.sock`, tmpOfStarter: false });
  });

  test("the pair of a request is its OWN: two commands of the operator asked at the same time do not share one", async () => {
    const dir = sandbox();
    const seen = [join(dir, "seen-1.txt"), join(dir, "seen-2.txt")];
    const trio = starterTrio(dir);
    const ps = seen.map((out, i) => {
      const f = box(join(dir, i === 0 ? "one" : "two"));
      mkdirSync(dirname(f.receipt));
      return { f, p: Bun.spawn([process.execPath, ...wrapperArgs(f, [], [...saw(out, ["TMPDIR"]), "&&", "sleep 1"])], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...trio } }) };
    });
    await Promise.all(ps.map((x) => x.p.exited));
    const [a, b] = seen.map((out) => linesOf(out)[0]);
    expect(a === b).toBe(false);
  });
});

describe("RFC-056 step 9: the cleanup of the pairs no wrapper removed", () => {
  /** A task of the old layout, open, with its folder of receipts. */
  function opened(dir: string): string {
    const agents = join(dir, "agents");
    const r = Bun.spawnSync([process.execPath, BUNDLE, "task", "open", "--id", "t1", "--agents-dir", agents, "--calls", "8", "--time-ms", "600000"], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env } });
    expect([r.exitCode, r.stderr.toString()]).toEqual([0, ""]);
    return agents;
  }
  /** One harmless request asked of the task: its dispatch sweeps the records of the receipts of the task. */
  function ask(dir: string, agents: string, request: string): Run {
    const r = Bun.spawnSync(
      [process.execPath, BUNDLE, "task", "ask", "--id", "t1", "--agents-dir", agents, "--request", request, "--kind", "check", "--reason", "the sweep of the pairs", "--scope", "one script", "--expect", "it ends", "--stop", "when it ended", "--estimate-ms", "60000", "--estimate-tokens", "1000", "--", "sh", OK],
      { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ADW_GATE_COUNTER: join(dir, "launches.txt") } },
    );
    return { exit: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
  }
  const receiptsOf = (agents: string) => join(agents, "t1", "p2-task", "receipts");

  /** A record of a pair, as the wrapper writes it; the halves are made by the test when `make` is true. */
  function recordOf(receipts: string, request: string, tmp: string, home: string, pid: number): string {
    mkdirSync(receipts, { recursive: true });
    const record = join(receipts, `${request}.private`);
    writeFileSync(record, JSON.stringify({ v: 1, tmp, home, pid }));
    return record;
  }
  /** A name as the engine gives a half: two bytes and six, under the temp folder of the account. */
  function halfName(): string {
    for (let i = 0; i < 50; i++) {
      const name = `a-${Math.random().toString(36).slice(2, 8).padEnd(6, "0")}`;
      const path = join(accountTemp(), name);
      try {
        mkdirSync(path);
        return path;
      } catch {
        // taken: another name
      }
    }
    throw new Error("no free name under the temp folder of the account");
  }

  test("a wrapper that is killed leaves its pair and its record: the next request of the task removes both", 60000, async () => {
    const dir = sandbox();
    const agents = opened(dir);
    const receipts = receiptsOf(agents);
    // The wrapper runs a command that takes a moment; it is killed by ITS pid while the command runs.
    const f = box(receipts);
    const recordFile = join(receipts, "k1.private");
    const p = Bun.spawn([process.execPath, BUNDLE, "child", "--receipt", join(receipts, "k1.json"), "--log", join(receipts, "k1.log"), "--usage", join(receipts, "k1.usage.json"), "--pid", join(receipts, "k1.pid"), "--", "sh", "-c", "sleep 15"], {
      cwd: ROOT,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, ...starterTrio(dir) },
    });
    let record = "";
    for (let i = 0; i < 100 && record === ""; i++) {
      await Bun.sleep(100);
      record = existsSync(recordFile) ? readFileSync(recordFile, "utf8") : "";
    }
    // An engine that makes no pair writes no record: the wrapper of the row is ended, and the row is red here.
    if (record === "") {
      p.kill();
      await p.exited;
    }
    expect(record === "").toBe(false);
    const got = JSON.parse(record) as { tmp: string; home: string; pid: number };
    expect([got.pid, alive(got.pid), existsSync(got.tmp), existsSync(got.home)]).toEqual([p.pid, true, true, true]);
    p.kill(); // the wrapper dies between its launch and its cleanup
    await p.exited;
    expect([existsSync(got.tmp), existsSync(recordFile)]).toEqual([true, true]);
    const r = ask(dir, agents, "s1");
    expect(r.exit).toBe(0);
    expect([existsSync(got.tmp), existsSync(got.home), existsSync(recordFile), existsSync(join(receipts, "k1.json"))]).toEqual([false, false, false, false]);
  });

  test("a pair whose wrapper is ALIVE is not touched, with its record", () => {
    const dir = sandbox();
    const agents = opened(dir);
    const receipts = receiptsOf(agents);
    const tmp = halfName();
    const home = `${tmp}.h`;
    mkdirSync(home);
    keptPairs.push(tmp, home);
    const record = recordOf(receipts, "x1", tmp, home, process.pid);
    expect(ask(dir, agents, "s1").exit).toBe(0);
    expect([existsSync(tmp), existsSync(home), existsSync(record)]).toEqual([true, true, true]);
  });

  test("a pair whose wrapper is gone and that is not empty stays: nothing is removed from under what a command left", () => {
    const dir = sandbox();
    const agents = opened(dir);
    const receipts = receiptsOf(agents);
    const tmp = halfName();
    writeFileSync(join(tmp, "still-in-use"), "");
    keptPairs.push(tmp);
    const record = recordOf(receipts, "x2", tmp, "", DEAD);
    const r = ask(dir, agents, "s1");
    expect(r.exit).toBe(0);
    expect([existsSync(join(tmp, "still-in-use")), existsSync(record)]).toEqual([true, true]);
  });

  test("a record that names a folder which is not a half of the engine is never followed: the folder stays, with its record", () => {
    const dir = sandbox();
    const agents = opened(dir);
    const receipts = receiptsOf(agents);
    // A folder of the test with a file in it, named by a record as the temp folder of a dead wrapper.
    const elsewhere = join(dir, "elsewhere");
    mkdirSync(elsewhere);
    writeFileSync(join(elsewhere, "yours.txt"), "not the engine's\n");
    const record = recordOf(receipts, "x3", elsewhere, "", DEAD);
    expect(ask(dir, agents, "s1").exit).toBe(0);
    expect([existsSync(join(elsewhere, "yours.txt")), existsSync(record)]).toEqual([true, true]);
  });

  test("a record that cannot be read is left as it is", () => {
    const dir = sandbox();
    const agents = opened(dir);
    const receipts = receiptsOf(agents);
    mkdirSync(receipts, { recursive: true });
    const record = join(receipts, "x4.private");
    writeFileSync(record, "{ not json");
    expect(ask(dir, agents, "s1").exit).toBe(0);
    expect(existsSync(record)).toBe(true);
  });
});
