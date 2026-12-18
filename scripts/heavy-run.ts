#!/usr/bin/env bun
/**
 * @file heavy-run.ts
 * @description ONE lock and ONE queue for the heavy runs of a machine (RFC-060, S2). Who
 *              runs is decided by the lock ALONE: the load of the machine is no longer a
 *              signal. A heavy run is a whole unit suite, a sweep, a mutation walk, a list
 *              of more than twenty files, the final checks of the ADW engine. One test file,
 *              the typechecks, a grader and a coach are not heavy: they run when they want.
 *
 * Usage:
 *   bun scripts/heavy-run.ts take   [--label "<text>"] [--timeout 6h] [--worktree <folder>] -- <command> [args...]
 *   bun scripts/heavy-run.ts status
 *   bun scripts/heavy-run.ts release
 *   bun scripts/heavy-run.ts acquire --as <pid> --label "<text>" [--worktree <folder>]
 *   bun scripts/heavy-run.ts release --as <pid>
 *
 * The lock is given back on every exit of `take`, even a failure of the runner inside it; and a
 * holder that died is taken over by the next, so nothing is held for ever.
 *
 *   take     waits its turn, runs the command under the lock through scripts/run-bounded.ts
 *            (a limit of 6h by default: at the limit the run is ENDED and the lock is given
 *            back), then frees the lock. Exits with the exit of the command: 124 when the
 *            limit ended it, 143 or 130 when a signal ended it.
 *   status   says who holds the lock, since when, under which label and worktree, and who
 *            waits, in order.
 *   release  frees the lock of a holder that DIED. A holder that lives is left alone and
 *            named (exit 1): stop it by its pid, and it frees the lock as it ends.
 *   acquire  the same lock for ANOTHER process: the one named by --as holds it. The ADW
 *            engine uses it for its final checks (RFC-060: that closes #513). Waits its
 *            turn; exits 0 when <pid> holds the lock, 3 when <pid> is gone before.
 *   release --as <pid>   frees the lock when <pid> is the one named in it.
 *
 * The lock is ONE BY MACHINE, in a fixed folder of the home: `~/.heavy-run`. Another folder
 * is named by `--lock-dir <folder>` or by the environment name TMAX_HEAVY_LOCK_DIR, for the
 * tests: a test NEVER takes the lock of the machine, so a test gives a folder of its own.
 *
 * How it is made:
 * - The holder is a directory made alone (mkdir answers "exists" to everybody else). It
 *   holds the pid, the start time, the label, the worktree and the moment of the holder.
 * - A holder is DEAD when its pid is gone, OR when the same pid has another start time.
 *   A dead holder is taken over under a guard that one taker makes alone, with a warning.
 *   A folder whose writer never wrote its pid counts as dead after five seconds.
 * - The waiters register under the queue, in order of arrival. Only the first of the queue
 *   takes the lock when it is free; a newcomer registers behind those that wait.
 * - A waiter that is stopped leaves the queue. A look that cannot say (`ps` does not
 *   answer) keeps the lock where it is, and keeps the wait of `acquire --as`: what is not
 *   known is neither taken over nor given up.
 *
 * One rule (rules/machine.md): one heavy run at a time; a heavy run goes through
 * `heavy-run.ts take`; a test command goes through `scripts/run-bounded.ts`.
 */

import { mkdirSync, readdirSync, readFileSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { codeOfSignal, formatDuration, isAlive, parseDuration, parseStartTime, psOf, receiptOf, runBounded, startTimeOf } from "./run-bounded.ts";

/** The name in the environment that gives the folder of the lock (for the tests). */
export const LOCK_DIR_ENV = "TMAX_HEAVY_LOCK_DIR";

/** The folder of the lock in the home: one lock by machine. */
export const machineLockDir = (): string => join(homedir(), ".heavy-run");

/** The folder of the lock: the flag, else the environment, else the folder of the home. */
export const lockDirOf = (flag: string | undefined, env: Record<string, string | undefined> = process.env): string =>
  flag || env[LOCK_DIR_ENV] || machineLockDir();

/** The names inside the folder of the lock. */
export const HOLDER = "holder";
export const TAKEOVER_GUARD = "holder.takeover";
export const QUEUE = "queue";

/** How often a waiter looks at the lock. */
export const POLL_MS = 1000;

/** How long a run may hold the lock when no limit is given. */
export const DEFAULT_HOLD_MS = 6 * 3_600_000;

/** How long a folder of a record may stay without its pid before its writer is taken for dead. */
export const WRITTEN_GRACE_MS = 5_000;

/** The exit of `acquire` when the process it was for is gone. */
export const EXIT_AS_GONE = 3;

/** A holder or a waiter, as it is written in its folder. */
export interface LockRecord {
  pid: number;
  started: string;
  label: string;
  worktree: string;
  /** When it took the lock, or began to wait (ISO). */
  since: string;
}

/** A holder: a record and the limit of its run. */
export interface Holder extends LockRecord {
  limitMs: number;
}

/** What the folder of the holder holds. */
export type HolderFound = { kind: "none" } | { kind: "written"; ageMs: number } | { kind: "read"; record: Holder };

/** What the folder of a record holds: nothing, a folder whose pid is not written yet (and its age), or a record. */
export type Found = { kind: "none" } | { kind: "written"; ageMs: number } | { kind: "read"; record: LockRecord };

/** One entry of the queue. */
export interface Waiter {
  /** Its name under the queue: a number by order of arrival, then the pid. */
  name: string;
  dir: string;
  found: Found;
}

const isErrno = (error: unknown, code: string): boolean => (error as NodeJS.ErrnoException | undefined)?.code === code;

/** Whether a folder is there. */
const existsDir = (dir: string): boolean => {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
};

/** The age of a folder, in milliseconds; a great age when it cannot be read (it is not trusted then). */
const ageOf = (dir: string): number => {
  try {
    return Math.max(0, Date.now() - statSync(dir).mtimeMs);
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
};

/** The text of a file, or `undefined` when it is not there. */
const textOf = (path: string): string | undefined => {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    if (isErrno(error, "ENOENT")) return undefined;
    throw error;
  }
};

/** Reads what a folder holds. A pid that is not a whole number counts as not written yet. */
export const readRecord = (dir: string): Found => {
  if (!existsDir(dir)) return { kind: "none" };
  const pidText = textOf(join(dir, "pid"));
  const pid = pidText === undefined ? Number.NaN : Number(pidText);
  if (!Number.isInteger(pid)) return { kind: "written", ageMs: ageOf(dir) };
  return {
    kind: "read",
    record: {
      pid,
      started: (textOf(join(dir, "started")) ?? "").trim(),
      label: textOf(join(dir, "label")) ?? "",
      worktree: textOf(join(dir, "worktree")) ?? "",
      since: textOf(join(dir, "since")) ?? "",
    },
  };
};

/** The holder of the lock. */
export const readHolder = (lockDir: string): HolderFound => {
  const found = readRecord(join(lockDir, HOLDER));
  if (found.kind !== "read") return found;
  const limit = Number(textOf(join(lockDir, HOLDER, "limitMs")));
  return { kind: "read", record: { ...found.record, limitMs: Number.isFinite(limit) && limit > 0 ? limit : DEFAULT_HOLD_MS } };
};

/**
 * Is the process of a record alive, and the one that was seen? `unknown` when `ps` does
 * not answer: the lock is never taken over on an unknown.
 */
export const livenessOf = (record: LockRecord, ask: (args: string[]) => string | undefined = psOf): "live" | "dead" | "unknown" => {
  if (!isAlive(record.pid)) return "dead";
  // A record with no start time cannot be told from another process that has its pid now: it holds while its pid lives.
  if (record.started === "") return "unknown";
  const text = ask(["-o", "pid=,lstart=", "-p", String(record.pid)]);
  const started = text === undefined ? undefined : parseStartTime(text);
  return started === undefined ? "unknown" : started === record.started ? "live" : "dead";
};

/** May what a folder holds be taken for gone: nothing there, a writer that never wrote, or a dead process. */
export const isGone = (found: Found, ask?: (args: string[]) => string | undefined): boolean =>
  found.kind === "none" || (found.kind === "written" ? found.ageMs > WRITTEN_GRACE_MS : livenessOf(found.record, ask) === "dead");

/** The queue, in order of arrival. */
export const readQueue = (lockDir: string): Waiter[] => {
  const queueDir = join(lockDir, QUEUE);
  if (!existsDir(queueDir)) return [];
  return readdirSync(queueDir)
    .sort()
    .map((name) => ({ name, dir: join(queueDir, name), found: readRecord(join(queueDir, name)) }));
};

/**
 * Removes a folder of a record: its files by their names, then the folder. `false` when
 * something else is in it: nothing more is removed and the caller is told.
 */
export const removeRecordDir = (dir: string): boolean => {
  for (const name of ["pid", "started", "label", "worktree", "since", "limitMs"]) {
    try {
      unlinkSync(join(dir, name));
    } catch (error) {
      if (!isErrno(error, "ENOENT")) throw error;
    }
  }
  try {
    rmdirSync(dir);
  } catch (error) {
    if (isErrno(error, "ENOENT")) return true;
    if (isErrno(error, "ENOTEMPTY") || isErrno(error, "ENOTDIR")) return false;
    throw error;
  }
  return true;
};

/**
 * Writes the record of a holder or a waiter in its files. `pid` is written LAST: a folder
 * counts as a record only once its pid is there, so no reader sees a record before its start
 * time is (a holder read without one was taken for dead, and taken over while it lived).
 */
export const writeRecord = (dir: string, record: LockRecord, limitMs?: number, write: (path: string, data: string) => unknown = writeFileSync): void => {
  write(join(dir, "started"), record.started);
  write(join(dir, "label"), record.label);
  write(join(dir, "worktree"), record.worktree);
  write(join(dir, "since"), record.since);
  if (limitMs !== undefined) write(join(dir, "limitMs"), String(limitMs));
  write(join(dir, "pid"), String(record.pid));
};

/** Makes a directory alone and writes a record in it. `false` when the directory is there already. */
const makeRecordDir = (dir: string, record: LockRecord, limitMs?: number): boolean => {
  try {
    mkdirSync(dir);
  } catch (error) {
    if (isErrno(error, "EEXIST")) return false;
    throw error;
  }
  writeRecord(dir, record, limitMs);
  return true;
};

/** The number an entry of the queue is named by; 0 for a name of another shape. */
const numberOf = (name: string): number => Number(/^(\d+)-/.exec(name)?.[1] ?? 0);

/** Registers a waiter at the end of the queue, after the last number that is there. Answers the name of its entry. */
const registerWaiter = (lockDir: string, me: LockRecord): string => {
  const queueDir = join(lockDir, QUEUE);
  mkdirSync(queueDir, { recursive: true });
  const last = Math.max(0, ...readQueue(lockDir).map((waiter) => numberOf(waiter.name)));
  for (let n = last + 1; ; n++) {
    const name = `${String(n).padStart(8, "0")}-${me.pid}`;
    if (makeRecordDir(join(queueDir, name), me)) return name;
  }
};

/** Removes every waiter that is gone (its process dead, or its writer never wrote). Answers how many could not be removed. */
const removeDeadWaiters = (lockDir: string): number => {
  let left = 0;
  for (const waiter of readQueue(lockDir)) if (isGone(waiter.found) && !removeRecordDir(waiter.dir)) left++;
  return left;
};

/**
 * Takes over the lock of a holder that is gone, under a guard that one taker makes alone.
 * `taken`: the dead holder is removed. `guard`: another taker holds the guard (one left
 * by a dead taker is removed here; the next look takes it). `alive`: the holder is not
 * gone after all.
 */
export const takeOver = (lockDir: string, dead: HolderFound): "taken" | "guard" | "alive" => {
  const guardDir = join(lockDir, TAKEOVER_GUARD);
  const me: LockRecord = { pid: process.pid, started: startTimeOf(process.pid) ?? "", label: "takeover", worktree: "", since: new Date().toISOString() };
  if (!makeRecordDir(guardDir, me)) {
    if (isGone(readRecord(guardDir))) removeRecordDir(guardDir);
    return "guard";
  }
  const again = readHolder(lockDir);
  const sameGone =
    again.kind === "written"
      ? dead.kind === "written" && isGone(again)
      : dead.kind === "read" && again.kind === "read" && again.record.pid === dead.record.pid && again.record.started === dead.record.started && isGone(again);
  if (sameGone) removeRecordDir(join(lockDir, HOLDER));
  removeRecordDir(guardDir);
  return sameGone ? "taken" : "alive";
};

/** Does anything in the queue still wait: a live waiter, or one being written. */
const anybodyWaiting = (lockDir: string): boolean => readQueue(lockDir).some((waiter) => !isGone(waiter.found));

/** Is this waiter the first of the queue that still waits. */
const firstOfQueue = (lockDir: string, myName: string): boolean => readQueue(lockDir).every((waiter) => waiter.name >= myName || isGone(waiter.found));

/** The worktree of a working folder: what git says, else the folder itself. */
export const worktreeOf = (cwd: string): string => {
  // On a machine at its limit the system can refuse the process (`EAGAIN`, seen 2026-12-18): then the folder itself is said.
  try {
    const out = Bun.spawnSync(["git", "rev-parse", "--show-toplevel"], { cwd, stdout: "pipe", stderr: "ignore" });
    const top = out.exitCode === 0 ? new TextDecoder().decode(out.stdout).trim() : "";
    return top || cwd;
  } catch {
    return cwd;
  }
};

/** A moment for a person: the time of day of an ISO text, or the text as it is. */
const clockOf = (iso: string): string => (/\dT/.test(iso) ? iso.slice(11, 19) : iso);

/** How long ago an ISO moment was. */
const agoOf = (iso: string, now: number): string => (Number.isFinite(Date.parse(iso)) ? formatDuration(Math.max(0, now - Date.parse(iso))) : "an unknown time");

/** One line for a holder or a waiter. */
const lineOf = (record: LockRecord, what: string, now: number): string => {
  const extra = "limitMs" in record ? `, limit ${formatDuration((record as Holder).limitMs)}` : "";
  return `"${record.label}" — pid ${record.pid}, ${what} ${clockOf(record.since)} (${agoOf(record.since, now)} ago)${extra} — worktree ${record.worktree}`;
};

/** The mark of a record whose process is dead. */
const deadMark = (record: LockRecord): string => (livenessOf(record) === "dead" ? " — DEAD" : "");

/** What `status` says: the folder, the holder, the queue in order. */
export const statusLines = (lockDir: string, now: number = Date.now()): string[] => {
  const holder = readHolder(lockDir);
  const who =
    holder.kind === "none"
      ? "heavy-run: holder: none (the lock is free)"
      : holder.kind === "written"
        ? `heavy-run: holder: being taken (${Math.round(holder.ageMs / 1000)} s)`
        : `heavy-run: holder: ${lineOf(holder.record, "taken", now)}${deadMark(holder.record)}`;
  const queue = readQueue(lockDir);
  if (queue.length === 0) return [`heavy-run: lock: ${lockDir}`, who, "heavy-run: queue: none"];
  const lines = queue.map((waiter, i) =>
    waiter.found.kind === "read"
      ? `heavy-run:   ${i + 1}. ${lineOf(waiter.found.record, "waiting since", now)}${deadMark(waiter.found.record)}`
      : `heavy-run:   ${i + 1}. being written (${waiter.name})`,
  );
  return [`heavy-run: lock: ${lockDir}`, who, `heavy-run: queue: ${queue.length} waiting`, ...lines];
};

/** The options of `acquireLock`. */
export interface AcquireOptions {
  /** The limit the holder declares for its run (said by `status`). */
  limitMs: number;
  /** How often to look. */
  pollMs?: number;
  /** Says a line to the person: a warning, a place in the queue. */
  say?: (line: string) => void;
  /** The process the lock is for, when the wait must end with it: its pid and start time. */
  watch?: LockRecord;
  /** FOR THE ROWS: how `ps` is asked about that process (the real one when not given). */
  askPs?: (args: string[]) => string | undefined;
}

/**
 * Takes the lock for `record`, or waits its turn in the queue. A signal to this process
 * during the wait takes it out of the queue and ends it. Answers `false` when the process
 * the lock is for is gone: nothing is held then.
 */
export const acquireLock = async (lockDir: string, record: LockRecord, options: AcquireOptions): Promise<boolean> => {
  const say = options.say ?? ((line: string) => process.stderr.write(`${line}\n`));
  const pollMs = options.pollMs ?? POLL_MS;
  // The folder of the lock is made here: on a machine where nothing heavy ran, it is not there yet.
  mkdirSync(lockDir, { recursive: true });
  const holderDir = join(lockDir, HOLDER);
  const me: LockRecord = { pid: process.pid, started: startTimeOf(process.pid) ?? "", label: record.label, worktree: record.worktree, since: record.since };
  let myName: string | undefined;
  let lastSaid = "";
  const leaveQueue = (): void => {
    if (myName !== undefined) removeRecordDir(join(lockDir, QUEUE, myName));
    myName = undefined;
  };
  const onSignal = (signal: NodeJS.Signals): never => {
    const waited = myName !== undefined;
    leaveQueue();
    say(`heavy-run: ${signal} ended this run${waited ? "; it left the queue" : ""}.`);
    process.exit(codeOfSignal(signal));
  };
  const onTerm = (): never => onSignal("SIGTERM");
  const onInt = (): never => onSignal("SIGINT");
  process.on("SIGTERM", onTerm);
  process.on("SIGINT", onInt);
  try {
    for (;;) {
      // Only a process KNOWN to be dead ends the wait: a look that cannot say keeps it, as it keeps the lock.
      if (options.watch && livenessOf(options.watch, options.askPs) === "dead") {
        leaveQueue();
        say(`heavy-run: the process the lock was for (pid ${options.watch.pid}) is gone: nothing is held.`);
        return false;
      }
      removeDeadWaiters(lockDir);
      const holder = readHolder(lockDir);
      if (holder.kind === "none") {
        // Free. A newcomer goes behind those that wait; the first of the queue takes it.
        if (myName === undefined && anybodyWaiting(lockDir)) myName = registerWaiter(lockDir, me);
        if (myName === undefined || firstOfQueue(lockDir, myName)) {
          if (makeRecordDir(holderDir, record, options.limitMs)) {
            if (myName !== undefined) removeRecordDir(join(lockDir, QUEUE, myName));
            return true;
          }
        }
      } else if (isGone(holder)) {
        const over = takeOver(lockDir, holder);
        if (over === "taken") {
          say(
            holder.kind === "read"
              ? `heavy-run: WARNING: the lock was held by a dead process and is taken over: ${lineOf(holder.record, "taken", Date.now())}`
              : "heavy-run: WARNING: the lock was held by a folder whose writer never wrote: taken over.",
          );
          lastSaid = "";
          continue;
        }
      }
      if (myName === undefined) myName = registerWaiter(lockDir, me);
      const now = readHolder(lockDir);
      const live = readQueue(lockDir).filter((waiter) => !isGone(waiter.found));
      const place = live.filter((waiter) => waiter.name < myName!).length + 1;
      const held = now.kind === "read" ? `behind ${lineOf(now.record, "taken", Date.now())}` : now.kind === "written" ? "behind a lock being taken" : "for the lock";
      const line = `heavy-run: waiting ${held}: place ${place} of ${live.length} in the queue.`;
      if (line !== lastSaid) {
        say(line);
        lastSaid = line;
      }
      await Bun.sleep(pollMs);
    }
  } finally {
    process.off("SIGTERM", onTerm);
    process.off("SIGINT", onInt);
  }
};

/** Frees the lock when `record` is its holder. `false` when another holds it now: nothing is removed then. */
export const releaseHolder = (lockDir: string, record: Pick<LockRecord, "pid" | "started">): boolean => {
  const holder = readHolder(lockDir);
  if (holder.kind !== "read" || holder.record.pid !== record.pid || holder.record.started !== record.started) return false;
  return removeRecordDir(join(lockDir, HOLDER));
};

/** What the command line asks. */
export interface Command {
  verb: "take" | "status" | "release" | "acquire";
  /** Another folder for the lock; the tests give one of their own. */
  lockDir?: string;
  label?: string;
  timeoutMs?: number;
  worktree?: string;
  /** The pid of the process the lock is for (`acquire`, `release`). */
  as?: number;
  /** The command of `take`. */
  command: string[];
}

/** Reads the command line. `reason` says what does not stand. */
export const readCommand = (argv: string[]): { reason: string } | Command => {
  const fail = (reason: string): { reason: string } => ({ reason });
  const usage = "the first word says what to do: take, status, release or acquire (the options come after it)";
  if (argv.length === 0) return fail(`${usage}: none was given`);
  const verb = argv[0]!;
  if (verb !== "take" && verb !== "status" && verb !== "release" && verb !== "acquire") return fail(`${usage}, not ${verb}`);
  const out: Command = { verb: verb as Command["verb"], command: [] };
  const rest = argv.slice(1);
  while (rest.length > 0) {
    const option = rest[0]!;
    const value = rest[1];
    if (option === "--") {
      out.command = rest.slice(1);
      break;
    }
    if (option === "--lock-dir") {
      if (!value) return fail("--lock-dir gives a folder");
      out.lockDir = value;
    } else if (option === "--label") {
      out.label = value ?? "";
    } else if (option === "--timeout") {
      const ms = parseDuration(value ?? "");
      if (ms === undefined || ms === 0) return fail(`--timeout is a duration (30s, 40m, 6h), not ${value ?? "nothing"}`);
      out.timeoutMs = ms;
    } else if (option === "--worktree") {
      out.worktree = value ?? "";
    } else if (option === "--as") {
      if (!/^\d+$/.test(value ?? "") || Number(value) === 0) return fail("--as gives the pid of a process");
      out.as = Number(value);
    } else return fail(`not an option of heavy-run: ${option} (the command of take goes after --)`);
    rest.splice(0, 2);
  }
  if (verb === "take" && out.command.length === 0) return fail("take needs a command after --");
  if (verb !== "take" && out.command.length > 0) return fail(`${verb} takes no command`);
  if (out.as !== undefined && verb !== "acquire" && verb !== "release") return fail("--as is for acquire and release");
  if (out.timeoutMs !== undefined && verb !== "take" && verb !== "acquire") return fail("--timeout is for take and acquire");
  if (out.label !== undefined && verb === "status") return fail("status takes no label");
  if (verb === "acquire" && out.as === undefined) return fail("acquire names the process the lock is for: --as <pid>");
  return out;
};

/** The text of the usage. */
export const USAGE = `Usage:
  bun scripts/heavy-run.ts take [--label "<text>"] [--timeout 6h] [--worktree <folder>] -- <command> [args...]
  bun scripts/heavy-run.ts status
  bun scripts/heavy-run.ts release
  bun scripts/heavy-run.ts acquire --as <pid> --label "<text>" [--worktree <folder>]
  bun scripts/heavy-run.ts release --as <pid>

  --lock-dir <folder>   another folder for the lock. The tests give one of their own: a
                        test never takes the lock of the machine. TMAX_HEAVY_LOCK_DIR names one too.

One heavy run at a time. Who runs is decided by the lock alone, in order of arrival.
A test command goes through bun scripts/run-bounded.ts. Rule: rules/machine.md.`;

/** Says lines on stderr and exits. */
function stopWith(code: number, ...lines: string[]): never {
  for (const line of lines) process.stderr.write(`${line}\n`);
  process.exit(code);
}

/** This process, or the one named by `--as`, as a record. Stops when its start time cannot be read. */
const recordOf = (pid: number, label: string, worktree: string): LockRecord => {
  const started = startTimeOf(pid);
  if (started === undefined) {
    stopWith(
      pid === process.pid ? 2 : EXIT_AS_GONE,
      pid === process.pid
        ? "heavy-run: the start time of this process cannot be read: the lock is not taken."
        : `heavy-run: process ${pid}, the one the lock was asked for, is gone or its start time cannot be read: the lock is not taken.`,
    );
  }
  return { pid, started, label, worktree, since: new Date().toISOString() };
};

/** The command line of the script. */
const main = async (): Promise<never> => {
  const say = (line: string): void => {
    process.stderr.write(`${line}\n`);
  };
  const parsed = readCommand(process.argv.slice(2));
  if ("reason" in parsed) stopWith(2, `heavy-run: ${parsed.reason}`, USAGE);
  const lockDir = lockDirOf(parsed.lockDir);

  if (parsed.verb === "status") {
    for (const line of statusLines(lockDir)) process.stdout.write(`${line}\n`);
    process.exit(0);
  }

  if (parsed.verb === "release") {
    if (parsed.as !== undefined) {
      const holder = readHolder(lockDir);
      const mine = holder.kind === "read" && holder.record.pid === parsed.as;
      say(mine && removeRecordDir(join(lockDir, HOLDER)) ? "heavy-run: the lock is freed." : "heavy-run: that pid is not the one in the lock: nothing was removed.");
      process.exit(mine ? 0 : 1);
    }
    const holder = readHolder(lockDir);
    if (holder.kind === "none") stopWith(0, "heavy-run: the lock is free; nothing was done.");
    if (!isGone(holder)) {
      stopWith(
        1,
        `heavy-run: the lock is held by a LIVE process; nothing was done: ${holder.kind === "read" ? lineOf(holder.record, "taken", Date.now()) : "it is being taken"}`,
        "heavy-run: to free it, stop that process by its pid: it frees the lock as it ends. Nothing of another process is stopped here.",
      );
    }
    const over = takeOver(lockDir, holder);
    const left = removeDeadWaiters(lockDir);
    say(over === "taken" ? "heavy-run: freed: its holder was gone." : "heavy-run: another process is taking the lock over now; look again in a moment.");
    if (left > 0) say(`heavy-run: ${left} dead ${left === 1 ? "waiter was" : "waiters were"} left in the queue: a folder of ${left === 1 ? "it" : "one of them"} could not be removed.`);
    process.exit(over === "taken" ? 0 : 1);
  }

  const worktree = parsed.worktree ?? worktreeOf(process.cwd());
  if (parsed.verb === "acquire") {
    const record = recordOf(parsed.as!, parsed.label ?? "", worktree);
    // The wait ends with the process the lock is for: an engine that died waits for nothing.
    const held = await acquireLock(lockDir, record, { limitMs: parsed.timeoutMs ?? DEFAULT_HOLD_MS, say, watch: record });
    process.exit(held ? 0 : EXIT_AS_GONE);
  }

  // take
  const label = parsed.label ?? parsed.command.join(" ");
  const record = recordOf(process.pid, label, worktree);
  const limitMs = parsed.timeoutMs ?? DEFAULT_HOLD_MS;
  if (!(await acquireLock(lockDir, record, { limitMs, say }))) process.exit(EXIT_AS_GONE);
  // The lock is given back on EVERY exit of this process from here, even one nobody planned (a
  // failure of the runner inside it): an exit hook, beside the release after the run.
  process.on("exit", () => {
    releaseHolder(lockDir, record);
  });
  say(`heavy-run: the lock is taken for "${label}" (pid ${record.pid}, limit ${formatDuration(limitMs)}).`);
  const { exit, end } = await runBounded({ command: parsed.command, limitMs, kind: "suite", name: "heavy-run" });
  process.stderr.write(receiptOf(end, limitMs, "suite", "heavy-run"));
  if (!releaseHolder(lockDir, record)) say("heavy-run: WARNING: the lock is held by another process now; nothing was freed.");
  process.exit(exit);
};

if (import.meta.main) main();
