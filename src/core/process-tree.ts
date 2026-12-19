/**
 * @file process-tree.ts
 * @description #498 — ends a process and every process it started: the shell of a terminal and
 *   its jobs. The shell of a terminal is interactive, and an interactive `zsh`, `bash` or `sh`
 *   ignores `SIGTERM`, so one `SIGTERM` ended nothing (the terminal said "ended" while its
 *   program lived). The end here is the polite signal (the signal of a terminal that goes
 *   away), a wait, then `SIGKILL`, which no program can ignore.
 *
 *   Rules, each pinned by a row of `test/unit/process-tree-498.test.ts`:
 *   1. The family (every descendant of the root) is named, by pid and start time, BEFORE the
 *      first signal: once the shell is gone its children have another parent and cannot be
 *      found. The polite signals go to it first, the deepest first, and to the shell last. The
 *      table is read once more before `SIGKILL`, for what was started meanwhile.
 *   2. A signal goes to a member of the family only after a look found its pid with the start
 *      time named for it. A pid with another start time is another process: it gets nothing. A
 *      look that cannot be made sends nothing either (the member is counted, never guessed).
 *   3. The root is signalled by the caller's `kill` whatever a look says: the terminal reaches
 *      it through the handle of its own process, which cannot be another process.
 *   4. A process is alive while signal 0 reaches its pid: passed as the NUMBER 0 (Bun refuses
 *      the string, ADR-0285). A process not yet reaped is alive.
 *   5. `SIGKILL` goes to the shell first and then from the top of the family down: the spawner
 *      is ended before what it spawned (measured: ended the other way round, a loop that began
 *      its job again left one `sleep` alive, ppid 1).
 * @see src/core/terminal-manager.ts, docs/specs/SPEC-498-shell-kill-ends-its-program.md
 */

import { spawnSync } from "node:child_process";

/** One process: a pid and the start time `ps` gives it. The two name one process; a pid alone does not. */
export interface ProcessRef {
  pid: number;
  started: string;
}

/** A row of the table of processes. */
export interface ProcessRow extends ProcessRef {
  ppid: number;
}

/** What a look of one pid says. `unknown` when `ps` did not answer: that is not an absence. */
export type ProcessLook =
  | { readonly kind: "seen"; readonly started: string }
  | { readonly kind: "gone" }
  | { readonly kind: "unknown" };

/** The system, as the end asks it: the table, one pid, a signal, the clock and the sleep. */
export interface ProcessTreeDeps {
  /** The whole table of processes, or `undefined` when it could not be read. */
  readTable: () => ProcessRow[] | undefined;
  /** A look of ONE pid. */
  look: (pid: number) => ProcessLook;
  /** A signal to a pid: a name of a signal, or the NUMBER 0 to ask whether it lives. It throws when no process has the pid. */
  kill: (pid: number, signal: string | 0) => void;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

/** The signals and the waits of an end. */
export interface ProcessTreeOptions {
  /** The polite signals: each goes to every process that is still the one named. */
  readonly polite: readonly string[];
  /** How long the polite signals are given before `SIGKILL`. */
  readonly graceMs: number;
  /** How long the end waits after `SIGKILL`. */
  readonly killWaitMs: number;
}

/** The signal of a terminal that goes away. Measured (#498): it ends an interactive `zsh`, `bash` and `sh` in 5 to 12 ms; `SIGTERM` is ignored by all three. */
export const POLITE_SIGNAL: string = "SIGHUP";
/** The signal no program can ignore. */
export const FORCE_SIGNAL: string = "SIGKILL";
/** The grace before `SIGKILL` (the sweep gives 3000): enough for a program that leaves on the polite signal. */
export const GRACE_MS: number = 1000;
/** The wait after `SIGKILL`: a process ends at once, but is seen gone only once its parent reaped it. */
export const KILL_WAIT_MS: number = 2000;
/** How often the tree is looked at during a wait. */
const POLL_MS: number = 20;

/** The options of `endProcessTree` when the caller names none. */
export const DEFAULT_TREE_OPTIONS: ProcessTreeOptions = {
  polite: [POLITE_SIGNAL],
  graceMs: GRACE_MS,
  killWaitMs: KILL_WAIT_MS,
};

/** What an end came to. */
export interface ProcessTreeEnd {
  /** The processes named in the family: every descendant of the root at the first look, and those at the look before `SIGKILL`. */
  readonly family: number;
  /** The table could not be read: the family is unknown, and only the root was signalled. */
  readonly familyUnknown: boolean;
  /** The root was still alive when the end gave up. */
  readonly rootLeft: boolean;
  /** The members of the family still alive when the end gave up, each still the process named. */
  readonly left: readonly ProcessRef[];
  /** Alive at the end, and not looked at: nothing was sent to them. */
  readonly unverified: number;
}

const NOTHING_TO_END: ProcessTreeEnd = { family: 0, familyUnknown: false, rootLeft: false, left: [], unverified: 0 };

// ── The reads of `ps` ───────────────────────────────────────────────────────

/** `LC_ALL=C`: the start time is read by its shape, and another locale writes other words (`Sam 19 déc.`, measured). */
const C_LOCALE_ENV = (): Record<string, string | undefined> => ({ ...process.env, LC_ALL: "C" });

/** One line of `ps`: the numeric columns, then the start time, then the rest. */
const PS_LINE = /^\s*((?:\d+\s+)+)([A-Za-z]+\s+[A-Za-z]+\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s*(.*)$/;

/** The numbers and the start time of one line of `ps`; `undefined` for a line of another shape. */
const parsePsLine = (line: string): { numbers: number[]; started: string } | undefined => {
  const match = PS_LINE.exec(line);
  return match
    ? { numbers: match[1]!.trim().split(/\s+/).map(Number), started: match[2]!.replace(/\s+/g, " ") }
    : undefined;
};

/** `ps` started and read: its exit status and its two streams, or `undefined` when it could not be run. */
const runPs = (args: string[]): { status: number | null; stdout: string; stderr: string } | undefined => {
  try {
    const out = spawnSync("ps", args, { env: C_LOCALE_ENV(), encoding: "utf8", timeout: 5000, killSignal: "SIGKILL" });
    return { status: out.status, stdout: out.stdout ?? "", stderr: out.stderr ?? "" };
  } catch {
    return undefined;
  }
};

/** How `ps` is asked in this process: the real one, unless a caller gives its own (the rows do, to make a read fail). */
export const psRunner: { current: (args: string[]) => { status: number | null; stdout: string; stderr: string } | undefined } = {
  current: runPs,
};

/** Read the whole table (`ps -axo pid=,ppid=,lstart=`): pid, parent and start time. `undefined` when it could not be read. */
export const readProcessTable = (): ProcessRow[] | undefined => {
  const out = psRunner.current(["-axo", "pid=,ppid=,lstart="]);
  if (out === undefined || out.status !== 0) return undefined;
  const rows: ProcessRow[] = [];
  for (const line of out.stdout.split("\n")) {
    const parsed = parsePsLine(line);
    if (parsed && parsed.numbers.length === 2) rows.push({ pid: parsed.numbers[0]!, ppid: parsed.numbers[1]!, started: parsed.started });
  }
  return rows;
};

/**
 * Look ONE pid up (`ps -o pid=,lstart= -p <pid>`). `ps` answers exit 1 with not a word on either
 * stream for a pid that is gone (measured on macOS): that is `gone`. Anything else that is not an
 * answer is `unknown`.
 */
export const lookProcess = (pid: number): ProcessLook => {
  const out = psRunner.current(["-o", "pid=,lstart=", "-p", String(pid)]);
  if (out === undefined) return { kind: "unknown" };
  if (out.status === 0) {
    const parsed = parsePsLine(out.stdout.trim());
    return parsed && parsed.numbers.length === 1 && parsed.numbers[0] === pid
      ? { kind: "seen", started: parsed.started }
      : { kind: "unknown" };
  }
  return out.status === 1 && out.stdout === "" && out.stderr === "" ? { kind: "gone" } : { kind: "unknown" };
};

/** Is a process with that pid alive? Asked of the kernel, so it costs nothing. A process not yet reaped is alive. */
export const isProcessAlive = (deps: ProcessTreeDeps, pid: number): boolean => {
  try {
    deps.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
};

/** The system as it is. */
export const realProcessTreeDeps: ProcessTreeDeps = {
  readTable: readProcessTable,
  look: lookProcess,
  kill: (pid, signal) => process.kill(pid, signal as NodeJS.Signals),
  now: () => Date.now(),
  sleep: (ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
};

// ── The end ─────────────────────────────────────────────────────────────────

/** A member of the family with its depth below the root (1: a child of the root). */
interface Member extends ProcessRef {
  depth: number;
}

/** Every descendant of `root` in the table, with its depth. */
const familyOf = (root: number, rows: readonly ProcessRow[]): Member[] => {
  const depth = new Map<number, number>([[root, 0]]);
  for (let grew = true; grew;) {
    grew = false;
    for (const row of rows) {
      const parentDepth = depth.get(row.ppid);
      if (parentDepth !== undefined && !depth.has(row.pid)) {
        depth.set(row.pid, parentDepth + 1);
        grew = true;
      }
    }
  }
  return rows
    .filter((row) => row.pid !== root && depth.has(row.pid))
    .map((row) => ({ pid: row.pid, started: row.started, depth: depth.get(row.pid)! }));
};

/** A signal to a pid; a process gone between a look and its signal is not an error. */
const send = (deps: ProcessTreeDeps, pid: number, signal: string): void => {
  try {
    deps.kill(pid, signal);
  } catch {
    /* gone between the look and the signal */
  }
};

/**
 * Give each signal to every member, in the order given, that is still the process named
 * (rule 2). Answers the members that were alive and could not be looked at: they got nothing.
 */
const signalFamily = (deps: ProcessTreeDeps, members: readonly Member[], signals: readonly string[]): number => {
  let unverified = 0;
  for (const member of members) {
    if (!isProcessAlive(deps, member.pid)) continue;
    const look = deps.look(member.pid);
    if (look.kind === "unknown") { unverified++; continue; }
    if (look.kind === "gone" || look.started !== member.started) continue;
    for (const signal of signals) send(deps, member.pid, signal);
  }
  return unverified;
};

/** Is the root gone, and every member of the family with it? */
const treeGone = (deps: ProcessTreeDeps, rootPid: number, members: readonly Member[]): boolean =>
  !isProcessAlive(deps, rootPid) && members.every((member) => !isProcessAlive(deps, member.pid));

/** Wait until the tree is gone; give up at the bound. */
const waitGone = async (deps: ProcessTreeDeps, rootPid: number, members: readonly Member[], boundMs: number): Promise<void> => {
  const deadline = deps.now() + boundMs;
  while (!treeGone(deps, rootPid, members) && deps.now() < deadline) await deps.sleep(POLL_MS);
};

/**
 * End the process `rootPid` and every process it started (#498): the polite signals, the grace,
 * `SIGKILL`, a second wait. The promise resolves when the tree is gone or a wait passed; it says
 * what was named and what is left. It never throws.
 *
 * The caller's `deps.kill` reaches the root through the handle of its own process when it has one
 * (rule 3); the family is reached by its pids, after a look of each.
 *
 * What is NOT named: a process born between the second read of the table and the end of the one
 * that started it. The order of `SIGKILL` closes the rest: the spawner is ended before what it
 * spawned, so nothing more is born from a process that was ended.
 */
export const endProcessTree = async (
  rootPid: number,
  deps: ProcessTreeDeps,
  options: ProcessTreeOptions = DEFAULT_TREE_OPTIONS,
): Promise<ProcessTreeEnd> => {
  // The root first: when it is gone already there is no tree left to name.
  if (!isProcessAlive(deps, rootPid)) return NOTHING_TO_END;

  // 1. The family is named BEFORE any signal: after the shell is gone its children have another
  //    parent. The polite signals go to the family, the deepest first, and to the shell last.
  const rows = deps.readTable();
  const named = rows === undefined ? [] : familyOf(rootPid, rows);
  signalFamily(deps, [...named].sort((a, b) => b.depth - a.depth), options.polite);
  for (const signal of options.polite) send(deps, rootPid, signal);
  await waitGone(deps, rootPid, named, options.graceMs);

  // 2. The table is read again: a program that lived through the polite signals may have
  //    started another (a loop that begins its job again when that job ended).
  const rowsNow = deps.readTable();
  const bornSince = rowsNow === undefined ? [] : familyOf(rootPid, rowsNow);
  const members: Member[] = [...named];
  for (const member of bornSince) {
    if (!members.some((known) => known.pid === member.pid)) members.push(member);
  }

  // 3. What is still the process named gets the signal no program can ignore: the shell first,
  //    then the family from the top, so that nothing more is born.
  if (isProcessAlive(deps, rootPid)) send(deps, rootPid, FORCE_SIGNAL);
  signalFamily(deps, [...members].sort((a, b) => a.depth - b.depth), [FORCE_SIGNAL]);
  await waitGone(deps, rootPid, members, options.killWaitMs);

  // 4. What is left, each still the process named; what is alive and could not be looked at.
  let unverified = 0;
  const left: ProcessRef[] = [];
  for (const member of members) {
    if (!isProcessAlive(deps, member.pid)) continue;
    const look = deps.look(member.pid);
    if (look.kind === "unknown") unverified++;
    else if (look.kind === "seen" && look.started === member.started) left.push({ pid: member.pid, started: member.started });
  }
  return {
    family: members.length,
    familyUnknown: rows === undefined,
    rootLeft: isProcessAlive(deps, rootPid),
    left,
    unverified,
  };
};

export { NOTHING_TO_END };
