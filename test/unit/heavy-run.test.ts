/**
 * @file heavy-run.test.ts
 * @description #533 (RFC-060, S2): one lock and one queue for the heavy runs of a machine
 *   (`scripts/heavy-run.ts`). Who runs is decided by the lock alone; the waiters are served
 *   in order of arrival; a holder that died is taken over; the load is no signal.
 *
 *   A stand-in under the lock writes its start and its end to a log; the rows read the log.
 *
 *   #634: `status` says of a holder from when it HOLDS. A take that waited used to be named
 *   holder "taken" at the hour of its ARRIVAL, for as long as it had waited: read as a second
 *   chain holding beside the first. The hour in the folder of a holder is the moment of the take.
 *
 *   #627: the folder of the lock followed HOME. Under a HOME that is not the home of the account,
 *   and with no folder named, every verb of the script REFUSES: another lock would be taken, and a
 *   heavy run would go beside the others.
 *
 *   #630: a take that waits said its line at every look, for the age in it. A line is said now when the
 *   holder, the order of the queue or the number of waiters changes.
 *
 *   A TEST NEVER TAKES THE LOCK OF THE MACHINE (`~/.heavy-run`). Every run of the script in
 *   this file goes through ONE door, `heavy()`, which gives a private folder by the flag and
 *   by the environment name; the last row reads this file and keeps it so. Bun marks a test
 *   run in no way (measured 2026-12-18), so the door is what stands between a row and the
 *   lock of the user's machine. The rows of #627 open the door with NO folder, to read the
 *   refusal: the door then gives a HOME of its own, a private one.
 *
 *   Every process a row starts is remembered, and ended by pid at the end of the file if
 *   the row did not end it.
 */

import { afterAll, beforeEach, describe, expect, test } from "bun:test";
/** A process of the script, started by the door: its output and its error output are pipes. */
type Subprocess = import("bun").Subprocess<"ignore", "pipe", "pipe">;
type LockRecord = import("../../scripts/heavy-run.ts").LockRecord;
type ProcRow = import("../../scripts/run-bounded.ts").ProcRow;
/** What the reader of the home of the account answers (`src/cli/daemon-call-guard-deps.ts`). */
type SystemFolder = import("../../src/cli/daemon-call-guard-deps.ts").SystemFolder;

import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, unlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { endTreeOfPid, isAlive, psOf, readProcessTable, startTimeOf, treeOf } from "../../scripts/run-bounded.ts";
import {
  DEFAULT_HOLD_MS,
  EXIT_AS_GONE,
  LOCK_DIR_ENV,
  WRITTEN_GRACE_MS,
  accountHomeOf,
  isGone,
  livenessOf,
  makeRecordDir,
  recordOf,
  releaseAs,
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

/** A stand-in that holds the lock until the file named third is there (it sleeps in its body), and writes its start and its end with the hour in milliseconds (#634). */
const HELD = join(DIR, "held.sh");
writeFileSync(
  HELD,
  ['#!/bin/sh', 'now() { perl -MTime::HiRes=time -e \'printf "%.0f", time * 1000\'; }', 'echo "start $1 $(now)" >> "$2"', 'until [ -e "$3" ]; do sleep 0.1; done', 'echo "end $1 $(now)" >> "$2"', ""].join("\n"),
);

/** A leader that keeps a worker in a group of its own: the run of a take, for the rows of a takeover. */
const WITH_WORKER = join(DIR, "with-worker.ts");
writeFileSync(WITH_WORKER, ['import { spawn } from "node:child_process";', 'spawn(process.execPath, ["-e", \'void "the-worker"; setInterval(() => {}, 1000)\'], { detached: true, stdio: "ignore" });', "setInterval(() => {}, 1000)", ""].join("\n"));

/** A HOME that is not the home of the account: a private folder of this file (#627). */
const PRIVATE_HOME = join(DIR, "a-home-that-is-not-the-home-of-the-account");
mkdirSync(PRIVATE_HOME);

/** Every process of the script this file started. */
const STARTED: Subprocess[] = [];

/**
 * THE door to the script: the private folder of the lock is given by the flag AND by the
 * environment name, whatever the arguments say.
 *
 * `noFolder` opens the door with NO folder, for the rows of #627 that read the refusal: the
 * HOME is then the private one of this file. Under it the script cannot reach the lock of the
 * machine, not even were the refusal gone. The door REFUSES a row that gives a HOME of its own
 * with `noFolder`.
 */
const heavy = (args: string[], env: Record<string, string> = {}, noFolder = false): Subprocess => {
  if (noFolder && env.HOME !== undefined) throw new Error(`a row opened the door with no folder and gave a HOME of its own: ${env.HOME}`);
  const proc = Bun.spawn([process.execPath, SCRIPT, ...args, ...(noFolder ? [] : ["--lock-dir", LOCK])], {
    cwd: DIR,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, [LOCK_DIR_ENV]: noFolder ? undefined : LOCK, ...(noFolder ? { HOME: PRIVATE_HOME } : {}), ...env },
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

/** When a stand-in of `HELD` wrote `start <name>` or `end <name>` (milliseconds); 0 while it did not. */
const moment = (kind: "start" | "end", name: string): number => Number(log().find((l) => l.startsWith(`${kind} ${name} `))?.split(" ")[2] ?? 0);

/** The zone of the MACHINE, as the link of the system names it: a child of the script prints the hours of that zone, while `bun test` runs at UTC. */
const ZONE = /zoneinfo\/(.+)$/.exec(realpathSync("/etc/localtime"))?.[1] ?? "UTC";

/** An ISO moment as the line of `status` says its hour: that of the machine, to the second. */
const hourOf = (iso: string | number): string => new Date(iso).toLocaleTimeString("en-GB", { hourCycle: "h23", timeZone: ZONE });

/** The record of the one waiter of the queue whose label is given; `undefined` while it is not there or is being written. */
const waiterNamed = (label: string): LockRecord | undefined => {
  const waiter = readQueue(LOCK).find((one) => one.found.kind === "read" && one.found.record.label === label);
  return waiter?.found.kind === "read" ? waiter.found.record : undefined;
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
  // What a take under the private HOME of this file may have left under it (the rows of #627 read that nothing is).
  rmSync(join(PRIVATE_HOME, ".heavy-run"), { recursive: true, force: true });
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

  test("status says of a holder the hour at which it took the lock: a take that waited behind another is named holder with an hour after the end of the run before it, and the one behind it waits `behind` that hour", { timeout: 90_000 }, async () => {
    const first = heavy(["take", "--label", "the first", "--", "/bin/sh", HELD, "first", LOG, join(DIR, "release-first")]);
    await until("the first runs", () => moment("start", "first") > 0);
    const second = heavy(["take", "--label", "the second", "--", "/bin/sh", HELD, "second", LOG, join(DIR, "release-second")]);
    await until("the second is in the queue", () => waiterNamed("the second") !== undefined);
    // While it waits, the first is the holder; the hour of the second in the queue is that of its arrival.
    const arrived = Date.parse(waiterNamed("the second")!.since);
    expect(await status()).toContain('holder: "the first"');
    expect(await status()).toContain(`1. "the second" — pid ${second.pid}, waiting since ${hourOf(arrived)}`);
    await Bun.sleep(2300);
    const third = heavy(["take", "--label", "the third", "--", "/bin/sh", STAND_IN, LOG, "third"]);
    writeFileSync(join(DIR, "release-first"), "go");
    await until("the second runs and the third waits", async () => moment("start", "second") > 0 && (await status()).includes('1. "the third"'));
    // The second holds now: its folder says from when. That hour is after the end of the first, and after its own arrival by the time it waited.
    const holder = readHolder(LOCK);
    expect(holder.kind).toBe("read");
    const taken = holder.kind === "read" ? Date.parse(holder.record.since) : 0;
    expect(taken).toBeGreaterThanOrEqual(moment("end", "first"));
    expect(taken - arrived).toBeGreaterThanOrEqual(2000);
    expect(await status()).toContain(`holder: "the second" — pid ${second.pid}, taken ${hourOf(taken)}`);
    // The third looks at the lock once a second, and its line of this moment may still name the first: it is given
    // more than one look at the second as holder, else it may never say behind whom it stands (F-5 of round 2).
    await Bun.sleep(2300);
    expect(waiterNamed("the third")).toBeDefined();
    writeFileSync(join(DIR, "release-second"), "go");
    const answers = await Promise.all([first, second, third].map(settled));
    expect(answers.map((a) => a.exit)).toEqual([0, 0, 0]);
    // The third said behind whom it stood, and from when that one held: every line that names the second as the
    // holder says the hour of its take, never that of its arrival.
    const behind = answers[2]!.stderr.split("\n").filter((l) => l.includes('waiting behind "the second"'));
    expect(behind.length, `the lines of the third:\n${answers[2]!.stderr.slice(0, 1500)}\nthe log:\n${log().join("\n")}`).toBeGreaterThan(0);
    expect(behind.every((l) => l.includes(`— pid ${second.pid}, taken ${hourOf(taken)} (`))).toBe(true);
    // The three ran one after the other, each after the end of the one before it.
    const lines = log();
    expect(lines.map((l) => l.split(" ")[1])).toEqual(["first", "first", "second", "second", "third", "third"]);
    expect(lines.every((l, i) => l.split(" ")[0] === (i % 2 === 0 ? "start" : "end"))).toBe(true);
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

  test("the lock of a killed holder is taken over, with a warning that names the dead holder", { timeout: 90_000 }, async () => {
    const killed = heavy(["take", "--label", "the one that dies", "--", "/bin/sh", LONG, LOG, "dies"]);
    await until("the run holds the lock, its command wrote its start, and the holder names its run", async () => {
      const said = await status();
      return said.includes('holder: "the one that dies"') && log().includes("start dies") && existsSync(join(LOCK, "holder", "run"));
    });
    const pid = killed.pid!;
    // The holder's pid alone: the command lives, orphaned, with no runner to end it.
    process.kill(pid, "SIGKILL");
    await killed.exited;
    expect((await status())).toContain("its pid is DEAD, its run lives");
    // The run keeps the lock alive for the release verb too: it refuses while the orphan lives.
    const refused = await run(["release"]);
    expect(refused.exit).toBe(1);
    expect(refused.stderr).toContain("held by a LIVE process");
    const next = await run(["take", "--label", "the next one", "--", "/bin/sh", "-c", "exit 0"]);
    expect(next.exit).toBe(0);
    expect(next.stderr).toContain("WARNING: the lock was held by a dead process and is taken over");
    expect(next.stderr).toContain(`pid ${pid}`);
    expect(next.stderr).toContain("the one that dies");
    expect(next.stderr).toContain("the run of the dead holder was ended");
    // The orphan was ended: no process of its command is alive.
    expect((readProcessTable() ?? []).filter((row) => row.command.includes("long.sh"))).toEqual([]);
    expect(await status()).toContain("holder: none");
  });

  test("a holder that lives holds: a run waits behind it, and a waiter that is stopped leaves the queue", { timeout: 90_000 }, async () => {
    writeHolder(process.pid, startTimeOf(process.pid)!, "a live holder by hand");
    const waiting = heavy(["take", "--label", "the waiter", "--", "/bin/sh", "-c", "exit 0"]);
    await until("the run is in the queue", async () => (await status()).includes('1. "the waiter"'));
    expect(await status()).not.toContain("DEAD");
    waiting.kill();
    const answer = await settled(waiting);
    expect(answer.exit).toBe(143);
    expect(answer.stderr).toContain("it left the queue");
    expect(await status()).toContain("queue: none");
    expect(await status()).toContain('holder: "a live holder by hand"');
  });

  test("the same pid with another start time is a dead holder: it is taken over, with the warning", { timeout: 60_000 }, async () => {
    writeHolder(process.pid, "Thu Jan  1 00:00:00 1970");
    const said = await status();
    expect(said).toContain("DEAD");
    const next = await run(["take", "--", "/bin/sh", "-c", "exit 0"]);
    expect(next.exit).toBe(0);
    expect(next.stderr).toContain("taken over");
    expect(await status()).toContain("holder: none");
  });

  test("the holder frees the lock when its command ends by itself, and exits with its exit", { timeout: 60_000 }, async () => {
    const ran = await run(["take", "--label", "exits with 3", "--", "/bin/sh", "-c", "exit 3"]);
    expect(ran.exit).toBe(3);
    expect(ran.stderr).toContain('the lock is taken for "exits with 3"');
    expect(await status()).toContain("holder: none");
  });

  test("the holder frees the lock when the limit ends its command: exit 124, the receipt says the limit", { timeout: 60_000 }, async () => {
    const ran = await run(["take", "--timeout", "1s", "--", "/bin/sh", "-c", "sleep 30 & wait"]);
    expect(ran.exit).toBe(124);
    expect(ran.stderr).toContain("limit 1s");
    expect(ran.stderr).toContain("ended BY THE LIMIT");
    expect(await status()).toContain("holder: none");
  });

  test("the holder frees the lock when a signal ends it: exit 143, its command is ended too", { timeout: 60_000 }, async () => {
    const holder = heavy(["take", "--label", "signalled", "--", "/bin/sh", "-c", "sleep 60"]);
    // The row waits until the command of the holder runs: what it starts is known then.
    let tree: ReturnType<typeof treeOf> = [];
    await until("the holder runs its command", () => {
      tree = treeOf(holder.pid!, readProcessTable() ?? []);
      return tree.some((row) => row.command.includes("sleep 60"));
    });
    expect(await status()).toContain('holder: "signalled"');
    holder.kill();
    const answer = await settled(holder);
    expect(answer.exit).toBe(143);
    expect(answer.stderr).toContain("ended by a signal to the runner (SIGTERM)");
    expect(await status()).toContain("holder: none");
    expect(tree.filter((row) => isAlive(row.pid) && startTimeOf(row.pid) === row.started)).toEqual([]);
  });
});

describe("heavy-run: a take that waits speaks when its place changes (#630)", () => {
  test("a waiting take says its line when it arrives, and then only when the holder, the order of the queue or the number of waiters changes: never for the age alone", { timeout: 60_000 }, async () => {
    const started = startTimeOf(process.pid)!;
    writeHolder(process.pid, started, "a live holder by hand");
    const second = liveProcess();
    const first = liveProcess();
    const newHolder = liveProcess();
    try {
      // The holder is 100 s old: every line of wait behind it names an age in minutes and seconds, and a line said
      // a second later names an OLDER age: the age is that of the moment of the line, never that of the arrival.
      writeFileSync(join(LOCK, "holder", "since"), new Date(Date.now() - 100_000).toISOString());
      const said: string[] = [];
      let looks = 0;
      let holderPid = process.pid; // the holder of the moment: the looks are the asks about it
      const me = { pid: process.pid, started, label: "the waiter", worktree: DIR, since: new Date().toISOString() };
      const watch = { pid: newHolder.pid!, started: startTimeOf(newHolder.pid!)!, label: "", worktree: "", since: "" };
      let held: boolean | undefined;
      // Every look goes through `askPs` for the watch AND for the holder: the row counts the looks by the asks about the HOLDER alone.
      const waiting = acquireLock(LOCK, me, { limitMs: 60_000, pollMs: 20, watch, askPs: (args) => (args.at(-1) === String(holderPid) ? (looks++, psOf(args)) : psOf(args)), say: (line) => said.push(line) }).then((answer) => {
        held = answer;
        return answer;
      });
      /** The lines of wait said until now. */
      const lines = (): string[] => said.filter((line) => line.includes("waiting"));
      /** The age a line of wait names, in seconds. */
      const ageOf = (line: string): number => {
        const age = /\((?:(\d+)m)?(\d+)s ago\)/.exec(line);
        if (!age) throw new Error(`no age in: ${line}`);
        return Number(age[1] ?? 0) * 60 + Number(age[2]);
      };
      /** Gives the waiter at least ten looks (a second and a tenth: a look every 20 ms, about 35 ms a look with its calls of ps). */
      const aWindow = async (): Promise<void> => {
        const before = looks;
        await Bun.sleep(1100);
        expect(looks - before, "the looks the window gave").toBeGreaterThanOrEqual(10);
      };
      await aWindow();
      expect(held).toBeUndefined();
      // Ten looks at least, ONE line. (The way before the piece compared the whole line: with a holder 100 s old the age
      // changes once a second, so a window of 1.1 s gave TWO lines on main; by a look, thirty.)
      expect(lines().length, said.join("\n")).toBe(1);
      expect(lines()[0]).toContain(`waiting behind "a live holder by hand" — pid ${process.pid}, taken `);
      expect(lines()[0]).toContain("place 1 of 1 in the queue.");
      // A second waiter arrives BEHIND: the number of waiters changes.
      expect(makeRecordDir(join(LOCK, "queue", `00000009-${second.pid}`), { pid: second.pid!, started: startTimeOf(second.pid!)!, label: "the second", worktree: DIR, since: new Date().toISOString() })).toBe(true);
      await aWindow();
      expect(lines().length, said.join("\n")).toBe(2);
      expect(lines().at(-1)).toContain("place 1 of 2 in the queue.");
      expect(ageOf(lines().at(-1)!)).toBeGreaterThan(ageOf(lines().at(-2)!));
      // The ORDER changes and the number does not: the second is taken out of the queue, and one that LIVES arrives AHEAD.
      expect(removeRecordDir(join(LOCK, "queue", `00000009-${second.pid}`))).toBe(true);
      expect(makeRecordDir(join(LOCK, "queue", `00000000-${first.pid}`), { pid: first.pid!, started: startTimeOf(first.pid!)!, label: "the first", worktree: DIR, since: new Date().toISOString() })).toBe(true);
      await aWindow();
      expect(lines().length, said.join("\n")).toBe(3);
      expect(lines().at(-1)).toContain("place 2 of 2 in the queue.");
      expect(ageOf(lines().at(-1)!)).toBeGreaterThan(ageOf(lines().at(-2)!));
      // The one ahead is gone: the order and the number change.
      first.kill();
      await first.exited;
      await aWindow();
      expect(lines().length, said.join("\n")).toBe(4);
      expect(lines().at(-1)).toContain("place 1 of 1 in the queue.");
      expect(ageOf(lines().at(-1)!)).toBeGreaterThan(ageOf(lines().at(-2)!));
      // The holder is another now.
      expect(removeRecordDir(join(LOCK, "holder"))).toBe(true);
      writeHolder(newHolder.pid!, startTimeOf(newHolder.pid!)!, "the new holder");
      holderPid = newHolder.pid!;
      await aWindow();
      expect(held).toBeUndefined();
      expect(lines().length, said.join("\n")).toBe(5);
      expect(lines().at(-1)).toContain('waiting behind "the new holder"');
      expect(lines().at(-1)).toContain("place 1 of 1 in the queue.");
      // The new holder is the process the wait is for: it dies, the wait ends, and nothing is held.
      newHolder.kill();
      await newHolder.exited;
      expect(await waiting).toBe(false);
    } finally {
      second.kill();
      first.kill();
      newHolder.kill();
      await Promise.all([second.exited, first.exited, newHolder.exited]);
    }
  });

  test("by the script: a take that waits three seconds behind a live holder says ONE line of wait, with the age of the holder at that moment", { timeout: 60_000 }, async () => {
    writeHolder(process.pid, startTimeOf(process.pid)!, "a live holder by hand");
    // The holder is 100 s old: the line of wait names its age in minutes and seconds at the moment of the line.
    writeFileSync(join(LOCK, "holder", "since"), new Date(Date.now() - 100_000).toISOString());
    const waiting = heavy(["take", "--label", "the patient", "--", "/bin/sh", "-c", "exit 0"]);
    await until("the take is in the queue", () => waiterNamed("the patient") !== undefined);
    // Three seconds: two looks more at least (one a second): a line by look would give THREE lines.
    await Bun.sleep(3000);
    waiting.kill();
    const answer = await settled(waiting);
    expect(answer.exit).toBe(143);
    const lines = answer.stderr.split("\n").filter((line) => line.includes("heavy-run: waiting"));
    expect(lines.length, answer.stderr).toBe(1);
    expect(lines[0]).toContain('waiting behind "a live holder by hand"');
    // The age of the holder AT THE MOMENT OF THE LINE: the take arrived seconds after the holder was 100 s old, so the age
    // it names is 100 s and more, under 110 s — never the age of another moment, nor none.
    const age = /\((?:(\d+)m)?(\d+)s ago\)/.exec(lines[0]!);
    expect(age, lines[0]).not.toBeNull();
    const seconds = Number(age![1] ?? 0) * 60 + Number(age![2]);
    expect(seconds).toBeGreaterThanOrEqual(100);
    expect(seconds).toBeLessThan(110);
    expect(lines[0]).toContain("place 1 of 1 in the queue.");
    expect(answer.stderr).toContain("it left the queue");
    // And it did leave it: the queue holds no waiter of that name (read from the folder, not from the line of the script).
    expect(waiterNamed("the patient")).toBeUndefined();
    expect((await status()).includes('"the patient"')).toBe(false);
  });
});

describe("heavy-run: acquire and release", () => {
  test("acquire holds the lock for another process; a run waits behind it; release --as of that pid frees it, of another pid removes nothing", { timeout: 90_000 }, async () => {
    const subject = liveProcess();
    try {
      const pid = subject.pid!;
      const acquired = await run(["acquire", "--as", String(pid), "--label", "the final checks of a run"]);
      expect(acquired.exit).toBe(0);
      const said = await status();
      expect(said).toContain(`holder: "the final checks of a run" — pid ${pid}`);
      const waiting = heavy(["take", "--", "/bin/sh", "-c", "exit 0"]);
      await until("the run waits", async () => (await status()).includes("queue: 1 waiting"));
      waiting.kill();
      expect((await settled(waiting)).exit).toBe(143);
      const other = await run(["release", "--as", String(process.pid)]);
      expect(other.exit).toBe(1);
      expect(other.stderr).toContain("nothing was removed");
      expect(await status()).toContain(`pid ${pid}`);
      const freed = await run(["release", "--as", String(pid)]);
      expect(freed.exit).toBe(0);
      expect(await status()).toContain("holder: none");
    } finally {
      subject.kill();
      await subject.exited;
    }
  });

  test("acquire holds the lock from the hour at which it took it: behind a holder by hand it waits, and the holder it writes names an hour after that one was removed", { timeout: 90_000 }, async () => {
    writeHolder(process.pid, startTimeOf(process.pid)!, "a live holder by hand");
    const subject = liveProcess();
    try {
      const pid = subject.pid!;
      const asking = heavy(["acquire", "--as", String(pid), "--label", "the final checks of a run"]);
      await until("the acquire is in the queue", () => waiterNamed("the final checks of a run") !== undefined);
      const arrived = Date.parse(waiterNamed("the final checks of a run")!.since);
      await Bun.sleep(2300);
      const freedAt = Date.now();
      expect(removeRecordDir(join(LOCK, "holder"))).toBe(true);
      expect((await settled(asking)).exit).toBe(0);
      const holder = readHolder(LOCK);
      expect(holder.kind).toBe("read");
      const taken = holder.kind === "read" ? Date.parse(holder.record.since) : 0;
      expect(taken - arrived).toBeGreaterThanOrEqual(2000);
      expect(taken).toBeGreaterThanOrEqual(freedAt);
      expect(await status()).toContain(`holder: "the final checks of a run" — pid ${pid}, taken ${hourOf(taken)}`);
      expect((await run(["release", "--as", String(pid)])).exit).toBe(0);
    } finally {
      subject.kill();
      await subject.exited;
    }
  });

  test("release --as frees no lock but the one its own process holds: a holder whose pid is that of a live process with ANOTHER start time stays, and the next run takes it over", { timeout: 90_000 }, async () => {
    const subject = liveProcess();
    try {
      // The pid of a live process, with a start time that is not its own: the record was written by another process, since gone, that had that pid (a pid is used again).
      writeHolder(subject.pid!, "Thu Jan  1 00:00:00 1970", "a dead holder with a pid that lives");
      const refused = await run(["release", "--as", String(subject.pid)]);
      expect(refused.exit).toBe(1);
      // What is said is what is known: that pid is not the process in the lock; nothing is said of a look that could not be made.
      expect(refused.stderr).toContain("that pid is not the process in the lock any more (it is gone, or the pid is another's now): nothing was removed");
      expect(refused.stderr).not.toContain("cannot be asked about");
      expect(await status()).toContain('holder: "a dead holder with a pid that lives"');
      // The lock is not held for ever: a run takes it over, with the warning.
      const next = await run(["take", "--", "/bin/sh", "-c", "exit 0"]);
      expect(next.exit).toBe(0);
      expect(next.stderr).toContain("taken over");
    } finally {
      subject.kill();
      await subject.exited;
    }
  });

  test("release --as frees nothing on a look that cannot say: the pid is the one in the lock and `ps` does not answer, so the holder stays", { timeout: 60_000 }, async () => {
    const started = startTimeOf(process.pid)!;
    writeHolder(process.pid, started, "the holder of this process");
    // The path of this run of the script is a folder that holds no `ps`: nothing can be asked about the pid (a look that
    // cannot say is neither live nor dead). An EMPTY path would not do: the system then looks in its own folders.
    const noPs = join(DIR, "a-folder-without-ps");
    mkdirSync(noPs);
    const refused = await settled(heavy(["release", "--as", String(process.pid)], { PATH: noPs }));
    expect(refused.exit).toBe(1);
    // The line says what is known: the pid is the one in the lock, and nothing could be asked about it — never that it is gone.
    expect(refused.stderr).toContain("that pid is the one in the lock, but it cannot be said now whether it is still that process (its start time was not read, or `ps` does not answer): nothing was removed");
    expect(refused.stderr).not.toContain("is gone");
    expect(await status()).toContain(`holder: "the holder of this process" — pid ${process.pid}`);
    // The same pid, asked about: it is the process in the lock, and the lock is freed.
    const freed = await run(["release", "--as", String(process.pid)]);
    expect(freed.exit).toBe(0);
    expect(freed.stderr).toContain("the lock is freed");
  });

  test("release --as of the process in the lock whose folder holds a file that is not ours: nothing of the holder is removed, the line names the file, and it is not said that the pid is another's", { timeout: 60_000 }, async () => {
    writeHolder(process.pid, startTimeOf(process.pid)!, "the holder of this process");
    const stranger = join(LOCK, "holder", "not-ours.txt");
    writeFileSync(stranger, "left by another");
    const refused = await run(["release", "--as", String(process.pid)]);
    expect(refused.exit).toBe(1);
    expect(refused.stderr).toContain("that pid is the process in the lock, but the folder of the holder holds a file that is not ours (not-ours.txt): nothing was removed");
    expect(await status()).toContain(`holder: "the holder of this process" — pid ${process.pid}`);
    expect(readFileSync(stranger, "utf8")).toBe("left by another");
    // The file gone, the same call frees the lock.
    unlinkSync(stranger);
    const freed = await run(["release", "--as", String(process.pid)]);
    expect(freed.exit).toBe(0);
    expect(freed.stderr).toBe("heavy-run: the lock is freed.\n");
  });

  test("release --as on a holder being written, on a folder whose writer never wrote, and on a free lock: each line says the age and what is known, the folder is not touched, and a free lock is exit 0", { timeout: 60_000 }, async () => {
    // The folder of a holder whose pid is not written yet (what a writer leaves between its mkdir and its last file).
    mkdirSync(join(LOCK, "holder"), { recursive: true });
    for (const [name, text] of [["started", "Thu Jan  1 00:00:00 1970"], ["label", "being written"]] as const) writeFileSync(join(LOCK, "holder", name), text);
    const written = await run(["release", "--as", "999999"]);
    expect(written.exit).toBe(1);
    // The pid in the lock cannot be read then: it is not said that it is another's; the age is said.
    expect(written.stderr).toMatch(/the lock is being taken by another at this moment \(the pid in it is not written yet, [0-2] s\): nothing was removed\. Look again in a moment\./);
    expect(written.stderr).not.toContain("not the one in the lock");
    expect(readFileSync(join(LOCK, "holder", "label"), "utf8")).toBe("being written");
    expect((await status()).includes("holder: being taken")).toBe(true);
    // The same folder, older than the grace: the script holds its writer for dead, and the line says so and what frees it.
    const old = new Date(Date.now() - WRITTEN_GRACE_MS - 4000);
    utimesSync(join(LOCK, "holder"), old, old);
    const dead = await run(["release", "--as", "999999"]);
    expect(dead.exit).toBe(1);
    expect(dead.stderr).toMatch(/the lock is held by a folder whose writer never wrote its pid \((9|1[0-4]) s old\): nothing was removed\. `release` frees it\./);
    expect(dead.stderr).not.toContain("being taken by another");
    expect(readFileSync(join(LOCK, "holder", "label"), "utf8")).toBe("being written");
    expect(removeRecordDir(join(LOCK, "holder"))).toBe(true);
    const free = await run(["release", "--as", "999999"]);
    expect(free.exit).toBe(0);
    expect(free.stderr).toBe("heavy-run: the lock is free; nothing was done.\n");
  });

  test("release --as reads the holder again right before it removes: a holder that changed while its process was asked about, or went, is not removed; by the function, the look replaced", () => {
    const started = startTimeOf(process.pid)!;
    const said: string[] = [];
    const say = (line: string): void => {
      said.push(line);
    };
    // The look at the process is the moment another takes the lock, or the holder frees it: `ask` does that, then answers as `ps` would.
    const during = (change: () => void) => (args: string[]): string | undefined => {
      change();
      return psOf(args);
    };
    // 1. Another process took the lock.
    writeHolder(process.pid, started, "the one asked about");
    expect(
      releaseAs(
        LOCK,
        process.pid,
        say,
        during(() => {
          removeRecordDir(join(LOCK, "holder"));
          writeHolder(999991, "Thu Jan  1 00:00:00 1970", "another");
        }),
      ),
    ).toBe(1);
    expect(said.at(-1)).toBe("heavy-run: the lock is held by another now: nothing was removed. Look again.");
    expect(readHolder(LOCK)).toMatchObject({ kind: "read", record: { pid: 999991, label: "another" } });
    // 2. The same pid, with another start time.
    writeHolder(process.pid, started, "the one asked about");
    expect(
      releaseAs(
        LOCK,
        process.pid,
        say,
        during(() => {
          removeRecordDir(join(LOCK, "holder"));
          writeHolder(process.pid, "Thu Jan  1 00:00:00 1970", "the pid of another moment");
        }),
      ),
    ).toBe(1);
    expect(said.at(-1)).toBe("heavy-run: the lock is held by another now: nothing was removed. Look again.");
    expect(readHolder(LOCK)).toMatchObject({ kind: "read", record: { pid: process.pid, label: "the pid of another moment" } });
    // 3. The holder freed the lock.
    writeHolder(process.pid, started, "the one asked about");
    expect(
      releaseAs(
        LOCK,
        process.pid,
        say,
        during(() => {
          removeRecordDir(join(LOCK, "holder"));
        }),
      ),
    ).toBe(0);
    expect(said.at(-1)).toBe("heavy-run: the lock is free; nothing was done.");
    expect(readHolder(LOCK)).toEqual({ kind: "none" });
    // 4. Nothing changed: the record asked about is removed, and nothing else is said.
    writeHolder(process.pid, started, "the one asked about");
    expect(releaseAs(LOCK, process.pid, say, psOf)).toBe(0);
    expect(said.at(-1)).toBe("heavy-run: the lock is freed.");
    expect(readHolder(LOCK)).toEqual({ kind: "none" });
  });

  test("acquire for a pid that is gone: exit 3, nothing is held", { timeout: 60_000 }, async () => {
    const ran = await run(["acquire", "--as", "999999"]);
    expect(ran.exit).toBe(EXIT_AS_GONE);
    expect(ran.stderr).toContain("999999, the one the lock was asked for, is gone: the lock is not taken");
    expect(await status()).toContain("holder: none");
  });

  test("acquire waits its turn, and gives up when the process it is for is gone: the queue is left", { timeout: 90_000 }, async () => {
    writeHolder(process.pid, startTimeOf(process.pid)!, "a live holder by hand");
    const subject = liveProcess();
    try {
      const asking = heavy(["acquire", "--as", String(subject.pid), "--label", "for a process that dies"]);
      await until("the acquire waits", async () => {
        const said = await status();
        return said.includes("queue: 1 waiting") && said.includes('"for a process that dies"');
      });
      subject.kill();
      await subject.exited;
      const answer = await settled(asking);
      expect(answer.exit).toBe(EXIT_AS_GONE);
      expect(answer.stderr).toContain("is gone: nothing is held");
      expect(await status()).toContain("queue: none");
    } finally {
      subject.kill();
      await subject.exited;
    }
  });

  test("release frees the lock of a holder that is gone and removes the waiters that are gone; it refuses a holder that lives", { timeout: 60_000 }, async () => {
    writeHolder(999998, "Thu Jan  1 00:00:00 1970", "gone");
    const dead = join(LOCK, "queue", "00000001-999997");
    mkdirSync(dead, { recursive: true });
    writeFileSync(join(dead, "pid"), "999997");
    writeFileSync(join(dead, "started"), "Thu Jan  1 00:00:00 1970");
    const freed = await run(["release"]);
    expect(freed.exit).toBe(0);
    expect(freed.stderr).toContain("freed: its holder was gone");
    expect(await status()).toContain("queue: none");

    writeHolder(process.pid, startTimeOf(process.pid)!, "alive");
    const refused = await run(["release"]);
    expect(refused.exit).toBe(1);
    expect(refused.stderr).toContain("held by a LIVE process");
    expect(refused.stderr).toContain('"alive"');
    expect(await status()).toContain('holder: "alive"');
  });
});

describe("heavy-run: the folder of the lock does not follow a private HOME (#627)", () => {
  test("with no folder named and a HOME that is not the home of the account, the four verbs refuse: exit 2, the line names HOME and the home of the account and says what to do, the command of take does not run, and no folder of a lock is made under that HOME", { timeout: 60_000 }, async () => {
    const marker = join(DIR, "the-command-of-the-take-ran");
    const calls: string[][] = [
      ["take", "--label", "under a private HOME", "--", "/bin/sh", "-c", `/usr/bin/touch ${marker}`],
      ["status"],
      ["release"],
      ["acquire", "--as", String(process.pid), "--label", "under a private HOME"],
    ];
    for (const args of calls) {
      const answer = await settled(heavy(args, {}, true));
      // The call does not stand: the exit of a command line that does not stand.
      expect(answer.exit, `${args[0]}: ${answer.stderr}`).toBe(2);
      expect(answer.out, `${args[0]} said on its output`).toBe("");
      // What is said is what is known: HOME, the home of the account (another folder, and a folder that is there), and what to do.
      expect(answer.stderr).toContain(`heavy-run: HOME is ${PRIVATE_HOME}, not the home of the account (`);
      const account = /not the home of the account \(([^)]+)\)/.exec(answer.stderr)?.[1];
      expect(account, answer.stderr).toBeDefined();
      expect(account, "the home of the account must not be the private HOME").not.toBe(PRIVATE_HOME);
      expect(account !== undefined && existsSync(account) && statSync(account).isDirectory(), `the home of the account is a folder that is there: ${account}`).toBe(true);
      expect(answer.stderr).toContain("Nothing was done.");
      expect(answer.stderr).toContain(`--lock-dir <folder>, or ${LOCK_DIR_ENV}`);
      expect(answer.stderr).toContain("after its `--`");
    }
    // The command of take did not run; nothing was taken, read or removed: no folder of a lock under that HOME, and the folder of this file is free.
    expect(existsSync(marker)).toBe(false);
    expect(existsSync(join(PRIVATE_HOME, ".heavy-run"))).toBe(false);
    expect(await status()).toContain("holder: none");
  });

  test("a folder named by the environment name admits a private HOME: take, status, acquire --as and release --as work on THAT folder, and nothing is made under the HOME", { timeout: 60_000 }, async () => {
    const byName = { [LOCK_DIR_ENV]: LOCK };
    const took = await settled(heavy(["take", "--label", "by the environment name", "--", "/bin/sh", "-c", "exit 0"], byName, true));
    expect(took.exit).toBe(0);
    expect(took.stderr).toContain('the lock is taken for "by the environment name"');
    expect((await settled(heavy(["status"], byName, true))).out).toContain(`heavy-run: lock: ${LOCK}`);
    const subject = liveProcess();
    try {
      const pid = subject.pid!;
      expect((await settled(heavy(["acquire", "--as", String(pid), "--label", "by the environment name"], byName, true))).exit).toBe(0);
      expect((await settled(heavy(["release", "--as", String(pid)], byName, true))).exit).toBe(0);
    } finally {
      subject.kill();
      await subject.exited;
    }
    expect(existsSync(join(PRIVATE_HOME, ".heavy-run"))).toBe(false);
    expect(await status()).toContain("holder: none");
  });
});

describe("heavy-run: the parts, by the function", () => {
  test("the folder of the lock: the flag, else the environment name, whatever HOME is; with neither, the folder of the home when no HOME is given, or HOME is the home of the account", () => {
    // The home of the account is a folder of this row: the reader the row gives names it.
    const account = mkdtempSync(join(DIR, "the-home-of-the-account-"));
    const readAccountHome = (): SystemFolder => ({ folder: account, why: "" });
    expect(lockDirOf("/a", {}, readAccountHome)).toEqual({ folder: "/a" });
    expect(lockDirOf(undefined, { [LOCK_DIR_ENV]: "/b" }, readAccountHome)).toEqual({ folder: "/b" });
    expect(lockDirOf("/a", { [LOCK_DIR_ENV]: "/b" }, readAccountHome)).toEqual({ folder: "/a" });
    // A folder named admits a private HOME.
    expect(lockDirOf("/a", { HOME: PRIVATE_HOME }, readAccountHome)).toEqual({ folder: "/a" });
    expect(lockDirOf(undefined, { [LOCK_DIR_ENV]: "/b", HOME: PRIVATE_HOME }, readAccountHome)).toEqual({ folder: "/b" });
    expect(lockDirOf(undefined, {}, readAccountHome)).toEqual({ folder: machineLockDir() });
    expect(lockDirOf(undefined, { HOME: "" }, readAccountHome)).toEqual({ folder: machineLockDir() });
    expect(lockDirOf(undefined, { HOME: account }, readAccountHome)).toEqual({ folder: machineLockDir() });
    // The same folder under another spelling: a trailing slash, a dot, and a link to it.
    expect(lockDirOf(undefined, { HOME: `${account}/` }, readAccountHome)).toEqual({ folder: machineLockDir() });
    expect(lockDirOf(undefined, { HOME: join(account, ".") }, readAccountHome)).toEqual({ folder: machineLockDir() });
    const link = join(DIR, "a-link-to-the-home-of-the-account");
    symlinkSync(account, link);
    expect(lockDirOf(undefined, { HOME: link }, readAccountHome)).toEqual({ folder: machineLockDir() });
    expect(machineLockDir()).toBe(join(process.env.HOME!, ".heavy-run"));
    expect(LOCK_DIR_ENV).toBe("TMAX_HEAVY_LOCK_DIR");
  });

  test("with no folder named, under a HOME that is not the home of the account the folder is refused and the reason names both: another folder, a folder that is not there, a file, a link that leads nowhere; when the home of the account cannot be read, it is refused and says that it cannot be said", () => {
    const account = mkdtempSync(join(DIR, "the-home-of-the-account-"));
    const notThere = join(DIR, "a-home-that-is-not-there");
    const file = join(DIR, "a-home-that-is-a-file");
    writeFileSync(file, "a file is not a home");
    const deadLink = join(DIR, "a-link-that-leads-nowhere");
    symlinkSync(notThere, deadLink);
    /** What the reader answers when it knows the folder. */
    const known = (folder: string): SystemFolder => ({ folder, why: "" });
    /** The reason the row reads (it fails when the folder is not refused). */
    const why = (home: string, readAccountHome: () => SystemFolder = (): SystemFolder => known(account)): string => {
      const answer = lockDirOf(undefined, { HOME: home }, readAccountHome);
      if (!("reason" in answer)) throw new Error(`not refused: ${JSON.stringify(answer)}`);
      return answer.reason;
    };
    for (const home of [PRIVATE_HOME, notThere, file, deadLink]) {
      const said = why(home);
      // What is said is what is known: HOME, the home of the account, that nothing was done, and what to do.
      expect(said.startsWith(`HOME is ${home}, not the home of the account (${account}). `), said).toBe(true);
      expect(said).toContain("Nothing was done.");
      expect(said).toContain(`--lock-dir <folder>, or ${LOCK_DIR_ENV}`);
      expect(said).toContain("after the `--` of take");
    }
    // A home of the account that is another folder now (named by the reader, and not there): still not the one HOME names.
    expect(why(PRIVATE_HOME, (): SystemFolder => known(notThere)).startsWith(`HOME is ${PRIVATE_HOME}, not the home of the account (${notThere}). `)).toBe(true);
    // The home of the account could not be read: the reason says WHY, in the words of the reader; it cannot be said whether
    // HOME is private, and nothing is done on a guess.
    const unknown = why(PRIVATE_HOME, (): SystemFolder => ({ folder: undefined, why: "dscacheutil did not name it (exit 1)" }));
    expect(unknown.startsWith(`HOME is ${PRIVATE_HOME}, and the home of the account could not be read (dscacheutil did not name it (exit 1)): so it cannot be said whether HOME is a private one. `), unknown).toBe(true);
    expect(unknown).toContain("Nothing was done.");
    expect(unknown).not.toContain("not the home of the account");
  });

  test("the home of the account is read by the reader of the tree (#502), which does not read HOME: with the HOME of this test switched to the private folder of this file, it names the same folder, and that is not the private one", () => {
    const before = accountHomeOf();
    expect(before.why, "the home of the account is known on this machine").toBe("");
    expect(before.folder?.startsWith("/")).toBe(true);
    expect(statSync(before.folder!).isDirectory(), `the home of the account is a folder that is there: ${before.folder}`).toBe(true);
    // The HOME of THIS process is switched to the private folder of this file while the reader is asked: a reader that
    // follows HOME (`os.homedir()` does) would name that folder now. The HOME is put back on every way out.
    const home = process.env.HOME;
    process.env.HOME = PRIVATE_HOME;
    let under: SystemFolder | undefined;
    try {
      under = accountHomeOf();
    } finally {
      if (home === undefined) delete process.env.HOME;
      else process.env.HOME = home;
    }
    expect(under).toEqual(before);
    expect(realpathSync(under!.folder!)).not.toBe(realpathSync(PRIVATE_HOME));
    expect(process.env.HOME).toBe(home);
  });

  test("the command line: what each verb needs, and what does not stand", () => {
    /** The reason a command does not stand (undefined when it does). */
    const why = (args: string[]): string | undefined => {
      const read = readCommand(args);
      return "reason" in read ? read.reason : undefined;
    };
    /** The command read (the row fails when it does not stand). */
    const ok = (args: string[]): Exclude<ReturnType<typeof readCommand>, { reason: string }> => {
      const read = readCommand(args);
      if ("reason" in read) throw new Error(read.reason);
      return read;
    };
    expect(readCommand(["take", "--", "bun", "test", "--parallel", "x"])).toEqual({ verb: "take", command: ["bun", "test", "--parallel", "x"] });
    expect(readCommand(["take", "--label", "a b", "--timeout", "40m", "--worktree", "/w", "--lock-dir", "/l", "--", "true"])).toEqual({
      verb: "take",
      label: "a b",
      timeoutMs: 2_400_000,
      worktree: "/w",
      lockDir: "/l",
      command: ["true"],
    });
    expect(readCommand(["status"])).toEqual({ verb: "status", command: [] });
    expect(readCommand(["acquire", "--as", "42"])).toEqual({ verb: "acquire", as: 42, command: [] });
    expect(readCommand(["release", "--as", "42"])).toEqual({ verb: "release", as: 42, command: [] });
    expect(why([]) ?? "").toContain("none was given");
    expect(why(["grab"])).toBe("the first word says what to do: take, status, release or acquire (the options come after it), not grab");
    expect(why(["--lock-dir", "/l", "status"])).toContain("not --lock-dir");
    expect(why(["take"])).toBe("take needs a command after --");
    expect(why(["status", "--", "true"])).toBe("status takes no command");
    expect(ok(["take", "--", "--lock-dir", "/l"]).command).toEqual(["--lock-dir", "/l"]);
    expect(why(["take", "--timeout", "soon", "--", "true"])).toBe("--timeout is a duration (30s, 40m, 6h), not soon");
    expect(why(["take", "--timeout", "0", "--", "true"])).toBe("--timeout is a duration (30s, 40m, 6h), not 0");
    expect(why(["status", "--as", "5"])).toBe("--as is for acquire and release");
    expect(why(["take", "--as", "5", "--", "true"])).toBe("--as is for acquire and release");
    expect(why(["release", "--as", "0"])).toBe("--as gives the pid of a process");
    expect(why(["acquire"])).toBe("acquire names the process the lock is for: --as <pid>");
    expect(ok(["acquire", "--as", "5", "--timeout", "6h"]).timeoutMs).toBe(DEFAULT_HOLD_MS);
    expect(why(["status", "--timeout", "6h"])).toBe("--timeout is for take and acquire");
    expect(why(["take", "--unknown", "--", "true"])).toBe("not an option of heavy-run: --unknown (the command of take goes after --)");
  });

  test("what a folder holds: nothing, a folder being written (its age), or a record; a start time is read trimmed", () => {
    const dir = join(DIR, "record");
    expect(readRecord(dir)).toEqual({ kind: "none" });
    mkdirSync(dir);
    const written = readRecord(dir);
    expect(written.kind).toBe("written");
    expect((written as { ageMs: number }).ageMs).toBeLessThan(WRITTEN_GRACE_MS);
    writeFileSync(join(dir, "pid"), "77\n");
    writeFileSync(join(dir, "started"), "Thu Jan  1 00:00:00 1970 \n");
    writeFileSync(join(dir, "label"), "a label");
    expect(readRecord(dir)).toEqual({ kind: "read", record: { pid: 77, started: "Thu Jan  1 00:00:00 1970", label: "a label", worktree: "", since: "" } });
    writeFileSync(join(dir, "pid"), "not a number");
    expect(readRecord(dir).kind).toBe("written");
  });

  test("gone: nothing, a writer that never wrote (after the grace), or a dead process; alive is not gone, and unknown is not gone", () => {
    const seenNow = { kind: "read", record: { pid: process.pid, started: startTimeOf(process.pid)!, label: "", worktree: "", since: "" } } as const;
    // A look that cannot say: not gone.
    expect(isGone(seenNow, () => undefined)).toBe(false);
    expect(isGone({ kind: "read", record: { ...seenNow.record, started: "" } })).toBe(false);
    expect(isGone({ kind: "none" })).toBe(true);
    expect(isGone({ kind: "written", ageMs: WRITTEN_GRACE_MS - 1 })).toBe(false);
    expect(isGone({ kind: "written", ageMs: WRITTEN_GRACE_MS + 1 })).toBe(true);
    expect(isGone({ kind: "read", record: { pid: 999999, started: "x", label: "", worktree: "", since: "" } })).toBe(true);
    expect(isGone({ kind: "read", record: { pid: process.pid, started: startTimeOf(process.pid)!, label: "", worktree: "", since: "" } })).toBe(false);
    expect(isGone({ kind: "read", record: { pid: process.pid, started: "another start", label: "", worktree: "", since: "" } })).toBe(true);
  });

  test("live, dead, unknown: this process with its start time; the same pid with another start time; a pid that is gone; a look that cannot say", () => {
    const me = { pid: process.pid, started: startTimeOf(process.pid)!, label: "", worktree: "", since: "" };
    expect(livenessOf(me)).toBe("live");
    // Unknown: `ps` does not answer, or the record has no start time. Never dead.
    expect(livenessOf(me, () => undefined)).toBe("unknown");
    expect(livenessOf({ ...me, started: "" })).toBe("unknown");
    expect(livenessOf({ ...me, started: "" }, () => undefined)).toBe("unknown");
    expect(livenessOf({ ...me, started: "Fri Dec 18 00:00:00 1900" })).toBe("dead");
    expect(livenessOf({ ...me, pid: 999999 })).toBe("dead");
  });

  test("the holder of a lock that was never taken is none; a holder without a limit says 6h; the queue of no waiter is empty", () => {
    const fresh = join(DIR, "never-used");
    expect(readHolder(fresh)).toEqual({ kind: "none" });
    expect(readQueue(fresh)).toEqual([]);
    writeHolder(process.pid, startTimeOf(process.pid)!, "no limit");
    const holder = readHolder(LOCK);
    expect(holder.kind).toBe("read");
    expect(holder.kind === "read" && holder.record.limitMs).toBe(DEFAULT_HOLD_MS);
    removeRecordDir(join(LOCK, "holder"));
  });

  test("a folder of a record is removed by the names of its files; a file that is not one of them keeps it, and that is said", () => {
    const dir = join(DIR, "to-remove");
    mkdirSync(dir);
    for (const name of ["pid", "started", "label", "worktree", "since", "limitMs"]) writeFileSync(join(dir, name), "x");
    expect(removeRecordDir(dir)).toBe(true);
    mkdirSync(dir);
    writeFileSync(join(dir, "pid"), "1");
    writeFileSync(join(dir, "stranger.txt"), "not ours");
    expect(removeRecordDir(dir)).toBe(false);
    expect(readFileSync(join(dir, "stranger.txt"), "utf8")).toBe("not ours");
  });

  test("status: the folder, the holder with its label, pid, limit and worktree, and the queue in order; the hour is that of the machine", () => {
    // The zone is given by the row: `bun test` runs at UTC whatever the zone of the machine is (record, M-20).
    // The hour of the moment in that zone, and in UTC: the ISO text of the moment carries the hour of UTC alone.
    const hourOf = (ms: number, timeZone: string): string => new Date(ms).toLocaleTimeString("en-GB", { hourCycle: "h23", timeZone });
    const clock = hourOf(1_800_000_000_000, "Asia/Shanghai");
    const utc = hourOf(1_800_000_000_000, "UTC");
    expect(clock).toMatch(/^\d\d:\d\d:\d\d$/);
    expect(clock).not.toBe(utc); // the two zones are not one: the row would see nothing if they were
    const lock = join(DIR, "status-lock");
    mkdirSync(lock, { recursive: true });
    const since = new Date(1_800_000_000_000).toISOString();
    mkdirSync(join(lock, "holder"));
    for (const [name, text] of [["pid", "111"], ["started", "Thu Jan  1 00:00:00 1970"], ["label", "the suite"], ["worktree", "/w/a"], ["since", since], ["limitMs", "240000"]] as const)
      writeFileSync(join(lock, "holder", name), text);
    for (const [n, pid, label] of [["00000002", "222", "second"], ["00000001", "333", "first"]] as const) {
      mkdirSync(join(lock, "queue", `${n}-${pid}`), { recursive: true });
      for (const [name, text] of [["pid", pid], ["started", "Thu Jan  1 00:00:00 1970"], ["label", label], ["worktree", "/w/b"], ["since", since]] as const)
        writeFileSync(join(lock, "queue", `${n}-${pid}`, name), text);
    }
    const lines = statusLines(lock, 1_800_000_000_000 + 90_000, "Asia/Shanghai");
    expect(lines[0]).toBe(`heavy-run: lock: ${lock}`);
    expect(lines[1]).toBe(`heavy-run: holder: "the suite" — pid 111, taken ${clock} (1m30s ago), limit 4m — worktree /w/a — DEAD`);
    expect(lines[2]).toBe("heavy-run: queue: 2 waiting");
    expect(lines[3]).toBe(`heavy-run:   1. "first" — pid 333, waiting since ${clock} (1m30s ago) — worktree /w/b — DEAD`);
    expect(lines[4]).toBe(`heavy-run:   2. "second" — pid 222, waiting since ${clock} (1m30s ago) — worktree /w/b — DEAD`);
    // Another zone gives another hour of the same moment.
    expect(statusLines(lock, 1_800_000_000_000 + 90_000, "UTC")[1]).toContain(`taken ${utc} (1m30s ago)`);
  });

  test("a holder is written with the hour at which it took the lock: the `since` in its folder is the moment of the take, not the arrival of the record it was given; the taker frees it by its pid and its start time", { timeout: 30_000 }, async () => {
    const lock = join(DIR, "take-hour-lock");
    const arrived = new Date(Date.now() - 3_600_000).toISOString();
    const me = { pid: process.pid, started: startTimeOf(process.pid)!, label: "the taker", worktree: DIR, since: arrived };
    const before = Date.now();
    expect(await acquireLock(lock, me, { limitMs: 60_000 })).toBe(true);
    const holder = readHolder(lock);
    expect(holder.kind).toBe("read");
    const taken = holder.kind === "read" ? Date.parse(holder.record.since) : 0;
    expect(taken).toBeGreaterThanOrEqual(before);
    expect(taken).toBeLessThanOrEqual(Date.now());
    expect(holder.kind === "read" && holder.record.since).not.toBe(arrived);
    expect(releaseHolder(lock, me)).toBe(true);
    expect(readHolder(lock)).toEqual({ kind: "none" });
  });

  test("a taker removes only the dead holder it saw: a holder that is another one now stays, and the answer is `alive`", async () => {
    writeHolder(999994, "Thu Jan  1 00:00:00 1970", "the dead one");
    const seen = readHolder(LOCK);
    if (seen.kind !== "read") throw new Error("the holder was not read");
    writeHolder(process.pid, startTimeOf(process.pid)!, "a live one, there now");
    expect(await takeOver(LOCK, seen)).toBe("alive");
    expect(statusLines(LOCK).join("\n")).toContain('holder: "a live one, there now" — pid ' + process.pid);
    expect(existsSync(join(LOCK, "holder.takeover"))).toBe(false);
  });

  test("the guard is one taker's alone: a guard held by a live process stops another taker, and nothing is removed", async () => {
    writeHolder(999994, "Thu Jan  1 00:00:00 1970", "the dead one");
    const seen = readHolder(LOCK);
    if (seen.kind !== "read") throw new Error("the holder was not read");
    const guard = join(LOCK, "holder.takeover");
    mkdirSync(guard, { recursive: true });
    for (const [name, text] of [["pid", String(process.pid)], ["started", startTimeOf(process.pid)!]] as const) writeFileSync(join(guard, name), text);
    expect(await takeOver(LOCK, seen)).toBe("guard");
    const said = statusLines(LOCK).join("\n");
    expect(said).toContain('"the dead one" — pid 999994');
    expect(said).toContain("DEAD");
    expect(existsSync(guard)).toBe(true);
  });

  test("a record is read only whole: a folder with every file of a holder but its pid is a folder being written", () => {
    const dir = join(LOCK, "holder");
    mkdirSync(dir, { recursive: true });
    const since = "2026-12-18T00:00:00.000Z";
    for (const [name, text] of [["started", "Thu Jan  1 00:00:00 1970"], ["label", "x"], ["worktree", "/w"], ["since", since], ["limitMs", "1000"]] as const)
      writeFileSync(join(dir, name), text);
    expect(readRecord(dir).kind).toBe("written");
    expect(readHolder(LOCK).kind).toBe("written");
    writeFileSync(join(dir, "pid"), "123");
    expect(readHolder(LOCK)).toEqual({ kind: "read", record: { pid: 123, started: "Thu Jan  1 00:00:00 1970", label: "x", worktree: "/w", since, limitMs: 1000 } });
  });

  test("a record is written whole before it can be read: the pid is the last file written", () => {
    const written: string[] = [];
    writeRecord(join(DIR, "a-record-to-write"), { pid: 7, started: "s", label: "l", worktree: "w", since: "now" }, 1000, (path) => {
      written.push(path.split("/").at(-1)!);
    });
    expect(written[0]).toBe("writer");
    expect(written.slice(1, -1)).toEqual(["started", "label", "worktree", "since", "limitMs"]);
    expect(written.at(-1)).toBe("pid");
  });

  test("a takeover takes the lock only when what the dead holder ran is KNOWN to be ended: a process whose start time cannot be read keeps the lock, is written in the folder of the holder, and is ended by its pid at the look that can read it", { timeout: 60_000 }, async () => {
    writeHolder(999996, "Thu Jan  1 00:00:00 1970", "the dead holder");
    // The run of the dead holder: a leader that keeps a worker in a group of its own.
    const subject = Bun.spawn([process.execPath, WITH_WORKER], { stdin: "ignore", stdout: "ignore", stderr: "ignore" });
    // What the wait is for: the row ends it when the wait must end.
    const keeper = liveProcess();
    try {
      const started = startTimeOf(subject.pid)!;
      let worker: ProcRow | undefined;
      for (let i = 0; i < 100 && worker === undefined; i++) {
        worker = treeOf(subject.pid, readProcessTable() ?? []).find((row) => row.command.includes("the-worker"));
        if (worker === undefined) await Bun.sleep(100);
      }
      if (worker === undefined) throw new Error("the worker was never seen in the tree of the subject");
      const workerPid = worker.pid;
      writeFileSync(join(LOCK, "holder", "run"), `${subject.pid}\n${started}`);
      // The question about the WORKER's pid alone gets no answer; everything else is asked for real.
      let silent: number | undefined = workerPid;
      const said: string[] = [];
      const taken = acquireLock(LOCK, { pid: process.pid, started: startTimeOf(process.pid)!, label: "the waiter", worktree: DIR, since: new Date().toISOString() }, {
        limitMs: 60_000,
        pollMs: 100,
        say: (line) => said.push(line),
        watch: { pid: keeper.pid!, started: startTimeOf(keeper.pid!)!, label: "", worktree: "", since: "" },
        askPs: (args) => (args.at(-1) === String(silent) ? undefined : psOf(args)),
      }).then((held) => (held ? "held" : "gone"));
      // The first looks: the leader is ended (its pid and start time are known); the worker gets no signal, so the lock stays.
      expect(await Promise.race([taken, Bun.sleep(1500).then(() => "still waiting")])).toBe("still waiting");
      expect(isAlive(subject.pid!)).toBe(false);
      expect(isAlive(workerPid)).toBe(true);
      const held = readHolder(LOCK);
      if (held.kind !== "read") throw new Error("the holder was not read");
      expect(held.record.pid).toBe(999996); // the folder of the dead holder stays
      expect(held.record.unverified).toEqual([{ pid: workerPid, started: worker.started }]);
      expect(said.some((line) => line.includes("not known to be ended") && line.includes("the lock is NOT taken over"))).toBe(true);
      expect(await status()).toContain("1 of what it ran not known to be ended");
      // While one of them is not known to be ended, the holder is not gone for `release` either.
      const refused = await run(["release"]);
      expect(refused.exit).toBe(1);
      expect(refused.stderr).toContain("held by a LIVE process");
      // The look that can read the start time of the worker ends it by its pid: then, and only then, the lock is taken over.
      silent = undefined;
      expect(await taken).toBe("held");
      expect(isAlive(workerPid) && startTimeOf(workerPid) === worker.started).toBe(false);
      const now = readHolder(LOCK);
      expect(now.kind === "read" && now.record.pid).toBe(process.pid); // the waiter holds the lock now
      expect(existsSync(join(LOCK, "holder", "unverified"))).toBe(false);
      expect(said.some((line) => line.includes("the lock was held by a dead process and is taken over"))).toBe(true);
      expect(releaseHolder(LOCK, { pid: process.pid, started: startTimeOf(process.pid)! })).toBe(true);
    } finally {
      killTree(subject.pid!);
      keeper.kill();
      await keeper.exited;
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

  test("every row the spec cites as evidence is in the tree: each name quoted in the column of the evidence begins a row or a suite of the file it names", () => {
    const spec = readFileSync(join(REPO, "docs/specs/SPEC-533-machine-owner-p1.md"), "utf8");
    const files = ["test/unit/run-bounded.test.ts", "test/unit/heavy-run.test.ts", "test/unit/adw-flow.test.ts"];
    const titles = new Map(files.map((file) => [file, readFileSync(join(REPO, file), "utf8").split("\n").filter((line) => /^\s*(test|describe)\(/.test(line))]));
    const criteria = spec.split("\n").filter((line) => /^\| C-\d+ \|/.test(line));
    expect(criteria.length).toBe(18); // the spec has eighteen criteria: the row reads every one of them
    let cited = 0;
    const missing: string[] = [];
    for (const line of criteria) {
      const [id, , evidence] = line.split(" | ");
      const file = files.find((name) => evidence!.includes(name.split("/").at(-1)!));
      if (!file) continue; // the evidence names code, a record or a rule file: no row to find
      for (const quoted of evidence!.matchAll(/"([^"]+)"/g)) {
        // A citation that ends with " …" is the START of a title.
        const name = quoted[1]!.replace(/ …$/, "").trim();
        cited++;
        if (!titles.get(file)!.some((title) => title.includes(name))) missing.push(`${id}: "${name}"`);
      }
    }
    expect(cited).toBeGreaterThanOrEqual(40); // the row saw the citations, not an empty column
    expect(missing).toEqual([]);
  });

  test("the worktree of a working folder: what git says inside a repository, the folder itself outside", () => {
    expect(worktreeOf(REPO)).toBe(realpathSync(REPO));
    expect(worktreeOf(DIR)).toBe(DIR);
  });

  test("a test never takes the lock of the machine: the script is started in ONE door, and the door gives the private folder twice, or a private HOME when a row opens it with no folder", () => {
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
    expect(starts[0]!.l).toContain('Bun.spawn([process.execPath, SCRIPT, ...args, ...(noFolder ? [] : ["--lock-dir", LOCK])]');
    // The door sets the environment name too; opened with no folder (the rows of #627), it gives the private HOME of this file BEFORE what a row adds.
    // (The slice begins one line above the start: the line that refuses a HOME of a row.)
    const door = lines.slice(starts[0]!.i - 1, starts[0]!.i + 8).join("\n");
    expect(door).toContain("[LOCK_DIR_ENV]: noFolder ? undefined : LOCK");
    expect(door.indexOf("...(noFolder ? { HOME: PRIVATE_HOME } : {}), ...env")).toBeGreaterThan(-1);
    // And it refuses a row that would give a HOME of its own then.
    expect(door).toContain("if (noFolder && env.HOME !== undefined) throw");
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
