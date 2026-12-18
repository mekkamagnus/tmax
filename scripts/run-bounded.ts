#!/usr/bin/env bun
/**
 * @file run-bounded.ts
 * @description A runner that ENDS the run (RFC-060, S1). A test command, a sweep or a
 *              mutation walk goes through it: the command starts in a process group of its
 *              own; at its limit SIGTERM goes to the group and SIGKILL five seconds later to
 *              what is left; the runner exits 124 and writes the tree of the pids it ended.
 *
 *              Why the tree and not the group alone: `bun test --parallel` starts every
 *              worker in a process group of its own (measured 2026-12-18), so a signal to the
 *              group of the leader reaches the leader and nothing else. A test that blocked
 *              its own loop ran 66 minutes under a bound of 240 s that way (RFC-060, 3).
 *              The runner reads the TREE of the command: what is in its group, and every
 *              descendant of it.
 *
 * Usage: bun scripts/run-bounded.ts [--kind file|suite] [--limit <duration>] <command> [args...]
 *   --kind   what is run: `file` (one test file, the default) has a limit of 4 minutes;
 *            `suite` (a whole suite, a sweep, a mutation walk) has one of 40 minutes.
 *   --limit  another limit: 30, 30s, 4m, 6h, 1500ms.
 *
 * What comes out: the output of the command as it runs, then ONE receipt on stderr, at every
 * end: the limit and its kind, how long the run took, how it ended, the exit, and when the
 * runner ended something, every process it ended (pid, parent, group, start, command, after
 * which signal it ended). A test that is only slow is seen there: a run of 3m50s under a
 * limit of 4m says so.
 *
 * Everything the command started ends with the run, on every way out. What its leader leaves
 * behind is ended too and named in the receipt.
 *
 * What is NOT seen: a descendant that made a group of its own AND lost its parent between
 * two looks of the runner (the first a fraction of a second after the start, then one every 15
 * seconds): once
 * its parent is gone nothing names it. A process that lives is seen; one that is born and
 * orphaned inside the same interval is not.
 *
 * Exits: the exit of the command when it ends by itself (128 + the number of a signal that
 * ended it); 124 when the limit ended the run; 127 when the command could not be started;
 * 129, 130 or 143 when a signal to the runner ended it (SIGHUP, SIGINT, SIGTERM); 70 when the runner ITSELF failed (the
 * tree of the command is ended all the same, and the receipt says what failed); 2 for a usage
 * that does not stand.
 *
 * When the start time of a process cannot be read (`ps` does not answer), that process is
 * not signalled by its pid: a pid alone is not a process. The receipt names it and says it
 * may be alive.
 *
 * One rule (rules/machine.md): one heavy run at a time, through scripts/heavy-run.ts take;
 * a test command through this runner.
 */

import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { constants as osConstants } from "node:os";

/** The kinds of a run. `file`: one test file. `suite`: a whole suite, a sweep, a mutation walk. */
export type BoundedKind = "file" | "suite";

/** The limit of a run by its kind, in milliseconds (RFC-060, S1): 4 minutes, 40 minutes. */
export const LIMIT_MS: Readonly<Record<BoundedKind, number>> = { file: 4 * 60_000, suite: 40 * 60_000 };

/** The exit of the runner when the limit ended the run (the code of `timeout(1)`). */
export const EXIT_ENDED_BY_LIMIT = 124;

/** How long the tree has to end after SIGTERM before SIGKILL goes to what is left. */
export const KILL_GRACE_MS = 5_000;

/** How often the tree of a running command is looked at, so that what it started is known before its leader ends. */
export const LOOK_EVERY_MS = 15_000;

/** When the first look at the tree is made after the start of the command. */
export const FIRST_LOOK_MS = 300;

/** A process of the machine, as `ps` says it. `started` tells a reused pid from the one seen. */
export interface ProcRow {
  pid: number;
  ppid: number;
  pgid: number;
  started: string;
  command: string;
}

/**
 * A process the runner ended, or tried to. `alive`: still there after the signals, and still
 * the one that was seen. `unchecked`: never signalled by its pid — it was gone before the look,
 * its start time could not be read, its pid read as another's, or its signal threw — so nothing
 * is known of it: it may be alive.
 */
export interface EndedProcess extends ProcRow {
  endedBy: "SIGTERM" | "SIGKILL" | "alive" | "unchecked";
}

/** The end of a run. */
export interface BoundedEnd {
  /** What ended the run: the command, the limit, a signal to the runner, or a failure of the runner itself. */
  by: "itself" | "limit" | "signal" | "failure";
  /** What failed in the runner itself (the exit is 70 then); `null` when nothing did. */
  failure: string | null;
  /** The exit code of the command (`null` when a signal ended it). */
  code: number | null;
  /** The signal that ended the command, when one did. */
  signal: string | null;
  /** The signal the RUNNER was given, when one ended the run. */
  runnerSignal: string | null;
  /** How long the leader ran. */
  elapsedMs: number;
  /** Every process the runner ended or tried to, in the order it first saw them. */
  ended: EndedProcess[];
  /** The looks at the process table that `ps` did not answer: when there are any, a process may have stayed unseen. */
  unreadLooks: number;
  /** The command the run started. */
  command: string[];
}

/** The options of a bounded run. */
export interface BoundedOptions {
  /** The command and its arguments. The first word is started. */
  command: string[];
  /** The limit, in milliseconds. */
  limitMs: number;
  /** The kind of the run: said in the receipt. */
  kind: BoundedKind;
  /** The line every receipt starts with: `run-bounded` (the default) or `heavy-run`. */
  name?: string;
  /** The working folder of the command (the runner's when not given). */
  cwd?: string;
  /** The environment of the command (the runner's when not given). */
  env?: Record<string, string | undefined>;
  /** The grace between SIGTERM and SIGKILL. `KILL_GRACE_MS` when not given. */
  graceMs?: number;
  /** The interval between two looks at the tree. `LOOK_EVERY_MS` when not given. */
  lookEveryMs?: number;
  /** FOR THE ROWS: how `ps` is asked during the run (the real one when not given). */
  askPs?: (args: string[]) => string | undefined;
  /** FOR THE ROWS: called once the command runs and is watched. */
  afterStart?: () => void;
  /** Called once, with the pid and the start time of the leader, at the first look at the tree. */
  onLeader?: (leader: { pid: number; started: string }) => void;
}

/** `ps` under the C locale, so that a start time reads the same in every process that asks. */
const C_LOCALE_ENV = (): Record<string, string | undefined> => ({ ...process.env, LC_ALL: "C" });

/** One line of `ps`: the numeric columns, then the start time, then the rest. */
const PS_LINE = /^\s*((?:\d+\s+)+)([A-Za-z]+\s+[A-Za-z]+\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s*(.*)$/;

/** The numbers, the start time and the rest of one line of `ps`; `undefined` for a line of another shape. */
const splitPsLine = (line: string): { numbers: number[]; started: string; rest: string } | undefined => {
  const m = PS_LINE.exec(line);
  return m ? { numbers: m[1]!.trim().split(/\s+/).map(Number), started: m[2]!, rest: m[3]! } : undefined;
};

/**
 * `ps` started and read: the real one. It THROWS when the system refuses the process (`EAGAIN`,
 * seen on 2026-12-18 at a load of 290), and answers nothing when `ps` does not answer.
 * Bounded: the whole table may take `LOOK_TIMEOUT_MS`, a question about one pid `START_TIMEOUT_MS`.
 */
const spawnPs = (args: string[]): string | undefined => {
  const whole = args[0] === "-axo";
  const out = Bun.spawnSync(["ps", ...args], {
    env: C_LOCALE_ENV(),
    stdin: "ignore",
    stdout: "pipe",
    stderr: "ignore",
    timeout: whole ? LOOK_TIMEOUT_MS : START_TIMEOUT_MS,
    killSignal: "SIGKILL",
  });
  return out.exitCode === 0 ? new TextDecoder().decode(out.stdout) : undefined;
};

/** How `ps` is asked in this process: the real one, unless a run gives its own (the rows do, to make a look fail). It may throw. */
let asking: (args: string[]) => string | undefined = spawnPs;

/**
 * `ps` asked, and answered; `undefined` when `ps` did not answer or could not be started. A
 * look that cannot be made must never be the end of the runner.
 */
export const psOf = (args: string[]): string | undefined => {
  try {
    return asking(args);
  } catch {
    return undefined;
  }
};

/** The reads of the WHOLE table of processes, of one run, that `ps` did not answer. Read at the end of a run, and said in its receipt. */
let unreadLooks = 0;

/** The output of `ps -axo …` (the whole table), decoded; `undefined` and counted when `ps` did not answer. */
const askTable = (columns: string): string | undefined => {
  const text = psOf(["-axo", columns]);
  if (text === undefined) unreadLooks++;
  return text;
};
/** The text of `ps -axo pid=,ppid=,pgid=,lstart=,args=` as rows. A line of another shape is left out. */
export const parseProcessRows = (text: string): ProcRow[] =>
  text.split("\n").flatMap((line) => {
    const parts = splitPsLine(line);
    return parts ? [{ pid: parts.numbers[0]!, ppid: parts.numbers[1]!, pgid: parts.numbers[2]!, started: parts.started, command: parts.rest }] : [];
  });

/**
 * Every process of the machine (pid, parent, group, start, command), or `undefined` when
 * `ps` did not answer. About 0.2 seconds on the machine the runner was measured on.
 */
export const readProcessTable = (): ProcRow[] | undefined => {
  const text = askTable("pid=,ppid=,pgid=,lstart=,args=");
  return text === undefined ? undefined : parseProcessRows(text);
};

/** The start time in the text of `ps -o pid=,lstart= -p <one pid>`; `undefined` when no process has that pid. */
export const parseStartTime = (text: string): string | undefined => splitPsLine(text.trim())?.started;

/**
 * When a process started, as `ps` says it; `undefined` when no process has that pid.
 * ONE pid a call: `ps -p` with a list costs about two seconds on macOS for three pids
 * (measured 2026-12-18); one pid answers in five milliseconds. `ps` answers exit 1 for a
 * pid that is gone: that is not a failed read.
 */
export const startTimeOf = (pid: number): string | undefined => {
  const text = psOf(["-o", "pid=,lstart=", "-p", String(pid)]);
  return text === undefined ? undefined : parseStartTime(text);
};

/** Is a process with that pid alive? Asked of the kernel, so it costs nothing. A process not yet reaped is alive. */
export const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
};

/**
 * The tree of a run, as it is: every process in the group of the leader, and every
 * descendant of the leader, in a group of its own or not.
 */
export const treeOf = (leaderPid: number, table: ProcRow[]): ProcRow[] => {
  const family = new Set<number>([leaderPid]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const row of table) {
      if (family.has(row.ppid) && !family.has(row.pid)) {
        family.add(row.pid);
        grew = true;
      }
    }
  }
  return table.filter((row) => row.pgid === leaderPid || family.has(row.pid));
};

/** `30`, `30s`, `4m`, `6h`, `1500ms` in milliseconds; `undefined` for anything else. A number alone is seconds. */
export const parseDuration = (text: string): number | undefined => {
  const m = /^(\d+)(ms|s|m|h)?$/.exec(text.trim());
  if (!m) return undefined;
  const unit: Record<string, number> = { "": 1000, ms: 1, s: 1000, m: 60_000, h: 3_600_000 };
  return Number(m[1]) * unit[m[2] ?? ""]!;
};

/** A duration for a person: `4m`, `90s`, `1m30s`, `500ms`. */
export const formatDuration = (ms: number): string => {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${h ? `${h}h` : ""}${m ? `${m}m` : ""}${r || (!h && !m) ? `${r}s` : ""}`;
};

/** The number a signal ends a command with, as a shell reports it. */
export const codeOfSignal = (signal: string): number => 128 + ((osConstants.signals as Record<string, number | undefined>)[signal] ?? 0);

/** Send a signal to the group of the leader. `false` when the group is gone or cannot be signalled. */
const signalGroup = (leaderPid: number, signal: NodeJS.Signals): boolean => {
  try {
    process.kill(-leaderPid, signal);
    return true;
  } catch {
    return false;
  }
};

/** Send a signal to one process. `false` when it is gone, or it cannot be signalled. */
const signalPid = (pid: number, signal: NodeJS.Signals): boolean => {
  try {
    process.kill(pid, signal);
    return true;
  } catch {
    return false;
  }
};

/** How long a look at the processes may take. On a machine at its limit `ps` took fifteen seconds (2026-12-18); a look must not hold the end of a run for ever. */
export const LOOK_TIMEOUT_MS = 20_000;

/** How long a question about ONE process may take (five milliseconds on a machine that is not at its limit). */
export const START_TIMEOUT_MS = 5_000;

/**
 * Ends the tree of a run and says after which signal each process ended. Answers nothing
 * when the leader is gone and nothing of what was seen is there any more.
 *
 * The tree is LOOKED AT before any signal, and the look is bounded: once the group is
 * signalled its processes are gone, and what no look saw can be neither ended (a worker in a
 * group of its own) nor named in the receipt. While the leader lives, the signal goes to its
 * GROUP: the group is the leader's own, so no other process can be in it. Everything else is
 * signalled BY ITS PID, and only when its start time is still the one that was seen: a pid
 * that was given to another process since is left alone, and a process whose start time
 * cannot be read is not signalled (`unchecked`: the receipt says it may be alive). The tree
 * is read again before the second signal, and once more at the end: a process born between
 * two looks is seen too.
 */
export const endTree = async (
  leader: ChildProcess,
  graceMs: number,
  seenWhileItRan: ProcRow[],
  ask: (args: string[]) => string | undefined = psOf,
): Promise<EndedProcess[]> => {
  const leaderPid = leader.pid!;
  const seen = new Map<number, ProcRow>();
  /** Keeps what is new, in the order first seen. */
  const note = (rows: ProcRow[]): void => {
    for (const row of rows) if (!seen.has(row.pid)) seen.set(row.pid, row);
  };
  const leaderLives = (): boolean => leader.exitCode === null && leader.signalCode === null;
  /** Reads the tree as it is now and keeps what is new. A look that cannot be made is counted; it never ends the run. */
  const look = (): void => {
    try {
      const text = ask(["-axo", "pid=,ppid=,pgid=,lstart=,args="]);
      if (text === undefined) {
        unreadLooks++;
        return;
      }
      note(treeOf(leaderPid, parseProcessRows(text)));
    } catch {
      unreadLooks++;
    }
  };
  /** When a process that is alive started, as far as this run can say. */
  const startedOf = (pid: number): string | undefined => {
    try {
      const text = ask(["-o", "pid=,lstart=", "-p", String(pid)]);
      return text === undefined ? undefined : parseStartTime(text);
    } catch {
      return undefined;
    }
  };
  /**
   * Of the processes that are alive, those that are the ones that were seen, and those of
   * which that cannot be said: `ps` does not tell when they started.
   */
  const classify = (rows: ProcRow[]): { same: ProcRow[]; unchecked: ProcRow[] } => {
    const same: ProcRow[] = [];
    const unchecked: ProcRow[] = [];
    for (const row of rows) {
      if (!isAlive(row.pid)) continue;
      const started = startedOf(row.pid);
      if (started === undefined) unchecked.push(row);
      else if (started === row.started) same.push(row);
      // A process that is alive with that pid and another start time is not of this run.
    }
    return { same, unchecked };
  };
  /** The pids each signal was given (the whole group at once counts for each of its members). */
  const given = { SIGTERM: new Set<number>(), SIGKILL: new Set<number>() };
  const signalTree = (signal: NodeJS.Signals, set: Set<number>): void => {
    const toTheGroup = leaderLives();
    if (toTheGroup) {
      // The leader is this runner's own unreaped child: the kernel does not reuse its pid, so the
      // group signal cannot reach another process. The set keeps only the rows ALIVE to receive it
      // (F-3): a child that died in the grace was ended by the signal before, not by this one.
      // The rows alive to receive it are taken BEFORE the signal goes (they die at it): a row
      // already gone was ended by the signal before, not by this one.
      const receivers = [...seen.values()].filter((row) => row.pgid === leaderPid && isAlive(row.pid) && startedOf(row.pid) === row.started);
      if (signalGroup(leaderPid, signal)) {
        set.add(leaderPid);
        for (const row of receivers) set.add(row.pid);
      }
    }
    for (const row of seen.values()) {
      if ((!toTheGroup || row.pgid !== leaderPid) && startedOf(row.pid) === row.started && signalPid(row.pid, signal)) set.add(row.pid);
    }
  };
  /**
   * Waits until every process seen is gone, or `ms` of real time has passed (a slow machine
   * makes the wait longer, never shorter). Answers those that are still there.
   */
  const waitGone = async (ms: number): Promise<{ same: ProcRow[]; unchecked: ProcRow[] }> => {
    const until = Date.now() + ms;
    for (; ; ) {
      const alive = [...seen.values()].filter((row) => isAlive(row.pid));
      if (alive.length === 0 || Date.now() >= until) return classify(alive);
      await Bun.sleep(100);
    }
  };

  look();
  note(seenWhileItRan);
  // What was seen and is gone, or is another process now, is not of this run any more: it is
  // neither signalled nor said to have been ended by the runner.
  const now = classify([...seen.values()]);
  seen.clear();
  note(now.same);
  note(now.unchecked);
  if (!leaderLives() && seen.size === 0) return [];

  signalTree("SIGTERM", given.SIGTERM);
  const seenAtTerm = new Set(seen.keys());
  const afterTerm = await waitGone(graceMs);
  look();
  signalTree("SIGKILL", given.SIGKILL);
  const afterKill = await waitGone(graceMs);

  // A process born in the tree between the last look and the end of its parent has had no
  // signal: the tree is read again until nothing new is in it.
  for (let round = 0; round < 3; round++) {
    const known = seen.size;
    look();
    if (seen.size === known) break;
    signalTree("SIGKILL", given.SIGKILL);
    await waitGone(1000);
  }

  // After which signal a process ended — or the truth that it is not known: a process that
  // was not signalled by its pid (its start time could not be read, or was read as another's)
  // is NOT VERIFIED, whatever became of it. Still there after SIGKILL: alive.
  const inList = (pid: number, rows: ProcRow[]): boolean => rows.some((row) => row.pid === pid);
  const endedAfter = (pid: number): EndedProcess["endedBy"] => {
    if (inList(pid, afterKill.same)) return "alive";
    if (inList(pid, afterKill.unchecked)) return "unchecked";
    if (given.SIGKILL.has(pid)) return "SIGKILL";
    if (given.SIGTERM.has(pid)) return inList(pid, afterTerm.same) || inList(pid, afterTerm.unchecked) ? "unchecked" : "SIGTERM";
    return "unchecked";
  };
  return [...seen.values()].map((row) => ({ ...row, endedBy: endedAfter(row.pid) }));
};
/** The exit of the leader, or `undefined` when it does not come in `ms`. */
const exitOf = (leader: ChildProcess, ms: number): Promise<{ code: number | null; signal: string | null } | undefined> =>
  new Promise((resolve) => {
    if (leader.exitCode !== null || leader.signalCode !== null) {
      resolve({ code: leader.exitCode, signal: leader.signalCode });
      return;
    }
    const timer = setTimeout(() => resolve(undefined), ms);
    leader.once("exit", (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal });
    });
  });

/**
 * Ends the tree of a process that is not a child of this one (the runner of a dead holder of
 * the lock, named in its record): SIGKILL to its group when the process leads one and is alive
 * with that start time (by its pid otherwise), SIGKILL by pid to every process of its tree
 * whose start time is still the one read here, and a bounded wait. Answers what it saw and
 * what became of it: `SIGKILL` of a row that received a signal of this function and is gone
 * after the wait; `alive` of a row still ours after the wait; NOT VERIFIED (`unchecked`) of
 * everything it cannot vouch for: a row that was gone before the look, a row whose pid read as
 * another's, and a row whose signal threw were never signalled by this function (F-14, F-20).
 */
export const endTreeOfPid = async (pid: number, started: string, ask: (args: string[]) => string | undefined = psOf): Promise<EndedProcess[]> => {
  const seen = new Map<number, ProcRow>();
  let tableRead = false;
  const startedNow = (aPid: number): string | undefined => {
    try {
      const text = ask(["-o", "pid=,lstart=", "-p", String(aPid)]);
      return text === undefined ? undefined : parseStartTime(text);
    } catch {
      return undefined;
    }
  };
  const readTree = (): void => {
    try {
      const text = ask(["-axo", "pid=,ppid=,pgid=,lstart=,args="]);
      if (text === undefined) return;
      tableRead = true;
      const table = parseProcessRows(text);
      if (!table.some((row) => row.pid === pid && row.started === started)) return;
      for (const row of treeOf(pid, table)) if (!seen.has(row.pid)) seen.set(row.pid, row);
    } catch {
      // a look that cannot be made is never fatal
    }
  };
  readTree();
  // The table could not be read. The group is still ended: the pid and the start time of the
  // leader are known. What else was in the tree is NOT known, and nothing is claimed of it (F-13).
  if (!tableRead) {
    if (isAlive(pid) && startedNow(pid) === started) {
      let group = false;
      try {
        process.kill(-pid, "SIGKILL");
        group = true;
      } catch {
        // the group is gone, or could not be signalled
      }
      const until = Date.now() + KILL_GRACE_MS;
      while (Date.now() < until && isAlive(pid) && startedNow(pid) === started) await Bun.sleep(200);
      // What else was in the tree is NOT known (a process in a group of its own was neither seen nor
      // ended): the leader is handed back unchecked, alive or not (F-13).
      return [
        {
          pid,
          ppid: 1,
          pgid: pid,
          started,
          command: `(the table could not be read; the group ${group ? "was signalled" : "could not be signalled"})`,
          endedBy: isAlive(pid) && startedNow(pid) === started ? "alive" : "unchecked",
        },
      ];
    }
    return [];
  }
  const signalled = new Set<number>();
  for (const row of seen.values()) {
    if (!isAlive(row.pid)) continue; // gone before the look: never signalled here
    if (row.pid === pid) {
      if (startedNow(pid) === started) {
        // The group is signalled only when the leader LEADS it, and only the rows of that group
        // alive and still ours at that moment are said signalled: they are taken BEFORE the signal
        // goes (they die at it). A row gone before the look, or whose pid reads as another's, never is (F-20).
        if (row.pgid === pid) {
          const receivers = [...seen.values()].filter((other) => other.pgid === pid && isAlive(other.pid) && startedNow(other.pid) === other.started);
          if (signalGroup(pid, "SIGKILL")) for (const other of receivers) signalled.add(other.pid);
        }
        // By its pid when no group it leads was signalled: its start time was read just here.
        if (!signalled.has(pid) && signalPid(pid, "SIGKILL")) signalled.add(pid);
      }
    } else if (startedNow(row.pid) === row.started) {
      try {
        process.kill(row.pid, "SIGKILL");
        signalled.add(row.pid);
      } catch {
        // gone between the look and the signal
      }
    }
  }
  /** Still one of ours: alive, and the start time is the one that was read here. */
  const stillOurs = (row: ProcRow): boolean => isAlive(row.pid) && startedNow(row.pid) === row.started;
  const until = Date.now() + KILL_GRACE_MS;
  for (;;) {
    if (Date.now() >= until || ![...seen.values()].some(stillOurs)) break;
    await Bun.sleep(200);
  }
  return [...seen.values()].map((row) => ({ ...row, endedBy: stillOurs(row) ? "alive" : signalled.has(row.pid) ? "SIGKILL" : "unchecked" }));
};
/**
 * Runs a command under a limit and ends everything it started.
 *
 * Returns the exit of the runner and the end of the run. The limit is measured from the
 * start of the command; ending the tree takes its own time (five seconds of grace at most,
 * twice, and the looks in between: each is bounded).
 *
 * THE RUNNER MUST NEVER BE WHAT LEAVES A PROCESS BEHIND. Whatever fails in the runner itself
 * (seen on 2026-12-18: a look at the processes threw when the system refused a new process),
 * the tree of the command is ended all the same, the receipt says what failed, and the exit
 * is 70 — also when the failure comes while the tree is already being ended.
 *
 * The signals of the runner (SIGINT, SIGTERM, SIGHUP: a pane closed) are handled from before
 * the command starts until the tree is ended: a second signal in the grace changes nothing.
 *
 * Two seams are for the rows: `askPs` (how `ps` is asked) and `afterStart` (called once the
 * command runs and watched).
 */
export const runBounded = async (options: BoundedOptions): Promise<{ exit: number; end: BoundedEnd }> => {
  const { command, limitMs, kind, name = "run-bounded" } = options;
  const startedAt = Date.now();
  unreadLooks = 0;
  asking = options.askPs ?? spawnPs;
  const [program, ...args] = command;
  let child: ChildProcess;
  try {
    child = spawn(program!, args, { detached: true, stdio: "inherit", cwd: options.cwd, env: options.env });
  } catch (error) {
    asking = spawnPs;
    process.stderr.write(`${name}: the command could not be started: ${(error as Error).message}\n`);
    return { exit: 127, end: { by: "itself", code: 127, signal: null, runnerSignal: null, elapsedMs: 0, ended: [], unreadLooks: 0, failure: null, command } };
  }

  const spawnError = new Promise<NodeJS.ErrnoException>((resolve) => child.once("error", resolve));
  const exited = new Promise<{ code: number | null; signal: string | null }>((resolve) => child.once("exit", (code, signal) => resolve({ code, signal })));
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
  let onRunnerSignal: ((signal: string) => void) | undefined;
  const runnerSignalled = new Promise<string>((resolve) => {
    // Once the run is ended a signal resolves a promise nobody waits for any more: it changes nothing.
    onRunnerSignal = (signal: string) => resolve(signal);
    for (const signal of signals) process.on(signal, onRunnerSignal);
  });
  let limitTimer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<"limit">((resolve) => {
    limitTimer = setTimeout(() => resolve("limit"), limitMs);
  });

  // What the command started is known from looks while it runs: a descendant that makes a
  // group of its own and loses its parent before the leader ends can be found no other way.
  const seenWhileItRan = new Map<number, ProcRow>();
  let leaderSaid = false;
  const look = (): void => {
    if (child.pid === undefined || child.exitCode !== null || child.signalCode !== null) return;
    try {
      const table = readProcessTable();
      if (table !== undefined) {
        if (!leaderSaid && options.onLeader) {
          const own = table.find((row) => row.pid === child.pid);
          if (own) {
            leaderSaid = true;
            options.onLeader({ pid: own.pid, started: own.started });
          }
        }
        for (const row of treeOf(child.pid, table)) if (!seenWhileItRan.has(row.pid)) seenWhileItRan.set(row.pid, row);
      }
    } catch {
      unreadLooks++;
    }
  };
  const lookTimers = [setTimeout(look, FIRST_LOOK_MS), setInterval(look, options.lookEveryMs ?? LOOK_EVERY_MS)];

  // Whatever fails in the runner from here on, the tree of the command is ended.
  let failure: { error: unknown } | undefined;
  let settled = false;
  let tellFailure: () => void = () => undefined;
  const failed = new Promise<void>((resolve) => {
    tellFailure = resolve;
  });
  /**
   * The fastest end there is, for a failure while the tree is already being ended: SIGKILL to
   * the group (while the leader is not reaped: its group is its own) and by pid to what was
   * seen and is still ours, no wait. Answers what each signal REACHED, and what reached nothing:
   * a receipt claims only what was measured (F-21).
   */
  const endFast = (): { groupGiven: boolean; group: ProcRow[]; byPid: ProcRow[]; notSignalled: ProcRow[] } => {
    const answer = { groupGiven: false, group: [] as ProcRow[], byPid: [] as ProcRow[], notSignalled: [] as ProcRow[] };
    try {
      if (child.pid !== undefined && child.exitCode === null && child.signalCode === null) {
        // The receivers are taken BEFORE the signal goes (they die at it).
        answer.group = [...seenWhileItRan.values()].filter((row) => row.pgid === child.pid && isAlive(row.pid) && startTimeOf(row.pid) === row.started);
        answer.groupGiven = signalGroup(child.pid, "SIGKILL");
        if (!answer.groupGiven) answer.group = [];
      }
      for (const row of seenWhileItRan.values()) {
        if (answer.group.some((receiver) => receiver.pid === row.pid)) continue;
        if (!isAlive(row.pid)) continue; // gone: not of this run any more, neither signalled nor named
        if (startTimeOf(row.pid) === row.started && signalPid(row.pid, "SIGKILL")) answer.byPid.push(row);
        else answer.notSignalled.push(row);
      }
    } catch {
      // nothing more can be done: the receipt says what was not verified
    }
    return answer;
  };
  const onFailure = (error: unknown): void => {
    if (failure !== undefined) return;
    failure = { error };
    if (settled) {
      const fast = endFast();
      // A RECEIPT at this end as at every other (F-21): its head by the one function that writes a
      // receipt — the limit and its kind, how long the leader ran, what failed — then what the
      // signals reached, and what reached nothing.
      const head: BoundedEnd = {
        by: "failure",
        code: null,
        signal: null,
        runnerSignal: null,
        elapsedMs: Date.now() - startedAt,
        ended: [],
        unreadLooks,
        failure: String((error as { message?: unknown } | undefined)?.message ?? error),
        command,
      };
      const said = (rows: ProcRow[], how: string): string =>
        rows.map((row) => `  pid ${row.pid} (parent ${row.ppid}, group ${row.pgid}, started ${row.started}) ${row.command} — ${how}\n`).join("");
      process.stderr.write(
        receiptOf(head, limitMs, kind, name) +
          `${name}: the failure came while the tree of the command was being ended; no wait followed the signals. ` +
          (fast.groupGiven
            ? `SIGKILL went to the group of the leader and by pid to ${fast.byPid.length} ${fast.byPid.length === 1 ? "process" : "processes"}.\n`
            : `the group of the leader was not signalled (its leader had ended, or its group could not be signalled); SIGKILL went by pid to ${fast.byPid.length} ${fast.byPid.length === 1 ? "process" : "processes"}.\n`) +
          said(fast.byPid, "SIGKILL by pid, not verified") +
          said(fast.group, "SIGKILL to the group of the leader, not verified") +
          said(fast.notSignalled, "not signalled: its start time could not be read, or was read as another's — it may be alive"),
      );
      process.exit(70);
    }
    tellFailure();
  };
  for (const event of ["uncaughtException", "unhandledRejection"] as const) process.on(event, onFailure);

  try {
    try {
      options.afterStart?.();
    } catch (error) {
      onFailure(error);
    }
    const first = await Promise.race([
      spawnError.then((error) => ({ by: "spawn-error" as const, error })),
      exited.then((how) => ({ by: "itself" as const, how })),
      limit.then(() => ({ by: "limit" as const })),
      runnerSignalled.then((signal) => ({ by: "signal" as const, signal })),
      failed.then(() => ({ by: "failure" as const })),
    ]);
    settled = true;
    for (const timer of lookTimers) clearTimeout(timer);
    clearTimeout(limitTimer);

    if (first.by === "spawn-error") {
      process.stderr.write(`${name}: the command could not be started: ${first.error.message}\n`);
      return { exit: 127, end: { by: "itself", code: 127, signal: null, runnerSignal: null, elapsedMs: 0, ended: [], unreadLooks, failure: null, command } };
    }

    const elapsedMs = Date.now() - startedAt;
    let ended: EndedProcess[] = [];
    try {
      ended = await endTree(child, options.graceMs ?? KILL_GRACE_MS, [...seenWhileItRan.values()]);
    } catch (error) {
      // A net: every look and every signal inside `endTree` catches its own failure. If something else
      // throws there, what was seen is ended at once and named as not verified.
      failure ??= { error };
      for (const row of endFast().byPid) seenWhileItRan.set(row.pid, row);
      ended = [...seenWhileItRan.values()].map((row) => ({ ...row, endedBy: "unchecked" as const }));
    }
    const exit = (await exitOf(child, KILL_GRACE_MS)) ?? { code: null, signal: null };
    const base = { ...exit, elapsedMs, ended, unreadLooks, command };
    if (failure) {
      const text = String((failure.error as { message?: unknown } | undefined)?.message ?? failure.error);
      return { exit: 70, end: { ...base, by: "failure", runnerSignal: null, failure: text } };
    }
    if (first.by === "limit") return { exit: EXIT_ENDED_BY_LIMIT, end: { ...base, by: "limit", runnerSignal: null, failure: null } };
    if (first.by === "signal") return { exit: codeOfSignal(first.signal), end: { ...base, by: "signal", runnerSignal: first.signal, failure: null } };
    const code = exit.code ?? (exit.signal ? codeOfSignal(exit.signal) : 1);
    return { exit: code, end: { ...base, by: "itself", runnerSignal: null, failure: null } };
  } finally {
    for (const event of ["uncaughtException", "unhandledRejection"] as const) process.off(event, onFailure);
    for (const signal of signals) process.off(signal, onRunnerSignal!);
    asking = spawnPs;
  }
};

/** How a process the runner tried to end is named in the receipt. */
const saidOf = (process: EndedProcess): string =>
  process.endedBy === "unchecked"
    ? "NOT VERIFIED: it was not signalled by its pid (it was gone before the look, or its start time could not be read, or was read as another's, or its signal threw) — it may be alive"
    : process.endedBy === "alive"
      ? "ALIVE after SIGKILL"
      : `ended after ${process.endedBy}`;

/** The receipt of a run: one line, then one line by process the runner ended or could not verify. */
export const receiptOf = (end: BoundedEnd, limitMs: number, kind: BoundedKind, name = "run-bounded"): string => {
  const how =
    end.by === "failure"
      ? `THE RUNNER FAILED (${end.failure}): it ended the tree of the command as well as it could`
      : end.by === "limit"
        ? "ended BY THE LIMIT"
        : end.by === "signal"
          ? `ended by a signal to the runner (${end.runnerSignal})`
          : end.ended.length > 0
            ? "ended by itself; its leader left processes behind, the runner ended them"
            : end.code === 127
              ? "the command could not be started"
              : "ended by itself";
  const exit =
    end.by === "failure" ? 70 : end.by === "limit" ? EXIT_ENDED_BY_LIMIT : end.by === "signal" ? codeOfSignal(end.runnerSignal!) : end.code ?? (end.signal ? codeOfSignal(end.signal) : 1);
  const unread =
    end.unreadLooks > 0 ? `; WARNING: the table of processes could not be read ${end.unreadLooks} ${end.unreadLooks === 1 ? "time" : "times"}: a process may have stayed unseen` : "";
  const unchecked = end.ended.filter((process) => process.endedBy === "unchecked").length;
  const warning = unchecked > 0 ? `; WARNING: ${unchecked} ${unchecked === 1 ? "process was" : "processes were"} not signalled by pid and may be alive` : "";
  const head = `${name}: receipt: limit ${formatDuration(limitMs)} (${kind === "file" ? "one file" : "a suite"}); the leader ran ${formatDuration(end.elapsedMs)}; ${how}; exit ${exit}; the command: ${end.command.join(" ")}${unread}${warning}\n`;
  if (end.ended.length === 0) return head;
  const lines = end.ended.map((process) => `  pid ${process.pid} (parent ${process.ppid}, group ${process.pgid}, started ${process.started}) ${process.command} — ${saidOf(process)}\n`);
  return `${head}${name}: ended ${end.ended.length} ${end.ended.length === 1 ? "process" : "processes"}:\n${lines.join("")}`;
};
/** The text of the usage. */
export const USAGE = `Usage: bun scripts/run-bounded.ts [--kind file|suite] [--limit <duration>] <command> [args...]

  --kind   file  (the default): one test file, a limit of 4 minutes
           suite: a whole suite, a sweep, a mutation walk, a limit of 40 minutes
  --limit  another limit: 30, 30s, 4m, 6h, 1500ms

The command starts in a process group of its own. At the limit SIGTERM goes to the group and
SIGKILL five seconds later (the looks at the processes in between are bounded: 20 seconds, and
5 seconds by process, at the most); the runner exits 124 and writes the tree of the pids it ended.
The limit is said in the receipt, so a test that is only slow is seen.

One heavy run at a time (rules/machine.md): a suite, a sweep or a mutation walk goes through
bun scripts/heavy-run.ts take --label "..." -- <command>.`;

/** Reads the options of the command line. A `command` that does not stand is the reason. */
export const readOptions = (argv: string[]): { command: never[]; error: string } | { command: string[]; kind: BoundedKind; limitMs: number; error?: undefined } => {
  let kind: BoundedKind = "file";
  let limitMs: number | undefined;
  const rest = [...argv];
  const kindError = (value: string | undefined): string => `--kind is file or suite, not ${value ?? "nothing"}`;
  const limitError = (value: string | undefined): string => `--limit is a duration (30, 30s, 4m, 6h, 1500ms), not ${value ?? "nothing"}`;
  while (rest.length > 0) {
    const option = rest[0]!;
    if (option === "--help" || option === "-h") return { command: [], error: "" };
    if (option === "--kind" || option.startsWith("--kind=")) {
      const value = option === "--kind" ? rest[1] : option.slice("--kind=".length);
      if (value !== "file" && value !== "suite") return { command: [], error: kindError(value) };
      kind = value;
      rest.splice(0, option === "--kind" ? 2 : 1);
    } else if (option === "--limit" || option.startsWith("--limit=")) {
      const value = option === "--limit" ? rest[1] : option.slice("--limit=".length);
      limitMs = parseDuration(value ?? "");
      if (limitMs === undefined || limitMs === 0) return { command: [], error: limitError(value) };
      rest.splice(0, option === "--limit" ? 2 : 1);
    } else break;
  }
  if (rest[0] === "--") rest.shift();
  if (rest.length === 0) return { command: [], error: "no command was given" };
  return { command: rest, kind, limitMs: limitMs ?? LIMIT_MS[kind] };
};

/** The command line of the script. */
const main = async (): Promise<never> => {
  const options = readOptions(process.argv.slice(2));
  if (options.error !== undefined) {
    process.stderr.write(`${options.error ? `run-bounded: ${options.error}\n` : ""}${USAGE}\n`);
    process.exit(options.error ? 2 : 0);
  }
  // A hook of the tests: with RUN_BOUNDED_TEST_FAIL_AFTER=<ms>, the runner fails by itself once the
  // command runs, as a crash would: the rows prove that the tree of the command is ended all the same.
  const failAfter = Number(process.env.RUN_BOUNDED_TEST_FAIL_AFTER ?? 0);
  const { exit, end } = await runBounded({
    command: options.command,
    limitMs: options.limitMs,
    kind: options.kind,
    afterStart:
      failAfter > 0
        ? () => {
            setTimeout(() => {
              throw new Error("a failure of the runner itself (the hook of a test)");
            }, failAfter);
          }
        : undefined,
  });
  process.stderr.write(receiptOf(end, options.limitMs, options.kind));
  process.exit(exit);
};

if (import.meta.main) main();
