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
 *      found under it. The polite signals go to the family first, the deepest first, and to the
 *      shell last.
 *   2. A signal goes to a process only after a look found its pid with the start time named for
 *      it: the shell like a member of its family. A pid with another start time is another
 *      process: it gets nothing. A look that cannot be made sends nothing either (the process is
 *      counted at the end, never guessed).
 *   3. A process is alive while signal 0 reaches its pid: passed as the NUMBER 0 (Bun refuses
 *      the string, ADR-0285). A process not yet reaped is alive.
 *   4. The table is read once more before `SIGKILL`, for what was started meanwhile. The
 *      second read goes down from the shell AND from every member named at the first read that
 *      is still the process named: a job that outlived its shell has pid 1 as its parent (round
 *      1, F-1).
 *   5. `SIGKILL` goes to the shell first and then from the top of the family down: the spawner
 *      is ended before what it spawned (seen once, ended the other way round: a loop that began
 *      its job again left one `sleep` alive, ppid 1 — SPEC-498, the record, M-15).
 *
 *   What is NOT named: a process that is not under the shell by the chain of its parents at the
 *   first read (one started by a subshell that left at once, `(sleep 10 &)` typed at the
 *   prompt: pid 1 is its parent from the start — measured, M-18 of the record); a process
 *   started during the wait by a member that is gone at the second read (it has pid 1 as its
 *   parent then, and no read names it); and a process born after the second read whose parent
 *   ended after it. None of the three is ended, counted, or said.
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
  /** A read of the table could not be made: the family is unknown, in whole (the first) or in part (what was started during the grace). */
  readonly familyUnknown: boolean;
  /** The root was still alive when the end gave up (or could not be named). */
  readonly rootLeft: boolean;
  /** The members of the family still alive when the end gave up, each still the process named. */
  readonly left: readonly ProcessRef[];
  /** Members of the family alive at the end whose last look could not be made. */
  readonly unverified: number;
  /** The shell was alive and could not be named: nothing at all was signalled. */
  readonly rootUnnamed?: true;
}

const NOTHING_TO_END: ProcessTreeEnd = { family: 0, familyUnknown: false, rootLeft: false, left: [], unverified: 0 };
/** The shell is alive and could not be named (`ps` did not answer): nothing was signalled. */
const UNNAMED_ROOT: ProcessTreeEnd = { family: 0, familyUnknown: true, rootLeft: true, left: [], unverified: 0, rootUnnamed: true };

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

/** A process whose descendants are named, with the depth it has in the tree. */
interface Seed {
  pid: number;
  depth: number;
}

/** Every descendant of the seeds in the table, with its depth: the chain of parents is read from each seed down. */
const familyOf = (seeds: readonly Seed[], rows: readonly ProcessRow[]): Member[] => {
  const depth = new Map<number, number>(seeds.map((seed) => [seed.pid, seed.depth]));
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
    .filter((row) => depth.has(row.pid) && !seeds.some((seed) => seed.pid === row.pid))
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

/** What a look says of a process that was named: still that process, another one (or gone), or not to be known. */
type Identity = "same" | "other" | "unknown";

/** Is `ref` still the process named? Rule 2: a signal follows only a `same`. */
const identityOf = (deps: ProcessTreeDeps, ref: ProcessRef): Identity => {
  if (!isProcessAlive(deps, ref.pid)) return "other";
  const look = deps.look(ref.pid);
  if (look.kind === "unknown") return "unknown";
  return look.kind === "seen" && look.started === ref.started ? "same" : "other";
};

/**
 * Give each signal to every process named, in the order given, that is still the process named
 * (rule 2). One that cannot be looked at gets nothing: it is counted at the end.
 */
const signalNamed = (deps: ProcessTreeDeps, refs: readonly ProcessRef[], signals: readonly string[]): void => {
  for (const ref of refs) {
    if (identityOf(deps, ref) !== "same") continue;
    for (const signal of signals) send(deps, ref.pid, signal);
  }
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
 * Every signal goes through `deps.kill` to a process a look just named (rule 2): the shell and
 * the processes it started are reached the same way. What is not named is said in the comment of
 * the file.
 */
export const endProcessTree = async (
  rootPid: number,
  deps: ProcessTreeDeps,
  options: ProcessTreeOptions = DEFAULT_TREE_OPTIONS,
): Promise<ProcessTreeEnd> => {
  // 1. The shell is named first, by its pid and its start time. Gone already: there is no tree
  //    left to name. Not to be named (`ps` did not answer): nothing is signalled, and the end says so.
  if (!isProcessAlive(deps, rootPid)) return NOTHING_TO_END;
  const rootLook = deps.look(rootPid);
  if (rootLook.kind === "gone") return NOTHING_TO_END;
  if (rootLook.kind !== "seen") return UNNAMED_ROOT;
  const root: ProcessRef = { pid: rootPid, started: rootLook.started };

  // 2. The family is named BEFORE any signal: after the shell is gone its children are not
  //    under it. The polite signals go to the family, the deepest first, and to the shell last.
  const rows = deps.readTable();
  const named: Member[] = rows === undefined ? [] : familyOf([{ pid: rootPid, depth: 0 }], rows);
  signalNamed(deps, [...named].sort((a, b) => b.depth - a.depth), options.polite);
  signalNamed(deps, [root], options.polite);
  await waitGone(deps, rootPid, named, options.graceMs);

  // 3. The table is read again, for what was started meanwhile: from the shell, and from every
  //    member named at the first read that is still the process named in the new table (a job
  //    that outlived its shell has pid 1 as its parent). A seed is the process named: the shell
  //    and the members are seeds only while the new table holds their pid with their start time
  //    (a number the system gave again is another process).
  const rowsNow = deps.readTable();
  const members: Member[] = [...named];
  if (rowsNow !== undefined) {
    const seeds: Seed[] = rowsNow.some((row) => row.pid === rootPid && row.started === root.started) ? [{ pid: rootPid, depth: 0 }] : [];
    for (const member of named) {
      if (rowsNow.some((row) => row.pid === member.pid && row.started === member.started)) seeds.push({ pid: member.pid, depth: member.depth });
    }
    for (const member of familyOf(seeds, rowsNow)) {
      if (!members.some((known) => known.pid === member.pid)) members.push(member);
    }
  }

  // 4. What is still the process named gets the signal no program can ignore: the shell first,
  //    then the family from the top, so that nothing more is born.
  signalNamed(deps, [root], [FORCE_SIGNAL]);
  signalNamed(deps, [...members].sort((a, b) => a.depth - b.depth), [FORCE_SIGNAL]);
  await waitGone(deps, rootPid, members, options.killWaitMs);

  // 5. What is left, each still the process named; what is alive and could not be looked at
  //    (the members only: of the shell, rootLeft says that it is there).
  const rootIdentity = identityOf(deps, root);
  let unverified = 0;
  const left: ProcessRef[] = [];
  for (const member of members) {
    const identity = identityOf(deps, member);
    if (identity === "same") left.push({ pid: member.pid, started: member.started });
    else if (identity === "unknown") unverified++;
  }
  return {
    family: members.length,
    familyUnknown: rows === undefined || rowsNow === undefined,
    rootLeft: rootIdentity !== "other",
    left,
    unverified,
  };
};

export { NOTHING_TO_END, UNNAMED_ROOT };
