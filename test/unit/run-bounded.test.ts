/**
 * @file run-bounded.test.ts
 * @description #533 (RFC-060, S1): the runner that ends a run. `scripts/run-bounded.ts`
 *   starts a command in a process group of its own and ends everything the command started
 *   at a limit (SIGTERM, then SIGKILL five seconds later; exit 124).
 *
 *   The rows of the first two groups run the REAL script as a command and read its receipt.
 *   Before the script, Bun's own `--timeout` did not end a test that loops forever inside
 *   its test (measured 2026-12-18: 12 s under `--timeout 2000`, ended by an alarm), and a
 *   bound on the leader did not end a worker of `bun test --parallel`, which Bun starts in
 *   a process group of its own.
 *
 *   Seen on the machine on 2026-12-18 at 07:47, at a load of 290: the system refused to start
 *   `ps` (EAGAIN), a look threw, the runner crashed, and the command it bounded stayed alive
 *   with its parent gone. Three rows pin what the runner does since: a look that cannot be made
 *   is counted and tolerated; when the start time of a process cannot be read it is not
 *   signalled by its pid and the receipt says it may be alive; when the runner itself fails the
 *   tree is ended all the same and the receipt says what failed (exit 70).
 *
 *   Every row starts only processes of its own, in a private folder, and proves at its end
 *   that none of them is alive (by pid AND start time: a pid that was given to another
 *   process is not one of ours). If the runner itself does not end, the row ends the runner's
 *   tree itself, by pid, and fails.
 */

import { afterAll, describe, expect, test } from "bun:test";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  endTreeOfPid,
  EXIT_ENDED_BY_LIMIT,
  KILL_GRACE_MS,
  LIMIT_MS,
  codeOfSignal,
  endTree,
  formatDuration,
  psOf,
  isAlive,
  parseDuration,
  parseProcessRows,
  readOptions,
  readProcessTable,
  receiptOf,
  runBounded,
  startTimeOf,
  treeOf,
  type BoundedEnd,
  type EndedProcess,
  type ProcRow,
} from "../../scripts/run-bounded.ts";

const REPO = join(import.meta.dir, "..", "..");
const SCRIPT = join(REPO, "scripts", "run-bounded.ts");

/** A private folder for the files the rows write. */
const DIR = mkdtempSync(join(tmpdir(), "tmax-rb-"));

/** A test file that loops forever inside its own test: the event loop of its worker never turns again. */
const LOOP_FILE = join(DIR, "loop-forever.test.ts");
writeFileSync(LOOP_FILE, 'import { test } from "bun:test";\ntest("loops forever", () => { for (;;) {} });\n');

/** A test file with one test that passes. */
const PASSES_FILE = join(DIR, "passes.test.ts");
writeFileSync(PASSES_FILE, 'import { test, expect } from "bun:test";\ntest("passes", () => { expect(1 + 1).toBe(2); });\n');

/** A program that ignores SIGTERM, with a child that ignores it too. Prints nothing. */
const IGNORER = join(DIR, "ignorer.ts");
writeFileSync(
  IGNORER,
  [
    'import { spawn } from "node:child_process";',
    'process.on("SIGTERM", () => {});',
    'spawn(process.execPath, ["-e", \'process.on("SIGTERM", () => {}); setInterval(() => {}, 1000)\'], { stdio: "ignore" });',
    "setInterval(() => {}, 1000);",
    "",
  ].join("\n"),
);

/** A leader that keeps TWO children: one that honours SIGTERM (in its group), one that ignores it (in a group of its own). */
const KEEPS_MIXED = join(DIR, "keeps-mixed.ts");
writeFileSync(
  KEEPS_MIXED,
  [
    'import { spawn } from "node:child_process";',
    'spawn(process.execPath, ["-e", \'void "honours-sigterm"; setTimeout(() => process.exit(0), 20000)\'], { stdio: "ignore" });',
    'spawn(process.execPath, ["-e", \'process.on("SIGTERM", () => {}); setInterval(() => {}, 1000)\'], { detached: true, stdio: "ignore" });',
    'process.on("SIGTERM", () => {});',
    "setInterval(() => {}, 1000);",
    "",
  ].join("\n"),
);

/** A leader whose child, in a group of its own, is born at 800 ms: after the first look of the runner (300 ms) and before the next (15 s). */
const BORN_LATER = join(DIR, "born-later.ts");
writeFileSync(
  BORN_LATER,
  [
    'import { spawn } from "node:child_process";',
    'setTimeout(() => { spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { detached: true, stdio: "ignore" }); }, 800);',
    "setInterval(() => {}, 1000);",
    "",
  ].join("\n"),
);

/** A leader that keeps a child which ignores SIGTERM, in a group of its own, and exits when the file named by its argument appears: the row decides when, never a timer. */
const KEEPS_IGNORER = join(DIR, "keeps-an-ignorer.ts");
writeFileSync(
  KEEPS_IGNORER,
  [
    'import { existsSync } from "node:fs";',
    'import { spawn } from "node:child_process";',
    'spawn(process.execPath, ["-e", \'process.on("SIGTERM", () => {}); setInterval(() => {}, 1000)\'], { detached: true, stdio: "ignore" });',
    "const iv = setInterval(() => {",
    '  if (existsSync(process.argv[2])) process.exit(0);',
    "}, 50);",
    "void iv;",
    "",
  ].join("\n"),
);

/** A program that starts a child in a group of its OWN, and exits a moment later: the child is left behind, its parent gone. */
const LEAVES_ORPHAN = join(DIR, "leaves-an-orphan.ts");
writeFileSync(
  LEAVES_ORPHAN,
  [
    'import { spawn } from "node:child_process";',
    'spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { detached: true, stdio: "ignore" });',
    "setTimeout(() => process.exit(0), 1200);",
    "",
  ].join("\n"),
);

/** What one process line of a receipt says. */
interface ReceiptLine {
  pid: number;
  ppid: number;
  pgid: number;
  started: string;
  command: string;
  ended: string;
}

/** Every process a receipt names. */
const receiptLines = (stderr: string): ReceiptLine[] =>
  [...stderr.matchAll(/^ {2}pid (\d+) \(parent (\d+), group (\d+), started ([^)]+)\) (.*) — (ended after SIG\w+|ALIVE after SIGKILL)$/gm)].map((m) => ({
    pid: Number(m[1]),
    ppid: Number(m[2]),
    pgid: Number(m[3]),
    started: m[4]!,
    command: m[5]!,
    ended: m[6]!,
  }));

/** A process of ours is alive: its pid is alive AND it is the one that was seen. */
const stillOurs = (line: ReceiptLine): boolean => isAlive(line.pid) && startTimeOf(line.pid) === line.started;

/** Waits (twenty seconds at most) until the tree of a process holds a process whose command says `text`; answers the tree then. */
const untilTreeHas = async (pid: number, text: string): Promise<ProcRow[]> => {
  for (let i = 0; i < 200; i++) {
    const tree = treeOf(pid, readProcessTable() ?? []);
    if (tree.some((row) => row.command.includes(text))) return tree;
    await Bun.sleep(100);
  }
  throw new Error(`the tree of ${pid} never held a process whose command says ${text}`);
};

/** What a run of the script answers. */
interface Ran {
  exit: number;
  stdout: string;
  stderr: string;
  ms: number;
}

/**
 * Runs the real script and waits for it. If it has not ended `watchdogMs` after its start,
 * its tree is ended here (SIGKILL by pid, to the processes a look sees now) and the run
 * answers as a failure that says so.
 */
const runScript = async (args: string[], watchdogMs: number, env: Record<string, string> = {}): Promise<Ran> => {
  const startedAt = Date.now();
  const proc = Bun.spawn([process.execPath, SCRIPT, ...args], { cwd: DIR, stdin: "ignore", stdout: "pipe", stderr: "pipe", env: { ...process.env, ...env } });
  const watchdog = { fired: false };
  const watchdogTimer = setTimeout(() => {
    watchdog.fired = true;
    endTheRunner(proc.pid);
  }, watchdogMs);
  const [exit, stdout, stderr] = await Promise.all([proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
  clearTimeout(watchdogTimer);
  return { exit, stdout, stderr: watchdog.fired ? `THE WATCHDOG ENDED THE RUNNER: the runner did not end in ${watchdogMs} ms\n${stderr}` : stderr, ms: Date.now() - startedAt };
};

/** The table of processes; nothing when `ps` does not answer. */
const readTable = (): ProcRow[] => readProcessTable() ?? [];

/** SIGKILL, by pid, to every process of the tree of the runner that a look sees now. Used when the runner did not end. */
const endTheRunner = (runnerPid: number): void => {
  for (const row of treeOf(runnerPid, readTable())) {
    try {
      process.kill(row.pid, "SIGKILL");
    } catch {
      // gone between the look and the signal
    }
  }
};

describe("run-bounded: what ends at the limit", () => {
  test("a test file that loops forever ends at its limit: exit 124, in the seconds of the limit, and nothing of it is alive", { timeout: 60_000 }, async () => {
    const ran = await runScript(["--limit", "2s", process.execPath, "test", "--timeout", "1000", LOOP_FILE], 40_000);
    const lines = receiptLines(ran.stderr);
    expect(ran.stderr).not.toContain("WATCHDOG");
    expect(ran.exit).toBe(EXIT_ENDED_BY_LIMIT);
    expect(ran.ms).toBeGreaterThanOrEqual(2000);
    expect(ran.ms).toBeLessThan(20_000);
    expect(ran.stderr).toContain("ended BY THE LIMIT");
    expect(ran.stderr).toContain("limit 2s (one file)");
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(lines.some((line) => line.command.includes("loop-forever.test.ts"))).toBe(true);
    expect(lines.filter(stillOurs)).toEqual([]);
  });

  // Bun 1.4 and later: it starts a worker process by file. Bun 1.3.9 starts none (measured
  // 2026-12-18 with 2 files and with 8), so under it this row fails on that fact, not on the runner.
  test("a worker of bun test --parallel, in a group of its own, ends with its leader", { timeout: 60_000 }, async () => {
    const ran = await runScript(["--limit", "2s", process.execPath, "test", "--dots", "--parallel", "--timeout", "1000", LOOP_FILE, PASSES_FILE], 40_000);
    const lines = receiptLines(ran.stderr);
    expect(ran.stderr).not.toContain("WATCHDOG");
    expect(ran.exit).toBe(EXIT_ENDED_BY_LIMIT);
    const leader = lines.find((line) => line.command.includes("--parallel"));
    expect(leader).toBeDefined();
    // The worker is not in the group of the leader: a signal to that group alone would have left it.
    expect(lines.some((line) => line.pid !== leader!.pid && line.pgid !== leader!.pgid)).toBe(true);
    expect(lines.filter(stillOurs)).toEqual([]);
  });

  test("a child that ignores SIGTERM ends by SIGKILL: five seconds after SIGTERM at the least (the looks in between can make it longer), and every process says so", { timeout: 60_000 }, async () => {
    const ran = await runScript(["--limit", "1s", process.execPath, IGNORER], 40_000);
    const lines = receiptLines(ran.stderr);
    expect(ran.stderr).not.toContain("WATCHDOG");
    expect(ran.exit).toBe(EXIT_ENDED_BY_LIMIT);
    expect(ran.ms).toBeGreaterThanOrEqual(1000 + KILL_GRACE_MS - 500);
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(lines.every((line) => line.ended === "ended after SIGKILL")).toBe(true);
    expect(lines.filter(stillOurs)).toEqual([]);
  });

  test("the receipt writes the tree of the pids: the leader and its two children, each with its parent, group, start and command", { timeout: 60_000 }, async () => {
    const ran = await runScript(["--limit", "1s", "/bin/sh", "-c", "sleep 60 & sleep 60 & wait"], 30_000);
    const lines = receiptLines(ran.stderr);
    expect(ran.stderr).not.toContain("WATCHDOG");
    expect(ran.exit).toBe(EXIT_ENDED_BY_LIMIT);
    const leader = lines.find((line) => line.command.includes("sh -c sleep 60"));
    const children = lines.filter((line) => line.command === "sleep 60");
    expect(leader).toBeDefined();
    expect(children.length).toBe(2);
    expect(lines.length).toBe(3);
    expect(children.every((child) => child.ppid === leader!.pid && child.pgid === leader!.pgid)).toBe(true);
    expect(children.every((child) => child.started.length > 0)).toBe(true);
    // The two children honour SIGTERM and die in the grace: each is said ended by the signal it
    // received (the truth of F-15); the leader ignores nothing and ends with them.
    expect(lines.map((line) => line.ended)).toEqual(["ended after SIGTERM", "ended after SIGTERM", "ended after SIGTERM"]);
    expect(lines.filter(stillOurs)).toEqual([]);
  });

  test("a child born after the first look at the tree, in a group of its own, is ended: the tree is looked at again before the signal", { timeout: 60_000 }, async () => {
    // The child is born at 800 ms: after the first look (at 300 ms) and long before the next (15 s). Only the
    // look that comes before the signal can see it.
    const ran = await runScript(["--limit", "2s", process.execPath, BORN_LATER], 40_000);
    const lines = receiptLines(ran.stderr);
    expect(ran.stderr).not.toContain("WATCHDOG");
    expect(ran.exit).toBe(EXIT_ENDED_BY_LIMIT);
    const child = lines.filter((line) => line.command.includes("setInterval"));
    expect(child.length).toBe(1);
    expect(child[0]!.pgid).toBe(child[0]!.pid); // in a group of its own
    expect(child[0]!.ended).toBe("ended after SIGTERM");
    expect(lines.filter(stillOurs)).toEqual([]);
  });

  test("endTreeOfPid with a table that cannot be read ends the GROUP (its pid and start are known) and claims nothing else", { timeout: 30_000 }, async () => {
    // The leader, in a group of its own, with a child in its group.
    const leader = spawn("/bin/sh", ["-c", "trap '' TERM; sleep 30 & wait"], { detached: true, stdio: "ignore" });
    const leaderPid = leader.pid!;
    const started = startTimeOf(leaderPid)!;
    try {
      // Only the whole table is refused; a question about one pid is answered.
      const ask = (args: string[]): string | undefined => (args[0] === "-axo" ? undefined : psOf(args));
      const ended = await endTreeOfPid(leaderPid, started, ask);
      expect(ended.map((row) => [row.pid, row.endedBy])).toEqual([[leaderPid, "unchecked"]]);
      expect(ended[0]!.command).toContain("the table could not be read");
      expect(isAlive(leaderPid)).toBe(false); // the group was ended all the same
      await Bun.sleep(300);
      expect((readProcessTable() ?? []).filter((row) => row.pgid === leaderPid)).toEqual([]); // and its whole group with it
    } finally {
      try {
        process.kill(-leaderPid, "SIGKILL");
      } catch {
        // gone already
      }
    }
  });

  test("endTreeOfPid says NOT VERIFIED, never SIGKILL, of a row it did not signal: one whose pid reads as another's", {
    timeout: 30_000,
  }, async () => {
    // A leader in a group of its own, and a worker in a group of its own — as the tree of a take is.
    const leader = spawn("/bin/sleep", ["30"], { detached: true, stdio: "ignore" });
    const worker = spawn("/bin/sleep", ["30"], { detached: true, stdio: "ignore" });
    const leaderPid = leader.pid!;
    const workerPid = worker.pid!;
    const workerStarted = startTimeOf(workerPid)!;
    try {
      const started = startTimeOf(leaderPid)!;
      // The table is the real one, with ONE change: the worker is a child of the leader (so it is of
      // the tree). A question about the WORKER's pid says another process has it now.
      const ask = (args: string[]): string | undefined => {
        if (args[0] === "-axo") {
          const real = psOf(args);
          if (real === undefined) return undefined;
          // One look of the real table, changed in the parent column of the worker alone.
          return real
            .split("\n")
            .map((line) => {
              const m = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line);
              return m && Number(m[1]) === workerPid ? ` ${m[1]} ${leaderPid} ${m[3]}` : line;
            })
            .join("\n");
        }
        if (args.at(-1) === String(workerPid)) return `${workerPid} Thu Jan  1 00:00:00 1970`;
        return psOf(args);
      };
      const ended = await endTreeOfPid(leaderPid, started, ask);
      // The leader: its group was signalled — SIGKILL is said of it.
      expect(ended.find((row) => row.pid === leaderPid)?.endedBy).toBe("SIGKILL");
      expect(isAlive(leaderPid)).toBe(false);
      // The worker: its pid read as another's, so it was NOT signalled by its pid — never SIGKILL.
      expect(ended.find((row) => row.pid === workerPid)?.endedBy).toBe("unchecked");
      expect(isAlive(workerPid) && startTimeOf(workerPid) === workerStarted).toBe(true);
    } finally {
      for (const pid of [leader.pid!, worker.pid!]) {
        try {
          process.kill(pid, "SIGKILL");
        } catch {
          // gone already
        }
      }
    }
  });

  test("endTreeOfPid never says SIGKILL of a row that was not there to receive the signal of the group: one gone before the look, one whose pid reads as another's, both written in the group of the leader", {
    timeout: 30_000,
  }, async () => {
    // A leader in a group of its own, with a child in its group: it receives the signal of the group.
    const leader = spawn("/bin/sh", ["-c", "sleep 30 & wait"], { detached: true, stdio: "ignore" });
    // A process gone BEFORE the look: its pid and start time are written in the table by hand, as a child of the leader.
    const gone = spawn("/bin/sleep", ["0.1"], { stdio: "ignore" });
    const gonePid = gone.pid!;
    const goneStarted = startTimeOf(gonePid)!;
    await new Promise<void>((resolve) => gone.once("exit", () => resolve()));
    // A process alive that is not of this tree (a child of this test): written in the group of the leader with ANOTHER start time.
    const stranger = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
    try {
      expect(stranger.pid).not.toBe(gonePid); // the pid of the gone process was not given to the stranger
      const leaderPid = leader.pid!;
      const started = startTimeOf(leaderPid)!;
      const ask = (args: string[]): string | undefined => {
        if (args[0] === "-axo") {
          const real = psOf(args);
          if (real === undefined) return undefined;
          // ONE line of the real table is changed (the stranger's); one is added (the gone process).
          const lines = real.split("\n").map((line) => {
            const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(line);
            if (!m || Number(m[1]) !== stranger.pid) return line;
            return ` ${m[1]} ${leaderPid} ${leaderPid} Thu Jan  1 00:00:00 1970 a stranger written in the group of the leader`;
          });
          return [` ${gonePid} ${leaderPid} ${leaderPid} ${goneStarted} gone before the look`, ...lines].join("\n");
        }
        return psOf(args);
      };
      const ended = await endTreeOfPid(leaderPid, started, ask);
      // The leader and its child received the signal of the group: SIGKILL is said of them, and of nobody else.
      expect(ended.find((row) => row.pid === leaderPid)?.endedBy).toBe("SIGKILL");
      expect(ended.find((row) => row.pid === gonePid)?.endedBy).toBe("unchecked");
      expect(ended.find((row) => row.pid === stranger.pid)?.endedBy).toBe("unchecked");
      expect(isAlive(leaderPid)).toBe(false);
      expect(isAlive(stranger.pid!)).toBe(true); // never signalled: its pid reads as another's
    } finally {
      for (const pid of [leader.pid!, stranger.pid!]) {
        try {
          process.kill(pid, "SIGKILL");
        } catch {
          // gone already
        }
      }
    }
  });

  test("endTreeOfPid ends a leader that does not lead its group by its pid, and signals no group: a SIGKILL to a group of another process would reach what is not of this tree", { timeout: 30_000 }, async () => {
    // The leader is in the group of THIS test (it is not started detached), with a child in the same group.
    const leader = spawn("/bin/sh", ["-c", "sleep 30 & wait"], { stdio: "ignore" });
    const leaderPid = leader.pid!;
    try {
      const started = startTimeOf(leaderPid)!;
      let tree: ProcRow[] = [];
      for (let i = 0; i < 100 && tree.length < 2; i++) {
        tree = treeOf(leaderPid, readProcessTable() ?? []);
        if (tree.length < 2) await Bun.sleep(100);
      }
      expect(tree.length).toBe(2); // the leader and its child, `sleep 30`
      const ended = await endTreeOfPid(leaderPid, started);
      const pids = (rows: { pid: number }[]): number[] => rows.map((row) => row.pid).sort((a, b) => a - b);
      expect(pids(ended)).toEqual(pids(tree)); // the leader and its child, and nobody else
      expect(ended.every((row) => row.endedBy === "SIGKILL")).toBe(true);
      expect(isAlive(leaderPid)).toBe(false);
      expect(tree.filter((row) => isAlive(row.pid) && startTimeOf(row.pid) === row.started)).toEqual([]);
    } finally {
      endTheRunner(leaderPid);
    }
  });

  test("endTreeOfPid signals neither a group nor a pid of a leader whose pid reads as another's: nothing is sent to a process that is not of this tree", { timeout: 30_000 }, async () => {
    // A leader in a group of its own, with a child in its group. A question about the LEADER's pid says another process has it now.
    const leader = spawn("/bin/sh", ["-c", "sleep 30 & wait"], { detached: true, stdio: "ignore" });
    const leaderPid = leader.pid!;
    try {
      const started = startTimeOf(leaderPid)!;
      const ask = (args: string[]): string | undefined => (args.at(-1) === String(leaderPid) ? `${leaderPid} Thu Jan  1 00:00:00 1970` : psOf(args));
      const ended = await endTreeOfPid(leaderPid, started, ask);
      // The leader: its group was not signalled (it would be the group of another process), nor its pid.
      expect(ended.find((row) => row.pid === leaderPid)?.endedBy).toBe("unchecked");
      expect(isAlive(leaderPid) && startTimeOf(leaderPid) === started).toBe(true);
      // The child is of the tree as the table tells it, and its own start time was read here: it was ended by its pid.
      expect(ended.filter((row) => row.pid !== leaderPid).map((row) => row.endedBy)).toEqual(["SIGKILL"]);
    } finally {
      try {
        process.kill(-leaderPid, "SIGKILL");
      } catch {
        // gone already
      }
    }
  });

  test("a tree of mixed honour: the child that honours SIGTERM is said SIGTERM, the ignorer SIGKILL, the leader SIGKILL", { timeout: 60_000 }, async () => {
    const ran = await runScript(["--limit", "2s", process.execPath, KEEPS_MIXED], 40_000);
    const lines = receiptLines(ran.stderr);
    expect(ran.stderr).not.toContain("WATCHDOG");
    expect(ran.exit).toBe(EXIT_ENDED_BY_LIMIT);
    const honouring = lines.find((line) => line.command.includes("honours-sigterm"));
    const ignoring = lines.filter((line) => line.command.includes("setInterval"));
    const leader = lines.find((line) => line.command.includes("keeps-mixed"));
    expect(honouring?.ended).toBe("ended after SIGTERM"); // it was alive at SIGTERM and died in the grace
    expect(ignoring.length).toBe(1);
    expect(ignoring[0]!.ended).toBe("ended after SIGKILL");
    expect(leader?.ended).toBe("ended after SIGKILL");
    expect(lines.filter(stillOurs)).toEqual([]);
  });

  test("a signal to the runner ends the run: exit 143, the receipt names the signal, the command is ended", { timeout: 60_000 }, async () => {
    const startedAt = Date.now();
    const proc = Bun.spawn([process.execPath, SCRIPT, "--limit", "60s", process.execPath, "-e", "setInterval(() => {}, 1000)"], { cwd: DIR, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
    // Wait until the command runs (the runner has a child), then signal the runner alone.
    let child: ProcRow | undefined;
    for (let i = 0; i < 100 && child === undefined; i++) {
      child = readTable().find((row) => row.ppid === proc.pid && row.command.includes("setInterval"));
      if (child === undefined) await Bun.sleep(100);
    }
    expect(child).toBeDefined();
    process.kill(proc.pid, "SIGTERM");
    // If the runner does not end in 20 s, its tree is ended here and the row fails below.
    const watchdog = setTimeout(() => endTheRunner(proc.pid), 20_000);
    const [exit, stderr] = await Promise.all([proc.exited, new Response(proc.stderr).text()]);
    clearTimeout(watchdog);
    const lines = receiptLines(stderr);
    expect(stderr).toContain("receipt");
    expect(exit).toBe(143);
    expect(stderr).toContain("ended by a signal to the runner (SIGTERM)");
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(lines.filter(stillOurs)).toEqual([]);
    if (child) expect(isAlive(child.pid) && startTimeOf(child.pid) === child.started).toBe(false);
    expect(Date.now() - startedAt).toBeLessThan(60_000);
  });
});

  test("a second signal to the runner in the grace changes nothing: the runner goes on to SIGKILL and ends the tree (exit 143)", { timeout: 60_000 }, async () => {
    const proc = Bun.spawn([process.execPath, SCRIPT, "--limit", "60s", process.execPath, IGNORER], { cwd: DIR, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
    const watchdog = setTimeout(() => endTheRunner(proc.pid), 40_000);
    const tree = await untilTreeHas(proc.pid, "setInterval");
    const startedAt = Date.now();
    proc.kill(); // SIGTERM: the tree ignores it
    await Bun.sleep(1500);
    proc.kill(); // again, in the grace
    const [exit, stderr] = await Promise.all([proc.exited, new Response(proc.stderr).text()]);
    clearTimeout(watchdog);
    expect(exit).toBe(143);
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(KILL_GRACE_MS - 500);
    expect(receiptLines(stderr).filter((line) => line.command.includes("setInterval")).map((line) => line.ended)).toEqual(["ended after SIGKILL"]);
    expect(tree.filter((row) => isAlive(row.pid) && startTimeOf(row.pid) === row.started)).toEqual([]);
  });

  test("SIGHUP to the runner (a pane or a terminal closed) ends the run and its tree: exit 129", { timeout: 60_000 }, async () => {
    const proc = Bun.spawn([process.execPath, SCRIPT, "--limit", "60s", process.execPath, "-e", "setInterval(() => {}, 1000)"], {
      cwd: DIR,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    });
    const watchdog = setTimeout(() => endTheRunner(proc.pid), 40_000);
    const tree = await untilTreeHas(proc.pid, "setInterval");
    process.kill(proc.pid, "SIGHUP");
    const [exit, stderr] = await Promise.all([proc.exited, new Response(proc.stderr).text()]);
    clearTimeout(watchdog);
    expect(exit).toBe(129);
    expect(stderr).toContain("ended by a signal to the runner (SIGHUP)");
    expect(stderr).toContain("exit 129");
    expect(tree.filter((row) => isAlive(row.pid) && startTimeOf(row.pid) === row.started)).toEqual([]);
  });

describe("run-bounded: the other ways out", () => {
  test("a command that ends by itself: its exit is the exit of the runner, the receipt says the limit of one file and names no process", { timeout: 30_000 }, async () => {
    const ran = await runScript(["/bin/sh", "-c", "exit 3"], 20_000);
    expect(ran.exit).toBe(3);
    expect(ran.stderr).toContain("limit 4m (one file)");
    expect(ran.stderr).toContain("ended by itself");
    expect(ran.stderr).toContain("exit 3");
    expect(receiptLines(ran.stderr)).toEqual([]);
  });

  test("a command ended by a signal: the exit is 128 + the number of the signal", { timeout: 30_000 }, async () => {
    const ran = await runScript(["/bin/sh", "-c", "kill -TERM $$"], 20_000);
    expect(ran.exit).toBe(143);
    expect(ran.stderr).toContain("exit 143");
  });

  test("what the leader leaves behind is ended and named: the exit stays the exit of the leader", { timeout: 30_000 }, async () => {
    const ran = await runScript(["/bin/sh", "-c", "sleep 60 & exit 0"], 20_000);
    const lines = receiptLines(ran.stderr);
    expect(ran.stderr).not.toContain("WATCHDOG");
    expect(ran.exit).toBe(0);
    expect(ran.stderr).toContain("its leader left processes behind, the runner ended them");
    expect(lines.length).toBe(1);
    expect(lines[0]!.command).toBe("sleep 60");
    expect(lines.filter(stillOurs)).toEqual([]);
  });

  test("a child in a group of its own whose parent is gone before the leader ends is ended: the looks while the command runs saw it", { timeout: 30_000 }, async () => {
    const exit = await runBounded({
      command: [process.execPath, LEAVES_ORPHAN],
      limitMs: 30_000,
      kind: "file",
      lookEveryMs: 200,
      cwd: DIR,
    });
    expect(exit.end.by).toBe("itself");
    expect(exit.exit).toBe(0);
    expect(exit.end.ended.length).toBe(1);
    const orphan = exit.end.ended[0]!;
    expect(orphan.command).toContain("setInterval(() => {}, 1000)");
    // Named as it was first seen: its parent was the leader then (the fixture is the proof that the leader ended before the runner looked at the end).
    expect(orphan.ppid).toBeGreaterThan(1);
    expect(orphan.pgid).toBe(orphan.pid); // it made a group of its own
    expect(orphan.endedBy).toBe("SIGTERM");
    expect(isAlive(orphan.pid) && startTimeOf(orphan.pid) === orphan.started).toBe(false);
  });

  test("a command that cannot be started: exit 127, and the receipt says why", { timeout: 30_000 }, async () => {
    const ran = await runScript(["/no/such/program-at-all"], 20_000);
    expect(ran.exit).toBe(127);
    expect(ran.stderr).toContain("could not be started");
    // The receipt of that end too.
    expect(ran.stderr).toContain("receipt: limit 4m (one file)");
    expect(ran.stderr).toContain("the command could not be started; exit 127");
  });

  test("a usage that does not stand: exit 2 and the reason; --kind says file or suite", { timeout: 30_000 }, async () => {
    const kind = await runScript(["--kind", "whole", "/bin/sh", "-c", "true"], 20_000);
    expect(kind.exit).toBe(2);
    expect(kind.stderr).toContain("--kind is file or suite, not whole");
    const none = await runScript([], 20_000);
    expect(none.exit).toBe(2);
    expect(none.stderr).toContain("no command was given");
    const limit = await runScript(["--limit", "soon", "/bin/sh", "-c", "true"], 20_000);
    expect(limit.exit).toBe(2);
    expect(limit.stderr).toContain("--limit is a duration");
  });

  test("the limit by kind in the receipt: a suite 40m, one file 4m, --limit another", { timeout: 30_000 }, async () => {
    const suite = await runScript(["--kind", "suite", "/bin/sh", "-c", "exit 0"], 20_000);
    expect(suite.stderr).toContain("limit 40m (a suite)");
    expect(suite.stderr).toContain("exit 0");
    const other = await runScript(["--limit", "30s", "/bin/sh", "-c", "exit 0"], 20_000);
    expect(other.stderr).toContain("limit 30s (one file)");
  });
});

describe("run-bounded: when the runner itself is in trouble", () => {
  /** A command that writes the pids of its two processes to a file, then stays. */
  const twoProcesses = (pids: string): string[] => ["/bin/sh", "-c", `echo $$ > ${pids}; sleep 30 & echo $! >> ${pids}; wait`];
  /** The pids a command wrote, and those of them that are alive. */
  const written = (pids: string): number[] => readFileSync(pids, "utf8").split("\n").filter(Boolean).map(Number);

  test("a look at the processes that cannot be made does not end the run: it is counted, said in the receipt, and the group is ended all the same", { timeout: 60_000 }, async () => {
    const pids = join(DIR, "pids-unread");
    const ran = await runBounded({
      command: twoProcesses(pids),
      limitMs: 1500,
      kind: "file",
      lookEveryMs: 200,
      cwd: DIR,
      askPs: () => {
        throw new Error("EAGAIN: resource temporarily unavailable, posix_spawn '/bin/ps'");
      },
    });
    expect(ran.exit).toBe(EXIT_ENDED_BY_LIMIT);
    expect(ran.end.by).toBe("limit");
    expect(ran.end.unreadLooks).toBeGreaterThan(0);
    expect(ran.end.ended).toEqual([]); // nothing could be seen
    const receipt = receiptOf(ran.end, 1500, "file");
    expect(receipt).toContain("ended BY THE LIMIT");
    expect(receipt).toContain("the table of processes could not be read");
    expect(written(pids).length).toBe(2);
    expect(written(pids).filter(isAlive)).toEqual([]);
  });

  test("when the start time of a process cannot be read, it is not signalled by its pid: it is handed back unchecked, and the receipt says it may be alive", { timeout: 60_000 }, async () => {
    // Two processes in a group of their own each, as a leader and a worker of bun test --parallel are.
    const leader = spawn("/bin/sleep", ["30"], { detached: true, stdio: "ignore" });
    const worker = spawn("/bin/sleep", ["30"], { detached: true, stdio: "ignore" });
    const leaderPid = leader.pid!;
    try {
      const workerPid = worker.pid!;
      const workerStarted = startTimeOf(workerPid)!;
      const workerRow: ProcRow = { pid: workerPid, ppid: leader.pid!, pgid: workerPid, started: workerStarted, command: "/bin/sleep 30" };
      // No look can be made from here: the system refuses `ps`.
      const ended = await endTree(leader, 300, [workerRow], () => {
        throw new Error("EAGAIN: resource temporarily unavailable, posix_spawn '/bin/ps'");
      });
      // The group of the leader was signalled all the same; the leader itself could not be seen.
      expect(isAlive(leader.pid!)).toBe(false);
      // The worker was not signalled: a pid alone is not a process.
      expect(ended).toEqual([{ ...workerRow, endedBy: "unchecked" }]);
      expect(isAlive(workerPid) && startTimeOf(workerPid) === workerStarted).toBe(true);
      const receipt = receiptOf({ by: "limit", code: null, signal: null, runnerSignal: null, elapsedMs: 2500, ended, unreadLooks: 4, failure: null, command: ["bun", "test"] }, 2500, "file");
      // The words say every way of what is not verified (the round of F-21): in this row it is the start time that could not be read.
      expect(receipt).toContain("the table of processes could not be read 4 times: a process may have stayed unseen; WARNING: 1 process was not signalled by pid and may be alive");
      expect(receipt).toContain(`run-bounded: ended 1 process:\n  pid ${workerPid} (parent ${leaderPid}, group ${workerPid}, started ${workerStarted}) /bin/sleep 30 — NOT VERIFIED: it was not signalled by its pid (it was gone before the look, or its start time could not be read, or was read as another's, or its signal threw) — it may be alive\n`);
    } finally {
      // The row ends what the runner could not.
      for (const pid of [leader.pid!, worker.pid!]) {
        try {
          process.kill(pid, "SIGKILL");
        } catch {
          // gone already
        }
      }
    }
  });

  test("when the runner itself fails, the tree of the command is ended and the receipt says what failed: exit 70", { timeout: 60_000 }, async () => {
    const pids = join(DIR, "pids-failure");
    // The real script, with the hook of the tests: it fails by itself once its command runs.
    const proc = Bun.spawn([process.execPath, SCRIPT, ...twoProcesses(pids)], {
      cwd: DIR,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, RUN_BOUNDED_TEST_FAIL_AFTER: "800" },
    });
    // If the runner does not end in 20 s, its tree is ended here and the row fails below.
    const watchdog = setTimeout(() => endTheRunner(proc.pid), 20_000);
    const [exit, stderr] = await Promise.all([proc.exited, new Response(proc.stderr).text()]);
    clearTimeout(watchdog);
    expect(exit).toBe(70);
    expect(stderr).toContain("THE RUNNER FAILED (a failure of the runner itself (the hook of a test)): it ended the tree of the command as well as it could");
    expect(stderr).toContain("exit 70");
    expect(stderr).toContain("ended after SIGTERM");
    expect(written(pids).length).toBe(2);
    expect(written(pids).filter(isAlive)).toEqual([]);
  });
});

  test("a failure of the runner while it is ending the tree: what it had seen in a group of its own is ended by its pid, and the receipt names it (exit 70)", { timeout: 60_000 }, async () => {
    // The real script, with the hook of the tests. The leader keeps a child that ignores SIGTERM, in a group of
    // its own, and ends at 1.2 s: the runner then spends its grace on that child — and fails at 2 s, inside it.
    const dieFile = join(DIR, "now-die");
    const startedAt = Date.now();
    const proc = Bun.spawn([process.execPath, SCRIPT, process.execPath, KEEPS_IGNORER, dieFile], {
      cwd: DIR,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, RUN_BOUNDED_TEST_FAIL_AFTER: "2500" },
    });
    // The leader and its child are SEEN first — by the RUNNER too: its first look is at 300 ms
    // (FIRST_LOOK_MS), so the leader must live past that. Then the leader ends, and the runner
    // spends its grace on the child; the failure at 2.5 s lands inside that grace.
    await untilTreeHas(proc.pid, "setInterval");
    await Bun.sleep(Math.max(0, 500 - (Date.now() - startedAt)));
    writeFileSync(dieFile, "now");
    const watchdog = setTimeout(() => endTheRunner(proc.pid), 40_000);
    const [exit, stderr] = await Promise.all([proc.exited, new Response(proc.stderr).text()]);
    clearTimeout(watchdog);
    expect(exit).toBe(70);
    // A receipt at this end as at every other: the limit and its kind, how long the leader ran, what failed (F-21).
    expect(stderr).toMatch(/^run-bounded: receipt: limit 4m \(one file\); the leader ran [0-9.]+m?s; THE RUNNER FAILED \(a failure of the runner itself \(the hook of a test\)\)/m);
    expect(stderr).toContain("the failure came while the tree of the command was being ended");
    expect(stderr).toContain("the group of the leader was not signalled"); // the leader had ended by itself: no group was signalled
    expect(stderr).toContain("SIGKILL by pid, not verified");
    expect(stderr).not.toContain("SIGKILL to the group of the leader");
    const named = [...stderr.matchAll(/^ {2}pid (\d+) \(parent (\d+), group (\d+), started ([^)]+)\) (.*) — SIGKILL by pid, not verified$/gm)];
    if (!named.some((m) => m[5]!.includes("setInterval"))) {
      throw new Error(`the ignorer is not among the named: ${JSON.stringify(named.map((m) => [m[1], m[5]]))}\nthe stderr was:\n${stderr}`);
    }
    expect(named.every((m) => Number(m[3]) === Number(m[1]))).toBe(true); // each in a group of its own
    // What it named is not alive (by pid and start time).
    expect(named.filter((m) => isAlive(Number(m[1])) && startTimeOf(Number(m[1])) === m[4])).toEqual([]); // m[4] is the start time here
  });

  test("a failure of the runner while it is ending the tree, the leader still alive in the grace of the limit: the receipt is written at that end, and says the group of the leader was signalled", { timeout: 60_000 }, async () => {
    // The real script, with the hook of the tests. The leader ignores SIGTERM and keeps a child that ignores it too, in
    // its group: at the limit the runner sends SIGTERM and waits its grace of five seconds on them — and fails at 2.5 s,
    // inside that grace, with the leader alive.
    const ran = await runScript(["--limit", "1s", process.execPath, IGNORER], 40_000, { RUN_BOUNDED_TEST_FAIL_AFTER: "2500" });
    expect(ran.stderr).not.toContain("WATCHDOG");
    expect(ran.exit).toBe(70);
    // The receipt, with the head it has at every other end: the limit and its kind, how long the leader ran, what failed.
    expect(ran.stderr).toMatch(/^run-bounded: receipt: limit 1s \(one file\); the leader ran [0-9.]+m?s; THE RUNNER FAILED \(a failure of the runner itself \(the hook of a test\)\)/m);
    expect(ran.stderr).toContain("the failure came while the tree of the command was being ended");
    expect(ran.stderr).toContain("SIGKILL went to the group of the leader");
    expect(ran.stderr).not.toContain("SIGKILL by pid"); // both processes were in the group of the leader
    const toGroup = [...ran.stderr.matchAll(/^ {2}pid (\d+) \(parent (\d+), group (\d+), started ([^)]+)\) (.*) — SIGKILL to the group of the leader, not verified$/gm)];
    expect(toGroup.length).toBe(2);
    expect(toGroup.map((m) => m[5]!.includes("ignorer.ts")).sort()).toEqual([false, true]); // the child and the leader
    expect(toGroup.every((m) => Number(m[3]) === Number(toGroup[0]![1]))).toBe(true); // both in the group of the leader
    expect(toGroup.filter((m) => isAlive(Number(m[1])) && startTimeOf(Number(m[1])) === m[4])).toEqual([]);
  });

describe("run-bounded: the parts, by the function", () => {
  const durations: [string, number | undefined][] = [
    ["30", 30_000],
    ["30s", 30_000],
    ["4m", 240_000],
    ["40m", 2_400_000],
    ["6h", 21_600_000],
    ["1500ms", 1500],
    [" 2m ", 120_000],
    ["", undefined],
    ["m", undefined],
    ["4 min", undefined],
    ["-4m", undefined],
    ["1h30m", undefined],
    ["4M", undefined],
  ];
  test("a duration: a number alone is seconds; ms, s, m and h; nothing else is one", () => {
    for (const [text, ms] of durations) expect(parseDuration(text)).toBe(ms);
  });

  test("a duration for a person", () => {
    expect(formatDuration(500)).toBe("500ms");
    expect(formatDuration(90_000)).toBe("1m30s");
    expect(formatDuration(240_000)).toBe("4m");
    expect(formatDuration(2_400_000)).toBe("40m");
    expect(formatDuration(21_600_000)).toBe("6h");
    expect(formatDuration(3_780_000)).toBe("1h3m");
  });

  test("the limits by kind, the exit of the limit, the grace", () => {
    expect(LIMIT_MS.file).toBe(4 * 60_000);
    expect(LIMIT_MS.suite).toBe(40 * 60_000);
    expect(EXIT_ENDED_BY_LIMIT).toBe(124);
    expect(KILL_GRACE_MS).toBe(5000);
    expect(codeOfSignal("SIGINT")).toBe(130);
    expect(codeOfSignal("SIGKILL")).toBe(137);
    expect(codeOfSignal("SIGTERM")).toBe(143);
    expect(codeOfSignal("SIGHUP")).toBe(129);
    expect(codeOfSignal("SIGUSR1")).toBeGreaterThan(128);
  });

  test("the options of the command line: the kind chooses the limit; --limit gives another; the options stop at the command", () => {
    expect(readOptions(["bun", "test", "x"])).toEqual({ command: ["bun", "test", "x"], kind: "file", limitMs: LIMIT_MS.file });
    expect(readOptions(["--kind", "suite", "bun", "test"])).toEqual({ command: ["bun", "test"], kind: "suite", limitMs: LIMIT_MS.suite });
    expect(readOptions(["--kind=file", "--limit=90s", "--", "bun", "test", "--kind", "suite"])).toEqual({
      command: ["bun", "test", "--kind", "suite"],
      kind: "file",
      limitMs: 90_000,
    });
    expect(readOptions(["--limit", "0", "bun", "test"]).error).toBe("--limit is a duration (30, 30s, 4m, 6h, 1500ms), not 0");
    expect(readOptions(["--kind"]).error).toBe("--kind is file or suite, not nothing");
    expect(readOptions(["--limit"]).error).toBe("--limit is a duration (30, 30s, 4m, 6h, 1500ms), not nothing");
    expect(readOptions(["--help"]).error).toBe("");
  });

  test("the table of processes: a line of another shape is left out", () => {
    const text = [
      "  501  1  501 Fri Dec 18 04:13:00 2026     /bin/sh -c sleep 60 &",
      "  502    501  501 Fri Dec 18 04:13:00 2026 sleep 60",
      "a line that is not a process",
      "",
    ].join("\n");
    expect(parseProcessRows(text)).toEqual([
      { pid: 501, ppid: 1, pgid: 501, started: "Fri Dec 18 04:13:00 2026", command: "/bin/sh -c sleep 60 &" },
      { pid: 502, ppid: 501, pgid: 501, started: "Fri Dec 18 04:13:00 2026", command: "sleep 60" },
    ]);
  });

  test("the tree of a leader: its group, and a descendant in a group of its own; not a process beside it", () => {
    const row = (pid: number, ppid: number, pgid: number): ProcRow => ({ pid, ppid, pgid, started: "s", command: `c${pid}` });
    const table = [
      row(10, 1, 10), // the leader
      row(11, 10, 10), // a child in the group
      row(12, 10, 12), // a child in a group of its own
      row(13, 12, 13), // a grandchild, in a group of its own too
      row(14, 1, 10), // not a descendant, but in the group (a process the leader's group had)
      row(15, 1, 1), // another process
      row(16, 15, 10), // a child of another process that joined the group
    ];
    expect(treeOf(10, table).map((r) => r.pid)).toEqual([10, 11, 12, 13, 14, 16]);
    expect(treeOf(99, table)).toEqual([]);
  });

  test("a pid whose start time is not the one that was seen is not signalled: this test stands in as the other process", { timeout: 30_000 }, async () => {
    const leader = spawn("/bin/sleep", ["30"], { detached: true, stdio: "ignore" });
    const leaderPid = leader.pid!;
    try {
      // A process "seen" with the pid of THIS test and another start time: what a pid given to another process since looks like.
      const other: ProcRow = { pid: process.pid, ppid: 1, pgid: process.pid, started: "Thu Jan  1 00:00:00 1970", command: "bun test (this row)" };
      const ended = await endTree(leader, 300, [other]);
      expect(isAlive(leaderPid)).toBe(false);
      // Only the leader is ended (by its group); the other is neither signalled (this row is still
      // running) nor said to have been ended.
      expect(ended.map((endedProcess) => [endedProcess.pid, endedProcess.endedBy])).toEqual([[leaderPid, "SIGTERM"]]);
      expect(isAlive(process.pid)).toBe(true);
    } finally {
      try {
        process.kill(leader.pid!, "SIGKILL");
      } catch {
        // gone already
      }
    }
  });

  test("between SIGTERM and SIGKILL: a process whose pid now reads as another's does not get SIGKILL by its pid", { timeout: 30_000 }, async () => {
    // The leader dies at SIGTERM. The worker ignores SIGTERM: it is still there when SIGKILL goes.
    const leader = spawn("/bin/sleep", ["30"], { detached: true, stdio: "ignore" });
    const worker = spawn(process.execPath, ["-e", 'process.on("SIGTERM", () => {}); setInterval(() => {}, 1000)'], { detached: true, stdio: "ignore" });
    const leaderPid = leader.pid!;
    try {
      const workerPid = worker.pid!;
      const workerStarted = startTimeOf(workerPid)!;
      const workerRow: ProcRow = { pid: workerPid, ppid: leaderPid, pgid: workerPid, started: workerStarted, command: "a worker that ignores SIGTERM" };
      // What the runner asks about the worker's pid, in order: its start at the first look, before SIGTERM,
      // at the end of the grace; then, as if the pid had been given to another process, another start time.
      let asks = 0;
      const ended = await endTree(leader, 300, [workerRow], (args) => {
        if (args.at(-1) === String(workerPid) && ++asks > 3) return `${workerPid} Thu Jan  1 00:00:00 1970`;
        return psOf(args);
      });
      expect(asks).toBeGreaterThanOrEqual(4); // the runner did ask again before SIGKILL
      // It was signalled at SIGTERM (it was itself then) and not at SIGKILL: it is still there.
      expect(isAlive(workerPid) && startTimeOf(workerPid) === workerStarted).toBe(true);
      // The record keeps it, and tells the truth: it was signalled at SIGTERM, but whether it ended is NOT
      // known (its pid reads as another's): NOT VERIFIED.
      expect(ended.map((process) => process.pid)).toEqual([leaderPid, workerPid]);
      expect(ended.find((process) => process.pid === workerPid)?.endedBy).toBe("unchecked");
    } finally {
      for (const pid of [leader.pid!, worker.pid!]) {
        try {
          process.kill(pid, "SIGKILL");
        } catch {
          // gone already
        }
      }
    }
  });

  test("alive and started: this process is alive with a start time; a process that was reaped is not alive", { timeout: 30_000 }, async () => {
    expect(isAlive(process.pid)).toBe(true);
    expect(startTimeOf(process.pid)).toMatch(/^\w{3} \w{3}\s+\d+ \d\d:\d\d:\d\d \d{4}$/);
    const child = spawn("/bin/sh", ["-c", "exit 0"]);
    const exited = new Promise<number | null>((resolve) => child.once("exit", (code) => resolve(code)));
    await exited;
    expect(isAlive(child.pid!)).toBe(false);
  });

  test("the receipt: the limit and the kind, how it ended, the exit, a process that stayed alive, a look that could not be read", () => {
    const base: BoundedEnd = { by: "limit", code: null, signal: "SIGTERM", runnerSignal: null, elapsedMs: 4000, ended: [], unreadLooks: 0, failure: null, command: ["bun", "test"] };
    const byLimit = receiptOf(base, 240_000, "file");
    expect(byLimit).toContain("limit 4m (one file)");
    expect(byLimit).toContain("the leader ran 4s");
    expect(byLimit).toContain("ended BY THE LIMIT");
    expect(byLimit).toContain("exit 124");
    const alive: EndedProcess = { pid: 77, ppid: 1, pgid: 77, started: "Fri Dec 18 04:13:00 2026", command: "sleep 60", endedBy: "alive" };
    const ended: EndedProcess = { ...alive, pid: 78, endedBy: "SIGKILL" };
    const withEnded = receiptOf({ ...base, ended: [ended, alive], unreadLooks: 2 }, 240_000, "suite", "heavy-run");
    expect(withEnded.startsWith("heavy-run: receipt: limit 4m (a suite)")).toBe(true);
    expect(withEnded).toContain("the table of processes could not be read 2 times");
    expect(withEnded).toContain("ended 2 processes");
    expect(withEnded).toContain("pid 78 (parent 1, group 77, started Fri Dec 18 04:13:00 2026) sleep 60 — ended after SIGKILL");
    expect(withEnded).toContain("pid 77 (parent 1, group 77, started Fri Dec 18 04:13:00 2026) sleep 60 — ALIVE after SIGKILL");
    const itself = receiptOf({ ...base, by: "itself", code: 0, signal: null, elapsedMs: 230_000 }, 240_000, "file");
    expect(itself).toContain("the leader ran 3m50s; ended by itself; exit 0");
    const signalled = receiptOf({ ...base, by: "signal", runnerSignal: "SIGINT" }, 240_000, "file");
    expect(signalled).toContain("ended by a signal to the runner (SIGINT); exit 130");
  });
});

afterAll(() => {
  rmSync(DIR, { recursive: true, force: true });
});
