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
 *   release --as <pid>   frees the lock when <pid> is the one named in it AND is that process
 *            still (the same pid with another start time is another process).
 *
 * The lock is ONE BY MACHINE, in a fixed folder of the home: `~/.heavy-run`. Another folder
 * is named by `--lock-dir <folder>` or by the environment name TMAX_HEAVY_LOCK_DIR, for the
 * tests: a test NEVER takes the lock of the machine, so a test gives a folder of its own.
 *
 * With NO folder named, the folder of the lock follows HOME. So under a HOME that is not the
 * home of the ACCOUNT every verb REFUSES (exit 2, and says why): another lock would be taken
 * there, and a heavy run would go beside the others (#627). A test names its own folder; a run
 * that needs a private HOME gives it to its COMMAND, after the `--` of take. The home of the
 * account is read by the reader of the tree (`src/cli/daemon-call-guard-deps.ts`, #502: the
 * table of the users, by `dscacheutil` on macOS and `getent` on Linux), never from HOME:
 * `os.homedir()` follows HOME, and so does `os.userInfo().homedir` in Bun 1.4.5.
 *
 * How it is made:
 * - The holder is a directory made alone (mkdir answers "exists" to everybody else). It
 *   holds the pid, the start time, the label, the worktree and the moment of the holder.
 * - A holder is DEAD when its pid is gone, OR when the same pid has another start time.
 *   A dead holder is taken over under a guard that one taker makes alone, with a warning.
 *   A folder whose writer never wrote its pid counts as dead after five seconds.
 * - The waiters register under the queue, in order of arrival. Only the first of the queue
 *   takes the lock when it is free; a newcomer registers behind those that wait. A take that
 *   waits says its place when the holder, the order of the queue or the number of waiters
 *   changes — never for the age in the line alone (#630).
 * - `status` says of a holder "taken <hour>": the hour in the folder of a holder is the MOMENT
 *   of the take, never that of the arrival of its take (a take that waited an hour was read as
 *   the holder of that hour: #634). A waiter is said "waiting since" the hour it arrived.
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
import { accountHomeOf as accountHomeByTheSystem, realSystemRunner } from "../src/cli/daemon-call-guard-deps.ts";
import type { SystemFolder } from "../src/cli/daemon-call-guard-deps.ts";
import { codeOfSignal, endTreeOfPid, formatDuration, isAlive, parseDuration, parseStartTime, psOf, receiptOf, runBounded, startTimeOf } from "./run-bounded.ts";

/** The name in the environment that gives the folder of the lock (for the tests). */
export const LOCK_DIR_ENV = "TMAX_HEAVY_LOCK_DIR";

/** The folder of the lock in the home: one lock by machine. */
export const machineLockDir = (): string => join(homedir(), ".heavy-run");

/**
 * The home of the ACCOUNT: the folder the table of the users gives to the uid of this process,
 * read by the ONE reader of the tree (`accountHomeOf` of `src/cli/daemon-call-guard-deps.ts`,
 * #502: `dscacheutil` on macOS, `getent` on Linux, two seconds at most). That reader does not
 * read HOME (`os.homedir()` and `os.userInfo().homedir` do, in Bun 1.4.5). `folder` is
 * `undefined` when it could not be read, and `why` says why: never a guess.
 */
export const accountHomeOf = (): SystemFolder => accountHomeByTheSystem(process.platform, process.getuid?.(), realSystemRunner);

/** Whether two paths name ONE folder on the disk: the file itself is compared (its device and its inode), so a link, another case or a trailing slash name the same folder. What cannot be read is not the same folder. */
export const sameFolder = (a: string, b: string): boolean => {
  try {
    const x = statSync(a);
    const y = statSync(b);
    return x.dev === y.dev && x.ino === y.ino;
  } catch {
    return false;
  }
};

/** The folder of the lock, or the reason why none is given (#627). */
export type LockFolder = { folder: string } | { reason: string };

/**
 * The folder of the lock: the flag, else the environment, else the folder of the home.
 *
 * With neither, the folder follows HOME, and the lock is ONE BY MACHINE: so HOME must be the
 * home of the account. Under another HOME — or when the home of the account could not be read
 * (the reader says why), so that it cannot be said — the answer is the reason, and nothing is
 * done with a lock. With no HOME the system itself names the home of the account.
 * `readAccountHome` reads the home of the account (the rows give their own).
 */
export const lockDirOf = (
  flag: string | undefined,
  env: Record<string, string | undefined> = process.env,
  readAccountHome: () => SystemFolder = accountHomeOf,
): LockFolder => {
  const named = flag || env[LOCK_DIR_ENV];
  if (named) return { folder: named };
  const home = env.HOME;
  if (home) {
    const account = readAccountHome();
    const what = `The folder of the lock follows HOME, and the lock is ONE by machine: under another HOME a heavy run would go beside the others (#627). Nothing was done. A test names a folder of its own (--lock-dir <folder>, or ${LOCK_DIR_ENV}); a run that needs a private HOME gives it to its command, after the \`--\` of take.`;
    // What is said is what the reader said: why the home of the account is not known, in its words.
    if (account.folder === undefined) return { reason: `HOME is ${home}, and the home of the account could not be read (${account.why}): so it cannot be said whether HOME is a private one. ${what}` };
    if (!sameFolder(home, account.folder)) return { reason: `HOME is ${home}, not the home of the account (${account.folder}). ${what}` };
  }
  return { folder: machineLockDir() };
};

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
  /** When it took the lock, or began to wait (ISO). In the folder of a HOLDER it is the moment of the take: the arrival of its take stays in the queue alone. */
  since: string;
}

/** The file of the holder's folder in which what is not known to be ended is kept (F-19). */
const UNVERIFIED = "unverified";

/** What a holder runs: the leader of its command, and when it started (written by `take` at the first look). */
export interface RunOf {
  pid: number;
  started: string;
}

/** A holder: a record, the limit of its run, the run it lets live, and what of it is not known to be ended. */
export interface Holder extends LockRecord {
  limitMs: number;
  run?: RunOf;
  /** Processes of what the holder ran that a takeover could not verify as ended; ended by their pid at the next look. */
  unverified?: RunOf[];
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
  const runText = textOf(join(lockDir, HOLDER, "run"));
  const [runPid, runStarted] = (runText ?? "").split("\n");
  const run = /^\d+$/.test(runPid ?? "") && runStarted ? { pid: Number(runPid), started: runStarted } : undefined;
  const unverified = readUnverified(lockDir);
  return { kind: "read", record: { ...found.record, limitMs: Number.isFinite(limit) && limit > 0 ? limit : DEFAULT_HOLD_MS, run, ...(unverified.length > 0 ? { unverified } : {}) } };
};

/**
 * What the folder of a holder keeps of what is not known to be ended (F-19). Nothing when the
 * file is not there; a file that cannot be read or understood keeps the lock where it is: the
 * caller reads that as ONE row of a pid that was never there (nothing can be known dead of it).
 */
const readUnverified = (lockDir: string): RunOf[] => {
  try {
    const text = textOf(join(lockDir, HOLDER, UNVERIFIED));
    if (text === undefined) return [];
    const rows: unknown = JSON.parse(text);
    if (!Array.isArray(rows) || !rows.every((row) => typeof row === "object" && row !== null && Number.isInteger((row as RunOf).pid) && typeof (row as RunOf).started === "string")) throw new Error("a shape that is not ours");
    return rows as RunOf[];
  } catch {
    return [{ pid: -1, started: "" }];
  }
};

/** Keeps what is not known to be ended in the folder of the holder. `false` when it could not be written. */
const writeUnverified = (lockDir: string, rows: RunOf[]): boolean => {
  try {
    writeFileSync(join(lockDir, HOLDER, UNVERIFIED), JSON.stringify(rows));
    return true;
  } catch {
    return false;
  }
};

/** Removes what was kept; nothing is there to remove when the file is not there. */
const removeUnverified = (lockDir: string): void => {
  try {
    unlinkSync(join(lockDir, HOLDER, UNVERIFIED));
  } catch (error) {
    if (!isErrno(error, "ENOENT")) throw error;
  }
};

/**
 * Is the process of a record alive, and the one that was seen? `unknown` when `ps` does
 * not answer: the lock is never taken over on an unknown.
 */
export const livenessOf = (record: Pick<LockRecord, "pid" | "started">, ask: (args: string[]) => string | undefined = psOf): "live" | "dead" | "unknown" => {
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

/**
 * May a HOLDER be taken for gone: its pid dead AND what it runs dead (a `take` whose own pid
 * was killed alone leaves its command alive: the lock holds while that command lives, and the
 * taker ends it — F-8).
 */
export const holderIsGone = (holder: HolderFound, ask?: (args: string[]) => string | undefined): boolean => {
  if (holder.kind !== "read") return isGone(holder, ask);
  if (livenessOf(holder.record, ask) !== "dead") return false;
  if (holder.record.run && livenessOf(holder.record.run, ask) !== "dead") return false;
  if ((holder.record.unverified ?? []).length > 0) return false;
  return true;
};

/** The queue, in order of arrival. */
export const readQueue = (lockDir: string): Waiter[] => {
  const queueDir = join(lockDir, QUEUE);
  if (!existsDir(queueDir)) return [];
  return readdirSync(queueDir)
    .sort()
    .map((name) => ({ name, dir: join(queueDir, name), found: readRecord(join(queueDir, name)) }));
};

/** The files a folder of a record holds. */
const FILES_OF_RECORD = ["pid", "started", "label", "worktree", "since", "limitMs", "writer", "run", UNVERIFIED] as const;

/**
 * Removes a folder of a record: its files by their names, then the folder. `false` when
 * something else is in it: nothing more is removed and the caller is told.
 */
export const removeRecordDir = (dir: string): boolean => {
  for (const name of FILES_OF_RECORD) {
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
 * Writes the record of a holder or a waiter in its files. `writer` (the pid of who is
 * writing) comes FIRST, so a folder being written can name its writer before anything can be
 * read of it; `pid` comes LAST, so a folder counts as a record only once its pid is there.
 */
export const writeRecord = (dir: string, record: LockRecord, limitMs?: number, write: (path: string, data: string) => unknown = writeFileSync): void => {
  write(join(dir, "writer"), String(record.pid));
  write(join(dir, "started"), record.started);
  write(join(dir, "label"), record.label);
  write(join(dir, "worktree"), record.worktree);
  write(join(dir, "since"), record.since);
  if (limitMs !== undefined) write(join(dir, "limitMs"), String(limitMs));
  write(join(dir, "pid"), String(record.pid));
};

/**
 * Makes a directory alone and writes a record in it, GUARDED: the folder is the one made
 * (its inode is compared before every write), the pid is made alone (`wx`: a pid already
 * there is another's), and the folder is read back at the end. `false` when the directory is
 * there already, or the folder was another's while it was being written, or it does not read
 * back as what was written: the caller then holds nothing (F-11: two holders).
 */
export const makeRecordDir = (dir: string, record: LockRecord, limitMs?: number, write?: (path: string, data: string) => unknown): boolean => {
  try {
    mkdirSync(dir);
  } catch (error) {
    if (isErrno(error, "EEXIST")) return false;
    throw error;
  }
  const ino = statSync(dir).ino;
  let ours = true;
  const guarded = (path: string, data: string): void => {
    if (!ours) return;
    try {
      if (statSync(dir).ino !== ino) {
        ours = false;
        return;
      }
    } catch {
      ours = false;
      return;
    }
    if (path.endsWith("/pid")) {
      try {
        writeFileSync(path, data, { flag: "wx" });
      } catch {
        ours = false;
      }
      return;
    }
    if (write) write(path, data);
    else writeFileSync(path, data);
  };
  writeRecord(dir, record, limitMs, guarded);
  if (!ours) return false;
  const read = readRecord(dir);
  return read.kind === "read" && read.record.pid === record.pid;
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
 * gone after all — or what it RAN is not KNOWN to be ended: then nothing is removed.
 *
 * A LIMIT that is named: a tree is found by its leader. When the table of processes cannot be
 * read at the look that ends the leader, only its group is signalled; a process of the run that
 * was in a group of its own was neither seen nor ended, and once the leader is gone nothing
 * names it. What WAS seen is kept (F-19) and ended by its pid and the start time that was read.
 */
export const takeOver = async (lockDir: string, dead: HolderFound, ask?: (args: string[]) => string | undefined, say: (line: string) => void = (line) => process.stderr.write(`${line}\n`)): Promise<"taken" | "guard" | "alive"> => {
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
  if (sameGone) {
    // What the dead holder RAN is ended with it, so no orphan holds a heavy run beside the next (F-8).
    const run = again.kind === "read" ? again.record.run : undefined;
    const kept = again.kind === "read" ? (again.record.unverified ?? []).filter((row) => row.pid !== run?.pid) : [];
    // The lock is taken only when all of it is KNOWN to be ended: what is not known dead is neither
    // dead nor live, at this door as at the first (F-13, F-19).
    const { left, ended } = await endRunOf([...kept, ...(run ? [run] : [])], ask);
    if (left.length > 0) {
      // What is said of each is what the function that ended saw: no signal went to what could not be asked about.
      const unknown = left.filter((one) => one.unknown).length;
      const parts = [
        ...(unknown > 0 ? [`${unknown} cannot be asked about`] : []),
        ...(left.length - unknown > 0 ? [`${left.length - unknown} not verified as ended after SIGKILL`] : []),
      ];
      const keptAnyway = writeUnverified(lockDir, left.map((one) => one.row));
      const pids = left.filter((one) => one.row.pid !== -1).map((one) => one.row.pid).join(", ");
      say(
        `heavy-run: WARNING: the holder is dead, but what it ran is not known to be ended${pids ? `: pid ${pids}` : ""} (${parts.join(", ")}): the lock is NOT taken over.${keptAnyway ? "" : " It could not be written in the folder of the holder: the next look will not know of it."}`,
      );
      removeRecordDir(guardDir);
      return "alive";
    }
    removeUnverified(lockDir);
    if (run && ended > 0) say(`heavy-run: WARNING: the run of the dead holder was ended: pid ${run.pid}, ${ended} ${ended === 1 ? "process" : "processes"} (SIGKILL).`);
    removeRecordDir(join(lockDir, HOLDER));
  }
  removeRecordDir(guardDir);
  return sameGone ? "taken" : "alive";
};

/** A process of what a dead holder ran that is not known to be ended, and WHY: nothing could be asked about it, or SIGKILL was sent and it is still there. */
interface NotEnded {
  row: RunOf;
  unknown: boolean;
}

/**
 * Ends what a dead holder ran, each process by its pid and the start time that was seen, and
 * answers those NOT KNOWN to be ended: one that cannot be asked about (`unknown`: no signal was
 * sent to it), one still ours after SIGKILL, one that got no signal. `ended`: how many were
 * ended by SIGKILL here.
 */
const endRunOf = async (rows: RunOf[], ask: (args: string[]) => string | undefined = psOf): Promise<{ left: NotEnded[]; ended: number }> => {
  const left: NotEnded[] = [];
  let ended = 0;
  for (const row of rows) {
    const state = row.pid === -1 ? "unknown" : livenessOf(row, ask);
    if (state === "dead") continue;
    if (state !== "live") {
      left.push({ row, unknown: true });
      continue;
    }
    for (const process of await endTreeOfPid(row.pid, row.started, ask)) {
      if (process.endedBy === "SIGKILL") ended++;
      else if (isAlive(process.pid)) left.push({ row: { pid: process.pid, started: process.started }, unknown: false });
    }
  }
  return { left, ended };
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

/** A moment for a person: the time of day of an ISO moment in the zone given (that of the machine when none is), or the text as it is. */
const clockOf = (iso: string, timeZone?: string): string => (/\dT/.test(iso) ? new Date(iso).toLocaleTimeString("en-GB", { hourCycle: "h23", timeZone }) : iso);

/** How long ago an ISO moment was. */
const agoOf = (iso: string, now: number): string => (Number.isFinite(Date.parse(iso)) ? formatDuration(Math.max(0, now - Date.parse(iso))) : "an unknown time");

/** One line for a holder or a waiter. */
const lineOf = (record: LockRecord, what: string, now: number, timeZone?: string): string => {
  const extra = "limitMs" in record ? `, limit ${formatDuration((record as Holder).limitMs)}` : "";
  return `"${record.label}" — pid ${record.pid}, ${what} ${clockOf(record.since, timeZone)} (${agoOf(record.since, now)} ago)${extra} — worktree ${record.worktree}`;
};

/** The mark of a record whose process is dead. */
const deadMark = (record: LockRecord): string => (livenessOf(record) === "dead" ? " — DEAD" : "");
/** The mark of a holder whose pid is dead: DEAD only when what it runs is dead too. */
const holderDeadMark = (holder: { kind: string; record?: Holder }): string => {
  if (!(holder.kind === "read" && holder.record && livenessOf(holder.record) === "dead")) return "";
  if (!holder.record.run) return " — DEAD";
  const state = livenessOf(holder.record.run);
  if (state === "unknown") return " — its pid is DEAD, its run cannot be asked about";
  if (state === "live") return " — its pid is DEAD, its run lives";
  const left = (holder.record.unverified ?? []).length;
  return left > 0 ? ` — its pid is DEAD, ${left} of what it ran not known to be ended` : " — DEAD";
};

/** What `status` says: the folder, the holder, the queue in order. The hours are those of the machine (`timeZone` names another: the rows do). */
export const statusLines = (lockDir: string, now: number = Date.now(), timeZone?: string): string[] => {
  const holder = readHolder(lockDir);
  const who =
    holder.kind === "none"
      ? "heavy-run: holder: none (the lock is free)"
      : holder.kind === "written"
        ? `heavy-run: holder: being taken (${Math.round(holder.ageMs / 1000)} s)`
        : `heavy-run: holder: ${lineOf(holder.record, "taken", now, timeZone)}${holderDeadMark(holder)}`;
  const queue = readQueue(lockDir);
  if (queue.length === 0) return [`heavy-run: lock: ${lockDir}`, who, "heavy-run: queue: none"];
  const lines = queue.map((waiter, i) =>
    waiter.found.kind === "read"
      ? `heavy-run:   ${i + 1}. ${lineOf(waiter.found.record, "waiting since", now, timeZone)}${deadMark(waiter.found.record)}`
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
 *
 * The folder of the holder is written with the MOMENT OF THE TAKE as its `since`: `record.since`
 * is the arrival of the take, and `status` says the `since` of a holder as "taken <hour>".
 */
export const acquireLock = async (lockDir: string, record: LockRecord, options: AcquireOptions): Promise<boolean> => {
  const say = options.say ?? ((line: string) => process.stderr.write(`${line}\n`));
  const pollMs = options.pollMs ?? POLL_MS;
  // The folder of the lock is made here: on a machine where nothing heavy ran, it is not there yet.
  mkdirSync(lockDir, { recursive: true });
  const holderDir = join(lockDir, HOLDER);
  const me: LockRecord = { pid: process.pid, started: startTimeOf(process.pid) ?? "", label: record.label, worktree: record.worktree, since: record.since };
  let myName: string | undefined;
  let lastKey = "";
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
          // The hour in the folder of the holder is that of the TAKE, never that of the arrival in `record` (which
          // `status` would say as "taken"): a take that waited an hour was named the holder for that hour (#634).
          if (makeRecordDir(holderDir, { ...record, since: new Date().toISOString() }, options.limitMs)) {
            if (myName !== undefined) removeRecordDir(join(lockDir, QUEUE, myName));
            return true;
          }
        }
      } else if (isGone(holder, options.askPs)) {
        const over = await takeOver(lockDir, holder, options.askPs, say);
        if (over === "taken") {
          say(
            holder.kind === "read"
              ? `heavy-run: WARNING: the lock was held by a dead process and is taken over: ${lineOf(holder.record, "taken", Date.now())}`
              : "heavy-run: WARNING: the lock was held by a folder whose writer never wrote: taken over.",
          );
          lastKey = "";
          continue;
        }
      }
      if (myName === undefined) myName = registerWaiter(lockDir, me);
      const now = readHolder(lockDir);
      const live = readQueue(lockDir).filter((waiter) => !isGone(waiter.found));
      const place = live.filter((waiter) => waiter.name < myName!).length + 1;
      const held = now.kind === "read" ? `behind ${lineOf(now.record, "taken", Date.now())}` : now.kind === "written" ? "behind a lock being taken" : "for the lock";
      const line = `heavy-run: waiting ${held}: place ${place} of ${live.length} in the queue.`;
      // A line is said when the HOLDER, the ORDER of the queue or the NUMBER of waiters changes, never for the age
      // in it alone (a take that waited 58 minutes wrote 3,382 lines: #630). The key holds no age.
      const key = `${now.kind === "read" ? `${now.record.pid} ${now.record.started}` : now.kind}|${live.map((waiter) => waiter.name).join(",")}`;
      if (key !== lastKey) {
        say(line);
        lastKey = key;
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

With no folder named, the folder of the lock follows HOME. Under a HOME that is not the home of
the account every verb REFUSES (exit 2): another lock would be taken there, and a heavy run would
go beside the others (#627). Run with the home of the account, and give a private HOME to the
COMMAND of take, after its \`--\`.

One heavy run at a time. Who runs is decided by the lock alone, in order of arrival.
A test command goes through bun scripts/run-bounded.ts. Rule: rules/machine.md.`;

/** Says lines on stderr and exits. */
function stopWith(code: number, ...lines: string[]): never {
  for (const line of lines) process.stderr.write(`${line}\n`);
  process.exit(code);
}

/**
 * This process, or the one named by `--as`, as a record. A pid that is NOT alive is gone at
 * once. A live pid whose start time `ps` does not give is ASKED ABOUT AGAIN while it lives,
 * up to `waitMs` (F-7: a look that cannot say is not a death); only then is the lock
 * refused. The rows hold `ask`.
 */
export const recordOf = async (
  pid: number,
  label: string,
  worktree: string,
  waitMs: number,
  ask: (args: string[]) => string | undefined = psOf,
): Promise<{ reason: string; gone: boolean } | LockRecord> => {
  const until = Date.now() + waitMs;
  for (;;) {
    if (!isAlive(pid)) {
      return { reason: `heavy-run: process ${pid}${pid === process.pid ? " (this process)" : ", the one the lock was asked for,"} is gone: the lock is not taken.`, gone: true };
    }
    const text = ask(["-o", "pid=,lstart=", "-p", String(pid)]);
    const started = text === undefined ? undefined : parseStartTime(text);
    if (started !== undefined) return { pid, started, label, worktree, since: new Date().toISOString() };
    if (Date.now() >= until) {
      return {
        reason: `heavy-run: the start time of process ${pid}${pid === process.pid ? " (this process)" : ", the one the lock was asked for,"} could not be read in ${formatDuration(waitMs)}: the lock is not taken.`,
        gone: false,
      };
    }
    await Bun.sleep(POLL_MS);
  }
};

/**
 * `release --as <pid>`: frees the lock when `pid` is STILL the process named in the holder — a pid alone is
 * not a process (the same pid with another start time is another one) — and when the holder read right before
 * the removal is the record that was asked about. Each answer says what is KNOWN and no more (#634).
 * Answers the exit. `ask`: how `ps` is asked (the rows give their own).
 */
export const releaseAs = (lockDir: string, pid: number, say: (line: string) => void, ask?: (args: string[]) => string | undefined): number => {
  const holder = readHolder(lockDir);
  if (holder.kind === "none") {
    say("heavy-run: the lock is free; nothing was done.");
    return 0;
  }
  if (holder.kind === "written") {
    // The age is said: past the grace the script itself holds that the writer is dead (`isGone`), and `release` frees it.
    const age = `${Math.round(holder.ageMs / 1000)} s`;
    say(
      holder.ageMs > WRITTEN_GRACE_MS
        ? `heavy-run: the lock is held by a folder whose writer never wrote its pid (${age} old): nothing was removed. \`release\` frees it.`
        : `heavy-run: the lock is being taken by another at this moment (the pid in it is not written yet, ${age}): nothing was removed. Look again in a moment.`,
    );
    return 1;
  }
  if (holder.record.pid !== pid) {
    say("heavy-run: that pid is not the one in the lock: nothing was removed.");
    return 1;
  }
  const state = livenessOf(holder.record, ask);
  if (state !== "live") {
    say(
      state === "unknown"
        ? "heavy-run: that pid is the one in the lock, but it cannot be said now whether it is still that process (its start time was not read, or `ps` does not answer): nothing was removed. Look again in a moment."
        : "heavy-run: that pid is not the process in the lock any more (it is gone, or the pid is another's now): nothing was removed. `release` frees the lock of a holder that is gone.",
    );
    return 1;
  }
  // The holder is read AGAIN right before anything is removed: between the look at its process and this line it
  // may have freed the lock, and another may have taken it. Only the record that was asked about is removed.
  const again = readHolder(lockDir);
  if (again.kind !== "read" || again.record.pid !== holder.record.pid || again.record.started !== holder.record.started) {
    say(again.kind === "none" ? "heavy-run: the lock is free; nothing was done." : "heavy-run: the lock is held by another now: nothing was removed. Look again.");
    return again.kind === "none" ? 0 : 1;
  }
  // Nothing of the holder is touched while a file that is not ours is in its folder: its record would be gone
  // and its folder would stay (a holder "being taken", then taken for gone).
  const strangers = readdirSync(join(lockDir, HOLDER)).filter((name) => !(FILES_OF_RECORD as readonly string[]).includes(name));
  const freed = strangers.length === 0 && removeRecordDir(join(lockDir, HOLDER));
  say(
    freed
      ? "heavy-run: the lock is freed."
      : `heavy-run: that pid is the process in the lock, but the folder of the holder holds a file that is not ours (${strangers.join(", ")}): nothing was removed. Remove it, then release again.`,
  );
  return freed ? 0 : 1;
};

/** The command line of the script. */
const main = async (): Promise<never> => {
  const say = (line: string): void => {
    process.stderr.write(`${line}\n`);
  };
  const parsed = readCommand(process.argv.slice(2));
  if ("reason" in parsed) stopWith(2, `heavy-run: ${parsed.reason}`, USAGE);
  const lock = lockDirOf(parsed.lockDir);
  // Under a HOME that is not the home of the account, with no folder named, no verb does anything (#627).
  if ("reason" in lock) stopWith(2, `heavy-run: ${lock.reason}`, USAGE);
  const lockDir = lock.folder;

  if (parsed.verb === "status") {
    for (const line of statusLines(lockDir)) process.stdout.write(`${line}\n`);
    process.exit(0);
  }

  if (parsed.verb === "release") {
    if (parsed.as !== undefined) process.exit(releaseAs(lockDir, parsed.as, say));
    const holder = readHolder(lockDir);
    if (holder.kind === "none") stopWith(0, "heavy-run: the lock is free; nothing was done.");
    if (!holderIsGone(holder)) {
      stopWith(
        1,
        `heavy-run: the lock is held by a LIVE process; nothing was done: ${holder.kind === "read" ? lineOf(holder.record, "taken", Date.now()) : "it is being taken"}`,
        "heavy-run: to free it, stop that process by its pid: it frees the lock as it ends. Nothing of another process is stopped here.",
      );
    }
    const over = await takeOver(lockDir, holder, undefined, say);
    const left = removeDeadWaiters(lockDir);
    say(over === "taken" ? "heavy-run: freed: its holder was gone." : "heavy-run: another process is taking the lock over now; look again in a moment.");
    if (left > 0) say(`heavy-run: ${left} dead ${left === 1 ? "waiter was" : "waiters were"} left in the queue: a folder of ${left === 1 ? "it" : "one of them"} could not be removed.`);
    process.exit(over === "taken" ? 0 : 1);
  }

  const worktree = parsed.worktree ?? worktreeOf(process.cwd());
  if (parsed.verb === "acquire") {
    const read = await recordOf(parsed.as!, parsed.label ?? "", worktree, parsed.timeoutMs ?? DEFAULT_HOLD_MS);
    if ("reason" in read) stopWith(EXIT_AS_GONE, read.reason);
    const held = await acquireLock(lockDir, read, { limitMs: parsed.timeoutMs ?? DEFAULT_HOLD_MS, say, watch: read });
    process.exit(held ? 0 : EXIT_AS_GONE);
  }

  // take
  const label = parsed.label ?? parsed.command.join(" ");
  const limitMs = parsed.timeoutMs ?? DEFAULT_HOLD_MS;
  const record = await recordOf(process.pid, label, worktree, limitMs);
  if ("reason" in record) stopWith(2, record.reason);
  if (!(await acquireLock(lockDir, record, { limitMs, say }))) process.exit(EXIT_AS_GONE);
  // The lock is given back on EVERY exit of this process from here, even one nobody planned (a
  // failure of the runner inside it): an exit hook, beside the release after the run.
  process.on("exit", () => {
    releaseHolder(lockDir, record);
  });
  say(`heavy-run: the lock is taken for "${label}" (pid ${record.pid}, limit ${formatDuration(limitMs)}).`);
  // What this take RUNS is written in its holder's folder at the first look at the tree: a take
  // whose own pid is killed alone leaves its command named, and the next taker ends it (F-8).
  const { exit, end } = await runBounded({
    command: parsed.command,
    limitMs,
    kind: "suite",
    name: "heavy-run",
    onLeader: (leader) => {
      try {
        writeFileSync(join(lockDir, HOLDER, "run"), `${leader.pid}\n${leader.started}`);
      } catch {
        // the folder is gone (the lock was taken over): nothing to name
      }
    },
  });
  process.stderr.write(receiptOf(end, limitMs, "suite", "heavy-run"));
  if (!releaseHolder(lockDir, record)) say("heavy-run: WARNING: the lock is held by another process now; nothing was freed.");
  process.exit(exit);
};

if (import.meta.main) main();
