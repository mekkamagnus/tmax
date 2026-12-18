/**
 * @file heavy-run.test.ts
 * @description #533 (RFC-060, S2): one lock and one queue for the heavy runs of a machine
 *   (`scripts/heavy-run.ts`). Who runs is decided by the lock alone; the waiters are served
 *   in order of arrival; a holder that died is taken over; the load is no signal.
 *
 *   A stand-in under the lock writes its start and its end to a log; the rows read the log.
 *
 *   A TEST NEVER TAKES THE LOCK OF THE MACHINE (`~/.heavy-run`). Every run of the script in
 *   this file goes through ONE door, `heavy()`, which gives a private folder by the flag and
 *   by the environment name; the last row reads this file and keeps it so. Bun marks a test
 *   run in no way (measured 2026-12-18), so the door is what stands between a row and the
 *   lock of the user's machine.
 *
 *   Every process a row starts is remembered, and ended by pid at the end of the file if
 *   the row did not end it.
 */

import { afterAll, beforeEach, describe, expect, test } from "bun:test";
/** A process of the script, started by the door: its output and its error output are pipes. */
type Subprocess = import("bun").Subprocess<"ignore", "pipe", "pipe">;
type LockRecord = import("../../scripts/heavy-run.ts").LockRecord;

import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { endTreeOfPid, isAlive, psOf, readProcessTable, startTimeOf, treeOf } from "../../scripts/run-bounded.ts";
import {
  DEFAULT_HOLD_MS,
  EXIT_AS_GONE,
  LOCK_DIR_ENV,
  WRITTEN_GRACE_MS,
  isGone,
  livenessOf,
  makeRecordDir,
  recordOf,
  lockDirOf,
  machineLockDir,
  readCommand,
  readHolder,
  readQueue,
  readRecord,
  removeRecordDir,
  acquireLock,
  releaseHolder,
  statusLines,
  takeOver,
  worktreeOf,
  writeRecord,
} from "../../scripts/heavy-run.ts";

const REPO = join(import.meta.dir, "..", "..");
/** The script under test. It is started in ONE place only: `heavy()` below. */
const SCRIPT = join(REPO, "scripts", "heavy-run.ts");

/** A private folder, and in it the private folder of the lock. */
const DIR = mkdtempSync(join(tmpdir(), "tmax-hr-"));
const LOCK = join(DIR, "lock");
const LOG = join(DIR, "stand-in.log");

/** A stand-in for a heavy run: writes its start, works a moment, writes its end. */
const STAND_IN = join(DIR, "stand-in.sh");
writeFileSync(STAND_IN, '#!/bin/sh\necho "start $2" >> "$1"\nsleep 1.2\necho "end $2" >> "$1"\n');

/** A stand-in that does not end by itself: it is for the rows that end it another way. */
const LONG = join(DIR, "long.sh");
writeFileSync(LONG, '#!/bin/sh\necho "start $2" >> "$1"\nsleep 60\necho "end $2" >> "$1"\n');

/** Every process of the script this file started. */
const STARTED: Subprocess[] = [];

/**
 * THE door to the script: the private folder of the lock is given by the flag AND by the
 * environment name, whatever the arguments say.
 */
const heavy = (args: string[]): Subprocess => {
  const proc = Bun.spawn([process.execPath, SCRIPT, ...args, "--lock-dir", LOCK], {
    cwd: DIR,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, [LOCK_DIR_ENV]: LOCK },
  });
  STARTED.push(proc);
  return proc;
};

/** What a run of the script answered. */
interface Ran {
  exit: number;
  out: string;
  stderr: string;
}

/** Waits for a run of the script and reads it. */
const settled = async (proc: Subprocess): Promise<Ran> => ({
  exit: await proc.exited,
  out: await new Response(proc.stdout).text(),
  stderr: await new Response(proc.stderr).text(),
});

/** Runs the script and waits for it. */
const run = (args: string[]): Promise<Ran> => settled(heavy(args));

/** What `status` says now. */
const status = async (): Promise<string> => (await run(["status"])).out;

/** The log of the stand-ins, line by line; nothing before the first stand-in wrote. */
const log = (): string[] => {
  try {
    return readFileSync(LOG, "utf8").split("\n").filter(Boolean);
  } catch {
    return [];
  }
};

/** Waits until `true`, looking ten times a second; fails the row after `ms`. */
const until = async (what: string, isTrue: () => boolean | Promise<boolean>, ms = 20_000): Promise<void> => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await isTrue()) return;
    await Bun.sleep(100);
  }
  throw new Error(`waited ${ms} ms for: ${what}\nThe lock said then:\n${await status().catch((error: unknown) => String(error))}`);
};

/** SIGKILL to a process and to the tree it has now, by pid and by the start time a look just read. */
const killTree = (pid: number): void => {
  const table = readProcessTable() ?? [];
  for (const row of [pid, ...treeOf(pid, table).map((r) => r.pid)]) {
    try {
      process.kill(row, "SIGKILL");
    } catch {
      // gone between the look and the signal
    }
  }
};

/** Writes a holder by hand. */
const writeHolder = (pid: number, started: string, label = "by hand"): void => {
  const dir = join(LOCK, "holder");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "pid"), String(pid));
  writeFileSync(join(dir, "started"), started);
  writeFileSync(join(dir, "label"), label);
  writeFileSync(join(dir, "worktree"), DIR);
  writeFileSync(join(dir, "since"), new Date().toISOString());
};

/** Starts a live process of this test, to be a holder or the subject of an acquire (nothing is read from it). Returns it; the row ends it. */
const liveProcess = (): import("bun").Subprocess<"ignore", "ignore", "ignore"> => Bun.spawn([process.execPath, "-e", "setInterval(() => {}, 1000)"], { stdin: "ignore", stdout: "ignore", stderr: "ignore" });

/** Ends what an earlier row left running, and gives the next row a lock folder that is empty. */
const sweep = (): void => {
  for (const proc of STARTED) {
    if (proc.exitCode === null && proc.signalCode === null && proc.pid !== undefined) killTree(proc.pid);
  }
  for (const proc of STARTED) if (proc.exitCode === null && proc.signalCode === null) void proc.exited;
  rmSync(LOG, { force: true });
  rmSync(LOCK, { recursive: true, force: true });
};

beforeEach(sweep);

describe("heavy-run: one lock, one queue", () => {
  test("at no moment do two heavy runs overlap: three started together, each stand-in writes its start and its end, and the log alternates", { timeout: 90_000 }, async () => {
    const runs = ["one", "two", "three"].map((name) => heavy(["take", "--label", name, "--", "/bin/sh", STAND_IN, LOG, name]));
    const answers = await Promise.all(runs.map(settled));
    expect(answers.map((a) => a.exit)).toEqual([0, 0, 0]);
    const lines = log();
    expect(lines.filter((l) => l.startsWith("start ")).length).toBe(3);
    expect(lines.length).toBe(6);
    // Each line says the other side of the run before it: `start`, `end`, `start`, `end`…
    expect(lines.every((l, i) => l.split(" ")[0] === (i % 2 === 0 ? "start" : "end"))).toBe(true);
    expect(lines.every((l, i) => i % 2 === 0 || l.slice(4) === lines[i - 1]!.slice(6))).toBe(true);
    expect(await status()).toContain("holder: none");
  });

  test("in order of arrival: the second runs after the first and the third after the second; status names the queue in that order", { timeout: 90_000 }, async () => {
    const first = heavy(["take", "--label", "first", "--", "/bin/sh", STAND_IN, LOG, "first"]);
    await until("the first runs", () => log().includes("start first"));
    const second = heavy(["take", "--label", "second", "--", "/bin/sh", STAND_IN, LOG, "second"]);
    await until("the second waits alone", async () => {
      const said = await status();
      return said.includes("queue: 1 waiting") && said.includes('1. "second"');
    });
    const third = heavy(["take", "--label", "third", "--", "/bin/sh", STAND_IN, LOG, "third"]);
    const said = await (async () => {
      let text = "";
      await until("the third waits behind the second", async () => (text = await status()).includes("queue: 2 waiting"));
      return text;
    })();
    expect(said.indexOf('1. "second"')).toBeGreaterThan(-1);
    expect(said.indexOf('2. "third"')).toBeGreaterThan(said.indexOf('1. "second"'));
    expect(said).toContain('holder: "first"');
    expect(said).toContain("limit 6h");
    expect(said).toContain(`lock: ${LOCK}`);
    const answers = await Promise.all([first, second, third].map(settled));
    expect(answers.map((a) => a.exit)).toEqual([0, 0, 0]);
    expect(log()).toEqual(["start first", "end first", "start second", "end second", "start third", "end third"]);
    // The second said where it stood.
    expect(answers[1]!.stderr).toContain("place 1 of 1 in the queue");
  });

  test("a run that arrives does not pass a waiter: the lock is free, a live waiter is first in the queue, and the newcomer waits behind it", { timeout: 60_000 }, async () => {
    // The first of the queue is this test itself, alive, written by hand: it never takes the lock.
    const first = join(LOCK, "queue", `00000001-${process.pid}`);
    mkdirSync(first, { recursive: true });
    for (const [name, text] of [["pid", String(process.pid)], ["started", startTimeOf(process.pid)!], ["label", "the first"], ["worktree", DIR], ["since", new Date().toISOString()]] as const)
      writeFileSync(join(first, name), text);
    const arrived = heavy(["take", "--label", "the newcomer", "--", "/bin/sh", "-c", "exit 0"]);
    let said = "";
    await until("the newcomer is second", async () => {
      said = await status();
      return said.includes("holder: none") && said.includes("queue: 2 waiting");
    });
    expect(said.indexOf('1. "the first"')).toBeGreaterThan(-1);
    expect(said.indexOf('2. "the newcomer"')).toBeGreaterThan(said.indexOf('1. "the first"'));
    arrived.kill();
    expect((await settled(arrived)).exit).toBe(143);
  });

  test("two takers of one dead lock at once: one takes it, the other runs after it, and neither overlaps the other", { timeout: 60_000 }, async () => {
    writeHolder(999995, "Thu Jan  1 00:00:00 1970", "dead by hand");
    const runs = ["taker one", "taker two"].map((name) => heavy(["take", "--label", name, "--", "/bin/sh", STAND_IN, LOG, name]));
    const answers = await Promise.all(runs.map(settled));
    expect(answers.map((a) => a.exit)).toEqual([0, 0]);
    const lines = log();
    expect(lines.filter((l) => l.startsWith("start ")).length).toBe(2);
    expect(lines.length).toBe(4);
    expect(lines.every((l, i) => l.split(" ")[0] === (i % 2 === 0 ? "start" : "end"))).toBe(true);
    expect(answers.filter((a) => a.stderr.includes("taken over")).length).toBeGreaterThanOrEqual(1);
    expect(await status()).toContain("holder: none");
  });

  test("a holder folder whose writer never wrote: less than five seconds old it is waited for; after five seconds it is taken over, with a warning", { timeout: 60_000 }, async () => {
    const holder = join(LOCK, "holder");
    const past = new Date(Date.now() - WRITTEN_GRACE_MS - 5_000);
    mkdirSync(holder, { recursive: true });
    utimesSync(holder, past, past);
    const next = await run(["take", "--", "/bin/sh", "-c", "exit 0"]);
    expect(next.exit).toBe(0);
    expect(next.stderr).toContain("WARNING: the lock was held by a folder whose writer never wrote: taken over");
    expect(await status()).toContain("holder: none");
    // Young: a run waits behind it, and takes it over once the grace is over.
    rmSync(LOG, { force: true });
    mkdirSync(holder, { recursive: true });
    const patient = heavy(["take", "--label", "behind a lock being taken", "--", "/bin/sh", "-c", "exit 0"]);
    await until("the run waits behind the folder being written", async () => {
      const said = await status();
      return said.includes("holder: being taken") && said.includes('1. "behind a lock being taken"');
    });
    const answer = await settled(patient);
    expect(answer.exit).toBe(0);
    expect(answer.stderr).toContain("waiting behind a lock being taken");
    expect(answer.stderr).toContain("whose writer never wrote: taken over");
    expect(await status()).toContain("holder: none");
  });

  test("the wait of acquire does not give the lock up while the process it is for is not KNOWN to be dead: a look that cannot say is not a death", { timeout: 60_000 }, async () => {
    writeHolder(process.pid, startTimeOf(process.pid)!, "a live holder by hand");
    const subject = liveProcess();
    try {
      const watch = { pid: subject.pid!, started: startTimeOf(subject.pid)!, label: "", worktree: "", since: "" };
      const me = { pid: process.pid, started: startTimeOf(process.pid)!, label: "the waiter", worktree: DIR, since: new Date().toISOString() };
      // While `ps` is silent the runner asks it through this door.
      let silent = true;
      let done: boolean | undefined;
      const waiting = acquireLock(LOCK, me, { limitMs: 60_000, watch, pollMs: 100, askPs: (args) => (silent ? undefined : psOf(args)) }).then((held) => {
        done = held;
        return held;
      });
      // The holder lives, and a look cannot say whether the subject does: the wait goes on. (A wait that takes
      // "unknown" for "gone" answers FALSE at once.)
      await Bun.sleep(700);
      expect(done).toBeUndefined();
      // The lock is freed while `ps` is still silent: the subject is not known to be dead, so the lock is taken.
      expect(removeRecordDir(join(LOCK, "holder"))).toBe(true);
      expect(await waiting).toBe(true);
      expect(await status()).toContain(`holder: "the waiter" — pid ${process.pid}`);
      expect(releaseHolder(LOCK, me)).toBe(true);
    } finally {
      subject.kill();
      await subject.exited;
    }
  });

  test("the first look of acquire waits while the pid lives: a look that cannot say is not a death", { timeout: 30_000 }, async () => {
    // A live pid (this process); `ps` is silent twice, then answers.
    let asks = 0;
    const read = await recordOf(process.pid, "a label", DIR, 60_000, (args) => (++asks < 3 ? undefined : psOf(args)));
    if ("reason" in read) throw new Error(read.reason);
    expect(read.pid).toBe(process.pid);
    expect(asks).toBeGreaterThanOrEqual(3);
    // Silent past the wait: refused, and not read as a death.
    const refused = await recordOf(process.pid, "a label", DIR, 1200, () => undefined);
    if (!("reason" in refused)) throw new Error("the silent look was not refused");
    expect(refused.gone).toBe(false);
    expect(refused.reason).toContain("could not be read in 1s");
    expect(refused.reason).toContain("the lock is not taken");
    // A pid that is gone is refused at once, as gone.
    const gone = await recordOf(999999, "a label", DIR, 60_000);
    if (!("reason" in gone)) throw new Error("the gone pid was not refused");
    expect(gone.gone).toBe(true);
    expect(gone.reason).toContain("is gone: the lock is not taken");
  });

  test("a writer whose folder is stolen while it is written lands its writes in no folder of another: it holds nothing", () => {
    // The guarded maker makes only the leaf: the folder of the lock is made here.
    mkdirSync(LOCK, { recursive: true });
    const dir = join(LOCK, "stolen");
    let first = true;
    const made = makeRecordDir(dir, { pid: process.pid, started: startTimeOf(process.pid)!, label: "the stalled writer", worktree: DIR, since: new Date().toISOString() }, undefined, (p, data) => {
      if (first) {
        first = false;
        // The thief takes the folder away and begins its own record — but STALLS before its pid
        // (its pid is written last, and has not landed): the folder claims no holder yet.
        rmSync(dir, { recursive: true, force: true });
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, "writer"), "424242");
        writeFileSync(join(dir, "started"), "Thu Jan  1 00:00:00 1970");
        writeFileSync(join(dir, "label"), "the thief, stalled");
      }
      writeFileSync(p, data);
    });
    // Our pid landed nowhere: made is false, and the folder names no holder at all (the thief
    // never finished, and our writes stopped at the folder that was no longer ours).
    expect(made).toBe(false);
    expect(readRecord(dir).kind).not.toBe("read");
    removeRecordDir(dir);
  });

  test("the pid of a record is made alone: a folder that has one already holds nothing of ours", () => {
    const dir = join(LOCK, "pid-there");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "pid"), "515151");
    const made = makeRecordDir(dir, { pid: process.pid, started: startTimeOf(process.pid)!, label: "too late", worktree: DIR, since: new Date().toISOString() });
    expect(made).toBe(false);
    expect(readFileSync(join(dir, "pid"), "utf8")).toBe("515151");
    removeRecordDir(dir);
  });

  test("a takeover does not take the lock when the run cannot be asked about: the holder folder stays, and the waiter waits", { timeout: 60_000 }, async () => {
    // A holder whose pid is dead and whose run is alive; the run cannot be asked about (the reader
    // is held for its pid). The waiter itself ends when the subject dies (the watch).
    writeHolder(999998, "Thu Jan  1 00:00:00 1970", "the dead holder");
    const subject = liveProcess();
    try {
      writeFileSync(join(LOCK, "holder", "run"), `${subject.pid}\n${startTimeOf(subject.pid)!}`);
      const watch = { pid: subject.pid!, started: startTimeOf(subject.pid!)!, label: "", worktree: "", since: "" };
      const taken = acquireLock(LOCK, { pid: process.pid, started: startTimeOf(process.pid)!, label: "the waiter", worktree: DIR, since: new Date().toISOString() }, {
        limitMs: 60_000,
        pollMs: 100,
        say: () => undefined,
        watch,
        askPs: (args) => (args.at(-1) === String(subject.pid) ? undefined : psOf(args)),
      }).then((held) => (held ? "held" : "gone"));
      // A second and a half of polling: the takeover was reached many times and never took the lock.
      expect(await Promise.race([taken, Bun.sleep(1500).then(() => "still waiting")])).toBe("still waiting");
      const held = readHolder(LOCK);
      expect(held.kind).toBe("read");
      if (held.kind !== "read") throw new Error("the holder was not read");
      expect(held.record.pid).toBe(999998); // the folder of the dead holder is untouched
      expect(readQueue(LOCK).some((waiter) => waiter.found.kind === "read" && waiter.found.record.label === "the waiter")).toBe(true);
      // The subject dies: the wait ends with the process it was for (the watch), as every acquire does.
      subject.kill();
      await subject.exited;
      expect(await taken).toBe("gone");
      const after = readHolder(LOCK);
      expect(after.kind).toBe("read");
      if (after.kind !== "read") throw new Error("the holder was not read after");
      expect(after.record.pid).toBe(999998); // the folder of the dead holder is still there
      removeRecordDir(join(LOCK, "holder"));
    } finally {
      subject.kill();
      await subject.exited;
    }
  });

  test("a takeover says what it cannot know: the warning names the run and the lock is not taken over", { timeout: 60_000 }, async () => {
    writeHolder(999997, "Thu Jan  1 00:00:00 1970", "the dead holder");
    const subject = liveProcess();
    try {
      writeFileSync(join(LOCK, "holder", "run"), `${subject.pid}\n${startTimeOf(subject.pid)!}`);
      const said: string[] = [];
      const watch = { pid: subject.pid!, started: startTimeOf(subject.pid!)!, label: "", worktree: "", since: "" };
      const taken = acquireLock(LOCK, { pid: process.pid, started: startTimeOf(process.pid)!, label: "the waiter", worktree: DIR, since: new Date().toISOString() }, {
        limitMs: 60_000,
        pollMs: 100,
        say: (line) => said.push(line),
        watch,
        askPs: (args) => (args.at(-1) === String(subject.pid) ? undefined : psOf(args)),
      }).then((held) => (held ? "held" : "gone"));
      expect(await Promise.race([taken, Bun.sleep(1200).then(() => "still waiting")])).toBe("still waiting");
      expect(said.filter((line) => line.includes("cannot be asked about") && line.includes("the lock is NOT taken over")).length).toBeGreaterThan(0);
      expect(readHolder(LOCK).kind).toBe("read");
      subject.kill();
      await subject.exited;
      expect(await taken).toBe("gone");
      removeRecordDir(join(LOCK, "holder"));
    } finally {
      subject.kill();
      await subject.exited;
    }
  });

  test("a takeover of a holder whose run is gone ends nothing: the warning says so, and the holder is taken", { timeout: 60_000 }, async () => {
    writeHolder(999996, "Thu Jan  1 00:00:00 1970", "the dead holder");
    writeFileSync(join(LOCK, "holder", "run"), "999995\nThu Jan  1 00:00:00 1970"); // a run that is gone too
    const next = await run(["take", "--", "/bin/sh", "-c", "exit 0"]);
    expect(next.exit).toBe(0);
    expect(next.stderr).toContain("the lock was held by a dead process and is taken over");
    expect(next.stderr).not.toContain("the run of the dead holder was ended");
    expect(await status()).toContain("holder: none");
  });

  test("the worktree of a working folder: what git says inside a repository, the folder itself outside", () => {
    expect(worktreeOf(REPO)).toBe(realpathSync(REPO));
    expect(worktreeOf(DIR)).toBe(DIR);
  });

  test("a test never takes the lock of the machine: the script is started in ONE door, and the door gives the private folder twice", () => {
    // What is searched is the file BEFORE this row: a row that searches its own lines counts itself.
    const all = readFileSync(import.meta.path, "utf8").split("\n");
    const lines = all.slice(0, all.findIndex((l) => l.includes("the script is started in ONE door")));
    const code = (i: number): boolean => !/^\s*(\/\/|\*|\/\*)/.test(lines[i]!);
    // The path of the script is built once…
    const named = lines.filter((l) => l.includes('"heavy-run.ts"'));
    expect(named.length).toBe(1);
    expect(named[0]!).toContain("const SCRIPT = join(");
    // …and used to start it in one line only: the door. (The lines that SAY so are not uses.)
    // The word is built here, so that this line does not hold it.
    const word = new RegExp(String.raw`\b${["SCR", "IPT"].join("")}\b`);
    const uses = (l: string): boolean => word.test(l) && !l.includes("const SCRIPT") && !l.includes("expect(");
    const starts = lines.map((l, i) => ({ l, i })).filter(({ l, i }) => uses(l) && code(i));
    expect(starts.length).toBe(1);
    expect(starts[0]!.l).toContain('Bun.spawn([process.execPath, SCRIPT, ...args, "--lock-dir", LOCK]');
    // The door sets the environment name too.
    const door = lines.slice(starts[0]!.i, starts[0]!.i + 8).join("\n");
    expect(door).toContain("[LOCK_DIR_ENV]: LOCK");
    // No other way to START it: a path of the script in a string that is not the import of its functions, or a shell.
    const paths = lines.filter((l, i) => /scripts\/heavy-run|"heavy-run"|bun scripts\/heavy/.test(l) && !l.includes('from "') && !l.includes('import(') && code(i));
    expect(paths).toEqual([]);
    expect(lines.filter((l) => l.includes('from "../../scripts/heavy-run.ts"')).length).toBe(1);
  });
});

afterAll(() => {
  sweep();
  rmSync(DIR, { recursive: true, force: true });
});
